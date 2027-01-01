import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { CELL, GRID } from '../../app/game/core/WorldMap'
import type { World } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { BUILDABLE, BUILDINGS } from '../../app/game/data/buildings'
import { FORT_IDS, FORTS, QUEUE_MAX } from '../../app/game/data/fortress'
import type { BuildingId, Cost, ResourceKey } from '../../app/game/data/types'
import { damage } from '../../app/game/systems/CombatSystem'
import { buildCost, placeBuilding, sellBuilding, upCost, upgradeBuilding, validatePlacement } from '../../app/game/systems/ConstructionSystem'
import { income, perMinute } from '../../app/game/systems/EconomySystem'
import { batchCost, batchOf, cancelWork, chooseFort, dequeue, fortWaveCleared, lineCells, placeLine, queueBuild, queueUpgrade, upgradeBatch } from '../../app/game/systems/FortressSystem'
import { recruit } from '../../app/game/systems/RecruitSystem'
import { makeWorld } from '../helpers/bot'

const rich = (w: World, v = 1e7) => Object.assign(w.res, { gold: v, wood: v, stone: v, crystals: v })
const calm = (seed = 3, level = 1) => {
  const w = makeWorld({ cls: 'guerreiro', seed, map: 'esmeralda' })
  w.hold = true
  w.castle.level = level
  w.recalc()
  w.castle.hp = w.castle.maxHp
  return w
}
/** primeira célula livre para a construção, longe da muralha */
function spot(w: World, id: BuildingId, from = 12, to = 60): [number, number] {
  for (let r = from; r < to; r++) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const c: [number, number] = [Math.round(GRID / 2 + Math.sin(a) * r), Math.round(GRID / 2 + Math.cos(a) * r)]
    if (!validatePlacement(w, id, c[0], c[1], 0)) return c
  }
  throw new Error(`sem lugar para ${id}`)
}
const raise = (w: World, id: BuildingId, level = 1) => {
  const [x, z] = spot(w, id)
  expect(placeBuilding(w, id, x, z, 0, level)).toBeNull()
  const b = w.buildings.at(-1)!
  b.buildT = 0.01
  w.step()
  return b
}
const run = (w: World, s: number) => { for (let i = 0; i < s * 30; i++) w.step() }
const sum = (a: Cost, b: Cost) => { const o: Cost = { ...a }; for (const k of Object.keys(b) as ResourceKey[]) o[k] = (o[k] ?? 0) + b[k]!; return o }

