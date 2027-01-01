import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { DAY } from '../../app/game/data/daynight'
import { BALANCE } from '../../app/game/data/balance'
import { MAP_IDS } from '../../app/game/data/maps'
import { WORLD_EVENT_LIST } from '../../app/game/data/worldEvents'
import { Building } from '../../app/game/entities/Building'
import { hireBuilder, maxBuilders } from '../../app/game/systems/BuilderSystem'
import { buildCost, maxBuildLevel, placeBuilding, ringBounds, upgradeBuilding, validatePlacement } from '../../app/game/systems/ConstructionSystem'
import { damage, kill } from '../../app/game/systems/CombatSystem'
import { towerRange } from '../../app/game/systems/DaySystem'
import { buyFromMerchant, startWorldEvent } from '../../app/game/systems/WorldEventSystem'
import { setCommand } from '../../app/game/systems/FormationSystem'
import { spawnFoe, startWave, waveEnemies } from '../../app/game/systems/WaveSystem'
import { cellIndex, T_FREE } from '../../app/game/core/WorldMap'
import { makeWorld } from '../helpers/bot'

type W = ReturnType<typeof makeWorld>
const steps = (w: W, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const rich = (w: W) => { w.res = { gold: 1e6, wood: 1e6, stone: 1e6, crystals: 1e4 } }
const nightTime = (DAY.night - DAY.start + 0.01) * DAY.length
/** mundo parado: sem waves nem eventos atrapalhando a medição */
const calm = (o = {}) => {
  const w = makeWorld(o)
  w.wave.timer = 1e9
  w.eventT = 1e9
  return w
}

describe('dia e noite', () => {
  it('a noite chega, muda as regras e termina', () => {
    const w = calm()
    const tower = w.buildings.find(b => b.type === 'torre_arqueiros')!
    const far = new Building('torre_arqueiros', 87, 75, 0)
    w.addBuilding(far)
    w.time = nightTime - 4
    steps(w, 0.5)
    expect(w.night).toBe(false)
    const day = towerRange(w, far)
    steps(w, 2)
    expect(w.night).toBe(true)
    expect(towerRange(w, far)).toBeLessThan(day)
    w.addBuilding(new Building('braseiro', 85, 75, 0))
    expect(towerRange(w, far)).toBe(day)
    expect(tower.alive).toBe(true)
    w.time = (DAY.dawn - DAY.start) * DAY.length - 0.2
    steps(w, 1)
    expect(w.night).toBe(false)
    expect(w.stats.nights).toBe(1)
  })
  it('criaturas noturnas aparecem, não travam a wave e somem com o sol', () => {
    const w = calm()
    w.wave.n = 6
    w.time = nightTime
    steps(w, 12)
    const strays = w.enemies.filter(e => e.stray)
    expect(strays.length).toBeGreaterThan(0)
    expect(waveEnemies(w)).toBe(0)
    w.hero.setPos(0, 12)
    w.time = (DAY.dawn - DAY.start) * DAY.length
    steps(w, 9)
    expect(w.enemies.filter(e => e.stray).length).toBe(0)
  })
  it('com o ciclo desligado nunca anoitece', () => {
    const w = calm()
    w.dayCycle = false
    w.time = nightTime
    steps(w, 1)
    expect(w.night).toBe(false)
  })
})

describe('eventos de mundo', () => {
  it.each(WORLD_EVENT_LIST.map(d => d.id))('%s começa, roda, sobrevive ao salvamento e termina', (id) => {
    const w = calm()
    w.wave.n = 8
    w.recalc()
    if (id === 'lua') w.time = nightTime
    w.step()
    startWorldEvent(w, id)
    steps(w, 4)
    expect(w.event?.id).toBe(id)
    const c = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(c.event?.id).toBe(id)
    c.wave.timer = 1e9
    steps(c, 80)
    expect(c.event).toBeNull()
    expect(c.eventT).toBeGreaterThan(0)
  })
  it('acontecem sozinhos ao longo da partida', () => {
    const w = makeWorld()
    w.wave.timer = 1e9
    w.wave.n = 5
    w.hero.invulnT = 1e9
    steps(w, 400)
    expect(w.stats.events).toBeGreaterThanOrEqual(2)
  })
  it('o mercador vende até três relíquias e cobra por elas', () => {
    const w = calm()
    startWorldEvent(w, 'mercador')
    w.res.gold = 1e5
    for (let i = 0; i < 3; i++) expect(buyFromMerchant(w)).toBeNull()
    expect(buyFromMerchant(w)).toBeTypeOf('string')
    expect(w.res.gold).toBeLessThan(1e5)
    expect(w.stats.items).toBe(3)
  })
  it('derrubar o goblin espalha o tesouro', () => {
    const w = calm()
    w.wave.n = 5
    startWorldEvent(w, 'goblin')
    const g = w.enemies.find(e => e.look === 'goblin')!
    steps(w, 1)
    kill(w, g, { type: 'fisico' })
    expect(w.pickups.length).toBeGreaterThanOrEqual(7)
    steps(w, 1)
    expect(w.event).toBeNull()
    expect(w.stats.goblins).toBe(1)
  })
})

describe('construtores', () => {
  it('consertam a base sozinhos cobrando recursos', () => {
    const w = calm()
    rich(w)
    expect(hireBuilder(w)).toBeNull()
    const t = w.buildings.find(b => b.type === 'torre_arqueiros')!
    t.hp = t.maxHp * 0.3
    const wood = w.res.wood
    steps(w, 25)
    expect(t.hp).toBeGreaterThan(t.maxHp * 0.98)
    expect(w.res.wood).toBeLessThan(wood + 25)
    expect(w.stats.repaired).toBeGreaterThan(0)
  })
  it('respeitam a pausa e o limite por nível do castelo', () => {
    const w = calm()
    rich(w)
    for (let i = 0; i < maxBuilders(w); i++) expect(hireBuilder(w)).toBeNull()
    expect(hireBuilder(w)).toBeTypeOf('string')
    w.autoRepair = false
    const t = w.buildings.find(b => b.type === 'torre_arqueiros')!
    t.hp = 50
    steps(w, 10)
    expect(t.hp).toBe(50)
    expect(deserialize(serialize(w)).builders.length).toBe(maxBuilders(w))
  })
})

describe('muralha que cresce', () => {
  it.each(MAP_IDS)('mapa %s: cada nível do castelo amplia a área e mantém uma saída', (map) => {
    const w = calm({ map })
    rich(w)
    let area = 0
    for (let l = 1; l <= 5; l++) {
      if (l > 1) expect(upgradeBuilding(w, w.castle.id)).toBeNull()
      steps(w, 4)
      const b = ringBounds(w)
      const a = (b.x1 - b.x0) * (b.z1 - b.z0)
      expect(a).toBeGreaterThan(area)
      area = a
      expect(w.nav.keepsExit(new Set(), w.castle)).toBe(true)
      if (l < 3) continue
      // sem buracos: toda célula seca do traçado tem muralha, portão ou outra construção
      w.nav.rebuild(w.buildings, w.castle)
      const open: string[] = []
      for (let i = b.x0; i <= b.x1; i++) for (const z of [b.z0, b.z1]) if (!w.nav.occ[cellIndex(i, z)] && w.map.terrain[cellIndex(i, z)] === T_FREE) open.push(`${i},${z}`)
      for (let i = b.z0; i <= b.z1; i++) for (const x of [b.x0, b.x1]) if (!w.nav.occ[cellIndex(x, i)] && w.map.terrain[cellIndex(x, i)] === T_FREE) open.push(`${x},${i}`)
      expect(open).toEqual([])
    }
  })
  it.each(MAP_IDS)('mapa %s: acima do nível 5, evoluir refaz o que caiu e traz torres novas', (map) => {
    const w = calm({ map })
    const up = () => { rich(w); expect(upgradeBuilding(w, w.castle.id)).toBeNull(); steps(w, 4) }
    while (w.castle.level < 6) up()
    const walls = () => w.buildings.filter(b => b.ring && (b.type === 'muralha' || b.type === 'portao'))
    const towers = () => w.buildings.filter(b => b.ring && b.def.attack).length
    const full = walls().length
    expect(full).toBeGreaterThan(60)
    for (let l = 7; l <= 12; l++) {
      const had = towers()
      for (const [i, b] of walls().entries()) if (i % 3 === 0) w.removeBuilding(b)
      up()
      expect(walls().length).toBe(full)
      expect(towers() - had).toBe(l <= 10 ? 2 : 0)
      expect(w.nav.keepsExit(new Set(), w.castle)).toBe(true)
    }
    // do nível 11 em diante o ganho é resistência, e ela volta igual do salvamento
    const wall = walls()[0]!
    const hp = wall.maxHp
    expect(deserialize(JSON.parse(JSON.stringify(serialize(w)))).buildings.find(b => b.cx === wall.cx && b.cz === wall.cz)!.maxHp).toBe(hp)
    up()
    expect(walls()[0]!.maxHp).toBeGreaterThan(hp)
  })
  it('partidas salvas antes da mudança ganham a muralha nova', () => {
    const w = calm()
    rich(w)
    upgradeBuilding(w, w.castle.id)
    upgradeBuilding(w, w.castle.id)
    steps(w, 4)
    const s = JSON.parse(JSON.stringify(serialize(w)))
    delete s.ring
    s.buildings = s.buildings.filter((b: { g: boolean; t: string }) => !(b.g && (b.t === 'muralha' || b.t === 'portao')))
    for (let i = 64; i <= 85; i++) if (i < 73 || i > 76) for (const z of [64, 85]) s.buildings.push({ t: 'muralha', cx: i, cz: z, r: 0, l: 3, hp: 100, b: 0, g: true })
    const c = deserialize(s)
    const b = ringBounds(c)
    expect(c.buildings.some(x => x.ring && x.type === 'muralha' && x.cz === 64 && x.cx > b.x0 && x.cx < b.x1 && b.z0 !== 64)).toBe(false)
    expect(c.buildings.filter(x => x.ring && x.cx === b.x0).length).toBeGreaterThan(10)
  })
})

describe('exército', () => {
  it('acompanha a força dos inimigos wave a wave', () => {
    // dano por golpe do soldado sobre a vida do inimigo equivalente, em relação à wave 1
    const w = calm()
    const ratio = (n: number, castle: number, level: number) => {
      w.wave.n = n
      w.castle.level = castle
      w.recalc()
      const lvl = 1 + (level - 1) * BALANCE.army.levelBonus
      return { atk: (w.army.dmg * lvl) / BALANCE.waves.hpScale(n), def: (w.army.hp * lvl) / BALANCE.waves.dmgScale(n) }
    }
    const base = ratio(1, 1, 1)
    for (const [n, c, l] of [[10, 2, 3], [20, 3, 5], [30, 4, 7], [50, 5, 11]] as const) {
      const r = ratio(n, c, l)
      expect(r.atk / base.atk, `ataque na wave ${n}`).toBeGreaterThan(0.85)
      expect(r.def / base.def, `defesa na wave ${n}`).toBeGreaterThan(0.95)
      expect(r.atk / base.atk, `ataque na wave ${n}`).toBeLessThan(2.2)
    }
  })
  it.each([3, 5])('com castelo nível %i, sai pelo portão para derrubar catapulta que atira de longe', (lvl) => {
    const w = calm()
    rich(w)
    for (let l = 1; l < lvl; l++) upgradeBuilding(w, w.castle.id)
    steps(w, 3)
    for (let i = 0; i < 6; i++) w.addSoldier('espadachim', i - 3, 14, 6)
    setCommand(w, 'castelo')
    w.hero.setPos(0, 14)
    for (const b of w.buildings) if (b.def.attack) b.cd = 1e9
    const cat = spawnFoe(w, 'catapulta_ini', 50, 26)
    cat.speed = 0
    damage(w, w.castle, 5, { type: 'fisico', from: cat })
    for (let i = 0; i < 40 * 30 && cat.alive; i++) {
      cat.hotAt = w.time
      w.step()
    }
    expect(cat.alive).toBe(false)
    steps(w, 16)
    // terminada a investida, todos voltam
    for (const s of w.soldiers) expect(Math.hypot(s.x, s.z)).toBeLessThan(20)
  })
  it('a ordem Manter posição impede a investida', () => {
    const w = calm()
    setCommand(w, 'manter')
    const e = spawnFoe(w, 'arqueiro_ini', 0, 44)
    e.hotAt = w.time
    w.step()
    expect(w.sortie).toBeNull()
  })
  it('recrutas de guerras avançadas não chegam no nível 1', () => {
    const w = calm()
    startWave(w)
    w.wave.n = 30
    expect(w.recruitLevel()).toBeGreaterThanOrEqual(6)
  })
})

describe('obra em nível alto', () => {
  const spot = (w: W) => {
    for (let z = 44; z < 60; z++) for (let x = 40; x < 62; x++) if (!validatePlacement(w, 'torre_canhao', x, z, 0)) return [x, z] as const
    throw new Error('sem lugar livre')
  }
  const grown = (l: number) => {
    const w = calm()
    rich(w)
    while (w.castle.level < l) upgradeBuilding(w, w.castle.id)
    rich(w)
    return w
  }
  it('nasce no nível do castelo e custa a soma das evoluções', () => {
    const w = grown(4)
    const [x, z] = spot(w)
    const cost = buildCost(w, 'torre_canhao', 4)
    const gold = w.res.gold
    expect(placeBuilding(w, 'torre_canhao', x, z, 0, 4)).toBeNull()
    const b = w.buildings.at(-1)!
    expect(b.level).toBe(4)
    expect(gold - w.res.gold).toBe(cost.gold)
    expect(cost.gold!).toBeGreaterThan(buildCost(w, 'torre_canhao', 1).gold! * 3)
    steps(w, 12)
    expect(b.ready).toBe(true)
    // igual a uma torre evoluída passo a passo
    const c = new Building('torre_canhao', 5, 5, 0)
    c.level = 4
    w.addBuilding(c)
    expect([b.maxHp, b.armor]).toEqual([c.maxHp, c.armor])
  })
  it('não passa do nível do castelo nem do limite da construção', () => {
    const w = grown(2)
    const [x, z] = spot(w)
    expect(placeBuilding(w, 'torre_canhao', x, z, 0, 9)).toBeNull()
    expect(w.buildings.at(-1)!.level).toBe(2)
    w.castle.level = 40
    expect(maxBuildLevel(w, 'torre_canhao')).toBe(10)
  })
})
