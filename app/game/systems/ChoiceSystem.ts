import { heroNear } from './CrewSystem'
import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { RUNES, type RuneId } from '../data/runes'
import { WORLD_EVENTS, type WorldEventId } from '../data/worldEvents'
import type { Cost } from '../data/types'
import type { Unit } from '../entities/Unit'
import { gainSoldierXp } from './CombatSystem'
import { FOREVER } from '../data/eras'
import { addBoon } from './JourneySystem'
import { giveItem, makeItem, rollRarity } from './LootSystem'
import { addMorale, displayName } from './VeteranSystem'
import { spawnFoe } from './WaveSystem'

/** Uma resposta possível a um evento, com preço e consequência à vista. */
export interface Choice { id: string; label: string; text: string; cost?: Cost; /** por que não dá agora */ off?: string
  /** símbolo, categoria, preço em consequência, duração e sinergia: usados onde há mais a dizer */
  icon?: string; tag?: string; bad?: string; dur?: string; hint?: string }

const C = BALANCE.choices
const K = BALANCE.journey.lasting
const at = (base: number, per: number, w: World) => Math.round(base + per * w.level)
/** O soldado mais experiente que não está marcado como favorito. */
const bridgeman = (w: World) => roster(w).filter(s => !s.fav).sort((a, b) => b.rank - a.rank || b.level - a.level || a.sid - b.sid)[0]
const roster = (w: World) => w.soldiers.filter(s => s.alive && !s.summoned)

