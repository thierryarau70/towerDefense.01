import { specCard, SPECS, type SpecId } from './specs'
import type { ClassId, EffectKey, Rarity, StatMods } from './types'

export const RARITIES: Record<Rarity, { name: string; color: string; weight: number; mult: number }> = {
  comum: { name: 'Comum', color: '#b9b4a6', weight: 46, mult: 1 },
  incomum: { name: 'Incomum', color: '#6fbf5a', weight: 28, mult: 1.35 },
  raro: { name: 'Raro', color: '#5b9bea', weight: 15, mult: 1.8 },
  epico: { name: 'Épico', color: '#b06be8', weight: 7.5, mult: 2.5 },
  lendario: { name: 'Lendário', color: '#f0b93a', weight: 2.8, mult: 3.4 },
  mitico: { name: 'Mítico', color: '#ec4b4b', weight: 0.7, mult: 4.6 },
}
export const RARITY_ORDER: Rarity[] = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico']

export interface UpgradeDef {
  id: string
  name: string
  desc: string
  icon: string
  rarity: Rarity
  max: number
  mods?: StatMods
  effect?: EffectKey
  instant?: 'soldado' | 'soldados3' | 'ouro' | 'cura' | 'reparo' | 'cavaleiros' | 'golem'
  classes?: ClassId[]
  /** só aparece para quem escolheu este caminho */
  spec?: SpecId
  /** ramo de evolução: aparece com `EVO_NEED` cópias da carta base e exclui os irmãos */
  evo?: string
}
const u = (d: UpgradeDef) => d

