import { describe, expect, it } from 'vitest'
import { Rng } from '../../app/game/core/math'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { eraAt, ERAS, eraName, rulesAt } from '../../app/game/data/eras'
import { planWave, QUEUE_CAP, THEMES, themeTip, waveEvent, type WaveContext, type WaveKind } from '../../app/game/data/waves'
import { WORLD_EVENT_LIST } from '../../app/game/data/worldEvents'
import { makeEnemy } from '../../app/game/entities/Enemy'
import type { Unit } from '../../app/game/entities/Unit'
import { answer, choicesOf, QUEST } from '../../app/game/systems/ChoiceSystem'
import { damage } from '../../app/game/systems/CombatSystem'
import { activeRules, hasRule, waveGoal, weakSide } from '../../app/game/systems/EraSystem'
import { type Rift } from '../../app/game/systems/EraSystem'
import { sealTear, tearStep } from '../../app/game/systems/RiftSystem'
import { spawnFoe, startWave } from '../../app/game/systems/WaveSystem'
import { endWorldEvent, startWorldEvent } from '../../app/game/systems/WorldEventSystem'
import { makeWorld } from '../helpers/bot'

const ctx = (o: Partial<WaveContext> = {}): WaveContext => ({ kinds: [], sides: [], rules: [], alert: 1, ...o })
const run = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) { w.hero.hp = w.hero.maxHp; w.castle.hp = w.castle.maxHp; w.step(); w.events.length = 0 } }
/** sorteia até sair o tipo pedido */
function plan(n: number, kind: WaveKind, o: Partial<WaveContext> = {}) {
  for (let s = 1; s < 4000; s++) { const p = planWave(n, new Rng(s), ctx(o)); if (p.kind === kind) return p }
  throw new Error(`não saiu ${kind} na wave ${n}`)
}
function begin(n: number, kind: WaveKind, seed = 5) {
  const w = makeWorld({ seed })
  w.hero.setPos(0, 12)
  w.wave.plan = plan(n, kind, { rules: rulesAt(n, seed) })
  w.eventT = 1e9
  startWave(w)
  w.events.length = 0
  return w
}
const ready = (n = 12, seed = 7) => {
  const w = makeWorld({ seed })
  w.hold = true
  w.wave.n = n
  w.eventT = 1e9
  Object.assign(w.res, { gold: 1e6, wood: 1e6, stone: 1e6, crystals: 1e3 })
  w.castle.level = 6
  w.recalc()
  return w
}

describe('eras', () => {
  it('cobrem todas as waves nas faixas do projeto', () => {
    const at = (n: number) => eraAt(n).id
    expect([1, 10, 11, 20, 21, 30, 31, 40, 41, 50, 51, 75, 76, 99, 100, 101, 500].map(at)).toEqual(
      ['fundacao', 'fundacao', 'invasao', 'invasao', 'corrupcao', 'corrupcao', 'reinos', 'reinos', 'inverno', 'inverno', 'dragoes', 'dragoes', 'apocalipse', 'apocalipse', 'cerco', 'ascensao', 'ascensao'])
    for (let n = 1; n < 300; n++) expect(rulesAt(n, 4).length).toBeGreaterThan(0)
    expect(new Set(ERAS.map(e => e.rule)).size).toBe(ERAS.length)
  })
  it('a Ascensão junta duas regras por dezena, sempre as mesmas para a mesma semente', () => {
    const seen = new Set<string>()
    for (let n = 101; n < 301; n++) {
      const r = rulesAt(n, 9)
      expect(new Set(r).size).toBe(2)
      expect(r).toEqual(rulesAt(101 + Math.floor((n - 101) / 10) * 10, 9))
      seen.add([...r].sort().join())
    }
    expect(seen.size).toBeGreaterThan(5)
  })
  it('o inverno muda de nome conforme o lugar', () => {
    expect(eraName(eraAt(45), 'mata', 45)).toBe('Grande Inverno')
    expect(eraName(eraAt(45), 'lava', 45)).toBe('Inverno de Cinzas')
    expect(eraName(eraAt(113), 'mata', 113)).toBe('Ascensão 2')
  })
})

