import type { BufferGeometry } from 'three'
import type { BossId, ClassId, EnemyId, TroopId } from '../../data/types'
import { MeshBuilder } from '../MeshBuilder'
import type { GearLook } from './gear'
import type { EvoLook } from '../../data/evolutions'
import type { SpecId } from '../../data/specs'
import { catapult, dragon, golem, ram, rider, wolf } from './creatures'
import { attackStyle, humanoid, type HumanoidOpts } from './humanoid'

const AZUL = '#284a8c'
const AZUL2 = '#1f2f55'
const OURO = '#c79c40'
const RUBRO = '#8c1d26'
const RUBRO2 = '#4a1a1e'
const FERRO = '#6f6a6c'

export interface UnitModel { make: (b: MeshBuilder) => void; style: number; opts?: HumanoidOpts }
const hum = (o: HumanoidOpts): UnitModel => ({ make: b => humanoid(b, o), style: attackStyle(o.weapon), opts: o })

const ally = (o: Partial<HumanoidOpts> & Pick<HumanoidOpts, 'armor' | 'helm' | 'weapon' | 'shield'>) => hum({ cloth: AZUL, cloth2: AZUL2, trim: OURO, ...o })
const foe = (o: Partial<HumanoidOpts> & Pick<HumanoidOpts, 'armor' | 'helm' | 'weapon' | 'shield'>) => hum({ cloth: RUBRO, cloth2: RUBRO2, trim: '#8d6a35', metal: FERRO, leather: '#3c2a22', ...o })

export const TROOP_MODELS: Record<TroopId, UnitModel> = {
  recruta: ally({ armor: 1, helm: 'gorro', weapon: 'lanca', shield: 'redondo' }),
  espadachim: ally({ armor: 2, helm: 'elmo', weapon: 'espada', shield: 'kite' }),
  lanceiro: ally({ armor: 2, helm: 'chapeu', weapon: 'lanca', shield: 'torre' }),
  arqueiro: ally({ armor: 1, helm: 'capuz', weapon: 'arco', shield: 'nenhum', cloth2: '#3a5a8c' }),
  cavaleiro: ally({ armor: 3, helm: 'grande', weapon: 'espada', shield: 'kite', cape: AZUL, plume: AZUL, bulk: 1.08 }),
  berserker: ally({ armor: 0, helm: 'chifres', weapon: 'machadao', shield: 'nenhum', beard: '#8f4a24', bulk: 1.2, bare: true, fur: '#5b4634', cloth: AZUL2, cloth2: '#4a3a2a', leather: '#4a2f1c' }),
  montado: {
    make: b => rider(b, { coat: '#6d4a30', mane: '#2d1d12', cloth: AZUL, trim: OURO, armor: '#b6bdc8' },
      { cloth: AZUL, cloth2: AZUL2, trim: OURO, armor: 3, helm: 'grande', weapon: 'lanca', shield: 'kite', plume: '#f0e6cc' }),
    style: 3,
  },
  mago: ally({ armor: 0, helm: 'mago', weapon: 'cajado', shield: 'nenhum', robe: true, beard: '#e6e2da', weaponGlow: '#8fb4ff', cape: AZUL2 }),
  curandeiro: ally({ armor: 0, helm: 'mitra', weapon: 'cajado', shield: 'nenhum', robe: true, cloth: '#e9e2cf', cloth2: AZUL, weaponGlow: '#ffe79a' }),
  guarda: ally({ armor: 4, helm: 'alado', weapon: 'alabarda', shield: 'nenhum', metal: '#d8b65c', trim: '#fff0c4', cape: AZUL, bulk: 1.15, shoulders: 1.25 }),
  catapulta: { make: b => catapult(b, { wood: '#7b5533', cloth: AZUL, metal: '#8e949e' }), style: 0 },
  golem: { make: b => golem(b, { rock: '#8b887e', dark: '#6b6a64', glow: '#6fc3ff' }), style: 4 },
}

