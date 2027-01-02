import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { cellIndex, HALF, toCell } from '../../app/game/core/WorldMap'
import type { EnemyId } from '../../app/game/data/types'
import { ENEMIES } from '../../app/game/data/enemies'
import { BALANCE } from '../../app/game/data/balance'
import type { World } from '../../app/game/core/World'
import type { Unit } from '../../app/game/entities/Unit'
import { bossHero, crewOf, donate, leaveCrew, limitFor } from '../../app/game/systems/CrewSystem'
import { applyEffect, damage, kill } from '../../app/game/systems/CombatSystem'
import { placeBuilding, repairBuilding, sellBuilding, snap, upgradeBuilding } from '../../app/game/systems/ConstructionSystem'
import { gainXp, openCards } from '../../app/game/systems/ProgressionSystem'
import { recruit } from '../../app/game/systems/RecruitSystem'
import { planNext } from '../../app/game/systems/ModeSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'
import { Crew, crewWorld } from '../helpers/grupo'

const rich = (w: World) => w.each(() => Object.assign(w.res, { gold: 9e4, wood: 9e4, stone: 9e4, crystals: 900 }))
const quiet = (w: World) => { w.hold = true; w.eventT = 1e9; w.journey.fresh = false }
const steps = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) { w.step(); w.events.length = 0 } }
function build(w: World, seat: number, id: 'torre_arqueiros' | 'mina' = 'torre_arqueiros') {
  return w.as(seat, () => {
    for (let i = 0; i < 400; i++) {
      const a = i * 0.7
      const s = snap(id, 0, Math.cos(a) * (12 + i * 0.05), Math.sin(a) * (12 + i * 0.05))
      const why = placeBuilding(w, id, s.cx, s.cz, 0)
      if (!why) return w.buildings.at(-1)!
      if (why.startsWith('Limite')) return why
    }
    return 'sem lugar'
  })
}

