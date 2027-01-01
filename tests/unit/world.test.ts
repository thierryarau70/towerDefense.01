import { describe, expect, it } from 'vitest'
import { deserialize, isSnapshot, serialize } from '../../app/game/core/Serializer'
import { cellIndex, toCell } from '../../app/game/core/WorldMap'
import { MAP_IDS } from '../../app/game/data/maps'
import { SYNERGIES, UPGRADE_MAP, UPGRADES } from '../../app/game/data/upgrades'
import type { ClassId, SkillSlot } from '../../app/game/data/types'
import { damage, heroHit } from '../../app/game/systems/CombatSystem'
import { buildCost, placeBuilding, repairBuilding, ringBounds, sellBuilding, snap, upgradeBuilding, validatePlacement } from '../../app/game/systems/ConstructionSystem'
import { layout } from '../../app/game/systems/FormationSystem'
import { castSkill } from '../../app/game/systems/HeroSystem'
import { equipItem, forgeItem, giveItem, makeItem, sellItem } from '../../app/game/systems/LootSystem'
import { chooseCard, gainXp, openCards, rollCards } from '../../app/game/systems/ProgressionSystem'
import { recruit } from '../../app/game/systems/RecruitSystem'
import { remaining, spawnFoe, startWave } from '../../app/game/systems/WaveSystem'
import { insideTelegraph, type Telegraph } from '../../app/game/systems/BossSystem'
import { Bot, makeWorld } from '../helpers/bot'

const steps = (w: ReturnType<typeof makeWorld>, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const rich = (w: ReturnType<typeof makeWorld>) => { w.res = { gold: 1e6, wood: 1e6, stone: 1e6, crystals: 1e4 } }

describe('início da partida', () => {
  it('começa como especificado', () => {
    const w = makeWorld()
    expect(w.res.gold).toBe(150)
    expect(w.soldiers.length).toBe(3)
    expect(w.hero.level).toBe(1)
    expect(w.castle.level).toBe(1)
    expect(w.buildings.filter(b => b.type === 'torre_arqueiros').length).toBe(1)
  })
  it.each(MAP_IDS)('mapa %s: todas as entradas alcançam o castelo e há pontos de interesse', (map) => {
    const w = makeWorld({ map })
    w.step()
    for (const s of w.map.spawns) {
      const p = w.nav.nearestFree(s.x, s.z, 1)
      expect(w.nav.toCastle.dist[cellIndex(toCell(p.x), toCell(p.z))]).toBeLessThan(1e6)
    }
    for (const p of w.map.pois) expect(w.map.isTerrainSolid(p.x, p.z), p.name).toBe(false)
    expect(w.map.bridges.length).toBeGreaterThanOrEqual(2)
    const kinds = new Set(w.map.pois.map(p => p.kind))
    for (const k of ['veio', 'mina', 'lenha', 'pedreira', 'santuario', 'bau', 'acampamento']) expect(kinds).toContain(k)
  })
})

describe('movimento e colisão', () => {
  it('o herói anda e os soldados acompanham sem se sobrepor', () => {
    const w = makeWorld()
    w.input.mz = 1
    steps(w, 2.5)
    w.input.mz = 0
    steps(w, 2)
    expect(w.hero.z).toBeGreaterThan(22)
    for (const s of w.soldiers) expect(Math.hypot(s.x - w.hero.x, s.z - w.hero.z)).toBeLessThan(8)
    for (const a of w.soldiers) for (const b of w.soldiers) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6)
  })
  it('não atravessa muralhas nem água', () => {
    const w = makeWorld()
    w.hero.setPos(-17, -17)
    w.input.mx = -1
    w.input.mz = 0
    steps(w, 2)
    expect(w.hero.x).toBeGreaterThan(-20)
    const x = 20
    w.hero.setPos(x, w.map.riverZ(x) + 9)
    w.input.mx = 0
    w.input.mz = -1
    steps(w, 3)
    expect(w.hero.z).toBeGreaterThan(w.map.riverZ(x) + 1)
  })
})

