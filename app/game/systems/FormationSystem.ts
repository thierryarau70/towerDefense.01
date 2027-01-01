import { lerpAngle } from '../core/math'
import type { World } from '../core/World'
import { TROOPS } from '../data/troops'
import type { TroopId } from '../data/types'
import type { Unit } from '../entities/Unit'
import { orderOf } from './SquadSystem'

export type FormationId = 'linha' | 'coluna' | 'circulo' | 'v' | 'parede' | 'livre'
export const FORMATIONS: { id: FormationId; name: string; icon: string; desc: string }[] = [
  { id: 'linha', name: 'Linha', icon: 'swords-emblem', desc: 'Frente larga, arqueiros atrás' },
  { id: 'coluna', name: 'Coluna', icon: 'three-friends', desc: 'Compacta para pontes e portões' },
  { id: 'circulo', name: 'Círculo defensivo', icon: 'round-shield', desc: 'Protege o herói de todos os lados' },
  { id: 'v', name: 'Formação em V', icon: 'spear-hook', desc: 'Cunha para romper linhas' },
  { id: 'parede', name: 'Parede de escudos', icon: 'shield-opposition', desc: '-25% de dano recebido, marcha lenta' },
  { id: 'livre', name: 'Formação livre', icon: 'sprint', desc: 'Soldados espalhados' },
]
export const COMMANDS = [
  { id: 'seguir', name: 'Seguir o herói', desc: 'O exército acompanha o herói em formação e sai para derrubar quem atirar de longe.', icon: 'flying-flag', key: '1' },
  { id: 'castelo', name: 'Defender o castelo', desc: 'Guarda em volta do castelo. Parte da tropa sai pelos portões contra arqueiros e catapultas.', icon: 'castle', key: '2' },
  { id: 'atacar', name: 'Atacar', desc: 'Todos avançam sobre os inimigos, em qualquer lugar do mapa.', icon: 'crossed-swords', key: '3' },
  { id: 'manter', name: 'Manter posição', desc: 'Cada soldado segura o lugar em que está agora.', icon: 'halt', key: '4' },
  { id: 'recuar', name: 'Recuar', desc: 'Todos voltam para o portão do castelo, evitando a luta.', icon: 'return-arrow', key: '5' },
  { id: 'proteger', name: 'Proteger o herói', desc: 'Círculo fechado em volta do herói.', icon: 'guards', key: '6' },
  { id: 'ponto', name: 'Defender este ponto', desc: 'O exército ocupa o ponto onde o herói está agora.', icon: 'position-marker', key: '7' },
] as const

const ROLE_ORDER = { frente: 0, cavalaria: 1, distancia: 2, suporte: 3, cerco: 4 }
const role = (u: Unit) => TROOPS[u.def as TroopId].role

interface Offset { x: number; z: number }

/** Deslocamentos locais (z+ = frente) para cada soldado, já ordenados por função. */
export function layout(f: FormationId, units: { front: boolean; big: boolean }[]): Offset[] {
  const out: Offset[] = []
  const front = units.filter(u => u.front).length
  const back = units.length - front
  const rows = (n: number, start: number, dir: number, per: number, gap: number, rowGap: number, hole: boolean) => {
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / per)
      const inRow = Math.min(per, n - r * per)
      const c = i - r * per
      let x = (c - (inRow - 1) / 2) * gap
      if (hole && r === 0) x += x >= 0 ? 0.6 : -0.6
      out.push({ x, z: start + dir * r * rowGap })
    }
  }
  switch (f) {
    case 'coluna':
      rows(units.length, -2.4, -1, 3, 1.7, 1.8, false)
      break
    case 'circulo': {
      // monta os anéis de dentro para fora: retaguarda no centro, linha de frente na borda
      let r = 2.4
      const ring = (n: number) => {
        const pts: Offset[] = []
        for (let left = n; left > 0; r += 1.9) {
          const k = Math.min(left, Math.max(1, Math.floor((2 * Math.PI * r) / 1.75)))
          for (let i = 0; i < k; i++) pts.push({ x: Math.sin((i / k) * 6.2832) * r, z: Math.cos((i / k) * 6.2832) * r })
          left -= k
        }
        return pts
      }
      const inner = ring(back)
      out.push(...ring(front), ...inner)
      break
    }
    case 'v':
      for (let i = 0; i < front; i++) {
        const s = i % 2 ? 1 : -1
        const k = Math.floor(i / 2) + 1
        out.push({ x: s * k * 1.45, z: 1.6 - k * 1.25 })
      }
      rows(back, -3.4 - Math.ceil(front / 6) * 0.6, -1, 5, 1.7, 1.8, false)
      break
    case 'parede':
      rows(front, 2.8, -1, Math.max(7, Math.ceil(front / 2)), 1.25, 1.4, false)
      rows(back, -2.2, -1, 8, 1.6, 1.7, false)
      break
    case 'livre':
      for (let i = 0; i < units.length; i++) {
        const a = i * 2.39996
        const r = 2.6 + Math.sqrt(i) * 1.55
        out.push({ x: Math.sin(a) * r, z: Math.cos(a) * r - 1 })
      }
      break
    default:
      rows(front, 2.2, -1, Math.max(6, Math.min(12, Math.ceil(front / 2))), 1.75, 1.8, false)
      rows(back, -2.6, -1, 9, 1.8, 1.9, false)
  }
  // unidades grandes abrem espaço para trás
  units.forEach((u, i) => {
    const o = out[i]
    if (u.big && o) o.x *= 1.35
  })
  return out
}

