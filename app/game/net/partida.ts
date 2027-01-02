/**
 * A partida do cooperativo, igual em todos os aparelhos e no servidor. O servidor diz em que passo cada pedido acontece; todos
 * executam a mesma lista na mesma ordem e chegam ao mesmo resultado. A partida do servidor é a que vale: quem divergir recebe
 * uma cópia dela. Aqui também moram as regras que só existem em grupo: pronto, votação e quem caiu da conexão.
 */
import { BALANCE } from '../data/balance'
import { World, type SeatOptions, type WorldOptions } from '../core/World'
import { choicesOf } from '../systems/ChoiceSystem'
import { crewOf, leaveCrew, mapSize } from '../systems/CrewSystem'
import { autoPick, openCards } from '../systems/ProgressionSystem'
import { journeyAsk } from '../systems/JourneySystem'
import { startWave } from '../systems/WaveSystem'
import { fixed } from './fixo'
import { andar, ordenar, SLOTS } from './ordens'

/** [jogador, o quê, ...argumentos]. Jogador -1 é o próprio servidor. */
export type Pedido = [seat: number, k: string, ...a: unknown[]]
export interface Abertura { opts: WorldOptions; seats: SeatOptions[] }
/** decisões do grupo: qualquer um propõe, vale a maioria */
const VOTOS = ['evento', 'jornada', 'fortaleza'] as const
type Voto = typeof VOTOS[number]
export interface Votacao { k: Voto; sobre: string; t: number; votos: Record<number, string> }
export const PRAZO = 12
/** sem ninguém para escolher, a carta sai sozinha depois deste tempo */
const CARTA = 45

export class Partida {
  readonly w: World
  tick = 0
  pronto: boolean[] = []
  /** sem conexão: o herói luta sozinho */
  fora: boolean[] = []
  votacao: Votacao | null = null
  private cartaT: number[] = []
  /** resposta de cada pedido, para quem pediu ver o motivo */
  resposta: ((seat: number, k: string, erro: string | null, a: unknown[]) => void) | null = null

  constructor(a: Abertura | World) {
    fixed(true)
    if (a instanceof World) { this.w = a; return }
    const [first, ...rest] = a.seats
    this.w = new World({ ...a.opts, ...first!, size: mapSize(a.seats.length) })
    for (const s of rest) this.w.addSeat(s)
    this.pronto = a.seats.map(() => false)
    this.fora = a.seats.map(() => false)
    this.w.events.length = 0
  }

  passo(pedidos: readonly Pedido[]) {
    const w = this.w
    w.bind()
    for (const p of pedidos) this.pedir(p)
    if (!w.over) {
      w.each(() => this.cuidar())
      this.contar()
    }
    w.step(BALANCE.tick)
    this.tick++
  }

  private pedir([seat, k, ...a]: Pedido) {
    const w = this.w
    if (seat === -1) return this.sistema(k, a)
    if (!w.seats[seat] || w.seats[seat]!.gone || w.over) return
    const erro = w.as(seat, () => {
      switch (k) {
        case 'm': andar(w, a[0], a[1], a[2], a[3], a[4]); return null
        case 'd': w.input.dodge = true; return null
        case 's': { const s = SLOTS[a[0] as number]; if (s && w.input.skills.length < 4) w.input.skills.push(s); return null }
        case 'pronto': this.pronto[seat] = a[0] === true && w.wave.phase === 'prep'; return null
        case 'chamar': this.pronto[seat] = w.wave.phase === 'prep'; return null
      }
      if (crewOf(w) > 1 && (VOTOS as readonly string[]).includes(k)) return this.votar(seat, k as Voto, String(a[0]))
      return ordenar(w, k, a)
    })
    this.resposta?.(seat, k, erro, a)
  }

  /** O que só o servidor pode dizer: quem entrou, caiu, voltou ou saiu. */
  private sistema(k: string, a: unknown[]) {
    const w = this.w
    const i = a[0] as number
    switch (k) {
      case 'entra': w.addSeat(a[0] as SeatOptions); this.pronto.push(false); this.fora.push(false); w.notice('Um novo herói chegou ao campo', 'epico', 'person'); break
      case 'fora': this.fora[i] = true; this.pronto[i] = false; break
      case 'volta': this.fora[i] = false; break
      case 'sai': if (crewOf(w) > 1) leaveCrew(w, i); this.fora[i] = false; this.pronto[i] = false; if (this.votacao) delete this.votacao.votos[i]; break
      case 'limpa': w.dropDelayed(); break
      case 'fim': w.over = true; w.cause = 'desistiu'; w.emit({ t: 'gameover' }); break
    }
  }

