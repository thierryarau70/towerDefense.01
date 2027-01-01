import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { LATE_BANDS, lateBand, lateDef, lateForce } from '../../app/game/data/bossLate'
import { BOSSES } from '../../app/game/data/enemies'
import type { BossId } from '../../app/game/data/types'
import { endure } from '../../app/game/entities/Boss'
import { insideTelegraph, type Telegraph } from '../../app/game/systems/BossSystem'
import { damage } from '../../app/game/systems/CombatSystem'
import { newFoe } from '../../app/game/systems/ModeSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'

const IDS = Object.keys(BOSSES) as BossId[]
const L = BALANCE.boss.late
function arena(level: number, id: BossId = 'mordrak', dist = 6, opts: Parameters<typeof makeWorld>[0] = {}) {
  const w = makeWorld(opts)
  w.soldiers.length = w.enemies.length = 0
  w.eventT = w.wave.timer = 1e9
  w.wave.n = 140
  const h = w.hero
  h.level = level
  h.setPos(0, 45)
  h.maxHp = h.hp = 1e7
  const b = spawnFoe(w, id, 0, 45 + dist, true)
  b.spawnAnim = 0
  w.events.length = 0
  return { w, h, b, s: b.boss! }
}
const until = (w: World, ok: () => boolean, max = 1500) => { for (let i = 0; i < max && !ok(); i++) w.step(); expect(ok()).toBe(true) }
const only = (a: ReturnType<typeof arena>, i: number) => { a.s.cds = a.s.cds.map((_, k) => k === i ? 0 : 1e6); a.s.gap = 0 }
const kinds = (a: ReturnType<typeof arena>, k: string) => a.s.def.abilities.findIndex(x => x.kind === k)

describe('faixas pós-100', () => {
  it('abrem com as Ascensões do herói', () => {
    expect([1, 99, 100, 149, 150, 200, 250, 900].map(lateBand)).toEqual([0, 0, 1, 1, 2, 3, 4, 4])
    expect(LATE_BANDS).toHaveLength(4)
  })
  it('abaixo do nível 100 o chefe é exatamente o de sempre', () => {
    for (const id of IDS) {
      const at = (lv: number) => { const { b, s } = arena(lv, id); return { hp: b.maxHp, dmg: b.dmg, arm: b.armor, siege: b.siege, sc: b.scale, bars: s.bars, def: s.def, cds: s.cds, poise: s.poise, parts: s.parts, late: s.late } }
      expect(at(99), id).toEqual(at(50))
      const a = at(99)
      // a mesma ficha, sem cópia nem golpe a mais
      expect(a.def).toBe(BOSSES[id])
      expect(a.late).toEqual({ band: 0, hp: 1, dmg: 1, armor: 1, grit: 1, bite: 1, pace: 0, bars: 1 })
      const w = makeWorld()
      w.wave.n = 140
      w.hero.level = 99
      const raw = newFoe(w, id, Math.max(1, w.level), true)
      expect([a.hp, a.arm, a.siege]).toEqual([raw.maxHp, raw.armor, raw.siege])
      expect(a.dmg).toBeCloseTo(raw.dmg, 6)
    }
  })
  it('na mesma wave, o nível 100 já é muito mais forte que o 99', () => {
    for (const id of IDS) {
      const a = arena(99, id).b
      const b = arena(100, id).b
      expect(b.maxHp / a.maxHp, id).toBeGreaterThan(1.35)
      expect(b.dmg / a.dmg, id).toBeGreaterThan(1.25)
      expect(b.armor / a.armor, id).toBeGreaterThan(1.15)
      // muralhas e castelo não pagam pela escalada
      expect(b.dmg * b.siege).toBeCloseTo(a.dmg * a.siege, 4)
    }
  })
  it('a força sobe a cada nível, e não só na virada da faixa', () => {
    for (const tier of ['mini', 'chefe', 'lenda'] as const) for (let lv = 100; lv < L.top; lv++) {
      const a = lateForce(lv, tier)
      const b = lateForce(lv + 1, tier)
      for (const k of ['hp', 'dmg', 'armor', 'grit', 'bite', 'pace'] as const) expect(b[k], `${tier} ${lv} ${k}`).toBeGreaterThan(a[k])
      // sem degrau dentro da escalada
      expect(b.hp / a.hp).toBeLessThan(1.02)
    }
  })
  it('lendas ganham mais do que chefes, e chefes mais do que minichefes', () => {
    const [m, c, l] = (['mini', 'chefe', 'lenda'] as const).map(t => lateForce(200, t))
    for (const k of ['hp', 'dmg', 'armor', 'grit'] as const) { expect(l![k]).toBeGreaterThan(c![k]); expect(c![k]).toBeGreaterThan(m![k]) }
  })
  it('os atributos ficam dentro de limites válidos em qualquer nível', () => {
    for (const id of IDS) for (const lv of [100, 150, 300, 5000]) {
      const { b, s } = arena(lv, id)
      for (const v of [b.hp, b.dmg, b.armor, b.siege, b.scale, s.poise, s.poiseMax]) expect(Number.isFinite(v) && v > 0).toBe(true)
      expect(s.bars).toBeLessThanOrEqual(BALANCE.boss.bars.max[s.def.tier])
      expect(b.scale / s.def.scale).toBeLessThan(1.13)
      expect(s.cds).toHaveLength(s.def.abilities.length)
    }
    expect(lateForce(5000, 'lenda')).toEqual(lateForce(L.top, 'lenda'))
  })
  it('os inimigos comuns não mudam com a escalada', () => {
    const at = (from: number) => {
      const old = L.from
      L.from = from
      const { w } = arena(300)
      const e = newFoe(w, 'orc', 140)
      L.from = old
      return [e.maxHp, e.dmg, e.armor, e.tough, e.sting]
    }
    expect(at(100)).toEqual(at(1e9))
  })
  it('perde menos vida por segundo, mesmo contra dano enorme', () => {
    const rate = (lv: number) => {
      const { b } = arena(lv)
      let lost = 0
      for (let i = 0; i < 20; i++) lost += endure(b, b.maxHp)
      return lost / b.maxHp
    }
    expect(rate(100)).toBeLessThan(rate(99) * 0.85)
    expect(rate(200)).toBeLessThan(rate(100) * 0.8)
    expect(rate(200)).toBeGreaterThan(0)
  })
  it('nem o chefe mais forte mata de um golpe um herói com a vida cheia', () => {
    for (const lv of [100, 200, 300]) for (const id of IDS) {
      const { w, h, b } = arena(lv, id)
      h.maxHp = h.hp = 3e5
      h.armor = 4000
      w.time = 1e4
      for (let i = 0; i < 4; i++) damage(w, h, b.dmg * 2.7, { type: 'fisico', from: b })
      expect(h.hp / h.maxHp, `${id} ${lv}`).toBeGreaterThan(0.3)
    }
  })
})

