import type { DamageType } from '../entities/Projectile'
import { STAT_LABELS } from './equipment'
import { HEROES } from './heroes'
import { SPECS, type SpecId } from './specs'
import type { ClassId, EffectKey, StatKey, StatMods } from './types'
import { EVO_CARDS, UPGRADES } from './upgrades'

/** Nível do herói em que cada evolução abre. A classe avançada e a mestre têm duas opções por caminho; a lendária, uma. */
export const EVO_LEVELS = [24, 40, 60] as const
export const EVO_NAMES = ['Classe avançada', 'Classe mestre', 'Classe lendária'] as const
/** Depois da lendária: a partir deste nível, e a cada `every`, o herói ascende e soma estes atributos, sem limite. */
export const ASCENSION = { from: 100, every: 50, mods: { dmgPct: 6, hpPct: 6 } as StatMods }
/** Duração da forma lendária, em segundos. */
export const FORM_TIME = 10

export type EvoAct =
  /** `mul` é fração do dano do herói. `at`: ao redor dele, no inimigo mais próximo ou em quem acabou de cair */
  | { k: 'explode'; at: 'heroi' | 'alvo' | 'morto'; r: number; mul: number; type: DamageType }
  | { k: 'raio'; n: number; mul: number }
  | { k: 'invoca'; look: null | 'lobo' | 'servo'; n: number; t: number; max: number }
  /** frações da vida máxima */
  | { k: 'escudo' | 'cura'; self?: number; army?: number; r?: number }
  | { k: 'marca' | 'congela'; r: number; t: number }
  | { k: 'chao'; r: number; t: number; mul: number }
  | { k: 'castelo'; v: number }
  | { k: 'mana' | 'recarga'; v: number }
  | { k: 'pressa'; r: number; t: number }

export interface EvoRule {
  /** ao usar a habilidade `id`, ao eliminar, ao ser ferido, ou a cada `cd` segundos com inimigo por perto */
  on: 'skill' | 'kill' | 'hurt' | 'time'
  id?: string
  cd: number
  do: EvoAct[]
}
export interface EvoForm { dmg: number; take?: number; haste?: number; army?: number; cd: number; do: EvoAct[] }
/** Só o que muda na silhueta; o resto vem do caminho e do equipamento. */
export interface EvoLook { cloth?: string; cloth2?: string; cape?: string; glow?: string; plume?: string; emblem?: string; fur?: string; helm?: 'chifres' | 'coroa' | 'alado' | 'grande' | 'capuz' | 'caveira' | 'mitra' | 'chapeu' }

export interface EvoDef {
  id: string; spec: SpecId; tier: 1 | 2 | 3; name: string; icon: string; motto: string
  mods: StatMods
  /** o mesmo efeito de uma carta, sem gastar carta */
  effect?: EffectKey
  /** vale como tantas cartas do caminho: passiva, habilidade e suprema */
  up?: [number, number, number]
  rules?: EvoRule[]
  /** só a lendária: o que acontece por dez segundos depois da suprema */
  form?: EvoForm
  look: EvoLook
}
const list: EvoDef[] = []
/** As cinco evoluções de um caminho: duas avançadas, duas mestres e a lendária. */
function tree(spec: SpecId, l: [Omit<EvoDef, 'spec' | 'tier'>, Omit<EvoDef, 'spec' | 'tier'>, Omit<EvoDef, 'spec' | 'tier'>, Omit<EvoDef, 'spec' | 'tier'>, Omit<EvoDef, 'spec' | 'tier'>]) {
  l.forEach((d, i) => list.push({ ...d, spec, tier: i < 2 ? 1 : i < 4 ? 2 : 3 }))
}

