import type { ClassId, EffectKey, StatMods } from './types'

export type LegacyBranch = 'heroi' | 'guerreiro' | 'arqueiro' | 'mago' | 'paladino' | 'arcano' | 'torres' | 'exercito' | 'reino' | 'mundo'
/** Galhos da árvore, na ordem em que aparecem ao redor do centro. */
export const BRANCHES: { id: LegacyBranch; name: string; color: string; icon: string; cls?: ClassId }[] = [
  { id: 'heroi', name: 'Herói', color: '#c4553a', icon: 'heart-plus' },
  { id: 'guerreiro', name: 'Guerreiro', color: '#b8782f', icon: 'sword-clash', cls: 'guerreiro' },
  { id: 'arqueiro', name: 'Arqueiro', color: '#7f9f3a', icon: 'bow-arrow', cls: 'arqueiro' },
  { id: 'exercito', name: 'Exército', color: '#4a7fd6', icon: 'crossed-swords' },
  { id: 'torres', name: 'Torres', color: '#8a8f9c', icon: 'watchtower' },
  { id: 'reino', name: 'Reino', color: '#5f9f5a', icon: 'coins' },
  { id: 'mundo', name: 'Mundo', color: '#3f9a9a', icon: 'mountaintop' },
  { id: 'paladino', name: 'Paladino', color: '#d8ae42', icon: 'winged-sword', cls: 'paladino' },
  { id: 'mago', name: 'Mago', color: '#8d5fd6', icon: 'wizard-staff', cls: 'mago' },
  { id: 'arcano', name: 'Arcano', color: '#c05a9f', icon: 'magic-swirl' },
]

export interface LegacyNode {
  id: string
  name: string
  desc: string
  icon: string
  branch: LegacyBranch
  /** distância do centro */
  row: number
  max: number
  cost: (lvl: number) => number
  needs?: string
  mods?: StatMods
  /** efeito especial, o mesmo das cartas: vale uma cópia desde o começo da partida */
  effect?: EffectKey
  start?: { gold?: number; wood?: number; stone?: number; crystals?: number; soldiers?: number }
  unlockClass?: ClassId
  unlockMap?: string
}
const n = (d: LegacyNode) => d
/** melhoria em níveis: o primeiro custa `a`, e cada nível seguinte soma `b` */
const m = (branch: LegacyBranch, row: number, id: string, needs: string | undefined, name: string, icon: string, max: number, a: number, b: number, desc: string, mods: StatMods, start?: LegacyNode['start']) => n({ id, branch, row, name, desc, icon, max, cost: l => a + l * b, ...(needs ? { needs } : {}), mods, ...(start ? { start } : {}) })
/** dom: um efeito especial, comprado uma vez */
const d = (branch: LegacyBranch, row: number, id: string, needs: string, name: string, icon: string, cost: number, desc: string, effect: EffectKey) => n({ id, branch, row, name, desc, icon, max: 1, cost: () => cost, needs, effect })

