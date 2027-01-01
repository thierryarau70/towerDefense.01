import type { SfxId } from './events'
import type { MusicId } from './score'

/**
 * Mesa de mixagem: o que cada som vale, quem passa na frente e quem cede lugar. Só números e decisões, sem Howler, para poder ser testada.
 * `aviso` nunca é descartado; `golpe` é o que o herói faz; `massa` é tropa, torre e inimigo comum; `mundo` é obra, moeda e recompensa.
 */
export type Group = 'aviso' | 'interface' | 'golpe' | 'mundo' | 'massa'
export interface Sound { vol: number; vary: number; gap: number; group: Group }

const row = (group: Group, o: Partial<Record<SfxId, [number, number, number]>>) => Object.fromEntries(Object.entries(o).map(([id, [vol, vary, gap]]) => [id, { vol, vary, gap, group }]))
/** [volume, variação de tom, intervalo mínimo em ms]. Os volumes partem da força medida em cada arquivo (docs/SONS.md). */
export const SFX = {
  ...row('aviso', {
    chefe: [0.9, 0, 1000], wave: [0.75, 0, 1000], derrota: [0.6, 0, 1000], heroi_morte: [0.7, 0, 800], mau_agouro: [0.75, 0, 800], sino: [0.6, 0, 1500],
    rugido: [1, 0.05, 600], brado: [0.95, 0.04, 600], risada: [0.95, 0.04, 600], rugido_dragao: [1, 0.03, 600], rugido_pedra: [1, 0.03, 600],
    trava: [0.5, 0.02, 200], carga: [0.7, 0.05, 400], guarda: [0.65, 0.04, 400], quebra: [1, 0, 500], invocar: [0.6, 0.05, 500], canalizar: [0.65, 0, 600], queda: [0.85, 0.06, 250],
    perigo: [0.8, 0, 4000], elite: [0.7, 0, 3000], aviso: [0.42, 0, 1500], abatido: [0.9, 0, 2000],
  }),
  ...row('interface', {
    clique: [0.42, 0.05, 40], confirmar: [0.42, 0.02, 120], voltar: [0.28, 0.04, 90], compra: [0.42, 0.04, 120], erro: [0.65, 0, 160], pausar: [0.35, 0, 250], retomar: [0.5, 0, 250], carta: [0.42, 0.03, 100],
  }),
  ...row('golpe', {
    espada: [0.32, 0.14, 60], impacto: [0.36, 0.16, 55], maca: [0.26, 0.1, 60], maca_hit: [0.46, 0.1, 55], arco: [0.42, 0.07, 60], arco_forte: [0.58, 0.05, 120], arco_leque: [0.5, 0.06, 120],
    critico: [0.42, 0.08, 120], perfeita: [0.5, 0.03, 250], combo: [0.65, 0.03, 300], esquiva: [0.36, 0.1, 120], ferido: [0.55, 0.08, 420], passo: [0.13, 0.2, 190],
  }),
  ...row('mundo', {
    construir: [0.5, 0.06, 150], pronto: [0.4, 0.03, 200], evoluir: [0.5, 0.04, 180], reparo: [0.6, 0.08, 200], recruta: [0.42, 0.06, 180], destruir: [0.7, 0.1, 180], castelo: [0.7, 0, 1000],
    moeda: [0.3, 0.1, 70], item: [0.38, 0.04, 140], nivel: [0.65, 0, 400], promocao: [0.55, 0, 500], conquista: [0.6, 0, 600], reforco: [0.5, 0, 1000], evento: [0.45, 0, 800],
    vitoria: [0.5, 0, 1000], wave_fim: [0.5, 0, 1000], cura: [0.28, 0.06, 200], trombeta: [0.35, 0.03, 500], terremoto: [0.8, 0.06, 250],
    noite: [0.5, 0, 1000], amanhecer: [0.45, 0, 1000], coruja: [0.16, 0.08, 4000], sela: [0.4, 0.08, 200], martelo: [0.22, 0.14, 120],
  }),
  ...row('massa', {
    tropa_golpe: [0.16, 0.14, 70], tropa_baque: [0.24, 0.16, 70], escudo: [0.4, 0.12, 80], flecha: [0.26, 0.16, 60], flecha_hit: [0.24, 0.16, 70], besta: [0.3, 0.1, 70], catapulta: [0.55, 0.08, 120],
    canhao: [0.5, 0.1, 90], explosao: [0.55, 0.14, 90], fogo: [0.4, 0.12, 100], gelo: [0.4, 0.1, 110], raio: [0.36, 0.12, 110], magia: [0.34, 0.12, 80], cajado: [0.36, 0.1, 80],
    morte: [0.28, 0.2, 90], cavalo: [0.34, 0.1, 260], hit_pedra: [0.34, 0.14, 90], hit_madeira: [0.36, 0.14, 90],
    corte: [0.6, 0.06, 150], salto: [0.6, 0.06, 300], sopro: [0.85, 0.05, 500], asas: [0.5, 0.08, 350], chicote: [1, 0.05, 300], ossos: [0.5, 0.1, 300], sombra: [0.4, 0.08, 150],
  }),
} as Record<SfxId, Sound>

