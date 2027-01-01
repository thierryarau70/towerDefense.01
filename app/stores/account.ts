import { defineStore } from 'pinia'
import { toRaw } from 'vue'
import { SaveManager, DEFAULT_SETTINGS, newAccount, type Account, type Settings } from '~/game/core/SaveManager'
import type { RunSnapshot } from '~/game/core/Serializer'
import { closeRun, type RunResult } from '~/game/core/records'
import { MISSION_REWARD, missionNow, refreshMissions, type Mission } from '~/game/data/missions'
import { dayOf, type ModeId, type DiffId } from '~/game/data/modes'
import type { World } from '~/game/core/World'
import type { SpecId } from '~/game/data/specs'
import { ACHIEVEMENTS, SUM_STATS, type AccountStats, type AchievementDef } from '~/game/data/achievements'
import type { EquipSlot, Item } from '~/game/data/equipment'
import { EQUIP_SLOTS } from '~/game/data/equipment'
import { FREE_CLASSES, LEGACY, LEGACY_MAP } from '~/game/data/legacy'
import type { ClassId } from '~/game/data/types'
import { RARITY_ORDER } from '~/game/data/upgrades'

export const saver = new SaveManager()
export { STASH_LIMIT, type RunResult } from '~/game/core/records'
export const meltValue = (it: Item) => [1, 1, 2, 4, 8, 15][RARITY_ORDER.indexOf(it.rarity)]! + it.plus


export const useAccountStore = defineStore('conta', {
  state: () => ({
    account: newAccount() as Account,
    settings: { ...DEFAULT_SETTINGS } as Settings,
    loaded: false,
    /** resumo da partida salva, para o botão Continuar */
    run: null as null | { wave: number; cls: ClassId; level: number; map: string; at: number; mode: ModeId; diff: DiffId; spec: SpecId | null; evos: string[]; gear: RunSnapshot['equipped'] },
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
      this.run = r ? { wave: r.wave.n, cls: r.opts.cls, level: r.hero.level, map: r.opts.map, at: r.savedAt, mode: r.opts.mode ?? 'sobrevivencia', spec: r.spec ?? null, evos: r.evos ?? [], gear: r.equipped, diff: r.opts.diff ?? 'veterano' } : null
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
      d.classList.toggle('contraste', this.settings.contrast)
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
      if (!w || w.over || w.rules.mode.id === 'sandbox') return t
      if (w.rules.mode.counts) t.bestWave = Math.max(t.bestWave, w.wave.n)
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
      if (w.rules.mode.id === 'sandbox') return []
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
      const r = closeRun(this.account, w)
      // o campo de testes não mexe na conta nem na partida guardada
      if (r.mode === 'sandbox') return r
      this.run = null
      await this.save()
      await saver.clearRun()
      return r
    },
    /* ---------------------------------------------------------- missões */
    /** Traz as missões que chegaram desde a última visita. */
    checkMissions() {
      if (refreshMissions(this.account.missions, dayOf(Date.now()), this.account.stats)) void this.save()
    },
    claim(q: Mission) {
      const l = this.account.missions.list
      const i = l.findIndex(x => x.id === q.id && !!x.w === !!q.w)
      if (i < 0 || missionNow(l[i]!, this.account.stats) < l[i]!.need) return 0
      const v = MISSION_REWARD[l[i]!.w ? 'week' : 'day']
      l.splice(i, 1)
      this.account.points += v
      void this.save()
      return v
    },
  },
})