export const ENEMY_MODELS: Record<EnemyId, UnitModel> = {
  campones: foe({ armor: 0, helm: 'nenhum', weapon: 'forcado', shield: 'nenhum', cloth: '#7d4a33', cloth2: '#54402e' }),
  recruta_ini: foe({ armor: 1, helm: 'gorro', weapon: 'machado', shield: 'nenhum' }),
  espadachim_ini: foe({ armor: 2, helm: 'elmo', weapon: 'espada', shield: 'redondo' }),
  lanceiro_ini: foe({ armor: 2, helm: 'chapeu', weapon: 'lanca', shield: 'nenhum' }),
  arqueiro_ini: foe({ armor: 1, helm: 'capuz', weapon: 'arco', shield: 'nenhum' }),
  escudeiro: foe({ armor: 3, helm: 'grande', weapon: 'espada', shield: 'torre', eyes: '#ff5a3c', bulk: 1.08 }),
  cavalaria: {
    make: b => rider(b, { coat: '#2b2422', mane: '#120d0c', cloth: RUBRO, trim: '#8d6a35', armor: '#5d5a60' },
      { cloth: RUBRO, cloth2: RUBRO2, metal: FERRO, trim: '#8d6a35', armor: 3, helm: 'grande', weapon: 'lanca', shield: 'redondo', eyes: '#ff5a3c', plume: '#d8323f' }),
    style: 3,
  },
  assassino: foe({ armor: 1, helm: 'capuz', weapon: 'adagas', shield: 'nenhum', cloth: '#2c2430', cloth2: '#3a1f2a', leather: '#211a20', eyes: '#ff4a4a', cape: '#2a1a22', bulk: 0.92 }),
  barbaro: foe({ armor: 0, helm: 'chifres', weapon: 'machadao', shield: 'nenhum', beard: '#6b3218', bare: true, fur: '#3d2f26', cloth: '#5a1a1e', cloth2: '#3f3026', bulk: 1.25 }),
  mago_ini: foe({ armor: 0, helm: 'mago', weapon: 'cajado', shield: 'nenhum', robe: true, weaponGlow: '#ff7a2a', cape: RUBRO2, beard: '#2b2220' }),
  necromante: foe({ armor: 0, helm: 'caveira', weapon: 'cajado', shield: 'nenhum', robe: true, skin: '#9fb09a', cloth: '#2a2f2c', cloth2: '#1d2622', weaponGlow: '#58f0a8', eyes: '#58f0a8', cape: '#1a211e', trim: '#5f7a5e' }),
  esqueleto: foe({ armor: 0, helm: 'nenhum', weapon: 'espada', shield: 'redondo', skeleton: true, eyes: '#ff6a3a', beard: '#8b8268' }),
  orc: foe({ armor: 1, helm: 'nenhum', weapon: 'clava', shield: 'nenhum', skin: '#6f8f45', cloth: '#6a4a30', tusks: true, bulk: 1.32, hunch: 0.16, shoulders: 1.1, beard: '#1f1a16' }),
  troll: foe({ armor: 0, helm: 'nenhum', weapon: 'clava', shield: 'nenhum', skin: '#5f8a86', cloth: '#4a3a2a', cloth2: '#3a2d22', bare: true, tusks: true, bulk: 1.5, hunch: 0.32, beard: '#c4583a', weaponScale: 1.1 }),
  gigante: foe({ armor: 1, helm: 'chifres', weapon: 'clava', shield: 'nenhum', skin: '#b98a68', cloth: '#6b4a34', leather: '#4a3426', beard: '#5a3420', bulk: 1.42, shoulders: 1.2, weaponScale: 1.25 }),
  dragao: { make: b => dragon(b, { scale: '#8e2a2a', belly: '#d49a55', wing: '#b8442e', horn: '#2f2523', eye: '#ffd24a', size: 0.95 }), style: 0 },
  ariete: { make: b => ram(b, { wood: '#5d4028', roof: '#7a2027', metal: '#5f5d63' }), style: 0 },
  catapulta_ini: { make: b => catapult(b, { wood: '#4f3826', cloth: RUBRO, metal: '#5f5d63' }), style: 0 },
}

/** Elite ganha penacho, ombreiras e friso dourado; capitão, capa vermelha; lenda, metal e brilho próprios. */
export function rankModel(m: UnitModel, rank: number): UnitModel {
  const o = m.opts
  if (!o) return m
  const head = o.helm === 'gorro' || o.helm === 'chapeu' || o.helm === 'nenhum' ? 'elmo' : o.helm
  const base = { ...o, trim: '#f0cf72', shoulders: Math.max(o.shoulders ?? 0, 0.95), plume: '#f3e7c6' }
  if (rank === 3) return hum(o.robe ? { ...base, plume: undefined, cape: o.cape ?? AZUL } : { ...base, helm: head, armor: Math.max(2, o.armor) as 2 })
  const cap = { ...base, helm: o.robe ? o.helm : 'alado' as const, cape: '#8e1f26', emblem: '#ffd76a', bulk: (o.bulk ?? 1) * 1.06, armor: (o.robe ? o.armor : Math.max(3, o.armor)) as 3 }
  return hum(rank === 4 ? cap : { ...cap, metal: '#e9cf86', cape: '#e8dfc9', weaponGlow: '#ffd76a', shoulders: 1.25 })
}

