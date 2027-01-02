import { describe, expect, it } from 'vitest'
import { moveBuilding, placeBuilding, snap, validateMove } from '../../app/game/systems/ConstructionSystem'
import type { Building } from '../../app/game/entities/Building'
import type { World } from '../../app/game/core/World'
import { makeWorld } from '../helpers/bot'

function tower(w: World): Building {
  Object.assign(w.res, { gold: 9e4, wood: 9e4, stone: 9e4 })
  for (let i = 0; i < 400; i++) {
    const s = snap('torre_arqueiros', 0, Math.cos(i * 0.7) * (12 + i * 0.05), Math.sin(i * 0.7) * (12 + i * 0.05))
    if (!placeBuilding(w, 'torre_arqueiros', s.cx, s.cz, 0)) { const b = w.buildings.at(-1)!; b.buildT = 0; return b }
  }
  throw new Error('sem lugar')
}
const spot = (w: World, b: Building) => {
  for (let dz = -12; dz <= 12; dz++) for (let dx = -12; dx <= 12; dx++) if (Math.abs(dx) + Math.abs(dz) > 3 && !validateMove(w, b, b.cx + dx, b.cz + dz, 0)) return { cx: b.cx + dx, cz: b.cz + dz }
  throw new Error('sem destino')
}

describe('mover torres', () => {
  it('muda de lugar de graça e leva junto a evolução da fila', () => {
    const w = makeWorld()
    const b = tower(w)
    const to = spot(w, b)
    const old = { cx: b.cx, cz: b.cz, x: b.x }
    w.queue.push({ k: 'nivel', cx: b.cx, cz: b.cz, to: 2 })
    const gold = w.res.gold
    const n = w.buildings.length
    expect(moveBuilding(w, b.id, to.cx, to.cz, 0)).toBeNull()
    expect([b.cx, b.cz]).toEqual([to.cx, to.cz])
    expect(b.x === old.x && b.cz === old.cz).toBe(false)
    expect(w.queue[0]).toMatchObject({ cx: to.cx, cz: to.cz })
    expect(w.res.gold).toBe(gold)
    expect(w.buildings.length).toBe(n)
    // o lugar antigo fica livre para outra obra
    expect(placeBuilding(w, 'torre_arqueiros', old.cx, old.cz, 0)).toBeNull()
  })

  it('pode deslizar sobre o próprio espaço', () => {
    const w = makeWorld()
    const b = tower(w)
    expect(validateMove(w, b, b.cx, b.cz, 0)).toBeNull()
  })

  it('não move durante a horda, em obra, nem o castelo', () => {
    const w = makeWorld()
    const b = tower(w)
    const to = spot(w, b)
    b.buildT = 3
    expect(moveBuilding(w, b.id, to.cx, to.cz, 0)).toBe('Ainda em obras')
    b.buildT = 0
    w.wave.phase = 'combate'
    expect(moveBuilding(w, b.id, to.cx, to.cz, 0)).toBe('Só entre as waves')
    w.wave.phase = 'prep'
    expect(moveBuilding(w, w.castle.id, to.cx, to.cz, 0)).toBe('Esta construção não sai do lugar')
  })
})