describe('tipos de wave', () => {
  it('todos têm dica e aparecem em algum momento', () => {
    const seen = new Set<string>()
    for (const t of THEMES) expect(themeTip(t.kind).length).toBeGreaterThan(10)
    for (let s = 1; s < 60; s++) for (let n = 5; n < 100; n++) seen.add(planWave(n, new Rng(s * 100 + n), ctx()).kind!)
    expect(THEMES.filter(t => !seen.has(t.kind)).map(t => t.kind)).toEqual([])
  })
  it('não repete tipo nas quatro waves seguintes nem o lado principal', () => {
    const r = new Rng(3)
    const c = ctx()
    for (let n = 1; n <= 140; n++) {
      const p = planWave(n, r, { ...c, rules: rulesAt(n, 3) })
      if (n > 5 && ![15, 20, 25, 30, 50, 75, 100].includes(n)) expect(c.kinds.slice(-4)).not.toContain(p.kind)
      if (n > 5 && p.sides.length < 8) expect(p.sides[0]).not.toBe(c.sides.at(-1))
      expect(new Set(p.sides).size).toBe(p.sides.length)
      c.kinds.push(p.kind!)
      c.sides.push(p.sides[0]!)
    }
  })
  it('a fila tem teto e a mesma semente dá o mesmo plano', () => {
    for (const n of [60, 99, 100, 150, 250, 400]) for (const s of [1, 2, 3]) {
      const p = planWave(n, new Rng(s), ctx({ rules: rulesAt(n, s) }))
      expect(p.spawns.filter(q => !q.boss && !q.mark).length).toBeLessThanOrEqual(QUEUE_CAP)
      expect(p.total).toBe(p.spawns.length)
      expect(planWave(n, new Rng(s), ctx({ rules: rulesAt(n, s) }))).toEqual(p)
    }
  })
  it('alivia depois do chefe e aperta antes do próximo', () => {
    const avg = (n: number) => { let t = 0; for (let s = 1; s <= 60; s++) t += planWave(n, new Rng(s), ctx({ kinds: ['enxame', 'elites', 'reconhecimento', 'portais'] })).total; return t / 60 }
    expect(planWave(11, new Rng(1)).pace).toBe('alivio')
    expect(planWave(14, new Rng(1)).pace).toBe('pressao')
    expect(avg(14)).toBeGreaterThan(avg(11) * 1.12)
    for (const n of [5, 10, 25]) expect(waveEvent(n) !== 'normal' && planWave(n, new Rng(1)).pace).toBe('normal')
  })
  it('pinça usa lados opostos e cada tipo marca quem deve', () => {
    const p = plan(13, 'divisao')
    expect(Math.abs(p.sides[0]! - p.sides[1]!)).toBe(2)
    expect(plan(13, 'duelo').spawns.filter(s => s.mark === 'campeao').length).toBe(1)
    expect(plan(17, 'capitaes').spawns.filter(s => s.mark === 'capitao').length).toBe(3)
    expect(plan(17, 'escolta').spawns.filter(s => s.mark === 'comboio').length).toBe(1)
    expect(plan(19, 'elites').spawns.every(s => s.elite)).toBe(true)
    expect(plan(34, 'marcha', { rules: ['estandartes'] }).spawns.some(s => s.mark === 'general')).toBe(true)
  })
})

