import postgres from 'npm:postgres@3.4.7'
import { handle, type Query } from './api.ts'

const url = Deno.env.get('SUPABASE_DB_URL')!
const sql = postgres(url, { max: 2, idle_timeout: 20, connect_timeout: 8, prepare: false })

Deno.serve(req => handle(req, {
  secret: url,
  transaction: fn => sql.begin((tx: { unsafe: (t: string, p?: unknown[]) => Promise<unknown> }) => fn(((text, params) => tx.unsafe(text, params)) as Query)) as never,
}))
