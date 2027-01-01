import { describe, expect, it } from 'vitest'
import { EXT, WorldMap } from '~/game/core/WorldMap'
import { MAPS } from '~/game/data/maps'
import { drawnHeight, makeSkin, surface } from '~/game/graphics/ground'
import { QUALITY } from '~/game/graphics/quality'

/** pontos do vale em que o terreno desenhado passa por cima de um aviso pousado no relevo */
const buried = (map: WorldMap, at: (x: number, z: number) => number) => {
  let bad = 0
  let n = 0
  for (let x = -90; x <= 90; x += 1.7) for (let z = -90; z <= 90; z += 1.7) { n++; if (at(x, z) + 0.09 < drawnHeight(map, x, z)) bad++ }
  return bad / n
}

describe('marcas no chão', () => {
  it.each(Object.keys(MAPS))('%s: na Baixa, o terreno não cobre os avisos', (id) => {
    const m = new WorldMap(MAPS[id]!)
    makeSkin(m, Math.round((EXT * 2) / QUALITY.baixa.terrainStep))
    const before = buried(m, (x, z) => m.height(x, z))
    expect(before).toBeGreaterThan(0)
    expect(buried(m, (x, z) => surface(m, x, z))).toBe(0)
  })
  it('nos vértices da malha a altura é a do relevo', () => {
    const m = new WorldMap(MAPS.esmeralda!)
    const s = makeSkin(m, 80)
    for (const [i, j] of [[3, 7], [40, 41], [62, 12]] as const) expect(drawnHeight(m, i * s.step - EXT, j * s.step - EXT)).toBeCloseTo(m.groundHeight(i * s.step - EXT, j * s.step - EXT), 4)
  })
})
