import type { World } from '../core/World'
import { BALANCE } from '../data/balance'
import { WORLD_EVENT_LIST, WORLD_EVENTS, type WorldEventId } from '../data/worldEvents'
import type { Unit } from '../entities/Unit'
import { answer, choicesOf, critical, questEnd, questPulse } from './ChoiceSystem'
import { addZone, damage } from './CombatSystem'
import { spawnPickup } from './EconomySystem'
import { giveItem, makeItem, rollRarity } from './LootSystem'
import { spawnFoe } from './WaveSystem'

export interface WorldEventState { id: WorldEventId; t: number; dur: number; x: number; z: number; tick: number; n: number
  /** esperando a decisão do jogador */
  ask?: boolean
  /** fase ativa depois da decisão */
  on?: boolean }

export const merchantPrice = (w: World) => Math.round((70 + w.level * 16) * (1 + (w.event?.n ?? 0) * 0.6))

const has = (w: World, ...ids: string[]) => w.era.boons.some(b => ids.includes(b.id))
/** Decisões que valem até o fim acontecem uma vez só: os efeitos não se acumulam. */
const ONCE = {
  runas: (w: World) => !has(w, 'runas_heroi', 'runas_pedra'),
  mascara: (w: World) => !has(w, 'mascara') && !(w.rules.mode.noArmy && w.rules.mode.noBuild),
  capitao: (w: World) => !has(w, 'capitao') && w.soldiers.filter(s => s.alive && !s.summoned).length >= 5,
  credor: (w: World) => !has(w, 'divida', 'sociedade'),
  vidente: (w: World) => !w.journey.bet,
}
/** Decisões que poderiam acontecer agora: a encruzilhada escolhe uma delas. */
export const askPool = (w: World) => WORLD_EVENT_LIST.filter(d => d.ask && w.level >= d.minWave && d.id !== w.lastEvent && (!d.when || (d.when === 'noite') === w.night) && fits(w, d.id))

/** Eventos que só fazem sentido em certas condições. */
const fits = (w: World, id: WorldEventId) => (id !== 'rebeliao' || w.soldiers.filter(s => !s.summoned).length >= 6) && (id !== 'pacto' || !w.era.boons.some(b => b.id === 'pacto')) && (id !== 'espada' || !w.era.boons.some(b => b.id === 'espada')) && (id !== 'eclipse' || w.dayCycle) && (!(id in ONCE) || ONCE[id as keyof typeof ONCE](w))

/** Acontecimentos aleatórios do mundo, um por vez, com intervalo para respirar. */
export function updateWorldEvents(w: World, dt: number) {
  const e = w.event
  if (!e) {
    if (w.hold) return
    w.eventT -= dt
    if (w.eventT > 0) return
    // nada de decisões no pior momento da batalha
    const bad = critical(w)
    // com uma escolha da jornada na mesa, outra decisão espera
    const busy = !!w.journey.ask
    const pool = WORLD_EVENT_LIST.filter(d => w.level >= d.minWave && d.id !== w.lastEvent
      && (!d.when || (d.when === 'noite') === w.night) && !(bad && (d.ask || d.tone === 'ruim')) && !(busy && d.ask) && fits(w, d.id))
    const d = w.rng.weighted(pool, x => x.weight * (x.id === 'rebeliao' && w.morale < 45 ? 5 : 1))
    if (d) startWorldEvent(w, d.id)
    else w.eventT = 15
    return
  }
  e.t -= dt
  e.tick -= dt
  if (e.tick <= 0) pulse(w, e)
  if (e.t <= 0 && e.ask) {
    // sem resposta vale a última alternativa
    answer(w, choicesOf(w, e.id).at(-1)!.id)
    if (w.event?.on) return
  }
  if (e.t <= 0 || (e.id === 'lua' && !w.night)) endWorldEvent(w)
}

export function startWorldEvent(w: World, id: WorldEventId) {
  const d = WORLD_EVENTS[id]
  const e: WorldEventState = w.event = { id, t: d.dur, dur: d.dur, x: 0, z: 0, tick: 0.5, n: 0, ...(d.ask ? { ask: true, t: d.dur || BALANCE.choices.ask } : {}) }
  w.lastEvent = id
  w.stats.events++
  if (id === 'mercador') {
    const p = w.nav.nearestFree(w.castle.x + 9, w.castle.z + 15, 0)
    e.x = p.x
    e.z = p.z
  } else if (id === 'goblin') {
    const s = w.map.spawns[w.rng.int(0, 3)]!
    const u = spawnFoe(w, 'recruta_ini', s.x * 0.62, s.z * 0.62)
    u.look = 'goblin'
    u.stray = true
    u.flee = true
    u.hp = u.maxHp = u.maxHp * 9
    u.speed = 6.2
    u.scale = 0.92
    u.goldValue = 70 + w.level * 18
    u.xpValue *= 6
    e.n = u.id
  } else if (id === 'reforcos') {
    const n = Math.min(7, 3 + Math.floor(w.level / 8))
    const s = w.map.spawns[w.rng.int(0, 3)]!
    for (let i = 0; i < n; i++) {
      const u = w.addSoldier(i % 3 === 2 ? 'arqueiro' : 'cavaleiro', w.castle.x + s.x * 0.17 + i - n / 2, w.castle.z + s.z * 0.17 + (i % 2) * 1.6, w.recruitLevel())
      u.summoned = u.guest = true
      u.ghostT = d.dur
    }
    w.sfx('cavalo', w.castle.x, w.castle.z)
  } else if (id === 'colheita') w.recalc()
  w.emit({ t: 'world', id, on: true })
  w.sfx(d.tone === 'ruim' ? 'mau_agouro' : 'evento')
}

