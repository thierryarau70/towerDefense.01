import type { Account } from '../core/SaveManager'
import { CHAPTERS, DIFF_IDS, type DiffId, type ModeId } from './modes'

/** Brasões: aparecem no menu, no Salão e na imagem da partida. */
export interface Crest { id: string; name: string; icon: string; color: string; how: string; ok: (a: Account) => boolean }
const best = (a: Account, mode: ModeId, from: DiffId = 'aventureiro') => Math.max(0, ...a.ranking.filter(r => (r.mode ?? 'sobrevivencia') === mode && DIFF_IDS.indexOf(r.diff ?? 'veterano') >= DIFF_IDS.indexOf(from)).map(r => r.wave))
const won = (a: Account, mode: ModeId) => a.ranking.some(r => r.mode === mode && r.won)
const chapter = (id: string, name: string, icon: string, color: string): Crest => {
  const c = CHAPTERS.find(q => q.crest === id)!
  return { id, name, icon, color, how: `Vença o capítulo ${c.n}: ${c.name}`, ok: a => !!a.hall.chapters[c.n] }
}
export const CRESTS: Crest[] = [
  { id: 'leao', name: 'Leão do Vale', icon: 'lion', color: '#C9A45C', how: 'Seu desde o começo', ok: () => true },
  chapter('vale', 'Ponte Velha', 'stone-bridge', '#398565'),
  chapter('neve', 'Portão do Norte', 'snowflake-1', '#8fd3e8'),
  chapter('brasa', 'Sino de Galdor', 'ringing-bell', '#ff8a3c'),
  chapter('lua', 'Nove Noites', 'night-sky', '#8053B7'),
  chapter('imperio', 'Cinzas do Império', 'imperial-crown', '#A33333'),
  { id: 'cacador', name: 'Cabeça de Rei', icon: 'crowned-skull', color: '#d8403a', how: 'Vença a Caçada a chefes', ok: a => won(a, 'cacada') },
  { id: 'raio', name: 'Doze Minutos', icon: 'lightning-helix', color: '#ecc868', how: 'Vença uma Blitz', ok: a => won(a, 'blitz') },
  { id: 'sol', name: 'Sete Sóis', icon: 'sun-radiations', color: '#ffd27a', how: 'Jogue o desafio diário em 7 dias diferentes', ok: a => a.hall.days.length >= 7 },
  { id: 'lobo', name: 'Lobo Só', icon: 'wolf-howl', color: '#b9b4a6', how: 'Alcance a wave 15 como Sobrevivente solo', ok: a => best(a, 'solo') >= 15 },
  { id: 'estandarte', name: 'Mil Lanças', icon: 'rally-the-troops', color: '#355B91', how: 'Alcance a wave 20 como Comandante', ok: a => best(a, 'comandante') >= 20 },
  { id: 'caveira', name: 'Uma Vida', icon: 'death-skull', color: '#e8dfc9', how: 'Alcance a wave 15 no Hardcore', ok: a => best(a, 'hardcore') >= 15 },
  { id: 'pesadelo', name: 'Olho Aberto', icon: 'daemon-skull', color: '#ff8a5a', how: 'Alcance a wave 20 na Sobrevivência em Pesadelo ou Inferno', ok: a => best(a, 'sobrevivencia', 'pesadelo') >= 20 },
  { id: 'inferno', name: 'Filho do Fogo', icon: 'flame', color: '#ff4a3a', how: 'Alcance a wave 15 na Sobrevivência em Inferno', ok: a => best(a, 'sobrevivencia', 'inferno') >= 15 },
  { id: 'bestiario', name: 'Pena e Sangue', icon: 'open-book', color: '#398565', how: 'Complete o bestiário', ok: a => Object.keys(a.hall.foes).length >= 27 },
  { id: 'cem', name: 'Bastião Eterno', icon: 'laurel-crown', color: '#fff1cd', how: 'Alcance a wave 100', ok: a => a.stats.bestWave >= 100 },
]
export const crestOf = (a: Account) => CRESTS.find(c => c.id === a.crest && c.ok(a)) ?? CRESTS[0]!
