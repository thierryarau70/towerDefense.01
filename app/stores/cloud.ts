import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { saver, useAccountStore } from './account'
import { normalizeAccount, type Account, type CloudMeta } from '~/game/core/SaveManager'
import { isSnapshot, type RunSnapshot } from '~/game/core/Serializer'

/** Intervalo entre envios durante a batalha; nada é enviado por golpe, morte ou movimento. */
const BATTLE_MS = 120_000
const CALM_MS = 4000

export interface Progress { account: Account; run: RunSnapshot | null; at: number }
interface Remote { rev: number; data: string | null; at: number }
type Reply = Partial<Remote> & { status: number; erro?: string; token?: string; apelido?: string; codigo?: string; igual?: boolean; bilhete?: string; linhas?: unknown[] }

const parse = (r: Remote): Progress | null => {
  try {
    const d = JSON.parse(r.data ?? '')
    return { account: normalizeAccount(d.account), run: isSnapshot(d.run) ? d.run : null, at: r.at }
  } catch {
    return null
  }
}
const blank = (a: Account, run: unknown) => !run && !a.stats.runs && !a.points && !a.stash.length && !Object.keys(a.legacy).length && !a.achievements.length

/**
 * Conta opcional. O aparelho continua sendo a fonte do jogo: a nuvem recebe cópias
 * numeradas (rev) e só escreve aqui no menu, quando o aparelho não tem nada por enviar.
 */
