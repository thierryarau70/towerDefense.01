import type { ClassId } from './types'

/** Dois golpes em seguida, em qualquer ordem, dentro da janela: o segundo sai melhorado. */
export interface ComboDef { id: string; cls: ClassId; pair: [string, string]; name: string; desc: string; icon: string }
export const COMBO_WINDOW = 5
export const COMBOS: ComboDef[] = [
  { id: 'fenda', cls: 'guerreiro', pair: ['investida', 'terremoto'], name: 'Fenda', desc: 'O terremoto alcança 40% mais longe; a investida termina rachando o chão.', icon: 'earth-crack' },
  { id: 'estandarte', cls: 'guerreiro', pair: ['provocacao', 'grito'], name: 'Estandarte Erguido', desc: 'O exército ganha um escudo e inimigos provocados sofrem 20% mais dano por 6 s.', icon: 'rally-the-troops' },
  { id: 'cerco_flechas', cls: 'arqueiro', pair: ['armadilha', 'chuva'], name: 'Cerco de Flechas', desc: 'Armadilhas armadas explodem de novo na chuva, e quem está nela fica preso por 2 s.', icon: 'wolf-trap' },
  { id: 'vendaval', cls: 'arqueiro', pair: ['perfurante', 'leque'], name: 'Vendaval', desc: 'As onze flechas atravessam todos; o disparo perfurante sai em três.', icon: 'striking-arrows' },
  { id: 'choque', cls: 'mago', pair: ['congelar', 'bola_fogo'], name: 'Choque Térmico', desc: 'Inimigos gelados estilhaçam numa explosão de vapor com o dobro do dano.', icon: 'ice-spell-cast' },
  { id: 'queda', cls: 'mago', pair: ['teleporte', 'meteoros'], name: 'Queda do Céu', desc: 'Cinco meteoros a mais caem no ponto de onde você saiu ou para onde foi.', icon: 'meteor-impact' },
  { id: 'aurora', cls: 'paladino', pair: ['protecao', 'luz'], name: 'Aurora', desc: 'Os escudos dos aliados explodem em luz sem se perder, ferindo quem estiver por perto.', icon: 'sun-radiations' },
  { id: 'milagre', cls: 'paladino', pair: ['cura', 'ressurreicao'], name: 'Milagre', desc: 'Até seis soldados voltam, com a vida cheia e um escudo.', icon: 'angel-wings' },
]
const key = (a: string, b: string) => (a < b ? `${a}+${b}` : `${b}+${a}`)
const MAP = new Map(COMBOS.map(c => [key(...c.pair), c]))
export const comboOf = (a: string, b: string) => MAP.get(key(a, b)) ?? null