describe('combate', () => {
  it.each(['guerreiro', 'arqueiro', 'mago', 'paladino'] as ClassId[])('%s elimina inimigos com ataque básico e usa as 4 habilidades', (cls) => {
    const w = makeWorld({ cls })
    w.hero.level = 10
    w.recalc()
    w.hero.setPos(0, 28)
    for (const s of w.soldiers) s.alive = false
    w.fallen.push({ def: 'recruta', level: 1, t: 99 })
    const foes = [0, 1, 2].map(i => spawnFoe(w, 'espadachim_ini', -1 + i, 33))
    w.input.autoAttack = true
    steps(w, 10)
    expect(foes.every(f => !f.alive)).toBe(true)
    for (const s of ['q', 'e', 'c', 'r'] as SkillSlot[]) {
      w.hero.mana = 999
      const foe = spawnFoe(w, 'troll', w.hero.x, w.hero.z + 4)
      const n = w.stats.skills
      w.step()
      castSkill(w, s, foe)
      expect(w.stats.skills).toBe(n + 1)
      expect(w.hero.cds[s]).toBeGreaterThan(0)
      steps(w, 1)
    }
  })
  it('escudeiros resistem a golpes frontais', () => {
    const w = makeWorld()
    const u = spawnFoe(w, 'escudeiro', 0, 40)
    u.rot = 0
    u.hp = u.maxHp = 1e5
    const front = damage(w, u, 100, { type: 'fisico', ox: u.x, oz: u.z + 5 })
    const back = damage(w, u, 100, { type: 'fisico', ox: u.x, oz: u.z - 5 })
    expect(front).toBeLessThan(back * 0.5)
  })
  it('herói morto renasce e a espera cresce', () => {
    const w = makeWorld()
    damage(w, w.hero, 1e6, { type: 'fisico' })
    expect(w.hero.alive).toBe(false)
    const first = w.hero.respawnTotal
    steps(w, first + 0.5)
    expect(w.hero.alive).toBe(true)
    w.hero.invulnT = 0
    damage(w, w.hero, 1e6, { type: 'fisico' })
    expect(w.hero.respawnTotal).toBeGreaterThan(first)
    expect(w.over).toBe(false)
  })
  it('a partida acaba quando o castelo cai', () => {
    const w = makeWorld()
    damage(w, w.castle, 1e7, { type: 'fisico' })
    expect(w.over).toBe(true)
  })
  it('indicadores de chefe cobrem a forma correta', () => {
    const t = { x: 0, z: 0, rot: 0, r: 5, inner: 0, len: 10, angle: 1 } as Telegraph
    expect(insideTelegraph({ ...t, shape: 'circulo' }, 0, 4, 0)).toBe(true)
    expect(insideTelegraph({ ...t, shape: 'cone' }, 0, 4, 0)).toBe(true)
    expect(insideTelegraph({ ...t, shape: 'cone' }, 0, -4, 0)).toBe(false)
    expect(insideTelegraph({ ...t, shape: 'linha', r: 1 }, 0, 9, 0)).toBe(true)
    expect(insideTelegraph({ ...t, shape: 'linha', r: 1 }, 3, 5, 0)).toBe(false)
    expect(insideTelegraph({ ...t, shape: 'anel', inner: 3 }, 0, 1, 0)).toBe(false)
  })
})

