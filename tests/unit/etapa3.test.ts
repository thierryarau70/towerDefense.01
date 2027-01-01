import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { Rng } from '../../app/game/core/math'
import type { World } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { BOSSES, DUOS, duoFor } from '../../app/game/data/enemies'
import type { BossId } from '../../app/game/data/types'
import { planWave } from '../../app/game/data/waves'
import { makeBoss } from '../../app/game/entities/Boss'
import { makeWorld } from '../helpers/bot'
import { damage } from '../../app/game/systems/CombatSystem'

const world = () => makeWorld({ seed: 7 })
const slay = (w: World, id: BossId) => {
  const u = makeBoss(id, 50, 1)
  u.setPos(20, 20)
  w.enemies.push(u)
  damage(w, u, 1e9, { type: 'fisico', hero: true, pure: true })
  expect(u.alive).toBe(false)
}

describe('recompensas de chefe', () => {
  it('o Coração de Ignarys cai uma vez só e sobrevive ao save', () => {
    const w = world()
    w.wave.n = 50
    slay(w, 'ignarys')
    const has = (x: World) => [...x.bag, ...Object.values(x.equipped)].filter(i => i?.unique === 'coracao').length
    expect(has(w)).toBe(1)
    expect(w.mats).toMatchObject({ insignia: 4, coracao: 1 })
    const back = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(back.mats).toEqual(w.mats)
    slay(back, 'ignarys')
    expect(has(back)).toBe(1)
    expect(back.mats.coracao).toBe(2)
  })
  it('save antigo, sem materiais, continua abrindo', () => {
    const s = JSON.parse(JSON.stringify(serialize(world())))
    delete s.mats
    delete s.uniques
    expect(deserialize(s).mats).toEqual({})
  })
  it('avisa o que o chefe deixou', () => {
    const w = world()
    slay(w, 'brakk')
    const e = w.events.find(x => x.t === 'bossdown')
    expect(e && e.t === 'bossdown' && e.items.length).toBeGreaterThan(0)
  })
})

describe('Ignarys', () => {
  it('golpes no ar abalam mais a postura do que no chão', () => {
    const hit = (fly: boolean) => {
      const w = world()
      const u = makeBoss('ignarys', 50, 1)
      u.flying = fly
      w.enemies.push(u)
      const p = u.boss!.poise
      damage(w, u, u.maxHp * 0.01, { type: 'fisico', hero: true, pure: true })
      return p - u.boss!.poise
    }
    expect(hit(true) / hit(false)).toBeCloseTo(BALANCE.boss.wings, 3)
  })
})

describe('duplas', () => {
  it('só a partir da 160 e com os dois inteiros na fila', () => {
    for (let n = 1; n < 160; n++) for (const b of Object.keys(BOSSES) as BossId[]) expect(duoFor(n, b)).toBeUndefined()
    for (const seed of [1, 2, 3]) for (const n of [160, 180, 200, 220, 240]) {
      const p = planWave(n, new Rng(seed))
      if (!p.boss || !DUOS[p.boss]) continue
      expect(p.spawns.filter(s => s.boss).length).toBe(2)
      expect(p.total).toBe(p.spawns.length)
    }
  })
})

describe('dois chefes de uma vez', () => {
  it('nunca preparam golpes juntos e os dois agem', () => {
    const w = makeWorld({ seed: 3 })
    const a = makeBoss('mordrak', 160, 1)
    const b = makeBoss('darius', 160, 1)
    a.setPos(18, 20)
    b.setPos(24, 20)
    w.enemies.push(a, b)
    w.wave.phase = 'combate'
    w.hero.setPos(20, 16)
    const used = [0, 0]
    for (let i = 0; i < 30 * 50; i++) {
      w.hero.hp = w.hero.maxHp
      w.castle.hp = w.castle.maxHp
      a.hp = a.maxHp
      b.hp = b.maxHp
      if (i % 120 === 0) w.hero.setPos((a.x + b.x) / 2, (a.z + b.z) / 2 - 3)
      w.enemies = w.enemies.filter(e => e === a || e === b)
      w.step()
      w.events.length = 0
      const on = [a, b].map(u => u.boss!.mode === 'preparo')
      expect(on[0] && on[1]).toBe(false)
      on.forEach((v, k) => { if (v) used[k]!++ })
    }
    expect(Math.min(...used)).toBeGreaterThan(30)
  })
})