/** Alternativas do evento em curso. A última é a que vale se ninguém responder. */
export function choicesOf(w: World, id: WorldEventId): Choice[] {
  const free = Math.max(0, w.popMax - w.popUsed)
  switch (id) {
    case 'refugiados': return [
      { id: 'acolher', label: 'Acolher todos', text: `${Math.min(3, free)} recrutas entram no exército e a moral sobe 10`, cost: { gold: at(60, 12, w), wood: at(40, 6, w) }, off: free ? undefined : 'O exército está cheio' },
      { id: 'ajudar', label: 'Dar mantimentos', text: 'A moral sobe 4', cost: { gold: at(25, 5, w) } },
      { id: 'recusar', label: 'Fechar os portões', text: 'A moral cai 6' },
    ]
    case 'espada': return [
      { id: 'empunhar', label: 'Empunhar', text: `+25% de dano e −15% de vida máxima por ${C.sword} waves` },
      { id: 'selar', label: 'Selar a lâmina', text: 'Vira uma runa aleatória', cost: { crystals: 3 + Math.floor(w.level / 10) } },
      { id: 'deixar', label: 'Deixar onde está', text: 'Nada acontece' },
    ]
    case 'pacto': return [
      { id: 'aceitar', label: 'Aceitar o pacto', text: `Por ${C.pact} waves, fogo cai sobre a horda. Você ganha 30% menos ouro` },
      { id: 'cacar', label: 'Desafiar o dragão', text: 'Um dragonete de elite ataca agora. Ele carrega um item épico' },
      { id: 'recusar', label: 'Recusar', text: 'O dragão vai embora' },
    ]
    case 'desertor': return [
      { id: 'acolher', label: 'Dar abrigo', text: 'Um cavaleiro veterano entra no exército', cost: { gold: at(120, 20, w) }, off: free < 2 ? 'O exército está cheio' : undefined },
      { id: 'interrogar', label: 'Interrogar', text: 'Duas em três vezes ele fala a verdade: próxima horda 12% menor. Se mentir, 8% maior' },
      { id: 'recusar', label: 'Mandar embora', text: 'A moral sobe 2' },
    ]
    case 'vila': return [
      { id: 'socorrer', label: 'Marchar até lá', text: `Derrote os saqueadores em ${C.village} s: ouro, 2 recrutas e +8 de moral. Se falhar, −10` },
      { id: 'ouro', label: 'Pagar o resgate', text: 'A vila é poupada e a moral sobe 2', cost: { gold: at(80, 15, w) } },
      { id: 'ignorar', label: 'Não intervir', text: 'A moral cai 8' },
    ]
    case 'mistico': return [
      { id: 'reliquia', label: 'Comprar o item', text: 'Um item lendário aleatório', cost: { crystals: 6 + Math.floor(w.level / 6) } },
      { id: 'carta', label: 'Trocar pó por saber', text: 'Uma carta extra por 12 de pó de forja', off: (w.mats.po ?? 0) < 12 ? `Você tem ${w.mats.po ?? 0} de pó` : undefined },
      { id: 'recusar', label: 'Não comprar', text: 'Ele segue viagem' },
    ]
    case 'eclipse': return [
      { id: 'fogueiras', label: 'Acender fogueiras', text: 'Suas torres enxergam normalmente no escuro', cost: { wood: at(80, 10, w) } },
      { id: 'abracar', label: 'Abraçar a escuridão', text: 'Inimigos causam 10% a mais de dano e rendem 50% a mais de ouro' },
      { id: 'esperar', label: 'Apenas esperar', text: 'A noite cai sobre o vale até o eclipse passar' },
    ]
    case 'rebeliao': return [
      { id: 'soldo', label: 'Pagar o soldo atrasado', text: 'A moral sobe 20', cost: { gold: 15 * roster(w).length + 5 * w.level } },
      { id: 'disciplina', label: 'Impor disciplina', text: 'Os dois soldados mais fracos desertam e a moral vai a pelo menos 50' },
      { id: 'ignorar', label: 'Ignorar', text: 'A moral cai 15' },
    ]
    case 'reliquia': return [
      { id: 'buscar', label: 'Partir em busca', text: `Vença os guardas e toque o baú em ${C.relic} s: um item épico ou melhor` },
      { id: 'batedores', label: 'Mandar batedores', text: 'Seis em dez vezes eles trazem um item raro ou melhor', cost: { gold: at(100, 15, w) } },
      { id: 'ignorar', label: 'Esquecer', text: 'Nada acontece' },
    ]
    case 'aliado': return [
      { id: 'lutar', label: 'Contratar o exército', text: `${C.allies} soldados lutam ao seu lado por ${C.alliesTime} s, sem ocupar vagas`, cost: { gold: at(150, 25, w) } },
      { id: 'treino', label: 'Pedir treinamento', text: 'Cada soldado seu ganha experiência' },
      { id: 'suprimentos', label: 'Pedir suprimentos', text: `+${at(150, 18, w)} de madeira e pedra` },
    ]
    case 'runas': return [
      { id: 'guerra', label: 'Runa de guerra', text: `+${K.runes.hero}% de dano do herói${w.rules.mode.noArmy ? '' : ' e das tropas'}`, dur: 'Até o fim da partida', cost: { gold: at(...K.runes.gold, w) } },
      { id: 'pedra', label: 'Runa de pedra', text: `+${K.runes.wall}% de vida do castelo${w.rules.mode.noBuild ? '' : ` e +${K.runes.tower}% de dano das torres`}`, dur: 'Até o fim da partida', cost: { gold: at(...K.runes.gold, w) } },
      { id: 'recusar', label: 'Dispensar o artesão', text: 'Nada acontece' },
    ]
    case 'mascara': return [
      { id: 'vestir', label: 'Vestir a máscara', text: `+${K.mask.xp}% de experiência e +${K.mask.luck} de sorte`, bad: `${K.mask.army}% de dano das tropas e das torres`.replace('-', '−'), dur: 'Até o fim da partida, sem volta' },
      { id: 'quebrar', label: 'Quebrar a máscara', text: `+${K.mask.crystals} cristais` },
      { id: 'enterrar', label: 'Enterrar de novo', text: 'Nada acontece' },
    ]
    case 'capitao': {
      const u = bridgeman(w)
      const who = u ? `${displayName(w, u)}, nível ${u.level}` : 'O soldado'
      return [
        { id: 'deixar', label: 'Deixá-lo ficar', text: `+${K.captain.army}% de dano das tropas`, bad: `${who}, sai do exército para sempre`, dur: 'Até o fim da partida', off: u ? undefined : 'Ele já não está entre nós' },
        { id: 'proteger', label: 'Trazê-lo de volta', text: `${who}, ganha experiência e a moral sobe ${K.captain.morale}`, off: u ? undefined : 'Ele já não está entre nós' },
        { id: 'recusar', label: 'Mudar de assunto', text: 'Nada acontece' },
      ]
    }
    case 'credor': return [
      { id: 'pegar', label: 'Ouro hoje', text: `+${at(...K.lender.gold, w)} de ouro agora`, bad: `${K.lender.pct}% de ouro recebido`.replace('-', '−'), dur: 'Até o fim da partida, sem volta' },
      { id: 'investir', label: 'Ouro amanhã', text: `+${K.lender.back}% de ouro recebido`, dur: 'Até o fim da partida', cost: { gold: at(...K.lender.cost, w) } },
      { id: 'recusar', label: 'Fechar o livro', text: 'Nada acontece' },
    ]
    case 'vidente': {
      const s = at(...K.seer.stake, w)
      return [
        { id: 'apostar', label: 'Apostar', text: `Se o castelo não perder vida na próxima wave, você recebe ${Math.round(s * K.seer.mul)} de ouro`, bad: 'Se perder vida, a aposta se vai', dur: 'Só a próxima wave', cost: { gold: s } },
        { id: 'recusar', label: 'Não apostar', text: 'Nada acontece' },
      ]
    }
    default: return []
  }
}

