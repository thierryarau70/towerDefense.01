import { Rng } from '../core/math'
import type { AccountStats } from './achievements'
import { weekOf } from './modes'

/** Missões: diárias e semanais. Nenhuma vence; quem some por um mês encontra a lista cheia, não vazia. */
export interface MissionDef { id: string; stat: keyof AccountStats; icon: string; text: (n: number) => string; day: number; week: number }
const m = (id: string, stat: keyof AccountStats, icon: string, day: number, week: number, text: (n: number) => string): MissionDef => ({ id, stat, icon, text, day, week })
const n = (v: number) => v.toLocaleString('pt-BR')
export const MISSIONS: MissionDef[] = [
  m('abates', 'kills', 'bloody-sword', 150, 1200, v => `Elimine ${n(v)} inimigos`),
  m('chefes', 'bosses', 'crowned-skull', 1, 7, v => (v === 1 ? 'Derrube um chefe' : `Derrube ${v} chefes`)),
  m('obras', 'built', 'hammer-nails', 8, 50, v => `Erga ${v} estruturas`),
  m('tropas', 'recruited', 'rally-the-troops', 10, 60, v => `Recrute ${v} soldados`),
  m('cartas', 'cards', 'card-pick', 8, 50, v => `Escolha ${v} cartas`),
  m('intacto', 'perfectWaves', 'checked-shield', 4, 25, v => `Vença ${v} waves sem dano ao castelo`),
  m('pares', 'combos', 'sparkles', 5, 35, v => `Complete ${v} pares de habilidades`),
  m('esquivas', 'perfects', 'dodging', 3, 20, v => `Faça ${v} esquivas perfeitas`),
  m('baus', 'chests', 'open-treasure-chest', 2, 12, v => `Abra ${v} baús do vale`),
  m('campos', 'camps', 'campfire', 1, 7, v => (v === 1 ? 'Limpe um acampamento, caverna ou forte' : `Limpe ${v} acampamentos, cavernas ou fortes`)),
  m('noites', 'nights', 'night-sky', 1, 6, v => (v === 1 ? 'Atravesse uma noite inteira' : `Atravesse ${v} noites`)),
  m('patentes', 'promotions', 'medal', 5, 30, v => `Promova ${v} soldados`),
  m('pressa', 'earlyWaves', 'hourglass', 3, 15, v => `Antecipe ${v} waves`),
  m('eventos', 'events', 'crystal-shine', 2, 10, v => `Presencie ${v} eventos de mundo`),
]
export const MISSION_REWARD = { day: 6, week: 25 }
/** quantas esperam ao mesmo tempo e quantas chegam por vez */
export const MISSION_CAP = { day: 6, week: 4 }
const PER = { day: 2, week: 2 }

export interface Mission { id: string; need: number; /** total da conta quando a missão chegou */ base: number; w?: boolean }
export interface MissionState { day: number; week: number; list: Mission[] }

const pickFor = (seed: number, count: number, taken: Set<string>) => {
  const r = new Rng(seed)
  const pool = MISSIONS.filter(d => !taken.has(d.id))
  const out: MissionDef[] = []
  while (out.length < count && pool.length) out.push(pool.splice(r.int(0, pool.length - 1), 1)[0]!)
  return out
}

/** Traz o que chegou desde a última visita. Não tira nada. Devolve se mudou. */
export function refreshMissions(s: MissionState, day: number, stats: AccountStats): boolean {
  let changed = false
  const add = (w: boolean, seed: number) => {
    const list = s.list.filter(x => !!x.w === w)
    const room = (w ? MISSION_CAP.week : MISSION_CAP.day) - list.length
    for (const d of pickFor(seed, Math.min(room, w ? PER.week : PER.day), new Set(list.map(x => x.id)))) {
      s.list.push({ id: d.id, need: w ? d.week : d.day, base: stats[d.stat], ...(w ? { w } : {}) })
      changed = true
    }
  }
  // relógio voltado para trás não devolve missões nem trava as próximas para sempre
  if (s.day > day + 1) s.day = day
  for (let d = Math.max(s.day + 1, day - 2); d <= day; d++) add(false, d * 31 + 7)
  const week = weekOf(day)
  if (s.week > week + 1) s.week = week
  if (s.week < week) add(true, week * 53 + 11)
  if (s.day !== day || s.week !== week) changed = true
  s.day = Math.max(s.day, day)
  s.week = Math.max(s.week, week)
  return changed
}
export const missionDef = (id: string) => MISSIONS.find(d => d.id === id)
export const missionNow = (q: Mission, stats: AccountStats) => Math.max(0, Math.min(q.need, Math.floor(stats[missionDef(q.id)!.stat] - q.base)))