export const UPGRADES: UpgradeDef[] = [
  // comuns
  u({ id: 'forca', name: 'Braço Firme', desc: '+15% de dano do herói', icon: 'biceps', rarity: 'comum', max: 8, mods: { dmgPct: 15 } }),
  u({ id: 'ritmo', name: 'Ritmo de Batalha', desc: '+10% de velocidade de ataque', icon: 'sprint', rarity: 'comum', max: 8, mods: { atkSpeedPct: 10 } }),
  u({ id: 'vigor', name: 'Vigor', desc: '+100 pontos de vida', icon: 'heart-plus', rarity: 'comum', max: 10, mods: { hp: 100 } }),
  u({ id: 'recrutas', name: 'Alistamento', desc: 'Um soldado se junta a você agora', icon: 'minions', rarity: 'comum', max: 20, instant: 'soldado' }),
  u({ id: 'passos', name: 'Passos Leves', desc: '+8% de velocidade de movimento', icon: 'wingfoot', rarity: 'comum', max: 5, mods: { movePct: 8 } }),
  u({ id: 'couro', name: 'Placas Extras', desc: '+8 de armadura', icon: 'breastplate', rarity: 'comum', max: 8, mods: { armor: 8 } }),
  u({ id: 'bolsa', name: 'Bolsa Pesada', desc: 'Receba ouro imediato conforme a wave', icon: 'coins', rarity: 'comum', max: 99, instant: 'ouro' }),
  u({ id: 'pedreiros', name: 'Mutirão', desc: 'Repara 35% do castelo e das construções', icon: 'hammer-nails', rarity: 'comum', max: 99, instant: 'reparo' }),
  u({ id: 'foco', name: 'Foco Arcano', desc: '+30 de mana e +1,5 de mana por segundo', icon: 'sparkles', rarity: 'comum', max: 6, mods: { mana: 30, manaRegen: 1.5 } }),
  u({ id: 'pocao', name: 'Frasco Rubro', desc: 'Recupera toda a vida e +40 pontos de vida', icon: 'health-potion', rarity: 'comum', max: 12, mods: { hp: 40 }, instant: 'cura' }),
  u({ id: 'sabio', name: 'Diário de Guerra', desc: '+12% de experiência', icon: 'spell-book', rarity: 'comum', max: 5, mods: { xpPct: 12 } }),
  u({ id: 'provisoes', name: 'Provisões', desc: '+20% de madeira, pedra e cristais', icon: 'wood-pile', rarity: 'comum', max: 5, mods: { resourcePct: 20 } }),
  u({ id: 'marcha', name: 'Marcha Forçada', desc: 'Exército 10% mais rápido e +2 de regeneração', icon: 'boot-stomp', rarity: 'comum', max: 5, mods: { armySpeedPct: 10, armyRegen: 2 } }),
  u({ id: 'muralhas', name: 'Alicerce Profundo', desc: '+15% de vida do castelo', icon: 'stone-tower', rarity: 'comum', max: 6, mods: { castleHpPct: 15 } }),
  // incomuns
  u({ id: 'arsenal', name: 'Disciplina Marcial', desc: '+18% de dano das habilidades', icon: 'magic-swirl', rarity: 'incomum', max: 6, mods: { skillPct: 18 } }),
  u({ id: 'sorte', name: 'Trevo da Sorte', desc: 'Cartas e itens raros aparecem mais', icon: 'clover', rarity: 'incomum', max: 4, mods: { luck: 2 } }),
  u({ id: 'engenho', name: 'Mestre de Obras', desc: 'Construções e evoluções 6% mais baratas', icon: 'trowel', rarity: 'incomum', max: 5, mods: { buildDiscount: 6 } }),
  u({ id: 'broqueis', name: 'Broquéis da Guarda', desc: '+8 de armadura do exército', icon: 'round-shield', rarity: 'incomum', max: 6, mods: { armyArmor: 8 } }),
  u({ id: 'tita', name: 'Sangue de Titã', desc: '+12% de vida e +3 de regeneração', icon: 'mighty-force', rarity: 'incomum', max: 6, mods: { hpPct: 12, regen: 3 } }),
  u({ id: 'abertura', name: 'Primeiro Golpe', desc: '+40% de dano em inimigos com a vida quase cheia', icon: 'bullseye', rarity: 'incomum', max: 4, effect: 'opener' }),
  u({ id: 'remendo', name: 'Pedra Viva', desc: 'Construções recuperam 0,4% da vida por segundo', icon: 'stone-block', rarity: 'incomum', max: 4, effect: 'mend' }),
  u({ id: 'muralha_humana', name: 'Muralha Humana', desc: '+10% de vida e +14 de armadura', icon: 'vibrating-shield', rarity: 'incomum', max: 5, mods: { hpPct: 10, armor: 14 }, classes: ['guerreiro', 'paladino'] }),
  u({ id: 'aguia', name: 'Olhos de Águia', desc: '+2 de alcance e +6% de chance crítica', icon: 'arrow-scope', rarity: 'incomum', max: 4, mods: { range: 2, crit: 6 }, classes: ['arqueiro'] }),
  u({ id: 'grimorio', name: 'Grimório Proibido', desc: '+30% de dano das habilidades e +40 de mana', icon: 'fire-ray', rarity: 'incomum', max: 5, mods: { skillPct: 30, mana: 40 }, classes: ['mago'] }),
  u({ id: 'olho', name: 'Olho Clínico', desc: '+8% de chance crítica', icon: 'sheikah-eye', rarity: 'incomum', max: 6, mods: { crit: 8 } }),
  u({ id: 'vampiro', name: 'Sede de Sangue', desc: '+5% de roubo de vida', icon: 'dripping-blade', rarity: 'incomum', max: 5, mods: { lifesteal: 5 } }),
  u({ id: 'lideranca', name: 'Voz de Comando', desc: '+2 no limite do exército', icon: 'rally-the-troops', rarity: 'incomum', max: 8, mods: { leadership: 2 } }),
  u({ id: 'tropa_dano', name: 'Aço Compartilhado', desc: '+14% de dano do exército', icon: 'crossed-swords', rarity: 'incomum', max: 8, mods: { armyDmgPct: 14 } }),
  u({ id: 'tropa_vida', name: 'Homens de Ferro', desc: '+16% de vida do exército', icon: 'guards', rarity: 'incomum', max: 8, mods: { armyHpPct: 16 } }),
  u({ id: 'torres', name: 'Mestre Artilheiro', desc: '+15% de dano das torres', icon: 'watchtower', rarity: 'incomum', max: 8, mods: { towerDmgPct: 15 } }),
  u({ id: 'cobica', name: 'Cobiça', desc: '+15% de ouro e coleta mais ampla', icon: 'two-coins', rarity: 'incomum', max: 5, mods: { goldPct: 15, pickup: 1.5 } }),
  u({ id: 'mente', name: 'Mente Ágil', desc: '10% de redução de recarga', icon: 'hourglass', rarity: 'incomum', max: 5, mods: { cdr: 10 } }),
  u({ id: 'gelo', name: 'Toque Gélido', desc: 'Seus ataques reduzem a velocidade do alvo', icon: 'snowflake-1', rarity: 'incomum', max: 3, effect: 'frost' }),
  u({ id: 'espinhos', name: 'Armadura de Espinhos', desc: 'Devolve 25% do dano corpo a corpo', icon: 'thorny-vine', rarity: 'incomum', max: 4, effect: 'thorns' }),
  // raras
  u({ id: 'flamejante', name: 'Arma Flamejante', desc: 'Ataques incendeiam por 3 s', icon: 'flame', rarity: 'raro', max: 4, effect: 'flame' }),
  u({ id: 'eletrico', name: 'Ataques Elétricos', desc: '25% de chance de um raio saltar para outro alvo', icon: 'lightning-arc', rarity: 'raro', max: 4, effect: 'shock' }),
  u({ id: 'veneno', name: 'Lâmina Envenenada', desc: 'Veneno acumulativo que ignora armadura', icon: 'poison-bottle', rarity: 'raro', max: 4, effect: 'poison' }),
  u({ id: 'flechas', name: 'Projéteis Adicionais', desc: '+1 projétil por ataque', icon: 'striking-arrows', rarity: 'raro', max: 4, effect: 'multishot', classes: ['arqueiro', 'mago'] }),
  u({ id: 'giro', name: 'Lâmina Giratória', desc: 'A cada 4 golpes, um ataque atinge tudo ao redor', icon: 'blade-bite', rarity: 'raro', max: 3, effect: 'whirl', classes: ['guerreiro', 'paladino'] }),
  u({ id: 'aura', name: 'Aura de Regeneração', desc: 'Você e soldados próximos se regeneram', icon: 'aura', rarity: 'raro', max: 4, effect: 'aura' }),
  u({ id: 'perfurar', name: 'Golpe Trespassante', desc: 'Ataques atravessam mais um inimigo', icon: 'spear-hook', rarity: 'raro', max: 4, effect: 'pierce' }),
  u({ id: 'cacador', name: 'Caçador de Recompensas', desc: 'Inimigos têm 8% de chance de soltar ouro triplo', icon: 'open-treasure-chest', rarity: 'raro', max: 3, effect: 'bounty' }),
  u({ id: 'esquiva', name: 'Esquiva Explosiva', desc: 'Esquivar fere e empurra inimigos próximos', icon: 'dodging', rarity: 'raro', max: 3, effect: 'dodgeblast' }),
  u({ id: 'fervor', name: 'Sangue Fervente', desc: 'Quanto menor sua vida, maior o dano: até +50%', icon: 'bleeding-heart', rarity: 'raro', max: 3, effect: 'berserk' }),
  u({ id: 'colheita', name: 'Colheita de Almas', desc: 'Cada eliminação sua recupera 2% da vida e 3 de mana', icon: 'soul-vessel', rarity: 'raro', max: 4, effect: 'reap' }),
  u({ id: 'embalo', name: 'Embalo', desc: 'Eliminar um inimigo acelera seus ataques em 25% por 3 s', icon: 'running-ninja', rarity: 'raro', max: 3, effect: 'rush' }),
  u({ id: 'nova', name: 'Pulso Gélido', desc: 'A cada 8 s, uma onda de gelo fere e atrasa quem estiver perto', icon: 'frozen-orb', rarity: 'raro', max: 4, effect: 'nova' }),
  u({ id: 'noturno', name: 'Filho da Noite', desc: '+30% de dano durante a noite', icon: 'moon-claws', rarity: 'raro', max: 3, effect: 'nightblade' }),
  u({ id: 'investida', name: 'Investida Devastadora', desc: 'A Investida termina em uma explosão que atordoa', icon: 'charging-bull', rarity: 'raro', max: 3, effect: 'charge', classes: ['guerreiro'] }),
  u({ id: 'ricochete', name: 'Flecha Saltadora', desc: 'Seus acertos têm 35% de chance de saltar para outro alvo', icon: 'ricochet', rarity: 'raro', max: 3, effect: 'ricochet', classes: ['arqueiro'] }),
  u({ id: 'cacadas', name: 'Mestre Armadilheiro', desc: 'Armadilhas ganham mais duas peças e 40% de dano', icon: 'wolf-trap', rarity: 'raro', max: 3, effect: 'trapper', classes: ['arqueiro'] }),
  u({ id: 'sobrecarga', name: 'Sobrecarga', desc: 'Mana cheia vale até +30% de dano', icon: 'bolt-spell-cast', rarity: 'raro', max: 3, effect: 'overload', classes: ['mago'] }),
  u({ id: 'maos', name: 'Mãos Santas', desc: 'Suas curas também dão escudo de 10% da vida', icon: 'holy-symbol', rarity: 'raro', max: 3, effect: 'bless', classes: ['paladino'] }),
  // épicas
  u({ id: 'gigantes', name: 'Matador de Gigantes', desc: '+30% de dano contra chefes', icon: 'giant', rarity: 'epico', max: 3, effect: 'giantslayer' }),
  u({ id: 'ultimo', name: 'Última Defesa', desc: 'Abaixo de 35% da vida, você recebe 30% menos dano', icon: 'heart-bottle', rarity: 'epico', max: 2, effect: 'guard' }),
  u({ id: 'tremor', name: 'Punho do Titã', desc: 'A cada 5 golpes, o chão treme, fere e atordoa', icon: 'quake-stomp', rarity: 'epico', max: 3, effect: 'quake', classes: ['guerreiro'] }),
  u({ id: 'certeiro', name: 'Tiro Certeiro', desc: 'A cada 5 disparos, uma flecha enorme de dano 2,5 vezes maior', icon: 'target-arrows', rarity: 'epico', max: 3, effect: 'mark', classes: ['arqueiro'] }),
  u({ id: 'eco', name: 'Eco Arcano', desc: '20% de chance de a habilidade não gastar mana nem recarga', icon: 'echo-ripples', rarity: 'epico', max: 3, effect: 'echo', classes: ['mago'] }),
  u({ id: 'familiar', name: 'Orbe Familiar', desc: 'Um orbe dispara sozinho contra o inimigo mais próximo', icon: 'crystal-ball', rarity: 'epico', max: 3, effect: 'familiar', classes: ['mago'] }),
  u({ id: 'julgamento', name: 'Martelo do Juízo', desc: 'A cada 3 golpes, uma explosão sagrada', icon: 'hammer-drop', rarity: 'epico', max: 3, effect: 'smite', classes: ['paladino'] }),
  u({ id: 'explosao', name: 'Morte Explosiva', desc: 'Inimigos eliminados por você explodem', icon: 'explosion-rays', rarity: 'epico', max: 3, effect: 'explode' }),
  u({ id: 'escudo', name: 'Escudo Mágico', desc: 'Um escudo de 20% da vida se recompõe a cada 10 s', icon: 'magic-shield', rarity: 'epico', max: 3, effect: 'shield' }),
  u({ id: 'invocar', name: 'Trombeta Ancestral', desc: 'A cada 18 s, um espadachim espectral luta por você', icon: 'three-friends', rarity: 'epico', max: 3, effect: 'summon' }),
  u({ id: 'executor', name: 'Executor', desc: 'Elimina na hora inimigos comuns com pouca vida', icon: 'bloody-sword', rarity: 'epico', max: 3, effect: 'execute' }),
  u({ id: 'furia', name: 'Fúria Crítica', desc: '+60% de dano crítico e +5% de chance', icon: 'sword-clash', rarity: 'epico', max: 4, mods: { critDmg: 60, crit: 5 } }),
  u({ id: 'comitiva', name: 'Comitiva', desc: 'Três espadachins se juntam a você', icon: 'knight-banner', rarity: 'epico', max: 9, instant: 'soldados3' }),
  // lendárias
  u({ id: 'meteoro', name: 'Ira Celeste', desc: 'Um meteoro cai sobre os inimigos a cada 7 s', icon: 'meteor-impact', rarity: 'lendario', max: 3, effect: 'meteor' }),
  u({ id: 'segundo', name: 'Segundo Fôlego', desc: 'Ao morrer, volte com 50% da vida (recarga de 120 s)', icon: 'angel-wings', rarity: 'lendario', max: 1, effect: 'secondwind' }),
  u({ id: 'ordem', name: 'Ordem dos Cavaleiros', desc: 'Dois cavaleiros e +4 no limite do exército', icon: 'visored-helm', rarity: 'lendario', max: 4, mods: { leadership: 4 }, instant: 'cavaleiros' }),
  u({ id: 'estandarte', name: 'Estandarte Real', desc: '+30% de dano e vida do exército', icon: 'flying-flag', rarity: 'lendario', max: 3, mods: { armyDmgPct: 30, armyHpPct: 30 } }),
  u({ id: 'trovao', name: 'Senhor do Trovão', desc: 'A cada 5 s, um raio salta entre três inimigos próximos', icon: 'lightning-tree', rarity: 'lendario', max: 3, effect: 'thunder' }),
  u({ id: 'juramento', name: 'Juramento Inquebrável', desc: '+25% de vida, +25 de armadura e +15% de vida do exército', icon: 'winged-emblem', rarity: 'lendario', max: 2, mods: { hpPct: 25, armor: 25, armyHpPct: 15 } }),
  // míticas
  u({ id: 'fenix', name: 'Coração de Fênix', desc: '+20% de vida. Ao tombar, você explode em chamas e volta na metade do tempo', icon: 'bird-claw', rarity: 'mitico', max: 1, mods: { hpPct: 20 }, effect: 'phoenix' }),
  u({ id: 'avatar', name: 'Avatar da Guerra', desc: '+60% de dano, +25% de velocidade de ataque e +300 de vida', icon: 'crowned-skull', rarity: 'mitico', max: 2, mods: { dmgPct: 60, atkSpeedPct: 25, hp: 300 } }),
  u({ id: 'colosso', name: 'Coração de Pedra', desc: 'Um Golem jura lealdade. +20 de armadura', icon: 'rock-golem', rarity: 'mitico', max: 2, mods: { armor: 20 }, instant: 'golem' }),
  // cartas de regra: mudam o jeito de jogar
  u({ id: 'exercito_mortos', name: 'Exército dos Mortos', desc: 'Cada soldado que cai se ergue como esqueleto por 16 s, mais 4 s por carta', icon: 'raise-skeleton', rarity: 'lendario', max: 3, effect: 'undeadarmy' }),
  u({ id: 'rei_solitario', name: 'Rei Solitário', desc: 'Sem exército, você causa o dobro de dano e sofre 30% menos. Cada soldado tira um décimo do bônus', icon: 'throne-king', rarity: 'lendario', max: 1, effect: 'lonely' }),
  u({ id: 'fortaleza_ambulante', name: 'Fortaleza Ambulante', desc: 'Uma balista nas suas costas atira sozinha com o bônus das torres. +20 de armadura', icon: 'ballista', rarity: 'epico', max: 3, mods: { armor: 20 }, effect: 'walker' }),
  u({ id: 'chuva_infinita', name: 'Chuva Infinita', desc: 'Flechas caem sem parar sobre o inimigo mais próximo', icon: 'heavy-arrow', rarity: 'lendario', max: 3, effect: 'endlessrain', classes: ['arqueiro'] }),
  u({ id: 'terra_arrasada', name: 'Terra Arrasada', desc: 'O chão queima por 3 s onde você elimina um inimigo', icon: 'burning-forest', rarity: 'epico', max: 3, effect: 'scorch' }),
  u({ id: 'ultimo_bastiao', name: 'Último Bastião', desc: 'Com o castelo abaixo de metade da vida, você, as torres e o exército causam 40% mais dano e ele sofre 30% menos', icon: 'castle-ruins', rarity: 'lendario', max: 2, effect: 'laststand' }),
  u({ id: 'pacto', name: 'Pacto Demoníaco', desc: '+70% de dano e +8% de roubo de vida. Em combate, você perde 1,5% da vida por segundo', icon: 'evil-hand', rarity: 'lendario', max: 1, mods: { dmgPct: 70, lifesteal: 8 }, effect: 'pact' }),
  u({ id: 'mestre_engenheiro', name: 'Mestre Engenheiro', desc: 'Torres a até 14 m de você atiram 30% mais rápido. +12% de dano das torres', icon: 'gears', rarity: 'epico', max: 3, mods: { towerDmgPct: 12 }, effect: 'engineer' }),
  u({ id: 'irmandade', name: 'Irmandade de Ferro', desc: 'Cada soldado a até 10 m tira 3% do dano que você e eles sofrem, até 30%', icon: 'shield-bash', rarity: 'lendario', max: 2, effect: 'brotherhood' }),
  u({ id: 'senhor_feras', name: 'Senhor das Feras', desc: 'Dois lobos lutam ao seu lado. Quem cai volta em 14 s', icon: 'wolf-head', rarity: 'lendario', max: 3, effect: 'beasts' }),
  // terceira leva: posição, ritmo e risco
  u({ id: 'multidao', name: 'Mar de Inimigos', desc: '+2% de dano por inimigo a até 8 m, até +30%', icon: 'trample', rarity: 'raro', max: 3, effect: 'crowd' }),
  u({ id: 'sequencia', name: 'Sequência Mortal', desc: 'Cada acerto seguido no mesmo alvo soma 4% de dano, até +40%', icon: 'sword-brandish', rarity: 'raro', max: 3, effect: 'streak' }),
  u({ id: 'misericordia', name: 'Golpe de Misericórdia', desc: '+35% de dano em inimigos abaixo de 35% da vida', icon: 'backstab', rarity: 'incomum', max: 4, effect: 'finisher' }),
  u({ id: 'aproveitador', name: 'Aproveitador', desc: '+25% de dano em inimigos lentos, congelados ou atordoados', icon: 'imprisoned', rarity: 'incomum', max: 4, effect: 'punish' }),
  u({ id: 'caca_elite', name: 'Caça-Elites', desc: '+35% de dano contra elites', icon: 'skull-shield', rarity: 'raro', max: 3, effect: 'elitehunter' }),
  u({ id: 'encadeado', name: 'Impulso Arcano', desc: 'Depois de uma habilidade, seus 3 ataques seguintes causam 50% mais dano', icon: 'spark-spirit', rarity: 'raro', max: 3, effect: 'primed' }),
  u({ id: 'postura', name: 'Postura Firme', desc: 'Parado por 1,2 s, você causa 20% mais dano e sofre 12% menos', icon: 'meditation', rarity: 'raro', max: 3, effect: 'stance' }),
  u({ id: 'cranios', name: 'Colecionador de Crânios', desc: '+1% de dano a cada 100 inimigos abatidos na partida, até +40%', icon: 'triple-skulls', rarity: 'lendario', max: 1, effect: 'skulls' }),
  u({ id: 'trofeu', name: 'Troféu de Guerra', desc: 'Abater um elite ou chefe dá 30% de dano por 8 s', icon: 'trophy', rarity: 'epico', max: 3, effect: 'trophy' }),
  u({ id: 'retaliacao', name: 'Retaliação', desc: 'Ao ser ferido, uma onda fere e empurra quem está perto. Recarga de 5 s', icon: 'divert', rarity: 'raro', max: 3, effect: 'backlash' }),
  u({ id: 'pele_pedra', name: 'Pele de Pedra', desc: 'Um em cada 7 golpes recebidos não fere. Cada carta a mais tira um golpe da conta', icon: 'rock', rarity: 'epico', max: 3, effect: 'stoneskin' }),
  u({ id: 'passo_vento', name: 'Passo do Vento', desc: 'A cada 14 m percorridos, uma rajada fere quem estiver a até 4,5 m', icon: 'whirlwind', rarity: 'incomum', max: 4, effect: 'gale' }),
  u({ id: 'laminas', name: 'Lâminas Orbitais', desc: 'Lâminas giram ao seu redor e cortam sem parar quem chega a 3,4 m', icon: 'spinning-blades', rarity: 'epico', max: 3, effect: 'blades' }),
  u({ id: 'vortice', name: 'Vórtice', desc: 'A cada 9 s, um vórtice junta os inimigos em um ponto e explode', icon: 'vortex', rarity: 'lendario', max: 3, effect: 'vortex' }),
  u({ id: 'vidro', name: 'Canhão de Vidro', desc: '+45% de dano, mas −20% de vida', icon: 'glass-heart', rarity: 'epico', max: 2, mods: { dmgPct: 45, hpPct: -20 } }),
  u({ id: 'montanha', name: 'Corpo de Montanha', desc: '+28% de vida e +15 de armadura, mas −6% de velocidade', icon: 'mountaintop', rarity: 'raro', max: 3, mods: { hpPct: 28, armor: 15, movePct: -6 } }),
  u({ id: 'corte_vento', name: 'Corte de Vento', desc: 'A cada 4 golpes, uma lâmina de ar atravessa os inimigos por 13 m', icon: 'sword-slice', rarity: 'epico', max: 3, effect: 'windcut', classes: ['guerreiro'] }),
  u({ id: 'muro_aco', name: 'Muro de Aço', desc: 'Cada ponto de armadura vale 0,1% de dano, até +40%', icon: 'armor-upgrade', rarity: 'raro', max: 2, effect: 'steelwall', classes: ['guerreiro'] }),
  u({ id: 'duelista', name: 'Duelista', desc: '+40% de dano com no máximo 2 inimigos a até 8 m', icon: 'duel', rarity: 'raro', max: 3, effect: 'duel', classes: ['guerreiro'] }),
  u({ id: 'distancia', name: 'Distância Segura', desc: '+35% de dano em alvos a mais de 12 m', icon: 'crosshair', rarity: 'raro', max: 3, effect: 'sniper', classes: ['arqueiro'] }),
  u({ id: 'estilhaco_flecha', name: 'Flecha Estilhaçada', desc: 'Seus críticos soltam estilhaços em até 3 inimigos próximos do alvo', icon: 'arrow-cluster', rarity: 'epico', max: 3, effect: 'splinter', classes: ['arqueiro'] }),
  u({ id: 'rolamento', name: 'Rolamento Armado', desc: 'Depois de esquivar, seus 3 disparos seguintes levam mais 2 flechas', icon: 'acrobatic', rarity: 'raro', max: 3, effect: 'roll', classes: ['arqueiro'] }),
  u({ id: 'egide', name: 'Égide Arcana', desc: '25% do dano que você sofre sai da mana', icon: 'energy-shield', rarity: 'raro', max: 3, effect: 'manashield', classes: ['mago'] }),
  u({ id: 'mare', name: 'Maré Arcana', desc: 'Cada habilidade fortalece as próximas em 8% por 10 s, até 5 vezes', icon: 'wave-crest', rarity: 'epico', max: 3, effect: 'surge', classes: ['mago'] }),
  u({ id: 'prisma', name: 'Prisma', desc: 'Seus disparos alternam fogo, gelo e raio, cada um com o seu efeito', icon: 'prism', rarity: 'raro', max: 3, effect: 'prism', classes: ['mago'] }),
  u({ id: 'colunas', name: 'Colunas de Luz', desc: 'A cada 6 s, a luz cai sobre até 3 inimigos e recupera 2% da sua vida', icon: 'sunbeams', rarity: 'epico', max: 3, effect: 'pillars', classes: ['paladino'] }),
  u({ id: 'zelo', name: 'Zelo', desc: 'Cura que passa da vida cheia vira escudo, até 20% da vida', icon: 'surrounded-shield', rarity: 'raro', max: 3, effect: 'zeal', classes: ['paladino'] }),
  u({ id: 'resplendor', name: 'Resplendor', desc: '+22% de dano com a vida acima de 80%', icon: 'sun-priest', rarity: 'raro', max: 3, effect: 'radiance', classes: ['paladino'] }),
]

