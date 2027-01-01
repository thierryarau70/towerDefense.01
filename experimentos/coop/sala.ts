/**
 * Sala de dois jogadores com autoridade do servidor: o único World é este. Os clientes mandam pedidos,
 * nunca estados; o que não for permitido ao papel ou às regras é ignorado. Não conhece rede: recebe
 * mensagens e devolve mensagens, então serve para WebSocket, WebRTC ou teste em memória.
 */
import { World, type WorldOptions } from '../../app/game/core/World'
import { BUILDINGS } from '../../app/game/data/buildings'
import { TROOPS } from '../../app/game/data/troops'
import { serialize } from '../../app/game/core/Serializer'
import { choicesOf, answer } from '../../app/game/systems/ChoiceSystem'
import { placeBuilding, repairAll, upgradeBuilding } from '../../app/game/systems/ConstructionSystem'
import { chooseCard, openCards } from '../../app/game/systems/ProgressionSystem'
import { recruit } from '../../app/game/systems/RecruitSystem'
import { startWave } from '../../app/game/systems/WaveSystem'
import { encode, pack, type Down, type Ent, type Role, type Up, type VoteKind } from './protocolo'

export const RULES = { frameEvery: 3, panelEvery: 15, voteSecs: 12, cardSecs: 20, holdSecs: 90, msgPerSec: 60 }
const ORDERS: World['command'][] = ['seguir', 'castelo', 'atacar', 'manter', 'recuar', 'proteger', 'ponto']
type Sink = (m: Down | ArrayBuffer) => void
interface Seat { role: Role; name: string; token: string; out: Sink | null; known: Map<number, Ent>; works: Map<number, string>; lastN: number; budget: number; gone: number; bytes: number }
interface Vote { id: number; kind: VoteKind; options: { id: string; nome: string }[]; t: number; votes: Partial<Record<Role, string>>; by: Role | null }

const num = (v: unknown, lim: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-lim, Math.min(lim, v)) : 0)

export class Room {
  readonly w: World
  seats: Partial<Record<Role, Seat>> = {}
  vote: Vote | null = null
  frame = 0
  paused = true
  private voteN = 0
  private cardT = 0
  private ended = false
  constructor(o: WorldOptions, private readonly token: () => string = () => crypto.randomUUID()) { this.w = new World(o) }

  /** Entra ou volta. Com a ficha certa, retoma o papel, mesmo que a ligação antiga ainda pareça aberta. */
  join(m: Extract<Up, { t: 'entrar' }>, out: Sink): Role | null {
    const back = m.ficha ? Object.values(this.seats).find(s => s!.token === m.ficha) : undefined
    const free = (['heroi', 'comandante'] as const).filter(r => !this.seats[r])
    const role = back?.role ?? (m.papel && free.includes(m.papel) ? m.papel : free[0])
    if (!role || (m.ficha && !back)) { out({ t: 'negado', motivo: m.ficha ? 'Esta ficha não é desta sala.' : 'A sala está cheia.' }); return null }
    const s: Seat = this.seats[role] = { role, name: String(m.nome).slice(0, 16), token: back?.token ?? this.token(), out, known: new Map(), works: new Map(), lastN: back?.lastN ?? 0, budget: RULES.msgPerSec, gone: 0, bytes: back?.bytes ?? 0 }
    this.full(s)
    this.say({ t: 'parceiro', ligado: !!this.other(role)?.out }, s)
    const o = this.other(role)
    if (o) this.say({ t: 'parceiro', ligado: true }, o)
    if (this.vote) this.sayVote(s)
    return role
  }
  leave(role: Role) {
    const s = this.seats[role]
    if (!s?.out) return
    s.out = null
    s.gone = 0
    const o = this.other(role)
    if (o) this.say({ t: 'parceiro', ligado: false }, o)
  }
  private other(r: Role) { return this.seats[r === 'heroi' ? 'comandante' : 'heroi'] }
  private say(m: Down | ArrayBuffer, s: Seat) {
    if (!s.out) return
    s.bytes += m instanceof ArrayBuffer ? m.byteLength : JSON.stringify(m).length
    s.out(m)
  }
  private units(): Ent[] { return [this.w.hero, ...this.w.soldiers, ...this.w.enemies].filter(u => u.alive).map(u => pack({ id: u.id, x: u.x, z: u.z, yaw: u.rot, hp: u.hp, maxHp: u.maxHp })) }
  /** Estado inteiro: entrada, volta e pedido explícito. Depois dele só vão diferenças. */
  private full(s: Seat) {
    const w = this.w
    s.known.clear()
    s.works.clear()
    // só vivos entram no retrato, na mesma ordem: os números ligam cada unidade dele aos quadros seguintes
    this.say({ t: 'bemvindo', ficha: s.token, papel: s.role, tudo: serialize(w), quadro: this.frame, ids: [[w.hero.id], w.soldiers.filter(u => u.alive && !u.summoned).map(u => u.id), w.enemies.filter(u => u.alive).map(u => u.id)] }, s)
    this.say(encode(this.frame, this.units(), s.known), s)
    this.works(s)
  }

