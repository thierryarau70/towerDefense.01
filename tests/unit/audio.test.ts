import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { admit, DUCKED, levelOf, LIMIT, MUSIC_VOL, nextTake, SFX, SOFT, TAKES, TOTAL, type Voice } from '../../app/game/core/mix'
import { ambientFor, CASTLE_ZONE, intruder, musicFor, tension, THEME } from '../../app/game/core/score'
import { World } from '../../app/game/core/World'
import { BOSSES } from '../../app/game/data/enemies'
import { MAP_IDS } from '../../app/game/data/maps'
import type { SfxId } from '../../app/game/core/events'
import type { BossId } from '../../app/game/data/types'
import { spawnFoe, startWave } from '../../app/game/systems/WaveSystem'

const audio = (f: string) => existsSync(new URL(`../../public/audio/${f}.mp3`, import.meta.url))
const src = readFileSync(new URL('../../app/game/core/AudioManager.ts', import.meta.url), 'utf8')
const make = (map = 'esmeralda') => new World({ cls: 'guerreiro', map, seed: 3, legacy: {} })

describe('áudio', () => {
  it('todo efeito declarado tem gravação, inclusive as variações', () => {
    const ids = Object.keys(SFX)
    expect(ids.length).toBeGreaterThan(80)
    expect(ids.filter(i => !audio(`sfx/${i}`))).toEqual([])
    for (const [id, n] of Object.entries(TAKES)) for (let k = 2; k <= n; k++) expect(audio(`sfx/${id}_${k}`), `${id}_${k}`).toBe(true)
  })

  it('cada música pedida e cada camada existem', () => {
    for (const id of Object.keys(MUSIC_VOL)) expect(audio(`musica/${id}`), id).toBe(true)
    for (const [, f] of src.match(/const LAYER[^{]*\{([^}]*)\}/)![1]!.matchAll(/'(\w+)'/g)) expect(audio(`musica/${f}`), f).toBe(true)
  })

  it('a música acompanha trégua, batalha, cerco, chefe, lenda, ascensão e fim', () => {
    const w = make()
    expect(musicFor(w)).toBe('campo')
    w.night = true
    expect(musicFor(w)).toBe('noite')
    w.wave.plan.boss = 'brakk'
    expect(musicFor(w)).toBe('preparo')
    startWave(w)
    expect(musicFor(w)).toBe('batalha')
    w.wave.n = 101
    expect(musicFor(w)).toBe('ascensao')
    w.castle.hp = w.castle.maxHp * 0.5
    expect(musicFor(w, 'ascensao')).toBe('ascensao')
    expect(musicFor(w, 'cerco')).toBe('cerco')
    for (const id of Object.keys(BOSSES)) {
      const u = spawnFoe(w, id as BossId, 30, 0, true)
      expect(musicFor(w)).toBe(THEME[id as BossId])
      u.alive = false
    }
    w.over = true
    expect(musicFor(w)).toBe('fim')
    w.won = true
    expect(musicFor(w)).toBe('gloria')
  })

  it('nenhum chefe divide a música com outro', () => {
    expect(new Set(Object.values(THEME)).size).toBe(Object.keys(BOSSES).length)
  })

  it('a tensão cresce com as fases do chefe e com o herói ferido', () => {
    const w = make()
    expect(tension(w)).toBe(0)
    startWave(w)
    const u = spawnFoe(w, 'mordrak', 30, 0, true)
    const calm = tension(w)
    u.boss!.phase = 2
    const mid = tension(w)
    w.hero.hp = w.hero.maxHp * 0.2
    expect(calm).toBeLessThan(mid)
    expect(tension(w)).toBeGreaterThan(mid)
    u.boss!.phase = 3
    expect(tension(w)).toBe(1)
  })

  it('cada região tem um ambiente gravado', () => {
    for (const m of MAP_IDS) for (const a of ambientFor(make(m))) expect(audio(a), a).toBe(true)
  })
})

