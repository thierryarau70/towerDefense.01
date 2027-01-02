import { maxFoes, nearestHero } from './CrewSystem'
import { landRange } from './TerritorySystem'
import type { World } from '../core/World'
import { cellCenter, cellIndex, GRID, toCell } from '../core/WorldMap'
import { BALANCE } from '../data/balance'
import { ALLY, FOE, type Actor } from '../entities/Actor'
import type { Unit } from '../entities/Unit'
import { frenzy } from './BossModSystem'
import { insideTelegraph } from './BossSystem'
import { resolveUnitAttack } from './CombatSystem'
import { edgeDist } from './CollisionSystem'
import { canAct } from './MovementSystem'
import type { FlowField } from './PathfindingSystem'
import { scout } from './EraSystem'
import { orderOf } from './SquadSystem'
import { spawnFoe } from './WaveSystem'

/**
 * IA em intervalos escalonados: cada unidade "pensa" a cada ~0,25 s em momentos diferentes.
 * Entre pensamentos só o ataque e o deslocamento rodam por passo.
 */
const SORTIE: Partial<Record<World['command'], number>> = { seguir: 40, castelo: 62, ponto: 40 }

/**
 * Investida: arqueiros, magos e catapultas que ferem a base de longe viram alvo.
 * As ordens Manter, Recuar e Proteger continuam segurando todo mundo no lugar.
 */
function planSortie(w: World) {
  const h = w.hero
  const reach = SORTIE[w.command]
  const old = w.sortie
  w.sortie = null
  if (!reach) return
  const guard = w.command === 'castelo' || !h.alive
  const ax = w.command === 'ponto' ? w.rally.x : guard ? w.castle.x : h.x
  const az = w.command === 'ponto' ? w.rally.z : guard ? w.castle.z : h.z
  let score = 1e9
  for (const e of w.enemies) {
    if (!e.alive || e.camp || e.flying || !e.projectile || w.time - e.hotAt > 9) continue
    const d = Math.hypot(e.x - ax, e.z - az)
    if (d > (guard ? 62 : reach)) continue
    const s = d - (e.ai === 'siege' ? 14 : 0) - (e === old ? 12 : 0)
    if (s < score) {
      score = s
      w.sortie = e
    }
  }
  if (w.sortie) w.nav.updateSortie(w.sortie.x, w.sortie.z)
}

export function updateAI(w: World, dt: number) {
  w.each(() => {
    w.sortieT -= dt
    if (w.sortieT <= 0 || (w.sortie && !w.sortie.alive)) {
      w.sortieT = 0.5
      planSortie(w)
    }
    for (const u of w.mine) {
      if (!u.alive) continue
      u.thinkT -= dt
      if (u.thinkT <= 0) {
        u.thinkT = 0.22 + (u.id % 5) * 0.02
        thinkSoldier(w, u)
      }
      act(w, u, dt)
    }
  })
  for (const u of w.enemies) {
    if (!u.alive || u.boss) continue
    u.thinkT -= dt
    if (u.thinkT <= 0) {
      u.thinkT = 0.25 + (u.id % 7) * 0.02
      thinkEnemy(w, u)
    }
    act(w, u, dt)
  }
}

/** Executa o ataque: preparação → impacto → recarga. */
export function act(w: World, u: Unit, dt: number) {
  u.cd -= dt
  u.chargeCd -= dt
  u.chargeT = Math.max(0, u.chargeT - dt)
  if (!canAct(u)) return
  if (u.windup >= 0) {
    u.windup -= dt
    if (u.windup < 0) resolveUnitAttack(w, u)
    return
  }
  const t = u.target
  if (!t || !t.alive || u.cd > 0) return
  const d = edgeDist(u, t)
  if (d <= u.range + (u.projectile ? 0 : 0.25)) {
    let interval = u.interval
    if (u.def === 'berserker') interval *= 0.45 + 0.55 * (u.hp / u.maxHp)
    if (u.hasteT > 0) interval *= 0.75
    if (u.boss) interval *= (u.boss.rageT > 0 ? 0.6 : 1) / frenzy(u)
    u.cd = interval
    u.attackDur = Math.min(0.75, Math.max(0.35, interval * 0.75))
    u.windup = u.attackDur * 0.45
    u.attackAnim = 1
    u.swings++
    u.windTarget = t
  }
}

function setWp(u: Unit, x: number, z: number) {
  u.wpX = x
  u.wpZ = z
  u.hasWp = true
}