/* ---------------------------------------------------------------- guerreiro */
tree('berserker', [
  { id: 'ceifador_sangue', name: 'Ceifador de Sangue', icon: 'bloody-sword', motto: 'Cada corpo no chão é mais um fôlego.', mods: { dmgPct: 15, lifesteal: 4 }, effect: 'reap', look: { cloth: '#5c1014', cape: '#3a0c10', fur: '#2c1c1a' } },
  { id: 'barbaro_guerra', name: 'Bárbaro de Guerra', icon: 'barbarian', motto: 'Um giro, uma clareira.', mods: { hpPct: 15, atkSpeedPct: 12 }, effect: 'whirl', look: { cloth: '#6a4a22', cape: '#4a3218', fur: '#8a6a44' } },
  { id: 'carnificina', name: 'Senhor da Carnificina', icon: 'explosion-rays', motto: 'Ninguém cai sozinho.', mods: { dmgPct: 20 }, up: [2, 0, 0], rules: [{ on: 'kill', cd: 1.5, do: [{ k: 'explode', at: 'morto', r: 3.5, mul: 1.2, type: 'fisico' }] }], look: { cloth: '#8a1a1a', cape: '#2a0808', glow: '#ff5a3a', plume: '#c8342e' } },
  { id: 'furia_indomavel', name: 'Fúria Indomável', icon: 'enrage', motto: 'A dor só me acorda.', mods: { hpPct: 15, atkSpeedPct: 15 }, up: [0, 1, 2], rules: [{ on: 'hurt', cd: 6, do: [{ k: 'explode', at: 'heroi', r: 5, mul: 1.5, type: 'fisico' }, { k: 'cura', self: 0.08 }] }], look: { cloth: '#9a5a1c', cape: '#5c2c10', fur: '#c89a5a', glow: '#ffa040' } },
  { id: 'avatar_ira', name: 'Avatar da Ira', icon: 'evil-hand', motto: 'O campo de batalha tem um só dono.', mods: { dmgPct: 30, hpPct: 15 }, form: { dmg: 1.6, take: 0.75, haste: 1.3, cd: 1, do: [{ k: 'explode', at: 'heroi', r: 6, mul: 1, type: 'fogo' }] }, look: { cloth: '#b01c14', cloth2: '#200808', cape: '#ff5a1e', glow: '#ff3a1a', emblem: '#ff8a3a', fur: '#1a0c0a' } },
])
tree('guardiao', [
  { id: 'muralha_viva', name: 'Muralha Viva', icon: 'stone-wall', motto: 'Bata. Vai doer em você.', mods: { armor: 30, hpPct: 15 }, effect: 'thorns', look: { cloth: '#4a5058', cape: '#2c3038', plume: '#c8ccd4' } },
  { id: 'cavaleiro_runico', name: 'Cavaleiro Rúnico', icon: 'broadsword', motto: 'O aço também ataca.', mods: { armor: 15, dmgPct: 12 }, effect: 'steelwall', look: { cloth: '#2a5a8a', cape: '#1c3a6a', glow: '#8ac8ff', emblem: '#8ac8ff' } },
  { id: 'bastiao_eterno', name: 'Bastião Eterno', icon: 'guarded-tower', motto: 'Enquanto eu estiver de pé, todos estarão.', mods: { hpPct: 25 }, up: [1, 2, 0], rules: [{ on: 'time', cd: 8, do: [{ k: 'escudo', self: 0.15, army: 0.1, r: 12 }] }], look: { cloth: '#dfe4ec', cape: '#3a5a9a', plume: '#ffffff', emblem: '#f0cf72' } },
  { id: 'vingador_ferro', name: 'Vingador de Ferro', icon: 'hammer-drop', motto: 'Todo golpe volta maior.', mods: { dmgPct: 20, armor: 20 }, up: [2, 0, 0], rules: [{ on: 'hurt', cd: 4, do: [{ k: 'explode', at: 'heroi', r: 5, mul: 2, type: 'fisico' }] }], look: { cloth: '#3a3038', cape: '#7a1c20', plume: '#c8342e', glow: '#ffb060' } },
  { id: 'colosso_real', name: 'Colosso do Reino', icon: 'rock-golem', motto: 'A montanha levantou-se.', mods: { hpPct: 25, armor: 40 }, form: { dmg: 1.3, take: 0.5, cd: 1.5, do: [{ k: 'explode', at: 'heroi', r: 7, mul: 1.2, type: 'fisico' }, { k: 'marca', r: 10, t: 3 }] }, look: { cloth: '#c79a45', cloth2: '#3a2c14', cape: '#f0cf72', plume: '#fff0b8', glow: '#ffe08a', emblem: '#fff0b8' } },
])
tree('comandante', [
  { id: 'marechal', name: 'Marechal', icon: 'rally-the-troops', motto: 'Ombro com ombro, ninguém passa.', mods: { leadership: 6, armyDmgPct: 15 }, effect: 'brotherhood', look: { cloth: '#1f4a8a', cape: '#1a3a7a', plume: '#f0cf72' } },
  { id: 'espada_rei', name: 'Espada do Rei', icon: 'winged-sword', motto: 'A primeira lâmina da linha é a minha.', mods: { dmgPct: 18, armyHpPct: 10 }, effect: 'summon', look: { cloth: '#a82a30', cape: '#d8ae42', plume: '#ffffff' } },
  { id: 'mil_lancas', name: 'General das Mil Lanças', icon: 'minions', motto: 'Um grito meu, mil passos adiante.', mods: { armyDmgPct: 20, armyHpPct: 20 }, up: [2, 0, 1], rules: [{ on: 'time', cd: 10, do: [{ k: 'pressa', r: 16, t: 4 }, { k: 'cura', army: 0.08, r: 16 }] }], look: { cloth: '#1c2c5a', cape: '#a3232a', plume: '#c8342e', emblem: '#ffe08a' } },
  { id: 'senhor_guerra', name: 'Senhor da Guerra', icon: 'crossed-swords', motto: 'Meus mortos ainda marcham.', mods: { dmgPct: 20 }, up: [0, 2, 0], rules: [{ on: 'kill', cd: 4, do: [{ k: 'invoca', look: null, n: 1, t: 12, max: 6 }] }], look: { cloth: '#3a2026', cape: '#5c1014', glow: '#8fc8ff', fur: '#3a3030' } },
  { id: 'imperador', name: 'Imperador', icon: 'laurel-crown', motto: 'O reino inteiro luta comigo.', mods: { dmgPct: 15, armyHpPct: 20, leadership: 4 }, form: { dmg: 1.3, army: 1.5, cd: 3, do: [{ k: 'invoca', look: null, n: 2, t: 10, max: 10 }] }, look: { cloth: '#5a1c6a', cloth2: '#2a0c34', cape: '#8a2a9a', glow: '#ffe08a', emblem: '#ffe08a', fur: '#f4ecdc', plume: '#ffe08a' } },
])
/* ---------------------------------------------------------------- arqueiro */
tree('elite', [
  { id: 'olho_falcao', name: 'Olho de Falcão', icon: 'sheikah-eye', motto: 'Longe é só outro jeito de dizer perto.', mods: { range: 3, critDmg: 40 }, effect: 'sniper', look: { cloth: '#5a4a2c', cape: '#3a3020', plume: '#d8b070' } },
  { id: 'atirador_veloz', name: 'Atirador Veloz', icon: 'striking-arrows', motto: 'A terceira flecha sai antes da primeira chegar.', mods: { atkSpeedPct: 18, crit: 5 }, effect: 'ricochet', look: { cloth: '#2c6a5a', cape: '#1c4a40', plume: '#8ff0c8' } },
  { id: 'executor_silencioso', name: 'Executor Silencioso', icon: 'hood', motto: 'O próximo já foi escolhido.', mods: { critDmg: 60 }, up: [2, 0, 0], rules: [{ on: 'kill', cd: 1.5, do: [{ k: 'marca', r: 8, t: 4 }] }], look: { cloth: '#22262c', cloth2: '#14161a', cape: '#101216', glow: '#c8404a', helm: 'capuz' } },
  { id: 'tempestade_aco', name: 'Tempestade de Aço', icon: 'arrows-shield', motto: 'O céu também é meu arco.', mods: { atkSpeedPct: 20 }, up: [0, 2, 1], rules: [{ on: 'time', cd: 5, do: [{ k: 'explode', at: 'alvo', r: 4, mul: 1.6, type: 'fisico' }] }], look: { cloth: '#5a6a7a', cape: '#8a98a8', glow: '#dbe8f4', emblem: '#dbe8f4' } },
  { id: 'flecha_destino', name: 'Flecha do Destino', icon: 'target-arrows', motto: 'Já acertei. Só falta atirar.', mods: { dmgPct: 25, critDmg: 50 }, form: { dmg: 1.5, haste: 1.5, cd: 1, do: [{ k: 'explode', at: 'alvo', r: 4, mul: 1.5, type: 'sagrado' }] }, look: { cloth: '#e8dcb8', cloth2: '#6a5a34', cape: '#f0cf72', glow: '#fff0a8', emblem: '#fff0a8', helm: 'alado' } },
])
tree('cacador', [
  { id: 'senhor_matilhas', name: 'Senhor das Matilhas', icon: 'wolf-howl', motto: 'A mata inteira atende.', mods: { armyDmgPct: 10, movePct: 6 }, effect: 'beasts', look: { cloth: '#5c4a38', fur: '#9a8a78', cape: '#6a5a48' } },
  { id: 'espreitador', name: 'Espreitador', icon: 'wolf-trap', motto: 'O caminho deles já é meu.', mods: { dmgPct: 12, crit: 6 }, effect: 'trapper', look: { cloth: '#34442c', fur: '#3c4a30', cape: '#26341f' } },
  { id: 'alfa', name: 'Alfa', icon: 'wolf-head', motto: 'O bando cresce a cada caça.', mods: { hpPct: 12 }, up: [2, 0, 2], rules: [{ on: 'kill', cd: 4, do: [{ k: 'invoca', look: 'lobo', n: 1, t: 12, max: 4 }] }], look: { cloth: '#4a3020', fur: '#d8d0c4', cape: '#8a7a6a', helm: 'chifres' } },
  { id: 'sombra_mata', name: 'Sombra da Mata', icon: 'moon-claws', motto: 'Quando me virem, já terá sido.', mods: { critDmg: 40, movePct: 8 }, up: [0, 3, 0], rules: [{ on: 'skill', id: 'armadilha', cd: 0, do: [{ k: 'marca', r: 10, t: 6 }, { k: 'congela', r: 10, t: 1 }] }], look: { cloth: '#1c2c24', cloth2: '#101a14', cape: '#14241c', glow: '#6af0a0', fur: '#24342a' } },
  { id: 'fera_primordial', name: 'Fera Primordial', icon: 'bear-head', motto: 'Antes do homem, havia o dente.', mods: { dmgPct: 20, hpPct: 15, movePct: 8 }, form: { dmg: 1.5, haste: 1.3, army: 1.5, cd: 2, do: [{ k: 'invoca', look: 'lobo', n: 1, t: 10, max: 8 }] }, look: { cloth: '#7a3a1c', cloth2: '#2c1810', cape: '#f0b060', fur: '#f0e0c8', glow: '#ffb04a', helm: 'chifres', emblem: '#ffb04a' } },
])
tree('elemental', [
  { id: 'arco_tormentas', name: 'Arco das Tormentas', icon: 'lightning-storm', motto: 'O trovão vem depois da flecha.', mods: { atkSpeedPct: 12, skillPct: 10 }, effect: 'thunder', look: { cloth: '#2c3a7a', cape: '#24306a', glow: '#9fd8ff' } },
  { id: 'flecha_ignea', name: 'Flecha Ígnea', icon: 'flaming-arrow', motto: 'Uma faísca basta.', mods: { dmgPct: 15 }, effect: 'firespread', look: { cloth: '#8a3a1c', cape: '#6a2410', glow: '#ff9a4a' } },
  { id: 'senhor_raios', name: 'Senhor dos Raios', icon: 'lightning-arc', motto: 'Escolho onde a tempestade cai.', mods: { skillPct: 20 }, up: [1, 0, 3], rules: [{ on: 'time', cd: 4, do: [{ k: 'raio', n: 5, mul: 1.4 }] }], look: { cloth: '#1c2450', cape: '#4a6ae0', glow: '#c8e8ff', emblem: '#c8e8ff', helm: 'alado' } },
  { id: 'prisma_vivo', name: 'Prisma Vivo', icon: 'fire-ray', motto: 'Três cores, um alvo.', mods: { dmgPct: 18 }, up: [2, 2, 0], rules: [{ on: 'skill', id: 'leque', cd: 0, do: [{ k: 'congela', r: 9, t: 1 }, { k: 'explode', at: 'alvo', r: 4, mul: 2, type: 'fogo' }] }], look: { cloth: '#6a3a8a', cape: '#3a8a9a', glow: '#f0a0ff', emblem: '#ffd870' } },
  { id: 'arauto_elementos', name: 'Arauto dos Elementos', icon: 'magic-swirl', motto: 'Terra, fogo, gelo e céu respondem.', mods: { dmgPct: 15, skillPct: 25 }, form: { dmg: 1.5, haste: 1.2, cd: 1, do: [{ k: 'raio', n: 4, mul: 1 }, { k: 'explode', at: 'alvo', r: 4, mul: 1, type: 'fogo' }] }, look: { cloth: '#dff4ff', cloth2: '#2c6a8a', cape: '#5fd0e0', glow: '#ffffff', emblem: '#8ff0ff', plume: '#8ff0ff' } },
])
/* ---------------------------------------------------------------- mago */
tree('piromante', [
  { id: 'mestre_brasas', name: 'Mestre das Brasas', icon: 'flame', motto: 'O fogo sabe o caminho.', mods: { skillPct: 15 }, effect: 'firespread', look: { cloth: '#a8401c', cape: '#d8702a' } },
  { id: 'vulcanista', name: 'Vulcanista', icon: 'volcano', motto: 'Onde piso, arde.', mods: { dmgPct: 12, hpPct: 10 }, effect: 'scorch', look: { cloth: '#3c2420', cape: '#1e1210', glow: '#ff5a1e' } },
  { id: 'senhor_inferno', name: 'Senhor do Inferno', icon: 'burning-meteor', motto: 'O chão é só mais lenha.', mods: { skillPct: 25 }, up: [2, 1, 1], rules: [{ on: 'time', cd: 6, do: [{ k: 'chao', r: 4, t: 4, mul: 0.35 }] }], look: { cloth: '#5a0c0c', cape: '#ff4a14', glow: '#ff3a10', helm: 'chifres' } },
  { id: 'fenix_rubra', name: 'Fênix Rubra', icon: 'feathered-wing', motto: 'Já morri. Não gostei.', mods: { hpPct: 15 }, effect: 'phoenix', up: [0, 2, 0], rules: [{ on: 'hurt', cd: 6, do: [{ k: 'explode', at: 'heroi', r: 6, mul: 2, type: 'fogo' }, { k: 'cura', self: 0.05 }] }], look: { cloth: '#d8501c', cape: '#ffb04a', glow: '#ffd870', plume: '#ffb04a', helm: 'alado' } },
  { id: 'sol_encarnado', name: 'Sol Encarnado', icon: 'sun-radiations', motto: 'A noite acabou.', mods: { dmgPct: 15, skillPct: 30 }, form: { dmg: 1.5, take: 0.8, cd: 1, do: [{ k: 'explode', at: 'heroi', r: 8, mul: 0.9, type: 'fogo' }] }, look: { cloth: '#ffcf5a', cloth2: '#b0401c', cape: '#fff0a8', glow: '#fff4c0', emblem: '#ffffff', helm: 'coroa' } },
])
tree('criomante', [
  { id: 'tecelao_geada', name: 'Tecelão da Geada', icon: 'snowflake-1', motto: 'Cada passo, um inverno.', mods: { cdr: 6, skillPct: 8 }, effect: 'nova', look: { cloth: '#6a9ac4', cape: '#e8f4fc' } },
  { id: 'lamina_glacial', name: 'Lâmina Glacial', icon: 'ice-cube', motto: 'O frio abre a ferida.', mods: { dmgPct: 15 }, effect: 'punish', look: { cloth: '#1c4a6a', cape: '#12304a', glow: '#8adfff' } },
  { id: 'arauto_inverno', name: 'Arauto do Inverno', icon: 'ice-spell-cast', motto: 'O silêncio chega primeiro.', mods: { armor: 15 }, effect: 'rime', up: [0, 2, 2], rules: [{ on: 'time', cd: 9, do: [{ k: 'congela', r: 10, t: 1 }] }], look: { cloth: '#dbeaf2', cape: '#8ab8d8', fur: '#ffffff', glow: '#dff6ff' } },
  { id: 'coracao_gelo', name: 'Coração de Gelo', icon: 'frozen-orb', motto: 'Quebram tão bonito.', mods: { skillPct: 20, hpPct: 10 }, up: [2, 0, 0], rules: [{ on: 'kill', cd: 2, do: [{ k: 'explode', at: 'morto', r: 4, mul: 1.4, type: 'gelo' }] }], look: { cloth: '#24346a', cape: '#4a5ab0', glow: '#a8b8ff', emblem: '#a8b8ff' } },
  { id: 'rei_inverno', name: 'Rei do Inverno Eterno', icon: 'laurel-crown', motto: 'A primavera não foi convidada.', mods: { skillPct: 25, hpPct: 15 }, form: { dmg: 1.4, take: 0.7, cd: 2, do: [{ k: 'congela', r: 10, t: 0.8 }, { k: 'explode', at: 'heroi', r: 10, mul: 1, type: 'gelo' }] }, look: { cloth: '#f4fbff', cloth2: '#4a7aa0', cape: '#a8ecff', glow: '#ffffff', emblem: '#5ac8ff', fur: '#ffffff' } },
])
tree('necromante', [
  { id: 'ceifador_almas', name: 'Ceifador de Almas', icon: 'soul-vessel', motto: 'Nada se perde.', mods: { dmgPct: 12, lifesteal: 3 }, effect: 'reap', look: { cloth: '#1a1a24', cape: '#0e0e16', glow: '#a080ff' } },
  { id: 'mestre_ossos', name: 'Mestre dos Ossos', icon: 'raise-skeleton', motto: 'Todo soldado tem segundo turno.', mods: { armyDmgPct: 15, armyHpPct: 15 }, effect: 'undeadarmy', look: { cloth: '#4a4636', cape: '#6a6450', emblem: '#e8e0c8' } },
  { id: 'lich', name: 'Lich', icon: 'skull-staff', motto: 'Troquei o coração por algo melhor.', mods: { mana: 60, manaRegen: 3, skillPct: 10 }, up: [2, 0, 2], rules: [{ on: 'time', cd: 7, do: [{ k: 'invoca', look: 'servo', n: 1, t: 20, max: 8 }] }], look: { cloth: '#2c1c4a', cape: '#4a2c7a', glow: '#b07cff', emblem: '#b07cff' } },
  { id: 'devorador', name: 'Devorador de Almas', icon: 'evil-hand', motto: 'Ainda estou com fome.', mods: { skillPct: 20 }, up: [0, 3, 0], rules: [{ on: 'kill', cd: 3, do: [{ k: 'cura', self: 0.03 }, { k: 'mana', v: 10 }, { k: 'recarga', v: 0.5 }] }], look: { cloth: '#3a0c1c', cape: '#200810', glow: '#ff4a7a', emblem: '#ff4a7a' } },
  { id: 'senhor_morte', name: 'Senhor da Morte', icon: 'tombstone', motto: 'A última porta abre para dentro.', mods: { dmgPct: 15, skillPct: 15, armyDmgPct: 20 }, form: { dmg: 1.4, army: 1.5, cd: 2, do: [{ k: 'invoca', look: 'servo', n: 2, t: 12, max: 14 }] }, look: { cloth: '#0c0c10', cloth2: '#1c2c24', cape: '#1c4a34', glow: '#6affb0', emblem: '#6affb0', fur: '#e0e4d0' } },
])
/* ---------------------------------------------------------------- paladino */
tree('inquisidor', [
  { id: 'cacador_demonios', name: 'Caçador de Demônios', icon: 'daemon-skull', motto: 'Quanto maior, mais alto o tombo.', mods: { dmgPct: 12 }, effect: 'giantslayer', look: { cloth: '#3a1418', cape: '#1c0c10', glow: '#ffb04a' } },
  { id: 'chama_purificadora', name: 'Chama Purificadora', icon: 'holy-hand-grenade', motto: 'A luz também queima.', mods: { skillPct: 12 }, effect: 'smite', look: { cloth: '#c8502a', cape: '#f0a040', glow: '#ffd870' } },
  { id: 'grande_inquisidor', name: 'Grande Inquisidor', icon: 'holy-symbol', motto: 'O veredito já foi lido.', mods: { dmgPct: 20 }, up: [2, 0, 1], rules: [{ on: 'skill', id: 'luz', cd: 0, do: [{ k: 'explode', at: 'heroi', r: 8, mul: 2.5, type: 'sagrado' }] }], look: { cloth: '#f0e8d4', cape: '#a81c20', glow: '#fff0a8', emblem: '#a81c20' } },
  { id: 'punicao_divina', name: 'Punição Divina', icon: 'hammer-drop', motto: 'Olhe para cima.', mods: { skillPct: 18 }, up: [0, 2, 1], rules: [{ on: 'time', cd: 6, do: [{ k: 'explode', at: 'alvo', r: 4, mul: 2, type: 'sagrado' }] }], look: { cloth: '#8a6a1c', cape: '#5a4210', glow: '#ffe08a', emblem: '#ffe08a', helm: 'grande' } },
  { id: 'juizo_final', name: 'Juízo Final', icon: 'sun-radiations', motto: 'Todos serão ouvidos. Nenhum será poupado.', mods: { dmgPct: 25, critDmg: 30 }, form: { dmg: 1.6, cd: 1.2, do: [{ k: 'explode', at: 'alvo', r: 4, mul: 1.4, type: 'sagrado' }] }, look: { cloth: '#ffffff', cloth2: '#a81c20', cape: '#ffe08a', glow: '#ffffff', emblem: '#ffcf5a', helm: 'alado', plume: '#ffffff' } },
])
tree('protetor', [
  { id: 'escudo_reino', name: 'Escudo do Reino', icon: 'shield', motto: 'O castelo respira comigo.', mods: { armor: 20, castleHpPct: 15 }, effect: 'shield', look: { cloth: '#264b94', cape: '#1e3a7a', emblem: '#f0cf72' } },
  { id: 'sentinela_luz', name: 'Sentinela da Luz', icon: 'guards', motto: 'Quase cair não é cair.', mods: { dmgPct: 12, hpPct: 12 }, effect: 'guard', look: { cloth: '#e8dcb8', cape: '#c8a84a', glow: '#fff0a8' } },
  { id: 'guardiao_sagrado', name: 'Guardião Sagrado', icon: 'shield-opposition', motto: 'Meu escudo tem o tamanho de todos.', mods: { armyHpPct: 25 }, up: [2, 2, 0], rules: [{ on: 'time', cd: 8, do: [{ k: 'escudo', self: 0.12, army: 0.15, r: 14 }] }], look: { cloth: '#dfe8f4', cape: '#8ab0e8', emblem: '#5a8ad8', plume: '#ffffff' } },
  { id: 'martelo_ordem', name: 'Martelo da Ordem', icon: 'hammer-drop', motto: 'Proteger também é acabar com a luta.', mods: { dmgPct: 20, armor: 15 }, up: [0, 1, 2], rules: [{ on: 'hurt', cd: 5, do: [{ k: 'explode', at: 'heroi', r: 5, mul: 2, type: 'sagrado' }, { k: 'marca', r: 5, t: 4 }] }], look: { cloth: '#2c3448', cape: '#c8a84a', glow: '#ffe08a' } },
  { id: 'egide_viva', name: 'Égide Viva', icon: 'angel-wings', motto: 'Hoje, não.', mods: { hpPct: 25, armyHpPct: 20, castleHpPct: 15 }, form: { dmg: 1.2, take: 0.45, army: 1.3, cd: 2, do: [{ k: 'escudo', army: 0.15, r: 16 }, { k: 'castelo', v: 0.02 }] }, look: { cloth: '#f4fbff', cloth2: '#5a8ad8', cape: '#bfe0ff', glow: '#dff0ff', emblem: '#ffffff', helm: 'alado', plume: '#bfe0ff' } },
])
tree('sacerdote', [
  { id: 'bispo_aurora', name: 'Bispo da Aurora', icon: 'prayer', motto: 'A bênção fica na pele.', mods: { armyRegen: 3, manaRegen: 2 }, effect: 'bless', look: { cloth: '#f0d8a0', cape: '#e8a84a', emblem: '#fff0b8' } },
  { id: 'monge_guerreiro', name: 'Monge Guerreiro', icon: 'strong', motto: 'Fé nas mãos.', mods: { dmgPct: 18, atkSpeedPct: 12 }, effect: 'zeal', look: { cloth: '#a8642a', cloth2: '#4a2c14', cape: '#7a4418' } },
  { id: 'sumo_sacerdote', name: 'Sumo Sacerdote', icon: 'healing', motto: 'Nenhuma ferida dura até o pôr do sol.', mods: { armyHpPct: 20 }, up: [3, 1, 0], rules: [{ on: 'time', cd: 6, do: [{ k: 'cura', self: 0.04, army: 0.08, r: 14 }] }], look: { cloth: '#ffffff', cape: '#7ac46a', glow: '#c8ffa0', emblem: '#7ac46a' } },
  { id: 'arcanjo', name: 'Arcanjo', icon: 'angel-wings', motto: 'A misericórdia tem fio.', mods: { skillPct: 20 }, effect: 'pillars', up: [0, 2, 2], rules: [{ on: 'skill', id: 'cura', cd: 0, do: [{ k: 'explode', at: 'heroi', r: 9, mul: 3, type: 'sagrado' }] }], look: { cloth: '#dfe8ff', cape: '#ffffff', glow: '#ffffff', helm: 'alado', plume: '#ffffff' } },
  { id: 'santo_vivo', name: 'Santo Vivo', icon: 'holy-symbol', motto: 'Onde estou, a guerra hesita.', mods: { hpPct: 20, skillPct: 20, armyHpPct: 15 }, form: { dmg: 1.3, take: 0.6, cd: 1, do: [{ k: 'cura', self: 0.04, army: 0.06, r: 16 }, { k: 'explode', at: 'heroi', r: 8, mul: 0.8, type: 'sagrado' }] }, look: { cloth: '#fff8dc', cloth2: '#c8a84a', cape: '#eaffa0', glow: '#ffffff', emblem: '#ffd870', helm: 'coroa' } },
])

