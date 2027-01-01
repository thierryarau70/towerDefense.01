import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ambientFor, musicFor, tension, THEME } from '../../app/game/core/score'
import { World } from '../../app/game/core/World'
import { BOSSES } from '../../app/game/data/enemies'
import { MAP_IDS } from '../../app/game/data/maps'
import type { BossId } from '../../app/game/data/types'
import { spawnFoe, startWave } from '../../app/game/systems/WaveSystem'

const audio = (f: string) => existsSync(new URL(`../../public/audio/${f}.mp3`, import.meta.url))
const src = readFileSync(new URL('../../app/game/core/AudioManager.ts', import.meta.url), 'utf8')
const make = (map = 'esmeralda') => new World({ cls: 'guerreiro', map, seed: 3, legacy: {} })

describe('áudio', () => {
  it('todo efeito declarado tem gravação, inclusive as variações', () => {
    const table = src.slice(src.indexOf('const SFX'), src.indexOf('const FREQUENT'))
    const ids = [...table.matchAll(/(\w+): \[/g)].map(m => m[1]!)
    expect(ids.length).toBeGreaterThan(60)
    expect(ids.filter(i => !audio(`sfx/${i}`))).toEqual([])
    const takes = src.match(/const TAKES[^{]*\{([^}]*)\}/)![1]!
    for (const [, id, n] of takes.matchAll(/(\w+): (\d)/g)) for (let k = 2; k <= Number(n); k++) expect(audio(`sfx/${id}_${k}`), `${id}_${k}`).toBe(true)
  })

  it('cada música pedida e cada camada existem', () => {
    const vol = src.match(/const MUSIC_VOL[^{]*\{([^}]*)\}/)![1]!
    for (const [, id] of vol.matchAll(/(\w+): /g)) expect(audio(`musica/${id}`), id).toBe(true)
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