/** Segue o campo de fluxo olhando algumas células à frente; devolve a construção que barra o caminho. */
export function followField(w: World, u: Unit, f: FlowField, team: number): Actor | null {
  let k = cellIndex(toCell(u.x), toCell(u.z))
  if (f.next[k]! < 0 && f.dist[k]! !== 0) {
    const p = w.nav.nearestFree(u.x, u.z, team)
    setWp(u, p.x, p.z)
    return null
  }
  let tx = u.x
  let tz = u.z
  for (let i = 0; i < 4; i++) {
    const n = f.next[k]!
    if (n < 0) break
    if (team === FOE && w.nav.occ[n]) {
      const b = w.buildingById.get(w.nav.occ[n]!)
      if (b && b.alive && !b.def.walkable) {
        setWp(u, b.x, b.z)
        return b
      }
    }
    const x = cellCenter(n % GRID)
    const z = cellCenter((n / GRID) | 0)
    if (i > 0 && !w.nav.clearLine(u.x, u.z, x, z, team)) break
    tx = x
    tz = z
    k = n
  }
  // leve desvio individual para a horda não andar em fila indiana
  const j = ((u.id % 9) - 4) * 0.22
  setWp(u, tx + j, tz - j)
  return null
}

/* ------------------------------------------------------------------ soldados */

/**
 * Sai da área que um chefe marcou, se percebeu a tempo. A percepção é sorteada pelo par soldado e golpe,
 * sem gastar o gerador da partida: quem não viu aquele golpe não muda de ideia no meio.
 */
function evade(w: World, u: Unit): boolean {
  const E = BALANCE.boss.evade
  for (const t of w.telegraphs) {
    if (!t.owner?.boss || t.total - t.t < 0.3 || !insideTelegraph(t, u.x, u.z, u.radius + 0.3)) continue
    const see = Math.min(E.max, E.base + E.perLevel * u.level)
    if (((Math.imul(u.id * 31 + t.seed, 2654435761) >>> 0) % 1000) / 1000 > see) continue
    const dx = u.x - t.x
    const dz = u.z - t.z
    let a = Math.atan2(dx, dz)
    if (t.shape === 'linha' || t.shape === 'cone') {
      // para o lado, atravessando a borda mais próxima
      const side = dx * Math.cos(t.rot) - dz * Math.sin(t.rot)
      a = t.rot + (side >= 0 ? Math.PI / 2 : -Math.PI / 2)
    }
    u.target = null
    u.windup = -1
    setWp(u, u.x + Math.sin(a) * 6, u.z + Math.cos(a) * 6)
    return true
  }
  return false
}