describe('base e economia', () => {
  it('constrói, melhora, repara e vende', () => {
    const w = makeWorld()
    rich(w)
    const s = snap('torre_arqueiros', 0, 10, 10)
    const cost = buildCost(w, 'torre_arqueiros')
    expect(placeBuilding(w, 'torre_arqueiros', s.cx, s.cz, 0)).toBeNull()
    expect(w.res.gold).toBe(1e6 - cost.gold!)
    expect(validatePlacement(w, 'torre_arqueiros', s.cx, s.cz, 0)).toBe('Espaço ocupado')
    const b = w.buildings.at(-1)!
    steps(w, 4)
    expect(b.ready).toBe(true)
    expect(upgradeBuilding(w, b.id)).toBeNull()
    b.hp = 10
    expect(repairBuilding(w, b.id)).toBeNull()
    expect(b.hp).toBe(b.maxHp)
    expect(sellBuilding(w, b.id)).toBeNull()
    expect(w.buildingById.has(b.id)).toBe(false)
  })
  it('evolui a base por 5 níveis, adiciona muralhas e portões e continua depois', () => {
    const w = makeWorld()
    rich(w)
    w.step()
    const pop = w.popMax
    for (let i = 0; i < 6; i++) {
      expect(upgradeBuilding(w, w.castle.id)).toBeNull()
      steps(w, 3)
    }
    expect(w.castle.level).toBe(7)
    expect(w.buildings.filter(b => b.type === 'portao').length).toBe(4)
    expect(w.popMax).toBeGreaterThan(pop)
    const p = w.nav.nearestFree(0, 90, 1)
    expect(w.nav.toCastle.dist[cellIndex(toCell(p.x), toCell(p.z))]).toBeLessThan(1e6)
  })
  it('impede fechar todas as saídas', () => {
    const w = makeWorld()
    rich(w)
    upgradeBuilding(w, w.castle.id)
    steps(w, 3)
    let blocked = false
    // o traçado da muralha muda com o nível do castelo: usa as aberturas do anel atual
    const r = ringBounds(w)
    const at = (c: number) => c * 2 - 149
    for (const [x, z, t] of [[0, at(r.z0), 0], [0, at(r.z1), 0], [at(r.x0), 0, 1], [at(r.x1), 0, 1]] as const) {
      for (let i = 0; i < 4; i++) {
        const o = -3 + i * 2
        const s = snap('muralha', 0, t ? x : x + o, t ? z + o : z)
        if (placeBuilding(w, 'muralha', s.cx, s.cz, 0) === 'Fecharia todas as saídas do castelo') blocked = true
      }
    }
    expect(blocked).toBe(true)
  })
  it('recruta respeitando limite e requisitos', () => {
    const w = makeWorld()
    rich(w)
    expect(recruit(w, 'espadachim')).toMatch(/Quartel/)
    while (!recruit(w, 'recruta')) { /* até lotar */ }
    expect(w.popUsed).toBeLessThanOrEqual(w.popMax)
    expect(recruit(w, 'recruta')).toMatch(/Limite/)
  })
})

describe('progressão', () => {
  it('sobe de nível, oferece 3 cartas distintas e aplica a escolha', () => {
    const w = makeWorld()
    gainXp(w, 60)
    expect(w.pendingLevels).toBeGreaterThan(0)
    openCards(w)
    expect(new Set(w.cardChoices!.map(c => c.id)).size).toBe(3)
    const c = w.cardChoices![0]!
    chooseCard(w, c.id)
    expect(w.cards[c.id]).toBe(1)
  })
  it('todas as cartas podem ser aplicadas e as combinações ativam', () => {
    const w = makeWorld({ cls: 'mago' })
    for (const u of UPGRADES) {
      w.pendingLevels = 1
      w.cardChoices = [UPGRADE_MAP[u.id]!]
      chooseCard(w, u.id)
    }
    expect(w.synergies.size).toBe(SYNERGIES.length)
    w.hero.setPos(0, 30)
    for (let i = 0; i < 6; i++) spawnFoe(w, 'orc', i - 3, 34)
    w.step()
    for (const e of w.enemies.filter(x => !x.camp)) heroHit(w, e, 5)
    w.input.autoAttack = true
    steps(w, 12)
    expect(w.stats.kills).toBeGreaterThan(3)
  })
  it('cartas respeitam classe e limite', () => {
    const w = makeWorld()
    for (let i = 0; i < 200; i++) for (const c of rollCards(w)) expect(!c.classes || c.classes.includes('guerreiro')).toBe(true)
  })
  it('equipamentos: equipar, comparar, aprimorar e vender', () => {
    const w = makeWorld()
    rich(w)
    const hp = w.hero.maxHp
    giveItem(w, makeItem(w.rng, 10, 'raro', 'peitoral'))
    expect(w.equipped.peitoral).toBeTruthy()
    expect(w.hero.maxHp).toBeGreaterThan(hp)
    const b = makeItem(w.rng, 20, 'lendario', 'peitoral')
    giveItem(w, b)
    expect(w.bag).toContain(b)
    expect(equipItem(w, b.uid)).toBe(true)
    expect(w.equipped.peitoral).toBe(b)
    expect(forgeItem(w, b.uid)).toMatch(/Ferreiro/)
    expect(sellItem(w, w.bag[0]!.uid)).toBe(true)
  })
})

