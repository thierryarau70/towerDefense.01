import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS, EMPTY_STATS, SUM_STATS } from '../../app/game/data/achievements'
import { BOSSES, ENEMIES } from '../../app/game/data/enemies'
import { AFFIXES, SETS, STAT_LABELS, type Item, type SetId } from '../../app/game/data/equipment'
import { BRANCHES, LEGACY } from '../../app/game/data/legacy'
import { TROOP_IDS } from '../../app/game/data/troops'
import type { BuildingId, EffectKey, StatKey, StatMods } from '../../app/game/data/types'
import { SYNERGIES, UPGRADES } from '../../app/game/data/upgrades'
import { WORLD_EVENT_LIST } from '../../app/game/data/worldEvents'
import { Building } from '../../app/game/entities/Building'
import { heroHit } from '../../app/game/systems/CombatSystem'
import { buildCost } from '../../app/game/systems/ConstructionSystem'
import { income } from '../../app/game/systems/EconomySystem'
import { rollRarity } from '../../app/game/systems/LootSystem'
import { gainXp } from '../../app/game/systems/ProgressionSystem'
import { troopLock } from '../../app/game/systems/RecruitSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { Rng } from '../../app/game/core/math'
import type { World } from '../../app/game/core/World'
import { makeWorld } from '../helpers/bot'

/* Tudo o que os dados prometem ao jogador precisa mudar alguma coisa na simulação. */

const dir = new URL('../../app/game/systems/', import.meta.url)
const core = new URL('../../app/game/core/', import.meta.url)
const rules = [dir, core].flatMap(d => readdirSync(d).filter(f => f.endsWith('.ts')).map(f => readFileSync(new URL(f, d), 'utf8'))).join('\n')

type W = ReturnType<typeof makeWorld>
/** retrato de tudo o que um atributo pode mudar */
function snapshot(w: W) {
  const rng = new Rng(7)
  let rare = 0
  for (let i = 0; i < 600; i++) if (!['comum', 'incomum'].includes(rollRarity(rng, w.mods.luck ?? 0))) rare++
  const xp = w.hero.xp
  gainXp(w, 10)
  const gained = w.hero.xp - xp
  w.hero.xp = xp
  const gold = w.res.gold
  w.gain({ gold: 100 })
  const earned = w.res.gold - gold
  w.res.gold = gold
  const e = spawnFoe(w, 'orc', 200, 200, false)
  e.hp = e.maxHp = 1e6
  const crit = w.hero.stats.crit
  w.hero.stats.crit = 0
  heroHit(w, e, 1)
  w.hero.stats.crit = crit
  w.enemies.splice(w.enemies.indexOf(e), 1)
  return JSON.stringify({ hp: w.hero.maxHp, s: w.hero.stats, a: w.army, pop: w.popMax, castle: w.castle.maxHp, cost: buildCost(w, 'torre_magica'), inc: income(w), rare, gained, earned })
}
const towerDmg = (mods: StatMods) => {
  const w = makeWorld()
  w.wave.timer = w.eventT = 1e9
  w.enemies.length = w.soldiers.length = 0
  w.hero.setPos(120, 120)
  w.mods = { ...w.mods, ...mods }
  const e = spawnFoe(w, 'orc', 0, 12, false)
  e.hp = e.maxHp = 1e6
  e.speed = e.dmg = 0
  for (let i = 0; i < 150; i++) w.step()
  return 1e6 - e.hp
}

const plain = snapshot(makeWorld())

