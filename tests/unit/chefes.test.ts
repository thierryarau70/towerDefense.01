import { describe, expect, it } from 'vitest'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import type { World } from '../../app/game/core/World'
import { BALANCE } from '../../app/game/data/balance'
import { BOSSES } from '../../app/game/data/enemies'
import type { BossId } from '../../app/game/data/types'
import { endure, makeBoss } from '../../app/game/entities/Boss'
import type { Unit } from '../../app/game/entities/Unit'
import { insideTelegraph, phaseAt } from '../../app/game/systems/BossSystem'
import { control, damage, kill } from '../../app/game/systems/CombatSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'
import { before, fight } from '../helpers/chefe'

const DT = 1 / 30
/** Campo aberto com herói e chefe, sem tropas, torres nem outros inimigos. */
function arena(id: BossId = 'mordrak', dist = 4, opts: Parameters<typeof makeWorld>[0] = {}) {
  const w = makeWorld(opts)
  w.soldiers.length = 0
  w.enemies.length = 0
  w.eventT = 1e9
  w.wave.timer = 1e9
  const h = w.hero
  h.setPos(0, 45)
  h.maxHp = h.hp = 1e6
  const b = spawnFoe(w, id, 0, 45 + dist, true)
  b.spawnAnim = 0
  w.events.length = 0
  return { w, h, b, s: b.boss! }
}
const step = (w: World, n = 1) => { for (let i = 0; i < n; i++) w.step() }
const until = (w: World, ok: () => boolean, max = 900) => { for (let i = 0; i < max && !ok(); i++) w.step(); expect(ok()).toBe(true) }
/** obriga o próximo golpe a ser o do índice `i` */
const only = (b: Unit, i: number) => { b.boss!.cds = b.boss!.cds.map((_, k) => k === i ? 0 : 1e6); b.boss!.gap = 0 }

describe('golpes com aviso', () => {
  it('o aviso não fere; ficar na área fere; sair antes evita', () => {
    for (const stay of [true, false]) {
      const { w, h, b, s } = arena('mordrak', 9)
      only(b, 1)
      until(w, () => s.mode === 'preparo')
      const hp = h.hp
      until(w, () => s.cast!.locked)
      expect(h.hp).toBe(hp)
      const t = w.telegraphs[0]!
      expect(insideTelegraph(t, h.x, h.z, 0)).toBe(true)
      if (!stay) h.setPos(h.x + t.r + 4, h.z)
      let hurt = 0
      w.probe = (a, v) => { if (a === h) hurt += v }
      until(w, () => s.mode === 'recuperacao')
      step(w, 2)
      expect(hurt > 0).toBe(stay)
    }
  })
  it('a mira acompanha o alvo e depois de travada não se move', () => {
    const { w, h, b, s } = arena('mordrak', 12)
    only(b, 1)
    until(w, () => s.mode === 'preparo')
    const t = w.telegraphs[0]!
    const x0 = t.x
    h.setPos(h.x + 3, h.z)
    step(w, 8)
    expect(t.x).toBeGreaterThan(x0 + 0.5)
    until(w, () => s.cast!.locked)
    const at = [t.x, t.z]
    h.setPos(h.x + 6, h.z)
    step(w, 5)
    expect([t.x, t.z]).toEqual(at)
  })
  it('dá tempo de sair andando depois que a mira trava', () => {
    const speed = makeWorld().hero.stats.speed
    for (const d of Object.values(BOSSES)) for (const a of d.abilities) {
      if (!a.radius) continue
      // sem trava a área já nasce fixa: o aviso inteiro serve para fugir
      const time = a.lock ?? a.windup
      const way = a.kind === 'linha' || a.kind === 'investida' ? a.radius : a.kind === 'aneis' ? a.radius * 0.19 : a.kind === 'chuva' ? a.radius : a.radius / 2
      expect(time * speed * 2.2, `${d.name}: ${a.name}`).toBeGreaterThan(way)
    }
  })
  it('depois do golpe fica exposto e parado, e não repete o mesmo golpe sem recarga', () => {
    const { w, b, s } = arena('mordrak', 9)
    only(b, 1)
    until(w, () => !!s.cast?.locked)
    w.hero.setPos(8, 45)
    until(w, () => s.mode === 'recuperacao')
    const at = [b.x, b.z]
    const need = Math.floor(BOSSES.mordrak.abilities[1]!.recover! / DT) - 2
    step(w, need)
    expect(s.mode).toBe('recuperacao')
    expect(Math.hypot(b.x - at[0]!, b.z - at[1]!)).toBeLessThan(0.5)
    expect(s.cds[1]).toBeGreaterThan(5)
    until(w, () => s.mode === 'livre')
    step(w, 60)
    expect(s.cast).toBeNull()
  })
  it('exposto recebe mais dano do que com a guarda alta', () => {
    const { w, b, s } = arena()
    const hit = () => { const hp = b.hp; damage(w, b, 100, { type: 'arcano', pure: true }); return hp - b.hp }
    const guard = hit()
    s.mode = 'recuperacao'
    s.t = s.total = 2
    expect(hit() / guard).toBeCloseTo(BALANCE.boss.exposed / BALANCE.boss.guard, 1)
  })
  it('a morte apaga os avisos e nenhum golpe sai depois', () => {
    const { w, h, b, s } = arena('mordrak', 9)
    only(b, 1)
    until(w, () => !!s.cast?.locked)
    let hurt = 0
    w.probe = (a, v) => { if (a === h) hurt += v }
    kill(w, b, { type: 'fisico' })
    expect(b.alive).toBe(false)
    step(w)
    expect(w.telegraphs).toHaveLength(0)
    step(w, 90)
    expect(hurt).toBe(0)
  })
})

