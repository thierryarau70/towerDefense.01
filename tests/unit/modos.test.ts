import { describe, expect, it } from 'vitest'
import { Bot, makeWorld } from '../helpers/bot'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { newAccount, normalizeAccount, type RunRecord } from '../../app/game/core/SaveManager'
import { better, closeRun, trimRanking } from '../../app/game/core/records'
import type { World, WorldOptions } from '../../app/game/core/World'
import { MAPS } from '../../app/game/data/maps'
import { CHAPTERS, dailyOf, dayOf, DIFF_IDS, HUNT, MODE_IDS, rulesOf, TWISTS, weekOf } from '../../app/game/data/modes'
import { MISSION_CAP, MISSIONS, missionNow, refreshMissions, type MissionState } from '../../app/game/data/missions'
import { CRESTS, crestOf } from '../../app/game/data/crests'
import { EMPTY_STATS } from '../../app/game/data/achievements'
import { BOSSES, ENEMY_IDS } from '../../app/game/data/enemies'
import { kill, damage } from '../../app/game/systems/CombatSystem'
import { rollCards } from '../../app/game/systems/ProgressionSystem'
import { UPGRADE_MAP } from '../../app/game/data/upgrades'
import { placeBuilding, lockedReason, upgradeBuilding, validatePlacement } from '../../app/game/systems/ConstructionSystem'
import { goalList, updateMode } from '../../app/game/systems/ModeSystem'
import { recruit } from '../../app/game/systems/RecruitSystem'
import { advice, dealtAll, logWave, summary } from '../../app/game/systems/ReportSystem'
import { spawnFoe, startWave } from '../../app/game/systems/WaveSystem'

const maps = Object.keys(MAPS)
const run = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const tick = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) updateMode(w, 1 / 30) }
const optionsOf = (mode: typeof MODE_IDS[number]): Partial<WorldOptions> => mode === 'campanha' ? { mode, chapter: 2, map: CHAPTERS[1]!.map } : mode === 'diario' ? { mode, ...dailyOf(20_900, maps) } : { mode }
const pure = (w: World) => { const s = JSON.parse(JSON.stringify(serialize(w))); delete s.savedAt; for (const u of s.soldiers) { delete u.x; delete u.z } return s }

