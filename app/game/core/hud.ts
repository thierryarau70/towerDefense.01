import { BALANCE } from '../data/balance'
import { WORLD_EVENTS } from '../data/worldEvents'
import { BOSSES } from '../data/enemies'
import type { SkillSlot } from '../data/types'
import { COMBOS } from '../data/combos'
import { EVO_MAP } from '../data/evolutions'
import { SPECS, SPEC_ULT_LEVEL } from '../data/specs'
import { ultEvolved } from '../systems/SpecSystem'
import { eraAt, eraName, RULES } from '../data/eras'
import { themeTip } from '../data/waves'
import { choicesOf, critical } from '../systems/ChoiceSystem'
import { journeyAsk, journeyHud } from '../systems/JourneySystem'
import { modeHud } from '../systems/ModeSystem'
import { furyHud } from '../systems/FurySystem'
import { formationHud } from '../systems/PhalanxSystem'
import { activeRules, eraWave, waveGoal } from '../systems/EraSystem'
import type { World } from './World'
import { canBlock } from '../systems/GuardSystem'
import { squadCount } from '../systems/SquadSystem'
import { moraleName } from '../systems/VeteranSystem'
import { income } from '../systems/EconomySystem'
import { skillReady } from '../systems/HeroSystem'
import { earlyBonus, queued, remaining } from '../systems/WaveSystem'
import type { GameEngine } from './GameEngine'

/** O que o caminho escolhido muda nesta habilidade. */
function pathLine(w: World, id: string) {
  const d = w.spec && SPECS[w.spec]
  if (!d) return ''
  if (d.skill.id === id) return `${d.name}: ${d.skill.text}`
  return d.ult.id === id ? `${d.name}${ultEvolved(w) ? '' : `, no nível ${SPEC_ULT_LEVEL}`}: ${d.ult.text}` : ''
}

function eraHud(w: World) {
  const n = eraWave(w)
  const e = eraAt(n)
  const rules = activeRules(w).map(r => RULES[r])
  return { id: e.id, name: eraName(e, w.map.def.land.id, n), icon: e.icon, text: rules.map(r => `${r.name}: ${r.text}`).join(' '), rules }
}

/** Decisão de um evento do mundo, no mesmo formato das da jornada. */
function eventAsk(w: World) {
  const e = w.event
  if (!e?.ask) return null
  const d = WORLD_EVENTS[e.id]
  return { name: d.name, desc: d.desc, icon: d.icon, tone: d.tone, id: e.id as string, kind: 'evento' as const, t: e.t, dur: e.dur, bad: critical(w), open: false, last: 'Vale se você não responder a tempo', list: choicesOf(w, e.id).map(c => ({ ...c, poor: !!c.cost && !w.canAfford(c.cost) })) }
}

/** Fotografia pequena e imutável do que a interface mostra, tirada ~10 vezes por segundo. */
export function buildHud(e: GameEngine) {
  const w = e.world!
  const h = w.hero
  const p = w.wave.plan
  const boss = e.bossInfo()
  const count: Record<string, number> = {}
  for (const s of w.soldiers) count[s.def] = (count[s.def] ?? 0) + 1
  const mate = h.lastSkill ? COMBOS.find(c => c.pair.includes(h.lastSkill!))?.pair.find(p => p !== h.lastSkill) : null
  return {
    hero: {
      cls: h.cls, spec: w.spec, name: w.evos.length ? EVO_MAP[w.evos.at(-1)!]!.name : w.spec ? SPECS[w.spec].name : h.def.name, evo: w.evos.length, form: h.formT, level: h.level, hp: h.hp, maxHp: h.maxHp, shield: h.shield, mana: h.mana, maxMana: h.stats.mana, energy: h.energy / BALANCE.hero.energyMax,
      xp: h.xp, need: BALANCE.hero.xpForLevel(h.level), alive: h.alive, respawn: Math.max(0, h.respawnT), block: canBlock(w), blocking: h.blocking, counter: h.counterT > 0, canDodge: h.energy >= BALANCE.hero.dodgeCost, danger: h.alive && h.hp < h.maxHp * 0.28,
    },
    skills: h.def.skills.map(s => ({
      id: s.id, tags: s.tags, slot: s.slot as SkillSlot, name: s.name, icon: s.icon, mana: s.mana, desc: s.desc, state: skillReady(w, s.slot), combo: s.id === mate, path: pathLine(w, s.id), pair: COMBOS.find(c => c.pair.includes(s.id))!, cd: h.cds[s.slot], max: s.cd * (1 - h.stats.cdr), unlock: BALANCE.hero.skillUnlock[s.slot],
    })),
    castle: { hp: w.castle.hp, max: w.castle.maxHp, level: w.castle.level, name: w.buildingName(w.castle) },
    wave: {
      n: w.wave.n, phase: w.wave.phase, timer: Math.max(0, w.wave.timer), left: remaining(w), queued: queued(w), total: p.total, next: p.wave, title: p.title, event: p.event, boss: p.boss ? BOSSES[p.boss].name : '',
      tip: p.kind ? themeTip(p.kind) : '', pace: p.pace ?? 'normal', goal: waveGoal(w), counts: p.counts, sides: p.sides, bonus: earlyBonus(w),
    },
    res: { ...w.res },
    inc: income(w),
    army: { count, used: w.popUsed, max: w.popMax, n: w.soldiers.length, morale: w.morale, mood: moraleName(w.morale), down: w.downed.length, ward: w.ward.length },
    command: (e.squad && w.squads[e.squad - 1]!.command) || w.command,
    formation: (e.squad && w.squads[e.squad - 1]!.formation) || w.formation,
    squad: e.squad,
    squads: [1, 2, 3].map(n => ({ n, size: squadCount(w, n), own: !!w.squads[n - 1]!.command })),
    boss: boss && { ...boss, name: BOSSES[boss.id].name, title: BOSSES[boss.id].title, color: BOSSES[boss.id].color },
    blessing: w.blessing ? { ...w.blessing } : null,
    near: e.nearby(),
    alerts: e.alerts(),
    away: !!e.scene?.look,
    speed: e.speed,
    build: e.build ? { ...e.build } : null,
    time: w.time,
    clock: w.clock,
    night: w.night,
    era: eraHud(w),
    mode: modeHud(w),
    fury: furyHud(w), line: formationHud(w),
    journey: journeyHud(w),
    ask: eventAsk(w) ?? journeyAsk(w),
    event: w.event ? { ...WORLD_EVENTS[w.event.id], t: w.event.t, dur: w.event.dur } : null,
    land: w.land.on ? { ...w.map.def.land.phase, t: w.land.t } : null,
    builders: w.builders.length,
    sortie: !!w.sortie,
    bag: w.bag.length,
    kills: w.stats.kills,
  }
}
export type Hud = ReturnType<typeof buildHud>