/** Personagens de eventos e da base. */
export const EXTRA_MODELS: Record<string, UnitModel> = {
  goblin: foe({ armor: 1, helm: 'capuz', weapon: 'nenhuma', shield: 'nenhum', skin: '#7fb24a', cloth: '#7a5a2a', cloth2: '#4c3a22', trim: '#ffd45a', cape: '#c99a2e', bulk: 0.92, hunch: 0.3, eyes: '#ffe45a' }),
  lobo: { make: b => wolf(b, { coat: '#6a6258', dark: '#3c3832', belly: '#a89c88', eye: '#ffd24a' }), style: 0 },
  servo: foe({ armor: 0, helm: 'nenhum', weapon: 'espada', shield: 'redondo', skeleton: true, eyes: '#58f0a8', cloth: '#1f3a30', cloth2: '#16251f', trim: '#58c48a', weaponGlow: '#58f0a8' }),
  construtor: ally({ armor: 1, helm: 'chapeu', weapon: 'martelo', shield: 'nenhum', cloth: '#a8743a', cloth2: '#6b4a2c', beard: '#6b4426', bulk: 1.08, weaponScale: 0.72 }),
  aldeao: ally({ armor: 0, helm: 'gorro', weapon: 'nenhuma', shield: 'nenhum', cloth: '#7a5c38', cloth2: '#4c3a24', hair: '#4a3020', trim: '#8a6a3a' }),
  aldea: ally({ armor: 0, helm: 'capuz', weapon: 'nenhuma', shield: 'nenhum', cloth: '#398565', cloth2: '#2a5a46', robe: true, hair: '#8a5a2a', bulk: 0.92, trim: '#c9a45c' }),
  mercador: ally({ armor: 0, helm: 'mago', weapon: 'cajado', shield: 'nenhum', cloth: '#7a3a8c', cloth2: '#c9962e', beard: '#d8d2c4', robe: true, bulk: 1.12 }),
}

