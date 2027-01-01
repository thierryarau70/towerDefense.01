import type { ClassId, StatMods } from './types'
import type { SetId } from './equipment'

/** Caminho escolhido durante a partida. Muda uma regra, uma habilidade e, mais tarde, a suprema. */
export type SpecId = 'berserker' | 'guardiao' | 'comandante' | 'elite' | 'cacador' | 'elemental' | 'piromante' | 'criomante' | 'necromante' | 'inquisidor' | 'protetor' | 'sacerdote'
export const SPEC_LEVEL = 8
export const SPEC_ULT_LEVEL = 16

export interface SpecDef {
  id: SpecId; cls: ClassId; name: string; icon: string; color: string; motto: string
  mods?: StatMods
  passive: string
  skill: { id: string; text: string }
  ult: { id: string; text: string }
  /** cada peça vestida deste conjunto soma estes atributos */
  gear: { set: SetId; mods: StatMods; text: string }
  /** três cartas que só aparecem neste caminho: passiva, habilidade e suprema */
  cards: [name: string, desc: string, icon: string][]
}
const s = (d: SpecDef) => d
export const SPECS: Record<SpecId, SpecDef> = {
  berserker: s({
    id: 'berserker', cls: 'guerreiro', name: 'Berserker', icon: 'barbarian', color: '#c8452e', motto: 'Quanto mais perto da morte, mais perigoso.',
    passive: 'Quanto menor a sua vida, mais forte e rápido: até +60% de dano e +30% de velocidade de ataque.',
    skill: { id: 'investida', text: 'Eliminar um inimigo durante a Investida zera a recarga dela.' },
    ult: { id: 'terremoto', text: 'Depois do Terremoto, por 8 s, todo golpe atinge ao redor e recupera vida.' },
    gear: { set: 'corvo', mods: { lifesteal: 1.5, atkSpeedPct: 3 }, text: '+1,5% de roubo de vida e +3% de velocidade de ataque' },
    cards: [['Dor que Ensina', 'O bônus por vida perdida sobe mais 15% de dano', 'bleeding-heart'], ['Carga Sangrenta', 'A Investida causa 40% mais dano', 'charging-bull'], ['Frenesi', 'O frenesi do Terremoto dura mais 2 s', 'enrage']],
  }),
  guardiao: s({
    id: 'guardiao', cls: 'guerreiro', name: 'Guardião', icon: 'shield-opposition', color: '#5d86c9', motto: 'Nada passa por este escudo.',
    mods: { armor: 15, hpPct: 10 },
    passive: 'Bloquear gasta metade da energia e devolve ao atacante todo o dano do golpe. +15 de armadura e +10% de vida.',
    skill: { id: 'provocacao', text: 'A Provocação puxa os inimigos até você e dá escudo aos soldados próximos.' },
    ult: { id: 'terremoto', text: 'O Terremoto cobre você e o exército próximo com escudos e conserta as construções ao redor.' },
    gear: { set: 'leao', mods: { armor: 5, hp: 40 }, text: '+5 de armadura e +40 de vida' },
    cards: [['Escudo Espelhado', 'O bloqueio devolve mais 50% do dano', 'shield-reflect'], ['Chamado de Ferro', 'O escudo dado aos soldados aumenta em 10% da vida', 'magnet'], ['Fundação', 'Os escudos do Terremoto aumentam em 15% da vida', 'stone-wall']],
  }),
  comandante: s({
    id: 'comandante', cls: 'guerreiro', name: 'Comandante', icon: 'flying-flag', color: '#d8ae42', motto: 'O exército é a minha espada.',
    mods: { leadership: 4, armyHpPct: 10 },
    passive: 'Soldados a até 14 m causam 12% mais dano. +4 de liderança e +10% de vida do exército.',
    skill: { id: 'grito', text: 'O Grito de Guerra convoca três espadachins espectrais por 14 s.' },
    ult: { id: 'terremoto', text: 'O Terremoto vira Carga Geral: moral máxima e, por 10 s, exército mais rápido com 25% mais dano.' },
    gear: { set: 'leao', mods: { armyDmgPct: 4, leadership: 1 }, text: '+4% de dano do exército e +1 de liderança' },
    cards: [['Presença', 'O bônus dos soldados próximos sobe 6%', 'aura'], ['Velha Guarda', 'O Grito convoca mais um espadachim', 'three-friends'], ['Ordem de Ataque', 'A Carga Geral dá mais 12% de dano', 'rally-the-troops']],
  }),
  elite: s({
    id: 'elite', cls: 'arqueiro', name: 'Atirador de Elite', icon: 'target-arrows', color: '#8fb14a', motto: 'Uma respiração, uma flecha.',
    mods: { range: 2, crit: 5 },
    passive: 'Parado por 1 s, seus tiros causam 40% mais dano e atravessam um inimigo. +2 de alcance e +5% de crítico.',
    skill: { id: 'perfurante', text: 'O Disparo Perfurante fica 25% mais forte a cada inimigo atravessado.' },
    ult: { id: 'chuva', text: 'A Chuva de Flechas causa 30% mais dano e marca quem atinge: 20% mais dano de qualquer origem.' },
    gear: { set: 'corvo', mods: { critDmg: 10, crit: 1 }, text: '+10% de dano crítico e +1% de chance crítica' },
    cards: [['Mão Firme', 'O bônus parado sobe 15%', 'bullseye'], ['Ponta de Diamante', 'Cada inimigo atravessado soma mais 10%', 'heavy-arrow'], ['Céu Escuro', 'A Chuva de Flechas causa mais 20% de dano', 'arrows-shield']],
  }),
  cacador: s({
    id: 'cacador', cls: 'arqueiro', name: 'Caçador', icon: 'wolf-head', color: '#a07a44', motto: 'A floresta caça comigo.',
    mods: { movePct: 6 },
    passive: 'Um lobo luta ao seu lado e volta 14 s depois de cair. +6% de movimento.',
    skill: { id: 'armadilha', text: 'Quem cai nas Armadilhas sangra, fica marcado e sofre 50% mais dano delas.' },
    ult: { id: 'chuva', text: 'A Chuva de Flechas chama uma matilha de três lobos por 14 s.' },
    gear: { set: 'corvo', mods: { movePct: 2, dmgPct: 4 }, text: '+2% de movimento e +4% de dano' },
    cards: [['Alcateia', 'Mais um lobo ao seu lado', 'wolf-howl'], ['Dentes de Aço', 'As Armadilhas causam mais 25% de dano', 'wolf-trap'], ['Uivo', 'A matilha ganha mais um lobo', 'moon-claws']],
  }),
  elemental: s({
    id: 'elemental', cls: 'arqueiro', name: 'Arqueiro Elemental', icon: 'flaming-arrow', color: '#5fb6c9', motto: 'Fogo, gelo e raio na mesma aljava.',
    passive: 'Suas flechas alternam fogo, gelo e raio, cada uma com o seu efeito.',
    skill: { id: 'leque', text: 'As Flechas Múltiplas misturam os três elementos e causam 20% mais dano.' },
    ult: { id: 'chuva', text: 'A Chuva de Flechas incendeia o chão e chama seis raios.' },
    gear: { set: 'chama', mods: { dmgPct: 3, skillPct: 4 }, text: '+3% de dano e +4% de poder de habilidade' },
    cards: [['Têmpera', 'Os efeitos elementais ficam 50% mais fortes', 'fire-ray'], ['Aljava Prismática', 'As Flechas Múltiplas causam mais 20% de dano', 'striking-arrows'], ['Olho da Tormenta', 'A Chuva de Flechas chama mais dois raios', 'lightning-storm']],
  }),
  piromante: s({
    id: 'piromante', cls: 'mago', name: 'Piromante', icon: 'fire-flower', color: '#e8702a', motto: 'Que tudo arda.',
    mods: { skillPct: 10 },
    passive: 'Inimigos em chamas explodem ao morrer. +10% de poder de habilidade.',
    skill: { id: 'bola_fogo', text: 'A Bola de Fogo deixa o chão em chamas por 4 s.' },
    ult: { id: 'meteoros', text: 'Caem mais quatro meteoros, e cada um deixa o chão em chamas.' },
    gear: { set: 'chama', mods: { skillPct: 6 }, text: '+6% de poder de habilidade' },
    cards: [['Combustão', 'A explosão dos inimigos em chamas causa 40% mais dano', 'explosion-rays'], ['Brasa Viva', 'O chão em chamas dura mais 1 s e queima 25% mais', 'flame'], ['Chuva de Cinzas', 'Mais dois meteoros', 'burning-meteor']],
  }),
  criomante: s({
    id: 'criomante', cls: 'mago', name: 'Criomante', icon: 'ice-spell-cast', color: '#7cc4ee', motto: 'O inverno obedece.',
    mods: { armor: 8 },
    passive: 'Seus ataques atrasam o alvo, e inimigos lentos ou congelados sofrem 20% mais dano seu. +8 de armadura.',
    skill: { id: 'congelar', text: 'O Congelamento alcança 13 m e prende por mais 0,8 s.' },
    ult: { id: 'meteoros', text: 'Os Meteoros viram cometas de gelo que congelam por 1,2 s.' },
    gear: { set: 'aurora', mods: { mana: 15, manaRegen: 1 }, text: '+15 de mana e +1 de mana por segundo' },
    cards: [['Frio que Corta', 'O bônus contra inimigos lentos sobe 8%', 'snowflake-1'], ['Geada Longa', 'O Congelamento prende por mais 0,4 s', 'ice-cube'], ['Zero Absoluto', 'Os cometas congelam por mais 0,4 s', 'frozen-orb']],
  }),
  necromante: s({
    id: 'necromante', cls: 'mago', name: 'Necromante', icon: 'skull-staff', color: '#58c48a', motto: 'A horda também me serve.',
    passive: 'Inimigos que você elimina têm 18% de chance de se erguer como esqueletos seus por 20 s. Até cinco.',
    skill: { id: 'teleporte', text: 'O Teletransporte drena 3% da sua vida máxima de cada inimigo próximo da saída.' },
    ult: { id: 'meteoros', text: 'Cinco esqueletos se erguem da área dos Meteoros.' },
    gear: { set: 'corvo', mods: { skillPct: 4, lifesteal: 1 }, text: '+4% de poder de habilidade e +1% de roubo de vida' },
    cards: [['Coveiro', 'Mais 6% de chance de erguer e um esqueleto a mais', 'raise-skeleton'], ['Sifão', 'O Teletransporte drena mais 1,5% por inimigo', 'soul-vessel'], ['Cova Rasa', 'Mais dois esqueletos nos Meteoros', 'tombstone']],
  }),
  inquisidor: s({
    id: 'inquisidor', cls: 'paladino', name: 'Inquisidor', icon: 'holy-hand-grenade', color: '#e0c04a', motto: 'A luz não perdoa.',
    mods: { dmgPct: 10 },
    passive: 'Chefes, elites e mortos-vivos sofrem 25% mais dano seu. +10% de dano.',
    skill: { id: 'luz', text: 'A Luz Sagrada causa 40% mais dano e marca os inimigos: 20% mais dano de qualquer origem.' },
    ult: { id: 'ressurreicao', text: 'A Ressurreição também julga os inimigos a até 12 m. Funciona mesmo sem caídos.' },
    gear: { set: 'chama', mods: { dmgPct: 4 }, text: '+4% de dano' },
    cards: [['Fervor', 'O bônus contra chefes, elites e mortos-vivos sobe 10%', 'holy-symbol'], ['Luz Severa', 'A Luz Sagrada causa mais 20% de dano', 'sun-radiations'], ['Sentença', 'O julgamento causa 30% mais dano', 'hammer-drop']],
  }),
  protetor: s({
    id: 'protetor', cls: 'paladino', name: 'Protetor', icon: 'guards', color: '#8aa9d8', motto: 'Ninguém cai hoje.',
    mods: { armyHpPct: 12 },
    passive: 'A Aura Defensiva reduz 30% do dano dos soldados. Cada soldado próximo reduz 3% do seu, até 24%. +12% de vida do exército.',
    skill: { id: 'protecao', text: 'O escudo da Proteção Coletiva é 50% maior e conserta construções próximas.' },
    ult: { id: 'ressurreicao', text: 'Por 5 s depois da Ressurreição, nenhum aliado próximo pode cair. Funciona mesmo sem caídos.' },
    gear: { set: 'leao', mods: { armyHpPct: 5, armor: 3 }, text: '+5% de vida do exército e +3 de armadura' },
    cards: [['Ombro a Ombro', 'A Aura Defensiva reduz mais 5%', 'shield-opposition'], ['Égide', 'O escudo da Proteção Coletiva cresce mais 25%', 'shield'], ['Promessa Cumprida', 'A proteção contra a queda dura mais 1,5 s', 'heart-bottle']],
  }),
  sacerdote: s({
    id: 'sacerdote', cls: 'paladino', name: 'Sacerdote', icon: 'prayer', color: '#b8e08a', motto: 'Toda ferida fecha.',
    mods: { manaRegen: 2 },
    passive: 'A cada 2 s, cura 12% da vida do aliado mais ferido por perto. +2 de mana por segundo.',
    skill: { id: 'cura', text: 'A Bênção Curativa deixa um solo sagrado que cura 3% da vida por segundo durante 8 s.' },
    ult: { id: 'ressurreicao', text: 'A Ressurreição traz até oito soldados e recupera 12% do castelo.' },
    gear: { set: 'aurora', mods: { regen: 1.5, armyRegen: 1 }, text: '+1,5 de regeneração sua e +1 do exército' },
    cards: [['Vigília', 'A cura automática sobe 5%', 'health-increase'], ['Solo Bento', 'O solo sagrado dura mais 2 s', 'healing'], ['Multidão', 'A Ressurreição traz mais dois soldados', 'angel-wings']],
  }),
}
export const SPEC_IDS = Object.keys(SPECS) as SpecId[]
export const specsOf = (cls: ClassId) => SPEC_IDS.filter(i => SPECS[i].cls === cls).map(i => SPECS[i])
/** id da carta exclusiva: 0 passiva, 1 habilidade, 2 suprema */
export const specCard = (id: SpecId, i: 0 | 1 | 2) => `${id}_${i + 1}`
