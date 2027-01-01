import { beforeAll, describe, expect, it } from 'vitest'
import * as S from '../../supabase/functions/eternal-bastion/score.ts'
import { HEROES } from '../../app/game/data/heroes'
import { MAPS } from '../../app/game/data/maps'
import { CHAPTERS, dailyOf, dayOf, DIFF_IDS, MODES, RULES_VERSION, rulesOf } from '../../app/game/data/modes'
import { packReport } from '../../app/game/systems/ReportSystem'
import { planNext } from '../../app/game/systems/ModeSystem'
import { Bot, makeWorld } from '../helpers/bot'
import { localCloud } from '../helpers/cloud'

type Cloud = Awaited<ReturnType<typeof localCloud>>
let c: Cloud
const tokens: Record<string, string> = {}
beforeAll(async () => {
  c = await localCloud()
  await Promise.all(['ana', 'beto', 'caio'].map(async (n, i) => { tokens[n] = (await c.call('criar', { apelido: n, senha: 'muralha-forte' }, `9.9.9.${i}`)).token }))
}, 30000)

const run = (o: Partial<S.Run> = {}): S.Run => ({ mode: 'sobrevivencia', diff: 'veterano', hero: 'guerreiro', map: 'esmeralda', seed: 77, chapter: 0, rules: 2, ...o })
const result = (wave: number, o: Partial<S.Result> = {}): S.Result => ({ wave, kills: wave * 9, bosses: Math.floor(wave / 5), secs: wave * 50, level: wave, won: false, log: Array.from({ length: wave - 1 }, (_, i) => [i + 1, (i + 1) * 50, (i + 1) * 9, 90, 0, 5, 1000 * (i + 1)]), ...o })
/** joga de verdade no servidor: pega o bilhete e recua o relógio dele */
async function play(who: string, r: S.Run, q: S.Result, ago = q.secs) {
  const t = await c.call('partida', { token: tokens[who], partida: r })
  expect(t.status).toBe(200)
  await c.pg.query(`update eternal_bastion.tickets set started_at = now() - make_interval(secs => $2) where id = $1`, [t.bilhete, ago])
  return { ...(await c.call('pontuar', { token: tokens[who], bilhete: t.bilhete, partida: r, resultado: q })), bilhete: t.bilhete }
}
const board = async (o: Record<string, unknown> = {}) => (await c.call('placar', { modo: 'sobrevivencia', dif: 'veterano', ...o })).linhas as { nick: string; wave: number; seed: number; hero: string }[]

describe('conferência do ranking', () => {
  it('as listas do servidor são as do jogo', () => {
    expect(S.DIFFS).toEqual(DIFF_IDS)
    expect(S.HEROES).toEqual(Object.keys(HEROES))
    expect(S.MAPS).toEqual(Object.keys(MAPS))
    expect(S.CHAPTER_WAVES).toEqual(CHAPTERS.map(q => q.waves))
    expect(Object.keys(S.RANKED).sort()).toEqual(Object.keys(MODES).filter(m => m !== 'sandbox').sort())
    for (const [id, k] of Object.entries(S.RANKED)) expect(MODES[id as keyof typeof MODES].rank, id).toBe(k)
    expect(S.BLITZ_SECS).toBe(rulesOf({ mode: 'blitz' }).winTime)
    expect(S.readRun(run({ rules: RULES_VERSION }))).not.toBeNull()
  })
  it('o desafio do dia do servidor é o do jogo', () => {
    for (let d = 20_500; d < 21_500; d++) { const g = dailyOf(d, Object.keys(MAPS)); expect(S.daily(d)).toEqual({ hero: g.cls, map: g.map, seed: g.seed }) }
    expect(S.dayOf(1.8e12)).toBe(dayOf(1.8e12))
  })
  it('o teto de abates fica acima da maior horda do jogo', () => {
    for (const mode of ['sobrevivencia', 'blitz'] as const) {
      let sum = 0
      const w = makeWorld({ mode, diff: 'inferno', seed: 1, map: 'abismo' })
      for (let n = 1; n <= 60; n++) { w.wave.n = n - 1; sum += planNext(w, n).total; expect(S.killCap(n), `${mode} ${n}`).toBeGreaterThan(sum * 1.6) }
    }
  }, 30000)
  it('partidas do jogador automático passam em todos os modos', () => {
    for (const mode of ['sobrevivencia', 'blitz', 'cacada', 'solo', 'comandante', 'campanha'] as const) {
      const w = new Bot(makeWorld({ mode, seed: 4, ...(mode === 'campanha' ? { chapter: 1 } : {}) })).run(4, 260)
      const q = S.readResult({ wave: w.wave.n, kills: w.stats.kills, bosses: w.stats.bosses, secs: Math.round(w.stats.time), level: w.hero.level, won: w.won, log: packReport(w.report).log })
      expect(q, mode).not.toBeNull()
      expect(S.doubt(run({ mode, chapter: mode === 'campanha' ? 1 : 0 }), q!, w.stats.time / 2), mode).toBe('')
    }
  }, 40000)
  it('recusa o impossível', () => {
    const q = result(12)
    expect(S.doubt(run(), q, q.secs / 3)).toBe('')
    expect(S.doubt(run(), q, 60)).toBe('tempo')
    expect(S.doubt(run(), { ...q, secs: 20 }, 999)).toBe('ritmo')
    expect(S.doubt(run(), { ...q, kills: 90_000 }, 999)).toBe('abates')
    expect(S.doubt(run(), { ...q, bosses: 40 }, 999)).toBe('chefes')
    expect(S.doubt(run(), { ...q, level: 400 }, 999)).toBe('nivel')
    expect(S.doubt(run(), { ...q, log: [] }, 999)).toBe('historico')
    expect(S.doubt(run(), { ...q, log: q.log.map((l, i) => (i === 5 ? [l[0]!, 1, ...l.slice(2)] : l)) }, 999)).toBe('historico')
    expect(S.doubt(run(), { ...q, won: true }, 999)).toBe('vitoria')
    expect(S.doubt(run({ mode: 'blitz' }), { ...q, won: true }, 999)).toBe('vitoria')
    for (const bad of [null, {}, { ...q, wave: 1.5 }, { ...q, wave: 99999 }, { ...q, log: 'x' }, { ...q, log: [[1]] }]) expect(S.readResult(bad)).toBeNull()
    for (const bad of [null, {}, run({ seed: -1 }), run({ mode: 'sandbox' as never }), run({ mode: 'toString' as never }), run({ hero: 'x' }), { ...run({ mode: 'campanha' }), chapter: 9 }]) expect(S.readRun(bad)).toBeNull()
  })
})

