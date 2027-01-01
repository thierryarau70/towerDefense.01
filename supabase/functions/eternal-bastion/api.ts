/**
 * API de contas e progresso do Eternal Bastion. Só usa padrões da web, então roda igual
 * na Edge Function (Deno) e nos testes (Node com um Postgres embutido).
 */
import { dailyOk, doubt, RANKED, readResult, readRun, type Run } from './score.ts'

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>
/** Abre uma transação. */
export type Transaction = <T>(fn: (q: Query) => Promise<T>) => Promise<T>
export interface Env { transaction: Transaction; secret: string }

export const LIMITS = { body: 420_000, data: 400_000, players: 5000, sessions: 10, nickFails: 10, ipFails: 40, ipSignups: 6, allSignups: 300, sends: 90, tickets: 40, scores: 200, board: 50 }
const ITER = 600_000

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Max-Age': '86400' }
const send = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
/** Encerra a requisição com uma mensagem para o jogador. */
class Fail extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const enc = new TextEncoder()
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('')
const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n))

async function hashPassword(pass: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ITER }, key, 256))
}
const same = (a: string, b: string) => {
  let d = a.length ^ b.length
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0)
  return d === 0
}
/** Vinte símbolos sem letras que se confundem: 100 bits. */
const newCode = () => Array.from(random(20), b => '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[b & 31]).join('').replace(/(.{5})(?=.)/g, '$1-')
const codeKey = (c: string) => c.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '')

const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max ? v : ''
function nickOf(v: unknown) {
  const nick = str(v, 40).normalize('NFKC').trim()
  if (!/^[\p{L}\p{N}_.-]{3,16}$/u.test(nick)) throw new Fail(400, 'O apelido precisa ter de 3 a 16 letras ou números, sem espaços.')
  return { nick, key: nick.toLowerCase() }
}
function passOf(v: unknown) {
  const p = str(v, 200)
  if (p.length < 8) throw new Fail(400, 'A senha precisa ter pelo menos 8 caracteres.')
  return p
}

interface Player { id: string; nick: string; pass_salt: string; pass_hash: string; recovery_hash: string }
interface Save { rev: number; data: string; updated_at: Date | string }
const saveOut = (s: Save | undefined) => s ? { rev: s.rev, data: s.data, at: new Date(s.updated_at).getTime() } : { rev: 0, data: null, at: 0 }

