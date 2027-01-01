import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { cellIndex, GRID, T_WATER, toCell, WorldMap } from '../../app/game/core/WorldMap'
import { BALANCE } from '../../app/game/data/balance'
import { MAP_IDS, MAPS } from '../../app/game/data/maps'
import { makeEnemy } from '../../app/game/entities/Enemy'
import { kill } from '../../app/game/systems/CombatSystem'
import { placeBuilding } from '../../app/game/systems/ConstructionSystem'
import { fortPop, poiKnown, poiOptions, poiWave, refreshCamps, checkCamps, region, scoutRange, usePoi } from '../../app/game/systems/PoiSystem'
import { landCleared, landEnergy, landRange, landSpeed, landWave, rebuildBridge, sap, updateLand, warm } from '../../app/game/systems/TerritorySystem'
import { makeWorld } from '../helpers/bot'

const world = (map: string) => { const w = makeWorld({ seed: 6, map }); w.eventT = 1e9; w.wave.timer = 1e9; w.soldiers.length = 0; w.hero.invulnT = 1e9; w.step(); return w }
const phase = (w: World) => { w.land.t = 0; if (w.map.def.land.phase.night) w.night = true; updateLand(w, 0.01) }
const run = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const foe = (w: World, x: number, z: number) => { const u = makeEnemy('recruta_ini', 1, 1, false); u.setPos(x, z); w.enemies.push(u); return u }
const poi = (w: World, k: string) => w.map.pois.find(p => p.kind === k)!

