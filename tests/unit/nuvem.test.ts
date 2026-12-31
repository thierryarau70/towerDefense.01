import { beforeAll, describe, expect, it } from 'vitest'
import { localCloud } from '../helpers/cloud'

const save = (points: number) => JSON.stringify({ account: { points }, run: null })
let c: Awaited<ReturnType<typeof localCloud>>
beforeAll(async () => { c = await localCloud() }, 30000)

describe('contas e progresso na nuvem', () => {
  it('cria, entra, envia, baixa e detecta conflito entre aparelhos', async () => {
    const a = await c.call('criar', { apelido: 'Árvore_1', senha: 'muralha-forte' })
    expect(a).toMatchObject({ status: 200, apelido: 'Árvore_1', rev: 0, data: null })
    expect(a.token).toMatch(/^[0-9a-f]{64}$/)
    expect(a.codigo).toMatch(/^(\w{5}-){3}\w{5}$/)
    expect((await c.call('criar', { apelido: 'ÁRVORE_1', senha: 'outra-senha' })).status).toBe(409)
    expect(await c.call('enviar', { token: a.token, rev: 0, data: save(1) })).toMatchObject({ status: 200, rev: 1 })
    expect(await c.call('enviar', { token: a.token, rev: 1, data: save(2) })).toMatchObject({ status: 200, rev: 2 })
    const b = await c.call('entrar', { apelido: 'árvore_1', senha: 'muralha-forte' })
    expect(b).toMatchObject({ status: 200, rev: 2, data: save(2) })
    expect(await c.call('baixar', { token: b.token, rev: 2 })).toMatchObject({ igual: true })
    expect(await c.call('enviar', { token: b.token, rev: 2, data: save(3) })).toMatchObject({ rev: 3 })
    expect(await c.call('enviar', { token: a.token, rev: 2, data: save(9) })).toMatchObject({ status: 409, rev: 3, data: save(3) })
    expect(await c.call('enviar', { token: a.token, rev: 0, data: save(9) })).toMatchObject({ status: 409, rev: 3 })
    expect((await c.call('sair', { token: b.token })).status).toBe(200)
    expect((await c.call('baixar', { token: b.token })).status).toBe(401)
    expect((await c.call('baixar', { token: a.token })).status).toBe(200)
  })
  it('recupera com o código, troca a senha e derruba as sessões antigas', async () => {
    const a = await c.call('criar', { apelido: 'esquecido', senha: 'senha-antiga' })
    await c.call('enviar', { token: a.token, rev: 0, data: save(7) })
    expect((await c.call('recuperar', { apelido: 'esquecido', codigo: 'AAAAA-AAAAA-AAAAA-AAAAA', senha: 'senha-nova-1' })).status).toBe(401)
    const r = await c.call('recuperar', { apelido: 'Esquecido', codigo: a.codigo.toLowerCase().replaceAll('-', ' '), senha: 'senha-nova-1' })
    expect(r).toMatchObject({ status: 200, rev: 1, data: save(7) })
    expect((await c.call('baixar', { token: a.token })).status).toBe(401)
    expect((await c.call('entrar', { apelido: 'esquecido', senha: 'senha-antiga' })).status).toBe(401)
    expect((await c.call('entrar', { apelido: 'esquecido', senha: 'senha-nova-1' })).status).toBe(200)
    expect((await c.call('recuperar', { apelido: 'esquecido', codigo: a.codigo, senha: 'senha-nova-2' })).status).toBe(401)
  })
  it('apaga a conta e tudo dela, só com a senha', async () => {
    const a = await c.call('criar', { apelido: 'passageiro', senha: 'adeus-reino' }, '2.2.2.2')
    await c.call('enviar', { token: a.token, rev: 0, data: save(1) })
    expect((await c.call('apagar', { token: a.token, senha: 'errada-errada' })).status).toBe(401)
    const n = async () => (await c.pg.query<{ n: number }>('select count(*)::int n from eternal_bastion.saves')).rows[0]!.n
    const before = await n()
    expect((await c.call('apagar', { token: a.token, senha: 'adeus-reino' })).status).toBe(200)
    expect(await n()).toBe(before - 1)
    expect((await c.call('entrar', { apelido: 'passageiro', senha: 'adeus-reino' })).status).toBe(401)
  })
  it('recusa dados ruins sem derrubar o servidor', async () => {
    const a = await c.call('criar', { apelido: 'valido', senha: 'senha-valida' }, '3.3.3.3')
    for (const apelido of ['ab', 'com espaço', '<script>', '', 5, null, 'a'.repeat(17)]) expect((await c.call('criar', { apelido, senha: 'senha-valida' }, '4.4.4.4')).status, String(apelido)).toBe(400)
    expect((await c.call('criar', { apelido: 'curta', senha: '1234567' }, '4.4.4.4')).status).toBe(400)
    for (const data of ['{', '{}', 'null', 5, undefined]) expect((await c.call('enviar', { token: a.token, rev: 0, data })).status, String(data)).toBe(400)
    expect((await c.call('enviar', { token: a.token, rev: 0, data: JSON.stringify({ account: 'á'.repeat(210_000) }) })).status).toBe(400)
    expect((await c.call('enviar', { token: a.token, rev: 0, data: 'x'.repeat(500_000) })).status).toBe(413)
    expect((await c.call('nada')).status).toBe(400)
    expect((await c.call('baixar', { token: `' or 1=1 --` })).status).toBe(401)
    expect((await c.fetch(new Request('http://n/', { method: 'GET' }))).status).toBe(405)
    expect((await c.fetch(new Request('http://n/', { method: 'POST', body: '{' }))).status).toBe(400)
    const o = await c.fetch(new Request('http://n/', { method: 'OPTIONS' }))
    expect([o.status, o.headers.get('access-control-allow-origin')]).toEqual([204, '*'])
  })
  it('limita tentativas de senha e cadastros em série', async () => {
    await c.call('criar', { apelido: 'alvo', senha: 'senha-do-alvo' }, '5.5.5.5')
    const st: number[] = []
    for (let i = 0; i < 11; i++) st.push((await c.call('entrar', { apelido: 'alvo', senha: `chute-${i}` }, `6.6.6.${i}`)).status)
    expect(st.slice(0, 10).every(s => s === 401)).toBe(true)
    expect(st[10]).toBe(429)
    const n: number[] = []
    for (let i = 0; i < 7; i++) n.push((await c.call('criar', { apelido: `serie${i}`, senha: 'senha-serie' }, '7.7.7.7')).status)
    expect(n).toEqual([200, 200, 200, 200, 200, 200, 429])
  }, 20000)
  it('guarda só hashes e o papel do jogo não enxerga mais nada do banco', async () => {
    const a = await c.call('criar', { apelido: 'discreto', senha: 'nao-me-guarde' }, '8.8.8.8')
    const dump = JSON.stringify([(await c.pg.query('select * from eternal_bastion.players')).rows, (await c.pg.query('select * from eternal_bastion.sessions')).rows, (await c.pg.query('select * from eternal_bastion.attempts')).rows])
    for (const s of ['nao-me-guarde', a.token, a.codigo, a.codigo.replaceAll('-', ''), '8.8.8.8']) expect(dump).not.toContain(s)
    await c.call('enviar', { token: a.token, rev: 0, data: save(1) })
    await expect(c.env.transaction(async (q) => { await q('set local role eternal_bastion_app'); return q('select * from agenda.pacientes') })).rejects.toThrow(/permission denied/)
    // sem dizer quem é o jogador, nem o progresso aparece
    expect(await c.env.transaction(async (q) => { await q('set local role eternal_bastion_app'); return q('select * from eternal_bastion.saves') })).toEqual([])
    await c.pg.exec('create role anon nologin')
    await expect(c.env.transaction(async (q) => { await q('set local role anon'); return q('select * from eternal_bastion.players') })).rejects.toThrow(/permission denied/)
  })
})