export const BOSS_MODELS: Record<BossId, UnitModel> = {
  brakk: foe({ armor: 3, helm: 'chifres', weapon: 'clava', shield: 'nenhum', skin: '#7f9e3e', cloth: '#4a2f1c', cloth2: '#33241a', fur: '#3a2c20', tusks: true, bulk: 1.45, hunch: 0.14, shoulders: 1.5, beard: '#2a211a', trim: '#c9a24a', cape: '#5a3a22', weaponScale: 1.2 }),
  corvo: foe({ armor: 4, helm: 'grande', weapon: 'montante', shield: 'nenhum', metal: '#33363f', cloth: '#23232b', cloth2: '#17171d', trim: '#8b93a8', eyes: '#9f7bff', cape: '#15151b', plume: '#101014', shoulders: 1.35, bulk: 1.12, weaponGlow: '#8a6cff' }),
  ossario: {
    make: (b) => {
      humanoid(b, { skeleton: true, cloth: '#5b1f24', cloth2: '#3a1518', armor: 0, helm: 'caveira', weapon: 'clava', shield: 'nenhum', eyes: '#ffb03a', bulk: 1.3, shoulders: 1.4, weaponScale: 1.2 })
      b.bone(0, [0, 0.8, 0])
      for (let i = 0; i < 9; i++) b.cyl(0.02, 0.03, 0.5, 4, { c: '#d9d0b2', p: [Math.sin(i * 0.7) * 0.32, 1.1 + (i % 3) * 0.16, -0.2 - (i % 2) * 0.08], r: [0.6, i, 0.5 - i * 0.15] })
    },
    style: 0,
  },
  mordrak: {
    make: (b) => {
      humanoid(b, { cloth: '#5a2018', cloth2: '#4a3020', skin: '#c08a62', bare: true, fur: '#5b4634', armor: 0, helm: 'chifres', weapon: 'machadao', shield: 'nenhum', beard: '#b5461f', bulk: 1.4, shoulders: 1.55, metal: '#8c6a4a', trim: '#e0a03a', cape: '#6b2a1c', weaponScale: 1.25, weaponGlow: '#ff8a3a', leather: '#4a2c1a' })
      b.bone(0, [0, 0.8, 0])
      // colar de presas
      for (let i = -3; i <= 3; i++) b.cyl(0, 0.035, 0.16, 4, { c: '#f0e4c4', p: [i * 0.055, 1.37 + Math.abs(i) * 0.022, 0.22], r: [Math.PI, 0, 0] })
    },
    style: 4,
  },
  galdor: {
    make: (b) => {
      humanoid(b, { cloth: '#7a6a50', cloth2: '#4f4434', skin: '#a99878', armor: 3, helm: 'grande', weapon: 'martelo', shield: 'nenhum', metal: '#80796b', trim: '#b08a4a', bulk: 1.55, shoulders: 1.2, eyes: '#ffc04a', weaponScale: 1.45, leather: '#3f3022' })
      b.bone(0, [0, 0.8, 0])
      // pedaços de muralha usados como armadura
      for (const s of [1, -1]) {
        b.box(0.46, 0.3, 0.44, { c: '#8f897b', p: [0.56 * s, 1.56, 0], r: [0, 0, -0.18 * s] })
        for (const z of [-0.14, 0.14]) b.box(0.16, 0.16, 0.13, { c: '#9d978a', p: [0.6 * s, 1.77, z], r: [0, 0, -0.18 * s] })
      }
      b.box(0.62, 0.7, 0.16, { c: '#857f72', p: [0, 1.15, -0.34] })
    },
    style: 4,
  },
  darius: foe({ armor: 4, helm: 'grande', weapon: 'alabarda', shield: 'nenhum', metal: '#aeb6c2', cloth: '#8c1c28', cloth2: '#3b1418', trim: '#e4c36a', cape: '#8c1c28', plume: '#d8323f', shoulders: 1.45, bulk: 1.2, eyes: '#7fd0ff', weaponScale: 1.1, weaponGlow: '#bfe6ff' }),
  valthor: foe({ armor: 0, helm: 'capuz', weapon: 'foice', shield: 'nenhum', robe: true, skin: '#c8d6c2', cloth: '#1c2a27', cloth2: '#13201d', trim: '#58d6a0', eyes: '#58ffb0', cape: '#10201b', shoulders: 1.3, metal: '#4a5a55', weaponGlow: '#5affb4', bulk: 1.05 }),
  ignarys: { make: b => dragon(b, { scale: '#6b1f16', belly: '#ff9a3a', wing: '#d8501e', horn: '#f0c46a', eye: '#fff06a', size: 1.35, crown: true }), style: 0 },
  aetherion: {
    make: (b) => {
      humanoid(b, { cloth: '#3a0f1c', cloth2: '#1c0a10', skin: '#d8c8c0', armor: 4, helm: 'coroa', weapon: 'montante', shield: 'nenhum', metal: '#2a2228', trim: '#ff8a3c', cape: '#7a1022', eyes: '#ff5a2a', emblem: '#ff7a2a', shoulders: 1.7, bulk: 1.22, weaponGlow: '#ff6a2a', weaponScale: 1.25, beard: '#e8e2da' })
      b.bone(25, [0, 0, 0])
      // auréola de lâminas de cinza
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2
        b.plate([[-0.05, 0], [0.05, 0], [0, 0.42]], 0.03, { c: '#ff6a2a', glow: 2, p: [Math.sin(a) * 0.55, 1.62 + Math.cos(a) * 0.55, -0.42], r: [0, 0, -a] })
      }
    },
    style: 4,
  },
}

/* ------------------------------------------------------------------ herói */

export interface HeroLook {
  cls: ClassId
  spec?: SpecId | null
  /** 0..4: evolui com o nível do herói */
  tier: number
  armorColor?: string
  helmTier: number
  capeColor?: string
  weaponGlow?: string
  shieldTier: number
  bootsTier: number
  gear?: GearLook
  hideHelm?: boolean
  /** evoluções escolhidas: 0 a 3 degraus, com a cara da última */
  evoTier?: number
  evo?: EvoLook
}

