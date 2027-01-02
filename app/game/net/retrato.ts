/**
 * Cópia exata da partida em andamento, para quem entra no meio, volta da queda ou divergiu. O salvamento do solo refaz a partida
 * por aproximação (projéteis e mira somem); aqui todos precisam seguir idênticos dali em diante, então vai o objeto inteiro.
 * O terreno e as regras não viajam: nascem das mesmas opções, e só o que mudou neles é anexado.
 */
import { World, type WorldOptions } from '../core/World'
import { WorldMap, useMap } from '../core/WorldMap'
import { SpatialHash } from '../core/SpatialHash'
import { Rng } from '../core/math'
import { useIds } from '../entities/Actor'
import { Building } from '../entities/Building'
import { Hero } from '../entities/Hero'
import { Projectile } from '../entities/Projectile'
import { Unit } from '../entities/Unit'
import { Worker } from '../entities/Worker'
import { FlowField, Navigation, Paths } from '../systems/PathfindingSystem'
import { landOf } from '../data/biomes'
import { MAPS } from '../data/maps'
import { rulesOf } from '../data/modes'
import * as army from '../data/army'
import * as balance from '../data/balance'
import * as biomes from '../data/biomes'
import * as bossLate from '../data/bossLate'
import * as bossMods from '../data/bossMods'
import * as buildings from '../data/buildings'
import * as combos from '../data/combos'
import * as daynight from '../data/daynight'
import * as enemies from '../data/enemies'
import * as equipment from '../data/equipment'
import * as eras from '../data/eras'
import * as evolutions from '../data/evolutions'
import * as fortress from '../data/fortress'
import * as heroes from '../data/heroes'
import * as journey from '../data/journey'
import * as legacy from '../data/legacy'
import * as maps from '../data/maps'
import * as materials from '../data/materials'
import * as modes from '../data/modes'
import * as runes from '../data/runes'
import * as specs from '../data/specs'
import * as troops from '../data/troops'
import * as upgrades from '../data/upgrades'
import * as waves from '../data/waves'
import * as worldEvents from '../data/worldEvents'
import { fixed } from './fixo'
import { Partida } from './partida'

const DATA = { army, balance, biomes, bossLate, bossMods, buildings, combos, daynight, enemies, equipment, eras, evolutions, fortress, heroes, journey, legacy, maps, materials, modes, runes, specs, troops, upgrades, waves, worldEvents }
const CLASSES: Record<string, { prototype: object }> = { World, Hero, Unit, Building, Projectile, Worker, Navigation, FlowField, Paths, SpatialHash, Rng }
const ARRAYS = { u8: Uint8Array, i8: Int8Array, i32: Int32Array, u32: Uint32Array, f32: Float32Array, f64: Float64Array, u16: Uint16Array, i16: Int16Array } as const
type Typed = InstanceType<typeof ARRAYS[keyof typeof ARRAYS]>

/** Tabelas do jogo por endereço: uma tropa aponta para a ficha dela, não leva uma cópia. */
function walk(o: unknown, path: string, seen: Map<unknown, string>, deep = 7) {
  if (!o || (typeof o !== 'object' && typeof o !== 'function') || seen.has(o) || ArrayBuffer.isView(o)) return
  seen.set(o, path)
  if (typeof o === 'function' || !deep || o instanceof Map || o instanceof Set) return
  for (const k of Object.keys(o)) walk((o as Record<string, unknown>)[k], `${path}|${k}`, seen, deep - 1)
}
let fixedData: Map<unknown, string> | null = null
const table = () => { if (!fixedData) { fixedData = new Map(); for (const [k, m] of Object.entries(DATA)) for (const n of Object.keys(m)) walk((m as Record<string, unknown>)[n], `${k}|${n}`, fixedData) } return fixedData }
const find = (root: unknown, path: string[]) => path.reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], root)

const b64 = (a: Typed) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) }
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
/** sequências de números iguais encolhem muito: pares [vezes, valor] quando vale a pena */
function packArray(a: Typed): [string, 0 | 1, unknown] {
  const t = Object.keys(ARRAYS).find(k => a instanceof ARRAYS[k as 'u8'])!
  const r: number[] = []
  for (let i = 0; i < a.length && r.length < a.length / 3;) { let n = 1; while (i + n < a.length && Object.is(a[i + n], a[i])) n++; r.push(n, a[i]!); i += n }
  return r.length < a.length / 3 && r.every(Number.isFinite) ? [t, 1, [a.length, ...r]] : [t, 0, b64(a)]
}
function openArray([t, rle, d]: [string, 0 | 1, unknown]): Typed {
  const C = ARRAYS[t as 'u8']
  if (!rle) return new C(unb64(d as string).buffer as ArrayBuffer)
  const l = d as number[]
  const a = new C(l[0]!)
  let at = 0
  for (let i = 1; i < l.length; i += 2) { a.fill(l[i + 1]!, at, at + l[i]!); at += l[i]! }
  return a
}

/** O que muda no terreno durante a partida. */
const LAND = ['terrain', 'road', 'bed', 'treeCell', 'bridges', 'crossings'] as const

interface Foto { v: 2; tick: number; opts: WorldOptions; nodes: unknown[]; root: unknown; land: unknown; extra: unknown }