/** Responde ao evento. Devolve o motivo quando não dá. */
export function answer(w: World, id: string): string | null {
  const e = w.event
  if (!e?.ask) return 'Não há nada a decidir'
  const list = choicesOf(w, e.id)
  const c = list.find(q => q.id === id)
  if (!c) return 'Não há nada a decidir'
  if (c.off) return c.off
  if (c.cost) {
    if (!w.canAfford(c.cost)) return 'Recursos insuficientes'
    w.pay(c.cost, 'mundo')
  }
  e.ask = false
  w.era.log.push({ w: w.wave.n, e: e.id, o: c.id })
  if (w.era.log.length > C.log) w.era.log.shift()
  // sem fase própria, o evento acaba aqui
  e.t = 0
  act(w, e.id, c.id)
  return null
}

function stay(w: World, t: number) { w.event!.on = true; w.event!.t = w.event!.dur = t }
const guestKinds = ['cavaleiro', 'espadachim', 'arqueiro', 'lanceiro'] as const

function act(w: World, ev: WorldEventId, o: string) {
  const now = w.wave.n
  const n = w.level
  const say = (t: string, tone: 'bom' | 'ruim' | 'epico' | 'info' = 'bom') => w.notice(t, tone, WORLD_EVENTS[ev].icon)
  const recruits = (k: number) => {
    let got = 0
    while (got < k && w.popUsed < w.popMax) { const c = w.castle; w.addSoldier('recruta', c.x - 2 + got * 2, c.z + 16, w.recruitLevel()); got++ }
    return got
  }
  switch (`${ev}:${o}`) {
    case 'refugiados:acolher': addMorale(w, 10); say(`${recruits(3)} refugiados pegaram em armas`); break
    case 'refugiados:ajudar': addMorale(w, 4); say('O povo agradece os mantimentos'); break
    case 'refugiados:recusar': addMorale(w, -6); say('Os refugiados seguiram para o escuro', 'ruim'); break
    case 'espada:empunhar':
      w.era.boons.push({ id: 'espada', until: now + C.sword, mods: { dmgPct: 25, hpPct: -15 } })
      w.recalc()
      say('A lâmina tem sede', 'epico')
      break
    case 'espada:selar': {
      const r = w.rng.pick(Object.keys(RUNES) as RuneId[])
      w.runes[r] = (w.runes[r] ?? 0) + 1
      say(`A maldição virou ${RUNES[r].name}`, 'epico')
      break
    }
    case 'pacto:aceitar':
      w.era.boons.push({ id: 'pacto', until: now + C.pact, mods: { goldPct: -30 } })
      w.recalc()
      say('O dragão aceitou seu ouro', 'epico')
      break
    case 'pacto:cacar': {
      const s = w.map.spawns[w.rng.int(0, 3)]!
      const u = spawnFoe(w, 'dragao', s.x * 0.6, s.z * 0.6, false, true)
      u.stray = true
      u.look = 'dragao'
      if (n < 28) u.hp = u.maxHp = Math.round(u.maxHp * (0.3 + (n / 28) * 0.7))
      u.prize = 'epico'
      w.sfx('rugido_dragao', u.x, u.z)
      break
    }
    case 'desertor:acolher': {
      const u = w.addSoldier('cavaleiro', w.castle.x + 3, w.castle.z + 16, Math.min(BALANCE.army.maxLevel, w.recruitLevel() + 2))
      u.rank = 2
      u.waves = 8
      w.recalc()
      u.hp = u.maxHp
      say(`${displayName(w, u)} jurou lealdade`)
      break
    }
    case 'desertor:interrogar': {
      const truth = w.rng.chance(2 / 3)
      retune(w, truth ? 0.88 : 1.08)
      say(truth ? 'Ele falava a verdade: a próxima horda vem 12% menor' : 'Era mentira: a próxima horda vem 8% maior', truth ? 'bom' : 'ruim')
      break
    }
    case 'desertor:recusar': addMorale(w, 2); break
    case 'vila:socorrer': {
      const q = place(w, 62)
      Object.assign(w.event!, q)
      const k = Math.min(12, 4 + Math.floor(n / 5))
      for (let i = 0; i < k; i++) raider(w, n >= 12 && i % 3 === 0 ? 'orc' : n >= 6 ? 'barbaro' : 'espadachim_ini', q, i)
      stay(w, C.village)
      say('Saqueadores cercam a vila. Siga o facho de luz', 'ruim')
      break
    }
    case 'vila:ouro': addMorale(w, 2); say('O resgate foi pago'); break
    case 'vila:ignorar': addMorale(w, -8); say('A fumaça da vila é vista da muralha', 'ruim'); break
    case 'mistico:reliquia': giveItem(w, makeItem(w.rng, n + 3, 'lendario'), 'Mercador misterioso'); w.sfx('moeda'); break
    case 'mistico:carta': w.mats.po = (w.mats.po ?? 0) - 12; w.pendingLevels++; break
    case 'eclipse:fogueiras': w.era.lit = true; stay(w, C.eclipse); say('As fogueiras iluminam as torres'); break
    case 'eclipse:abracar': w.event!.n = 1; stay(w, C.eclipse); w.sfx('mau_agouro'); break
    case 'eclipse:esperar': stay(w, C.eclipse); break
    case 'rebeliao:soldo': addMorale(w, 20); say('Soldo pago, ordem restaurada'); break
    case 'rebeliao:disciplina': {
      const weak = roster(w).filter(s => !s.fav).sort((a, b) => a.rank - b.rank || a.level - b.level || a.sid - b.sid).slice(0, 2)
      for (const s of weak) { s.alive = false; w.emit({ t: 'dust', x: s.x, z: s.z, n: 8 }) }
      w.morale = Math.max(50, w.morale)
      say(weak.length === 1 ? 'Um soldado desertou' : `${weak.length} soldados desertaram`, 'ruim')
      break
    }
    case 'rebeliao:ignorar': addMorale(w, -15); say('O descontentamento cresce no acampamento', 'ruim'); break
    case 'reliquia:buscar': {
      const q = place(w, 82)
      Object.assign(w.event!, q)
      const k = Math.min(9, 3 + Math.floor(n / 8))
      for (let i = 0; i < k; i++) raider(w, i ? 'esqueleto' : n >= 14 ? 'necromante' : 'barbaro', q, i)
      stay(w, C.relic)
      say('O tesouro brilha ao longe. Siga o facho de luz', 'epico')
      break
    }
    case 'reliquia:batedores':
      if (w.rng.chance(0.6)) giveItem(w, makeItem(w.rng, n + 2, rollRarity(w.rng, (w.mods.luck ?? 0) + 2, 'raro')), 'Batedores')
      else say('Os batedores voltaram de mãos vazias', 'ruim')
      break
    case 'aliado:lutar':
      for (let i = 0; i < C.allies; i++) {
        const u = w.addSoldier(guestKinds[i % 4]!, w.castle.x - 7 + (i % 4) * 4, w.castle.z + 17 + Math.floor(i / 4) * 2.5, w.recruitLevel() + 1)
        u.summoned = u.guest = true
        u.ghostT = C.alliesTime
      }
      say('O exército aliado entrou em formação', 'epico')
      w.sfx('reforco')
      break
    case 'aliado:treino': for (const s of roster(w)) gainSoldierXp(w, s, 30 + n * 4); say('Uma tarde de treino com veteranos'); w.sfx('promocao'); break
    case 'runas:guerra': addBoon(w, 'runas_heroi', { dmgPct: K.runes.hero, ...(w.rules.mode.noArmy ? {} : { armyDmgPct: K.runes.hero }) }, FOREVER); say('A runa de guerra foi gravada', 'epico'); w.sfx('martelo'); break
    case 'runas:pedra': addBoon(w, 'runas_pedra', { castleHpPct: K.runes.wall, ...(w.rules.mode.noBuild ? {} : { towerDmgPct: K.runes.tower }) }, FOREVER); say('A runa de pedra foi gravada', 'epico'); w.sfx('martelo'); break
    case 'mascara:vestir': addBoon(w, 'mascara', { xpPct: K.mask.xp, luck: K.mask.luck, armyDmgPct: K.mask.army, towerDmgPct: K.mask.tower }, FOREVER); say('A máscara não sai mais do rosto', 'epico'); w.sfx('mau_agouro'); break
    case 'mascara:quebrar': w.each(() => w.gain({ crystals: K.mask.crystals })); say('Os cacos brilham como cristal'); break
    case 'capitao:deixar': {
      const u = bridgeman(w)!
      const who = displayName(w, u)
      u.alive = false
      w.emit({ t: 'dust', x: u.x, z: u.z, n: 8 })
      addBoon(w, 'capitao', { armyDmgPct: K.captain.army }, FOREVER)
      say(`O exército vai lembrar de ${who}`, 'epico')
      break
    }
    case 'capitao:proteger': { const u = bridgeman(w)!; gainSoldierXp(w, u, at(...K.captain.xp, w)); addMorale(w, K.captain.morale); say(`${displayName(w, u)} voltou para a fileira`); break }
    case 'credor:pegar': w.res.gold += at(...K.lender.gold, w); addBoon(w, 'divida', { goldPct: K.lender.pct }, FOREVER); say('O ouro é seu. A dívida também', 'ruim'); w.sfx('moeda'); break
    case 'credor:investir': addBoon(w, 'sociedade', { goldPct: K.lender.back }, FOREVER); say('Vocês agora são sócios'); w.sfx('moeda'); break
    case 'vidente:apostar': w.journey.bet = { w: now + 1, gold: at(...K.seer.stake, w) }; say('Aposta feita: vale para a próxima wave', 'info'); break
    case 'aliado:suprimentos': w.each(() => w.gain({ wood: at(150, 18, w), stone: at(150, 18, w) })); say('Carroças de suprimentos descarregadas'); break
  }
}