describe('tudo o que o jogo promete existe de verdade', () => {
  const keys = Object.keys(STAT_LABELS) as StatKey[]
  it.each(keys)('atributo %s muda a partida', (k) => {
    if (k === 'towerDmgPct') return expect(towerDmg({ towerDmgPct: 100 })).toBeGreaterThan(towerDmg({}) * 1.5)
    const b = makeWorld()
    b.hero.def = { ...b.hero.def, passiveMods: { ...b.hero.def.passiveMods, [k]: 50 } }
    b.recalc()
    expect(snapshot(b)).not.toBe(plain)
  })

  it('todo atributo usado em cartas, itens, conjuntos e Legado tem nome', () => {
    const used = new Set<string>(AFFIXES.map(a => a.key))
    for (const m of [...UPGRADES, ...LEGACY].map(x => x.mods).concat(Object.values(SETS).flatMap(s => [s.bonus2, s.bonus4]))) for (const k in m) used.add(k)
    for (const k of used) expect(STAT_LABELS[k as StatKey], k).toBeTruthy()
  })

  it('todo efeito especial e toda combinação são lidos por alguma regra', () => {
    const fx = new Set<EffectKey>()
    for (const u of UPGRADES) if (u.effect) fx.add(u.effect)
    for (const s of Object.values(SETS)) if (s.effect4) fx.add(s.effect4)
    for (const e of fx) expect(rules.includes(`effect('${e}')`), e).toBe(true)
    for (const s of SYNERGIES) expect(rules.includes(`synergies.has('${s.id}')`), s.id).toBe(true)
  })

  it('os números escritos nas cartas, nos conjuntos e no Legado são os aplicados', () => {
    const check = (id: string, text: string, mods: StatMods) => {
      const nums = [...text.matchAll(/(−?\d+(?:,\d+)?)/g)].map(m => Number(m[1]!.replace(',', '.').replace('−', '-')))
      for (const [k, v] of Object.entries(mods)) {
        // textos sem número ("aparecem mais", "coleta mais ampla") não prometem valor
        if (k === 'luck' || k === 'pickup') continue
        expect(nums, `${id}: ${k} vale ${v}, o texto diz "${text}"`).toContain(v)
      }
    }
    for (const u of UPGRADES) if (u.mods) check(u.id, u.desc, u.mods)
    for (const l of LEGACY) check(l.id, l.desc, { ...l.mods, ...l.start } as StatMods)
    for (const [id, s] of Object.entries(SETS)) { check(id, s.text2, s.bonus2); check(id, s.text4, s.bonus4) }
  })

  it('duas e quatro peças de um conjunto valem na partida', () => {
    const wear = (set: SetId, n: number) => {
      const w = makeWorld()
      const slots = ['capacete', 'peitoral', 'luvas', 'botas'] as const
      for (const s of slots) w.equipped[s] = { uid: s, kind: s, name: s, icon: '', rarity: 'raro', ilvl: 1, plus: 0, mods: {}, set: slots.indexOf(s) < n ? set : undefined } as Item
      w.recalc()
      return snapshot(w)
    }
    for (const s of Object.keys(SETS) as SetId[]) expect(new Set([wear(s, 1), wear(s, 2), wear(s, 4)]).size, s).toBe(3)
  })

  it('cada melhoria do Legado muda o começo da partida ou libera algo', () => {
    const text = (w: World) => JSON.stringify(w.res) + w.soldiers.length + (w.mods.towerDmgPct ?? 0) + snapshot(w)
    // uma partida por herói: criar o mapa de novo para cada habilidade levaria minutos
    const base = Object.fromEntries((['guerreiro', 'arqueiro', 'mago', 'paladino'] as const).map(cls => [cls, makeWorld({ cls, legacy: {} })]))
    const wear = (w: World, legacy: Record<string, number>) => { w.opts.legacy = legacy; w.recalc(); return w }
    for (const l of LEGACY) {
      if (l.unlockClass || l.unlockMap) continue
      if (l.id === 'golem') {
        expect(troopLock(makeWorld(), 'golem')).not.toBe(troopLock(makeWorld({ legacy: { golem: 1 } }), 'golem'))
        continue
      }
      const cls = BRANCHES.find(b => b.id === l.branch)!.cls ?? 'guerreiro'
      const plain = wear(base[cls]!, {})
      const was = text(plain)
      const had = l.effect ? plain.effect(l.effect) : 0
      // recursos e soldados iniciais só entram na criação da partida
      const w = l.start ? makeWorld({ cls, legacy: { [l.id]: 1 } }) : wear(plain, { [l.id]: 1 })
      if (l.effect) {
        expect(rules.includes(`effect('${l.effect}')`), l.id).toBe(true)
        expect(w.effect(l.effect), l.id).toBe(had + 1)
      } else expect(text(w), l.id).not.toBe(was)
    }
  })

  it('as construções de apoio entregam o que a descrição diz', () => {
    const put = (type: BuildingId, level = 1) => {
      const w = makeWorld()
      const b = new Building(type, 30, 30, 0)
      b.level = level
      w.addBuilding(b)
      w.recalc()
      return w
    }
    const base = makeWorld()
    expect(put('quartel', 2).popMax - put('quartel', 1).popMax).toBe(3)
    expect(put('fazenda', 2).popMax - put('fazenda', 1).popMax).toBe(2)
    expect(put('ferreiro').army.dmg / base.army.dmg).toBeCloseTo(1.06, 5)
    expect(put('ferreiro').army.armor - base.army.armor).toBe(2)
    expect(put('estabulo').army.speed - base.army.speed).toBeCloseTo(0.04, 5)
    expect(put('estabulo').hero.stats.speed / base.hero.stats.speed).toBeCloseTo(1.04, 5)
    expect(put('mercado').mods.goldPct).toBe(8)
    expect(put('templo').hero.stats.manaRegen).toBeGreaterThan(base.hero.stats.manaRegen)
    expect(income(put('mina')).gold).toBeGreaterThan(income(base).gold)
    expect(income(put('fazenda')).wood).toBeGreaterThan(income(base).wood)
  })

  it('toda conquista acompanha um contador que o jogo alimenta', () => {
    const account = readFileSync(new URL('../../app/game/core/records.ts', import.meta.url), 'utf8')
    for (const a of ACHIEVEMENTS) {
      expect(a.stat in EMPTY_STATS, a.id).toBe(true)
      if ((SUM_STATS as readonly string[]).includes(a.stat)) expect(new RegExp(`stats\\.${a.stat}\\s*(\\+\\+|\\+=)`).test(rules), `${a.id}: nada soma ${a.stat}`).toBe(true)
      else expect(new RegExp(`\\b${a.stat}\\b`).test(account), `${a.id}: a conta não guarda ${a.stat}`).toBe(true)
    }
  })

  it('os totais anunciados na documentação batem com os dados', () => {
    expect([TROOP_IDS.length, Object.keys(ENEMIES).length, Object.keys(BOSSES).length, UPGRADES.length, SYNERGIES.length, ACHIEVEMENTS.length, LEGACY.length, WORLD_EVENT_LIST.length])
      .toEqual([12, 18, 9, 113, 31, 33, 131, 23])
  })
})