/** sons muito repetidos têm mais de uma gravação */
export const TAKES: Partial<Record<SfxId, number>> = { espada: 3, impacto: 3, flecha: 3, flecha_hit: 3, arco: 3, arco_leque: 2, besta: 3, cajado: 3, maca: 3, maca_hit: 3, escudo: 3, fogo: 3, morte: 3, passo: 3, martelo: 3, hit_pedra: 3, hit_madeira: 3, tropa_golpe: 3, tropa_baque: 3, ferido: 3, reparo: 2 }

/** anúncios que abaixam a música e a massa do combate por um instante (segundos) */
export const DUCK: Partial<Record<SfxId, number>> = { rugido: 2.6, brado: 1.6, risada: 2, rugido_dragao: 3, rugido_pedra: 2.4, quebra: 1.2, reforco: 1.8, sino: 2, chefe: 3, wave: 2, wave_fim: 2, castelo: 2.4, nivel: 1.4, vitoria: 2, conquista: 1.8, noite: 2.6, amanhecer: 2.2, mau_agouro: 2.2, evento: 1.6, heroi_morte: 2, terremoto: 1, perigo: 1, elite: 1.8 }
/** quanto sobra da música e da massa durante um anúncio */
export const DUCKED = { music: 0.35, mass: 0.55 }

/** vozes ao mesmo tempo por grupo; `each` limita cópias do mesmo som */
export const LIMIT: Record<Group, number> = { aviso: 6, interface: 4, golpe: 8, mundo: 7, massa: 12 }
const EACH: Record<Group, number> = { aviso: 2, interface: 3, golpe: 4, mundo: 3, massa: 3 }
export const TOTAL = 26
/** opção "menos sons intensos": a massa rareia e abaixa, os estrondos também; avisos e interface ficam como estão */
export const SOFT = { mass: 0.6, boom: 0.6, limit: 6, gap: 1.8 }
const BOOM: SfxId[] = ['terremoto', 'destruir', 'queda', 'explosao', 'canhao', 'rugido', 'rugido_dragao', 'rugido_pedra', 'brado']

export interface Voice { id: SfxId; v: number; at: number }
/** Decide se um som toca. Devolve `false` para descartar, `true` para tocar, ou a voz que deve calar para dar lugar. */
export function admit<T extends Voice>(live: readonly T[], id: SfxId, v: number, now: number, soft = false): boolean | T {
  const s = SFX[id]
  const gap = s.gap * (soft && s.group === 'massa' ? SOFT.gap : 1)
  let same = 0
  let peers = 0
  let quiet: T | null = null
  let mass: T | null = null
  for (const x of live) {
    const g = SFX[x.id].group
    if (x.id === id) {
      same++
      // o intervalo mínimo não deixa um som distante calar um bem mais perto
      if (now - x.at < gap && !(v > x.v * 2 && now - x.at > gap * 0.3)) return false
    }
    if (g === s.group) {
      peers++
      if (!quiet || x.v < quiet.v) quiet = x
    }
    if (g === 'massa' && (!mass || x.v < mass.v)) mass = x
  }
  if (same >= EACH[s.group]) return false
  const limit = soft && s.group === 'massa' ? SOFT.limit : LIMIT[s.group]
  if (peers >= limit) return s.group === 'aviso' || (quiet && v > quiet.v * 1.5) ? quiet! : false
  if (live.length >= TOTAL) return s.group === 'massa' ? false : mass ?? s.group === 'aviso'
  return true
}

/** Volume de um som conforme os ajustes, a distância e um anúncio em andamento. Avisos chegam de qualquer lugar do mapa. */
export function levelOf(id: SfxId, o: { sfx: number; ui: number; soft?: boolean; ducked?: boolean; dist?: number }) {
  const s = SFX[id]
  let v = s.vol * (s.group === 'interface' ? o.ui : o.sfx)
  if (o.dist) v *= Math.max(s.group === 'aviso' ? 0.75 : 0, 1 - Math.max(0, o.dist - 8) / 46)
  if (o.soft) {
    if (BOOM.includes(id)) v *= SOFT.boom
    else if (s.group === 'massa') v *= SOFT.mass
  }
  if (o.ducked && s.group === 'massa') v *= DUCKED.mass
  return v
}

/** Próxima gravação: sorteada, mas nunca a mesma duas vezes seguidas. */
export function nextTake(id: SfxId, last: number, rnd = Math.random) {
  const n = TAKES[id] ?? 1
  if (n < 2) return 1
  const k = 1 + Math.floor(rnd() * (last ? n - 1 : n))
  return last && k >= last ? k + 1 : k
}

/**
 * Volume de cada música, tirado da medição em LUFS: calmaria perto de -20, batalha -19 e chefe -17,5, antes do ajuste do jogador.
 * Assim a troca de faixa não dá salto, e a trilha fica abaixo dos avisos.
 */
export const MUSIC_VOL: Record<MusicId, number> = { menu: 0.46, campo: 0.37, preparo: 0.43, noite: 0.34, batalha: 0.56, assalto: 0.59, cerco: 0.53, chefe: 0.56, lenda: 0.49, ascensao: 0.54, fim: 0.32, gloria: 0.51, tema_brakk: 0.98, tema_corvo: 0.68, tema_ossario: 0.8, tema_galdor: 0.69, tema_darius: 0.77, tema_valthor: 0.59, tema_aetherion: 0.7 }