/** O modelo do herói é reconstruído quando ele sobe de patamar ou troca de equipamento. */
export function heroModel(l: HeroLook): UnitModel {
  const m = baseHero(l)
  const o = { ...m.opts!, ...(l.spec ? SPEC_LOOKS[l.spec](l, m.opts!) : {})} as HumanoidOpts
  if (l.evoTier) evolveLook(l, o)
  o.gear = l.gear
  // sem o capacete aparece o cabelo; o elmo de ossos do Necromante é o próprio rosto dele
  if (l.hideHelm && o.helm !== 'caveira') o.helm = 'nenhum'
  return hum(o)
}

/** Cada degrau cresce o corpo, as ombreiras e a arma; a lendária é dourada e brilha. */
function evolveLook(l: HeroLook, o: HumanoidOpts) {
  const t = l.evoTier!
  const e = l.evo ?? {}
  Object.assign(o, {
    cloth: e.cloth ?? o.cloth, cloth2: e.cloth2 ?? o.cloth2, cape: l.capeColor ?? e.cape ?? o.cape, plume: e.plume ?? o.plume, fur: e.fur ?? o.fur, emblem: e.emblem ?? o.emblem, helm: e.helm ?? o.helm,
    weaponGlow: l.weaponGlow ?? e.glow ?? o.weaponGlow, trim: t === 3 ? '#ffe08a' : t === 2 ? '#f0cf72' : o.trim,
    bulk: (o.bulk ?? 1) * (1 + 0.03 * t), shoulders: Math.max(0.6, o.shoulders ?? 0) * (1 + 0.1 * t), weaponScale: (o.weaponScale ?? 1) * (1 + 0.05 * t),
  })
}

/** O que cada caminho muda na silhueta. Cores de equipamento continuam valendo. */
const SPEC_LOOKS: Record<SpecId, (l: HeroLook, o: HumanoidOpts) => Partial<HumanoidOpts>> = {
  berserker: (l, o) => ({ armor: 0, bare: true, helm: 'chifres', weapon: 'machadao', shield: 'nenhum', fur: '#4a3a2e', beard: '#9a4a22', cloth: '#7a2420', cloth2: '#3c2a22', bulk: 1.22, shoulders: 1.2, cape: l.capeColor ?? '#5c1c1c', weaponScale: (o.weaponScale ?? 1) * 0.95 }),
  guardiao: () => ({ armor: 4, helm: 'grande', shield: 'torre', bulk: 1.2, shoulders: 1.55, cloth: '#2f4f7c', fur: undefined, plume: '#9fc0ff' }),
  comandante: l => ({ helm: 'alado', plume: '#c8342e', cape: l.capeColor ?? '#a3232a', cloth: '#8c1f28', cloth2: '#33261a', trim: '#f0cf72', fur: '#e8dcc0', emblem: '#f0cf72', shoulders: 1.3 }),
  elite: l => ({ helm: 'chapeu', cloth: '#4a5a34', cloth2: '#2c2f24', cape: l.capeColor ?? '#1f2a20', weaponScale: 1.22, weaponGlow: l.weaponGlow, armor: 1, shoulders: 0.9 }),
  cacador: l => ({ helm: 'capuz', fur: '#6b5440', cloth: '#6e4f30', cloth2: '#3c2c1e', cape: l.capeColor ?? '#4a3826', bulk: 1.08, beard: '#5a3a22', shoulders: 1.1 }),
  elemental: l => ({ helm: 'coroa', cloth: '#2c6a7a', cloth2: '#1c3a4a', cape: l.capeColor ?? '#1f5a6c', weaponGlow: l.weaponGlow ?? '#8ff0ff', emblem: '#8ff0ff', trim: '#bfe8f0' }),
  piromante: l => ({ cloth: '#8a2f1c', cloth2: '#3c1712', cape: l.capeColor ?? '#b5481e', helm: 'capuz', beard: '#c8502a', weaponGlow: l.weaponGlow ?? '#ff8a3a', emblem: '#ffb04a', trim: '#f0a040' }),
  criomante: l => ({ cloth: '#4f86b0', cloth2: '#24405c', cape: l.capeColor ?? '#cfe6f4', helm: 'coroa', fur: '#e6eef4', weaponGlow: l.weaponGlow ?? '#a8ecff', emblem: '#a8ecff', trim: '#dbeaf2', shoulders: 1.1 }),
  necromante: l => ({ cloth: '#24302a', cloth2: '#141c18', cape: l.capeColor ?? '#1a2420', helm: 'caveira', beard: undefined, skin: '#b9c2a8', eyes: '#6affb0', weapon: 'foice', weaponGlow: l.weaponGlow ?? '#58f0a8', emblem: '#58f0a8', trim: '#8a9a7a' }),
  inquisidor: l => ({ cloth: '#7a1c20', cloth2: '#2a1a14', cape: l.capeColor ?? '#5c1418', helm: 'chapeu', shield: 'nenhum', weapon: 'montante', weaponGlow: l.weaponGlow ?? '#ffe08a', trim: '#f0cf72' }),
  protetor: l => ({ armor: 4, helm: 'grande', shield: 'torre', bulk: 1.24, shoulders: 1.6, cloth: '#3f5f94', cloth2: '#22365a', cape: l.capeColor ?? '#dfe8f4', emblem: '#dff0ff' }),
  sacerdote: l => ({ armor: 1, robe: true, helm: 'mitra', shield: 'nenhum', weapon: 'cajado', cloth: '#f2ead6', cloth2: '#7f9a4a', cape: l.capeColor ?? '#a8c46a', shoulders: 0.5, weaponGlow: l.weaponGlow ?? '#eaffa0', bulk: 1 }),
}