describe('modos', () => {
  it('sem opção nenhuma, as regras não mudam nada', () => {
    const r = rulesOf({})
    for (const k of ['hp', 'dmg', 'budget', 'prep', 'gap', 'windup', 'gain', 'xp', 'castle', 'legacy'] as const) expect(r[k], k).toBe(1)
    for (const k of ['elite', 'sides', 'early', 'mods', 'winWave', 'winTime', 'falls'] as const) expect(r[k], k).toBe(0)
    expect(r.rules).toEqual([])
    expect([1, 7, 250].map(r.level)).toEqual([1, 7, 250])
  })

  it.each(MODE_IDS)('%s: começa, joga e volta igual do salvamento', (mode) => {
    const start = makeWorld({ cls: 'paladino', seed: 9, diff: 'pesadelo', ...optionsOf(mode) })
    start.eventT = 1e9 // o duende guarda o número do próprio boneco, que muda ao carregar
    const w = new Bot(start).run(2, 90)
    expect(w.over).toBe(false)
    const s = pure(w)
    const q = deserialize(JSON.parse(JSON.stringify(s)))
    expect(q.rules.mode.id).toBe(mode)
    expect(q.rules.hp).toBe(w.rules.hp)
    expect(pure(q)).toEqual(s)
    run(q, 5)
    expect(q.over).toBe(false)
  }, 30_000)

  it('blitz vence pelo relógio e cresce mais depressa', () => {
    const w = makeWorld({ mode: 'blitz' })
    expect(w.rules.level(10)).toBeGreaterThan(15)
    w.stats.time = 721
    tick(w, 4)
    expect([w.over, w.won, w.cause]).toEqual([true, true, 'tempo'])
  })

  it('caçada traz os nove chefes em ordem e termina depois do último', () => {
    const w = makeWorld({ mode: 'cacada' })
    const seen: string[] = []
    for (let n = 1; n <= 9; n++) {
      seen.push(w.wave.plan.boss!)
      startWave(w)
      w.wave.cursor = w.wave.plan.spawns.length
      for (const e of w.enemies) e.alive = false
      w.enemies = []
      w.step()
      expect(w.wave.phase).toBe('prep')
    }
    expect(seen).toEqual(HUNT)
    expect(new Set(seen).size).toBe(Object.keys(BOSSES).length)
    tick(w, 4)
    expect([w.won, w.cause]).toEqual([true, 'chefes'])
  })

  it('solo não tem exército nem obras, e acaba com a queda do herói', () => {
    const w = makeWorld({ mode: 'solo' })
    expect(w.soldiers).toHaveLength(0)
    expect(w.popMax).toBe(0)
    w.res = { gold: 9e5, wood: 9e5, stone: 9e5, crystals: 999 }
    expect(recruit(w, 'recruta')).toMatch(/sem exército/)
    expect(lockedReason(w, 'torre_arqueiros')).toMatch(/só o castelo/)
    expect(placeBuilding(w, 'torre_arqueiros', w.castle.cx + 9, w.castle.cz + 9, 0)).toBeTruthy()
    expect(upgradeBuilding(w, w.castle.id)).toBeNull()
    kill(w, w.hero, { type: 'fisico' })
    expect([w.over, w.won, w.cause]).toEqual([true, false, 'heroi'])
  })

  it('no solo não aparece carta de exército nem de obra', () => {
    const w = makeWorld({ mode: 'solo', seed: 3 })
    const seen = new Set<string>()
    for (let i = 0; i < 400; i++) for (const c of rollCards(w)) seen.add(c.id)
    expect(seen.size).toBeGreaterThan(30)
    for (const id of ['recrutas', 'comitiva', 'tropa_dano', 'lideranca', 'torres', 'engenho', 'pedreiros']) expect(seen.has(id), id).toBe(false)
    for (const id of ['recrutas', 'torres']) expect(UPGRADE_MAP[id], id).toBeTruthy()
  })

  it('hardcore tem uma vida; na sobrevivência o herói volta', () => {
    const a = makeWorld({ mode: 'hardcore' })
    kill(a, a.hero, { type: 'fisico' })
    expect(a.cause).toBe('heroi')
    const b = makeWorld()
    kill(b, b.hero, { type: 'fisico' })
    expect(b.over).toBe(false)
  })

  it('comandante troca o braço do herói por exército', () => {
    const [a, b] = [makeWorld(), makeWorld({ mode: 'comandante' })]
    expect(b.hero.stats.dmg).toBeLessThan(a.hero.stats.dmg * 0.35)
    expect(b.popMax).toBeGreaterThan(a.popMax + 10)
    expect(b.army.dmg).toBeGreaterThan(a.army.dmg * 1.3)
  })

  it('cada capítulo começa jogável, mostra os objetivos e vence quando todos são cumpridos', () => {
    for (const c of CHAPTERS) {
      const w = makeWorld({ mode: 'campanha', chapter: c.n, map: c.map })
      expect(w.castle.level).toBe(c.start.castle ?? 1)
      // nada nasce em cima de nada
      const cells = new Set<string>()
      for (const b of w.buildings) for (let i = 0; i < b.w; i++) for (let j = 0; j < b.d; j++) { const k = `${b.cx + i},${b.cz + j}`; expect(cells.has(k), `cap ${c.n} ${b.type} ${k}`).toBe(false); cells.add(k) }
      expect(goalList(w).some(g => g.done)).toBe(false)
      for (const g of c.goals) if (g.pois) expect(w.map.pois.filter(p => g.pois!.includes(p.kind)).length, `cap ${c.n}`).toBeGreaterThanOrEqual(g.need)
      for (const g of c.goals) {
        if (g.boss) w.slain[g.boss] = 1
        if (g.pois) w.pois.filter(p => g.pois!.includes(w.map.pois.find(q => q.id === p.id)!.kind)).forEach(p => { p.claimed = true })
        if (g.k === 'castelo') w.castle.level = g.need
        if (g.k === 'fendas') w.sealed = g.need
        if (g.k === 'exercito') while (w.soldiers.length < g.need) w.addSoldier('recruta', 0, 20)
      }
      if (c.goals.some(g => g.k === 'torres')) {
        tick(w, 4)
        expect(w.over).toBe(false)
        w.res = { gold: 9e5, wood: 9e5, stone: 9e5, crystals: 999 }
        for (let x = -30; x < 30; x++) for (let z = -30; z < 30; z++) if (goalList(w).find(g => g.text.includes('torres'))!.now < 6 && !validatePlacement(w, 'torre_arqueiros', w.castle.cx + x, w.castle.cz + z, 0)) { placeBuilding(w, 'torre_arqueiros', w.castle.cx + x, w.castle.cz + z, 0); w.buildings.at(-1)!.buildT = 0 }
      }
      tick(w, 4)
      expect([c.n, w.won, w.cause]).toEqual([c.n, true, 'objetivos'])
    }
  })

  it('os chefes da campanha vêm na wave marcada, e só eles', () => {
    for (const c of CHAPTERS) {
      const w = makeWorld({ mode: 'campanha', chapter: c.n, map: c.map })
      const seen: Record<number, string> = {}
      for (let n = 1; n <= c.waves + 2; n++) {
        if (w.wave.plan.boss) seen[n] = w.wave.plan.boss
        startWave(w)
        w.wave.cursor = w.wave.plan.spawns.length
        w.enemies = []
        w.step()
      }
      expect(seen).toEqual({ ...(c.mid ? { [c.mid[0]]: c.mid[1] } : {}), [c.waves]: c.boss })
    }
  })

  it('quedas demais encerram o capítulo que as limita', () => {
    const c = CHAPTERS.find(q => q.falls)!
    const w = makeWorld({ mode: 'campanha', chapter: c.n, map: c.map })
    for (let i = 0; i <= c.falls!; i++) { w.hero.alive = true; w.hero.hp = 1; kill(w, w.hero, { type: 'fisico' }) }
    expect(w.cause).toBe('quedas')
  })

  it('no campo de testes o herói e o castelo podem ficar intocáveis', () => {
    const w = makeWorld({ mode: 'sandbox' })
    w.godMode = true
    expect(damage(w, w.hero, 1e6, { type: 'fisico', pure: true })).toBe(0)
    expect(damage(w, w.castle, 1e9, { type: 'fisico', pure: true })).toBe(0)
    w.godMode = false
    damage(w, w.castle, 1e9, { type: 'fisico', pure: true })
    expect(w.cause).toBe('castelo')
  })
})