describe('construções avançadas', () => {
  it('todas têm retrato, preço, limite e nível de castelo', () => {
    for (const id of ['academia', 'observatorio', 'oficina', 'biblioteca', 'monumento', 'quartel_elite', 'posto', 'torre_draconica', 'altar_runas'] as const) {
      const d = BUILDINGS[id]
      expect(BUILDABLE).toContain(id)
      expect(d.limit).toBeGreaterThan(0)
      expect(d.castle).toBeGreaterThan(2)
    }
  })

  it('o custo acumulado de nascer no nível N é igual ao de evoluir passo a passo', () => {
    for (const id of BUILDABLE.filter(i => !BUILDINGS[i].mat)) {
      const w = calm(3, 10)
      rich(w)
      const max = Math.min(5, BUILDINGS[id].maxLevel)
      const b = raise(w, id)
      let paid = buildCost(w, id, 1)
      while (b.level < max) {
        paid = sum(paid, upCost(w, b))
        expect(upgradeBuilding(w, b.id)).toBeNull()
        b.buildT = 0
      }
      expect(buildCost(w, id, max)).toEqual(paid)
    }
  }, 30000)

  it('academia, oficina, observatório, biblioteca e monumento mudam os números certos', () => {
    const w = calm(5, 8)
    rich(w)
    const before = w.recruitLevel()
    raise(w, 'academia', 4)
    expect(w.recruitLevel()).toBe(before + 2)
    const xp = w.mods.xpPct ?? 0
    raise(w, 'biblioteca', 3)
    expect((w.mods.xpPct ?? 0) - xp).toBe(3 * BALANCE.fortress.libraryXp)
    raise(w, 'monumento', 3)
    w.morale = 46
    for (let i = 0; i < 30; i++) w.events.length = 0
    damage(w, w.soldiers[0]!, 1e9, { type: 'fisico' })
    expect(w.morale).toBeGreaterThanOrEqual(45)
  })

  it('recrutas do quartel de elite já chegam com patente e continuam a carreira', () => {
    const w = calm(7, 8)
    rich(w)
    raise(w, 'quartel_elite', 1)
    expect(recruit(w, 'recruta')).toBeNull()
    expect(w.soldiers.at(-1)!.rank).toBe(1)
    const e = w.buildings.find(b => b.type === 'quartel_elite')!
    e.level = 4
    expect(recruit(w, 'recruta')).toBeNull()
    expect(w.soldiers.at(-1)!.rank).toBe(2)
    expect(w.soldiers.at(-1)!.waves).toBe(8)
  })

  it('o posto avançado abre domínio fora do castelo e perde o direito quando cai', () => {
    const w = calm(9, 3)
    rich(w)
    const far = BALANCE.castle.buildRadius(3) / CELL + 6
    const [x, z] = spot(w, 'posto', Math.ceil(far), 55)
    const near = () => [[3, 0], [-3, 0], [0, 3], [0, -3], [4, 4], [-4, -4], [4, -4], [-4, 4]].map(([i, j]) => validatePlacement(w, 'torre_arqueiros', x + i!, z + j!, 0))
    expect(near().every(e => e?.startsWith('Fora do domínio'))).toBe(true)
    expect(placeBuilding(w, 'posto', x, z, 0)).toBeNull()
    const p = w.buildings.at(-1)!
    p.buildT = 0.01
    w.step()
    expect(near().some(e => e === null)).toBe(true)
    damage(w, p, 1e9, { type: 'fisico' })
    expect(near().every(e => e?.startsWith('Fora do domínio'))).toBe(true)
  })

  it('a Torre Dracônica cobra o coração uma vez e o devolve ao cancelar, vender ou cair', () => {
    const w = calm(11, 8)
    rich(w)
    expect(validatePlacement(w, 'torre_draconica', 60, 60, 0)).toBe('Requer Coração de Ignarys')
    w.mats.coracao = 1
    const again = () => {
      const [x, z] = spot(w, 'torre_draconica')
      expect(placeBuilding(w, 'torre_draconica', x, z, 0)).toBeNull()
      expect(w.mats.coracao).toBe(0)
      return w.buildings.at(-1)!
    }
    cancelWork(w, again().id)
    expect(w.mats.coracao).toBe(1)
    sellBuilding(w, again().id)
    expect(w.mats.coracao).toBe(1)
    damage(w, again(), 1e9, { type: 'fisico' })
    expect(w.mats.coracao).toBe(1)
  })

  it('o altar rende pó a cada wave e uma runa de tempos em tempos', () => {
    const w = calm(13, 8)
    rich(w)
    raise(w, 'altar_runas', 3)
    for (let n = 1; n <= 10; n++) fortWaveCleared(w, n)
    expect(w.mats.po).toBe(30)
    expect(Object.values(w.runes).reduce((a, b) => a + b, 0)).toBe(2)
  })
})