  /** Um pedido. Devolve falso quando foi ignorado. */
  receive(role: Role, m: Up): boolean {
    const s = this.seats[role]
    const w = this.w
    if (!s?.out || !m || typeof m !== 'object' || --s.budget < 0) return false
    const hero = role === 'heroi'
    if (m.t === 'votar') return this.cast(role, m.id, String(m.opcao))
    if (m.t === 'propor') return m.voto === 'chamar' && w.wave.phase === 'prep' && !this.vote && !this.paused && (this.open('chamar', [{ id: 'sim', nome: 'Chamar a wave agora' }, { id: 'nao', nome: 'Esperar' }], role), this.cast(role, this.vote!.id, 'sim'))
    if (m.t === 'pedir-tudo') { this.full(s); return true }
    if (w.over || this.paused) return false
    switch (m.t) {
      case 'mover': {
        // pedido atrasado não desfaz o mais novo
        if (!hero || !Number.isInteger(m.n) || m.n <= s.lastN) return false
        s.lastN = m.n
        const i = w.input
        const mx = num(m.mx, 1); const mz = num(m.mz, 1); const d = Math.max(1, Math.hypot(mx, mz))
        i.mx = mx / d
        i.mz = mz / d
        i.aim = Array.isArray(m.mira) ? { x: num(m.mira[0], 200), z: num(m.mira[1], 200) } : null
        i.attack = m.ataque === true
        i.autoAttack = m.auto === true
        i.block = m.escudo === true
        if (m.esquiva === true) i.dodge = true
        for (const k of Array.isArray(m.hab) ? m.hab.slice(0, 4) : []) if (['q', 'e', 'c', 'r'].includes(k)) i.skills.push(k)
        return true
      }
      case 'carta': if (!hero || !w.cardChoices?.some(c => c.id === m.id)) return false; chooseCard(w, m.id); return true
      // recusas por recurso, lugar ou requisito vêm das próprias regras do jogo
      case 'obra': return !hero && [m.cx, m.cz, m.giro].every(Number.isInteger) && Math.abs(m.giro) <= 3 && Object.hasOwn(BUILDINGS, m.id) && !placeBuilding(w, m.id, m.cx, m.cz, m.giro)
      case 'evoluir': return !hero && Number.isInteger(m.id) && !upgradeBuilding(w, m.id)
      case 'reparar': return !hero && !repairAll(w)
      case 'recrutar': return !hero && Object.hasOwn(TROOPS, m.id) && !recruit(w, m.id)
      case 'ordem': if (hero || !ORDERS.includes(m.ordem)) return false; w.command = m.ordem; return true
      default: return false
    }
  }