export async function handle(req: Request, env: Env): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })
  if (req.method !== 'POST') return send(405, { erro: 'Método não aceito.' })
  /** Toda consulta passa por aqui: papel restrito e, quando há, o jogador dono do progresso. */
  const db = <T>(fn: (q: Query) => Promise<T>, player = '') => env.transaction(async (q) => {
    await q('set local role eternal_bastion_app')
    await q(`select set_config('eternal_bastion.player', $1, true)`, [player])
    return fn(q)
  })
  try {
    if (Number(req.headers.get('content-length') ?? 0) > LIMITS.body) throw new Fail(413, 'Progresso grande demais.')
    const raw = await req.text()
    if (raw.length > LIMITS.body) throw new Fail(413, 'Progresso grande demais.')
    let b: Record<string, unknown>
    try { b = JSON.parse(raw) } catch { throw new Fail(400, 'Pedido inválido.') }
    if (!b || typeof b !== 'object') throw new Fail(400, 'Pedido inválido.')

    // só o cabeçalho posto pela rede de borda serve; o primeiro item de x-forwarded-for pode ser forjado
    const ip = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',').pop()?.trim() ?? '?'
    const from = (await sha(`${env.secret}|${new Date().toISOString().slice(0, 10)}|${ip}`)).slice(0, 32)
    /** Conta a tentativa antes de conferir a senha: pedidos simultâneos também esbarram no limite. */
    const spend = async (rules: [key: string, max: number, minutes: number][]) => {
      const over = await db(async (q) => {
        await q(`delete from eternal_bastion.attempts where at < now() - interval '2 hours'`)
        for (const [key] of rules) await q('insert into eternal_bastion.attempts (key) values ($1)', [key])
        for (const [key, max, min] of rules) {
          const [r] = await q<{ n: number }>(`select count(*)::int as n from eternal_bastion.attempts where key = $1 and at > now() - make_interval(mins => $2::int)`, [key, min])
          if (r!.n > max) return true
        }
        return false
      })
      if (over) throw new Fail(429, 'Muitas tentativas. Espere alguns minutos e tente de novo.')
    }
    const open = async (q: Query, player: string) => {
      const token = hex(random(32))
      await q('delete from eternal_bastion.sessions where expires_at < now()')
      await q('insert into eternal_bastion.sessions (token_hash, player_id) values ($1, $2)', [await sha(token), player])
      await q('delete from eternal_bastion.sessions where player_id = $1 and token_hash not in (select token_hash from eternal_bastion.sessions where player_id = $1 order by created_at desc limit $2::int)', [player, LIMITS.sessions])
      return token
    }
    const session = async () => {
      const t = str(b.token, 64)
      const hash = await sha(t)
      const [p] = t.length === 64 ? await db(q => q<Player>('select p.* from eternal_bastion.sessions s join eternal_bastion.players p on p.id = s.player_id where s.token_hash = $1 and s.expires_at > now()', [hash])) : []
      if (!p) throw new Fail(401, 'Sua sessão terminou. Entre de novo; o progresso deste aparelho continua aqui.')
      return { p, hash }
    }
    const byNick = async (key: string) => (await db(q => q<Player>('select * from eternal_bastion.players where nick_key = $1', [key])))[0]
    const readSave = async (player: string) => (await db(q => q<Save>('select rev, data, updated_at from eternal_bastion.saves where player_id = $1', [player]), player))[0]

    switch (b.acao) {
      case 'criar': {
        const { nick, key } = nickOf(b.apelido)
        const pass = passOf(b.senha)
        await spend([[`novo:${from}`, LIMITS.ipSignups, 60], ['novo', LIMITS.allSignups, 60]])
        const salt = hex(random(16))
        const hash = await hashPassword(pass, salt)
        const code = newCode()
        const rec = await sha(codeKey(code))
        const token = await db(async (q) => {
          const [c] = await q<{ n: number }>('select count(*)::int as n from eternal_bastion.players')
          if (c!.n >= LIMITS.players) throw new Fail(503, 'O registro de contas está cheio. O jogo continua salvando neste aparelho.')
          const [p] = await q<{ id: string }>('insert into eternal_bastion.players (nick, nick_key, pass_salt, pass_hash, recovery_hash) values ($1, $2, $3, $4, $5) on conflict (nick_key) do nothing returning id', [nick, key, salt, hash, rec])
          if (!p) throw new Fail(409, 'Este apelido já está em uso.')
          return open(q, p.id)
        })
        return send(200, { token, apelido: nick, codigo: code, rev: 0, data: null, at: 0 })
      }
      case 'entrar': {
        const { key } = nickOf(b.apelido)
        const pass = str(b.senha, 200)
        await spend([[`nick:${key}`, LIMITS.nickFails, 15], [`ip:${from}`, LIMITS.ipFails, 15]])
        const p = await byNick(key)
        // sem a conta, gasta o mesmo tempo para não revelar quais apelidos existem
        const hash = await hashPassword(pass, p?.pass_salt ?? 'x')
        if (!p || !same(hash, p.pass_hash)) throw new Fail(401, 'Apelido ou senha incorretos.')
        const token = await db(async (q) => {
          await q('delete from eternal_bastion.attempts where key = $1', [`nick:${key}`])
          return open(q, p.id)
        })
        return send(200, { token, apelido: p.nick, ...saveOut(await readSave(p.id)) })
      }
      case 'recuperar': {
        const { key } = nickOf(b.apelido)
        const pass = passOf(b.senha)
        await spend([[`nick:${key}`, LIMITS.nickFails, 15], [`ip:${from}`, LIMITS.ipFails, 15]])
        const p = await byNick(key)
        const rec = await sha(codeKey(str(b.codigo, 60)))
        if (!p || !same(rec, p.recovery_hash)) throw new Fail(401, 'Apelido ou código de recuperação incorretos.')
        const salt = hex(random(16))
        const hash = await hashPassword(pass, salt)
        const code = newCode()
        const next = await sha(codeKey(code))
        const token = await db(async (q) => {
          await q('update eternal_bastion.players set pass_salt = $2, pass_hash = $3, recovery_hash = $4 where id = $1', [p.id, salt, hash, next])
          await q('delete from eternal_bastion.sessions where player_id = $1', [p.id])
          await q('delete from eternal_bastion.attempts where key = $1', [`nick:${key}`])
          return open(q, p.id)
        })
        return send(200, { token, apelido: p.nick, codigo: code, ...saveOut(await readSave(p.id)) })
      }
      case 'baixar': {
        const { p } = await session()
        const s = await readSave(p.id)
        // nada novo desde a última vez: não gasta a rede do jogador
        if (s && s.rev === b.rev) return send(200, { rev: s.rev, igual: true })
        return send(200, saveOut(s))
      }
      case 'enviar': {
        const { p } = await session()
        const data = str(b.data, LIMITS.data)
        const rev = Number.isInteger(b.rev) ? b.rev as number : -1
        let good = false
        try { good = !!JSON.parse(data)?.account } catch { /* recusado abaixo */ }
        if (!good || rev < 0 || enc.encode(data).length > LIMITS.data) throw new Fail(400, 'Progresso inválido.')
        const out = await db(async (q) => {
          // compara e troca: só grava por cima da versão que este aparelho conhece
          const [n] = rev === 0
            ? await q<{ rev: number }>('insert into eternal_bastion.saves (player_id, rev, data) values ($1, 1, $2) on conflict (player_id) do nothing returning rev', [p.id, data])
            : await q<{ rev: number }>(`update eternal_bastion.saves set rev = rev + 1, data = $2, updated_at = now(),
                window_n = case when window_at < now() - interval '10 minutes' then 1 else window_n + 1 end,
                window_at = case when window_at < now() - interval '10 minutes' then now() else window_at end
                where player_id = $1 and rev = $3::int and (window_n < $4::int or window_at < now() - interval '10 minutes') returning rev`, [p.id, data, rev, LIMITS.sends])
          return n?.rev
        }, p.id)
        if (out) return send(200, { rev: out })
        const now = await readSave(p.id)
        if (now?.rev === rev) throw new Fail(429, 'Muitos envios seguidos. O progresso será enviado daqui a pouco.')
        return send(409, { conflito: true, ...saveOut(now) })
      }
      /* ------------------------------------------------ ranking online */
      // a partida começou: o servidor anota a hora e a configuração
      case 'partida': {
        const { p } = await session()
        const run = readRun(b.partida)
        if (!run || !dailyOk(run, Date.now())) throw new Fail(400, 'Partida inválida.')
        const id = await db(async (q) => {
          await q(`delete from eternal_bastion.tickets where started_at < now() - interval '30 days'`)
          const [n] = await q<{ n: number }>(`select count(*)::int as n from eternal_bastion.tickets where started_at > now() - interval '1 hour'`)
          if (n!.n >= LIMITS.tickets) throw new Fail(429, 'Muitas partidas seguidas. Espere um pouco.')
          const [t] = await q<{ id: string }>('insert into eternal_bastion.tickets (player_id, run) values ($1, $2) returning id', [p.id, JSON.stringify(run)])
          return t!.id
        }, p.id)
        return send(200, { bilhete: id })
      }
      case 'pontuar': {
        const { p } = await session()
        const sent = readRun(b.partida)
        const out = readResult(b.resultado)
        if (!sent || !out) throw new Fail(400, 'Resultado inválido.')
        const ticket = str(b.bilhete, 36)
        const r = await db(async (q) => {
          let run: Run = sent
          let real: number | null = null
          if (/^[0-9a-f-]{36}$/.test(ticket)) {
            // gasta o bilhete: um segundo envio não encontra nada
            const [t] = await q<{ run: Run | string; real: number }>(`update eternal_bastion.tickets set used = true where id = $1 and not used returning run, extract(epoch from now() - started_at)::float8 as real`, [ticket])
            if (t) {
              run = typeof t.run === 'string' ? JSON.parse(t.run) : t.run
              real = t.real
              if ((Object.keys(run) as (keyof Run)[]).some(k => run[k] !== sent[k])) throw new Fail(400, 'A partida enviada não é a do bilhete.')
            }
          }
          const why = doubt(run, out, real)
          if (why) throw new Fail(422, `O resultado não passou na conferência (${why}). Ele continua no seu aparelho.`)
          await q(`insert into eternal_bastion.scores (player_id, mode, diff, rules, chapter, hero, map, seed, wave, kills, bosses, secs, level, won, verified)
            values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) on conflict do nothing`, [p.id, run.mode, run.diff, run.rules, run.chapter, run.hero, run.map, run.seed, out.wave, out.kills, out.bosses, out.secs, out.level, out.won, real !== null])
          await q('delete from eternal_bastion.scores where player_id = $1 and id not in (select id from eternal_bastion.scores where player_id = $1 order by at desc limit $2::int)', [p.id, LIMITS.scores])
          return real !== null
        }, p.id)
        return send(200, { ok: true, confirmado: r })
      }
      case 'placar': {
        const mode = str(b.modo, 20) as Run['mode']
        if (!Object.hasOwn(RANKED, mode)) throw new Fail(400, 'Modo desconhecido.')
        const days = { dia: 1, semana: 7, mes: 30 }[str(b.periodo, 8)] ?? 0
        const num = (v: unknown) => (Number.isInteger(v) ? v as number : null)
        const order = RANKED[mode] === 'time' ? 'won desc, (case when won then secs end) asc nulls last, wave desc, kills desc, secs' : 'wave desc, kills desc, secs'
        // o melhor de cada jogador; os sem confirmação nunca se misturam aos confirmados
        const rows = await db(q => q(`with best as (select distinct on (player_id) * from eternal_bastion.scores
            where mode = $1 and diff = $2 and rules = $3::int and verified = $4 and ($5::int = 0 or at > now() - make_interval(days => $5::int))
              and ($6::text is null or hero = $6) and ($7::text is null or map = $7) and ($8::bigint is null or seed = $8) and ($9::int is null or chapter = $9)
            order by player_id, ${order})
          select p.nick, b.hero, b.map, b.seed::text as seed, b.wave, b.kills, b.secs, b.level, b.won, b.at from best b join eternal_bastion.players p on p.id = b.player_id order by ${order} limit $10::int`,
        [mode, str(b.dif, 20) || 'veterano', num(b.regras) ?? 2, b.offline !== true, days, str(b.heroi, 20) || null, str(b.mapa, 20) || null, num(b.semente), num(b.capitulo), LIMITS.board]))
        return send(200, { linhas: rows.map(r => ({ ...r, seed: Number(r.seed), at: new Date(r.at as string).getTime() })) })
      }
      // some do placar sem apagar a conta
      case 'sumir': {
        const { p } = await session()
        await db(async (q) => {
          await q('delete from eternal_bastion.scores where player_id = $1', [p.id])
          await q('delete from eternal_bastion.tickets where player_id = $1', [p.id])
        }, p.id)
        return send(200, { ok: true })
      }
      case 'sair': {
        const { hash } = await session()
        await db(q => q('delete from eternal_bastion.sessions where token_hash = $1', [hash]))
        return send(200, { ok: true })
      }
      case 'apagar': {
        const { p } = await session()
        await spend([[`nick:${p.nick.toLowerCase()}`, LIMITS.nickFails, 15]])
        if (!same(await hashPassword(str(b.senha, 200), p.pass_salt), p.pass_hash)) throw new Fail(401, 'Senha incorreta.')
        // com o jogador na transação, a exclusão em cascata alcança também o progresso
        await db(q => q('delete from eternal_bastion.players where id = $1', [p.id]), p.id)
        return send(200, { ok: true })
      }
      default: throw new Fail(400, 'Pedido desconhecido.')
    }
  } catch (e) {
    if (e instanceof Fail) return send(e.status, { erro: e.message })
    console.error('eternal-bastion', (e as Error)?.message)
    return send(500, { erro: 'O servidor não respondeu direito. Tente de novo em instantes.' })
  }
}