export const EVOLUTIONS = list
export const EVO_MAP: Record<string, EvoDef> = Object.fromEntries(list.map(e => [e.id, e]))
export const evosOf = (spec: SpecId, tier?: number) => list.filter(e => e.spec === spec && (!tier || e.tier === tier))
export const evosOfClass = (cls: ClassId) => list.filter(e => SPECS[e.spec].cls === cls)

/* ---------------------------------------------------------------- textos: saem dos números, para nunca dizer outra coisa */

const num = (v: number) => String(Math.round(v * 100) / 100).replace('.', ',')
const pct = (v: number) => `${num(v * 100)}%`
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0] ?? '')
const low = (s: string) => s[0]!.toLowerCase() + s.slice(1)
const OF: Partial<Record<DamageType, string>> = { fogo: ' de fogo', gelo: ' de gelo', sagrado: ' de luz' }
const WHO = { lobo: ['um lobo', 'lobos'], servo: ['um esqueleto', 'esqueletos'], tropa: ['um espadachim espectral', 'espadachins espectrais'] }
const both = (a: { self?: number; army?: number; r?: number }, verb: string) => [a.self && `você ${verb} ${pct(a.self)} da vida`, a.army && `os soldados a até ${a.r} m ${verb === 'recupera' ? 'recuperam' : 'ganham escudo de'} ${pct(a.army)}${a.self && verb === 'recupera' ? '' : ' da vida'}`].filter(Boolean).join(' e ')