describe('dificuldades', () => {
  const sum = (diff: typeof DIFF_IDS[number]) => {
    let hp = 0; let dmg = 0; let n = 0; let elite = 0
    for (let s = 1; s <= 12; s++) {
      const w = makeWorld({ diff, seed: s })
      w.wave.n = 13
      w.wave.phase = 'combate'
      w.enemies = []
      w.wave.cursor = w.wave.plan.spawns.length
      w.step()
      const p = w.wave.plan
      n += p.total
      elite += p.spawns.filter(q => q.elite).length
      const u = spawnFoe(w, 'orc', 60, 0)
      hp += u.maxHp
      dmg += u.dmg
    }
    return { hp, dmg, n, elite }
  }
  it('pressão cresce a cada degrau', () => {
    const r = DIFF_IDS.map(sum)
    for (let i = 1; i < r.length; i++) for (const k of ['hp', 'dmg', 'n'] as const) expect(r[i]![k], `${DIFF_IDS[i]} ${k}`).toBeGreaterThan(r[i - 1]![k])
    expect(r[2]!.elite).toBeGreaterThan(r[1]!.elite * 1.5)
    expect(r[3]!.elite).toBeGreaterThan(r[2]!.elite * 1.3)
  })
  it('chefes mudam de padrão: menos respiro, modificadores e golpes antes da hora', () => {
    const w = makeWorld({ diff: 'inferno' })
    w.wave.n = 10
    const u = spawnFoe(w, 'mordrak', 50, 0, true)
    expect(u.boss!.mods).toHaveLength(2)
    expect(w.rules.early).toBe(1)
    expect(w.rules.gap).toBeLessThan(rulesOf({ diff: 'pesadelo' }).gap)
    const v = makeWorld()
    v.wave.n = 10
    expect(spawnFoe(v, 'mordrak', 50, 0, true).boss!.mods).toHaveLength(0)
  })
  it('a dificuldade vale também para quem volta do salvamento', () => {
    const w = makeWorld({ diff: 'inferno' })
    w.wave.n = 5
    const u = spawnFoe(w, 'orc', 50, 0)
    const q = deserialize(JSON.parse(JSON.stringify(serialize(w)))).enemies[0]!
    expect(q.dmg).toBeCloseTo(u.dmg, 5)
    expect(q.maxHp).toBe(u.maxHp)
  })
})