describe('fôlego do chefe', () => {
  const arena = (n = 50) => { const w = makeWorld({ mode: 'solo' }); w.wave.n = n; w.fury.n = BALANCE.fury.max; const b = makeBoss('mordrak', n, 1); b.armor = 0; w.enemies.push(b); return { w, b } }
  const hit = (w: World, b: Unit, v: number) => damage(w, b, v, { type: 'fisico', pure: true, hero: true })
  it('nenhum golpe derruba um chefe inteiro nem pula uma fase', () => {
    const { w, b } = arena()
    for (let i = 0; i < 5; i++) { b.boss!.heat = 0; hit(w, b, b.maxHp * 1000) }
    expect(b.alive).toBe(true)
    expect(b.hp / b.maxHp).toBeCloseTo(0.7, 3)
    expect(phaseAt(b.boss!.def, b.hp / b.maxHp)).toBe(2)
  })
  it('dano comum entra inteiro; o excesso rende menos, mas mais dano ainda é melhor', () => {
    const lost = (k: number, parts = 1) => { const { b } = arena(); b.boss!.phase = 3; let v = 0; for (let i = 0; i < parts; i++) v += endure(b, b.maxHp * k / parts); return v / b.maxHp }
    expect(lost(0.1)).toBeCloseTo(0.1, 6)
    expect(lost(1)).toBeLessThan(0.25)
    expect(lost(2)).toBeGreaterThan(lost(1))
    // dividir o dano em muitos golpes não muda a conta
    expect(lost(1, 200)).toBeCloseTo(lost(1), 6)
  })
  it('enfurecido fere quem tem muita armadura; sem fúria, a armadura vale toda', () => {
    const bite = (fury: number) => { const { w, b } = arena(); w.fury.n = fury; const h = w.hero; h.armor = 5000; h.maxHp = h.hp = 1e5; damage(w, h, b.dmg, { type: 'fisico', from: b }); return 1 - h.hp / h.maxHp }
    expect(bite(0)).toBeLessThan(0.01)
    expect(bite(BALANCE.fury.max)).toBeGreaterThan(BALANCE.boss.bite * 0.6)
    expect(bite(BALANCE.fury.max)).toBeLessThan(BALANCE.boss.bite * 1.5)
  })
})