describe('regras em campo', () => {
  it('reserva entra pelo lado com menos torres', () => {
    const w = makeWorld({ seed: 2 })
    const t = (x: number, z: number) => w.buildings.push(Object.assign(Object.create(Object.getPrototypeOf(w.castle)), { ...w.castle, x, z, level: 3, alive: true, ring: 0, def: { attack: {} } }))
    const weak = 2
    for (let i = 0; i < 4; i++) if (i !== weak) { const s = w.map.spawns[i]!; const l = Math.hypot(s.x, s.z); t((s.x / l) * 25, (s.z / l) * 25) }
    expect(weakSide(w)).toBe(weak)
    const p = planWave(13, new Rng(3), ctx({ rules: ['reservas'] }))
    expect(p.spawns.some(s => s.side === -1)).toBe(true)
  })
  it('campeão abatido faz a horda hesitar', () => {
    const w = begin(13, 'duelo')
    run(w, 12)
    const c = w.enemies.find(e => e.mark === 'campeao')!
    expect(waveGoal(w)).toContain('campeão')
    const o = w.enemies.filter(e => e !== c && e.alive && !e.camp)
    expect(o.length).toBeGreaterThan(0)
    damage(w, c, 1e9, { type: 'fisico', pure: true })
    expect(o.every(e => e.stunT > 0)).toBe(true)
  })
  it('capitão abatido cancela os reforços do lado dele', () => {
    const w = begin(17, 'capitaes')
    for (let i = 0; i < 90 && !w.enemies.some(e => e.mark === 'capitao'); i++) run(w, 0.5)
    const c = w.enemies.find(e => e.mark === 'capitao')!
    const before = w.wave.plan.spawns.length
    damage(w, c, 1e9, { type: 'fisico', pure: true })
    expect(w.wave.plan.spawns.length).toBeLessThan(before)
    expect(w.wave.plan.spawns.slice(w.wave.cursor).some(s => s.side === c.side && !s.boss && s.mark !== 'capitao')).toBe(false)
  })
  it('general protege quem está perto e só quem está perto', () => {
    const w = ready(34)
    const g = spawnFoe(w, 'escudeiro', 60, 60)
    g.mark = 'general'
    const a = spawnFoe(w, 'espadachim_ini', 63, 60)
    const b = spawnFoe(w, 'espadachim_ini', 20, -70)
    run(w, 1)
    expect([a.ward, b.ward]).toEqual([true, false])
  })
  it('fenda fecha com o herói em cima e a horda volta para a estrada', () => {
    const w = begin(26, 'portais')
    expect(w.era.rifts.length).toBe(2)
    for (let k = 0; k < 2; k++) {
      const r = w.era.rifts[0]!
      for (let i = 0; i < 30 * 5 && w.era.rifts.includes(r); i++) { w.hero.setPos(r.x, r.z); w.hero.hp = w.hero.maxHp; w.step() }
    }
    expect(w.era.rifts.length).toBe(0)
  })
  it('fenda aberta solta criaturas até o teto; fechada, implode, cura e dá fúria', () => {
    const w = begin(26, 'portais')
    const [r, other] = w.era.rifts as [Rift, Rift]
    w.hero.setPos(0, 5)
    for (let i = 0; i < 30 * 70; i++) { tearStep(w, other, 1 / 30); for (const e of w.enemies) e.hp = 0, e.alive = false; w.enemies.length = 0 }
    expect(other.out).toBe(BALANCE.rift.max)
    const u = spawnFoe(w, 'escudeiro', r.x + 3, r.z)
    u.hp = u.maxHp = 1e6
    u.dmg = 0
    w.hero.hp = w.hero.maxHp * 0.3
    const before = w.hero.hp
    w.step()
    sealTear(w, r.x, r.z)
    expect(u.hp).toBeLessThan(1e6 * (1 - BALANCE.rift.blast.hurt * 0.9))
    expect(w.hero.hp).toBeGreaterThan(before)
    expect(w.hero.riftT).toBe(BALANCE.rift.rage.t)
  })
  it('batedor que escapa reforça a próxima horda, e o aviso é visível', () => {
    const w = begin(9, 'reconhecimento')
    w.hero.setPos(0, 5)
    w.soldiers.length = 0
    const s = spawnFoe(w, 'cavalaria', 0, 0)
    s.mark = 'batedor'
    const d = 42
    s.setPos(d, 0)
    for (let i = 0; i < 30 * 30 && s.alive; i++) { w.castle.hp = w.castle.maxHp; w.step() }
    expect(s.alive).toBe(false)
    expect(w.era.alert).toBeCloseTo(1.05)
    expect(w.events.some(e => e.t === 'notice' && /batedor/.test(e.text))).toBe(true)
  })
  it('assassino fica invisível longe e aparece perto', () => {
    const w = ready(12)
    const u = spawnFoe(w, 'assassino', 80, 80)
    u.mark = 'furtivo'
    u.stunT = 99
    run(w, 1)
    expect(u.hid).toBe(true)
    w.hero.setPos(u.x + 4, u.z)
    run(w, 1)
    expect(u.hid).toBe(false)
  })
  it('ataque noturno escurece e clareia sem pagar o bônus do amanhecer', () => {
    const w = begin(13, 'noturno')
    run(w, 1)
    expect(w.night).toBe(true)
    const nights = w.stats.nights
    w.wave.phase = 'prep'
    w.step()
    expect(w.night).toBe(false)
    expect(w.stats.nights).toBe(nights)
  })
  it('inverno: longe do fogo anda devagar, no castelo não', () => {
    const w = ready(45)
    expect(hasRule(w, 'inverno')).toBe(false)
    w.wave.plan.wave = 45
    w.hero.setPos(0, 90)
    run(w, 1)
    expect(w.hero.cold).toBe(true)
    w.hero.setPos(0, 12)
    run(w, 1)
    expect(w.hero.cold).toBe(false)
  })
  it('praga: fogo impede a poça', () => {
    const w = ready(25)
    w.wave.plan.wave = 25
    const kill = (type: 'fisico' | 'fogo') => { for (let i = 0; i < 60; i++) damage(w, spawnFoe(w, 'espadachim_ini', 60, -60), 1e9, { type, pure: true }) }
    kill('fogo')
    expect(w.era.blight.length).toBe(0)
    kill('fisico')
    expect(w.era.blight.length).toBeGreaterThan(0)
    expect(w.era.blight.length).toBeLessThanOrEqual(BALANCE.era.blight.max)
  })
  it('último cerco: os do memorial voltam a campo', () => {
    const w = makeWorld({ seed: 4 })
    w.memorial = [{ n: 'Aldren', e: '', d: 'cavaleiro', r: 3, w: 40, k: 80, at: 60 } as never]
    w.wave.plan = planWave(100, new Rng(1), ctx({ rules: ['memoria'] }))
    const n = w.soldiers.length
    startWave(w)
    expect(w.soldiers.length).toBe(n + 1)
    expect(w.soldiers.at(-1)!.ghostT).toBeGreaterThan(100)
    expect(w.wave.plan.sides.length).toBe(8)
  })
  it('inimigo sem caminho nem alvo volta para a estrada', () => {
    const w = ready(8)
    const u = spawnFoe(w, 'espadachim_ini', 70, 30)
    u.speed = 0
    u.bestD = 1e9
    run(w, 20)
    expect(w.stats.unstuck).toBeGreaterThan(0)
  })
})