describe('desafio diário', () => {
  it('é igual para todos, vira à meia-noite de Brasília e combina duas variações diferentes', () => {
    expect(dayOf(Date.UTC(2026, 6, 10, 2, 59))).toBe(dayOf(Date.UTC(2026, 6, 9, 12)))
    expect(dayOf(Date.UTC(2026, 6, 10, 3, 0))).toBe(dayOf(Date.UTC(2026, 6, 9, 12)) + 1)
    const used = new Set<string>()
    for (let d = 20_000; d < 20_400; d++) {
      const q = dailyOf(d, maps)
      expect(dailyOf(d, maps)).toEqual(q)
      expect(new Set(q.twists).size).toBe(2)
      expect(MAPS[q.map]).toBeTruthy()
      q.twists.forEach(t => used.add(t))
    }
    expect(used.size).toBe(TWISTS.length)
  })
  it('a mesma semente dá a mesma horda, com ou sem árvore de habilidades na conta', () => {
    const d = dailyOf(20_950, maps)
    const [a, b] = [makeWorld({ mode: 'diario', ...d }), makeWorld({ mode: 'diario', ...d })]
    run(a, 60)
    run(b, 60)
    expect(pure(a)).toEqual(pure(b))
  })
  it('toda variação muda alguma coisa', () => {
    const base = JSON.stringify(rulesOf({ mode: 'diario' }))
    for (const t of TWISTS) expect(JSON.stringify({ ...rulesOf({ mode: 'diario', twists: [t.id] }), twists: [] }), t.id).not.toBe(base)
  })
})

