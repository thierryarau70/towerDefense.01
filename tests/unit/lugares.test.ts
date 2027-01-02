import { describe, expect, it } from 'vitest'
import { makeWorld } from '../helpers/bot'
import { ICONS } from '../../app/utils/icons'
import { PLACE_ICON, placeTone } from '../../app/utils/mapa'
import { poiTodo, usePoi } from '../../app/game/systems/PoiSystem'

const world = () => makeWorld({ seed: 7 })

describe('lugares no mapa', () => {
  it('todo símbolo existe no jogo', () => {
    for (const i of Object.values(PLACE_ICON)) expect(ICONS[i!], i).toBeTruthy()
    for (const p of world().map.pois) if (p.kind !== 'veio') expect(PLACE_ICON[p.kind], p.kind).toBeTruthy()
  })
  it('a madeireira pede visita até ser sua', () => {
    const w = world()
    const p = w.map.pois.find(q => q.kind === 'lenha')!
    expect(placeTone(w, p)).toBe('fazer')
    expect(usePoi(w, p)).toBeNull()
    expect(poiTodo(w, p)).toBeNull()
    expect(placeTone(w, p)).toBe('seu')
  })
  it('acampamento com guardas aparece como luta', () => {
    const w = world()
    for (let i = 0; i < 90; i++) w.step()
    const p = w.map.pois.find(q => q.kind === 'acampamento')!
    expect(placeTone(w, p)).toBe('lutar')
  })
  it('lugar ainda não reconhecido não entrega o que é', () => {
    const w = world()
    const p = w.map.pois.find(q => q.kind === 'caverna')!
    expect(placeTone(w, p)).toBe('nada')
  })
})
