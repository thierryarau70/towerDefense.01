import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { FaunaRenderer } from '../../app/game/graphics/FaunaRenderer'
import { SHARED, type MaterialSet } from '../../app/game/graphics/materials'
import { QUALITY } from '../../app/game/graphics/quality'
import { SCAR, ScarRenderer } from '../../app/game/graphics/ScarRenderer'
import { MAPS } from '../../app/game/data/maps'
import { Bot, makeWorld } from '../helpers/bot'

const mat = () => new THREE.MeshStandardMaterial()
const mats = { unit: mat(), building: mat(), prop: mat(), unitDepth: new THREE.MeshDepthMaterial(), buildingDepth: new THREE.MeshDepthMaterial(), propDepth: new THREE.MeshDepthMaterial() } as MaterialSet

describe('cicatrizes e fauna', () => {
  it('as marcas nunca passam do limite da qualidade e somem com o tempo', () => {
    for (const q of Object.values(QUALITY)) {
      SHARED.uTime.value = 0
      const scene = new THREE.Scene()
      const r = new ScarRenderer(scene, makeWorld({}), mats, q, false)
      const size = scene.children.map(c => (c as THREE.Mesh).geometry.getAttribute('position').count)
      for (let i = 0; i < 900; i++) {
        r.handle({ t: 'boom', x: 30 + (i % 20), z: 30, r: 3, type: 'fogo' } as never)
        r.mark(SCAR.cinza, 30, 30 + (i % 20), 2)
      }
      r.update(1, 0, 0, 40)
      expect(scene.children.map(c => (c as THREE.Mesh).geometry.getAttribute('position').count)).toEqual(size)
      const w = makeWorld({})
      const ring = w.buildings.filter(b => b.ring)
      const f = new ScarRenderer(scene, w, mats, q, false)
      for (let k = 0; k < 40; k++) for (const b of ring) f.handle({ t: 'collapse', b } as never)
      f.update(1, 0, 0, 40)
      expect(f.count.planks).toBeGreaterThan(0)
      expect(f.count.planks).toBeLessThanOrEqual(Math.ceil(q.scars.bits / 2))
      SHARED.uTime.value = q.scars.life + 1
      f.update(1, 0, 0, 40)
      expect(f.count).toEqual({ arrows: 0, stones: 0, planks: 0 })
      r.dispose()
      f.dispose()
      expect(scene.children).toHaveLength(0)
    }
    SHARED.uTime.value = 0
  })
  it('os bichos ficam em terra livre, fogem e não mexem na partida', () => {
    let seen = 0
    let fled = 0
    for (const map of Object.keys(MAPS)) {
      const a = makeWorld({ map })
      const b = makeWorld({ map })
      const scene = new THREE.Scene()
      const f = new FaunaRenderer(scene, a, mats, QUALITY.media)
      const s = new ScarRenderer(scene, a, mats, QUALITY.media, false)
      const [ba, bb] = [new Bot(a), new Bot(b)]
      for (let i = 0; i < 30 * 20; i++) {
        ba.step(1 / 30)
        bb.step(1 / 30)
        a.events.forEach(e => s.handle(e))
        f.update(1 / 30, 0, 0, 200)
        s.update(1 / 30, 0, 0, 200)
      }
      for (const q of f.beasts) expect(a.map.isTerrainSolid(q.x, q.z), map).toBe(false)
      expect(JSON.stringify([a.time, a.res, a.enemies.map(e => [e.x, e.z, e.hp])])).toBe(JSON.stringify([b.time, b.res, b.enemies.map(e => [e.x, e.z, e.hp])]))
      // assustado, o bicho acaba mais longe; um ou outro pode estar encurralado num canto
      for (const q of f.beasts) {
        a.hero.setPos(q.x + 2, q.z)
        for (let i = 0; i < 45; i++) f.update(1 / 30, 0, 0, 200)
        seen++
        if (Math.hypot(q.x - a.hero.x, q.z - a.hero.z) > 4) fled++
      }
      f.dispose()
      s.dispose()
    }
    expect(fled / seen).toBeGreaterThan(0.75)
  })
})
