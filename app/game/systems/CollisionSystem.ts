import { CELL, cellCenter, cellIndex, GRID, HALF, T_FREE, toCell } from '../core/WorldMap'
import type { Actor } from '../entities/Actor'
import { ALLY } from '../entities/Actor'
import type { Building } from '../entities/Building'
import type { World } from '../core/World'

/** Resolve colisão círculo × células sólidas (terreno, construções) e troncos de árvore. */
export function resolveCollision(w: World, a: Actor, bodyRadius: number) {
  const r = Math.min(bodyRadius, 0.85)
  const lim = HALF - 2.2
  if (a.x < -lim) a.x = -lim
  else if (a.x > lim) a.x = lim
  if (a.z < -lim) a.z = -lim
  else if (a.z > lim) a.z = lim
  const { map, nav } = w
  const cx = toCell(a.x)
  const cz = toCell(a.z)
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const nx = cx + i
      const nz = cz + j
      if (nx < 0 || nz < 0 || nx >= GRID || nz >= GRID) continue
      const k = cellIndex(nx, nz)
      const tree = map.treeCell[k]!
      if (tree) {
        const t = map.trees[tree - 1]!
        const rr = r + 0.45 * t.s
        const dx = a.x - t.x
        const dz = a.z - t.z
        const d2 = dx * dx + dz * dz
        if (d2 < rr * rr && d2 > 1e-6) {
          const d = Math.sqrt(d2)
          a.x = t.x + (dx / d) * rr
          a.z = t.z + (dz / d) * rr
        }
        continue
      }
      let solid = map.terrain[k] !== T_FREE
      if (!solid && nav.occ[k]) {
        const b = w.buildingById.get(nav.occ[k]!)
        solid = !!b && b.alive && !b.def.walkable && !(b.def.gate && a.team === ALLY)
      }
      if (!solid) continue
      const mx = cellCenter(nx)
      const mz = cellCenter(nz)
      const h = CELL / 2
      const qx = a.x < mx - h ? mx - h : a.x > mx + h ? mx + h : a.x
      const qz = a.z < mz - h ? mz - h : a.z > mz + h ? mz + h : a.z
      const dx = a.x - qx
      const dz = a.z - qz
      const d2 = dx * dx + dz * dz
      if (d2 > r * r) continue
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2)
        a.x = qx + (dx / d) * r
        a.z = qz + (dz / d) * r
      } else if (i !== 0 || j !== 0) {
        // dentro da célula vizinha: empurra de volta para a célula atual
        if (i !== 0) a.x = mx - i * (h + r)
        else a.z = mz - j * (h + r)
      } else {
        const p = nav.nearestFree(a.x, a.z, a.team)
        const ddx = p.x - a.x
        const ddz = p.z - a.z
        const d = Math.sqrt(ddx * ddx + ddz * ddz) || 1
        const s = Math.min(d, 0.6)
        a.x += (ddx / d) * s
        a.z += (ddz / d) * s
      }
    }
  }
}

/** Distância entre as bordas de dois atores (retângulo para construções). */
export function edgeDist(a: Actor, b: Actor): number {
  if (b.kind === 'building') {
    const bb = b as Building
    const dx = Math.max(0, Math.abs(a.x - b.x) - bb.hw)
    const dz = Math.max(0, Math.abs(a.z - b.z) - bb.hd)
    return Math.sqrt(dx * dx + dz * dz) - a.radius
  }
  const dx = a.x - b.x
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dz * dz) - a.radius - b.radius
}

export function pointToActor(x: number, z: number, b: Actor): number {
  if (b.kind === 'building') {
    const bb = b as Building
    const dx = Math.max(0, Math.abs(x - b.x) - bb.hw)
    const dz = Math.max(0, Math.abs(z - b.z) - bb.hd)
    return Math.sqrt(dx * dx + dz * dz)
  }
  const dx = x - b.x
  const dz = z - b.z
  return Math.max(0, Math.sqrt(dx * dx + dz * dz) - b.radius)
}
