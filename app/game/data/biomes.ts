import { Rng } from '../core/math'
import { HALF, WorldMap } from '../core/WorldMap'
import { MAPS, type LandShape, type MapDef } from './maps'

const KINDS = ['vale', 'serpente', 'abraco', 'dois_rios', 'lagos'] as const
/** Traçado sorteado: por onde passam os rios e as estradas, quantos lagos e morros, e como a mata se junta. */
function shapeOf(r: Rng): LandShape {
  const id = KINDS[r.int(0, KINDS.length - 1)]!
  const turn = r.range(0, Math.PI * 2)
  const river = (o: Partial<LandShape['rivers'][0]> = {}) => ({ turn, off: r.range(40, 58), bend: 0, amp: r.range(5, 12), freq: r.range(0.022, 0.04), ...o })
  const rivers = {
    vale: () => [river()],
    serpente: () => [river({ off: r.range(62, 74), amp: r.range(18, 26), freq: r.range(0.03, 0.042) })],
    abraco: () => [river({ off: r.range(42, 54), bend: r.range(0.0035, 0.0065), amp: r.range(3, 7) })],
    dois_rios: () => [river(), river({ turn: turn + Math.PI + r.range(-0.35, 0.35), off: r.range(62, 88) })],
    lagos: () => [river({ off: r.range(72, 98) })],
  }[id]()
  const first = r.int(0, 3)
  const loops = Array.from({ length: r.int(2, 4) }, (_, k) => [(first + k) % 4, r.range(64, 108)] as [number, number])
  return {
    id, rivers, loops, exits: [0, 1, 2, 3].map(() => r.range(-62, 62)), sway: r.range(5, 13),
    lakes: id === 'lagos' ? r.int(3, 6) : r.int(0, 2), hills: r.int(1, 6),
    wood: { size: r.range(0.02, 0.055), cut: r.range(0.5, 0.62), thick: r.range(0.24, 0.42) },
  }
}

const lands = new Map<string, MapDef>()
/** Terreno próprio de uma partida: outros rios, pontes, estradas, lagos, morros, mata e locais. Sem semente, o desenho original do mapa. */
export function landOf(def: MapDef, land?: number): MapDef {
  if (!land) return def
  const key = `${def.id}:${land}:${HALF}`
  let m = lands.get(key)
  if (!m) {
    const r = new Rng(land)
    // um traçado em que a estrada cairia na água é descartado e o próximo da mesma semente é tentado
    for (let i = 0; i < 400; i++) {
      m = { ...def, seed: r.int(1, 99999), forest: def.forest * r.range(0.85, 1.15), shape: shapeOf(r) }
      if (new WorldMap(m, true).sound()) break
    }
    if (lands.size > 8) lands.clear()
    lands.set(key, m!)
  }
  return m!
}

/** Cenário: só a aparência. As regras, a renda e o leito do rio continuam sendo os do mapa escolhido. */
export interface Biome { id: string; name: string; icon: string; flora: MapDef['land']['flora']; weather: MapDef['weather']; palette: MapDef['palette']; river?: MapDef['riverKind'] }
const of = (id: string, name: string, icon: string, o: Partial<MapDef['palette']> = {}, river?: MapDef['riverKind']): Biome => {
  const m = MAPS[id]!
  return { id, name, icon, flora: m.land.flora, weather: m.weather, palette: { ...m.palette, ...o }, river }
}
const wood = MAPS.esmeralda!
export const BIOMES: Record<string, Biome> = {
  esmeralda: of('esmeralda', 'Vale Verdejante', 'forest'),
  gelida: of('gelida', 'Terras Geladas', 'snowing'),
  cinzas: of('cinzas', 'Campos Vulcânicos', 'volcano', {}, 'lava'),
  deserto: of('deserto', 'Dunas Douradas', 'cactus', { water: '#2f9a94' }),
  pantano: of('pantano', 'Charco Sombrio', 'swamp'),
  lua: of('lua', 'Bosque Enluarado', 'moon'),
  celestial: of('celestial', 'Jardins Celestes', 'angel-wings', { water: '#5fa8e0' }),
  abismo: of('abismo', 'Terra Corrompida', 'portal', {}, 'vazio'),
  outono: {
    id: 'outono', name: 'Mata de Outono', icon: 'falling-leaf', flora: 'mata', weather: ['limpo', 'chuva', 'neblina'],
    palette: { ...wood.palette, grassA: '#a08a3c', grassB: '#7d6a30', dirt: '#83593a', leafA: '#b8532a', leafB: '#d9892f', leafC: '#e3b23c', sky: '#c9c3b4', fog: '#c6b394', sun: '#ffd09a', water: '#3d7f88' },
  },
  florada: {
    id: 'florada', name: 'Vale das Cerejeiras', icon: 'flower-emblem', flora: 'mata', weather: ['polen', 'limpo'],
    palette: { ...wood.palette, grassA: '#7fa653', grassB: '#5d8a48', dirt: '#96785a', leafA: '#d987a6', leafB: '#f0b3c8', leafC: '#f7d6de', trunk: '#5b3c38', sky: '#c4d8ea', fog: '#dccfd4', sun: '#fff0e0', water: '#4a9fc0' },
  },
}

/** Cenários possíveis em cada dezena de waves depois da primeira, no tom da era. */
const ROAD: string[][] = [
  ['outono', 'florada', 'deserto'], ['pantano', 'lua'], ['deserto', 'celestial', 'outono', 'esmeralda'], ['gelida'], ['cinzas'],
  ['deserto', 'celestial', 'florada'], ['abismo', 'lua'], ['pantano', 'cinzas'], ['abismo', 'celestial'],
]
export const BIOME_WAVES = 10

/** Cenário de uma wave: o do mapa até a 10, e outro a cada dezena. Nunca repete o anterior. */
export function biomeAt(home: string, wave: number, seed: number): string {
  let at = home
  const r = new Rng(seed * 13 + 7)
  for (let d = 0; d < Math.floor((Math.max(1, wave) - 1) / BIOME_WAVES); d++) {
    const all = (ROAD[d] ?? Object.keys(BIOMES)).filter(b => b !== at)
    const far = all.filter(b => b !== home)
    const from = far.length ? far : all
    const k = r.next()
    // dezena com um só cenário igual ao atual: qualquer outro serve
    const pick = from.length ? from : Object.keys(BIOMES).filter(b => b !== at)
    at = pick[Math.floor(k * pick.length)]!
  }
  return at
}

const made = new Map<string, MapDef>()
/** O mapa com a roupa do cenário. O mesmo pedido devolve o mesmo objeto, para saber quando mudou. */
export function dressed(def: MapDef, biome: string): MapDef {
  const b = BIOMES[biome]
  if (!b || biome === def.id) return def
  const key = `${def.id}:${def.seed}:${def.shape?.rivers[0]!.turn ?? 0}:${biome}`
  let m = made.get(key)
  if (!m) {
    // só rios fundos trocam de aparência: gelo, areia, lodo e nuvens têm regra própria e precisam ser reconhecidos
    const river = def.riverKind === 'agua' || def.riverKind === 'vazio' ? b.river ?? 'agua' : def.riverKind
    const water = river === def.riverKind && river !== 'agua' ? def.palette.water : b.palette.water
    m = { ...def, id: b.id, name: b.name, weather: b.weather, riverKind: river, palette: { ...b.palette, water }, land: { ...def.land, flora: b.flora } }
    if (made.size > 40) made.clear()
    made.set(key, m)
  }
  return m
}