function thinkSoldier(w: World, u: Unit) {
  if (w.telegraphs.length && evade(w, u)) return
  const h = w.hero
  const o = orderOf(w, u)
  const guard = u.duty === 'guarda' && h.alive
  const cmd = guard ? 'proteger' : o.command
  const melee = !u.projectile
  if (u.target && !u.target.alive) u.target = null

  if (u.ai === 'healer') {
    let best: Actor | null = null
    let worst = 0.96
    const near: Actor[] = []
    w.hash.query(u.x, u.z, 15, ALLY, near)
    for (const a of near) {
      if (a === u) continue
      const r = a.hp / a.maxHp - (a.kind === 'hero' ? 0.08 : 0)
      if (r < worst) {
        worst = r
        best = a
      }
    }
    if (best) {
      u.target = best
      if (edgeDist(u, best) > u.range * 0.9) setWp(u, best.x, best.z)
      else u.hasWp = false
      return
    }
    if (u.target?.team === ALLY) u.target = null
  }

  if (u.duty === 'resgate' && w.downed.length && cmd !== 'recuar') {
    const q = w.downed.reduce((a, b) => (Math.hypot(a.x - u.x, a.z - u.z) < Math.hypot(b.x - u.x, b.z - u.z) ? a : b))
    if (Math.hypot(q.x - u.x, q.z - u.z) < 26) {
      u.target = null
      if (Math.hypot(q.x - u.x, q.z - u.z) > 1.6) setWp(u, q.x, q.z)
      else u.hasWp = false
      return
    }
  }

  // centro e raio de engajamento de acordo com a ordem atual
  let ax = u.x
  let az = u.z
  let r: number = BALANCE.army.engageFollow
  let leash = 19
  if (!h.alive && (cmd === 'seguir' || cmd === 'proteger')) {
    ax = w.castle.x
    az = w.castle.z
    r = 24
    leash = 30
  } else if (cmd === 'seguir') {
    ax = h.x
    az = h.z
  } else if (cmd === 'castelo') {
    ax = w.castle.x
    az = w.castle.z
    r = 25
    leash = 31
  } else if (cmd === 'atacar') {
    r = BALANCE.army.engageAttack
    leash = 999
  } else if (cmd === 'manter') {
    ax = u.slotX
    az = u.slotZ
    r = BALANCE.army.engageHold
    leash = 10
  } else if (cmd === 'recuar') {
    r = 2.6
    leash = 4
  } else if (cmd === 'proteger') {
    ax = h.x
    az = h.z
    r = 7.5
    leash = 11
  } else {
    ax = o.rally.x
    az = o.rally.z
    r = 13
    leash = 18
  }
  const isBandit = (a: Actor) => (a as Unit).camp > 0 && !(a as Unit).target && cmd !== 'atacar'
  // um em cada três fica de guarda, a não ser que o exército seja muito pequeno
  const so = w.sortie && u.ai !== 'siege' && u.ai !== 'healer' && (u.slot % 3 !== 0 || w.soldiers.length < 5) ? w.sortie : null
  const nearSortie = (a: Actor) => !!so && Math.hypot(a.x - so.x, a.z - so.z) < 13
  const valid = (a: Actor) => nearSortie(a) || Math.hypot(a.x - ax, a.z - az) < leash && (!melee || !(a as Unit).flying || Math.hypot(a.x - u.x, a.z - u.z) < 4)

  if (u.target && !valid(u.target)) u.target = null
  if (!u.target || u.thinkT < 0.3) {
    const reach = Math.max(melee ? 0 : u.range, Math.min(r, 16))
    const search = cmd === 'atacar' ? r : reach
    const cand = w.hash.nearest(u.x, u.z, search + 2, FOE, a => valid(a) && !isBandit(a) && (cmd === 'atacar' || Math.hypot(a.x - ax, a.z - az) < Math.max(r, melee ? 0 : u.range)))
    if (cand) {
      const cur = u.target
      if (!cur || Math.hypot(cand.x - u.x, cand.z - u.z) < Math.hypot(cur.x - u.x, cur.z - u.z) - 1.5) u.target = cand
    }
  }

  if (!u.target && so) u.target = so

  const t = u.target
  if (t) {
    const d = edgeDist(u, t)
    if (so && t === so && d > u.range * 0.85 && !w.nav.clearLine(u.x, u.z, t.x, t.z, 0)) {
      // sai pelo portão em vez de empurrar a muralha por dentro
      followField(w, u, w.nav.toSortie, ALLY)
      return
    }
    if (u.projectile) {
      const slotD = Math.hypot(u.slotX - u.x, u.slotZ - u.z)
      if (d < 3.6 && u.ai !== 'siege') {
        // recua mantendo o inimigo no alcance
        const l = d + u.radius + t.radius || 1
        setWp(u, u.x + ((u.x - t.x) / l) * 4, u.z + ((u.z - t.z) / l) * 4)
      } else if (d > u.range) {
        approach(w, u, t)
      } else if (cmd === 'seguir' && h.move > 0.4 && slotD > 5) {
        setWp(u, u.slotX, u.slotZ)
      } else {
        u.hasWp = false
      }
    } else if (d > u.range * 0.85) {
      if (u.ai === 'cavalry' && u.chargeCd <= 0 && d > 5 && d < 17 && w.nav.clearLine(u.x, u.z, t.x, t.z, 0)) {
        u.chargeT = 1.6
        u.chargeCd = 7
        w.sfx('cavalo', u.x, u.z)
      }
      approach(w, u, t)
    } else {
      u.hasWp = false
    }
    return
  }

  const d = Math.hypot(u.slotX - u.x, u.slotZ - u.z)
  if (d < 0.35) {
    u.hasWp = false
    return
  }
  if (d > 48 && cmd === 'seguir' && h.alive) {
    // muito para trás (ex.: renascimento): realoca perto do herói
    const p = w.nav.nearestFree(h.x + w.rng.range(-4, 4), h.z + w.rng.range(-4, 4), 0)
    u.setPos(p.x, p.z)
    w.emit({ t: 'dust', x: p.x, z: p.z, n: 5 })
    return
  }
  if (d > 4 && !w.nav.clearLine(u.x, u.z, u.slotX, u.slotZ, 0)) {
    const cr = Math.hypot(u.x - w.castle.x, u.z - w.castle.z)
    if ((cmd === 'castelo' || !h.alive) && cr < 21) {
      // já está no pátio: contorna o castelo até a vaga do outro lado
      const from = Math.atan2(u.x - w.castle.x, u.z - w.castle.z)
      const to = Math.atan2(u.slotX - w.castle.x, u.slotZ - w.castle.z)
      const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from))
      for (const s of [Math.sign(turn) || 1, -(Math.sign(turn) || 1)]) {
        const a = from + s * Math.min(0.55, Math.abs(turn))
        const p = w.nav.nearestFree(w.castle.x + Math.sin(a) * 13.5, w.castle.z + Math.cos(a) * 13.5, 0)
        if (!w.nav.clearLine(u.x, u.z, p.x, p.z, 0)) continue
        setWp(u, p.x, p.z)
        return
      }
    }
    const heroField = h.alive && (cmd === 'seguir' || cmd === 'proteger' || cmd === 'atacar')
    followField(w, u, heroField ? w.nav.toHero : w.nav.rally(o.squad), ALLY)
  } else {
    setWp(u, u.slotX, u.slotZ)
  }
}

