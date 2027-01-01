export type WorldEventId = 'mercador' | 'estrelas' | 'lua' | 'goblin' | 'reforcos' | 'tempestade' | 'nevoeiro' | 'colheita'
  | 'refugiados' | 'espada' | 'pacto' | 'desertor' | 'vila' | 'mistico' | 'eclipse' | 'rebeliao' | 'reliquia' | 'aliado'
  | 'runas' | 'mascara' | 'capitao' | 'credor' | 'vidente'
export interface WorldEventDef {
  id: WorldEventId; name: string; desc: string; icon: string; dur: number; weight: number; minWave: number
  tone: 'bom' | 'ruim' | 'epico'
  /** só acontece de noite / só de dia */
  when?: 'noite' | 'dia'
  /** pede uma decisão; as alternativas ficam em ChoiceSystem */
  ask?: boolean
}
const e = (d: WorldEventDef) => d
export const WORLD_EVENTS: Record<WorldEventId, WorldEventDef> = {
  mercador: e({ id: 'mercador', name: 'Caravana do mercador', desc: 'Um mercador parou perto do castelo. Chegue perto dele e troque ouro por equipamento.', icon: 'shop', dur: 75, weight: 3, minWave: 1, tone: 'bom', when: 'dia' }),
  estrelas: e({ id: 'estrelas', name: 'Chuva de estrelas', desc: 'Estrelas caem sobre os inimigos e às vezes deixam cristais no chão.', icon: 'crystal-shine', dur: 32, weight: 2.4, minWave: 2, tone: 'epico' }),
  lua: e({ id: 'lua', name: 'Lua de Sangue', desc: 'Inimigos causam 20% a mais de dano e as criaturas da noite vêm em dobro. O saque também dobra.', icon: 'daemon-skull', dur: 60, weight: 5, minWave: 4, tone: 'ruim', when: 'noite' }),
  goblin: e({ id: 'goblin', name: 'Goblin do tesouro', desc: 'Um goblin carregado de ouro cruza o vale. Derrube-o antes que escape!', icon: 'coins', dur: 45, weight: 3, minWave: 2, tone: 'epico' }),
  reforcos: e({ id: 'reforcos', name: 'Cavaleiros errantes', desc: 'Cavaleiros de passagem lutam ao seu lado sem ocupar vaga no exército.', icon: 'rally-the-troops', dur: 70, weight: 2.6, minWave: 3, tone: 'bom' }),
  tempestade: e({ id: 'tempestade', name: 'Tempestade', desc: 'Raios atingem inimigos e, às vezes, construções. Torres Elétricas causam 50% a mais de dano.', icon: 'lightning-arc', dur: 45, weight: 2.2, minWave: 4, tone: 'ruim' }),
  nevoeiro: e({ id: 'nevoeiro', name: 'Nevoeiro', desc: 'Torres e atiradores inimigos enxergam 20% menos. Seus soldados emboscam com 25% a mais de dano.', icon: 'sands-of-time', dur: 50, weight: 1.8, minWave: 5, tone: 'ruim' }),
  colheita: e({ id: 'colheita', name: 'Colheita farta', desc: 'Minas, fazendas e postos produzem o triplo.', icon: 'wheat', dur: 45, weight: 2.4, minWave: 1, tone: 'bom', when: 'dia' }),
  refugiados: e({ id: 'refugiados', name: 'Refugiados no portão', desc: 'Famílias fugindo da guerra pedem abrigo atrás das suas muralhas.', icon: 'person', dur: 45, weight: 2.2, minWave: 3, tone: 'bom', ask: true }),
  vila: e({ id: 'vila', name: 'Vila cercada', desc: 'Um mensageiro chega ferido: saqueadores cercaram uma vila do vale.', icon: 'village', dur: 45, weight: 2, minWave: 5, tone: 'ruim', ask: true }),
  espada: e({ id: 'espada', name: 'Espada amaldiçoada', desc: 'Uma lâmina negra foi achada cravada no campo de batalha. Ela sussurra o seu nome.', icon: 'dripping-blade', dur: 45, weight: 1.6, minWave: 6, tone: 'epico', ask: true }),
  reliquia: e({ id: 'reliquia', name: 'Tesouro enterrado', desc: 'Um mapa antigo aponta para algo enterrado longe das muralhas.', icon: 'gem-pendant', dur: 45, weight: 1.8, minWave: 6, tone: 'epico', ask: true }),
  mistico: e({ id: 'mistico', name: 'Mercador misterioso', desc: 'Um vulto encapuzado só aceita cristais e segredos.', icon: 'cultist', dur: 45, weight: 1.6, minWave: 7, tone: 'epico', ask: true, when: 'noite' }),
  desertor: e({ id: 'desertor', name: 'Desertor inimigo', desc: 'Um cavaleiro carmesim largou o escudo e pede para falar com você.', icon: 'hooded-figure', dur: 45, weight: 1.8, minWave: 8, tone: 'bom', ask: true }),
  rebeliao: e({ id: 'rebeliao', name: 'Rebelião no acampamento', desc: 'Parte do exército se recusa a marchar sem uma resposta sua.', icon: 'angry-eyes', dur: 45, weight: 1, minWave: 8, tone: 'ruim', ask: true }),
  eclipse: e({ id: 'eclipse', name: 'Eclipse', desc: 'A lua cobre o sol e a noite cai no meio do dia.', icon: 'eclipse', dur: 20, weight: 1.6, minWave: 10, tone: 'ruim', ask: true, when: 'dia' }),
  aliado: e({ id: 'aliado', name: 'Exército aliado', desc: 'Estandartes amigos no horizonte. O comandante quer saber como ajudar.', icon: 'flying-flag', dur: 45, weight: 1.6, minWave: 12, tone: 'bom', ask: true }),
  // decisões que valem até o fim da partida
  runas: e({ id: 'runas', name: 'Gravador de runas', desc: 'Um velho artesão oferece gravar uma única runa que o tempo não apaga.', icon: 'rune-stone', dur: 45, weight: 1.6, minWave: 4, tone: 'bom', ask: true, when: 'dia' }),
  credor: e({ id: 'credor', name: 'O credor do reino', desc: 'Ele abre um livro grosso e pergunta se você prefere o ouro de hoje ou o de amanhã.', icon: 'receive-money', dur: 45, weight: 1.5, minWave: 5, tone: 'bom', ask: true }),
  vidente: e({ id: 'vidente', name: 'A vidente', desc: 'Ela jura ter visto a próxima wave. E aposta ouro nisso.', icon: 'crystal-ball', dur: 45, weight: 1.4, minWave: 5, tone: 'epico', ask: true }),
  capitao: e({ id: 'capitao', name: 'O capitão da ponte', desc: 'Um dos seus melhores soldados pede para ficar para trás e segurar a ponte, sozinho.', icon: 'captain-hat-profile', dur: 45, weight: 1.4, minWave: 7, tone: 'epico', ask: true }),
  mascara: e({ id: 'mascara', name: 'Máscara do rei morto', desc: 'Ela ensina tudo a quem a veste. Os soldados não conseguem olhar para ela.', icon: 'carnival-mask', dur: 45, weight: 1.3, minWave: 9, tone: 'epico', ask: true, when: 'noite' }),
  pacto: e({ id: 'pacto', name: 'Pacto do dragão', desc: 'Um dragão antigo pousa na colina e propõe um acordo.', icon: 'dragon-head', dur: 45, weight: 1.4, minWave: 15, tone: 'epico', ask: true }),
}
export const WORLD_EVENT_LIST = Object.values(WORLD_EVENTS)