describe('mixagem', () => {
  const v = (id: SfxId, vol = 0.3, at = 0): Voice => ({ id, v: vol, at })
  const crowd = (['tropa_golpe', 'tropa_baque', 'flecha', 'flecha_hit', 'besta', 'morte'] as SfxId[]).flatMap(id => [v(id), v(id)])
  const full = [...crowd, ...(['espada', 'impacto', 'critico', 'maca'] as SfxId[]).flatMap(id => [v(id), v(id)]), ...(['moeda', 'cura', 'construir', 'reparo'] as SfxId[]).map(id => v(id)), v('clique'), v('carta')]

  it('todo som do jogo está na mesa, e todo som chamado existe', () => {
    for (const [id, s] of Object.entries(SFX)) expect(s.vol > 0 && s.vol <= 1 && s.gap >= 40, id).toBe(true)
  })
  it('um aviso toca mesmo com a mesa cheia, tirando a vaga do som mais fraco da massa', () => {
    expect(full.length).toBe(TOTAL)
    const out = admit(full, 'rugido', 0.9, 5000)
    expect(typeof out === 'object' && SFX[out.id].group).toBe('massa')
    expect(admit(full, 'tropa_golpe', 0.3, 5000)).toBe(false)
    for (const id of Object.keys(SFX) as SfxId[]) if (SFX[id].group === 'aviso') expect(admit(full, id, 0.7, 5000), id).not.toBe(false)
  })
  it('a massa tem teto próprio e não rouba a vez do herói', () => {
    expect(crowd.length).toBe(LIMIT.massa)
    expect(admit(crowd, 'explosao', 0.1, 5000)).toBe(false)
    expect(admit(crowd, 'espada', 0.3, 5000)).toBe(true)
    expect(typeof admit(crowd, 'explosao', 0.9, 5000)).toBe('object')
  })
  it('o mesmo som não se empilha, mas um golpe perto não é calado por um longe', () => {
    expect(admit([v('tropa_golpe', 0.3, 1000)], 'tropa_golpe', 0.3, 1030)).toBe(false)
    expect(admit([v('tropa_golpe', 0.05, 1000)], 'tropa_golpe', 0.3, 1030)).toBe(true)
    expect(admit([0, 1, 2].map(() => v('tropa_golpe')), 'tropa_golpe', 0.9, 5000)).toBe(false)
  })
  it('a mesma gravação nunca sai duas vezes seguidas', () => {
    let last = 0
    const seen = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const k = nextTake('tropa_golpe', last)
      expect(k).not.toBe(last)
      expect(k >= 1 && k <= 3).toBe(true)
      seen.add(last = k)
    }
    expect(seen.size).toBe(3)
    expect(nextTake('rugido', 1)).toBe(1)
  })
  it('longe, a batalha some e o aviso continua; anúncio abaixa só a massa', () => {
    const o = { sfx: 0.8, ui: 0.8 }
    expect(levelOf('tropa_golpe', { ...o, dist: 60 })).toBe(0)
    expect(levelOf('rugido', { ...o, dist: 90 })).toBeGreaterThan(0.5)
    expect(levelOf('flecha', { ...o, ducked: true }) / levelOf('flecha', o)).toBeCloseTo(DUCKED.mass)
    expect(levelOf('espada', { ...o, ducked: true })).toBe(levelOf('espada', o))
  })
  it('interface tem volume próprio', () => {
    expect(levelOf('clique', { sfx: 0, ui: 1 })).toBeGreaterThan(0)
    expect(levelOf('clique', { sfx: 1, ui: 0 })).toBe(0)
    expect(levelOf('espada', { sfx: 1, ui: 0 })).toBeGreaterThan(0)
  })
  it('a opção suave corta golpes e estrondos e preserva os avisos', () => {
    const o = { sfx: 0.8, ui: 0.8 }
    for (const id of ['perigo', 'wave', 'trava', 'aviso', 'clique', 'canalizar'] as SfxId[]) expect(levelOf(id, { ...o, soft: true }), id).toBe(levelOf(id, o))
    for (const id of ['explosao', 'flecha', 'rugido'] as SfxId[]) expect(levelOf(id, { ...o, soft: true }), id).toBeLessThan(levelOf(id, o))
    expect(admit(crowd.slice(0, SOFT.limit), 'explosao', 0.1, 5000, true)).toBe(false)
    expect(admit(crowd.slice(0, SOFT.limit), 'explosao', 0.1, 5000)).toBe(true)
  })
  it('o perigo no castelo aponta o inimigo mais perto, só durante a luta', () => {
    const w = make()
    const u = spawnFoe(w, 'orc', w.castle.x + 8, w.castle.z)
    expect(intruder(w)).toBeNull()
    startWave(w)
    expect(intruder(w)).toBe(u)
    u.setPos(w.castle.x + CASTLE_ZONE + 5, w.castle.z)
    expect(intruder(w)).toBeNull()
  })
  it('as duas marchas de guerra se revezam', () => {
    const w = make()
    startWave(w)
    const heard = new Set<string>()
    for (let n = 1; n <= 20; n++) { w.wave.n = n; heard.add(musicFor(w)) }
    expect(heard).toEqual(new Set(['batalha', 'assalto']))
  })
})