function approach(w: World, u: Unit, t: Actor) {
  if (u.team === ALLY && !w.nav.clearLine(u.x, u.z, t.x, t.z, 0)) {
    const near = Math.hypot(t.x - w.hero.x, t.z - w.hero.z) < 16
    if (near && w.hero.alive) {
      followField(w, u, w.nav.toHero, ALLY)
      return
    }
  }
  // cerca o alvo em vez de empilhar no mesmo ponto
  const a = (u.id * 2.399) % 6.283
  const r = Math.min(1.1, t.radius + 0.35)
  setWp(u, t.x + Math.cos(a) * r, t.z + Math.sin(a) * r)
}

/* ------------------------------------------------------------------ inimigos */

function thinkEnemy(w: World, u: Unit) {
  if (u.target && !u.target.alive) u.target = null
  const h = u.tauntT > 0 ? w.heroes[u.taunter]! : nearestHero(w, u.x, u.z)
  const castle = w.castle

  if (u.flee) {
    // corre de quem estiver perto; sem perigo, dá voltas ao redor do castelo
    u.target = null
    const t = w.hash.nearest(u.x, u.z, 13, ALLY)
    const a = t ? Math.atan2(u.x - t.x, u.z - t.z) + (u.id % 2 ? 0.7 : -0.7) : Math.atan2(u.x, u.z) + 0.5
    const r = 46
    const p = t ? { x: u.x + Math.sin(a) * 9, z: u.z + Math.cos(a) * 9 } : { x: Math.sin(a) * r, z: Math.cos(a) * r }
    const l = Math.hypot(p.x, p.z)
    // não deixa o goblin se encurralar na borda do mapa
    const k = l > 66 ? 60 / l : 1
    const f = w.nav.nearestFree(p.x * k, p.z * k, 0)
    setWp(u, f.x, f.z)
    return
  }

  // bandidos guardam o acampamento
  if (u.camp) {
    const home = Math.hypot(u.x - u.homeX, u.z - u.homeZ)
    if (!u.target && home < 14) u.target = w.hash.nearest(u.x, u.z, 11, ALLY)
    if (u.target && (home > 26 || u.target.kind === 'building')) u.target = null
    if (u.target) {
      if (edgeDist(u, u.target) > u.range * 0.85) setWp(u, u.target.x, u.target.z)
      else u.hasWp = false
    } else if (home > 1.2) {
      setWp(u, u.homeX, u.homeZ)
    } else {
      u.hasWp = false
      if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.02)
    }
    return
  }

  if (scout(w, u)) return

  if (u.tauntT > 0 && h.alive) {
    u.target = h
    engage(w, u, h)
    return
  }

  if (u.ai === 'necro') {
    u.castCd -= 0.3
    if (u.castCd <= 0) {
      let mine = 0
      for (const e of w.enemies) if (e.owner === u.id && e.alive) mine++
      if (mine < 4 && w.enemies.length < maxFoes(w) + 20) {
        for (let i = 0; i < 3; i++) {
          const s = spawnFoe(w, 'esqueleto', u.x + w.rng.range(-2, 2), u.z + w.rng.range(-2, 2))
          s.owner = u.id
          s.summoned = true
          s.xpValue *= 0.3
          s.goldValue = 0
        }
        w.emit({ t: 'ring', x: u.x, z: u.z, r: 3, color: 0x58d6a0 })
        w.sfx('magia', u.x, u.z)
      }
      u.castCd = 8
    }
  }

  if (u.ai === 'ram') {
    const block = followField(w, u, w.nav.toCastle, FOE)
    const wall = block ?? w.nearestBuilding(u.x, u.z, 5, b => !!b.def.gate || b.type === 'muralha' || b === castle)
    u.target = wall
    if (wall) {
      if (edgeDist(u, wall) <= u.range) u.hasWp = false
      else if (!block) setWp(u, wall.x, wall.z)
    }
    return
  }
  if (u.ai === 'siege') {
    const b = w.nearestBuilding(u.x, u.z, u.range, x => !x.def.walkable && !(x.type === 'muralha' && x.level < 2))
    u.target = b
    if (b) u.hasWp = false
    else followField(w, u, w.nav.toCastle, FOE)
    return
  }
  if (u.ai === 'dragon') {
    const t = w.hash.nearest(u.x, u.z, u.range + 2, ALLY) ?? w.nearestBuilding(u.x, u.z, u.range, b => !b.def.walkable)
    u.target = t
    if (t && edgeDist(u, t) < u.range) {
      // circula o alvo enquanto cospe fogo
      const a = Math.atan2(u.x - t.x, u.z - t.z) + 0.5
      setWp(u, t.x + Math.sin(a) * u.range * 0.75, t.z + Math.cos(a) * u.range * 0.75)
    } else {
      setWp(u, castle.x, castle.z)
    }
    return
  }

  const seen = w.event?.id === 'nevoeiro' && u.projectile ? 0.8 : 1
  const aggro = seen * (u.ai === 'assassin' ? 34 : u.projectile ? u.range * landRange(w, null) + 1 : u.ai === 'cavalry' ? 13 : 7.5)
  let t: Actor | null = null
  if (u.ai === 'assassin' && h.alive && Math.hypot(h.x - u.x, h.z - u.z) < aggro) t = h
  else t = w.hash.nearest(u.x, u.z, aggro, ALLY)
  // atrás de um muro não adianta: quem não atira precisa de caminho livre
  if (t && !u.projectile && !w.nav.clearLine(u.x, u.z, t.x, t.z, FOE)) t = null
  if (t) {
    u.target = t
    engage(w, u, t)
    return
  }

  const reach = u.projectile ? u.range * landRange(w, null) * 0.85 : 2.2
  const dC = edgeDist(u, castle)
  if (dC <= reach) {
    u.target = castle
    if (dC <= u.range * 0.9) u.hasWp = false
    else setWp(u, castle.x, castle.z)
    return
  }
  const block = followField(w, u, w.nav.toCastle, FOE)
  if (block) {
    u.target = block
    if (edgeDist(u, block) <= u.range * 0.9) u.hasWp = false
    return
  }
  if (u.projectile) {
    const b = w.nearestBuilding(u.x, u.z, u.range * 0.9, x => !!x.def.attack || !!x.def.gate)
    if (b) {
      u.target = b
      u.hasWp = false
      return
    }
  } else {
    // construções coladas no caminho também são atacadas
    const b = w.nearestBuilding(u.x, u.z, 1.6, x => !x.def.walkable && x.type !== 'muralha')
    if (b) {
      u.target = b
      u.hasWp = false
      return
    }
  }
  u.target = null
}