describe('conta: recordes, salão e missões', () => {
  const played = (o: Partial<WorldOptions>, wave = 6) => { const w = makeWorld(o); w.wave.n = wave; w.stats.kills = 50; w.slain = { orc: 3 }; return w }
  it('o campo de testes não muda nada na conta', () => {
    const a = newAccount()
    const before = JSON.stringify(a)
    const r = closeRun(a, played({ mode: 'sandbox' }, 90))
    expect(JSON.stringify(a)).toBe(before)
    expect(r.points).toBe(0)
  })
  it('recordes ficam separados por modo, dificuldade e versão', () => {
    const a = newAccount()
    const old: RunRecord = { wave: 30, cls: 'mago', map: 'esmeralda', level: 20, kills: 900, time: 2000, at: 1, points: 9 }
    a.ranking = [old]
    // a versão antiga das regras não compete com a nova
    expect(closeRun(a, played({}, 12)).record).toBe(true)
    expect(closeRun(a, played({}, 8)).record).toBe(false)
    expect(closeRun(a, played({ diff: 'inferno' }, 5)).record).toBe(true)
    expect(a.ranking).toContainEqual(old)
    expect(a.ranking).toHaveLength(4)
    expect(a.stats.bestWave).toBe(12)
    closeRun(a, played({ mode: 'solo' }, 40))
    expect(a.stats.bestWave).toBe(12)
  })
  it('a lista não cresce sem fim e nos modos de vitória o mais rápido vence', () => {
    const rec = (o: Partial<RunRecord>): RunRecord => ({ wave: 9, cls: 'mago', map: 'esmeralda', level: 1, kills: 1, time: 900, at: 1, points: 1, ...o })
    const list = trimRanking([...Array.from({ length: 40 }, (_, i) => rec({ wave: i })), ...Array.from({ length: 9 }, (_, i) => rec({ mode: 'cacada', won: i > 3, time: 900 - i }))])
    expect(list.filter(r => !r.mode)).toHaveLength(20)
    expect(list.filter(r => r.mode)).toHaveLength(5)
    expect(list.filter(r => r.mode).every(r => r.won)).toBe(true)
    expect(better(rec({ mode: 'cacada', won: true, time: 800 }), rec({ mode: 'cacada', won: true, time: 700 }))).toBeGreaterThan(0)
  })
  it('capítulo paga uma vez por dificuldade e entrega o brasão', () => {
    const a = newAccount()
    const win = (diff?: 'inferno') => { const w = played({ mode: 'campanha', chapter: 1, ...(diff ? { diff } : {}) }); w.won = true; return closeRun(a, w) }
    const r = win()
    expect(r.reward).toBe(CHAPTERS[0]!.reward)
    expect(r.crests.map(c => c.id)).toEqual(['vale'])
    expect(win().reward).toBe(0)
    expect(win('inferno').reward).toBeGreaterThan(CHAPTERS[0]!.reward)
    a.crest = 'vale'
    expect(crestOf(a).id).toBe('vale')
    a.crest = 'cem'
    expect(crestOf(a).id).toBe('leao')
  })
  it('modo sem equipamento da conta não mexe no que está vestido', () => {
    const a = newAccount()
    const it_ = { uid: 'meu', kind: 'arma', name: 'X', icon: 'anvil', rarity: 'raro', ilvl: 3, plus: 0, mods: {} } as never
    a.loadout = { arma: it_ }
    const w = played({ mode: 'diario', ...dailyOf(20_900, maps) })
    w.bag = [{ ...(it_ as object), uid: 'achado' } as never]
    closeRun(a, w)
    expect(a.loadout).toEqual({ arma: it_ })
    expect(a.stash.map(i => i.uid)).toEqual(['achado'])
    expect(a.hall.days).toEqual([20_900])
  })
  it('conta antiga ganha o Salão vazio, sem perder nada', () => {
    const a = normalizeAccount({ v: 1, points: 7, ranking: [{ wave: 3, cls: 'mago', map: 'esmeralda', level: 2, kills: 4, time: 5, at: 6, points: 1 }], stats: { runs: 2 } })
    expect([a.points, a.ranking.length, a.stats.runs, a.crest]).toEqual([7, 1, 2, 'leao'])
    expect(a.hall).toEqual(newAccount().hall)
    expect(CRESTS.filter(c => c.ok(a)).map(c => c.id)).toEqual(['leao'])
  })
  it('o bestiário pede exatamente todos os inimigos e chefes', () => {
    const a = newAccount()
    for (const id of [...ENEMY_IDS, ...Object.keys(BOSSES)].slice(1)) a.hall.foes[id] = 1
    expect(CRESTS.find(c => c.id === 'bestiario')!.ok(a)).toBe(false)
    a.hall.foes[ENEMY_IDS[0]!] = 1
    expect(CRESTS.find(c => c.id === 'bestiario')!.ok(a)).toBe(true)
  })
  it('missões esperam: quem some não perde nenhuma, e a lista tem teto', () => {
    const s: MissionState = { day: 0, week: 0, list: [] }
    const stats = { ...EMPTY_STATS, kills: 1000 }
    refreshMissions(s, 20_000, stats)
    const first = JSON.parse(JSON.stringify(s.list))
    expect(first.filter((q: { w?: boolean }) => !q.w)).toHaveLength(MISSION_CAP.day)
    expect(first.filter((q: { w?: boolean }) => q.w)).toHaveLength(2)
    expect(refreshMissions(s, 20_000, stats)).toBe(false)
    refreshMissions(s, 20_090, stats)
    for (const q of first) expect(s.list).toContainEqual(q)
    expect(s.list.filter(q => !q.w)).toHaveLength(MISSION_CAP.day)
    expect(s.list.filter(q => q.w)).toHaveLength(MISSION_CAP.week)
    expect(new Set(s.list.filter(q => !q.w).map(q => q.id)).size).toBe(MISSION_CAP.day)
    for (const q of s.list) expect(missionNow(q, stats)).toBe(0)
    // relógio adiantado por engano e corrigido: as missões voltam a chegar
    s.list = []
    s.day = 30_000
    s.week = weekOf(30_000)
    refreshMissions(s, 20_100, stats)
    s.list = []
    expect(refreshMissions(s, 20_101, stats)).toBe(true)
    expect(s.list.length).toBeGreaterThan(0)
  })
  it('toda missão acompanha um contador que existe', () => { for (const m of MISSIONS) { expect(EMPTY_STATS[m.stat], m.id).toBe(0); expect(m.week).toBeGreaterThan(m.day) } })
})

