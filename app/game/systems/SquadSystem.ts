import type { World } from '../core/World'
import type { Unit } from '../entities/Unit'
import type { FormationId } from './FormationSystem'

export const SQUADS = 3
/** Ordem própria de um esquadrão; nulo acompanha o exército. */
export interface SquadOrder { command: World['command'] | null; formation: FormationId | null; rally: { x: number; z: number } }
export const newSquads = (): SquadOrder[] => Array.from({ length: SQUADS }, () => ({ command: null, formation: null, rally: { x: 0, z: 12 } }))

export interface Order { command: World['command']; formation: FormationId; rally: { x: number; z: number }; squad: number }
/** Ordem que vale para este soldado. Capitão em guarda do herói ignora o resto. */
export function orderOf(w: World, u: Unit): Order {
  const q = u.squad ? w.squads[u.squad - 1] : undefined
  const own = !!q?.command
  return { command: own ? q!.command! : w.command, formation: q?.formation ?? w.formation, rally: own ? q!.rally : w.rally, squad: own || q?.formation ? u.squad : 0 }
}
export const squadCount = (w: World, n: number) => w.soldiers.reduce((t, s) => t + (s.squad === n ? 1 : 0), 0)
