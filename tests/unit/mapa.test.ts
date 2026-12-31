import { describe, expect, it } from 'vitest'
import { deserialize, isSnapshot, serialize } from '../../app/game/core/Serializer'
import { cellIndex, GRID, HALF, toCell, WorldMap } from '../../app/game/core/WorldMap'
import { MAPS } from '../../app/game/data/maps'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'
import old from '../fixtures/partida-mapa-200.json'

describe('vale maior', () => {
  it.each(Object.keys(MAPS))('%s: todas as entradas e pontos chegam ao castelo', (id) => {
    const m = new WorldMap(MAPS[id]!)
    const w = makeWorld({ map: id })
    expect(HALF * 2).toBe(300)
    expect(m.pois.length).toBeGreaterThanOrEqual(24)
    expect(m.pois.some(p => Math.hypot(p.x, p.z) > 100)).toBe(true)
    for (const p of [...m.spawns, ...m.pois]) {
      const q = w.nav.nearestFree(p.x, p.z, 1)
      expect(Math.hypot(q.x - p.x, q.z - p.z), JSON.stringify(p)).toBeLessThan(9)
      expect(w.nav.toCastle.dist[cellIndex(toCell(q.x), toCell(q.z))]).toBeLessThan(1e6)
    }
  })
  it('a horda chega ao castelo em tempo parecido com o do mapa antigo', () => {
    const w = makeWorld()
    w.wave.timer = w.eventT = 1e9
    for (let side = 0; side < 4; side++) {
      const s = w.map.spawns[side]!
      const e = spawnFoe(w, 'orc', s.x, s.z)
      e.maxHp = e.hp = 1e9
      let t = 0
      while (Math.hypot(e.x, e.z) > 30 && t < 120) { w.step(); t += 1 / 30 }
      // no mapa de 200 m eram 62 m de caminhada em linha reta
      expect(t * e.speed, `lado ${side}`).toBeLessThan(62 * 1.75)
      e.alive = false
      w.enemies.length = 0
    }
  })
  it('partida salva no mapa antigo continua com a fortaleza no lugar', () => {
    const s = JSON.parse(JSON.stringify(old))
    expect(isSnapshot(s)).toBe(true)
    const w = deserialize(s)
    expect(w.buildings.length).toBe(s.buildings.length)
    const d = (GRID - 100) / 2
    for (const b of s.buildings) expect(w.buildings.some(x => x.type === b.t && x.cx === b.cx + d && x.cz === b.cz + d && x.level === b.l), JSON.stringify(b)).toBe(true)
    expect(w.castle.x).toBe(0)
    expect(w.castle.z).toBe(0)
    expect(w.soldiers.length).toBe(s.soldiers.length)
    for (const u of [...w.soldiers, w.hero]) expect(w.nav.allyCost[cellIndex(toCell(u.x), toCell(u.z))]).toBeGreaterThan(0)
    // salvar e reabrir de novo não desloca outra vez
    const again = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(again.buildings.map(b => [b.type, b.cx, b.cz])).toEqual(w.buildings.map(b => [b.type, b.cx, b.cz]))
    for (let i = 0; i < 300; i++) w.step()
    expect(w.castle.hp).toBeGreaterThan(0)
  })
})