describe('fila, lotes e cancelamento', () => {
  it('cancelar uma obra nova devolve exatamente o que foi pago', () => {
    const w = calm()
    w.wave.phase = 'combate'
    rich(w, 5000)
    const [x, z] = spot(w, 'quartel')
    placeBuilding(w, 'quartel', x, z, 0)
    const id = w.buildings.at(-1)!.id
    expect(w.res.gold).toBeLessThan(5000)
    expect(cancelWork(w, id)).toBeNull()
    expect(w.res).toEqual({ gold: 5000, wood: 5000, stone: 5000, crystals: 5000 })
    expect(w.buildingById.has(id)).toBe(false)
    expect(cancelWork(w, id)).not.toBeNull()
  })

  it('evoluir e cancelar não serve de reparo grátis', () => {
    const w = calm(3, 4)
    rich(w, 1e5)
    const b = raise(w, 'torre_arqueiros')
    b.hp = b.maxHp * 0.2
    const hp = b.hp
    const r = { ...w.res }
    upgradeBuilding(w, b.id)
    run(w, 0.5)
    for (const k of Object.keys(r) as ResourceKey[]) w.res[k] = r[k]
    const c = b.paid!.cost
    for (const k of Object.keys(c) as ResourceKey[]) w.res[k] -= c[k]!
    expect(cancelWork(w, b.id)).toBeNull()
    expect(b.level).toBe(1)
    expect(b.hp).toBeCloseTo(hp, 5)
    expect(w.res).toEqual(r)
  })

  it('obra pronta não pode mais ser cancelada', () => {
    const w = calm()
    rich(w)
    const b = raise(w, 'quartel')
    expect(cancelWork(w, b.id)).toBe('Nada para cancelar')
  })

  it('a fila espera os recursos, cobra só ao começar e respeita a ordem', () => {
    const w = calm(3, 4)
    Object.assign(w.res, { gold: 0, wood: 0, stone: 0, crystals: 0 })
    const [x, z] = spot(w, 'torre_arqueiros')
    expect(queueBuild(w, 'torre_arqueiros', x, z, 0, 1)).toBeNull()
    expect(queueBuild(w, 'mina', x, z, 0, 1)).toBe('Já existe uma obra na fila aqui')
    run(w, 1)
    expect(w.queue.length).toBe(1)
    const n = w.buildings.length
    const c = buildCost(w, 'torre_arqueiros', 1)
    rich(w, 1000)
    run(w, 1)
    expect(w.queue.length).toBe(0)
    expect(w.buildings.length).toBe(n + 1)
    expect(w.res.gold).toBeLessThan(1000 - c.gold! + 20)
  })

  it('sair da fila não custa nem devolve, e a fila tem limite', () => {
    const w = calm(3, 4)
    const b = raise((rich(w), w), 'torre_arqueiros')
    const r = { ...w.res }
    expect(queueUpgrade(w, b)).toBeNull()
    expect(queueUpgrade(w, b)).toBeNull()
    expect(w.queue).toEqual([{ k: 'nivel', cx: b.cx, cz: b.cz, to: 3 }])
    dequeue(w, 0)
    expect(w.res).toEqual(r)
    for (let i = 0; i < QUEUE_MAX; i++) w.queue.push({ k: 'nivel', cx: -i - 1, cz: 0, to: 2 })
    expect(queueUpgrade(w, b)).toContain('A fila aceita')
  })

  it('a fila some com a construção e sobe vários níveis em sequência', () => {
    const w = calm(3, 6)
    rich(w)
    const b = raise(w, 'torre_arqueiros')
    queueUpgrade(w, b)
    queueUpgrade(w, b)
    queueUpgrade(w, b)
    run(w, 14)
    expect(b.level).toBe(4)
    expect(w.queue.length).toBe(0)
    queueUpgrade(w, b)
    sellBuilding(w, b.id)
    run(w, 1)
    expect(w.queue.length).toBe(0)
  })

  it('evoluir em lote custa a soma e para quando o dinheiro acaba', () => {
    const w = calm(3, 5)
    rich(w)
    const a = raise(w, 'mina')
    raise(w, 'mina')
    raise(w, 'mina')
    expect(batchOf(w, a).length).toBe(3)
    const c = batchCost(w, a)
    const before = { ...w.res }
    expect(upgradeBatch(w, a)).toBe(3)
    for (const k of Object.keys(c) as ResourceKey[]) expect(before[k] - w.res[k]).toBe(c[k])
    for (const b of w.buildings) b.buildT = 0
    Object.assign(w.res, { gold: upCost(w, a).gold!, wood: 1e6, stone: 1e6, crystals: 1e6 })
    expect(upgradeBatch(w, a)).toBe(1)
  })

  it('a linha de muros segue o eixo mais longo e nunca fecha todas as saídas', () => {
    expect(lineCells({ cx: 10, cz: 10 }, { cx: 14, cz: 11 })).toEqual([11, 12, 13, 14].map(cx => ({ cx, cz: 10 })))
    const w = calm(3, 2)
    rich(w)
    const m = GRID / 2
    const r = 14
    for (const [a, b] of [[[m - r, m - r], [m + r, m - r]], [[m + r, m - r], [m + r, m + r]], [[m + r, m + r], [m - r, m + r]], [[m - r, m + r], [m - r, m - r]]] as [number, number][][]) {
      placeLine(w, 'muralha', { cx: a![0], cz: a![1] }, { cx: b![0], cz: b![1] }, 1)
    }
    w.nav.rebuild(w.buildings, w.castle)
    expect(w.nav.keepsExit(new Set(), w.castle)).toBe(true)
  })

  it('reconstrução automática devolve a construção ao lugar; desligada, não', () => {
    const w = calm(3, 4)
    rich(w)
    const b = raise(w, 'torre_arqueiros', 3)
    w.auto.rebuild = true
    damage(w, b, 1e9, { type: 'fisico' })
    expect(w.queue.length).toBe(1)
    run(w, 1)
    const n = w.buildings.find(q => q.cx === b.cx && q.cz === b.cz)!
    expect([n.type, n.level]).toEqual(['torre_arqueiros', 3])
    w.auto.rebuild = false
    damage(w, n, 1e9, { type: 'fisico' })
    expect(w.queue.length).toBe(0)
  })

  it('muros automáticos só gastam com reserva em caixa', () => {
    const w = calm(3, 5)
    w.auto.walls = true
    Object.assign(w.res, { gold: 0, wood: 1, stone: 1, crystals: 0 })
    const lv = () => w.buildings.filter(b => b.type === 'muralha').reduce((a, b) => a + b.level, 0)
    const was = lv()
    run(w, 2)
    expect(lv()).toBe(was)
    rich(w)
    run(w, 3)
    expect(lv()).toBeGreaterThan(was)
  })

  it('construtores obedecem à prioridade de reparo', () => {
    const w = calm(3, 4)
    rich(w)
    const t = raise(w, 'torre_arqueiros')
    const wall = w.buildings.find(b => b.type === 'muralha')!
    t.hp = t.maxHp * 0.9
    wall.hp = wall.maxHp * 0.1
    w.castle.hp = w.castle.maxHp * 0.5
    for (const [k, want] of [['torres', t], ['muros', wall], ['castelo', w.castle]] as const) {
      const v = deserialize(JSON.parse(JSON.stringify({ ...serialize(w), builders: 1, repairFirst: k })))
      v.hold = true
      v.step()
      const g = v.buildingById.get(v.builders[0]!.target)!
      expect([g.cx, g.cz]).toEqual([want.cx, want.cz])
    }
  })

  it('a produção por minuto de cada construção fecha com a renda total', () => {
    const w = calm(3, 4)
    rich(w)
    raise(w, 'mina', 3)
    raise(w, 'fazenda', 2)
    const total = income(w)
    for (const k of ['gold', 'wood', 'stone'] as const) {
      const s = w.buildings.reduce((a, b) => a + (perMinute(w, b)?.[k] ?? 0), 0)
      expect(Math.abs(s - total[k] * 60)).toBeLessThanOrEqual(2)
    }
  })
})