  /** Um jogador em foco: abre as cartas que ele tem a receber e, se ele caiu, joga por ele. */
  private cuidar() {
    const w = this.w
    const i = w.seat
    if (!w.cardChoices && (w.pendingLevels > 0 || w.spoils.length)) openCards(w)
    const fora = this.fora[i]
    this.cartaT[i] = w.cardChoices ? (this.cartaT[i] ?? 0) + BALANCE.tick : 0
    if (w.cardChoices && (this.cartaT[i]! > CARTA || (fora && this.cartaT[i]! > 2))) {
      const c = autoPick(w, w.cardChoices)
      if (c) ordenar(w, 'carta', [c.id])
    }
    if (!fora) return
    // perto dos colegas e atacando: não some do combate nem atrapalha
    const h = w.hero
    const mate = w.heroes.filter(q => q !== h && q.alive)
    const to = mate.length ? mate.reduce((a, q) => (Math.hypot(q.x - h.x, q.z - h.z) < Math.hypot(a.x - h.x, a.z - h.z) ? q : a)) : w.castle
    const dx = to.x - h.x; const dz = to.z - h.z; const d = Math.hypot(dx, dz)
    andar(w, d > 12 ? dx / d : 0, d > 12 ? dz / d : 0, null, null, 2)
  }

  private presentes() { return this.w.seats.map((s, i) => i).filter(i => !this.w.seats[i]!.gone && !this.fora[i]) }

  private contar() {
    const w = this.w
    const on = this.presentes()
    if (w.wave.phase !== 'prep') this.pronto.fill(false)
    else if (on.length && on.every(i => this.pronto[i])) { this.pronto.fill(false); startWave(w, true) }
    const v = this.votacao
    if (!v) return
    if (this.assunto(v.k) !== v.sobre) { this.votacao = null; return }
    v.t -= BALANCE.tick
    if (v.t <= 0 || on.every(i => i in v.votos)) this.decidir()
  }

  /** O que está em votação agora, para um voto atrasado não valer na decisão seguinte. */
  private assunto(k: Voto): string | null {
    const w = this.w
    if (k === 'evento') return w.event?.ask ? `${w.event.id}${w.stats.events}` : null
    if (k === 'jornada') { const q = journeyAsk(w); return q ? `${q.id}` : null }
    return w.fort ? null : 'castelo'
  }

  private opcoes(k: Voto): string[] | null {
    const w = this.w
    if (k === 'evento') return w.event ? choicesOf(w, w.event.id).filter(c => !c.off).map(c => c.id) : []
    return k === 'jornada' ? journeyAsk(w)?.list.filter(c => !c.off).map(c => c.id) ?? [] : null
  }

  private votar(seat: number, k: Voto, op: string): string | null {
    const sobre = this.assunto(k)
    if (!sobre) return 'Não há nada a decidir'
    const list = this.opcoes(k)
    if (list && !list.includes(op)) return 'Essa opção não está disponível'
    if (this.votacao && this.votacao.k !== k) return 'O grupo já está votando outra decisão'
    this.votacao ??= { k, sobre, t: PRAZO, votos: {} }
    this.votacao.votos[seat] = op
    return null
  }

  private decidir() {
    const v = this.votacao!
    this.votacao = null
    const seats = Object.keys(v.votos).map(Number).sort((a, b) => a - b)
    if (!seats.length) return
    const n: Record<string, number> = {}
    for (const i of seats) n[v.votos[i]!] = (n[v.votos[i]!] ?? 0) + 1
    // empate: vale o voto de quem está na sala há mais tempo
    const op = seats.map(i => v.votos[i]!).reduce((a, b) => (n[b]! > n[a]! ? b : a))
    // quem votou na vencedora paga, começando por quem tem mais ouro
    const pay = seats.filter(i => v.votos[i] === op).sort((a, b) => this.ouro(b) - this.ouro(a) || a - b)
    let erro: string | null = null
    for (const i of pay) { erro = this.w.as(i, () => ordenar(this.w, v.k, [op])); if (!erro) break }
    if (erro) this.w.notice(`O grupo escolheu, mas não deu: ${erro}`, 'ruim')
  }
  private ouro(i: number) { return this.w.as(i, () => this.w.res.gold) }

  /** Resumo do estado: dois aparelhos com o mesmo número têm a mesma partida. */
  conta(): number {
    const w = this.w
    let h = 2166136261
    const put = (v: number) => { F[0] = v; h = Math.imul(h ^ U[0]!, 16777619); h = Math.imul(h ^ U[1]!, 16777619) }
    put(this.tick); put(w.rng.state); put(w.time); put(w.ids.next); put(w.castle.hp)
    for (const q of w.heroes) { put(q.x); put(q.z); put(q.hp); put(q.xp) }
    for (const l of [w.soldiers, w.enemies]) for (const u of l) { put(u.id); put(u.x); put(u.z); put(u.hp) }
    for (const b of w.buildings) { put(b.id); put(b.hp) }
    for (let i = 0; i < w.seats.length; i++) put(this.ouro(i))
    return h >>> 0
  }
}
const F = new Float64Array(1)
const U = new Uint32Array(F.buffer)