/** Evoluções: com três cópias da base, o próximo nível oferece os três ramos; só um pode ser seguido. */
export const EVO_NEED = 3
export const EVO_CARDS: UpgradeDef[] = [
  u({ id: 'fogo_explosivo', evo: 'flamejante', name: 'Fogo Explosivo', desc: 'Quem morre em chamas explode em um raio de 3 m', icon: 'fire-bomb', rarity: 'lendario', max: 1, effect: 'fireburst' }),
  u({ id: 'fogo_alastra', evo: 'flamejante', name: 'Fogo que Alastra', desc: 'A cada segundo, as chamas passam para um inimigo vizinho', icon: 'wildfires', rarity: 'lendario', max: 1, effect: 'firespread' }),
  u({ id: 'fogo_meteoros', evo: 'flamejante', name: 'Chuva de Brasas', desc: 'Ferir um inimigo em chamas chama um meteoro, no máximo a cada 2,5 s', icon: 'meteor-impact', rarity: 'lendario', max: 1, effect: 'embers' }),
  u({ id: 'raio_condutor', evo: 'eletrico', name: 'Condutor', desc: 'Seus raios atordoam por 0,7 s e saltam por mais dois alvos', icon: 'electric', rarity: 'lendario', max: 1, effect: 'conductor' }),
  u({ id: 'raio_ceu', evo: 'eletrico', name: 'Ira do Céu', desc: 'Seus críticos chamam um raio que fere em um raio de 3 m', icon: 'lightning-storm', rarity: 'lendario', max: 1, effect: 'skywrath' }),
  u({ id: 'raio_tropa', evo: 'eletrico', name: 'Lâminas Carregadas', desc: 'Golpes dos seus soldados têm 15% de chance de soltar um raio', icon: 'charged-arrow', rarity: 'lendario', max: 1, effect: 'stormhost' }),
  u({ id: 'gelo_profundo', evo: 'gelo', name: 'Inverno Profundo', desc: 'O quinto golpe seguido no mesmo alvo o congela por 1,5 s', icon: 'ice-cube', rarity: 'lendario', max: 1, effect: 'deepwinter' }),
  u({ id: 'gelo_lascas', evo: 'gelo', name: 'Lascas', desc: 'Inimigos lentos eliminados por você estouram em gelo e atrasam os vizinhos', icon: 'ice-bolt', rarity: 'lendario', max: 1, effect: 'shards' }),
  u({ id: 'gelo_manto', evo: 'gelo', name: 'Manto de Geada', desc: 'Inimigos lentos causam 25% menos dano, e quem bate em você fica lento', icon: 'frozen-block', rarity: 'lendario', max: 1, effect: 'rime' }),
  u({ id: 'veneno_nuvem', evo: 'veneno', name: 'Nuvem Tóxica', desc: 'Envenenados eliminados espalham o veneno em um raio de 4 m', icon: 'poison-gas', rarity: 'lendario', max: 1, effect: 'toxic' }),
  u({ id: 'veneno_paralisa', evo: 'veneno', name: 'Toxina Paralisante', desc: 'Inimigos envenenados causam 25% menos dano e andam 20% mais devagar', icon: 'snake-bite', rarity: 'lendario', max: 1, effect: 'paralytic' }),
  u({ id: 'veneno_letal', evo: 'veneno', name: 'Veneno Letal', desc: 'Você causa 30% mais dano em inimigos envenenados', icon: 'death-juice', rarity: 'lendario', max: 1, effect: 'lethal' }),
]
/** Três cartas exclusivas de cada especialização. */
export const SPEC_CARDS: UpgradeDef[] = Object.values(SPECS).flatMap(s => s.cards.map(([name, desc, icon], i) => u({ id: specCard(s.id, i as 0 | 1 | 2), name, desc, icon, rarity: i === 2 ? 'epico' : 'raro', max: 3, classes: [s.cls], spec: s.id })))
/** Sem nenhuma carta para oferecer, o nível vira isto sozinho, sem abrir a escolha. Não tem limite. */
export const MASTERY = u({ id: 'maestria', name: 'Maestria', desc: '+1% de dano e +1% de vida', icon: 'laurel-crown', rarity: 'lendario', max: Infinity, mods: { dmgPct: 1, hpPct: 1 } })
export const UPGRADE_MAP = Object.fromEntries([...UPGRADES, ...SPEC_CARDS, ...EVO_CARDS, MASTERY].map(x => [x.id, x])) as Record<string, UpgradeDef>