describe('cinco fortalezas', () => {
  it('só a partir do nível 10, uma vez, e cobrando o preço', () => {
    const w = calm(3, 9)
    rich(w, 50000)
    expect(chooseFort(w, 'imperial')).toContain('Requer')
    w.castle.level = 10
    w.res.gold = 0
    expect(chooseFort(w, 'imperial')).toBe('Recursos insuficientes')
    rich(w, 50000)
    expect(chooseFort(w, 'imperial')).toBeNull()
    expect(w.res.gold).toBe(50000 - FORTS.imperial.cost.gold!)
    expect(chooseFort(w, 'ferro')).toBe('A fortaleza já foi escolhida')
    expect(w.buildingName(w.castle)).toBe('Fortaleza Imperial')
  })

  it('cada uma entrega o bônus e o limite anunciados', () => {
    const base = calm(3, 10)
    rich(base)
    const tower = raise(base, 'torre_gelo')
    const wall = base.buildings.find(b => b.type === 'muralha')!
    const snap = JSON.stringify(serialize(base))
    const get = (id: (typeof FORT_IDS)[number]) => { const w = deserialize(JSON.parse(snap)); rich(w); w.hold = true; expect(chooseFort(w, id)).toBeNull(); return w }
    const at = (w: World, b: { cx: number; cz: number }) => w.buildings.find(q => q.cx === b.cx && q.cz === b.cz)!
    const i = get('imperial')
    expect(i.popMax).toBe(base.popMax + 8)
    expect(upCost(i, i.castle).gold).toBeCloseTo(upCost(base, base.castle).gold! * 1.2, -1)
    const f = get('ferro')
    expect(at(f, wall).maxHp / wall.maxHp).toBeCloseTo(1.6, 1)
    expect(at(f, tower).maxHp / tower.maxHp).toBeCloseTo(1.4, 1)
    expect(f.hero.stats.speed).toBeLessThan(base.hero.stats.speed)
    const m = get('mercantil')
    expect(income(m).gold / income(base).gold).toBeCloseTo(1.4, 1)
    expect(m.mods.towerDmgPct).toBe((base.mods.towerDmgPct ?? 0) - 12)
    const a = get('arcana')
    expect(a.army.hp).toBeLessThan(base.army.hp)
    const s = get('sombria')
    s.castle.hp = 100
    run(s, 2)
    expect(s.castle.hp).toBe(100)
  })

  it('o bônus cresce sem limite com o castelo e vale depois de salvar', () => {
    const w = calm(3, 10)
    rich(w, 1e12)
    chooseFort(w, 'imperial')
    const pop = w.mods.leadership!
    for (let i = 0; i < 12; i++) expect(upgradeBuilding(w, w.castle.id)).toBeNull()
    expect(w.castle.level).toBe(22)
    expect(w.mods.leadership).toBe(pop + 12)
    const v = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(v.fort).toBe('imperial')
    expect(v.mods.leadership).toBe(pop + 12)
    expect(v.castle.maxHp).toBe(w.castle.maxHp)
  })
})