function baseHero(l: HeroLook): UnitModel {
  const t = l.tier
  const gold = '#e4bd55'
  const metals = ['#8d939c', '#a7afbb', '#bcc5d2', '#d3dbe6', '#f0d890']
  const metal = l.armorColor ?? metals[Math.min(4, t)]!
  const armor = Math.min(4, Math.max(t, 1)) as HumanoidOpts['armor']
  const big = 1 + t * 0.12
  switch (l.cls) {
    case 'guerreiro':
      return hum({ cloth: '#264b94', cloth2: '#1e3058', trim: gold, metal, armor: Math.max(2, armor) as 2, helm: l.helmTier > 0 || t > 1 ? (t >= 3 ? 'alado' : 'grande') : 'elmo', weapon: 'espada', shield: l.shieldTier > 1 ? 'torre' : 'kite', cape: l.capeColor ?? (t >= 1 ? '#1f3f86' : undefined), fur: t >= 2 ? '#6b5a48' : undefined, plume: t >= 2 ? '#f3e7c6' : undefined, shoulders: big, weaponGlow: l.weaponGlow, weaponScale: 1.08 + t * 0.05, bulk: 1.06 })
    case 'arqueiro':
      return hum({ cloth: '#3a5c36', cloth2: '#263f2a', trim: gold, metal, leather: '#6a4526', armor: t >= 3 ? 2 : 1, helm: t >= 3 ? 'alado' : 'capuz', weapon: 'arco', shield: 'nenhum', cape: l.capeColor ?? '#2b4a30', shoulders: t >= 1 ? 0.7 + t * 0.1 : 0, weaponGlow: l.weaponGlow ?? (t >= 4 ? '#b8ff8a' : undefined), bulk: 0.97 })
    case 'mago':
      return hum({ cloth: '#47307c', cloth2: '#2f2058', trim: gold, metal, armor: 0, helm: t >= 3 ? 'coroa' : 'mago', weapon: 'cajado', shield: 'nenhum', robe: true, cape: l.capeColor ?? '#37246a', beard: '#ece6dc', shoulders: t >= 1 ? 0.6 + t * 0.15 : 0, weaponGlow: l.weaponGlow ?? ['#b07cff', '#b07cff', '#7cc4ff', '#ff9a5a', '#fff08a'][t], emblem: '#7cc4ff' })
    case 'paladino':
      return hum({ cloth: '#efe6d0', cloth2: '#8a6a2c', trim: gold, metal: l.armorColor ?? ['#a39a86', '#c4b894', '#dcc98e', '#ecd48a', '#fff0b8'][t], armor: Math.max(3, armor) as 3, helm: t >= 2 ? 'alado' : 'elmo', weapon: 'martelo', shield: l.shieldTier > 1 ? 'torre' : 'kite', cape: l.capeColor ?? '#b8902f', shoulders: big * 1.05, weaponGlow: l.weaponGlow ?? (t >= 3 ? '#fff0a8' : undefined), weaponScale: 1.02 + t * 0.05, bulk: 1.1, emblem: '#e4bd55' })
  }
}

export function buildUnit(m: UnitModel, hi: boolean | 'medio'): BufferGeometry {
  const b = new MeshBuilder(hi)
  m.make(b)
  return b.build()
}