describe('assentos', () => {
  it('cada jogador tem herói, bolsa, cartas e comandos próprios', () => {
    const w = crewWorld(3)
    expect(w.heroes.map(h => h.cls)).toEqual(['guerreiro', 'arqueiro', 'mago'])
    w.as(1, () => { w.res.gold = 777; w.input.mx = 1 })
    const x = w.heroes.map(h => h.x)
    expect(w.res.gold).not.toBe(777)
    steps(w, 1)
    expect(w.heroes[1]!.x - x[1]!).toBeGreaterThan(2)
    expect(Math.abs(w.heroes[0]!.x - x[0]!)).toBeLessThan(0.5)
    expect(w.seat).toBe(0)
  })
  it('o foco volta mesmo quando algo falha no meio', () => {
    const w = crewWorld(2)
    expect(() => w.as(1, () => { throw new Error('x') })).toThrow()
    expect(w.seat).toBe(0)
    expect(w.hero).toBe(w.heroes[0])
  })
  it('a mesma semente e os mesmos comandos dão a mesma partida', () => {
    const run = () => { const c = new Crew(crewWorld(2)); for (let i = 0; i < 30 * 100; i++) { c.step(); c.w.events.length = 0 } const s = serialize(c.w); return JSON.stringify({ ...s, savedAt: 0 }).replace(/"uid":"[^"]*"/g, '') }
    expect(run()).toBe(run())
  }, 60_000)
  it('partidas de tamanhos diferentes convivem no mesmo processo', () => {
    const a = makeWorld()
    const b = crewWorld(2)
    steps(a, 1); steps(b, 1); steps(a, 1)
    expect(HALF).toBe(150)
    b.step()
    expect(HALF).toBe(200)
    a.bind()
  })
})

describe('mapa do grupo', () => {
  it.each([[2, 400], [3, 460], [4, 520]])('com %i jogadores o vale tem %i m e mais lugares', (n, size) => {
    const w = crewWorld(n)
    expect(w.size).toBe(size)
    expect(Math.max(...w.map.spawns.map(s => Math.hypot(s.x, s.z)))).toBeGreaterThan(size / 2 - 30)
    expect(w.map.pois.length).toBeGreaterThan(makeWorld().map.pois.length + 5)
    w.bind()
    // toda entrada chega ao castelo
    w.nav.rebuild(w.buildings, w.castle)
    for (const s of [...w.map.spawns, ...w.map.pois]) {
      const q = w.nav.nearestFree(s.x, s.z, 1)
      expect(w.nav.toCastle.dist[cellIndex(toCell(q.x), toCell(q.z))]).toBeLessThan(1e6)
    }
  })
  it('sozinho o vale continua com 300 m', () => expect(makeWorld().size).toBe(300))
})

describe('dificuldade por quantidade de jogadores', () => {
  const foe = (n: number, wave: number) => {
    const w = crewWorld(n, { size: 400 })
    w.wave.n = wave
    const u = spawnFoe(w, 'espadachim_ini', 80, 80)
    // ameaça somada de muitas hordas: uma só é sorteio
    let size = 0
    for (let i = 0; i < 40; i++) for (const s of planNext(w, wave, false).spawns) size += s.boss ? 0 : ENEMIES[s.id as EnemyId].threat * (s.elite ? 2 : 1)
    return { hit: u.maxHp * u.dmg, size }
  }
  it('a horda cresce mais do que o grupo', () => {
    const one = foe(1, 12)
    for (const [n, least] of [[2, 2.5], [3, 4.5], [4, 7]] as const) {
      const q = foe(n, 12)
      const threat = (q.hit / one.hit) * (q.size / one.size)
      expect(threat, `${n} jogadores`).toBeGreaterThan(least)
      expect(threat / n).toBeGreaterThan(1.2)
    }
  })
  it('nas primeiras waves o aumento é menor, mas já existe', () => {
    const at = (w: number) => foe(3, w).hit / foe(1, w).hit
    expect(at(1)).toBeGreaterThan(1.3)
    expect(at(1)).toBeLessThan(at(10) * 0.75)
    expect(at(20)).toBeGreaterThan(at(10) * 1.3)
    expect(at(60)).toBeCloseTo(at(90), 1)
  })
  it('quem sai deixa de contar na próxima wave', () => {
    const w = crewWorld(3)
    expect(crewOf(w)).toBe(3)
    leaveCrew(w, 2)
    expect(crewOf(w)).toBe(2)
    expect(spawnFoe(w, 'recruta_ini', 80, 80).maxHp).toBeCloseTo(spawnFoe(crewWorld(2), 'recruta_ini', 80, 80).maxHp)
  })
  it('todos ganham a experiência e o ouro inteiros de cada abate', () => {
    const w = crewWorld(2)
    quiet(w)
    const u = spawnFoe(w, 'recruta_ini', 30, 30)
    kill(w, u, { type: 'fisico', hero: true })
    expect(w.heroes[0]!.xp).toBeGreaterThan(0)
    expect(w.heroes[1]!.xp).toBeGreaterThan(0)
  })
})

describe('obras, tropas e recursos', () => {
  it('cada um evolui e vende só o que ergueu, e todos podem consertar', () => {
    const w = crewWorld(2)
    quiet(w); rich(w)
    const b = build(w, 0)
    if (typeof b === 'string') throw new Error(b)
    b.buildT = 0
    w.as(1, () => {
      expect(upgradeBuilding(w, b.id)).toMatch(/colega/)
      expect(sellBuilding(w, b.id)).toMatch(/colega/)
      b.hp = b.maxHp / 2
      expect(repairBuilding(w, b.id)).toBeNull()
    })
    expect(sellBuilding(w, b.id)).toBeNull()
  })
  it('o limite é de cada um: ninguém ocupa as vagas do colega', () => {
    const w = crewWorld(2)
    quiet(w); rich(w)
    const L = limitFor(w, 12)
    expect(L).toBeLessThan(12)
    let n = 0
    let r: ReturnType<typeof build> = ''
    while (typeof (r = build(w, 0, 'mina')) !== 'string') n++
    expect(r).toMatch(/^Limite/)
    expect(n).toBeGreaterThan(0)
    expect(typeof build(w, 1, 'mina')).not.toBe('string')
  })
  it('a torre usa as cartas de quem a ergueu', () => {
    // maior tiro das torres do segundo jogador, com a carta na mão do jogador `seat`
    const shot = (seat: number) => {
      const w = crewWorld(2)
      quiet(w); rich(w)
      w.soldiers.length = 0
      w.heroes.forEach(h => h.setPos(0, -30))
      const t = build(w, 1)
      if (typeof t === 'string') throw new Error(t)
      t.buildT = 0
      steps(w, 0.1)
      w.as(seat, () => { w.mods.towerDmgPct = (w.mods.towerDmgPct ?? 0) + 100 })
      const u = spawnFoe(w, 'troll', t.x + 3, t.z + 3)
      u.hp = u.maxHp = 1e9
      let top = 0
      for (let i = 0; i < 240; i++) { w.step(); w.events.length = 0; for (const p of w.projectiles) if (p.active && p.team === 0 && p.seat === 1) top = Math.max(top, p.dmg) }
      return top
    }
    const other = shot(0)
    expect(other).toBeGreaterThan(0)
    expect(shot(1)).toBeCloseTo(other * 2, 0)
  })
  it('o veneno e o fogo contam para quem os pôs, e o foco volta', () => {
    const w = crewWorld(2)
    quiet(w)
    const u = spawnFoe(w, 'troll', 40, 40)
    w.as(1, () => applyEffect(w, u, 'fogo', 1, 50))
    expect(u.seat).toBe(1)
    expect(w.seat).toBe(0)
  })
  it('a tropa segue só quem a treinou', () => {
    const w = crewWorld(2)
    quiet(w); rich(w)
    for (const u of w.soldiers) u.alive = false
    steps(w, 0.1)
    w.heroes[0]!.setPos(-40, 14)
    w.heroes[1]!.setPos(40, 14)
    w.as(0, () => recruit(w, 'recruta'))
    w.as(1, () => recruit(w, 'recruta'))
    expect(w.soldiers.map(s => s.seat)).toEqual([0, 1])
    steps(w, 14)
    for (const u of w.soldiers) expect(Math.hypot(u.x - w.heroes[u.seat]!.x, u.z - w.heroes[u.seat]!.z)).toBeLessThan(14)
  })
  it('as vagas do exército se dividem e o total respeita o teto do jogo', () => {
    for (const n of [2, 3, 4]) {
      const w = crewWorld(n)
      w.castle.level = BALANCE.castle.names.length
      let all = 0
      w.each(() => { all += w.popMax })
      expect(all).toBeLessThanOrEqual(BALANCE.army.hardCap)
      expect(all).toBeGreaterThan(40)
    }
  })
  it('doar passa o recurso e recusa quantia inválida', () => {
    const w = crewWorld(2)
    w.res.gold = 100
    const had = w.seats[1]!.res.gold
    expect(donate(w, 1, { gold: 60 })).toBeNull()
    expect(w.res.gold).toBe(40)
    expect(w.seats[1]!.res.gold).toBe(had + 60)
    for (const c of [{ gold: 60 }, { gold: -5 }, { gold: 1.5 }, {}, { gold: Infinity }, { xp: 1 } as never]) expect(donate(w, 1, c)).toBeTruthy()
    expect(donate(w, 0, { gold: 1 })).toBeTruthy()
    expect(donate(w, 9, { gold: 1 })).toBeTruthy()
  })
  it('escolher carta é de cada um', () => {
    const w = crewWorld(2)
    w.as(1, () => { gainXp(w, 400); openCards(w) })
    expect(w.seats[1]!.cardChoices?.length).toBeGreaterThan(0)
    expect(w.cardChoices).toBeNull()
  })
})

describe('chefes, quedas e saídas', () => {
  it('o chefe reveza entre os heróis próximos', () => {
    const w = crewWorld(2)
    const b = spawnFoe(w, 'troll', 0, 40) as Unit
    w.heroes[0]!.setPos(-3, 36)
    w.heroes[1]!.setPos(3, 36)
    b.boss = { turn: 0 } as never
    expect(bossHero(w, b)).toBe(w.heroes[0])
    b.boss!.turn = 1
    expect(bossHero(w, b)).toBe(w.heroes[1])
  })
  it('colega ao lado levanta quem caiu antes do tempo', () => {
    const w = crewWorld(2)
    quiet(w)
    const [a, b] = w.heroes as [typeof w.hero, typeof w.hero]
    a.setPos(0, 14); b.setPos(20, 14)
    damage(w, a, 1e6, { type: 'fisico', pure: true })
    expect(a.alive).toBe(false)
    steps(w, 2)
    expect(a.alive).toBe(false)
    expect(w.over).toBe(false)
    b.setPos(1, 14)
    steps(w, BALANCE.coop.help.time + 0.3)
    expect(a.alive).toBe(true)
  })
  it('quem abandona deixa obras e recursos para o grupo', () => {
    const w = crewWorld(2)
    quiet(w); rich(w)
    const b = build(w, 1)
    if (typeof b === 'string') throw new Error(b)
    b.buildT = 0
    const gold = w.res.gold
    leaveCrew(w, 1)
    expect(w.res.gold).toBeGreaterThan(gold)
    expect(upgradeBuilding(w, b.id)).toBeNull()
    expect(w.soldiers.every(s => s.seat === 0)).toBe(true)
    steps(w, 30)
    expect(w.heroes[1]!.alive).toBe(false)
  })
  it('se quem sai é o primeiro, a partida segue com os outros', () => {
    const w = crewWorld(3)
    leaveCrew(w, 0)
    const c = new Crew(w)
    for (let i = 0; i < 30 * 60; i++) { c.step(); w.events.length = 0 }
    expect(w.over).toBe(false)
    expect(w.seat).toBe(1)
    expect(w.seats[1]!.gone).toBe(false)
  })
  it('quem entra no meio começa perto do nível do grupo', () => {
    const w = crewWorld(2)
    w.heroes[0]!.level = 21; w.heroes[1]!.level = 19
    const i = w.addSeat({ cls: 'mago', legacy: {} })
    expect(w.heroes[i]!.level).toBe(19)
    expect(w.seats[i]!.pendingLevels).toBe(18)
  })
})

describe('salvar e voltar', () => {
  it('a partida do grupo volta igual', () => {
    const c = new Crew(crewWorld(3))
    c.run(3, 400)
    const s = JSON.parse(JSON.stringify(serialize(c.w)))
    const w = deserialize(s)
    expect(w.size).toBe(460)
    expect(w.heroes.map(h => [h.cls, h.level])).toEqual(c.w.heroes.map(h => [h.cls, h.level]))
    expect(w.seats.slice(1).map(q => [q.res, Object.keys(q.cards)])).toEqual(c.w.seats.slice(1).map(q => [q.res, Object.keys(q.cards)]))
    expect(w.buildings.map(b => b.seat)).toEqual(c.w.buildings.filter(b => b.alive).map(b => b.seat))
    const own = (q: World) => [0, 1, 2].map(i => q.soldiers.filter(u => u.alive && !u.summoned && u.seat === i).length)
    expect(own(w)).toEqual(own(c.w))
    steps(w, 2)
    expect(w.over).toBe(c.w.over)
  }, 60_000)
  it('partida solo não guarda nada do cooperativo', () => {
    const s = serialize(makeWorld())
    expect(s.seats).toBeUndefined()
    expect('gone' in s).toBe(false)
    expect(s.buildings.some(b => 's' in b || 'cm' in b)).toBe(false)
  })
})
