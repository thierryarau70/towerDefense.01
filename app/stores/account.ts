import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { SaveManager, DEFAULT_SETTINGS, newAccount, type Account, type Settings } from '~/game/core/SaveManager'
import type { RunSnapshot } from '~/game/core/Serializer'
import { monumentLegacy } from '~/game/systems/FortressSystem'
import type { World } from '~/game/core/World'
import { ACHIEVEMENTS, SUM_STATS, type AccountStats, type AchievementDef } from '~/game/data/achievements'
import { BALANCE } from '~/game/data/balance'
import type { EquipSlot, Item } from '~/game/data/equipment'
import { EQUIP_SLOTS } from '~/game/data/equipment'
import { FREE_CLASSES, LEGACY, LEGACY_MAP } from '~/game/data/legacy'
import { MAPS } from '~/game/data/maps'
import type { ClassId } from '~/game/data/types'
import { RARITY_ORDER } from '~/game/data/upgrades'

export const saver = new SaveManager()
export const STASH_LIMIT = 60
export const meltValue = (it: Item) => [1, 1, 2, 4, 8, 15][RARITY_ORDER.indexOf(it.rarity)]! + it.plus

export interface RunResult { wave: number; points: number; kills: number; bosses: number; time: number; level: number; cls: ClassId; achievements: AchievementDef[]; record: boolean; items: number }