/** Com esta quantidade de cópias a carta vira Aprimorada: `mult` vezes o efeito, mais um bônus fixo. */
export const SUPREME = { need: 10, mult: 1.5, mods: { dmgPct: 5, hpPct: 5 } satisfies StatMods }
/** cartas de cópia única, ramos de evolução e Maestria não têm versão Aprimorada */
const stackable = (c: UpgradeDef) => c.max > 1 && Number.isFinite(c.max)
/** Quantas cópias podem ser escolhidas. De `max` até aqui, cada uma vale uma Maestria e conta para a Aprimorada. */
export const capOf = (c: UpgradeDef) => (stackable(c) ? Math.max(SUPREME.need, c.max) : c.max)
export const isSupreme = (c: UpgradeDef, n: number) => stackable(c) && n >= SUPREME.need
/** Nível do efeito com `n` cópias. */
export const rankOf = (c: UpgradeDef, n: number) => (isSupreme(c, n) ? Math.ceil(Math.min(n, c.max) * SUPREME.mult) : Math.min(n, c.max))
/** Cópias além do limite do efeito. */
export const spareOf = (c: UpgradeDef, n: number) => (stackable(c) ? Math.max(0, Math.min(n, SUPREME.need) - c.max) : 0)

export interface SynergyDef { id: string; name: string; desc: string; needs: [string, string]; icon: string }
/** Combinações: ativadas quando as duas cartas estão presentes. */
export const SYNERGIES: SynergyDef[] = [
  { id: 'incendio', name: 'Explosão Incendiária', needs: ['flamejante', 'explosao'], icon: 'fire-flower', desc: 'As explosões incendeiam e têm o dobro do raio.' },
  { id: 'corrente', name: 'Raio em Cadeia', needs: ['eletrico', 'ritmo'], icon: 'chain-lightning', desc: 'O raio salta por até cinco alvos.' },
  { id: 'legiao', name: 'Legião Eterna', needs: ['aura', 'lideranca'], icon: 'laurel-crown', desc: 'A regeneração alcança o exército inteiro, em dobro.' },
  { id: 'estilhaco', name: 'Estilhaço Glacial', needs: ['gelo', 'olho'], icon: 'ice-spell-cast', desc: 'Críticos em alvos lentos causam +50% de dano.' },
  { id: 'praga', name: 'Praga', needs: ['veneno', 'explosao'], icon: 'poison-gas', desc: 'Explosões espalham veneno.' },
  { id: 'tempestade', name: 'Tempestade Viva', needs: ['eletrico', 'flechas'], icon: 'lightning-storm', desc: 'Projéteis extras têm o dobro da chance de raio.' },
  { id: 'ceifador', name: 'Ceifador', needs: ['executor', 'vampiro'], icon: 'scythe', desc: 'Execuções curam 6% da vida.' },
  { id: 'bastiao', name: 'Bastião Vivo', needs: ['escudo', 'espinhos'], icon: 'shield-reflect', desc: 'O escudo explode ao quebrar.' },
  { id: 'apocalipse', name: 'Apocalipse', needs: ['meteoro', 'flamejante'], icon: 'burning-meteor', desc: 'Cai mais um meteoro por vez, sempre incendiário.' },
  { id: 'inverno', name: 'Inverno Eterno', needs: ['nova', 'gelo'], icon: 'frozen-ring', desc: 'O Pulso Gélido congela por 1,5 s.' },
  { id: 'trovoada', name: 'Trovoada', needs: ['trovao', 'eletrico'], icon: 'lightning-tree', desc: 'O raio do Senhor do Trovão salta por mais três alvos.' },
  { id: 'sangria', name: 'Pacto de Sangue', needs: ['fervor', 'vampiro'], icon: 'bleeding-heart', desc: 'Abaixo de metade da vida, o roubo de vida dobra.' },
  { id: 'cacada', name: 'Caçada Perfeita', needs: ['certeiro', 'olho'], icon: 'bullseye', desc: 'O Tiro Certeiro soma o seu dano crítico.' },
  { id: 'ressonancia', name: 'Ressonância', needs: ['eco', 'foco'], icon: 'echo-ripples', desc: 'A chance do Eco Arcano dobra.' },
  { id: 'juizo', name: 'Luz do Juízo', needs: ['julgamento', 'aura'], icon: 'holy-symbol', desc: 'O Martelo do Juízo também cura os aliados próximos.' },
  { id: 'cataclismo', name: 'Cataclismo', needs: ['tremor', 'giro'], icon: 'quake-stomp', desc: 'O tremor fica 50% maior.' },
  { id: 'redemoinho', name: 'Redemoinho', needs: ['giro', 'ritmo'], icon: 'tornado', desc: 'O giro acontece a cada 3 golpes.' },
  { id: 'cinzas', name: 'Campo de Cinzas', needs: ['terra_arrasada', 'flamejante'], icon: 'burning-forest', desc: 'O chão queimado dura o dobro.' },
  { id: 'alcateia', name: 'Alcateia', needs: ['senhor_feras', 'marcha'], icon: 'wolf-howl', desc: 'Mais dois lobos lutam ao seu lado.' },
  { id: 'baluarte', name: 'Baluarte', needs: ['fortaleza_ambulante', 'torres'], icon: 'ballista', desc: 'A balista atira em três alvos.' },
  { id: 'cripta', name: 'Cripta Aberta', needs: ['exercito_mortos', 'tropa_vida'], icon: 'raise-skeleton', desc: 'Os erguidos lutam pelo dobro do tempo.' },
  { id: 'tornado', name: 'Tornado de Aço', needs: ['laminas', 'ritmo'], icon: 'spinning-blades', desc: 'As lâminas cortam 40% mais rápido.' },
  { id: 'buraco', name: 'Buraco Negro', needs: ['vortice', 'explosao'], icon: 'vortex', desc: 'A explosão do vórtice fica 60% maior.' },
  { id: 'precisao', name: 'Precisão Crescente', needs: ['sequencia', 'olho'], icon: 'sheikah-eye', desc: 'A Sequência Mortal soma até 15 acertos.' },
  { id: 'represalia', name: 'Represália', needs: ['retaliacao', 'espinhos'], icon: 'thorny-vine', desc: 'A Retaliação recarrega na metade do tempo.' },
  { id: 'ventania', name: 'Ventania', needs: ['passo_vento', 'passos'], icon: 'wind-slap', desc: 'A rajada sai a cada 9 m.' },
  { id: 'colecao', name: 'Sala de Troféus', needs: ['trofeu', 'cacador'], icon: 'trophy-cup', desc: 'O Troféu de Guerra dura o dobro.' },
  { id: 'vento_duplo', name: 'Vento Cortante', needs: ['corte_vento', 'giro'], icon: 'sword-slice', desc: 'O Corte de Vento lança três lâminas.' },
  { id: 'rajada', name: 'Rajada', needs: ['rolamento', 'flechas'], icon: 'arrow-cluster', desc: 'O Rolamento Armado vale por 6 disparos.' },
  { id: 'espectro', name: 'Espectro', needs: ['prisma', 'foco'], icon: 'prism', desc: 'Os efeitos do Prisma ficam duas vezes mais fortes.' },
  { id: 'sangue_santo', name: 'Sangue Sagrado', needs: ['zelo', 'vampiro'], icon: 'surrounded-shield', desc: 'O escudo do Zelo chega ao dobro.' },
]

