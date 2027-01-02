export type ActorKind = 'hero' | 'soldier' | 'enemy' | 'building'
export const ALLY = 0
export const FOE = 1

/**
 * Cada partida tem a própria contagem de ids. A IA desempata por id, então um contador do processo
 * faria a mesma semente dar partidas diferentes conforme o que rodou antes.
 */
export interface IdCounter { next: number }
let ids: IdCounter = { next: 1 }
export const useIds = (c: IdCounter) => { ids = c }
export const newId = () => ids.next++

/** Base comum a tudo que pode ser alvo de ataques. Classe simples e "plana" para manter o V8 rápido. */
export class Actor {
  id = newId()
  kind: ActorKind = 'enemy'
  team = FOE
  /** jogador dono, pelo assento; sozinho é sempre 0. Em um inimigo, quem o queimou, envenenou ou provocou por último */
  seat = 0
  x = 0
  z = 0
  /** posição no passo anterior, usada na interpolação visual */
  px = 0
  pz = 0
  rot = 0
  prot = 0
  /** pose no passo anterior (passada, andar e golpe), para a tela interpolar */
  pwalk = 0
  pmove = 0
  patk = 0
  /** golpes já dados: a animação alterna entre três */
  swings = 0
  radius = 0.5
  hp = 1
  maxHp = 1
  armor = 0
  shield = 0
  alive = true
  /** longe do fogo durante o Grande Inverno */
  cold = false
  /** 1 → 0 depois de receber dano (brilho visual) */
  flash = 0
  /** só para o desenho: direção e tempo da reação ao golpe, e pausa da animação no impacto */
  hitDir = 0
  hitT = 0
  stopT = 0

  setPos(x: number, z: number) {
    this.x = this.px = x
    this.z = this.pz = z
  }
}
