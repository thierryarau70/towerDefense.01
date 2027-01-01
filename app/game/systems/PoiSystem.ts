import type { World } from '../core/World'
import type { Poi, WorldMap } from '../core/WorldMap'
import type { EnemyId, ResourceKey } from '../data/types'
import { makeEnemy } from '../entities/Enemy'
import { giveItem, makeItem, rollRarity } from './LootSystem'

export interface PoiState { id: number; claimed: boolean; readyWave: number; guards: number }

export const initPois = (map: WorldMap): PoiState[] => map.pois.map(p => ({ id: p.id, claimed: false, readyWave: 0, guards: 0 }))
export const poiById = (w: World, id: number) => w.map.pois.find(p => p.id === id)
const st = (w: World, id: number) => w.pois.find(p => p.id === id)!

export function poiIncome(w: World, out: Record<ResourceKey, number>) {
  for (const p of w.map.pois) {
    if (!st(w, p.id)?.claimed) continue
    const k = 1 + w.wave.n * 0.03
    if (p.kind === 'mina') out.gold += 0.6 * k
    else if (p.kind === 'lenha') out.wood += 0.7 * k
    else if (p.kind === 'pedreira') out.stone += 0.55 * k
  }
}

/** Rótulo da interação disponível, ou null se não houver nada a fazer. */
export function poiAction(w: World, p: Poi): string | null {
  const s = st(w, p.id)
  switch (p.kind) {
    case 'mina': return s.claimed ? null : 'Reativar a mina'
    case 'lenha': return s.claimed ? null : 'Contratar lenhadores'
    case 'pedreira': return s.claimed ? null : 'Reabrir a pedreira'
    case 'santuario': return w.wave.n >= s.readyWave ? 'Pedir uma bênção' : null
    case 'bau': return w.wave.n >= s.readyWave ? 'Abrir o baú' : null
    default: return null
  }
}

/** O ponto está "ativo" (baú fechado, santuário aceso, guardas presentes)? */
export function poiActive(w: World, p: Poi) {
  const s = st(w, p.id)
  if (p.kind === 'acampamento') return w.enemies.some(e => e.camp === p.id)
  if (p.kind === 'mina' || p.kind === 'lenha' || p.kind === 'pedreira') return s.claimed
  return w.wave.n >= s.readyWave
}

export function usePoi(w: World, p: Poi) {
  const s = st(w, p.id)
  if (!poiAction(w, p)) return
  switch (p.kind) {
    case 'mina':
    case 'lenha':
    case 'pedreira': {
      s.claimed = true
      const g = p.kind === 'mina' ? { gold: 40 } : p.kind === 'lenha' ? { wood: 50 } : { stone: 40 }
      w.gain(g)
      w.notice(`${p.name}: produção garantida até o fim da partida`, 'bom', p.kind === 'mina' ? 'gold-mine' : p.kind === 'lenha' ? 'wood-pile' : 'stone-pile')
      w.sfx('pronto')
      break
    }
    case 'santuario': {
      const id = w.rng.pick(['furia', 'vida', 'vento'] as const)
      w.blessing = { id, t: 60 }
      s.readyWave = w.wave.n + 3
      w.recalc()
      w.emit({ t: 'pillar', x: p.x, z: p.z, r: 3, color: 0x9fe6ff })
      w.notice(id === 'furia' ? 'Bênção da Fúria: +30% de dano por 60 s' : id === 'vida' ? 'Bênção da Vida: regeneração por 60 s' : 'Bênção do Vento: +20% de velocidade por 60 s', 'epico', 'sun-radiations')
      w.sfx('cura')
      break
    }
    case 'bau': {
      s.readyWave = w.wave.n + 8
      w.stats.chests++
      w.gain({ gold: 25 + w.wave.n * 9, wood: 15 + w.wave.n * 2 })
      giveItem(w, makeItem(w.rng, w.wave.n + 1, rollRarity(w.rng, (w.mods.luck ?? 0) + 2, 'incomum')), 'Baú do vale')
      w.emit({ t: 'pillar', x: p.x, z: p.z, r: 1.4, color: 0xffd76a })
      break
    }
  }
}

/** Guardas de acampamento: renascem algumas waves depois de derrotados. */
export function refreshCamps(w: World) {
  for (const p of w.map.pois) {
    if (p.kind !== 'acampamento') continue
    const s = st(w, p.id)
    if (w.wave.n < s.readyWave || s.guards > 0) continue
    const n = 4 + Math.min(5, Math.floor(w.wave.n / 8))
    const lvl = Math.max(1, w.wave.n)
    const kinds: EnemyId[] = w.wave.n > 12 ? ['barbaro', 'orc', 'arqueiro_ini', 'barbaro'] : ['campones', 'espadachim_ini', 'arqueiro_ini', 'campones']
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283
      const u = makeEnemy(i === 0 ? 'barbaro' : kinds[i % 4]!, lvl, w.map.def.enemyHp, i === 0)
      const f = w.nav.dirty ? { x: p.x + Math.cos(a) * 3.4, z: p.z + Math.sin(a) * 3.4 } : w.nav.nearestFree(p.x + Math.cos(a) * 3.4, p.z + Math.sin(a) * 3.4, 1)
      u.setPos(f.x, f.z)
      u.rot = u.prot = a
      u.camp = p.id
      u.homeX = f.x
      u.homeZ = f.z
      w.enemies.push(u)
    }
    s.guards = n
  }
}

export function checkCamps(w: World) {
  for (const p of w.map.pois) {
    if (p.kind !== 'acampamento') continue
    const s = st(w, p.id)
    if (s.guards <= 0 || w.enemies.some(e => e.camp === p.id && e.alive)) continue
    s.guards = 0
    s.readyWave = w.wave.n + 6
    w.stats.camps++
    w.gain({ gold: 60 + w.wave.n * 14, wood: 40, stone: 30, crystals: 1 })
    giveItem(w, makeItem(w.rng, w.wave.n + 2, rollRarity(w.rng, (w.mods.luck ?? 0) + 2, 'raro')), 'Acampamento de bandidos')
    w.notice('Acampamento de bandidos limpo!', 'epico', 'campfire')
  }
}