describe('eventos com decisão', () => {
  const ASK = WORLD_EVENT_LIST.filter(e => e.ask)
  it('são quinze, com alternativas explicadas e a última sempre possível', () => {
    expect(ASK.length).toBe(15)
    expect(WORLD_EVENT_LIST.length).toBe(23)
    for (const e of ASK) {
      const list = choicesOf(ready(), e.id)
      expect(list.length).toBe(e.id === 'vidente' ? 2 : 3)
      expect(new Set(list.map(c => c.id)).size).toBe(list.length)
      for (const c of list) expect(c.text.length).toBeGreaterThan(8)
      const last = list.at(-1)!
      expect([last.cost, last.off]).toEqual([undefined, undefined])
    }
  })
  it('toda alternativa funciona, cobra o preço e fica registrada', () => {
    for (const e of ASK) for (const c of choicesOf(ready(), e.id)) {
      const w = ready(16)
      for (let i = 0; i < 8; i++) w.addSoldier('recruta', i, 14, 2)
      w.mats.po = 20
      w.step()
      startWorldEvent(w, e.id)
      const gold = w.res.gold
      const now = choicesOf(w, e.id).find(q => q.id === c.id)!
      expect(answer(w, c.id), `${e.id}:${c.id}`).toBeNull()
      if (now.cost?.gold) expect(w.res.gold).toBeLessThanOrEqual(gold - now.cost.gold + 1)
      expect(w.era.log).toEqual([{ w: 16, e: e.id, o: c.id }])
      expect(answer(w, c.id)).not.toBeNull()
      run(w, 2)
      expect(Number.isFinite(w.morale)).toBe(true)
    }
  })
  it('sem resposta vale a última, e sem dinheiro não passa', () => {
    const w = ready(12)
    startWorldEvent(w, 'refugiados')
    w.res.gold = 0
    expect(answer(w, 'acolher')).toBe('Recursos insuficientes')
    run(w, 46)
    expect(w.era.log[0]).toEqual({ w: 12, e: 'refugiados', o: 'recusar' })
    expect(w.event).toBeNull()
  })
  it('vila: vencer paga, perder custa moral', () => {
    for (const won of [true, false]) {
      const w = ready(12)
      startWorldEvent(w, 'vila')
      answer(w, 'socorrer')
      w.hero.setPos(0, -5)
      const foes = w.enemies.filter(u => u.camp === QUEST)
      expect(foes.length).toBeGreaterThan(3)
      const m = w.morale
      if (won) for (const u of foes) damage(w, u, 1e9, { type: 'fisico', pure: true })
      run(w, won ? 3 : BALANCE.choices.village + 2)
      expect(w.event).toBeNull()
      expect(w.enemies.filter(u => u.camp === QUEST && u.alive).length).toBe(0)
      if (won) expect(w.morale).toBeGreaterThan(m)
      else expect(w.morale).toBeLessThan(m)
    }
  })
  it('espada dura cinco waves e some', () => {
    const w = ready(12)
    w.recalc()
    const hp = w.hero.maxHp
    startWorldEvent(w, 'espada')
    answer(w, 'empunhar')
    expect(w.hero.maxHp).toBeLessThan(hp)
    expect(w.era.boons[0]!.until).toBe(17)
  })
  it('desertor na preparação só muda a quantidade da próxima horda', () => {
    const w = makeWorld({ seed: 3 })
    w.wave.plan = planWave(18, new Rng(3), ctx())
    const k = w.wave.plan.kind
    const n = w.wave.plan.total
    startWorldEvent(w, 'desertor')
    answer(w, 'interrogar')
    const p = w.wave.plan
    expect(p.kind).toBe(k)
    expect(p.total).not.toBe(n)
    expect(p.total).toBe(p.spawns.length)
    expect(Object.values(p.counts).reduce((a, b) => a + b!, 0)).toBe(p.spawns.filter(s => !s.boss).length)
  })
  it('eclipse escurece só depois da decisão', () => {
    const w = ready(12)
    startWorldEvent(w, 'eclipse')
    run(w, 1)
    expect(w.night).toBe(false)
    answer(w, 'esperar')
    run(w, 1)
    expect(w.night).toBe(true)
    endWorldEvent(w)
    run(w, 1)
    expect(w.night).toBe(false)
  })
})

