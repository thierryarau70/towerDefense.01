/**
 * Mensagens do protótipo de cooperativo. Nada daqui entra no jogo publicado.
 * O estado das unidades viaja em quadros binários com só o que mudou; o resto, em JSON.
 */
import type { World } from '../../app/game/core/World'
import type { RunSnapshot } from '../../app/game/core/Serializer'
import type { BuildingId, SkillSlot, TroopId } from '../../app/game/data/types'

export type Role = 'heroi' | 'comandante'
export type VoteKind = 'evento' | 'chamar'
export type Up =
  | { t: 'entrar'; nome: string; ficha?: string; papel?: Role }
  /** pedido de movimento e ações do herói; `n` só cresce */
  | { t: 'mover'; n: number; mx: number; mz: number; mira: [number, number] | null; ataque: boolean; auto: boolean; escudo: boolean; esquiva?: boolean; hab?: SkillSlot[] }
  | { t: 'obra'; id: BuildingId; cx: number; cz: number; giro: number }
  | { t: 'evoluir'; id: number } | { t: 'reparar' } | { t: 'recrutar'; id: TroopId } | { t: 'ordem'; ordem: World['command'] }
  | { t: 'carta'; id: string }
  | { t: 'propor'; voto: VoteKind }
  | { t: 'votar'; id: number; opcao: string }
  | { t: 'pedir-tudo' }
export type Down =
  | { t: 'bemvindo'; ficha: string; papel: Role; tudo: RunSnapshot; quadro: number; ids: [number[], number[], number[]] }
  | { t: 'negado'; motivo: string }
  | { t: 'painel'; ouro: number; madeira: number; pedra: number; cristais: number; wave: number; fase: string; relogio: number; nivel: number; energia: number; cartas: string[] | null }
  | { t: 'obras'; lista: [id: number, type: string, cx: number, cz: number, nivel: number, vida: number, obra: number][]; fora: number[] }
  | { t: 'voto'; id: number; de: VoteKind; opcoes: { id: string; nome: string }[]; prazo: number; votos: Partial<Record<Role, string>> }
  | { t: 'decidido'; id: number; opcao: string; como: 'acordo' | 'prazo' | 'desempate' }
  | { t: 'parceiro'; ligado: boolean }
  | { t: 'fim'; venceu: boolean; wave: number }

/* ------------------------------------------------ quadro binário */
/** id u32, x i16, z i16, rumo u8, vida u8 = 10 bytes por unidade que mudou */
export interface Ent { id: number; x: number; z: number; yaw: number; hp: number }
const SCALE = 200
export const pack = (e: { id: number; x: number; z: number; yaw: number; hp: number; maxHp: number }): Ent => ({
  id: e.id, x: Math.round(e.x * SCALE), z: Math.round(e.z * SCALE), yaw: Math.round(((e.yaw % 6.283185) + 6.283185) % 6.283185 * 40.5) & 255, hp: e.hp <= 0 ? 0 : Math.max(1, Math.round(e.hp / e.maxHp * 255)),
})
export const unpack = (q: Ent) => ({ id: q.id, x: q.x / SCALE, z: q.z / SCALE, yaw: q.yaw / 40.5, hp: q.hp / 255 })
const same = (a: Ent | undefined, b: Ent) => !!a && a.x === b.x && a.z === b.z && a.yaw === b.yaw && a.hp === b.hp

/** Diferença entre o que o cliente já tem (`known`, atualizado aqui) e agora. */
export function encode(frame: number, now: Ent[], known: Map<number, Ent>): ArrayBuffer {
  const diff = now.filter(e => !same(known.get(e.id), e))
  const alive = new Set(now.map(e => e.id))
  const gone = [...known.keys()].filter(id => !alive.has(id))
  const v = new DataView(new ArrayBuffer(8 + diff.length * 10 + gone.length * 4))
  v.setUint32(0, frame)
  v.setUint16(4, diff.length)
  v.setUint16(6, gone.length)
  let o = 8
  for (const e of diff) {
    v.setUint32(o, e.id); v.setInt16(o + 4, e.x); v.setInt16(o + 6, e.z); v.setUint8(o + 8, e.yaw); v.setUint8(o + 9, e.hp)
    o += 10
    known.set(e.id, e)
  }
  for (const id of gone) { v.setUint32(o, id); o += 4; known.delete(id) }
  return v.buffer
}
export function decode(b: ArrayBuffer, into: Map<number, Ent>): number {
  const v = new DataView(b)
  let o = 8
  for (let i = v.getUint16(4); i > 0; i--, o += 10) { const id = v.getUint32(o); into.set(id, { id, x: v.getInt16(o + 4), z: v.getInt16(o + 6), yaw: v.getUint8(o + 8), hp: v.getUint8(o + 9) }) }
  for (let i = v.getUint16(6); i > 0; i--, o += 4) into.delete(v.getUint32(o))
  return v.getUint32(0)
}
