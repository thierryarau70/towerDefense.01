import { defineStore } from 'pinia'
import { useCloudStore } from './cloud'
import type { World } from '~/game/core/World'
import type { RankRun, RankSend } from '~/game/core/SaveManager'
import type { DiffId, ModeId } from '~/game/data/modes'
import { RULES_VERSION } from '~/game/data/modes'
import { packReport } from '~/game/systems/ReportSystem'
import type { ClassId } from '~/game/data/types'

export interface BoardRow { nick: string; hero: ClassId; map: string; seed: number; wave: number; kills: number; secs: number; level: number; won: boolean; at: number }
export interface BoardQuery { modo: ModeId; dif: DiffId; periodo: string; heroi?: string; mapa?: string; semente?: number; capitulo?: number; offline?: boolean }

const keyOf = (r: RankRun) => `${r.mode}|${r.diff}|${r.seed}`

/**
 * Ranking online. Fica desligado até o servidor ser atualizado (`public.ranking`), e mesmo ligado só
 * envia de quem tem conta e escolheu aparecer. Nada é mandado durante a luta: uma linha ao começar e uma ao terminar.
 */
export const useRankStore = defineStore('placar', () => {
  const cloud = useCloudStore()
  const ready = computed(() => !!cloud.url && useRuntimeConfig().public.ranking)
  const on = computed(() => ready.value && !!cloud.meta?.token && !!cloud.meta.rank?.on)
  const state = () => (cloud.meta!.rank ??= { on: false, tickets: {}, queue: [] })
  const runOf = (w: World): RankRun => ({ mode: w.rules.mode.id, diff: w.rules.diff.id, hero: w.hero.cls, map: w.opts.map, seed: w.opts.seed, chapter: w.rules.chapter?.n ?? 0, rules: RULES_VERSION })

  /** Pede o bilhete sem segurar o começo da partida. */
  async function begin(w: World) {
    if (!on.value || w.rules.mode.id === 'sandbox') return
    const run = runOf(w)
    const r = await cloud.call('partida', { token: cloud.meta!.token, partida: run })
    if (r.status !== 200 || !r.bilhete || !cloud.meta) return
    const t = state().tickets
    t[keyOf(run)] = r.bilhete
    // só os últimos: partidas abandonadas não se acumulam
    for (const k of Object.keys(t).slice(0, -6)) delete t[k]
    await cloud.keep()
  }
  async function finish(w: World) {
    if (!on.value || w.rules.mode.id === 'sandbox' || w.wave.n < 1) return
    const run = runOf(w)
    const s = state()
    const k = keyOf(run)
    s.queue.push({ run, ticket: s.tickets[k], out: { wave: w.wave.n, kills: w.stats.kills, bosses: w.stats.bosses, secs: Math.max(1, Math.round(w.stats.time)), level: w.hero.level, won: w.won, log: packReport(w.report).log } })
    delete s.tickets[k]
    s.queue = s.queue.slice(-10)
    await cloud.keep()
    await flush()
  }
  let busy = false
  async function flush() {
    if (busy || !on.value) return
    busy = true
    try {
      for (const s = state(); s.queue.length;) {
        const q: RankSend = s.queue[0]!
        const r = await cloud.call('pontuar', { token: cloud.meta!.token, bilhete: q.ticket, partida: q.run, resultado: q.out })
        // sem rede ou servidor fora: fica na fila. Recusado na conferência: sai dela
        if (!cloud.meta || r.status === 0 || r.status >= 500 || r.status === 401 || r.status === 429) return
        s.queue.shift()
        await cloud.keep()
      }
    } finally {
      busy = false
    }
  }
  async function toggle(v: boolean): Promise<string | null> {
    if (!cloud.meta) return null
    if (!v) {
      const r = await cloud.call('sumir', { token: cloud.meta.token })
      if (r.status !== 200) return r.erro ?? 'Não foi possível sair do placar agora.'
    }
    Object.assign(state(), { on: v, ...(v ? {} : { tickets: {}, queue: [] }) })
    await cloud.keep()
    return null
  }
  async function board(q: BoardQuery): Promise<{ rows: BoardRow[]; erro?: string }> {
    const r = await cloud.call('placar', { ...q, regras: RULES_VERSION })
    return r.status === 200 ? { rows: (r.linhas ?? []) as BoardRow[] } : { rows: [], erro: r.erro ?? 'O placar não respondeu. Tente de novo em instantes.' }
  }
  return { ready, on, begin, finish, flush, toggle, board }
})