describe('mapas', () => {
  it('oito mapas de 300 m, com nome, regra, fase, relíquia e paleta completos', () => {
    expect(MAP_IDS).toHaveLength(8)
    expect(BALANCE.map.size).toBe(300)
    for (const d of Object.values(MAPS)) {
      expect(d.land.rule.length, d.id).toBeGreaterThan(20)
      expect(Object.keys(d.land.relic.mods).length).toBeGreaterThan(1)
      expect(Object.values(d.palette).every(c => /^#[0-9a-f]{6}$/.test(c))).toBe(true)
    }
  })
  it.each(MAP_IDS)('%s: todas as entradas chegam ao castelo e os pontos novos couberam', (id) => {
    const m = new WorldMap(MAPS[id]!)
    expect(m.linked()).toBe(true)
    const kinds = m.pois.map(p => p.kind)
    for (const k of ['vila', 'forja', 'altar', 'observatorio', 'templo', 'cemiterio', 'caverna', 'ninho', 'portal', 'fortaleza']) expect(kinds, `${id} ${k}`).toContain(k)
    expect(kinds.filter(k => k === 'fortaleza')).toHaveLength(2)
  })
  it('os pontos antigos mantêm número, tipo e lugar', () => {
    const old = new WorldMap(MAPS.esmeralda!).pois.filter(p => !p.late)
    expect(old).toHaveLength(31)
    expect(old.slice(0, 5).map(p => [p.id, p.kind])).toEqual([[1, 'veio'], [2, 'veio'], [3, 'mina'], [4, 'mina'], [5, 'lenha']])
    expect(old.at(-1)!.id).toBe(31)
  })
})

describe('regras de território', () => {
  it('mata: ponte cai sem isolar o castelo, desvia a horda e é reconstruída', () => {
    const w = world('esmeralda')
    expect(sap(w)).toBe(true)
    expect(w.map.linked()).toBe(true)
    const b = w.map.bridges[w.land.down]!
    expect(w.map.terrain[cellIndex(toCell(b.x), toCell(b.z))]).toBe(T_WATER)
    for (const s of w.map.spawns) { const p = w.nav.nearestFree(s.x, s.z, 1); expect(w.nav.toCastle.dist[cellIndex(toCell(p.x), toCell(p.z))]!).toBeLessThan(1e8) }
    w.hero.setPos(b.x + 9, b.z)
    w.res.wood = 0
    expect(rebuildBridge(w)).toBe('Recursos insuficientes')
    w.res.wood = w.res.stone = 999
    expect(rebuildBridge(w)).toBeNull()
    expect([w.land.down, !!b.down]).toEqual([-1, false])
  })
  it('mata: emboscada traz lobos, e o incêndio queima árvores e pode ser apagado', () => {
    const w = world('esmeralda')
    let wolf = 0
    let fire = 0
    for (let i = 0; i < 12; i++) { phase(w); wolf += +w.enemies.some(e => e.look === 'lobo'); fire += +w.land.spots.some(s => s.kind === 'fogo'); phase(w) }
    expect([wolf > 0, fire > 0]).toEqual([true, true])
    w.enemies = []
    w.land.spots.length = 1
    w.land.t = 1e9
    run(w, 20)
    expect(w.land.ash.length).toBeGreaterThan(0)
    const q = w.land.spots[0]!
    q.t = 99
    w.hero.setPos(q.x, q.z)
    run(w, 4)
    expect(w.land.spots).toHaveLength(0)
  })
  it('gelo: a rota aguenta o herói, quebra sob uma tropa e congela de novo', () => {
    const w = world('gelida')
    const c = w.map.crossings[0]!
    expect(w.map.crossings.length).toBeGreaterThan(0)
    w.hero.setPos(c.x, c.z)
    run(w, 5)
    expect(w.land.cross[0]!.on).toBe(true)
    w.hero.setPos(0, 12)
    for (let i = 0; i < 14; i++) { const u = foe(w, c.x + (i % 4) - 2, c.z + (i % 3) - 1); u.speed = 0; u.hp = u.maxHp = 1e5 }
    run(w, 5)
    expect(w.land.cross[0]!.on).toBe(false)
    expect(w.enemies.some(u => u.hp < u.maxHp * 0.8)).toBe(true)
    w.enemies = []
    run(w, BALANCE.land.ice.freeze + 1)
    expect(w.land.cross[0]!.on).toBe(true)
  })
  it('gelo: a nevasca fere longe do fogo e poupa quem está na fogueira', () => {
    const w = world('gelida')
    const p = poi(w, 'fogueira')
    w.hero.setPos(p.x + 4, p.z)
    phase(w)
    const a = w.addSoldier('golem', p.x + 3, p.z)
    expect(warm(w, a.x, a.z)).toBe(false)
    run(w, 3)
    expect(a.hp).toBeLessThan(a.maxHp)
    expect(w.hero.chillT).toBeGreaterThan(0)
    w.res.wood = 99
    usePoi(w, p)
    expect(warm(w, a.x, a.z)).toBe(true)
  })
  it('lava: a erupção avisa antes e, no fim, abre passagens por um tempo', () => {
    const w = world('cinzas')
    foe(w, 60, 60)
    phase(w)
    run(w, 2)
    expect(w.telegraphs.length).toBeGreaterThan(0)
    phase(w)
    expect(w.land.cross.every(c => c.on)).toBe(true)
    run(w, BALANCE.land.basalt + 1)
    expect(w.land.cross.some(c => c.on)).toBe(false)
  })
  it('deserto: sol cansa, oásis descansa, tempestade encurta a visão e a areia segura o passo', () => {
    const w = world('deserto')
    w.hero.setPos(70, 70)
    expect(landEnergy(w)).toBe(BALANCE.land.sunEnergy)
    const o = poi(w, 'oasis')
    w.hero.setPos(o.x, o.z)
    expect(landEnergy(w)).toBe(1)
    phase(w)
    expect(landRange(w, null)).toBe(BALANCE.land.sandSight)
    const k = w.map.bed.indexOf(1)
    const x = (k % GRID + 0.5) * 2 - 150
    const z = (Math.floor(k / GRID) + 0.5) * 2 - 150
    w.hero.setPos(x, z)
    expect([w.map.terrain[k], landSpeed(w, w.hero)]).toEqual([0, BALANCE.land.mud])
    expect(placeBuilding(w, 'muralha', k % GRID, Math.floor(k / GRID), 0)).toBeTruthy()
  })
  it('pântano: mortos voltam, menos os queimados', () => {
    const rise = (type: 'fisico' | 'fogo') => {
      const w = world('pantano')
      phase(w)
      for (let i = 0; i < 60; i++) kill(w, foe(w, 70, 70), { type })
      w.enemies = []
      run(w, 1.2)
      return w.enemies.filter(e => e.def === 'esqueleto').length
    }
    expect(rise('fisico')).toBeGreaterThan(8)
    expect(rise('fogo')).toBe(0)
  })
  it('lua negra: escurece cedo, rende cristal por wave e esconde inimigos na lua cheia', () => {
    const w = world('lua')
    w.time = 300 * 0.3
    expect(w.clock).toBeGreaterThan(0.56)
    const c = w.res.crystals
    landCleared(w, 3)
    expect(w.res.crystals).toBe(c + 1)
    phase(w)
    w.enemies = []
    const u = foe(w, 100, 90)
    u.speed = 0
    w.time = 130
    run(w, 1)
    expect(u.hid).toBe(true)
  })
  it('celestial: o vento abre a ponte de luz, e inimigo empurrado no vão cai', () => {
    const w = world('celestial')
    expect(w.land.cross.some(c => c.on)).toBe(false)
    phase(w)
    expect(w.land.cross.every(c => c.on)).toBe(true)
    phase(w)
    const x = 130
    const z = w.map.riverZ(x)
    const u = foe(w, x, z + 5.2)
    u.kz = -9
    w.step()
    expect(u.alive).toBe(false)
  })
  it('abismo: fendas abrem por wave, ferem aliados, curam inimigos e fecham com o herói em cima', () => {
    const w = world('abismo')
    w.wave.n = 3
    for (let i = 0; i < 5; i++) landWave(w)
    expect(w.land.spots).toHaveLength(BALANCE.land.rift.count)
    const q = w.land.spots[0]!
    w.hero.setPos(q.x + 7, q.z)
    w.command = 'manter'
    const a = w.addSoldier('golem', q.x, q.z)
    const u = foe(w, q.x + 1, q.z)
    a.dmg = u.dmg = u.speed = 0
    u.maxHp = 1e5
    u.hp = 5e4
    run(w, 2)
    expect(a.hp).toBeLessThan(a.maxHp)
    expect(u.hp).toBeGreaterThan(5e4)
    w.hero.setPos(q.x, q.z)
    run(w, BALANCE.land.rift.seal + 1)
    expect(w.land.spots).not.toContain(q)
  })
  it('a relíquia de cada mapa chega uma vez, na wave 20', () => {
    for (const id of MAP_IDS) {
      const w = world(id)
      const n = () => [...w.bag, ...Object.values(w.equipped)].filter(i => i?.unique === 'reliquia').length
      landCleared(w, 19)
      expect(n()).toBe(0)
      landCleared(w, 20)
      landCleared(w, 21)
      expect(n(), id).toBe(1)
    }
  })
})

describe('pontos do mapa', () => {
  it('forte: aparece na wave 5, manda reforços, cai, e é ocupado ou demolido', () => {
    const w = world('esmeralda')
    const [a, b] = w.map.pois.filter(p => p.kind === 'fortaleza')
    refreshCamps(w)
    expect(region(w, a!)).toBe('neutra')
    w.wave.n = 6
    refreshCamps(w)
    expect(region(w, a!)).toBe('inimiga')
    expect(poiKnown(w, a!)).toBe(false)
    const n = w.enemies.filter(e => !e.camp).length
    poiWave(w)
    expect(w.enemies.filter(e => !e.camp).length).toBeGreaterThan(n)
    w.hero.setPos(a!.x + 12, a!.z)
    refreshCamps(w)
    expect([poiKnown(w, a!), region(w, a!)]).toEqual([true, 'contestada'])
    w.enemies = []
    checkCamps(w)
    w.res = { gold: 1e4, wood: 1e4, stone: 1e4, crystals: 9 }
    const pop = w.popMax
    expect(poiOptions(w, a!).map(o => o.id)).toEqual(['tomar', 'demolir'])
    expect(usePoi(w, a!)).toBeNull()
    expect([w.popMax - pop, fortPop(w), region(w, a!)]).toEqual([4, 4, 'aliada'])
    usePoi(w, b!, 'demolir')
    expect([region(w, b!), poiOptions(w, b!)]).toEqual(['neutra', []])
  })
  it('todo ponto com opção funciona, cobra o preço e não se repete de graça', () => {
    for (const id of MAP_IDS) {
      const w = world(id)
      w.wave.n = 12
      refreshCamps(w)
      w.enemies = []
      checkCamps(w)
      w.hero.mana = 999
      w.equipped.arma ??= { uid: 'x', kind: 'arma', name: 'a', icon: 'a', rarity: 'raro', ilvl: 1, plus: 0, mods: { dmg: 1 } }
      for (const p of w.map.pois) for (const o of poiOptions(w, p)) {
        w.res = { gold: 0, wood: 0, stone: 0, crystals: 0 }
        if (o.cost) expect(usePoi(w, p, o.id), p.kind).toBe('Recursos insuficientes')
        w.res = { gold: 1e5, wood: 1e5, stone: 1e5, crystals: 99 }
        if (!poiOptions(w, p).some(q => q.id === o.id)) continue
        expect(usePoi(w, p, o.id), p.kind).toBeNull()
        w.hero.mana = 999
        if (o.id !== 'viajar') expect(poiOptions(w, p).some(q => q.id === o.id), p.kind).toBe(false)
      }
      expect(w.hero.hp).toBeGreaterThan(0)
    }
  })
  it('renda para quando a região é contestada; observatório aumenta o alcance', () => {
    const w = world('esmeralda')
    const p = poi(w, 'vila')
    w.res = { gold: 999, wood: 999, stone: 999, crystals: 0 }
    usePoi(w, p)
    expect(region(w, p)).toBe('aliada')
    foe(w, p.x + 5, p.z)
    expect(region(w, p)).toBe('contestada')
    expect(scoutRange(w)).toBe(1)
    usePoi(w, poi(w, 'observatorio'))
    expect(scoutRange(w)).toBeGreaterThan(1)
  })
})

it('território inteiro volta do save, e partida antiga abre com o estado inicial', () => {
  const w = world('esmeralda')
  sap(w)
  phase(w)
  w.land.spots.push({ kind: 'fogo', x: 60, z: 60, r: 5, t: 9, seal: 1 })
  w.land.ash.push(w.map.trees.findIndex(t => t.solid))
  const s = JSON.parse(JSON.stringify(serialize(w)))
  const n = deserialize(structuredClone(s))
  expect(n.land).toEqual(w.land)
  expect([...n.map.terrain]).toEqual([...w.map.terrain])
  delete s.land
  s.pois = s.pois.filter((p: { id: number }) => p.id <= 31)
  const old = deserialize(s)
  expect([old.land.down, old.pois.length]).toEqual([-1, w.pois.length])
  run(old, 2)
  const g = world('gelida')
  g.map.setCrossing(g.map.crossings[0]!, false)
  g.land.cross[0]!.on = false
  const r = deserialize(JSON.parse(JSON.stringify(serialize(g))))
  expect([...r.map.terrain]).toEqual([...g.map.terrain])
})
