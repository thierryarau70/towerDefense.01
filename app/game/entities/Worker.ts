import { FlowField } from '../systems/PathfindingSystem'

/** Construtor contratado: anda pela base, acelera obras e conserta o que estiver danificado. */
export class Worker {
  x = 0
  z = 0
  px = 0
  pz = 0
  rot = 0
  prot = 0
  move = 0
  walk = 0
  pwalk = 0
  pswing = 0
  /** golpe de martelo (1 → 0) */
  swing = 0
  target = 0
  thinkT = 0
  hitT = 0
  readonly field = new FlowField()
}
