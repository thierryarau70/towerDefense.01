import type { ClassId, ProjectileKind, SkillSlot, StatMods } from './types'

export interface SkillDef {
  id: string
  slot: SkillSlot
  name: string
  desc: string
  icon: string
  cd: number
  mana: number
}

export interface HeroClassDef {
  id: ClassId
  name: string
  title: string
  desc: string
  icon: string
  color: string
  base: {
    hp: number; mana: number; manaRegen: number; dmg: number; armor: number; speed: number
    interval: number; range: number; regen: number; crit: number; leadership: number
  }
  growth: { hp: number; mana: number; dmg: number; armor: number; regen: number }
  attack: { kind: 'melee' | 'ranged'; arc?: number; projectile?: ProjectileKind; splash?: number; speed?: number }
  passive: string
  passiveMods?: StatMods
  skills: SkillDef[]
  /** atributos de 0 a 5 para a tela de heróis */
  ratings: { ataque: number; defesa: number; mobilidade: number; suporte: number }
}

export const HEROES: Record<ClassId, HeroClassDef> = {
  guerreiro: {
    id: 'guerreiro', name: 'Guerreiro', title: 'Lâmina da Muralha', icon: 'sword-brandish', color: '#4f7fd6',
    desc: 'Espada e escudo. Resiste na linha de frente e varre grupos inteiros com golpes em área.',
    base: { hp: 260, mana: 80, manaRegen: 3, dmg: 24, armor: 16, speed: 7.4, interval: 0.62, range: 3.1, regen: 2.2, crit: 0.05, leadership: 2 },
    growth: { hp: 24, mana: 3, dmg: 3.4, armor: 1.1, regen: 0.18 },
    attack: { kind: 'melee', arc: 2.3 },
    passive: 'Bastião: recebe 10% menos dano para cada três inimigos próximos (até 30%).',
    skills: [
      { id: 'investida', slot: 'q', name: 'Investida', desc: 'Avança com o escudo, ferindo e atordoando quem estiver no caminho.', icon: 'shield-bash', cd: 7, mana: 14 },
      { id: 'provocacao', slot: 'e', name: 'Provocação', desc: 'Obriga inimigos próximos a atacarem você e concede um escudo.', icon: 'shouting', cd: 13, mana: 18 },
      { id: 'grito', slot: 'c', name: 'Grito de Guerra', desc: 'Por 8 s, você e o exército causam 35% mais dano e se movem mais rápido.', icon: 'rally-the-troops', cd: 22, mana: 24 },
      { id: 'terremoto', slot: 'r', name: 'Terremoto', desc: 'Golpeia o chão em ondas sucessivas, atordoando uma grande área.', icon: 'earth-crack', cd: 32, mana: 36 },
    ],
    ratings: { ataque: 3, defesa: 5, mobilidade: 2, suporte: 3 },
  },
  arqueiro: {
    id: 'arqueiro', name: 'Arqueiro', title: 'Olho da Floresta', icon: 'bowman', color: '#5c9a4a',
    desc: 'Dispara em movimento, espalha armadilhas e castiga a horda à distância.',
    base: { hp: 170, mana: 90, manaRegen: 3.6, dmg: 21, armor: 7, speed: 8.6, interval: 0.52, range: 15, regen: 1.3, crit: 0.14, leadership: 1 },
    growth: { hp: 14, mana: 4, dmg: 3.3, armor: 0.6, regen: 0.1 },
    attack: { kind: 'ranged', projectile: 'flecha', speed: 34 },
    passive: 'Vento nas Costas: +14% de chance crítica e esquiva custa menos energia.',
    skills: [
      { id: 'perfurante', slot: 'q', name: 'Disparo Perfurante', desc: 'Uma flecha pesada que atravessa todos os inimigos em linha.', icon: 'arrow-wings', cd: 6, mana: 12 },
      { id: 'armadilha', slot: 'e', name: 'Armadilhas', desc: 'Lança três armadilhas que explodem e prendem inimigos.', icon: 'wolf-trap', cd: 11, mana: 16 },
      { id: 'leque', slot: 'c', name: 'Flechas Múltiplas', desc: 'Dispara um leque de onze flechas à sua frente.', icon: 'striking-arrows', cd: 9, mana: 18 },
      { id: 'chuva', slot: 'r', name: 'Chuva de Flechas', desc: 'Cobre uma grande área com flechas durante 4 s.', icon: 'arrows-shield', cd: 30, mana: 36 },
    ],
    ratings: { ataque: 4, defesa: 2, mobilidade: 5, suporte: 1 },
  },
  mago: {
    id: 'mago', name: 'Mago', title: 'Voz das Brasas', icon: 'wizard-staff', color: '#8a5cd6',
    desc: 'Magias elementais devastadoras em área. Frágil, porém imprevisível.',
    base: { hp: 150, mana: 150, manaRegen: 7, dmg: 26, armor: 5, speed: 7.5, interval: 0.78, range: 13.5, regen: 1.1, crit: 0.06, leadership: 1 },
    growth: { hp: 12, mana: 9, dmg: 4.1, armor: 0.5, regen: 0.09 },
    attack: { kind: 'ranged', projectile: 'arcano', splash: 1.9, speed: 24 },
    passive: 'Mente Arcana: habilidades causam 20% mais dano.',
    passiveMods: { skillPct: 20 },
    skills: [
      { id: 'bola_fogo', slot: 'q', name: 'Bola de Fogo', desc: 'Explode ao impacto e incendeia os atingidos.', icon: 'fireball', cd: 4.5, mana: 18 },
      { id: 'congelar', slot: 'e', name: 'Congelamento', desc: 'Uma onda de gelo congela inimigos ao redor.', icon: 'ice-spell-cast', cd: 12, mana: 26 },
      { id: 'teleporte', slot: 'c', name: 'Teletransporte', desc: 'Salta na direção da mira deixando uma explosão arcana.', icon: 'teleport', cd: 8, mana: 16 },
      { id: 'meteoros', slot: 'r', name: 'Meteoros', desc: 'Invoca uma tempestade de meteoros sobre a área alvo.', icon: 'meteor-impact', cd: 34, mana: 55 },
    ],
    ratings: { ataque: 5, defesa: 1, mobilidade: 3, suporte: 2 },
  },
  paladino: {
    id: 'paladino', name: 'Paladino', title: 'Juramento da Aurora', icon: 'winged-sword', color: '#d9b04a',
    desc: 'Martelo e escudo. Cura soldados, protege o grupo e devolve caídos à batalha.',
    base: { hp: 230, mana: 120, manaRegen: 5, dmg: 25, armor: 13, speed: 7, interval: 0.8, range: 3.1, regen: 2.6, crit: 0.05, leadership: 4 },
    growth: { hp: 20, mana: 6, dmg: 3.1, armor: 0.9, regen: 0.2 },
    attack: { kind: 'melee', arc: 2 },
    passive: 'Aura Defensiva: soldados próximos recebem 20% menos dano e se regeneram.',
    skills: [
      { id: 'luz', slot: 'q', name: 'Luz Sagrada', desc: 'Explosão de luz que fere inimigos e cura aliados.', icon: 'sun-radiations', cd: 7, mana: 20 },
      { id: 'protecao', slot: 'e', name: 'Proteção Coletiva', desc: 'Concede um escudo a todos os aliados próximos.', icon: 'shield-reflect', cd: 15, mana: 28 },
      { id: 'cura', slot: 'c', name: 'Bênção Curativa', desc: 'Cura intensa para o herói e soldados ao redor.', icon: 'healing', cd: 13, mana: 26 },
      { id: 'ressurreicao', slot: 'r', name: 'Ressurreição', desc: 'Revive até quatro soldados que tombaram há pouco tempo.', icon: 'angel-wings', cd: 60, mana: 60 },
    ],
    ratings: { ataque: 3, defesa: 4, mobilidade: 2, suporte: 5 },
  },
}
export const CLASS_IDS = Object.keys(HEROES) as ClassId[]
