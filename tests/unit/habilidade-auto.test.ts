import { expect, it } from 'vitest'
import { autoSkill } from '../../app/game/systems/HeroSystem'
import { spawnFoe } from '../../app/game/systems/WaveSystem'
import { makeWorld } from '../helpers/bot'

it.each(['guerreiro', 'arqueiro', 'mago', 'paladino'] as const)('%s lança sozinho as habilidades que fazem sentido', cls => {
  const w = makeWorld({ cls })
  w.hold = true
  w.hero.level = 12
  w.recalc()
  const used = new Set<string>()
  for (let i = 0; i < 30 * 40; i++) {
    w.hero.hp = w.hero.maxHp * (i > 600 ? 0.5 : 1)
    if (w.enemies.filter(e => e.alive && !e.camp).length < 5) spawnFoe(w, 'recruta_ini', w.hero.x + (i % 7) - 3, w.hero.z + (cls === 'arqueiro' || cls === 'mago' ? 11 : 4))
    if (i % 9 === 0) {
      w.hero.mana = w.hero.stats.mana
      const q = autoSkill(w)
      if (q) { w.input.skills.push(q.slot); w.input.aim = { x: q.x, z: q.z } }
    }
    const cds = { ...w.hero.cds }
    w.step()
    w.events.length = 0
    w.input.aim = null
    for (const k of ['q', 'e', 'c', 'r'] as const) if (w.hero.cds[k] > cds[k] + 0.5) used.add(k)
  }
  expect([...used].sort()).toEqual(cls === 'paladino' ? expect.arrayContaining(['c', 'e', 'q']) : ['c', 'e', 'q', 'r'])
})
