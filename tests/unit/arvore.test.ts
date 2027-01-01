import { describe, expect, it } from 'vitest'
import { BRANCHES, LEGACY, LEGACY_MAP } from '../../app/game/data/legacy'
import { layout } from '../../app/utils/arvore'
import { ICONS } from '../../app/utils/icons'
import { makeWorld } from '../helpers/bot'

describe('árvore de habilidades', () => {
  it('todo nó tem ícone, caminho até o centro e custo que cresce', () => {
    expect(new Set(LEGACY.map(n => n.id)).size).toBe(LEGACY.length)
    for (const n of LEGACY) {
      expect(ICONS[n.icon], n.icon).toBeTruthy()
      let at = n
      for (let i = 0; at.needs && i < 20; i++) { expect(LEGACY_MAP[at.needs], at.id).toBeTruthy(); at = LEGACY_MAP[at.needs]! }
      expect(at.needs, n.id).toBeUndefined()
      for (let l = 1; l < n.max; l++) expect(n.cost(l)).toBeGreaterThan(n.cost(l - 1))
    }
  })
  it('galho de herói só vale com ele', () => {
    const dmg = (cls: 'guerreiro' | 'mago', legacy = {}) => makeWorld({ cls, legacy }).hero.stats.dmg
    expect(dmg('guerreiro', { g_forca: 3 })).toBeGreaterThan(dmg('guerreiro'))
    expect(dmg('mago', { g_forca: 3 })).toBe(dmg('mago'))
    expect(makeWorld({ cls: 'mago', legacy: { g_giro: 1 } }).effect('whirl')).toBe(0)
    expect(makeWorld({ cls: 'guerreiro', legacy: { g_giro: 1 } }).effect('whirl')).toBe(1)
  })
  it('no desenho nenhum nó encosta em outro', () => {
    const l = layout()
    expect(l.nodes).toHaveLength(LEGACY.length)
    for (const a of l.nodes) for (const b of l.nodes) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.n.id} ${b.n.id}`).toBeGreaterThan(76)
    expect(BRANCHES.every(b => l.nodes.some(x => x.n.branch === b.id))).toBe(true)
  })
})