/** Cartas que puxam para lados opostos: continuam possíveis, mas aparecem menos e com aviso. */
export const CONFLICTS: [string, string, string][] = [
  ...['lideranca', 'ordem', 'comitiva', 'irmandade', 'exercito_mortos', 'estandarte', 'recrutas', 'colosso'].map(c => ['rei_solitario', c, 'cada soldado enfraquece o Rei Solitário'] as [string, string, string]),
  ['pacto', 'segundo', 'o Pacto deixa você sempre ferido'],
  ['pacto', 'abertura', 'o Pacto pede luta longa, não o primeiro golpe'],
  ['gelo', 'flamejante', 'fogo derrete o gelo e vira vapor'],
  ['mestre_engenheiro', 'noturno', 'um prende você às torres, o outro pede caça'],
  ['postura', 'passo_vento', 'um pede ficar parado, o outro pede correr'],
  ['duelista', 'multidao', 'um vale contra poucos, o outro contra muitos'],
  ['vidro', 'montanha', 'um tira a vida que o outro dá'],
  ['vidro', 'resplendor', 'com menos vida é mais difícil mantê-la alta'],
]
export type CardTag = 'fogo' | 'gelo' | 'raio' | 'veneno' | 'critico' | 'vida' | 'golpe' | 'magia' | 'exercito' | 'torres' | 'riqueza'
export const TAGS: Record<CardTag, { name: string; icon: string }> = {
  fogo: { name: 'Fogo', icon: 'flame' }, gelo: { name: 'Gelo', icon: 'snowflake-1' }, raio: { name: 'Raio', icon: 'lightning-arc' }, veneno: { name: 'Veneno', icon: 'poison-bottle' },
  critico: { name: 'Crítico', icon: 'bullseye' }, vida: { name: 'Resistência', icon: 'heart-plus' }, golpe: { name: 'Golpes', icon: 'crossed-swords' }, magia: { name: 'Habilidades', icon: 'magic-swirl' },
  exercito: { name: 'Exército', icon: 'rally-the-troops' }, torres: { name: 'Castelo e torres', icon: 'watchtower' }, riqueza: { name: 'Riqueza e saber', icon: 'coins' },
}
const TAGGED: Record<CardTag, string> = {
  fogo: 'flamejante meteoro fenix explosao terra_arrasada piromante',
  gelo: 'gelo nova criomante',
  raio: 'eletrico trovao elemental',
  veneno: 'veneno',
  critico: 'olho furia aguia certeiro executor abertura elite misericordia aproveitador caca_elite sequencia estilhaco_flecha distancia',
  vida: 'vigor maestria couro pocao tita muralha_humana espinhos aura colheita ultimo escudo segundo juramento irmandade fenix vampiro fervor pacto berserker guardiao pele_pedra retaliacao montanha egide zelo postura muro_aco',
  golpe: 'forca maestria ritmo passos perfurar flechas giro ricochete tremor julgamento embalo esquiva gigantes noturno avatar rei_solitario pacto multidao sequencia trofeu cranios laminas passo_vento vidro corte_vento duelista rolamento resplendor',
  magia: 'foco arsenal grimorio mente sobrecarga eco familiar investida cacadas maos chuva_infinita encadeado vortice mare prisma colunas',
  exercito: 'recrutas marcha broqueis lideranca tropa_dano tropa_vida invocar comitiva ordem estandarte colosso exercito_mortos irmandade senhor_feras comandante necromante cacador protetor sacerdote',
  torres: 'pedreiros muralhas engenho remendo torres ultimo_bastiao mestre_engenheiro fortaleza_ambulante',
  riqueza: 'bolsa sabio provisoes sorte cobica cacador_recompensa inquisidor',
}
/** Famílias de uma carta. Evoluções herdam as da base; cartas de caminho, as do caminho. */
export const tagsOf = (c: UpgradeDef) => {
  const id = c.spec ?? c.evo ?? c.id
  return (Object.keys(TAGGED) as CardTag[]).filter(t => TAGGED[t].split(' ').includes(!c.spec && id === 'cacador' ? 'cacador_recompensa' : id))
}