describe('relatório', () => {
  it('soma o dano por origem, guarda uma linha por wave e sobrevive ao salvamento', () => {
    const w = makeWorld({ cls: 'mago', seed: 5 })
    let total = 0
    w.probe = (a, v) => { if (a.kind === 'enemy') total += v }
    new Bot(w).run(4, 300)
    expect(dealtAll(w.report)).toBeCloseTo(total, 3)
    expect(w.report.dealt.golpes).toBeGreaterThan(0)
    expect(w.report.dealt.habilidades).toBeGreaterThan(0)
    expect(w.report.dealt.torres).toBeGreaterThan(0)
    expect(w.report.log.map(l => l[0])).toEqual([1, 2, 3])
    expect(Object.values(w.slain).reduce((a, b) => a + b, 0)).toBe(w.stats.kills)
    const q = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(dealtAll(q.report)).toBeCloseTo(total, -1)
    expect(q.slain).toEqual(w.slain)
    const r = summary(w)
    expect(r.dealt.reduce((a, d) => a + d.pct, 0)).toBeCloseTo(1, 5)
    expect(r.spent.reduce((a, d) => a + d.v, 0)).toBeGreaterThan(0)
  }, 30_000)
  it('partida salva antes da etapa abre com relatório vazio', () => {
    const s = JSON.parse(JSON.stringify(serialize(makeWorld())))
    for (const k of ['report', 'slain', 'goals', 'sealed']) delete s[k]
    const w = deserialize(s)
    expect(w.report.log).toEqual([])
    run(w, 3)
    expect(w.over).toBe(false)
  })
  it('aconselha com base nos números, no máximo três vezes', () => {
    const w = makeWorld()
    w.wave.n = 14
    w.res.gold = 9000
    w.hero.deaths = 5
    w.report.castle = { ariete: 900, orc: 100 }
    w.report.hero = { assassino: 500 }
    w.report.dealt.golpes = 1000
    w.over = true
    w.cause = 'castelo'
    const t = advice(w)
    expect(t).toHaveLength(3)
    expect(t[0]).toMatch(/^Aríete causou 90%/)
    expect(t.join(' ')).toMatch(/Assassino/)
    expect(advice(makeWorld())).toEqual([])
  })
  it('o histórico tem teto e mantém o começo e o fim', () => {
    const w = makeWorld()
    for (let n = 1; n <= 500; n++) { w.wave.n = n; w.stats.time = n; logWave(w) }
    expect(w.report.log.length).toBeLessThanOrEqual(241)
    expect(w.report.log[0]![0]).toBe(1)
    expect(w.report.log.at(-1)![0]).toBe(500)
  })
})