describe('ranking online no servidor local', () => {
  it('guarda o melhor de cada um, na ordem certa, e o bilhete vale uma vez', async () => {
    expect(await play('ana', run(), result(10))).toMatchObject({ status: 200, confirmado: true })
    expect((await play('ana', run({ seed: 5 }), result(6))).status).toBe(200)
    const b = await play('beto', run({ hero: 'arqueiro', map: 'gelida', seed: 9 }), result(14))
    expect((await board()).map(l => [l.nick, l.wave])).toEqual([['beto', 14], ['ana', 10]])
    // repetir o envio não duplica nem promove a confirmado
    expect(await c.call('pontuar', { token: tokens.beto, bilhete: b.bilhete, partida: run({ hero: 'arqueiro', map: 'gelida', seed: 9 }), resultado: result(14) })).toMatchObject({ status: 200, confirmado: false })
    expect((await c.pg.query('select * from eternal_bastion.scores')).rows).toHaveLength(3)
  })
  it('filtra por herói, mapa, semente e período', async () => {
    expect((await board({ heroi: 'arqueiro' })).map(l => l.nick)).toEqual(['beto'])
    expect((await board({ mapa: 'esmeralda' })).map(l => l.nick)).toEqual(['ana'])
    expect((await board({ semente: 5 })).map(l => [l.nick, l.wave])).toEqual([['ana', 6]])
    await c.pg.query(`update eternal_bastion.scores set at = now() - interval '9 days' where wave = 14`)
    expect((await board({ periodo: 'semana' })).map(l => l.nick)).toEqual(['ana'])
    expect((await board({ periodo: 'mes' })).map(l => l.nick)).toEqual(['beto', 'ana'])
  })
  it('sem bilhete fica na lista dos não confirmados', async () => {
    expect(await c.call('pontuar', { token: tokens.caio, partida: run({ seed: 3 }), resultado: result(30) })).toMatchObject({ status: 200, confirmado: false })
    expect((await board()).some(l => l.nick === 'caio')).toBe(false)
    expect((await board({ offline: true })).map(l => l.nick)).toEqual(['caio'])
  })
  it('recusa tempo impossível, partida trocada, bilhete alheio e desafio de outro dia', async () => {
    expect((await play('caio', run({ seed: 11 }), result(40), 60)).status).toBe(422)
    const t = await c.call('partida', { token: tokens.caio, partida: run({ seed: 12 }) })
    expect((await c.call('pontuar', { token: tokens.caio, bilhete: t.bilhete, partida: run({ seed: 12, diff: 'inferno' }), resultado: result(2) })).status).toBe(400)
    expect(await c.call('pontuar', { token: tokens.ana, bilhete: t.bilhete, partida: run({ seed: 12 }), resultado: result(2) })).toMatchObject({ confirmado: false })
    expect((await c.call('partida', { token: 'x', partida: run() })).status).toBe(401)
    const today = S.daily(S.dayOf(Date.now()))
    expect((await c.call('partida', { token: tokens.ana, partida: run({ mode: 'diario', ...today }) })).status).toBe(200)
    expect((await c.call('partida', { token: tokens.ana, partida: run({ mode: 'diario', ...S.daily(S.dayOf(Date.now()) - 5) }) })).status).toBe(400)
  })
  it('nos modos de vitória o mais rápido vem primeiro', async () => {
    const r = run({ mode: 'campanha', chapter: 1, seed: 1 })
    await play('ana', r, result(8, { won: true, secs: 700, bosses: 1 }))
    await play('beto', r, result(7, { won: true, secs: 500, bosses: 1 }))
    await play('caio', r, result(20, { secs: 1200 }))
    expect((await board({ modo: 'campanha', capitulo: 1 })).map(l => l.nick)).toEqual(['beto', 'ana', 'caio'])
  })
  it('limita partidas por hora, some do placar a pedido e não vaza nada além do apelido', async () => {
    let last = 200
    for (let i = 0; i < 45 && last === 200; i++) last = (await c.call('partida', { token: tokens.beto, partida: run({ seed: i }) })).status
    expect(last).toBe(429)
    expect(Object.keys((await board())[0]!).sort()).toEqual(['at', 'hero', 'kills', 'level', 'map', 'nick', 'secs', 'seed', 'wave', 'won'])
    expect((await c.call('sumir', { token: tokens.beto })).status).toBe(200)
    expect((await board()).some(l => l.nick === 'beto')).toBe(false)
    expect((await c.call('apagar', { token: tokens.ana, senha: 'muralha-forte' })).status).toBe(200)
    expect((await c.pg.query(`select count(*)::int as n from eternal_bastion.scores s left join eternal_bastion.players p on p.id = s.player_id where p.id is null`)).rows[0]).toEqual({ n: 0 })
  })
})