describe('formações', () => {
  it.each(['linha', 'coluna', 'circulo', 'v', 'parede', 'livre'] as const)('%s posiciona todos sem sobrepor', (f) => {
    const units = Array.from({ length: 24 }, (_, i) => ({ front: i < 14, big: false }))
    const o = layout(f, units)
    expect(o.length).toBe(24)
    for (let i = 0; i < 24; i++) for (let j = 0; j < i; j++) expect(Math.hypot(o[i]!.x - o[j]!.x, o[i]!.z - o[j]!.z)).toBeGreaterThan(0.7)
  })
})

describe('salvamento', () => {
  it('retoma uma partida em andamento com o mesmo estado', () => {
    const w = makeWorld({ cls: 'paladino', seed: 9 })
    const bot = new Bot(w)
    while (w.time < 130 && !w.over) bot.step()
    const snap1 = JSON.parse(JSON.stringify(serialize(w)))
    expect(isSnapshot(snap1)).toBe(true)
    const r = deserialize(snap1)
    expect(r.wave.n).toBe(w.wave.n)
    expect(r.hero.level).toBe(w.hero.level)
    expect(r.hero.maxHp).toBe(w.hero.maxHp)
    expect(r.castle.hp).toBeCloseTo(w.castle.hp, 0)
    expect(r.soldiers.length).toBe(w.soldiers.filter(s => !s.summoned).length)
    expect(r.buildings.length).toBe(w.buildings.length)
    expect(remaining(r)).toBe(remaining(w))
    expect(r.res.gold).toBeCloseTo(w.res.gold)
    const b2 = new Bot(r)
    for (let i = 0; i < 900; i++) b2.step()
    expect(r.time).toBeGreaterThan(w.time)
  })
  it('rejeita dados inválidos', () => {
    expect(isSnapshot(null)).toBe(false)
    expect(isSnapshot({ v: 99 })).toBe(false)
  })
})

describe('waves em simulação acelerada', () => {
  it('limita inimigos ativos sem perder ninguém da fila', () => {
    const w = makeWorld({ maxActive: 25, seed: 3 })
    w.castle.maxHp = w.castle.hp = 1e9
    w.wave.plan.wave = 40
    startWave(w)
    w.wave.plan = { ...w.wave.plan, spawns: Array.from({ length: 90 }, () => ({ id: 'recruta_ini', boss: false, side: 0, delay: 0.05, elite: false })) }
    let peak = 0
    let spawned = 0
    const seen = new Set<number>()
    for (let i = 0; i < 30 * 60 && w.wave.phase === 'combate'; i++) {
      w.step()
      const list = w.enemies.filter(e => !e.camp)
      peak = Math.max(peak, list.length)
      for (const e of list) { if (!seen.has(e.id)) { seen.add(e.id); spawned++ } if (i % 20 === 0) { damage(w, e, 1e9, { type: 'fisico', pure: true }) } }
    }
    expect(peak).toBeLessThanOrEqual(25)
    expect(spawned).toBe(90)
    expect(w.wave.phase).toBe('prep')
  })
  it('percorre 120 waves completas com todos os chefes, sem travar nem gerar valores inválidos', () => {
    const w = makeWorld({ seed: 77, cls: 'arqueiro' })
    const bosses = new Set<string>()
    let guard = 0
    while (w.wave.n < 120 && guard++ < 200000) {
      // o castelo deste teste é de nível 1: um golpe de chefe da wave 110 o derrubaria
      w.castle.hp = w.castle.maxHp = 1e9
      if (w.wave.phase === 'prep') startWave(w)
      w.step()
      for (const e of w.events) if (e.t === 'boss') bosses.add(e.id)
      w.events.length = 0
      if (guard % 24 === 0) for (const e of w.enemies.slice()) if (!e.camp) damage(w, e, 1e12, { type: 'fisico', pure: true })
      w.cardChoices = null
      w.pendingLevels = 0
    }
    expect(w.wave.n).toBe(120)
    expect(bosses.size).toBe(9)
    expect(Number.isFinite(w.hero.x + w.hero.hp + w.res.gold)).toBe(true)
  })
})
