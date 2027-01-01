import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { Rng } from '../../app/game/core/math'
import { BALANCE } from '../../app/game/data/balance'
import { BOSS_MOD_IDS, BOSS_MODS, modCount, modsMatch, pickMods, type BossModId } from '../../app/game/data/bossMods'
import { damage } from '../../app/game/systems/CombatSystem'
import { frenzy, veiled } from '../../app/game/systems/BossModSystem'
import { addTelegraph } from '../../app/game/systems/BossSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'

const M = BALANCE.boss.mods
function arena(mods: BossModId[], dist = 4) {
  const w = makeWorld()
  w.soldiers.length = w.enemies.length = 0
  w.eventT = w.wave.timer = 1e9
  w.hero.setPos(0, 45)
  w.hero.maxHp = w.hero.hp = 1e6
  const b = spawnFoe(w, 'mordrak', 0, 45 + dist, true)
  b.spawnAnim = 0
  const s = b.boss!
  s.mods = mods
  // sem golpes próprios: só o modificador age
  s.cds = s.cds.map(() => 1e9)
  return { w, h: w.hero, b, s }
}
const step = (w: ReturnType<typeof makeWorld>, n: number) => { for (let i = 0; i < n; i++) w.step() }
const drop = (a: ReturnType<typeof arena>, x: number, z: number) => addTelegraph(a.w, { shape: 'circulo', x, z, rot: 0, r: 4, t: 0.05, dmg: 50, effect: 'terra', owner: a.b })

describe('modificadores acima da wave 100', () => {
  it('sorteio: nenhum até a 100, um até a 150, dupla válida depois', () => {
    expect([100, 101, 150, 151].map(modCount)).toEqual([0, 1, 1, 2])
    const r = new Rng(5)
    const before = r.state
    expect(pickMods(100, r)).toEqual([])
    // não gasta o sorteio das waves antigas
    expect(r.state).toBe(before)
    for (let i = 0; i < 400; i++) {
      const [a, b] = pickMods(200, r)
      expect(modsMatch(a!, b!)).toBe(true)
    }
    // todo modificador tem com quem formar dupla
    for (const a of BOSS_MOD_IDS) expect(BOSS_MOD_IDS.some(b => modsMatch(a, b)), BOSS_MODS[a].name).toBe(true)
  })
  it('incendiário: o chão explode uma segunda vez, e só uma', () => {
    const a = arena(['incendiario'], 20)
    drop(a, 30, 30)
    step(a.w, 3)
    expect(a.w.telegraphs.map(t => t.echo)).toEqual([true])
    step(a.w, Math.ceil(M.echoDelay * 30) + 2)
    expect(a.w.telegraphs).toHaveLength(0)
  })
  it('glacial: quem é atingido anda devagar por um tempo', () => {
    const a = arena(['glacial'], 20)
    drop(a, a.h.x, a.h.z)
    step(a.w, 3)
    expect(a.h.chillT).toBeGreaterThan(0)
    step(a.w, Math.ceil(M.chill * 30) + 2)
    expect(a.h.chillT).toBeLessThanOrEqual(0)
  })
  it('vampírico: cura com o que fere, com teto', () => {
    const a = arena(['vampirico'], 20)
    a.b.hp = a.b.maxHp * 0.9
    step(a.w, 30)
    const hp = a.b.hp
    damage(a.w, a.h, 1e5, { type: 'fisico', from: a.b })
    expect(a.b.hp).toBeGreaterThan(hp)
    expect(a.b.hp - hp).toBeLessThanOrEqual(a.b.maxHp * M.sipCap * 1.01)
  })
  it('tempestuoso: marca raios com aviso', () => {
    const a = arena(['tempestuoso'], 8)
    step(a.w, Math.ceil(M.stormEvery * 30) + 2)
    expect(a.w.telegraphs.filter(t => t.effect === 'raio')).toHaveLength(3)
    expect(Math.min(...a.w.telegraphs.map(t => t.t))).toBeGreaterThan(1.2)
  })
  it('corrompido: fere quem está colado e poupa quem se afasta', () => {
    for (const d of [3, 12]) {
      const a = arena(['corrompido'], d)
      a.b.speed = 0
      let rot = 0
      a.w.probe = (x, v, src) => { if (x === a.h && src.type === 'veneno') rot += v }
      step(a.w, 32)
      expect(rot > 0).toBe(d === 3)
    }
  })
  it('blindado: resiste até a primeira quebra de postura', () => {
    const a = arena(['blindado'])
    const hit = () => { const hp = a.b.hp; damage(a.w, a.b, 100, { type: 'arcano', pure: true }); return hp - a.b.hp }
    const first = hit()
    a.s.breaks = 1
    expect(first / hit()).toBeCloseTo(M.armorTaken, 2)
  })
  it('invocador: chama reforços', () => {
    const a = arena(['invocador'])
    step(a.w, Math.ceil(M.callEvery * 30) + 2)
    expect(a.w.enemies.filter(e => e.summoned).length).toBeGreaterThan(0)
  })
  it('berserker: acelera conforme perde vida', () => {
    const a = arena(['berserker'])
    expect(frenzy(a.b)).toBe(1)
    a.b.hp = a.b.maxHp / 2
    expect(frenzy(a.b)).toBeCloseTo(1 + M.frenzy / 2)
  })
  it('espectral: some por pouco tempo e nunca quando está exposto', () => {
    const a = arena(['espectral'])
    a.s.modT = M.veilEvery - 0.5
    expect(veiled(a.b)).toBe(true)
    a.s.mode = 'recuperacao'
    expect(veiled(a.b)).toBe(false)
    expect(M.veilTime / M.veilEvery).toBeLessThan(0.2)
  })
  it('o salvamento guarda os modificadores e o relógio deles', () => {
    const a = arena(['glacial', 'invocador'])
    step(a.w, 100)
    const q = deserialize(JSON.parse(JSON.stringify(serialize(a.w)))).enemies.find(e => e.boss)!.boss!
    expect(q.mods).toEqual(['glacial', 'invocador'])
    expect(q.modT).toBeCloseTo(a.s.modT, 1)
  })
  it('toda dupla permitida luta um minuto sem travar e continua vencível', () => {
    for (const x of BOSS_MOD_IDS) for (const y of BOSS_MOD_IDS) {
      if (x >= y || !modsMatch(x, y)) continue
      const a = arena([x, y], 6)
      a.s.cds = a.s.cds.map(() => 0)
      a.h.stats.dmg = 1
      let open = 0
      const n = 30 * 40
      for (let i = 0; i < n; i++) {
        a.h.hp = a.h.maxHp
        a.w.castle.hp = a.w.castle.maxHp
        a.w.enemies = a.w.enemies.filter(e => e.boss)
        a.w.step()
        a.w.events.length = 0
        if (!veiled(a.b) && a.s.mode !== 'transicao') open++
        if (!Number.isFinite(a.b.x + a.b.hp)) throw new Error(`${x}+${y}`)
      }
      // a maior parte da luta é tempo em que dá para ferir o chefe
      expect(open / n, `${x}+${y}`).toBeGreaterThan(0.75)
    }
  })
})
