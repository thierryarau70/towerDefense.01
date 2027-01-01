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
  it('o traçado muda de verdade: rios, pontes, estradas, lagos e morros', () => {
    const l = Array.from({ length: 24 }, (_, i) => landOf(MAPS.esmeralda!, 500 + i * 31).shape!)
    expect(new Set(l.map(s => s.id)).size).toBeGreaterThanOrEqual(4)
    const maps = l.slice(0, 10).map((_, i) => new WorldMap(landOf(MAPS.esmeralda!, 500 + i * 31)))
    expect(new Set(maps.map(m => m.bridges.map(b => `${Math.round(b.x)},${Math.round(b.z)}`).join())).size).toBe(10)
    expect(maps.some(m => m.lakes.length)).toBe(true)
    expect(new Set(maps.map(m => Math.round(m.spawns[0]!.x / 10))).size).toBeGreaterThan(3)
  })
  it('todo terreno tem pontes, os pontos do mapa e caminho das entradas e dos pontos até o castelo', () => {
    for (const d of Object.values(MAPS)) for (const seed of [1234, 88]) {
      const a = new WorldMap(d)
      const b = new WorldMap(landOf(d, seed))
      expect(b.pois.map(p => p.kind).sort(), d.id).toEqual(a.pois.map(p => p.kind).sort())
      expect(b.bridges.length, d.id).toBeGreaterThanOrEqual(2)
      expect(b.linked(), d.id).toBe(true)
      expect(b.isTerrainSolid(0, 12)).toBe(false)
      for (const q of b.spawns) expect(b.isTerrainSolid(q.x, q.z), `${d.id} ${q.x} ${q.z}`).toBe(false)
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