describe('fases e postura', () => {
  it('cruzar dois limites num golpe só muda de fase uma vez', () => {
    const { w, b, s } = arena()
    b.hp = b.maxHp * 0.2
    const seen: number[] = []
    for (let i = 0; i < 200; i++) { w.step(); for (const e of w.events) if (e.t === 'phase') seen.push(e.phase); w.events.length = 0 }
    expect(seen).toEqual([3])
    expect(s.phase).toBe(3)
  })
  it('a fase cancela o golpe em preparo e abre com o golpe próprio dela', () => {
    const { w, b, s } = arena('mordrak', 9)
    only(b, 1)
    until(w, () => s.mode === 'preparo')
    b.hp = b.maxHp * 0.6
    step(w)
    expect(s.mode).toBe('transicao')
    expect(w.telegraphs).toHaveLength(0)
    until(w, () => s.mode === 'preparo')
    expect(s.cast!.i).toBe(BOSSES.mordrak.phases![0]!.opens)
  })
  it('curar não devolve a fase', () => {
    const { w, b, s } = arena()
    b.hp = b.maxHp * 0.6
    step(w, 2)
    b.hp = b.maxHp
    step(w, 120)
    expect(s.phase).toBe(2)
    expect(phaseAt(s.def, 1)).toBe(1)
  })
  it('quebrar a postura derruba o chefe e interrompe o golpe; depois a postura volta maior', () => {
    const { w, b, s } = arena('mordrak', 9)
    only(b, 1)
    until(w, () => s.mode === 'preparo')
    const max = s.poiseMax
    s.poise = 1
    damage(w, b, 30, { type: 'arcano', pure: true, hero: true })
    step(w)
    expect(s.mode).toBe('quebrado')
    expect(w.telegraphs).toHaveLength(0)
    until(w, () => s.mode !== 'quebrado')
    expect(s.poiseMax).toBeGreaterThan(max)
    expect(s.poise).toBeCloseTo(s.poiseMax, 0)
  })
  it('atordoar chefes vale menos a cada repetição e volta ao normal depois', () => {
    const { b } = arena()
    const times = [0, 1, 2, 3].map(() => { b.stunT = 0; control(b, 'stunT', 2); return b.stunT })
    const B = BALANCE.boss
    expect(times).toEqual([1, 0.6, 0.3, 0.3].map(k => 2 * B.control * k))
  })
})

