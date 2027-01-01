import { writeFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { Client } from '../../experimentos/coop/cliente'
import { pack, type Down, type Role, type Up } from '../../experimentos/coop/protocolo'
import { Room, RULES } from '../../experimentos/coop/sala'
import { deserialize } from '../../app/game/core/Serializer'
import { startWorldEvent } from '../../app/game/systems/WorldEventSystem'
import { Bot } from '../helpers/bot'

/** Rede em memória: entrega em ordem, com atraso em passos da simulação, e pode cair. */
function table(delay = 0, seed = 7) {
  let n = 0
  const room = new Room({ cls: 'guerreiro', map: 'esmeralda', seed, legacy: {} }, () => `ficha-${++n}`)
  const wire: { at: number; run: () => void }[] = []
  const bytes = { up: 0, down: 0 }
  const plug = (who: string) => {
    const link = { open: true, role: null as Role | null }
    const line = { link, c: null as unknown as Client }
    const out = (m: Down | ArrayBuffer, l = link) => { const k = m instanceof ArrayBuffer ? m : JSON.parse(JSON.stringify(m)); bytes.down += m instanceof ArrayBuffer ? m.byteLength : JSON.stringify(m).length; wire.push({ at: room.frame + delay, run: () => { if (l.open) line.c.receive(k) } }) }
    line.c = new Client((m: Up) => {
      bytes.up += JSON.stringify(m).length
      const l = line.link
      wire.push({ at: room.frame + delay, run: () => { if (!l.open) return; if (m.t === 'entrar') l.role = room.join(m, d => out(d, l)); else if (l.role) room.receive(l.role, m) } })
    })
    return Object.assign(line, {
      drop() { line.link.open = false; if (line.link.role) room.leave(line.link.role) },
      again() { line.link = { open: true, role: null }; line.c.enter(who) },
    })
  }
  const run = (steps: number, f?: (i: number) => void) => {
    for (let i = 0; i < steps; i++) {
      f?.(i)
      for (const q of wire.splice(0).filter(q => (q.at <= room.frame ? (q.run(), false) : true)).reverse()) wire.unshift(q)
      room.tick()
    }
    for (const q of wire.splice(0)) q.run()
  }
  return { room, plug, run, bytes }
}
const both = (delay = 0) => {
  const t = table(delay)
  const a = t.plug('Ana')
  const b = t.plug('Beto')
  a.c.enter('Ana', 'heroi')
  b.c.enter('Beto', 'comandante')
  t.run(delay * 2 + 4)
  return { ...t, a, b }
}
/** o que o cliente vê é o que o servidor tem, na precisão do fio */
const match = (room: Room, c: Client) => {
  const now = [room.w.hero, ...room.w.soldiers, ...room.w.enemies].filter(u => u.alive).map(u => pack({ id: u.id, x: u.x, z: u.z, yaw: u.rot, hp: u.hp, maxHp: u.maxHp }))
  expect([...c.units.values()].sort((x, y) => x.id - y.id)).toEqual(now.sort((x, y) => x.id - y.id))
}
const sync = (t: ReturnType<typeof both>) => { t.run(1); while (t.room.frame % RULES.frameEvery) t.run(1) }

describe('cooperativo (protótipo isolado)', () => {
  it('dois papéis, sala cheia e espera pelos dois', () => {
    const t = table()
    const a = t.plug('Ana')
    a.c.enter('Ana')
    t.run(60)
    expect(a.c.role).toBe('heroi')
    expect(t.room.w.time).toBe(0)
    const b = t.plug('Beto')
    b.c.enter('Beto', 'heroi')
    t.run(60)
    expect(b.c.role).toBe('comandante')
    expect(a.c.partner && b.c.partner).toBe(true)
    expect(t.room.w.time).toBeGreaterThan(1)
    const c = t.plug('Caio')
    c.c.enter('Caio')
    t.run(2)
    expect(c.c.denied).toMatch(/cheia/)
  })
  it('o servidor manda: cada papel só faz o que é seu e nada inválido passa', () => {
    const t = both()
    const w = t.room.w
    const gold = w.res.gold
    const n = w.buildings.length
    expect(t.room.receive('heroi', { t: 'obra', id: 'torre_arqueiros', cx: 75, cz: 75, giro: 0 })).toBe(false)
    expect(t.room.receive('comandante', { t: 'mover', n: 1, mx: 1, mz: 0, mira: null, ataque: false, auto: false, escudo: false })).toBe(false)
    expect(t.room.receive('comandante', { t: 'obra', id: 'torre_arqueiros', cx: w.castle.cx, cz: w.castle.cz, giro: 0 })).toBe(false)
    expect(t.room.receive('comandante', { t: 'obra', id: 'toString' as never, cx: 75, cz: 75, giro: 0 })).toBe(false)
    expect(t.room.receive('comandante', { t: 'recrutar', id: 'dragao' as never })).toBe(false)
    expect(t.room.receive('comandante', { t: 'ordem', ordem: 'constructor' as never })).toBe(false)
    for (const bad of [null, 7, {}, { t: 'x' }, { t: 'obra' }, { t: 'mover', n: 'a' }]) expect(t.room.receive('heroi', bad as never)).toBe(false)
    expect([w.res.gold, w.buildings.length]).toEqual([gold, n])
    // velocidade impossível é cortada no tamanho de um passo normal
    const x = w.hero.x
    t.a.c.move({ mx: 999, mz: 0 })
    t.run(30)
    expect(w.hero.x - x).toBeGreaterThan(2)
    expect(w.hero.x - x).toBeLessThan(w.hero.stats.speed * 1.1)
    // pedido velho não desfaz o novo
    expect(t.room.receive('heroi', { t: 'mover', n: 1, mx: -1, mz: 0, mira: null, ataque: false, auto: false, escudo: false })).toBe(false)
    // enxurrada é contida
    let ok = 0
    for (let i = 0; i < 500; i++) if (t.room.receive('heroi', { t: 'mover', n: 100 + i, mx: 0, mz: 0, mira: null, ataque: false, auto: false, escudo: false })) ok++
    expect(ok).toBeLessThanOrEqual(RULES.msgPerSec)
  })
  it('o comandante ergue uma torre e os dois a veem; as unidades batem com o servidor mesmo com atraso', () => {
    const t = both(4)
    const w = t.room.w
    const c = w.castle
    const n = w.buildings.length
    for (let d = 8; d < 20 && w.buildings.length === n; d++) { t.b.c['send']({ t: 'obra', id: 'torre_arqueiros', cx: c.cx + d, cz: c.cz - 3, giro: 0 }); t.run(10) }
    expect(w.buildings.length).toBe(n + 1)
    t.run(40)
    expect(t.a.c.works.size).toBe(w.buildings.length)
    expect(t.b.c.works.size).toBe(w.buildings.length)
    t.a.c.move({ auto: true })
    t.run(30 * 40)
    sync(t)
    match(t.room, t.a.c)
    match(t.room, t.b.c)
    const p = t.a.c.at(w.hero.id, 1)!
    expect(Math.hypot(p.x - w.hero.x, p.z - w.hero.z)).toBeLessThan(0.02)
  })
  it('quem cai volta pela ficha, no mesmo papel e com o estado inteiro', () => {
    const t = both(2)
    t.a.c.move({ auto: true })
    t.run(30 * 30)
    t.a.drop()
    t.run(4)
    expect(t.b.c.partner).toBe(false)
    const before = t.room.w.time
    t.run(30 * 10)
    // a partida seguiu, com o herói no automático
    expect(t.room.w.time - before).toBeGreaterThan(9)
    expect(t.room.w.input.autoAttack).toBe(true)
    t.a.again()
    t.run(10)
    expect(t.a.c.role).toBe('heroi')
    expect(t.b.c.partner).toBe(true)
    sync(t)
    match(t.room, t.a.c)
    // o retrato recebido abre como uma partida salva e aponta para as mesmas unidades
    const s = t.a.c.snapshot!
    const q = deserialize(s.tudo)
    expect(q.soldiers.length).toBe(s.ids[1].length)
    expect(q.enemies.length).toBe(s.ids[2].length)
    expect(q.wave.n).toBe(t.room.w.wave.n)
    // ficha inventada não toma o lugar de ninguém
    const x = t.plug('Intruso')
    x.c.token = 'ficha-99'
    x.c.enter('Intruso')
    t.run(6)
    expect(x.c.denied).toMatch(/ficha/)
  })
  it('sem ninguém, ou com um só por tempo demais, a partida espera', () => {
    const t = both()
    t.a.drop()
    t.run(Math.ceil(RULES.holdSecs * 30) + 5)
    const at = t.room.w.time
    t.run(60)
    expect(t.room.w.time).toBe(at)
    t.a.again()
    t.run(30)
    expect(t.room.w.time).toBeGreaterThan(at)
    t.a.drop()
    t.b.drop()
    const z = t.room.w.time
    t.run(60)
    expect(t.room.w.time).toBe(z)
  })
  it('decisões: acordo, desempate do comandante e prazo', () => {
    const t = both()
    const w = t.room.w
    w.eventT = 1e9
    w.res = { gold: 9000, wood: 9000, stone: 9000, crystals: 50 }
    const ask = () => { w.event = null; startWorldEvent(w, 'refugiados'); w.event!.t = 60; t.run(2); return t.a.c.vote! }
    let v = ask()
    expect(v.opcoes.length).toBeGreaterThan(1)
    expect(t.b.c.vote!.id).toBe(v.id)
    t.a.c.vota(v.opcoes[0]!.id)
    t.run(2)
    expect(t.b.c.vote!.votos.heroi).toBe(v.opcoes[0]!.id)
    expect(w.event!.ask).toBe(true)
    t.b.c.vota(v.opcoes[0]!.id)
    t.run(2)
    expect([t.a.c.decided.at(-1), t.b.c.decided.at(-1)]).toEqual(Array(2).fill({ t: 'decidido', id: v.id, opcao: v.opcoes[0]!.id, como: 'acordo' }))
    expect(w.event?.ask ?? false).toBe(false)
    v = ask()
    t.a.c.vota(v.opcoes[0]!.id)
    t.b.c.vota(v.opcoes.at(-1)!.id)
    t.run(RULES.voteSecs * 30 + 5)
    expect(t.a.c.decided.at(-1)).toMatchObject({ opcao: v.opcoes.at(-1)!.id, como: 'desempate' })
    v = ask()
    t.run(RULES.voteSecs * 30 + 5)
    expect(t.a.c.decided.at(-1)).toMatchObject({ id: v.id, como: 'prazo' })
  })
  it('chamar a wave antes da hora exige os dois', () => {
    const t = both()
    t.room.w.wave.timer = 99
    t.b.c['send']({ t: 'propor', voto: 'chamar' })
    t.run(2)
    expect(t.room.w.wave.phase).toBe('prep')
    t.a.c.vota('sim')
    t.run(2)
    expect(t.room.w.wave.phase).toBe('combate')
  })
  it('mede rede e processador numa partida cheia', () => {
    const t = both(2)
    const w = t.room.w
    w.res = { gold: 5e5, wood: 5e5, stone: 5e5, crystals: 500 }
    const bot = new Bot(w, false)
    const rows: string[] = []
    for (const wave of [3, 20, 60]) {
      w.wave.n = wave - 1
      w.wave.phase = 'prep'
      w.wave.timer = 0.1
      for (let i = 0; i < 20; i++) bot.manage()
      w.hero.level = wave
      w.recalc()
      const d0 = t.bytes.down; const u0 = t.bytes.up; const t0 = performance.now(); let peak = 0
      const S = 20
      t.run(S * 30, (i) => { w.hero.hp = w.hero.maxHp; w.castle.hp = w.castle.maxHp; if (i % 3 === 0) t.a.c.move({ mx: Math.sin(i / 20), mz: Math.cos(i / 20), auto: true }); peak = Math.max(peak, t.a.c.units.size) })
      const ms = (performance.now() - t0) / (S * 30)
      const down = (t.bytes.down - d0) / S / 2 / 1024
      rows.push(`wave ${wave}: ${peak} unidades, ${down.toFixed(1)} KB/s por jogador recebendo, ${((t.bytes.up - u0) / S / 1024).toFixed(1)} KB/s do herói enviando, ${ms.toFixed(2)} ms por passo no servidor`)
      expect(down).toBeLessThan(40)
      expect(ms).toBeLessThan(33)
    }
    const all = JSON.stringify(t.a.c.snapshot).length
    rows.push(`retrato de entrada: ${(all / 1024).toFixed(1)} KB`)
    if (process.env.COOP_MEDIDAS) writeFileSync(process.env.COOP_MEDIDAS, rows.join('\n'))
  })
})