/** A próxima horda muda de tamanho. */
export function retune(w: World, k: number) {
  if (w.wave.phase === 'combate') { w.era.alert *= k; return }
  // na preparação o plano já está na tela: só a quantidade muda, o tipo fica
  const p = w.wave.plan
  const plain = p.spawns.filter(s => !s.boss && !s.mark)
  const d = Math.round(plain.length * Math.abs(k - 1))
  for (let i = 0; i < d; i++) {
    const s = plain[Math.floor((i * plain.length) / d)]!
    const at = p.spawns.indexOf(s)
    const id = s.id as keyof typeof p.counts
    if (k < 1) p.spawns.splice(at, 1)
    else p.spawns.splice(at, 0, { ...s })
    p.counts[id] = (p.counts[id] ?? 0) + (k < 1 ? -1 : 1)
    if (!p.counts[id]) delete p.counts[id]
  }
  p.total = p.spawns.length
}

const raider = (w: World, id: Parameters<typeof spawnFoe>[1], q: { x: number; z: number }, i: number): Unit => {
  const u = spawnFoe(w, id, q.x + Math.cos(i * 2.4) * 4, q.z + Math.sin(i * 2.4) * 4)
  // ficam no lugar até alguém chegar; não fazem parte da wave
  u.camp = QUEST
  u.homeX = u.x
  u.homeZ = u.z
  return u
}
/** número de acampamento reservado aos eventos */
export const QUEST = 9999

