import { World, type WorldOptions } from '../../app/game/core/World'
import type { BuildingId, SkillSlot, TroopId } from '../../app/game/data/types'
import { FOE } from '../../app/game/entities/Actor'
import { buildCost, lockedReason, placeBuilding, repairAll, snap, upgradeBuilding, maxLevelFor } from '../../app/game/systems/ConstructionSystem'
import { chooseCard, openCards } from '../../app/game/systems/ProgressionSystem'
import { recruit, troopLock } from '../../app/game/systems/RecruitSystem'
import { skillReady } from '../../app/game/systems/HeroSystem'

export const makeWorld = (o: Partial<WorldOptions> = {}) => new World({ cls: 'guerreiro', map: 'esmeralda', seed: 42, legacy: {}, ...o })

const RARE = ['comum', 'incomum', 'raro', 'epico', 'lendario', 'mitico']

/** Jogador automático simples: luta perto da base, constrói, recruta e evolui. */
export class Bot {
  t = 0
  builds: BuildingId[] = ['torre_arqueiros', 'quartel', 'mina', 'torre_arqueiros', 'fazenda', 'mina', 'torre_canhao', 'ferreiro', 'torre_gelo', 'torre_arqueiros', 'hospital', 'torre_fogo', 'torre_canhao', 'torre_eletrica', 'templo', 'torre_veneno', 'mercado', 'torre_eletrica', 'fazenda', 'mina', 'torre_magica', 'torre_magica', 'torre_canhao', 'torre_magica', 'torre_eletrica']
  idx = 0
  constructor(readonly w: World, readonly active = true) {}

  step(dt = 1 / 30) {
    this.think(dt)
    this.w.step(dt)
  }

  /** Decide e preenche os comandos do jogador em foco, sem avançar a partida. */
  think(dt = 1 / 30) {
    const { w } = this
    const h = w.hero
    openCards(w)
    if (w.cardChoices) {
      const best = [...w.cardChoices].sort((a, b) => RARE.indexOf(b.rarity) - RARE.indexOf(a.rarity))[0]!
      chooseCard(w, best.id)
    }
    this.t -= dt
    if (this.t <= 0) {
      this.t = 0.5
      this.manage()
    }
    const inp = w.input
    inp.autoAttack = this.active
    inp.mx = inp.mz = 0
    if (this.active && h.alive) {
      const e = w.hash.nearest(0, 0, 45, FOE, a => !(a as { camp?: number }).camp)
      const ranged = h.def.attack.kind === 'ranged'
      const low = h.hp < h.maxHp * 0.35
      let tx = 0
      let tz = 12
      if (e && !low) {
        const d = Math.hypot(e.x - h.x, e.z - h.z)
        const keep = ranged ? 9 : 2.2
        if (d > keep) { tx = e.x; tz = e.z }
        else if (ranged && d < 6) { tx = h.x * 2 - e.x; tz = h.z * 2 - e.z }
        else { tx = h.x; tz = h.z }
        if (d < 8) for (const s of ['r', 'c', 'e', 'q'] as SkillSlot[]) if (skillReady(w, s) === 'ok') { inp.skills.push(s); break }
      }
      for (const t of w.telegraphs) if (Math.hypot(t.x - h.x, t.z - h.z) < t.r + 1 && t.t < 0.35) inp.dodge = true
      const d = Math.hypot(tx - h.x, tz - h.z)
      if (d > 0.5) { inp.mx = (tx - h.x) / d; inp.mz = (tz - h.z) / d }
    }
  }

  manage() {
    const { w } = this
    if (w.castle.hp < w.castle.maxHp * 0.6) repairAll(w)
    const next = this.builds[this.idx]
    const saving = w.wave.n >= w.castle.level * 3 - 1 && w.castle.level < 5
    if (saving) upgradeBuilding(w, w.castle.id)
    if (next && !lockedReason(w, next) && (!saving || w.res.gold > 500)) {
      if (w.canAfford(buildCost(w, next)) && this.place(next)) this.idx++
    }
    if (w.castle.level >= 5 && w.wave.n >= w.castle.level * 3) upgradeBuilding(w, w.castle.id)
    const order: TroopId[] = ['guarda', 'cavaleiro', 'espadachim', 'arqueiro', 'recruta']
    for (const t of order) if (!troopLock(w, t)) { if (w.rng.chance(0.5)) recruit(w, t); break }
    if (!next || w.res.gold > 500) {
      const b = w.buildings.filter(x => x !== w.castle && w.owns(x) && (x.def.attack || x.type === 'quartel') && x.level < maxLevelFor(w, x)).sort((a, c) => a.level - c.level)[0]
      if (b) upgradeBuilding(w, b.id)
    }
  }

  place(id: BuildingId, level = 1, near = 10, far = 30): boolean {
    for (let i = 0; i < 60; i++) {
      const a = this.w.rng.range(0, 6.283)
      const r = this.w.rng.range(near, far)
      const s = snap(id, 0, Math.cos(a) * r, Math.sin(a) * r)
      if (!placeBuilding(this.w, id, s.cx, s.cz, 0, level)) return true
    }
    return false
  }

  /** Roda até a wave alvo, o fim da partida ou o limite de tempo simulado. */
  run(maxWave: number, maxTime = 6000) {
    while (!this.w.over && this.w.wave.n < maxWave && this.w.time < maxTime) this.step()
    return this.w
  }
}