function pulse(w: World, e: WorldEventState) {
  e.tick = 1
  const foes = w.enemies.filter(u => u.alive && !u.camp)
  if (e.on && (e.id === 'vila' || e.id === 'reliquia')) return questPulse(w)
  if (e.id === 'estrelas') {
    e.tick = 0.85
    const f = foes.length && w.rng.chance(0.75) ? w.rng.pick(foes) : null
    const a = w.rng.range(0, 6.283)
    const r = w.rng.range(14, 46)
    const h = w.heroes.length > 1 ? w.rng.pick(w.heroes) : w.hero
    const x = f ? f.x + w.rng.range(-2, 2) : h.x + Math.cos(a) * r
    const z = f ? f.z + w.rng.range(-2, 2) : h.z + Math.sin(a) * r
    addZone(w, 'meteoro', x, z, 3.2, 1.1, 9, 1.6, 'fogo')
    if (w.rng.chance(0.13)) w.after(1.2, () => spawnPickup(w, 'crystals', x, z, 1))
  } else if (e.id === 'tempestade') {
    e.tick = 2.1
    if (foes.length) {
      const f = w.rng.pick(foes)
      bolt(w, f.x, f.z)
      damage(w, f, 34 * BALANCE.waves.hpScale(Math.max(1, w.level)), { type: 'raio', pure: true })
      if (!f.boss) f.stunT = Math.max(f.stunT, 0.8)
    }
    if (w.rng.chance(0.16)) {
      const b = w.rng.pick(w.buildings.filter(o => o !== w.castle && o.def.cat !== 'barreira'))
      if (b) {
        bolt(w, b.x, b.z)
        damage(w, b, Math.min(b.hp - 1, b.maxHp * 0.12), { type: 'raio', pure: true })
      }
    }
  } else if (e.id === 'goblin') {
    e.tick = 0.4
    if (!w.enemies.some(u => u.id === e.n && u.alive)) {
      // caiu: o tesouro se espalha
      w.stats.goblins++
      e.t = 0
    }
  }
}

function bolt(w: World, x: number, z: number) {
  const y = w.map.height(x, z)
  const r = () => w.rng.range(-1.5, 1.5)
  w.emit({ t: 'beam', pts: [x + r() * 2, y + 26, z + r() * 2, x + r(), y + 17, z + r(), x + r(), y + 9, z + r(), x, y + 0.5, z], color: 0xbfe0ff })
  w.emit({ t: 'boom', x, z, r: 2, type: 'raio' })
  w.sfx('raio', x, z)
}

export function endWorldEvent(w: World) {
  const e = w.event
  if (!e) return
  w.event = null
  w.eventT = w.rng.range(60, 105)
  if (e.id === 'goblin') {
    const u = w.enemies.find(q => q.id === e.n && q.alive)
    if (u) {
      u.alive = false
      w.emit({ t: 'dust', x: u.x, z: u.z, n: 14 })
      w.notice('O goblin fugiu com o tesouro', 'ruim', 'coins')
    }
  } else if (e.id === 'colheita') w.recalc()
  else if (e.on && (e.id === 'vila' || e.id === 'reliquia')) questEnd(w, e.id, e.n > 0)
  else if (e.id === 'eclipse') w.era.lit = false
  w.emit({ t: 'world', id: e.id, on: false })
}

/** Espalha moedas e cristais quando o goblin cai (chamado pelo saque). */
export function goblinLoot(w: World, u: Unit) {
  for (let i = 0; i < 7; i++) spawnPickup(w, 'gold', u.x + w.rng.range(-2.4, 2.4), u.z + w.rng.range(-2.4, 2.4), u.goldValue / 7)
  spawnPickup(w, 'crystals', u.x, u.z, 1 + Math.floor(w.level / 12))
  w.emit({ t: 'pillar', x: u.x, z: u.z, r: 2, color: 0xffd76a })
  w.notice('Tesouro do goblin recuperado!', 'epico', 'coins')
}

export function merchantAction(w: World): string | null {
  if (w.event?.id !== 'mercador' || w.event.n >= 3) return null
  return `Comprar equipamento (${merchantPrice(w)} de ouro)`
}

export function buyFromMerchant(w: World): string | null {
  const e = w.event
  if (e?.id !== 'mercador' || e.n >= 3) return 'O mercador não tem mais nada'
  const p = merchantPrice(w)
  if (w.res.gold < p) return 'Ouro insuficiente'
  w.res.gold -= p
  e.n++
  giveItem(w, makeItem(w.rng, w.level + 2, rollRarity(w.rng, (w.mods.luck ?? 0) + 1.5, 'incomum')), 'Goblin do tesouro')
  w.sfx('moeda')
  if (e.n >= 3) w.notice('O mercador vendeu tudo e agradece', 'bom', 'shop')
  return null
}