function place(w: World, r: number) {
  const a = w.rng.range(0, 6.283)
  const p = w.nav.nearestFree(Math.sin(a) * r, Math.cos(a) * r, 0)
  return { x: p.x, z: p.z }
}

/** Vila cercada e tesouro enterrado: acompanha até o fim. */
export function questPulse(w: World) {
  const e = w.event!
  w.emit({ t: 'pillar', x: e.x, z: e.z, r: 2, color: e.id === 'vila' ? 0xff9a5a : 0xffd76a })
  if (w.enemies.some(u => u.alive && u.camp === QUEST)) return
  const n = w.level
  if (e.id === 'vila') {
    e.n = 1
    e.t = 0
    w.each(() => w.gain({ gold: 150 + 25 * n }))
    addMorale(w, 8)
    let got = 0
    while (got < 2 && w.popUsed < w.popMax) { w.addSoldier('recruta', e.x + got * 2, e.z, w.recruitLevel()); got++ }
    w.notice('A vila está a salvo', 'epico', 'village')
    w.sfx('reforco')
  } else if (heroNear(w, e.x, e.z, 4)) {
    e.n = 1
    e.t = 0
    w.each(() => giveItem(w, makeItem(w.rng, n + 3, rollRarity(w.rng, (w.mods.luck ?? 0) + 3, 'epico')), 'Tesouro enterrado'))
    w.sfx('item')
  }
}

/** O tempo acabou com a busca em aberto. */
export function questEnd(w: World, id: WorldEventId, won: boolean) {
  for (const u of w.enemies) if (u.camp === QUEST && u.alive) { u.alive = false; w.emit({ t: 'dust', x: u.x, z: u.z, n: 5 }) }
  if (won) return
  if (id === 'vila') { addMorale(w, -10); w.notice('A vila caiu', 'ruim', 'village') }
  else w.notice('O tesouro se perdeu de novo', 'ruim', 'gem-pendant')
}

/** Momento ruim para interromper: chefe em campo, castelo caindo ou herói no chão. */
export const critical = (w: World) => !w.hero.alive || w.castle.hp < w.castle.maxHp * 0.35 || w.enemies.some(u => u.boss && u.alive)