function engage(w: World, u: Unit, t: Actor) {
  const d = edgeDist(u, t)
  if (u.projectile) {
    if (d < 4.2) {
      const l = Math.hypot(u.x - t.x, u.z - t.z) || 1
      setWp(u, u.x + ((u.x - t.x) / l) * 5, u.z + ((u.z - t.z) / l) * 5)
      if (d < 2) u.hasteT = 0.4
    } else if (d > u.range * 0.95) {
      setWp(u, t.x, t.z)
    } else {
      u.hasWp = false
    }
    return
  }
  if (u.ai === 'cavalry' && u.chargeCd <= 0 && d > 4.5 && d < 15) {
    u.chargeT = 1.5
    u.chargeCd = 7
    w.sfx('cavalo', u.x, u.z)
  }
  if (d > u.range * 0.85) {
    if (u.ai === 'assassin') {
      // aproxima-se pelas costas do alvo
      const side = u.id % 2 ? 1 : -1
      const k = Math.min(1, d / 9) * 3.2
      const l = Math.hypot(t.x - u.x, t.z - u.z) || 1
      setWp(u, t.x + (-(t.z - u.z) / l) * k * side, t.z + ((t.x - u.x) / l) * k * side)
    } else {
      approach(w, u, t)
    }
  } else {
    u.hasWp = false
  }
}
