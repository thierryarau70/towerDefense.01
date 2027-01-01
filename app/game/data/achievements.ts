export interface AccountStats {
  runs: number; bestWave: number; kills: number; bosses: number; gold: number; built: number; recruited: number
  castleMax: number; heroMax: number; playTime: number; cards: number; items: number; deaths: number
  legendaryItems: number; synergies: number; skills: number; camps: number; chests: number; perfectWaves: number; earlyWaves: number
  nights: number; events: number; goblins: number; repaired: number
  perfects: number; combos: number; promotions: number; rescued: number
}
export const EMPTY_STATS: AccountStats = {
  runs: 0, bestWave: 0, kills: 0, bosses: 0, gold: 0, built: 0, recruited: 0, castleMax: 0, heroMax: 0, playTime: 0, cards: 0, items: 0,
  deaths: 0, legendaryItems: 0, synergies: 0, skills: 0, camps: 0, chests: 0, perfectWaves: 0, earlyWaves: 0, nights: 0, events: 0, goblins: 0, repaired: 0, perfects: 0, combos: 0, promotions: 0, rescued: 0,
}
/** Contadores da partida somados ao total da conta. */
export const SUM_STATS = ['kills', 'bosses', 'built', 'recruited', 'cards', 'items', 'legendaryItems', 'synergies', 'skills', 'camps', 'chests', 'perfectWaves', 'earlyWaves', 'nights', 'events', 'goblins', 'repaired', 'perfects', 'combos', 'promotions', 'rescued'] as const satisfies readonly (keyof AccountStats)[]
export interface AchievementDef { id: string; name: string; desc: string; icon: string; stat: keyof AccountStats; goal: number; reward: number }
const a = (id: string, name: string, desc: string, icon: string, stat: keyof AccountStats, goal: number, reward: number): AchievementDef => ({ id, name, desc, icon, stat, goal, reward })

export const ACHIEVEMENTS: AchievementDef[] = [
  a('primeira', 'O Portão se Abre', 'Conclua sua primeira partida', 'castle', 'runs', 1, 3),
  a('wave5', 'Batismo de Fogo', 'Alcance a wave 5', 'flame', 'bestWave', 5, 4),
  a('wave10', 'Sobrevivente', 'Alcance a wave 10', 'shield', 'bestWave', 10, 8),
  a('wave25', 'Quebra-Hordas', 'Alcance a wave 25', 'crossed-swords', 'bestWave', 25, 20),
  a('wave50', 'Lenda da Muralha', 'Alcance a wave 50', 'laurel-crown', 'bestWave', 50, 50),
  a('wave100', 'Bastião Eterno', 'Alcance a wave 100', 'crowned-skull', 'bestWave', 100, 120),
  a('kill100', 'Primeira Centena', 'Elimine 100 inimigos', 'bloody-sword', 'kills', 100, 3),
  a('kill2000', 'Tempestade de Aço', 'Elimine 2.000 inimigos', 'sword-clash', 'kills', 2000, 15),
  a('kill20000', 'O Último a Cair', 'Elimine 20.000 inimigos', 'daemon-skull', 'kills', 20000, 50),
  a('boss1', 'Caçador de Chefes', 'Derrote um chefe', 'crown', 'bosses', 1, 5),
  a('boss25', 'Regicida', 'Derrote 25 chefes', 'dragon-head', 'bosses', 25, 30),
  a('castelo3', 'Pedra sobre Pedra', 'Evolua a base até Fortaleza', 'stone-tower', 'castleMax', 3, 6),
  a('castelo5', 'Trono Restaurado', 'Evolua a base até Castelo Real', 'castle', 'castleMax', 5, 20),
  a('construtor', 'Mestre de Obras', 'Construa 100 estruturas', 'hammer-nails', 'built', 100, 10),
  a('recrutador', 'Alistamento Geral', 'Recrute 150 soldados', 'rally-the-troops', 'recruited', 150, 10),
  a('heroi15', 'Veterano', 'Chegue ao nível 15 com um herói', 'medal', 'heroMax', 15, 10),
  a('heroi30', 'Semideus', 'Chegue ao nível 30 com um herói', 'winged-sword', 'heroMax', 30, 30),
  a('rico', 'Cofres Cheios', 'Ganhe 50.000 de ouro no total', 'coins', 'gold', 50000, 15),
  a('lendario', 'Relíquia Viva', 'Encontre um item lendário ou mítico', 'open-treasure-chest', 'legendaryItems', 1, 8),
  a('sinergia', 'Alquimista de Batalha', 'Ative 10 combinações de cartas', 'sparkles', 'synergies', 10, 10),
  a('acampamento', 'Limpa-Trilhas', 'Limpe 5 acampamentos de bandidos', 'campfire', 'camps', 5, 8),
  a('perfeita', 'Muralha Intocada', 'Vença 10 waves sem dano ao castelo', 'checked-shield', 'perfectWaves', 10, 8),
  a('pressa', 'Que Venham!', 'Antecipe 25 waves', 'hourglass', 'earlyWaves', 25, 8),
  a('tempo', 'Guardião Dedicado', 'Jogue por 5 horas', 'sands-of-time', 'playTime', 18000, 15),
  a('noite1', 'Até o Sol Raiar', 'Sobreviva a uma noite inteira', 'campfire', 'nights', 1, 4),
  a('noite20', 'Senhor da Escuridão', 'Sobreviva a 20 noites', 'daemon-skull', 'nights', 20, 20),
  a('eventos', 'O Mundo Está Vivo', 'Presencie 15 eventos de mundo', 'crystal-shine', 'events', 15, 10),
  a('goblin', 'Pega Ladrão!', 'Derrube 3 goblins do tesouro', 'coins', 'goblins', 3, 12),
  a('esquiva', 'Por um Triz', 'Faça 25 esquivas perfeitas', 'dodging', 'perfects', 25, 10),
  a('pares', 'Um Golpe Puxa o Outro', 'Complete 50 pares de habilidades', 'sparkles', 'combos', 50, 10),
  a('patentes', 'Escola de Guerra', 'Promova 60 soldados', 'medal', 'promotions', 60, 12),
  a('resgate', 'Ninguém Fica para Trás', 'Levante 20 feridos', 'healing', 'rescued', 20, 12),
  a('reparo', 'Mãos Calejadas', 'Recupere 20.000 de vida com construtores', 'hammer-nails', 'repaired', 20000, 10),
]
