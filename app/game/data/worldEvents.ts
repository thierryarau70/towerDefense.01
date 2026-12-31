export type WorldEventId = 'mercador' | 'estrelas' | 'lua' | 'goblin' | 'reforcos' | 'tempestade' | 'nevoeiro' | 'colheita'
export interface WorldEventDef {
  id: WorldEventId; name: string; desc: string; icon: string; dur: number; weight: number; minWave: number
  tone: 'bom' | 'ruim' | 'epico'
  /** só acontece de noite / só de dia */
  when?: 'noite' | 'dia'
}
const e = (d: WorldEventDef) => d
export const WORLD_EVENTS: Record<WorldEventId, WorldEventDef> = {
  mercador: e({ id: 'mercador', name: 'Caravana do mercador', desc: 'Um mercador parou perto do castelo. Chegue perto dele e troque ouro por relíquias.', icon: 'shop', dur: 75, weight: 3, minWave: 1, tone: 'bom', when: 'dia' }),
  estrelas: e({ id: 'estrelas', name: 'Chuva de estrelas', desc: 'Estrelas caem sobre os inimigos e às vezes deixam cristais no chão.', icon: 'crystal-shine', dur: 32, weight: 2.4, minWave: 2, tone: 'epico' }),
  lua: e({ id: 'lua', name: 'Lua de Sangue', desc: 'Inimigos causam 20% a mais de dano e as criaturas da noite vêm em dobro. O saque também dobra.', icon: 'daemon-skull', dur: 60, weight: 5, minWave: 4, tone: 'ruim', when: 'noite' }),
  goblin: e({ id: 'goblin', name: 'Goblin do tesouro', desc: 'Um goblin carregado de ouro cruza o vale. Derrube-o antes que escape!', icon: 'coins', dur: 45, weight: 3, minWave: 2, tone: 'epico' }),
  reforcos: e({ id: 'reforcos', name: 'Cavaleiros errantes', desc: 'Cavaleiros de passagem lutam ao seu lado sem ocupar vaga no exército.', icon: 'rally-the-troops', dur: 70, weight: 2.6, minWave: 3, tone: 'bom' }),
  tempestade: e({ id: 'tempestade', name: 'Tempestade', desc: 'Raios atingem inimigos e, às vezes, construções. Torres Elétricas causam 50% a mais de dano.', icon: 'lightning-arc', dur: 45, weight: 2.2, minWave: 4, tone: 'ruim' }),
  nevoeiro: e({ id: 'nevoeiro', name: 'Nevoeiro', desc: 'Torres e atiradores inimigos enxergam 20% menos. Seus soldados emboscam com 25% a mais de dano.', icon: 'sands-of-time', dur: 50, weight: 1.8, minWave: 5, tone: 'ruim' }),
  colheita: e({ id: 'colheita', name: 'Colheita farta', desc: 'Minas, fazendas e postos produzem o triplo.', icon: 'wheat', dur: 45, weight: 2.4, minWave: 1, tone: 'bom', when: 'dia' }),
}
export const WORLD_EVENT_LIST = Object.values(WORLD_EVENTS)