describe('golpes e fase das faixas', () => {
  it('a faixa I traz um golpe, a II traz outro e a fase final; os antigos ficam no lugar', () => {
    for (const id of IDS) {
      const d = BOSSES[id]
      const one = lateDef(id, 1)
      const two = lateDef(id, 2)
      expect(one.abilities.slice(0, d.abilities.length)).toEqual(d.abilities)
      expect(one.abilities).toHaveLength(d.abilities.length + 1)
      expect(one.phases).toEqual(d.phases)
      expect(two.abilities).toHaveLength(d.abilities.length + 2)
      expect(two.phases!.at(-1)!.at).toBe(L.lastPhase)
      expect(two.phases![two.phases!.length - 1]!.opens).toBe(two.abilities.length - 1)
      expect(new Set(two.abilities.slice(-2).map(a => a.kind))).toEqual(new Set(['cruz', 'colapso']))
      for (let i = 1; i < two.phases!.length; i++) expect(two.phases![i]!.at).toBeLessThan(two.phases![i - 1]!.at)
    }
  })
  it('a fase final começa em 15% e abre com o golpe dela', () => {
    for (const id of ['mordrak', 'brakk', 'aetherion'] as const) {
      const a = arena(150, id)
      a.s.bars = a.s.bar = 1
      const last = a.s.def.phases!.length + 1
      a.b.hp = a.b.maxHp * 0.1
      until(a.w, () => a.s.phase === last && a.s.cast?.i === a.s.def.abilities.length - 1)
      expect(a.w.telegraphs.length).toBeGreaterThan(2)
    }
    const b = arena(120)
    b.s.bars = b.s.bar = 1
    b.b.hp = b.b.maxHp * 0.1
    until(b.w, () => b.s.phase === 3)
  })
  it('cruz: quatro faixas e, depois, as quatro do meio; ferem e acabam', () => {
    const a = arena(100)
    a.s.phase = 2
    only(a, kinds(a, 'cruz'))
    until(a.w, () => a.w.telegraphs.filter(t => t.shape === 'linha').length === 8)
    const t = [...new Set(a.w.telegraphs.filter(x => x.shape === 'linha').map(x => Math.round(x.t * 10) / 10))]
    expect(t).toHaveLength(2)
    let hurt = 0
    a.w.probe = (x, v) => { if (x === a.h) hurt += v }
    until(a.w, () => !a.w.telegraphs.some(x => x.shape === 'linha'))
    a.w.probe = null
    expect(hurt).toBeGreaterThan(0)
  })
  it('todo golpe novo tem saída andando, de qualquer ponto da área', () => {
    const speed = makeWorld().hero.stats.speed
    for (const id of IDS) for (const lv of [150, 300]) for (const kind of ['cruz', 'colapso']) {
      const a = arena(lv, id)
      a.s.bars = BALANCE.boss.bars.max[a.s.def.tier]
      a.s.phase = a.s.def.phases!.length + 1
      a.s.mods = []
      only(a, kinds(a, kind))
      const own = (t: Telegraph) => t.shape === (kind === 'cruz' ? 'linha' : 'anel') || (kind === 'colapso' && t.shape === 'circulo' && !t.echo)
      until(a.w, () => a.w.telegraphs.filter(own).length >= 3)
      const ts = a.w.telegraphs.filter(own)
      const times = [...new Set(ts.map(t => t.t))].sort((x, y) => x - y)
      const R = Math.max(...ts.map(t => Math.max(t.len, t.r)))
      // pontos livres em cada queda, alcançáveis a partir dos livres da queda anterior, com meio segundo para reagir
      const grid: [number, number][] = []
      for (let x = -R - 3; x <= R + 3; x += 0.75) for (let z = -R - 3; z <= R + 3; z += 0.75) grid.push([a.b.x + x, a.b.z + z])
      for (let q = 0; q < 12; q++) {
        const d = R * (0.15 + 0.85 * ((q % 6) / 5))
        let at: [number, number][] = [[a.b.x + Math.sin(q) * d, a.b.z + Math.cos(q) * d]]
        let was = 0.5
        for (const t of times) {
          const way = (t - was) * speed
          was = t
          const now = ts.filter(k => k.t === t)
          at = [...at, ...grid].filter(([x, z]) => at.some(([x0, z0]) => (x - x0) ** 2 + (z - z0) ** 2 <= way * way) && !now.some(k => insideTelegraph(k, x, z, a.h.radius)))
          expect(at.length, `${id} ${kind} nível ${lv} ponto ${q} em ${t.toFixed(1)} s`).toBeGreaterThan(0)
        }
      }
    }
  })
  it('a faixa III marca mais um ponto à frente do herói', () => {
    const marks = (lv: number) => {
      const a = arena(lv, 'brakk')
      a.s.bars = 1
      a.s.mods = []
      only(a, 0)
      until(a.w, () => a.s.mode === 'preparo')
      return a.w.telegraphs.filter(t => t.echo).length
    }
    expect([marks(199), marks(200)]).toEqual([0, 1])
  })
  it('vale também no modo sem fúria, com uma barra só', () => {
    const { s, b } = arena(150, 'mordrak', 6, { diff: 'aventureiro' })
    const old = arena(99, 'mordrak', 6, { diff: 'aventureiro' })
    expect([s.bars, old.s.bars]).toEqual([1, 1])
    expect(b.maxHp / old.b.maxHp).toBeGreaterThan(1.9)
  })
  it('salva e volta igual; partida antiga segue sem a escalada', () => {
    const a = arena(210, 'aetherion')
    a.h.level = 260
    const snap = JSON.parse(JSON.stringify(serialize(a.w)))
    const q = deserialize(snap).enemies.find(e => e.boss)!
    expect(q.boss!.late).toEqual(a.s.late)
    expect(q.boss!.def).toBe(a.s.def)
    expect([q.maxHp, q.boss!.bars]).toEqual([a.b.maxHp, a.s.bars])
    expect([q.dmg, q.armor, q.siege, q.scale].map(v => +v.toFixed(3))).toEqual([a.b.dmg, a.b.armor, a.b.siege, a.b.scale].map(v => +v.toFixed(3)))
    const e = snap.enemies.find((x: { b: boolean }) => x.b)
    delete e.bs.lv
    e.bs.cd.length = BOSSES.aetherion.abilities.length
    const o = deserialize(snap).enemies.find(x => x.boss)!
    expect(o.boss!.late.band).toBe(0)
    expect(o.boss!.def).toBe(BOSSES.aetherion)
  })
  it('todos os chefes lutam quarenta segundos em cada faixa sem travar', () => {
    for (const id of IDS) for (const lv of [100, 300]) {
      const a = arena(lv, id)
      a.s.phase = a.s.def.phases!.length + 1
      a.h.stats.dmg = 1
      const used = new Set<number>()
      for (let i = 0; i < 1200; i++) {
        a.h.hp = a.h.maxHp
        a.b.hp = a.b.maxHp * 0.1
        a.w.castle.hp = a.w.castle.maxHp
        a.w.enemies = a.w.enemies.filter(e => e.boss)
        a.w.step()
        a.w.events.length = 0
        if (a.s.cast) used.add(a.s.cast.i)
        if (!Number.isFinite(a.b.x + a.b.hp + a.h.x)) throw new Error(id)
      }
      expect(used.size, `${id} ${lv}`).toBeGreaterThan(1)
    }
  })
})