/** Nulo quando há golpe combinado por acontecer: tente no passo seguinte. */
export function retratar(p: Partida): string | null {
  const w = p.w
  if (w.waiting) return null
  const known = new Map(table())
  walk(w.map, '@map', known)
  walk(w.rules, '@rules', known)
  const nodes: unknown[] = []
  const ids = new Map<unknown, number>()
  const val = (v: unknown, at: string): unknown => {
    if (v === undefined) return [-1]
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : [-2, Object.is(v, -0) ? '-0' : String(v)]
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v
    const s = known.get(v)
    if (s !== undefined) return [-3, s]
    if (typeof v === 'function') throw new Error(`Função sem endereço em ${at}`)
    const old = ids.get(v)
    if (old !== undefined) return [old]
    const i = nodes.length
    ids.set(v, i)
    nodes.push(0)
    todo.push([i, v as object, at])
    return [i]
  }
  const todo: [number, object, string][] = []
  const drain = () => { while (todo.length) { const [i, o, at] = todo.pop()!; nodes[i] = node(o, at) } }
  const node = (o: object, at: string): unknown => {
    if (ArrayBuffer.isView(o)) return ['t', ...packArray(o as Typed)]
    if (Array.isArray(o)) return ['a', ...o.map((v, k) => val(v, `${at}[${k}]`))]
    if (o instanceof Map) return ['m', ...[...o].flatMap(([k, v]) => [val(k, `${at}k`), val(v, `${at}:${String(k)}`)])]
    if (o instanceof Set) return ['s', ...[...o].map(v => val(v, `${at}{}`))]
    const proto = Object.getPrototypeOf(o)
    const cls = proto === Object.prototype ? '' : Object.keys(CLASSES).find(k => CLASSES[k]!.prototype === proto)
    if (cls === undefined) throw new Error(`Classe desconhecida em ${at}: ${proto?.constructor?.name}`)
    const out: unknown[] = ['o', cls]
    for (const k of Object.keys(o)) {
      if (o === w && (k === 'events' || k === 'probe' || k === 'delayed' || k === 'map' || k === 'rules')) continue
      out.push(k, val((o as Record<string, unknown>)[k], `${at}.${k}`))
    }
    return out
  }
  // pontes e travessias são do terreno: aqui vai o conteúdo, não o endereço
  const plain = (o: unknown): unknown => (ArrayBuffer.isView(o) ? ['t', ...packArray(o as Typed)] : ['j', JSON.stringify(o)])
  const f: Foto = { v: 2, tick: p.tick, opts: w.seats.length > 1 && w.seat !== 0 ? w.seats[0]!.opts : w.opts, nodes, root: 0, land: 0, extra: 0 }
  f.root = val(w, 'w')
  drain()
  f.extra = val({ pronto: p.pronto, fora: p.fora, votacao: p.votacao, cartaT: (p as unknown as { cartaT: number[] }).cartaT }, 'p')
  drain()
  f.land = LAND.map(k => plain(w.map[k]))
  return JSON.stringify(f)
}

export function revelar(s: string): Partida {
  const f = JSON.parse(s) as Foto
  if (f.v !== 2) throw new Error('Versão diferente da partida')
  fixed(true)
  const size = f.opts.size!
  useMap(size)
  const map = new WorldMap(landOf(MAPS[f.opts.map] ?? MAPS.esmeralda!, f.opts.land))
  const rules = rulesOf(f.opts)
  LAND.forEach((k, i) => {
    const l = (f.land as unknown[][])[i]!
    const live = map[k] as unknown
    if (l[0] === 't') (live as Typed).set(openArray(l.slice(1) as [string, 0 | 1, unknown]) as never)
    // no lugar: outras partes do terreno já apontam para estes objetos
    else (JSON.parse(l[1] as string) as object[]).forEach((o, n) => Object.assign((live as object[])[n]!, o))
  })
  const made = f.nodes.map((n) => {
    const [t, c] = n as [string, string]
    return t === 'a' ? [] : t === 'm' ? new Map() : t === 's' ? new Set() : t === 't' ? openArray((n as unknown[]).slice(1) as [string, 0 | 1, unknown]) : c ? Object.create(CLASSES[c]!.prototype) as object : {}
  })
  const val = (v: unknown): unknown => {
    if (!Array.isArray(v)) return v
    const [i, x] = v as [number, string]
    if (i === -1) return undefined
    if (i === -2) return x === '-0' ? -0 : Number(x)
    if (i !== -3) return made[i]
    const path = x.split('|')
    const o = path[0] === '@map' ? find(map, path.slice(1)) : path[0] === '@rules' ? find(rules, path.slice(1)) : find(DATA, path)
    if (o === undefined) throw new Error(`Endereço perdido: ${x}`)
    return o
  }
  f.nodes.forEach((n, i) => {
    const [t, ...r] = n as unknown[]
    const o = made[i]!
    if (t === 'a') for (const v of r) (o as unknown[]).push(val(v))
    else if (t === 's') for (const v of r) (o as Set<unknown>).add(val(v))
    else if (t === 'm') for (let k = 0; k < r.length; k += 2) (o as Map<unknown, unknown>).set(val(r[k]), val(r[k + 1]))
    else if (t === 'o') for (let k = 1; k < r.length; k += 2) (o as Record<string, unknown>)[r[k] as string] = val(r[k + 1])
  })
  const w = val(f.root) as World
  Object.assign(w, { map, rules, events: [], probe: null, delayed: [] })
  useIds(w.ids)
  const p = new Partida(w)
  p.tick = f.tick
  Object.assign(p, val(f.extra))
  return p
}