/** Progressão permanente da conta (não se perde entre partidas). */
export const LEGACY: LegacyNode[] = [
  n({ id: 'vida', branch: 'heroi', row: 0, name: 'Sangue Antigo', desc: '+25 de vida inicial', icon: 'heart-plus', max: 10, cost: l => 4 + l * 3, mods: { hp: 25 } }),
  n({ id: 'dano', branch: 'heroi', row: 1, name: 'Lição do Mestre', desc: '+4% de dano', icon: 'sword-clash', max: 10, cost: l => 6 + l * 4, needs: 'vida', mods: { dmgPct: 4 } }),
  n({ id: 'paladino', branch: 'heroi', row: 2, name: 'Juramento da Aurora', desc: 'Libera a classe Paladino', icon: 'winged-sword', max: 1, cost: () => 25, needs: 'vida', unlockClass: 'paladino' }),
  n({ id: 'mago', branch: 'heroi', row: 3, name: 'Voz das Brasas', desc: 'Libera a classe Mago', icon: 'wizard-staff', max: 1, cost: () => 35, needs: 'dano', unlockClass: 'mago' }),
  n({ id: 'sabedoria', branch: 'heroi', row: 2, name: 'Sabedoria', desc: '+5% de experiência', icon: 'scroll-unfurled', max: 6, cost: l => 10 + l * 6, needs: 'dano', mods: { xpPct: 5 } }),
  n({ id: 'relicario', branch: 'heroi', row: 3, name: 'Relicário', desc: '+1 de sorte: equipamentos e cartas melhores', icon: 'open-treasure-chest', max: 5, cost: l => 15 + l * 10, needs: 'sabedoria', mods: { luck: 1 } }),

  n({ id: 'soldados', branch: 'exercito', row: 0, name: 'Velhos Companheiros', desc: '+1 soldado inicial', icon: 'minions', max: 5, cost: l => 8 + l * 7, start: { soldiers: 1 } }),
  n({ id: 'lideranca', branch: 'exercito', row: 1, name: 'Linhagem de Comando', desc: '+1 de liderança', icon: 'rally-the-troops', max: 8, cost: l => 8 + l * 6, needs: 'soldados', mods: { leadership: 1 } }),
  n({ id: 'treino', branch: 'exercito', row: 1, name: 'Treino Diário', desc: '+4% de dano e vida do exército', icon: 'crossed-swords', max: 8, cost: l => 9 + l * 6, needs: 'soldados', mods: { armyDmgPct: 4, armyHpPct: 4 } }),
  n({ id: 'medicos', branch: 'exercito', row: 2, name: 'Médicos de Campo', desc: '+0,8 de regeneração do exército', icon: 'healing', max: 5, cost: l => 10 + l * 7, needs: 'treino', mods: { armyRegen: 0.8 } }),
  n({ id: 'golem', branch: 'exercito', row: 2, name: 'Pacto da Pedra', desc: 'Libera o recrutamento de Golens', icon: 'rock-golem', max: 1, cost: () => 60, needs: 'treino' }),

  n({ id: 'ouro', branch: 'reino', row: 0, name: 'Cofre Real', desc: '+40 de ouro inicial', icon: 'coins', max: 8, cost: l => 4 + l * 3, start: { gold: 40 } }),
  n({ id: 'suprimentos', branch: 'reino', row: 1, name: 'Suprimentos', desc: '+40 de madeira e +25 de pedra iniciais', icon: 'wood-pile', max: 6, cost: l => 5 + l * 4, needs: 'ouro', start: { wood: 40, stone: 25 } }),
  n({ id: 'arquitetos', branch: 'reino', row: 2, name: 'Guilda de Arquitetos', desc: '4% de desconto em construções', icon: 'hammer-nails', max: 6, cost: l => 8 + l * 6, needs: 'suprimentos', mods: { buildDiscount: 4 } }),
  n({ id: 'producao', branch: 'reino', row: 2, name: 'Terras Férteis', desc: '+8% de produção de recursos', icon: 'wheat', max: 6, cost: l => 8 + l * 6, needs: 'suprimentos', mods: { resourcePct: 8 } }),
  n({ id: 'muralhas', branch: 'reino', row: 3, name: 'Pedra Fundamental', desc: '+6% de vida do castelo e +4% de dano das torres', icon: 'stone-tower', max: 8, cost: l => 10 + l * 7, needs: 'arquitetos', mods: { castleHpPct: 6, towerDmgPct: 4 } }),
  n({ id: 'mapa_gelo', branch: 'mundo', row: 0, name: 'Rota do Norte', desc: 'Libera o mapa Fronteira Gélida', icon: 'mountaintop', max: 1, cost: () => 40, needs: 'ouro', unlockMap: 'gelida' }),
  n({ id: 'mapa_cinzas', branch: 'mundo', row: 1, name: 'Estrada das Cinzas', desc: 'Libera o mapa Terras Cinzentas', icon: 'volcano', max: 1, cost: () => 80, needs: 'mapa_gelo', unlockMap: 'cinzas' }),
  n({ id: 'mapa_deserto', branch: 'mundo', row: 2, name: 'Caravana do Sul', desc: 'Libera o mapa Deserto dos Reis Esquecidos', icon: 'egyptian-temple', max: 1, cost: () => 110, needs: 'mapa_cinzas', unlockMap: 'deserto' }),
  n({ id: 'mapa_pantano', branch: 'mundo', row: 3, name: 'Trilha Afundada', desc: 'Libera o mapa Pântano dos Condenados', icon: 'swamp', max: 1, cost: () => 140, needs: 'mapa_deserto', unlockMap: 'pantano' }),
  n({ id: 'mapa_lua', branch: 'mundo', row: 4, name: 'Passo da Lua Negra', desc: 'Libera o mapa Floresta da Lua Negra', icon: 'moon', max: 1, cost: () => 170, needs: 'mapa_pantano', unlockMap: 'lua' }),
  n({ id: 'mapa_celestial', branch: 'mundo', row: 5, name: 'Escada das Nuvens', desc: 'Libera o mapa Reino Celestial', icon: 'sun-radiations', max: 1, cost: () => 210, needs: 'mapa_lua', unlockMap: 'celestial' }),
  n({ id: 'mapa_abismo', branch: 'mundo', row: 6, name: 'Chave do Abismo', desc: 'Libera o mapa Abismo Eterno', icon: 'portal', max: 1, cost: () => 260, needs: 'mapa_celestial', unlockMap: 'abismo' }),

  // herói
  m('heroi', 1, 'h_armadura', 'vida', 'Couro Curtido', 'breastplate', 8, 6, 4, '+4 de armadura', { armor: 4 }),
  m('heroi', 2, 'h_regen', 'h_armadura', 'Sangue Quente', 'health-potion', 6, 9, 6, '+0,8 de regeneração de vida', { regen: 0.8 }),
  m('heroi', 3, 'h_vigor', 'h_regen', 'Fôlego de Ferro', 'mighty-force', 8, 14, 9, '+3% de vida', { hpPct: 3 }),
  m('heroi', 3, 'h_critico', 'dano', 'Olho Treinado', 'sheikah-eye', 5, 16, 12, '+2% de chance crítica', { crit: 2 }),
  m('heroi', 4, 'h_ritmo', 'h_critico', 'Pulso Firme', 'sprint', 8, 20, 12, '+2% de velocidade de ataque', { atkSpeedPct: 2 }),
  m('heroi', 4, 'h_cruel', 'h_critico', 'Golpe Cruel', 'dripping-blade', 8, 20, 12, '+8% de dano crítico', { critDmg: 8 }),
  m('heroi', 4, 'h_passos', 'h_vigor', 'Pés Ligeiros', 'wingfoot', 5, 18, 12, '+2% de velocidade de movimento', { movePct: 2 }),
  m('heroi', 5, 'h_vampiro', 'h_ritmo', 'Sede Antiga', 'bleeding-heart', 5, 40, 25, '+1% de roubo de vida', { lifesteal: 1 }),
  d('heroi', 5, 'h_gigantes', 'h_cruel', 'Matador de Gigantes', 'giant', 320, '+30% de dano contra chefes', 'giantslayer'),
  d('heroi', 5, 'h_escudo', 'h_passos', 'Escudo Ancestral', 'magic-shield', 300, 'Um escudo de 20% da vida se recompõe a cada 10 s', 'shield'),
  m('heroi', 6, 'h_lenda', 'h_gigantes', 'Lenda Viva', 'crowned-skull', 3, 400, 250, '+10% de dano e +10% de vida', { dmgPct: 10, hpPct: 10 }),
  d('heroi', 6, 'h_folego', 'h_escudo', 'Segundo Fôlego', 'angel-wings', 600, 'Ao morrer, volte com 50% da vida (recarga de 120 s)', 'secondwind'),

  // guerreiro
  m('guerreiro', 0, 'g_forca', undefined, 'Braço de Ferro', 'biceps', 6, 10, 7, '+3% de dano', { dmgPct: 3 }),
  m('guerreiro', 1, 'g_ritmo', 'g_forca', 'Passo de Guerra', 'sword-brandish', 6, 12, 8, '+2% de velocidade de ataque', { atkSpeedPct: 2 }),
  m('guerreiro', 1, 'g_pele', 'g_forca', 'Pele de Batalha', 'round-shield', 6, 12, 8, '+5 de armadura', { armor: 5 }),
  d('guerreiro', 2, 'g_giro', 'g_ritmo', 'Lâmina Giratória', 'blade-bite', 200, 'A cada 4 golpes, um ataque atinge tudo ao redor', 'whirl'),
  m('guerreiro', 2, 'g_muro', 'g_pele', 'Muralha Humana', 'vibrating-shield', 5, 22, 14, '+4% de vida', { hpPct: 4 }),
  d('guerreiro', 3, 'g_investida', 'g_giro', 'Investida Devastadora', 'charging-bull', 240, 'A Investida termina em uma explosão que atordoa', 'charge'),
  d('guerreiro', 3, 'g_duelo', 'g_giro', 'Duelista', 'duel', 260, '+40% de dano com no máximo 2 inimigos a até 8 m', 'duel'),
  d('guerreiro', 3, 'g_aco', 'g_muro', 'Muro de Aço', 'armor-upgrade', 260, 'Cada ponto de armadura vale 0,1% de dano, até +40%', 'steelwall'),
  d('guerreiro', 4, 'g_corte', 'g_investida', 'Corte de Vento', 'sword-slice', 360, 'A cada 4 golpes, uma lâmina de ar atravessa os inimigos por 13 m', 'windcut'),
  m('guerreiro', 4, 'g_sede', 'g_duelo', 'Sangue do Duelo', 'bloody-sword', 4, 60, 35, '+1% de roubo de vida', { lifesteal: 1 }),
  d('guerreiro', 4, 'g_tremor', 'g_aco', 'Punho do Titã', 'quake-stomp', 420, 'A cada 5 golpes, o chão treme, fere e atordoa', 'quake'),
  m('guerreiro', 5, 'g_campeao', 'g_sede', 'Campeão do Bastião', 'throne-king', 3, 350, 220, '+8% de dano e +10 de armadura', { dmgPct: 8, armor: 10 }),

  // arqueiro
  m('arqueiro', 0, 'q_olho', undefined, 'Olhos de Águia', 'arrow-scope', 5, 12, 9, '+2% de chance crítica', { crit: 2 }),
  m('arqueiro', 1, 'q_alcance', 'q_olho', 'Corda Longa', 'bow-arrow', 4, 16, 12, '+0,5 de alcance', { range: 0.5 }),
  m('arqueiro', 1, 'q_passos', 'q_olho', 'Passo da Mata', 'running-ninja', 5, 12, 8, '+2% de velocidade de movimento', { movePct: 2 }),
  m('arqueiro', 2, 'q_ritmo', 'q_alcance', 'Mão Rápida', 'striking-arrows', 5, 24, 15, '+3% de velocidade de ataque', { atkSpeedPct: 3 }),
  d('arqueiro', 2, 'q_rolar', 'q_passos', 'Rolamento Armado', 'acrobatic', 220, 'Depois de esquivar, seus 3 disparos seguintes levam mais 2 flechas', 'roll'),
  d('arqueiro', 3, 'q_mira', 'q_ritmo', 'Distância Segura', 'crosshair', 240, '+35% de dano em alvos a mais de 12 m', 'sniper'),
  d('arqueiro', 3, 'q_salto', 'q_ritmo', 'Flecha Saltadora', 'ricochet', 260, 'Seus acertos têm 35% de chance de saltar para outro alvo', 'ricochet'),
  d('arqueiro', 3, 'q_armadilha', 'q_rolar', 'Mestre Armadilheiro', 'wolf-trap', 240, 'Armadilhas ganham mais duas peças e 40% de dano', 'trapper'),
  m('arqueiro', 4, 'q_cruel', 'q_mira', 'Ponta Serrilhada', 'heavy-arrow', 5, 60, 35, '+10% de dano crítico', { critDmg: 10 }),
  d('arqueiro', 4, 'q_marca', 'q_salto', 'Tiro Certeiro', 'target-arrows', 360, 'A cada 5 disparos, uma flecha enorme de dano 2,5 vezes maior', 'mark'),
  d('arqueiro', 4, 'q_estilhaco', 'q_armadilha', 'Flecha Estilhaçada', 'arrow-cluster', 380, 'Seus críticos soltam estilhaços em até 3 inimigos próximos do alvo', 'splinter'),
  d('arqueiro', 5, 'q_dupla', 'q_marca', 'Corda Dupla', 'arrows-shield', 600, '+1 projétil por ataque', 'multishot'),

  // mago
  m('mago', 0, 'm_mana', 'mago', 'Poço Interior', 'crystal-ball', 6, 10, 7, '+25 de mana', { mana: 25 }),
  m('mago', 1, 'm_grimorio', 'm_mana', 'Grimório da Família', 'spell-book', 6, 14, 9, '+4% de dano das habilidades', { skillPct: 4 }),
  m('mago', 1, 'm_fluxo', 'm_mana', 'Maré Calma', 'wave-crest', 5, 14, 9, '+0,6 de mana por segundo', { manaRegen: 0.6 }),
  m('mago', 2, 'm_mente', 'm_grimorio', 'Mente Ágil', 'hourglass', 4, 30, 20, '2% de redução de recarga', { cdr: 2 }),
  d('mago', 2, 'm_egide', 'm_fluxo', 'Égide Arcana', 'energy-shield', 240, '25% do dano que você sofre sai da mana', 'manashield'),
  d('mago', 3, 'm_prisma', 'm_mente', 'Prisma', 'prism', 260, 'Seus disparos alternam fogo, gelo e raio, cada um com o seu efeito', 'prism'),
  d('mago', 3, 'm_sobrecarga', 'm_mente', 'Sobrecarga', 'bolt-spell-cast', 260, 'Mana cheia vale até +30% de dano', 'overload'),
  d('mago', 3, 'm_mare', 'm_egide', 'Maré Arcana', 'whirlwind', 300, 'Cada habilidade fortalece as próximas em 8% por 10 s, até 5 vezes', 'surge'),
  d('mago', 4, 'm_orbe', 'm_prisma', 'Orbe Familiar', 'frozen-orb', 400, 'Um orbe dispara sozinho contra o inimigo mais próximo', 'familiar'),
  d('mago', 4, 'm_eco', 'm_sobrecarga', 'Eco Arcano', 'echo-ripples', 420, '20% de chance de a habilidade não gastar mana nem recarga', 'echo'),
  m('mago', 4, 'm_poder', 'm_mare', 'Verbo Proibido', 'fire-ray', 4, 70, 45, '+8% de dano das habilidades', { skillPct: 8 }),
  d('mago', 5, 'm_arquimago', 'm_eco', 'Arquimago', 'spark-spirit', 600, '+1 projétil por ataque', 'multishot'),

  // paladino
  m('paladino', 0, 'p_fe', 'paladino', 'Fé Inabalável', 'holy-symbol', 6, 10, 7, '+3% de vida', { hpPct: 3 }),
  m('paladino', 1, 'p_escudo', 'p_fe', 'Escudo Bento', 'shield-opposition', 6, 12, 8, '+5 de armadura', { armor: 5 }),
  m('paladino', 1, 'p_cura', 'p_fe', 'Prece Matinal', 'healing', 6, 12, 8, '+1 de regeneração de vida', { regen: 1 }),
  m('paladino', 2, 'p_luz', 'p_escudo', 'Lâmina da Aurora', 'winged-emblem', 6, 20, 13, '+3% de dano', { dmgPct: 3 }),
  d('paladino', 2, 'p_zelo', 'p_cura', 'Zelo', 'surrounded-shield', 240, 'Cura que passa da vida cheia vira escudo, até 20% da vida', 'zeal'),
  d('paladino', 3, 'p_giro', 'p_luz', 'Lâmina Giratória', 'spinning-blades', 240, 'A cada 4 golpes, um ataque atinge tudo ao redor', 'whirl'),
  d('paladino', 3, 'p_resplendor', 'p_luz', 'Resplendor', 'sun-priest', 260, '+22% de dano com a vida acima de 80%', 'radiance'),
  d('paladino', 3, 'p_maos', 'p_zelo', 'Mãos Santas', 'aura', 260, 'Suas curas também dão escudo de 10% da vida', 'bless'),
  d('paladino', 4, 'p_martelo', 'p_giro', 'Martelo do Juízo', 'hammer-drop', 380, 'A cada 3 golpes, uma explosão sagrada', 'smite'),
  d('paladino', 4, 'p_colunas', 'p_resplendor', 'Colunas de Luz', 'sunbeams', 400, 'A cada 6 s, a luz cai sobre até 3 inimigos e recupera 2% da sua vida', 'pillars'),
  d('paladino', 4, 'p_aura', 'p_maos', 'Aura de Regeneração', 'sun-radiations', 360, 'Você e soldados próximos se regeneram', 'aura'),
  m('paladino', 5, 'p_santo', 'p_colunas', 'Santo Guerreiro', 'heart-wings', 3, 350, 220, '+8% de dano e +6% de vida', { dmgPct: 8, hpPct: 6 }),

  // arcano
  m('arcano', 0, 'a_mana', undefined, 'Centelha', 'sparkles', 8, 5, 4, '+20 de mana', { mana: 20 }),
  m('arcano', 1, 'a_foco', 'a_mana', 'Foco Arcano', 'magic-swirl', 10, 8, 6, '+4% de dano das habilidades', { skillPct: 4 }),
  m('arcano', 1, 'a_fluxo', 'a_mana', 'Fonte Serena', 'soul-vessel', 8, 8, 6, '+0,5 de mana por segundo', { manaRegen: 0.5 }),
  m('arcano', 2, 'a_mente', 'a_foco', 'Tempo Dobrado', 'meditation', 6, 24, 16, '2% de redução de recarga', { cdr: 2 }),
  d('arcano', 2, 'a_gelo', 'a_fluxo', 'Toque Gélido', 'snowflake-1', 160, 'Seus ataques reduzem a velocidade do alvo', 'frost'),
  d('arcano', 3, 'a_fogo', 'a_mente', 'Arma Flamejante', 'flame', 200, 'Ataques incendeiam por 3 s', 'flame'),
  d('arcano', 3, 'a_raio', 'a_mente', 'Ataques Elétricos', 'lightning-arc', 220, '25% de chance de um raio saltar para outro alvo', 'shock'),
  d('arcano', 3, 'a_nova', 'a_gelo', 'Pulso Gélido', 'explosion-rays', 260, 'A cada 8 s, uma onda de gelo fere e atrasa quem estiver perto', 'nova'),
  d('arcano', 4, 'a_impulso', 'a_fogo', 'Impulso Arcano', 'fire-bomb', 260, 'Depois de uma habilidade, seus 3 ataques seguintes causam 50% mais dano', 'primed'),
  d('arcano', 4, 'a_trovao', 'a_raio', 'Senhor do Trovão', 'lightning-tree', 450, 'A cada 5 s, um raio salta entre três inimigos próximos', 'thunder'),
  d('arcano', 4, 'a_vortice', 'a_nova', 'Vórtice', 'vortex', 500, 'A cada 9 s, um vórtice junta os inimigos em um ponto e explode', 'vortex'),
  m('arcano', 5, 'a_poder', 'a_impulso', 'Palavra de Poder', 'wizard-staff', 6, 60, 35, '+6% de dano das habilidades', { skillPct: 6 }),
  d('arcano', 5, 'a_meteoro', 'a_trovao', 'Ira Celeste', 'meteor-impact', 650, 'Um meteoro cai sobre os inimigos a cada 7 s', 'meteor'),

  // exército
  m('exercito', 2, 'e_marcha', 'lideranca', 'Botas de Marcha', 'boot-stomp', 5, 12, 8, 'Exército 3% mais rápido', { armySpeedPct: 3 }),
  m('exercito', 3, 'e_capitao', 'e_marcha', 'Capitães', 'visored-helm', 3, 60, 50, '+2 de liderança', { leadership: 2 }),
  m('exercito', 3, 'e_aco', 'treino', 'Aço Compartilhado', 'trample', 6, 20, 12, '+5% de dano do exército', { armyDmgPct: 5 }),
  m('exercito', 3, 'e_escudos', 'medicos', 'Broquéis da Guarda', 'guards', 8, 14, 9, '+3 de armadura do exército', { armyArmor: 3 }),
  d('exercito', 4, 'e_lobos', 'e_capitao', 'Senhor das Feras', 'wolf-head', 500, 'Dois lobos lutam ao seu lado. Quem cai volta em 14 s', 'beasts'),
  d('exercito', 4, 'e_trombeta', 'e_aco', 'Trombeta Ancestral', 'three-friends', 380, 'A cada 18 s, um espadachim espectral luta por você', 'summon'),
  m('exercito', 4, 'e_ferro', 'e_escudos', 'Homens de Ferro', 'knight-banner', 6, 24, 14, '+5% de vida do exército', { armyHpPct: 5 }),
  m('exercito', 5, 'e_estandarte', 'e_trombeta', 'Estandarte Real', 'flying-flag', 3, 260, 180, '+12% de dano e vida do exército', { armyDmgPct: 12, armyHpPct: 12 }),
  d('exercito', 5, 'e_irmandade', 'e_ferro', 'Irmandade de Ferro', 'shield-bash', 450, 'Cada soldado a até 10 m tira 3% do dano que você e eles sofrem, até 30%', 'brotherhood'),
  d('exercito', 6, 'e_mortos', 'e_irmandade', 'Exército dos Mortos', 'raise-skeleton', 600, 'Cada soldado que cai se ergue como esqueleto por 16 s', 'undeadarmy'),

  // torres
  m('torres', 0, 't_pontaria', undefined, 'Boa Pontaria', 'watchtower', 10, 6, 4, '+4% de dano das torres', { towerDmgPct: 4 }),
  m('torres', 1, 't_polvora', 't_pontaria', 'Pólvora Fina', 'cannon', 8, 14, 9, '+6% de dano das torres', { towerDmgPct: 6 }),
  m('torres', 1, 't_pedra', 't_pontaria', 'Pedra Talhada', 'stone-wall', 10, 8, 6, '+5% de vida do castelo', { castleHpPct: 5 }),
  m('torres', 2, 't_obras', 't_polvora', 'Mestre de Obras', 'trowel', 5, 20, 14, '2% de desconto em construções', { buildDiscount: 2 }),
  d('torres', 2, 't_remendo', 't_pedra', 'Pedra Viva', 'stone-block', 240, 'Construções recuperam 0,4% da vida por segundo', 'mend'),
  d('torres', 3, 't_balista', 't_obras', 'Fortaleza Ambulante', 'ballista', 420, 'Uma balista nas suas costas atira sozinha com o bônus das torres', 'walker'),
  d('torres', 3, 't_engenheiro', 't_obras', 'Mestre Engenheiro', 'gears', 360, 'Torres a até 14 m de você atiram 30% mais rápido', 'engineer'),
  d('torres', 3, 't_bastiao', 't_remendo', 'Último Bastião', 'castle-ruins', 450, 'Com o castelo abaixo de metade da vida, você, as torres e o exército causam 40% mais dano e ele sofre 30% menos', 'laststand'),
  m('torres', 4, 't_artilharia', 't_engenheiro', 'Artilharia Real', 'guarded-tower', 4, 120, 80, '+10% de dano das torres', { towerDmgPct: 10 }),
  m('torres', 4, 't_cidadela', 't_bastiao', 'Cidadela', 'castle', 4, 120, 80, '+10% de vida do castelo', { castleHpPct: 10 }),

  // reino
  m('reino', 1, 'r_impostos', 'ouro', 'Impostos Justos', 'two-coins', 8, 8, 6, '+4% de ouro', { goldPct: 4 }),
  m('reino', 2, 'r_ima', 'r_impostos', 'Mão de Ímã', 'magnet', 4, 14, 10, 'Coleta mais ampla', { pickup: 0.6 }),
  m('reino', 3, 'r_cristais', 'producao', 'Veio de Cristal', 'crystal-growth', 5, 20, 14, '+4 de cristais iniciais', {}, { crystals: 4 }),
  d('reino', 3, 'r_recompensa', 'r_ima', 'Caçador de Recompensas', 'open-treasure-chest', 240, 'Inimigos têm 8% de chance de soltar ouro triplo', 'bounty'),
  m('reino', 4, 'r_tesouro', 'muralhas', 'Tesouro Real', 'laurel-crown', 6, 30, 20, '+150 de ouro inicial', {}, { gold: 150 }),
  m('reino', 4, 'r_escola', 'r_cristais', 'Escola do Reino', 'scroll-unfurled', 6, 30, 20, '+5% de experiência', { xpPct: 5 }),
  m('reino', 4, 'r_sorte', 'r_recompensa', 'Trevo da Coroa', 'clover', 5, 50, 30, '+1 de sorte: equipamentos e cartas melhores', { luck: 1 }),
  m('reino', 5, 'r_imperio', 'r_escola', 'Idade de Ouro', 'trophy', 4, 200, 120, '+12% de recursos e +8% de ouro', { resourcePct: 12, goldPct: 8 }),

  // mundo
  d('mundo', 1, 'w_multidao', 'mapa_gelo', 'Mar de Inimigos', 'minions', 240, '+2% de dano por inimigo a até 8 m, até +30%', 'crowd'),
  d('mundo', 2, 'w_elite', 'mapa_cinzas', 'Caça-Elites', 'skull-shield', 260, '+35% de dano contra elites', 'elitehunter'),
  d('mundo', 3, 'w_trofeu', 'mapa_deserto', 'Troféu de Guerra', 'daemon-skull', 320, 'Abater um elite ou chefe dá 30% de dano por 8 s', 'trophy'),
  d('mundo', 4, 'w_colheita', 'mapa_pantano', 'Colheita de Almas', 'evil-hand', 300, 'Cada eliminação sua recupera 2% da vida e 3 de mana', 'reap'),
  d('mundo', 5, 'w_noite', 'mapa_lua', 'Filho da Noite', 'moon-claws', 300, '+30% de dano durante a noite', 'nightblade'),
  d('mundo', 6, 'w_vento', 'mapa_celestial', 'Passo do Vento', 'dodging', 300, 'A cada 14 m percorridos, uma rajada fere quem estiver a até 4,5 m', 'gale'),
  d('mundo', 7, 'w_cranios', 'mapa_abismo', 'Colecionador de Crânios', 'triple-skulls', 700, '+1% de dano a cada 100 inimigos abatidos na partida, até +40%', 'skulls'),
]
export const LEGACY_MAP = Object.fromEntries(LEGACY.map(x => [x.id, x])) as Record<string, LegacyNode>
export const FREE_CLASSES: ClassId[] = ['guerreiro', 'arqueiro']
/** Um galho de herói só vale quando se joga com ele. */
const ONLY = Object.fromEntries(BRANCHES.map(b => [b.id, b.cls])) as Record<LegacyBranch, ClassId | undefined>
export const legacyWorks = (node: LegacyNode, cls: ClassId) => !ONLY[node.branch] || ONLY[node.branch] === cls