function actText(a: EvoAct): string {
  switch (a.k) {
    case 'explode': return `uma explosão${OF[a.type] ?? ''} causa ${pct(a.mul)} do seu dano ${a.at === 'heroi' ? `a até ${num(a.r)} m de você` : a.at === 'alvo' ? `no inimigo mais próximo e a até ${num(a.r)} m dele` : `a até ${num(a.r)} m do corpo`}`
    case 'raio': return `um raio salta por até ${a.n} inimigos com ${pct(a.mul)} do seu dano`
    case 'invoca': { const q = WHO[a.look ?? 'tropa']; return `${a.n > 1 ? `${a.n} ${q[1]} lutam` : `${q[0]} luta`} por você durante ${a.t} s (até ${a.max})` }
    case 'escudo': return both(a, 'ganha escudo de')
    case 'cura': return both(a, 'recupera')
    case 'marca': return `inimigos a até ${a.r} m ficam marcados por ${num(a.t)} s e sofrem 20% mais dano`
    case 'congela': return `inimigos a até ${a.r} m congelam por ${num(a.t)} s`
    case 'chao': return `o chão sob o inimigo mais próximo queima por ${a.t} s`
    case 'castelo': return `as construções a até 16 m e o castelo recuperam ${pct(a.v)} da vida`
    case 'mana': return `você recupera ${a.v} de mana`
    case 'recarga': return `suas recargas caem ${num(a.v)} s`
    case 'pressa': return `os soldados a até ${a.r} m aceleram por ${a.t} s`
  }
}
const skillName = (d: EvoDef, id: string) => HEROES[SPECS[d.spec].cls].skills.find(s => s.id === id)!.name
function ruleText(d: EvoDef, r: EvoRule) {
  const l = and(r.do.map(actText))
  if (r.on === 'skill') return `Ao usar ${skillName(d, r.id!)}, ${l}.`
  if (r.on === 'time') return `A cada ${num(r.cd)} s em combate, ${l}.`
  return `${r.on === 'kill' ? 'Ao eliminar um inimigo' : 'Ao ser ferido'}, ${l}. No máximo uma vez a cada ${num(r.cd)} s.`
}
export const modsText = (m: StatMods) => and((Object.keys(m) as StatKey[]).map(k => `+${num(m[k]!)}${STAT_LABELS[k].pct ? '%' : ''} de ${low(STAT_LABELS[k].name)}`))