describe('mecânicas próprias', () => {
  const idx = (id: BossId, kind: string) => BOSSES[id].abilities.findIndex(a => a.kind === kind)
  const shot = (w: World, b: Unit, x: number, z: number) => { const hp = b.hp; damage(w, b, 100, { type: 'arcano', pure: true, ox: x, oz: z }); return hp - b.hp }
  it('Darius: a guarda erguida segura a frente e deixa as costas abertas', () => {
    const { w, b, s } = arena('darius', 4)
    only(b, idx('darius', 'guarda'))
    until(w, () => s.mode === 'livre' && s.wardT > 0)
    const fx = Math.sin(b.rot), fz = Math.cos(b.rot)
    const front = shot(w, b, b.x + fx * 4, b.z + fz * 4)
    const back = shot(w, b, b.x - fx * 4, b.z - fz * 4)
    expect(front / back).toBeCloseTo(BALANCE.boss.ward.front, 2)
  })
  it('Ossário e Valthor: quebrar a postura interrompe a cura', () => {
    for (const id of ['ossario', 'valthor'] as const) for (const stop of [true, false]) {
      const { w, b, s } = arena(id, 6)
      s.phase = phaseAt(s.def, 0.4)
      b.hp = b.maxHp * 0.4
      only(b, idx(id, 'cura'))
      until(w, () => s.mode === 'preparo')
      const hp = b.hp
      // canalizando, a postura cede com um terço do dano normal
      if (stop) damage(w, b, s.poiseMax / BALANCE.boss.poiseWeak / BALANCE.boss.guard * 1.05, { type: 'arcano', pure: true, hero: true })
      until(w, () => s.mode !== 'preparo')
      expect(s.mode).toBe(stop ? 'quebrado' : 'recuperacao')
      expect(b.hp > hp).toBe(!stop)
    }
  })
  it('Ignarys: pousa depois do mergulho, cai com a postura quebrada e volta a voar', () => {
    const { w, b, s } = arena('ignarys', 8)
    expect(b.flying).toBe(true)
    only(b, idx('ignarys', 'pouso'))
    until(w, () => s.mode === 'recuperacao')
    step(w)
    expect(b.flying).toBe(false)
    const n = deserialize(JSON.parse(JSON.stringify(serialize(w))))
    expect(n.enemies.find(e => e.boss)!.flying).toBe(false)
    until(w, () => s.mode === 'livre')
    step(w)
    expect(b.flying).toBe(true)
    s.poise = s.calm = 0
    step(w, 2)
    expect([s.mode, b.flying]).toEqual(['quebrado', false])
  })
  it('Ignarys: asas e cauda quebram, tiram golpes, ficam no salvamento e não voltam', () => {
    const { w, b, s } = arena('ignarys', 8)
    const P = s.def.parts!
    expect(s.parts).toEqual({ asas: Math.round(b.maxHp * P.asas!.hp), cauda: Math.round(b.maxHp * P.cauda!.hp) })
    const at = (rel: number, v: number) => damage(w, b, v / BALANCE.boss.guard, { type: 'fisico', pure: true, hero: true, ox: b.x + Math.sin(b.rot + rel) * 4, oz: b.z + Math.cos(b.rot + rel) * 4 })
    // no ar, até o golpe de frente pega nas asas
    const wing = s.parts.asas!
    at(0, 20)
    expect(s.parts.asas).toBeCloseTo(wing - 20, 0)
    // tropas pesam menos
    damage(w, b, 50 / BALANCE.boss.guard, { type: 'fisico', pure: true, ox: b.x, oz: b.z + 3 })
    expect(s.parts.asas).toBeGreaterThan(wing - 20 - 50 * 0.45)
    s.poise = s.poiseMax = 1e9
    s.parts.asas = 5
    at(0, 20)
    step(w, 2)
    expect([s.parts.asas, s.mode, b.flying]).toEqual([0, 'quebrado', false])
    until(w, () => s.mode === 'livre')
    step(w, 30)
    expect(b.flying).toBe(false)
    // no chão: frente não conta, costas pegam na cauda
    const tail = s.parts.cauda!
    at(0.2, 20)
    expect(s.parts.cauda).toBe(tail)
    s.parts.cauda = 5
    at(Math.PI, 20)
    expect(s.parts.cauda).toBe(0)
    const n = deserialize(JSON.parse(JSON.stringify(serialize(w)))).enemies.find(e => e.boss)!
    expect(n.boss!.parts).toEqual({ asas: 0, cauda: 0 })
    step(w, 2)
    // sem asas e sem cauda sobram só os golpes que não dependem delas
    const used = new Set<string>()
    s.phase = 3
    for (let i = 0; i < 30 * 60 && b.alive; i++) { b.hp = b.maxHp * 0.3; w.hero.hp = w.hero.maxHp; step(w); if (s.cast) used.add(s.def.abilities[s.cast.i]!.name) }
    expect(used.size).toBeGreaterThan(1)
    for (const a of s.def.abilities) if (a.part) expect(used.has(a.name), a.name).toBe(false)
  })
  it('partida salva antes das partes do corpo abre com todas inteiras', () => {
    const { w, s } = arena('ignarys', 8)
    const save = JSON.parse(JSON.stringify(serialize(w)))
    for (const e of save.enemies) if (e.bs) delete e.bs.pt
    expect(deserialize(save).enemies.find(e => e.boss)!.boss!.parts).toEqual(s.parts)
  })
  it('Valthor: as ilusões têm o rosto dele, caem com um golpe e sobrevivem ao salvamento', () => {
    const { w, b } = arena('valthor', 9)
    b.boss!.phase = 2
    b.hp = b.maxHp * 0.6
    only(b, BOSSES.valthor.abilities.findIndex(a => a.mirror))
    until(w, () => w.enemies.some(e => e.look === 'valthor'))
    const e = w.enemies.find(x => x.look === 'valthor')!
    const q = deserialize(JSON.parse(JSON.stringify(serialize(w)))).enemies.find(x => x.look === 'valthor')!
    expect([q.scale, q.maxHp]).toEqual([b.scale, 1])
    damage(w, e, 5, { type: 'fisico' })
    expect(e.alive).toBe(false)
  })
  it('Brakk: o chicote apressa a horda por perto', () => {
    const { w, b } = arena('brakk', 5)
    const foe = spawnFoe(w, 'orc', b.x + 6, b.z)
    only(b, idx('brakk', 'comando'))
    until(w, () => foe.hasteT > 0, 120)
  })
  it('todo chefe tem mecânicas bastantes para o tamanho dele', () => {
    for (const d of Object.values(BOSSES)) {
      const hits = d.abilities.filter(a => a.dmg > 0).length
      expect(hits, d.name).toBeGreaterThanOrEqual(d.tier === 'mini' ? 1 : 3)
      for (const p of d.phases ?? []) expect(d.abilities[p.opens!], `${d.name}: ${p.name}`).toBeTruthy()
      expect(d.enter > 0 && d.enter < 1).toBe(true)
    }
  })
})

