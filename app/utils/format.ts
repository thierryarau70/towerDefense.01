import type { StatKey } from '~/game/data/types'
import { STAT_LABELS } from '~/game/data/equipment'

const nf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
export const fmt = (v: number) => (v >= 1e6 ? `${nf.format(v / 1e6)} mi` : v >= 1e5 ? `${nf.format(Math.floor(v / 1e3))} mil` : nf.format(Math.floor(v)))
export const dec = (v: number) => nf.format(v)
export const clock = (s: number) => {
  const m = Math.floor(s / 60)
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
export const statLine = (k: StatKey, v: number) => `${v > 0 ? '+' : ''}${nf.format(Math.round(v * 10) / 10)}${STAT_LABELS[k].pct ? '%' : ''} ${STAT_LABELS[k].name.toLowerCase()}`
export const RES = {
  gold: { name: 'Ouro', icon: 'coins', color: '#f3c74c' }, wood: { name: 'Madeira', icon: 'wood-pile', color: '#c98d54' },
  stone: { name: 'Pedra', icon: 'stone-block', color: '#c3c2ba' }, crystals: { name: 'Cristais', icon: 'crystal-growth', color: '#83dcff' },
} as const
