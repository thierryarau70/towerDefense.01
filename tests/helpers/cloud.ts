import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { handle, type Env, type Query } from '../../supabase/functions/eternal-bastion/api.ts'

/** O servidor de contas inteiro em memória: a mesma migração e o mesmo código que vão para o ar. */
export async function localCloud() {
  const pg = await PGlite.create()
  // tabela alheia, para provar que o papel do jogo não a alcança
  await pg.exec('create schema agenda; create table agenda.pacientes (nome text); insert into agenda.pacientes values (\'segredo\')')
  const dir = new URL('../../supabase/migrations/', import.meta.url)
  for (const f of readdirSync(dir).sort()) await pg.exec(readFileSync(new URL(f, dir), 'utf8'))
  const env: Env = { secret: 'teste', transaction: fn => pg.transaction(tx => fn((async (t: string, p?: unknown[]) => (await tx.query(t, p)).rows) as Query)) }
  const fetch = (req: Request) => handle(req, env)
  const call = async (acao: string, body: Record<string, unknown> = {}, ip = '1.1.1.1') => {
    const r = await fetch(new Request('http://nuvem/', { method: 'POST', body: JSON.stringify({ acao, ...body }), headers: { 'cf-connecting-ip': ip } }))
    return { status: r.status, ...(await r.json()) }
  }
  return { pg, env, fetch, call }
}