/** Ordem para o exército inteiro (`squad` 0) ou só para um esquadrão. */
export function setCommand(w: World, c: World['command'], squad = 0) {
  const o = squad ? w.squads[squad - 1]! : w
  o.command = c
  // ordem geral: todos voltam a obedecer junto
  if (!squad) for (const q of w.squads) q.command = null
  if (c === 'manter' || c === 'ponto') o.rally = { x: w.hero.x, z: w.hero.z }
  if (c === 'castelo' || c === 'recuar') o.rally = { x: w.castle.x, z: w.castle.z + 11 }
  w.sfx('trombeta', w.hero.x, w.hero.z)
  for (const s of w.soldiers) {
    if (squad && s.squad !== squad) continue
    s.target = null
    s.thinkT = w.rng.range(0, 0.15)
  }
}

export function setFormation(w: World, f: FormationId, squad = 0) {
  if (squad) w.squads[squad - 1]!.formation = f
  else {
    w.formation = f
    for (const q of w.squads) q.formation = null
  }
}

/** Coloca o soldado no esquadrão (0 = reserva geral). */
export function setSquad(u: Unit, n: number) {
  u.squad = n
  u.target = null
}

interface Cache { f: FormationId; key: string; off: Offset[] }
const caches: (Cache | null)[] = []

export function updateFormation(w: World, dt: number) {
  const h = w.hero
  if (h.move > 0.1) h.heading = lerpAngle(h.heading, Math.atan2(h.vx, h.vz), Math.min(1, dt * 3.2))
  if (!w.soldiers.length) return
  w.soldiers.sort((a, b) => ROLE_ORDER[role(a)] - ROLE_ORDER[role(b)] || a.id - b.id)
  // esquadrões com ordem ou formação própria se arrumam à parte do resto
  const groups: Unit[][] = []
  for (const u of w.soldiers) (groups[orderOf(w, u).squad] ??= []).push(u)
  for (let g = 0; g < groups.length; g++) if (groups[g]?.length) arrange(w, groups[g]!, g)
}

/** Lado de cada esquadrão quando anda junto do herói, para não disputar as mesmas vagas. */
const SIDE = [0, -9, 9, 0]
const BACK = [0, -2, -2, -11]

function arrange(w: World, list: Unit[], g: number) {
  const h = w.hero
  const o = orderOf(w, list[0]!)
  const f: FormationId = o.command === 'proteger' ? 'circulo' : o.formation
  const info = list.map(u => ({ front: role(u) === 'frente' || role(u) === 'cavalaria', big: u.radius > 0.9 }))
  const key = info.map(i => (i.front ? 'f' : 'b') + (i.big ? 'B' : '')).join('')
  let cache = caches[g]
  if (!cache || cache.f !== f || cache.key !== key) cache = caches[g] = { f, key, off: layout(f, info) }

  const guard = o.command === 'castelo'
  const stay = o.command === 'manter' || o.command === 'ponto' || o.command === 'recuar'
  // com o herói morto, o exército protege o castelo por conta própria
  const useHero = h.alive && !guard && !stay
  const ring = guard || (!h.alive && !stay)
  const c = Math.cos(h.heading)
  const s = Math.sin(h.heading)
  let cx = ring ? w.castle.x : useHero ? h.x : o.rally.x
  let cz = ring ? w.castle.z : useHero ? h.z : o.rally.z
  if (useHero && g) {
    cx += SIDE[g]! * c + BACK[g]! * s
    cz += -SIDE[g]! * s + BACK[g]! * c
  }
  const lead = useHero ? Math.min(1.6, h.move * 1.6) : 0
  if (ring || stay) {
    if (g) w.nav.updateSquad(g, cx, ring ? cz + 11 : cz)
    else w.nav.updateRally(cx, ring ? cz + 11 : cz)
  }
  for (let i = 0; i < list.length; i++) {
    const u = list[i]!
    u.slot = i
    if (ring) {
      const a = (i / list.length) * Math.PI * 2 + 0.4 + g * 0.3
      const r = 11.5 + (info[i]!.front ? 2.6 : 0) + (i % 3) * 0.8
      // a vaga nunca cai dentro de uma construção
      const p = w.nav.nearestFree(cx + Math.sin(a) * r, cz + Math.cos(a) * r, 0)
      u.slotX = p.x
      u.slotZ = p.z
      continue
    }
    const q = cache.off[i]!
    u.slotX = cx + q.x * c + (q.z + lead) * s
    u.slotZ = cz - q.x * s + (q.z + lead) * c
  }
}