export const useAccountStore = defineStore('conta', {
  state: () => ({
    account: newAccount() as Account,
    settings: { ...DEFAULT_SETTINGS } as Settings,
    loaded: false,
    /** resumo da partida salva, para o botão Continuar */
    run: null as null | { wave: number; cls: ClassId; level: number; map: string; at: number },
    storage: 'ok' as 'ok' | 'cota' | 'indisponivel',
    lastSave: 0,
  }),
  getters: {
    classes: (s): ClassId[] => [...FREE_CLASSES, ...LEGACY.filter(n => n.unlockClass && s.account.legacy[n.id]).map(n => n.unlockClass!)],
    maps: (s): string[] => ['esmeralda', ...LEGACY.filter(n => n.unlockMap && s.account.legacy[n.id]).map(n => n.unlockMap!)],
  },
  actions: {
    async load() {
      saver.onError = (k) => { this.storage = k }
      const [a, s, r] = await Promise.all([saver.loadAccount(), saver.loadSettings(), saver.loadRun()])
      this.account = a
      this.settings = s
      this.applyLook()
      this.setRun(r)
      this.loaded = true
    },
    setRun(r: RunSnapshot | null) {
      this.run = r ? { wave: r.wave.n, cls: r.opts.cls, level: r.hero.level, map: r.opts.map, at: r.savedAt } : null
    },
    save() {
      return saver.saveAccount(toRaw(this.account))
    },
    /** Escala, letra e movimento da interface. */
    applyLook() {
      const d = document.documentElement
      d.style.setProperty('--hud', String(this.settings.hudScale))
      d.classList.toggle('letra-simples', this.settings.plainFont)
      d.classList.toggle('calma', this.settings.calm)
    },
    saveSettings() {
      this.applyLook()
      return saver.saveSettings(toRaw(this.settings))
    },
    async saveRun(r: RunSnapshot | null) {
      if (!r) return false
      this.setRun(r)
      const ok = await saver.saveRun(r)
      if (ok) {
        this.lastSave = Date.now()
        this.storage = 'ok'
      }
      return ok
    },
    /* ---------------------------------------------------------- legado */
    legacyCost(id: string) {
      return LEGACY_MAP[id]!.cost(this.account.legacy[id] ?? 0)
    },
    legacyState(id: string): 'max' | 'bloqueado' | 'caro' | 'ok' {
      const n = LEGACY_MAP[id]!
      if ((this.account.legacy[id] ?? 0) >= n.max) return 'max'
      if (n.needs && !this.account.legacy[n.needs]) return 'bloqueado'
      return this.account.points >= this.legacyCost(id) ? 'ok' : 'caro'
    },
    buyLegacy(id: string) {
      if (this.legacyState(id) !== 'ok') return false
      this.account.points -= this.legacyCost(id)
      this.account.legacy[id] = (this.account.legacy[id] ?? 0) + 1
      void this.save()
      return true
    },
    /* ---------------------------------------------------------- arsenal da conta */
    equip(uid: string, slot?: EquipSlot) {
      const a = this.account
      const it = a.stash.find(i => i.uid === uid)
      if (!it) return
      const slots = EQUIP_SLOTS.filter(s => s.kind === it.kind)
      const to = slot && slots.some(s => s.id === slot) ? slot : (slots.find(s => !a.loadout[s.id]) ?? slots[0]!).id
      const old = a.loadout[to]
      a.stash.splice(a.stash.indexOf(it), 1)
      if (old) a.stash.push(old)
      a.loadout[to] = it
      void this.save()
    },
    unequip(slot: EquipSlot) {
      const it = this.account.loadout[slot]
      if (!it) return
      delete this.account.loadout[slot]
      this.account.stash.push(it)
      void this.save()
    },
    mark(uid: string, k: 'fav' | 'lock') {
      const it = [...this.account.stash, ...Object.values(this.account.loadout)].find(i => i?.uid === uid)
      if (!it) return
      it[k] = !it[k]
      void this.save()
    },
    melt(uid: string) {
      const i = this.account.stash.findIndex(x => x.uid === uid)
      if (i < 0 || this.account.stash[i]!.lock) return
      this.account.points += meltValue(this.account.stash[i]!)
      this.account.stash.splice(i, 1)
      void this.save()
    },
    meltMany(uids: readonly string[]) {
      const out = new Set(uids)
      this.account.points += this.account.stash.reduce((t, it) => t + (out.has(it.uid) && !it.lock ? meltValue(it) : 0), 0)
      this.account.stash = this.account.stash.filter(it => it.lock || !out.has(it.uid))
      void this.save()
    },
    /* ---------------------------------------------------------- conquistas */
    /** Totais da conta com a partida em andamento por cima. */
    liveStats(w: World | null): AccountStats {
      const t = { ...this.account.stats }
      if (!w || w.over) return t
      t.bestWave = Math.max(t.bestWave, w.wave.n)
      t.castleMax = Math.max(t.castleMax, w.castle.level)
      t.heroMax = Math.max(t.heroMax, w.hero.level)
      t.playTime += Math.round(w.stats.time)
      t.deaths += w.hero.deaths
      t.gold += Math.round(w.stats.gold)
      for (const k of SUM_STATS) t[k] += Math.round(w.stats[k])
      return t
    },
    /** Libera na hora o que a partida em andamento já alcançou. */
    checkAchievements(w: World): AchievementDef[] {
      const t = this.liveStats(w)
      const a = this.account
      const got = ACHIEVEMENTS.filter(d => !a.achievements.includes(d.id) && t[d.stat] >= d.goal)
      if (!got.length) return got
      for (const d of got) {
        a.achievements.push(d.id)
        w.earned.push(d.id)
        a.points += d.reward
      }
      void this.save()
      return got
    },
    /* ---------------------------------------------------------- fim de partida */
    async finishRun(w: World): Promise<RunResult> {
      const a = this.account
      const s = w.stats
      const map = MAPS[w.opts.map] ?? MAPS.esmeralda!
      const points = w.wave.n < 1 ? 0 : Math.max(1, Math.round(BALANCE.legacy.points(w.wave.n, s.kills, s.bosses) * map.reward * monumentLegacy(w)))
      const t = a.stats
      const record = w.wave.n > t.bestWave
      t.runs++
      t.bestWave = Math.max(t.bestWave, w.wave.n)
      t.castleMax = Math.max(t.castleMax, w.castle.level)
      t.heroMax = Math.max(t.heroMax, w.hero.level)
      t.playTime += Math.round(s.time)
      t.deaths += w.hero.deaths
      t.gold += Math.round(s.gold)
      for (const k of SUM_STATS) t[k] += Math.round(s[k])
      const got = ACHIEVEMENTS.filter(d => !a.achievements.includes(d.id) && t[d.stat] >= d.goal)
      a.achievements.push(...got.map(g => g.id))
      a.points += points + got.reduce((x, g) => x + g.reward, 0)
      a.ranking = [...a.ranking, { wave: w.wave.n, cls: w.hero.cls, map: w.opts.map, level: w.hero.level, kills: s.kills, time: Math.round(s.time), at: Date.now(), points }]
        .sort((x, y) => y.wave - x.wave || y.kills - x.kills).slice(0, 20)
      // o equipamento volta para o arsenal, sem duplicar o que já era da conta
      const worn = new Set(Object.values(w.equipped).map(i => i!.uid))
      const pool = new Map<string, Item>()
      for (const i of [...a.stash, ...Object.values(a.loadout) as Item[], ...w.bag]) if (!worn.has(i.uid)) pool.set(i.uid, i)
      a.loadout = JSON.parse(JSON.stringify(w.equipped))
      a.stash = [...pool.values()].sort((x, y) => Number(!!y.lock || !!y.fav) - Number(!!x.lock || !!x.fav) || RARITY_ORDER.indexOf(y.rarity) - RARITY_ORDER.indexOf(x.rarity) || y.ilvl - x.ilvl).slice(0, STASH_LIMIT)
      this.run = null
      await this.save()
      await saver.clearRun()
      return { wave: w.wave.n, points, kills: s.kills, bosses: s.bosses, time: s.time, level: w.hero.level, cls: w.hero.cls, achievements: [...ACHIEVEMENTS.filter(d => w.earned.includes(d.id)), ...got], record, items: s.items }
    },
  },
})