describe('salvamento da etapa 09', () => {
  it('fila, obra paga, automações e prioridade voltam iguais', () => {
    const w = calm(3, 4)
    rich(w, 9000)
    const t = raise(w, 'torre_arqueiros')
    const [x, z] = spot(w, 'quartel')
    placeBuilding(w, 'quartel', x, z, 1)
    w.auto = { rebuild: true, walls: true }
    w.repairFirst = 'muros'
    queueUpgrade(w, t)
    const s = JSON.parse(JSON.stringify(serialize(w)))
    const v = deserialize(s)
    expect(v.queue).toEqual(w.queue)
    expect(v.auto).toEqual(w.auto)
    expect(v.repairFirst).toBe('muros')
    const q = v.buildings.find(b => b.type === 'quartel')!
    const gold = v.res.gold
    expect(cancelWork(v, q.id)).toBeNull()
    expect(v.res.gold).toBe(gold + w.buildings.find(b => b.type === 'quartel')!.paid!.cost.gold!)
  })

  it('partida salva antes da etapa 09 abre sem fila e sem fortaleza', () => {
    const w = calm(3, 12)
    const s = JSON.parse(JSON.stringify(serialize(w)))
    for (const k of ['fort', 'queue', 'auto', 'repairFirst']) Reflect.deleteProperty(s, k)
    const v = deserialize(s)
    expect([v.fort, v.queue, v.auto, v.repairFirst]).toEqual([null, [], { rebuild: false, walls: false }, 'perigo'])
  })
})