  /* ------------------------------------------------ decisões em comum */
  private open(kind: VoteKind, options: Vote['options'], by: Role | null) {
    this.vote = { id: ++this.voteN, kind, options, t: RULES.voteSecs, votes: {}, by }
    this.sayVote()
  }
  private sayVote(only?: Seat) {
    const v = this.vote!
    for (const s of only ? [only] : Object.values(this.seats)) this.say({ t: 'voto', id: v.id, de: v.kind, opcoes: v.options, prazo: Math.ceil(v.t), votos: v.votes }, s!)
  }
  private cast(role: Role, id: number, option: string) {
    const v = this.vote
    if (!v || v.id !== id || !v.options.some(o => o.id === option)) return false
    v.votes[role] = option
    this.sayVote()
    const other = this.other(role)
    // quem está fora não segura a partida
    if (!other?.out) this.close(option, 'acordo')
    else if (v.votes[other.role] === option) this.close(option, 'acordo')
    return true
  }
  /** Sem acordo no prazo: vale o voto de quem comanda nos eventos; chamar a wave exige os dois. */
  private expire() {
    const v = this.vote!
    const only = v.votes.comandante ?? v.votes.heroi
    if (v.kind === 'chamar') return this.close('nao', 'prazo')
    if (only) return this.close(only, v.votes.comandante && v.votes.heroi ? 'desempate' : 'prazo')
    this.close(v.options.at(-1)!.id, 'prazo')
  }
  private close(option: string, how: 'acordo' | 'prazo' | 'desempate') {
    const v = this.vote!
    this.vote = null
    if (v.kind === 'chamar') { if (option === 'sim' && this.w.wave.phase === 'prep') startWave(this.w) }
    else if (answer(this.w, option) && this.w.event?.ask) { const q = choicesOf(this.w, this.w.event.id).find(c => !c.off && !c.cost); if (q) answer(this.w, q.id); option = q?.id ?? option }
    for (const s of Object.values(this.seats)) this.say({ t: 'decidido', id: v.id, opcao: option, como: how }, s!)
  }

  /* ------------------------------------------------ relógio: 30 vezes por segundo */
  tick() {
    const w = this.w
    const seats = Object.values(this.seats) as Seat[]
    const dt = 1 / 30
    if (this.frame % 30 === 0) for (const s of seats) s.budget = RULES.msgPerSec
    for (const s of seats) if (!s.out) s.gone += dt
    // os dois fora: a partida espera; um fora: continua com o automático por um tempo
    const here = seats.filter(s => s.out)
    const stay = here.length === 2 || (here.length === 1 && seats.length === 2 && seats.some(s => !s.out && s.gone < RULES.holdSecs))
    this.paused = !stay
    this.frame++
    if (!this.paused && !w.over) {
      if (!this.seats.heroi!.out) Object.assign(w.input, { mx: 0, mz: 0, aim: null, attack: false, block: false, autoAttack: true })
      openCards(w)
      if (w.cardChoices) { this.cardT += dt; if (this.cardT > RULES.cardSecs || !this.seats.heroi!.out) chooseCard(w, w.cardChoices[0]!.id) } else this.cardT = 0
      if (w.event?.ask && !this.vote) this.open('evento', choicesOf(w, w.event.id).filter(c => !c.off).map(c => ({ id: c.id, nome: c.label })), null)
      if (this.vote) {
        if (this.vote.kind === 'evento' && !w.event?.ask) this.vote = null
        else if ((this.vote.t -= dt) <= 0) this.expire()
      }
      w.step(dt)
      w.events.length = 0
    }
    if (this.frame % RULES.frameEvery === 0) { const u = this.units(); for (const s of here) { const b = encode(this.frame, u, s.known); if (b.byteLength > 8) this.say(b, s) } }
    if (this.frame % RULES.panelEvery === 0) {
      for (const s of here) {
        this.works(s)
        this.say({ t: 'painel', ouro: w.res.gold | 0, madeira: w.res.wood | 0, pedra: w.res.stone | 0, cristais: w.res.crystals | 0, wave: w.wave.n, fase: w.wave.phase, relogio: Math.ceil(w.wave.timer), nivel: w.hero.level, energia: w.hero.mana | 0, cartas: s.role === 'heroi' ? w.cardChoices?.map(c => c.id) ?? null : null }, s)
      }
    }
    if (w.over && !this.ended) { this.ended = true; for (const s of here) this.say({ t: 'fim', venceu: w.won, wave: w.wave.n }, s) }
  }
  private works(s: Seat) {
    const now = this.w.buildings.map(b => [b.id, b.type, b.cx, b.cz, b.level, Math.ceil(b.hp / b.maxHp * 100), Math.ceil(b.buildT)] as [number, string, number, number, number, number, number])
    const list = now.filter(b => s.works.get(b[0]) !== b.join())
    const ids = new Set(now.map(b => b[0]))
    const gone = [...s.works.keys()].filter(id => !ids.has(id))
    for (const b of list) s.works.set(b[0], b.join())
    for (const id of gone) s.works.delete(id)
    if (list.length || gone.length) this.say({ t: 'obras', lista: list, fora: gone }, s)
  }
}
