import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { checksum, newAccount, normalizeAccount, SaveManager } from '../../app/game/core/SaveManager'
import { deserialize, serialize } from '../../app/game/core/Serializer'
import { makeItem } from '../../app/game/systems/LootSystem'
import { meltValue, useAccountStore } from '../../app/stores/account'
import { Bot, makeWorld } from '../helpers/bot'

describe('arquivo de progresso', () => {
  it('exporta e importa conta e partida sem perdas', async () => {
    const w = makeWorld()
    const bot = new Bot(w)
    for (let i = 0; i < 900; i++) bot.step()
    const run = serialize(w)
    const s = new SaveManager()
    const a = { ...newAccount(), points: 37 }
    const r = s.parseFile(await s.exportFile(a, run).text())
    expect(r.account).toEqual(a)
    expect(r.run).toEqual(JSON.parse(JSON.stringify(run)))
    expect(deserialize(r.run!).wave.n).toBe(w.wave.n)
  })
  it('recusa arquivos alterados, cortados ou de outro lugar', async () => {
    const s = new SaveManager()
    const t = await s.exportFile(newAccount(), null).text()
    expect(() => s.parseFile(t.replace('"points":0', '"points":999'))).toThrow('alterado')
    expect(() => s.parseFile(t.slice(0, -20))).toThrow('não é um progresso')
    expect(() => s.parseFile('{"app":"outro"}')).toThrow('não é um progresso')
  })
  it('completa contas antigas com os campos que faltam', () => {
    const a = normalizeAccount({ points: 12, legacy: { vida: 2 } } as never)
    expect(a.points).toBe(12)
    expect(a.legacy.vida).toBe(2)
    expect(a.stats.runs).toBe(0)
    expect(Array.isArray(a.stash)).toBe(true)
  })
  it('a soma de verificação muda com o conteúdo', () => {
    expect(checksum({ a: 1 })).not.toBe(checksum({ a: 2 }))
    expect(checksum({ a: 1 })).toBe(checksum({ a: 1 }))
  })
})

describe('conta', () => {
  beforeEach(() => setActivePinia(createPinia()))
  const mk = () => {
    const a = useAccountStore()
    vi.spyOn(a, 'save').mockResolvedValue(true as never)
    return a
  }
  it('encerra a partida somando legado, conquistas, ranking e equipamentos sem duplicar', async () => {
    const a = mk()
    const w = makeWorld()
    const kept = makeItem(w.rng, 5, 'raro', 'arma')
    a.account.loadout = { arma: kept }
    w.equipped = { arma: JSON.parse(JSON.stringify(kept)) }
    w.bag = [makeItem(w.rng, 5, 'epico', 'anel')]
    w.wave.n = 11
    w.stats.kills = 300
    w.stats.bosses = 2
    const r = await a.finishRun(w)
    expect(r.points).toBeGreaterThan(0)
    expect(r.record).toBe(true)
    expect(r.achievements.map(x => x.id)).toEqual(expect.arrayContaining(['primeira', 'wave5', 'wave10', 'kill100', 'boss1']))
    expect(a.account.points).toBe(r.points + r.achievements.reduce((s, x) => s + x.reward, 0))
    expect(a.account.ranking[0]!.wave).toBe(11)
    const ids = [...a.account.stash, ...Object.values(a.account.loadout)].map(i => i!.uid)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(2)
  })
  it('partida abandonada antes da primeira wave não rende pontos', async () => {
    const a = mk()
    expect((await a.finishRun(makeWorld())).points).toBe(0)
  })
  it('a árvore respeita custo, requisitos e limite', () => {
    const a = mk()
    expect(a.legacyState('dano')).toBe('bloqueado')
    expect(a.buyLegacy('vida')).toBe(false)
    a.account.points = 1000
    expect(a.buyLegacy('vida')).toBe(true)
    expect(a.account.points).toBe(996)
    expect(a.buyLegacy('paladino')).toBe(true)
    expect(a.buyLegacy('paladino')).toBe(false)
    expect(a.classes).toContain('paladino')
  })
  it('equipa, troca e derrete itens do arsenal', () => {
    const a = mk()
    const w = makeWorld()
    const x = makeItem(w.rng, 3, 'comum', 'arma')
    const y = makeItem(w.rng, 9, 'lendario', 'arma')
    a.account.stash = [x, y]
    a.equip(x.uid)
    a.equip(y.uid)
    expect(a.account.loadout.arma!.uid).toBe(y.uid)
    expect(a.account.stash.map(i => i.uid)).toEqual([x.uid])
    a.melt(x.uid)
    expect(a.account.stash).toHaveLength(0)
    expect(a.account.points).toBe(meltValue(x))
  })
})