describe('salvamento', () => {
  it('guarda eras, papéis, prêmios e decisões', () => {
    const w = begin(13, 'duelo')
    run(w, 6)
    w.era.boons.push({ id: 'pacto', until: 20, mods: { goldPct: -30 } })
    w.era.log.push({ w: 12, e: 'pacto', o: 'aceitar' })
    w.era.blight.push({ x: 1, z: 2, r: 3, t: 4 })
    const p = spawnFoe(w, 'dragao', 70, 0)
    p.prize = 'epico'
    const s = serialize(w)
    const q = deserialize(JSON.parse(JSON.stringify(s)))
    expect(q.era).toEqual(w.era)
    const c = (x: World) => x.enemies.find(e => e.mark === 'campeao') as Unit
    expect(c(q).dmg).toBeCloseTo(c(w).dmg, 3)
    expect(c(q).goldValue).toBeCloseTo(c(w).goldValue, 3)
    expect(q.enemies.some(e => e.prize === 'epico')).toBe(true)
    expect(q.wave.plan).toEqual(w.wave.plan)
  })
  it('partida salva antes das eras continua abrindo', () => {
    const w = makeWorld({ seed: 6 })
    run(w, 3)
    const s = JSON.parse(JSON.stringify(serialize(w)))
    delete s.era
    delete s.wave.plan.kind
    delete s.wave.plan.pace
    const q = deserialize(s)
    startWave(q)
    run(q, 20)
    expect(q.era.kinds).toEqual(['marcha'])
    expect(activeRules(q)).toEqual(['obras'])
  })
  it('inimigo comum não ganha papel', () => expect(makeEnemy('orc', 5, 1, false).mark).toBeNull())
})
