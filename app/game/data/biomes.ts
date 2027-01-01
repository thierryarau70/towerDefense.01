import { Rng } from '../core/math'
import { MAPS, type MapDef } from './maps'

/** Terreno próprio de uma partida: outro relevo, rio, estradas e mata. Sem semente, o desenho original do mapa. */
export function landOf(def: MapDef, land?: number): MapDef {
  if (!land) return def
  const r = new Rng(land)
  return { ...def, seed: r.int(1, 99999), riverOffset: (r.chance(0.5) ? 1 : -1) * r.int(38, 50), forest: def.forest * r.range(0.8, 1.2) }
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
  const key = `${def.id}:${def.seed}:${def.riverOffset}:${biome}`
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