/** Tudo o que a evolução faz, uma frase por item. */
export function evoText(d: EvoDef): { title: string; text: string }[] {
  const s = SPECS[d.spec]
  const out = [{ title: 'Atributos', text: `${modsText(d.mods)}.` }]
  const card = d.effect && [...UPGRADES, ...EVO_CARDS].find(u => u.effect === d.effect)
  if (card) out.push({ title: card.name, text: `${card.desc}.` })
  d.up?.forEach((n, i) => { if (n) out.push({ title: s.cards[i]![0], text: `Vale ${n === 1 ? 'uma carta' : `${n} cartas`}: ${low(s.cards[i]![1])}.` }) })
  for (const r of d.rules ?? []) out.push({ title: 'Poder novo', text: ruleText(d, r) })
  if (d.form) {
    const f = d.form
    const does = and([`causa ${pct(f.dmg - 1)} mais dano`, ...(f.take ? [`sofre ${pct(1 - f.take)} menos`] : []), ...(f.haste ? [`ataca ${pct(f.haste - 1)} mais rápido`] : [])])
    out.push({ title: 'Forma lendária', text: `Depois de usar ${skillName(d, s.ult.id)}, por ${FORM_TIME} s você ${does}${f.army ? `, e o exército causa ${pct(f.army - 1)} mais dano` : ''}. A cada ${num(f.cd)} s, ${and(f.do.map(actText))}.` })
  }
  return out
}
