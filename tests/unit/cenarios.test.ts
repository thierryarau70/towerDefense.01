import { describe, expect, it } from 'vitest'
import { WorldMap } from '../../app/game/core/WorldMap'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { BIOMES, biomeAt, dressed, landOf } from '../../app/game/data/biomes'
import { MAPS } from '../../app/game/data/maps'
import { ICONS } from '../../app/utils/icons'
import { biomeOf } from '../../app/game/systems/EraSystem'
import { makeWorld } from '../helpers/bot'

const sign = (m: WorldMap) => [m.def.riverOffset, m.trees.length, ...m.pois.slice(0, 6).map(p => `${Math.round(p.x)},${Math.round(p.z)}`)].join('|')

describe('terreno de cada partida', () => {
  it('sementes diferentes dão mapas diferentes; a mesma dá o mesmo', () => {
    const of = (n?: number) => sign(new WorldMap(landOf(MAPS.esmeralda!, n)))
    expect(new Set([of(), of(1), of(2), of(3)]).size).toBe(4)
    expect(of(2)).toBe(of(2))
  })
  it('sem semente (partidas antigas e campanha) o mapa é o original', () => {
    expect(landOf(MAPS.lua!)).toBe(MAPS.lua)
    expect(makeWorld({ seed: 4 }).map.def).toBe(MAPS.esmeralda)
  })
  it('a partida salva volta com o mesmo terreno', () => {
    const w = makeWorld({ seed: 4, land: 77 })
    const b = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(sign(b.map)).toBe(sign(w.map))
    expect(sign(w.map)).not.toBe(sign(makeWorld({ seed: 4 }).map))
  })
  it('todo terreno mantém duas pontes e os pontos do mapa', () => {
    for (const d of Object.values(MAPS)) {
      const a = new WorldMap(d)
      const b = new WorldMap(landOf(d, 1234))
      expect(b.pois.map(p => p.kind).sort(), d.id).toEqual(a.pois.map(p => p.kind).sort())
      expect(b.bridges.length, d.id).toBe(2)
    }
  })
})

describe('cenário ao longo da partida', () => {
  it('começa no do mapa e muda a cada dez waves, sem repetir o anterior', () => {
    for (const home of Object.keys(MAPS)) for (const seed of [1, 2, 3, 4, 5, 6]) {
      const l = Array.from({ length: 15 }, (_, d) => biomeAt(home, d * 10 + 1, seed))
      expect(l[0]).toBe(home)
      for (let d = 0; d < 15; d++) {
        expect(l[d]! in BIOMES, l[d]).toBe(true)
        expect(biomeAt(home, d * 10 + 10, seed)).toBe(l[d])
        if (d) expect(l[d], `${home} ${seed} ${d}`).not.toBe(l[d - 1])
      }
    }
  })
  it('partidas diferentes seguem caminhos diferentes', () => {
    const way = (s: number) => [11, 21, 31, 61, 71, 91].map(n => biomeAt('esmeralda', n, s)).join()
    expect(new Set(Array.from({ length: 12 }, (_, s) => way(s))).size).toBeGreaterThan(6)
  })
  it('troca só a aparência: regra, renda e leito especial do mapa ficam', () => {
    for (const d of Object.values(MAPS)) for (const b of Object.values(BIOMES)) {
      const m = dressed(d, b.id)
      expect([m.seed, m.riverOffset, m.forest, m.land.id, m.land.phase]).toEqual([d.seed, d.riverOffset, d.forest, d.land.id, d.land.phase])
      if (!['agua', 'vazio'].includes(d.riverKind)) expect([m.riverKind, m.palette.water]).toEqual([d.riverKind, d.palette.water])
      expect(ICONS[b.icon], b.icon).toBeTruthy()
    }
  })
  it('muda já na preparação da dezena, e a campanha não muda', () => {
    const w = makeWorld({ seed: 4 })
    expect(biomeOf(w)).toBe('esmeralda')
    w.wave.n = 10
    w.wave.plan.wave = 11
    expect(biomeOf(w)).not.toBe('esmeralda')
    const c = makeWorld({ seed: 4, mode: 'campanha', chapter: 1 })
    c.wave.plan.wave = 11
    expect(biomeOf(c)).toBe(c.map.def.id)
  })
})