export const useCloudStore = defineStore('nuvem', () => {
  const account = useAccountStore()
  const url = useRuntimeConfig().public.cloud
  const meta = ref<CloudMeta | null>(null)
  const status = ref<'ok' | 'enviando' | 'pendente' | 'semrede' | 'expirou'>('ok')
  /** os dois lados mudaram: a pessoa escolhe */
  const conflict = shallowRef<{ rev: number; cloud: Progress; here: Progress } | null>(null)
  /** batalha em andamento: envios espaçados e nada é trocado por baixo do jogo */
  const battle = ref(false)
  const menu = ref(true)
  let seq = 0
  let muted = false
  let busy = false
  /** pediram outra sincronização enquanto uma corria (a rede voltou, por exemplo) */
  let want = false
  let last = 0
  let fails = 0
  let timer = 0

  const keep = () => saver.saveCloud(toRaw(meta.value))

  async function call(acao: string, body: Record<string, unknown> = {}): Promise<Reply> {
    const text = JSON.stringify({ acao, ...body })
    try {
      const r = await fetch(url, {
        // text/plain evita uma consulta extra (preflight) a cada envio
        method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text, credentials: 'omit', referrerPolicy: 'no-referrer',
        keepalive: document.hidden && text.length < 60_000, signal: AbortSignal.timeout(20_000),
      })
      return { ...(await r.json()), status: r.status }
    } catch {
      return { status: 0, erro: navigator.onLine ? 'O servidor não respondeu. Tente de novo em instantes.' : 'Sem internet. Seu progresso continua salvo neste aparelho.' }
    }
  }

  function schedule(ms = battle.value ? Math.max(CALM_MS, last + BATTLE_MS - Date.now()) : CALM_MS) {
    if (!meta.value) return
    clearTimeout(timer)
    timer = window.setTimeout(() => { void sync() }, ms)
  }

  function changed() {
    if (muted || !meta.value) return
    seq++
    if (!meta.value.dirty) {
      meta.value.dirty = true
      meta.value.changed = Date.now()
      void keep()
      schedule()
    }
    if (status.value === 'ok') status.value = 'pendente'
  }

  async function apply(p: Progress, rev: number) {
    muted = true
    const jobs = [saver.saveAccount(p.account), p.run ? saver.saveRun(p.run) : saver.clearRun()]
    muted = false
    account.account = p.account
    account.setRun(p.run)
    await Promise.all(jobs)
    if (!meta.value) return
    Object.assign(meta.value, { rev, dirty: false })
    status.value = 'ok'
    await keep()
  }

  const here = async (): Promise<Progress> => ({ account: JSON.parse(JSON.stringify(account.account)), run: await saver.loadRun(), at: meta.value?.changed || Date.now() })

  /** A nuvem tem `r`; este aparelho ainda não. Decide sozinho só quando não há o que perder. */
  async function meet(r: Remote) {
    const p = parse(r)
    const h = await here()
    if (!meta.value) return
    if (!p) {
      meta.value.rev = r.rev
      return changed()
    }
    if (menu.value && (blank(h.account, h.run) || !meta.value.dirty)) return apply(p, r.rev)
    if (meta.value.dirty) {
      conflict.value = { rev: r.rev, cloud: p, here: h }
      status.value = 'pendente'
    }
  }

  async function sync() {
    const m = meta.value
    if (!m?.token || conflict.value) return
    if (busy) {
      want = true
      return
    }
    clearTimeout(timer)
    if (!m.dirty && !menu.value) return
    busy = true
    let again = 0
    try {
      if (m.dirty) {
        status.value = 'enviando'
        const at = seq
        const h = await here()
        const r = await call('enviar', { token: m.token, rev: m.rev, data: JSON.stringify({ v: 1, account: h.account, run: h.run }) })
        if (meta.value !== m) return
        last = Date.now()
        if (r.status === 200) {
          m.rev = r.rev!
          m.dirty = at !== seq
          m.sent = Date.now()
          status.value = m.dirty ? 'pendente' : 'ok'
          await keep()
          if (m.dirty) again = battle.value ? BATTLE_MS : CALM_MS
        } else if (r.status === 409) await meet(r as unknown as Remote)
        else again = failed(r)
        if (r.status === 200 || r.status === 409) fails = 0
      } else {
        const r = await call('baixar', { token: m.token, rev: m.rev })
        if (meta.value !== m) return
        if (r.status !== 200) again = failed(r)
        else {
          fails = 0
          status.value = m.dirty ? 'pendente' : 'ok'
          if (!r.igual && r.rev) await meet(r as unknown as Remote)
          else if (!r.igual && !r.rev) changed()
        }
      }
    } finally {
      busy = false
    }
    if (want) schedule(500)
    else if (again) schedule(again)
    want = false
  }

  /** Devolve em quanto tempo tentar de novo (0 = não tentar). */
  function failed(r: Reply) {
    if (r.status === 401) {
      status.value = 'expirou'
      meta.value!.token = ''
      void keep()
      return 0
    }
    status.value = 'semrede'
    return Math.min(300_000, 15_000 * 2 ** fails++)
  }

  async function signed(r: Reply): Promise<string | null> {
    if (r.status !== 200 || !r.token) return r.erro ?? 'Não foi possível entrar agora.'
    // voltando à mesma conta depois de a sessão vencer: segue da versão que este aparelho já conhecia
    const old = meta.value
    if (old && old.nick === r.apelido && old.rev === (r.rev ?? 0)) {
      Object.assign(old, { token: r.token })
      status.value = old.dirty ? 'pendente' : 'ok'
      await keep()
      void sync()
      return null
    }
    // o que já existe neste aparelho conta como mudança por enviar
    meta.value = { token: r.token, nick: r.apelido!, rev: 0, dirty: true, changed: (account.account.ranking.length ? Math.max(...account.account.ranking.map(r => r.at)) : undefined) ?? account.run?.at ?? 0, sent: 0 }
    if (account.run) meta.value.changed = Math.max(meta.value.changed, account.run.at)
    conflict.value = null
    seq++
    await keep()
    if (r.rev && r.data) await meet(r as unknown as Remote)
    else void sync()
    return null
  }

  const login = async (apelido: string, senha: string) => signed(await call('entrar', { apelido, senha }))
  /** Cadastro e recuperação devolvem um código novo, mostrado uma única vez. */
  async function register(apelido: string, senha: string, codigo?: string): Promise<{ erro?: string; codigo?: string }> {
    const r = await call(codigo ? 'recuperar' : 'criar', { apelido, senha, codigo })
    const erro = await signed(r)
    return erro ? { erro } : { codigo: r.codigo }
  }

  function forget() {
    clearTimeout(timer)
    meta.value = null
    conflict.value = null
    status.value = 'ok'
    return saver.saveCloud(null)
  }
  async function logout() {
    const m = meta.value
    if (m?.dirty && m.token) await sync()
    await forget()
    if (m?.token) void call('sair', { token: m.token })
  }
  async function remove(senha: string): Promise<string | null> {
    const r = await call('apagar', { token: meta.value?.token, senha })
    if (r.status !== 200) return r.erro ?? 'Não foi possível apagar agora.'
    await forget()
    return null
  }

  /** refaz o resumo deste aparelho: a partida pode ter andado desde que a diferença foi notada */
  async function review() {
    const h = await here()
    if (conflict.value) conflict.value = { ...conflict.value, here: h }
  }

  async function choose(side: 'nuvem' | 'aqui') {
    const c = conflict.value
    if (!c || !meta.value) return
    // a janela só fecha depois de gravar: recarregar antes disso traria a pergunta de volta
    if (side === 'nuvem') {
      await apply(c.cloud, c.rev)
      conflict.value = null
      return
    }
    conflict.value = null
    meta.value.rev = c.rev
    meta.value.dirty = true
    await keep()
    await sync()
  }

  async function load() {
    if (!url) return
    meta.value = await saver.loadCloud()
    if (meta.value && !meta.value.token) status.value = 'expirou'
    saver.onChange = changed
    document.addEventListener('visibilitychange', () => { if (meta.value?.dirty || !document.hidden) void sync() })
    window.addEventListener('online', () => { fails = 0; void sync() })
    void sync()
  }
  watch([battle, menu], ([b, m]) => {
    // acabou a luta, pausou ou voltou ao menu: envia logo o que ficou para trás
    if (!b && meta.value?.dirty) schedule(1200)
    else if (m) schedule(1200)
  })

  return { call, keep, url, meta, status, conflict, battle, menu, load, sync, login, register, logout, remove, choose, review, forget }
})