describe('salvar no meio da luta', () => {
  const reload = (w: World) => deserialize(JSON.parse(JSON.stringify(serialize(w))))
  it('no preparo: mantém golpe, mira, tempo restante e recargas', () => {
    const { w, b, s } = arena('mordrak', 9)
    only(b, 1)
    until(w, () => !!s.cast?.locked)
    step(w, 3)
    const n = reload(w)
    const q = n.enemies.find(e => e.boss)!.boss!
    expect(q.mode).toBe('preparo')
    expect(q.t).toBeCloseTo(s.t, 5)
    expect(q.cast).toEqual(s.cast)
    expect(q.cds[1]).toBeCloseTo(s.cds[1]!, 1)
    expect(n.telegraphs).toHaveLength(1)
    expect(n.telegraphs[0]!.t).toBeCloseTo(w.telegraphs[0]!.t, 5)
    expect(n.telegraphs[0]!.owner).toBe(n.enemies.find(e => e.boss))
    until(n, () => q.mode === 'recuperacao', 60)
  })
  it('na corrida: continua de onde estava e não atinge ninguém duas vezes', () => {
    const { w, h, b, s } = arena('mordrak', 9)
    b.hp = b.maxHp * 0.6
    until(w, () => !!s.dash && s.dash.hit.has(h.id))
    const n = reload(w)
    const q = n.enemies.find(e => e.boss)!.boss!
    expect(q.dash!.t).toBeCloseTo(s.dash!.t, 5)
    expect(q.dash!.hit.has(n.hero.id)).toBe(true)
  })
  it('com a postura quebrada: não repete a fase nem levanta antes da hora', () => {
    const { w, b, s } = arena()
    b.hp = b.maxHp * 0.6
    until(w, () => s.phase === 2 && s.mode !== 'transicao')
    s.poise = 0
    step(w, 20)
    expect(s.mode).toBe('quebrado')
    const n = reload(w)
    const q = n.enemies.find(e => e.boss)!.boss!
    expect([q.mode, q.phase]).toEqual(['quebrado', 2])
    expect(q.t).toBeCloseTo(s.t, 5)
    n.events.length = 0
    step(n, 10)
    expect(n.events.some(e => e.t === 'phase')).toBe(false)
  })
  it('partida salva antes da 2.0 abre com a fase tirada da vida', () => {
    const { w, b } = arena()
    b.hp = b.maxHp * 0.5
    const old = JSON.parse(JSON.stringify(serialize(w)))
    delete old.tele
    for (const e of old.enemies) delete e.bs
    const n = deserialize(old)
    const q = n.enemies.find(e => e.boss)!.boss!
    expect([q.phase, q.mode]).toEqual([2, 'livre'])
    step(n, 120)
    expect(n.enemies.some(e => e.boss && Number.isFinite(e.x + e.hp))).toBe(true)
  })
})

describe('todos os chefes', () => {
  for (const id of Object.keys(BOSSES) as BossId[]) it(`${BOSSES[id].name} usa cada golpe da ficha sem travar`, () => {
    const { w, h, b, s } = arena(id, 8)
    const used = new Set<number>()
    b.maxHp = b.hp = 1e9
    for (let f = 1; f <= 1 + s.def.phases!.length; f++) {
      if (f > 1) b.hp = b.maxHp * (f === 2 ? 0.5 : 0.2)
      for (let i = 0; i < 30 * 60; i++) {
        h.hp = h.maxHp
        w.castle.hp = w.castle.maxHp
        // o herói circula a distâncias variadas para abrir todos os alcances
        if (i % 90 === 0) h.setPos(b.x * 0.999 + Math.sin(i) * (4 + (i / 90) % 3 * 5), b.z + Math.cos(i) * (4 + (i / 90) % 3 * 5))
        // de vez em quando fica nas costas, para a rabada
        if (i % 450 > 400 && s.def.abilities.some(a => a.back)) h.setPos(b.x - Math.sin(b.rot) * 4, b.z - Math.cos(b.rot) * 4)
        w.enemies = w.enemies.filter(e => e === b)
        w.step()
        w.events.length = 0
        if (s.cast) used.add(s.cast.i)
        expect(Number.isFinite(b.x + b.z + s.t)).toBe(true)
      }
      expect(s.phase).toBe(f)
    }
    expect([...used].sort((a, c) => a - c)).toEqual(s.def.abilities.map((_, i) => i))
  })
})

describe('Mordrak na wave 10', () => {
  it('a mesma partida e a mesma semente dão a mesma luta', () => {
    expect(fight(before(10, 'mago', 3), 'ativo', 3)).toEqual(fight(before(10, 'mago', 3), 'ativo', 3))
  })
  it('a luta tem três fases e dura o bastante para ser lida; quem desvia sofre menos', () => {
    const sum = { passivo: 0, ativo: 0 }
    for (const how of ['passivo', 'ativo'] as const) for (const seed of [1, 2, 3]) {
      const r = fight(before(10, 'paladino', seed), how, seed)
      expect(r.morreu, `${how} ${seed}`).toBe(true)
      expect(r.fases).toBe(3)
      expect(r.luta).toBeGreaterThan(12)
      sum[how] += r.danoHeroiEspecial
    }
    expect(sum.ativo).toBeLessThan(sum.passivo * 0.5)
  })
})
