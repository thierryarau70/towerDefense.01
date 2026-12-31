import { defineStore } from 'pinia'
import { shallowRef, ref, reactive, markRaw } from 'vue'
import { useAccountStore, saver, type RunResult } from './account'
import { GameEngine, type Diagnostics } from '~/game/core/GameEngine'
import { buildHud, type Hud } from '~/game/core/hud'
import { deserialize } from '~/game/core/Serializer'
import type { GameEvent } from '~/game/core/events'
import type { KeyAction } from '~/game/core/InputManager'
import { ACHIEVEMENTS, type AchievementDef } from '~/game/data/achievements'
import { WORLD_EVENTS } from '~/game/data/worldEvents'
import { BOSSES } from '~/game/data/enemies'
import type { BossId, BuildingId, ClassId } from '~/game/data/types'
import type { UpgradeDef } from '~/game/data/upgrades'
import { damage } from '~/game/systems/CombatSystem'
import { chooseCard, rerollCards } from '~/game/systems/ProgressionSystem'
import { startWave } from '~/game/systems/WaveSystem'

export type MenuPage = null | 'classe' | 'herois' | 'exercito' | 'inventario' | 'legado' | 'conquistas' | 'ranking' | 'ajustes' | 'instalar' | 'ajuda' | 'conta'
export type Panel = null | 'pausa' | 'construir' | 'exercito' | 'inventario' | 'construcao' | 'ajustes' | 'ajuda' | 'conquistas'
export interface Notice { id: number; text: string; tone: string; icon?: string }

/** Painéis que congelam a batalha. Construir e exército mantêm o jogo correndo. */
const FREEZES: Panel[] = ['pausa', 'inventario', 'ajustes', 'ajuda', 'conquistas']
let nid = 1
const screen_ = globalThis.screen

export const useGameStore = defineStore('jogo', () => {
  const account = useAccountStore()
  const engine = shallowRef<GameEngine | null>(null)
  const screen = ref<'carregando' | 'menu' | 'jogo'>('carregando')
  const page = ref<MenuPage>(null)
  const panel = ref<Panel>(null)
  const hud = shallowRef<Hud | null>(null)
  const cards = shallowRef<UpgradeDef[] | null>(null)
  const rerolls = ref(0)
  const selected = ref<number | null>(null)
  const notices = ref<Notice[]>([])
  const banner = shallowRef<{ id: number; title: string; sub: string; tone: string } | null>(null)
  const boss = shallowRef<{ id: BossId; name: string; title: string; color: string } | null>(null)
  const result = shallowRef<RunResult | null>(null)
  const lost = ref(false)
  const debug = ref(false)
  const diag = shallowRef<Diagnostics | null>(null)
  /** incrementado quando algo do mundo muda por ação da interface */
  const rev = ref(0)
  const hurt = ref(0)
  const ui = reactive({ touch: false, error: '' })
  let castleHp = 0
  /** a câmera está mostrando uma cena: a interface some */
  const cine = ref(false)
  /** nível das obras novas; vazio acompanha o nível do castelo */
  const buildLevel = ref<number | null>(null)
  const tutorial = ref(false)
  const unlocked = shallowRef<AchievementDef | null>(null)
  const queue: AchievementDef[] = []
  let checkT = 0
  let toastT = 0

  function init(canvas: HTMLCanvasElement) {
    ui.touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1
    try {
      engine.value = markRaw(new GameEngine(canvas, { ...account.settings }, {
        event: onEvent, action: onAction, hud: refresh, interact: (_k, id) => openBuilding(id), save: () => { void autosave() }, context: (v) => { lost.value = v }, cine: (v) => { cine.value = v; if (!v) boss.value = null },
      }))
    } catch (e) {
      console.error(e)
      ui.error = 'Este aparelho não conseguiu iniciar o WebGL, necessário para os gráficos 3D. Atualize o navegador ou ative a aceleração por hardware.'
      return
    }
    debug.value = new URLSearchParams(location.search).has('debug')
    const unlock = () => engine.value?.audio.unlock()
    for (const t of ['pointerup', 'keydown', 'touchend']) window.addEventListener(t, unlock, { once: true })
    if (import.meta.dev || debug.value) Object.assign(window, { __EB: { damage, engine: engine.value, store: { screen, page, panel, hud, start, resume, toMenu, openPanel, openBuilding, pick } } })
    toMenu()
  }

  function refresh() {
    const e = engine.value
    if (!e?.world || e.mode !== 'jogo') return
    hud.value = buildHud(e)
    cards.value = e.world.cardChoices
    rerolls.value = e.world.rerolls
    if (debug.value) diag.value = { ...e.diag }
    const hp = e.world.castle.hp
    if (hp < castleHp - 1) hurt.value++
    castleHp = hp
    const now = performance.now()
    if (now - checkT > 900 && !e.world.over) {
      checkT = now
      const got = account.checkAchievements(e.world)
      if (got.length) {
        queue.push(...got)
        if (!unlocked.value) nextUnlocked()
      }
    }
  }

  function nextUnlocked() {
    clearTimeout(toastT)
    unlocked.value = null
    const d = queue.shift()
    if (!d) return
    unlocked.value = d
    engine.value?.audio.play('conquista')
    toastT = window.setTimeout(nextUnlocked, 4600)
  }

  function toast(text: string, tone = 'info', icon?: string) {
    const last = notices.value[notices.value.length - 1]
    if (last?.text === text) return
    const id = nid++
    notices.value = [...notices.value.slice(-3), { id, text, tone, icon }]
    setTimeout(() => { notices.value = notices.value.filter(n => n.id !== id) }, tone === 'epico' ? 4200 : 2800)
  }

  function announce(title: string, sub: string, tone: string, ms = 2600) {
    const id = nid++
    banner.value = { id, title, sub, tone }
    setTimeout(() => { if (banner.value?.id === id) banner.value = null }, ms)
  }

  function onEvent(e: GameEvent) {
    switch (e.t) {
      case 'notice': toast(e.text, e.tone, e.icon); break
      case 'wave': if (e.event === 'normal' || e.event === 'grande') announce(`Wave ${e.wave}`, e.title, e.event === 'grande' ? 'epico' : 'guerra'); break
      case 'waveclear': announce('Vitória', `Wave ${e.wave} vencida, +${e.gold} de ouro`, 'bom', 2200); break
      case 'boss': {
        const b = BOSSES[e.id]
        boss.value = { id: e.id, name: b.name, title: b.title, color: b.color }
        break
      }
      case 'world': {
        const d = WORLD_EVENTS[e.id]
        if (e.on) announce(d.name, d.desc, d.tone === 'bom' ? 'bom' : d.tone, 4200)
        break
      }
      case 'night':
        if (e.on) announce('Anoiteceu', 'Inimigos mais fortes, torres no escuro enxergam menos, saque maior', 'guerra', 3600)
        else announce('Amanheceu', 'O sol queima as criaturas da noite e o exército recupera vida', 'bom', 3000)
        break
      case 'castleup': rev.value++; if (panel.value === 'construcao') closePanel(); break
      case 'levelup': rev.value++; break
      case 'built':
      case 'collapse': rev.value++; if (e.t === 'collapse' && e.b.id === selected.value) closePanel(); break
      case 'gameover': void end(); break
    }
  }

  async function end() {
    const e = engine.value!
    closePanel()
    const r = await account.finishRun(e.world!)
    setTimeout(() => {
      e.pause('fim')
      result.value = r
    }, 2600)
  }

  /** Encerra por vontade própria: conta como partida concluída. */
  async function abandon() {
    const e = engine.value!
    e.world!.over = true
    panel.value = null
    e.resume('pausa')
    result.value = await account.finishRun(e.world!)
    e.pause('fim')
  }

  async function autosave() {
    const s = engine.value?.snapshot()
    if (s) await account.saveRun(s)
  }

  function toMenu() {
    tutorial.value = false
    result.value = null
    panel.value = null
    cards.value = null
    cine.value = false
    boss.value = null
    queue.length = 0
    buildLevel.value = null
    unlocked.value = null
    hud.value = null
    page.value = null
    screen.value = 'menu'
    engine.value?.startMenu('esmeralda')
  }

  async function quit() {
    await autosave()
    toMenu()
  }

  /** Tela cheia e deitada onde o aparelho permitir; onde não permitir, RotateNotice pede para girar. */
  async function goLandscape() {
    if (!ui.touch || !account.settings.landscape) return
    try {
      const alone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
      if (!alone && !document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })
      await (screen_.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape')
    } catch { /* iPhone e navegadores que não deixam travar */ }
  }

  async function start(cls: ClassId, map: string) {
    const e = engine.value!
    void goLandscape()
    const old = account.run ? await saver.loadRun() : null
    if (old) await account.finishRun(deserialize(old))
    account.account.lastClass = cls
    account.account.lastMap = map
    void account.save()
    void saver.persist()
    result.value = null
    page.value = null
    castleHp = 0
    screen.value = 'jogo'
    e.startRun({ cls, map, seed: (Math.random() * 1e9) | 0, legacy: { ...account.account.legacy }, loadout: JSON.parse(JSON.stringify(account.account.loadout)) })
    refresh()
    await autosave()
    if (!account.account.tutorial) {
      startTutorial()
    }
  }

  function startTutorial() {
    const w = engine.value?.world
    if (!w || w.wave.phase !== 'prep') return toast('Vença esta wave para rever o tutorial', 'info')
    closePanel()
    w.hold = true
    tutorial.value = true
  }

  /** Concluído ou pulado: não aparece mais sozinho e a horda volta a contar. */
  function endTutorial() {
    if (!tutorial.value) return
    tutorial.value = false
    if (engine.value?.world) engine.value.world.hold = false
    account.account.tutorial = true
    void account.save()
  }

  /** Pela ajuda do menu: a próxima partida começa com o guia. */
  function replayTutorial() {
    if (screen.value === 'jogo') return startTutorial()
    account.account.tutorial = false
    void account.save()
    page.value = 'classe'
  }

  async function resume() {
    void goLandscape()
    const r = await saver.loadRun()
    if (!r) {
      account.setRun(null)
      return toast('Não há partida salva para continuar', 'ruim')
    }
    castleHp = 0
    page.value = null
    screen.value = 'jogo'
    engine.value!.resumeRun(r)
    refresh()
    if (!engine.value!.world!.cardChoices) openPanel('pausa')
  }

  /* ---------------------------------------------------------------- painéis */
  function openPanel(p: Panel) {
    const e = engine.value
    if (!e || screen.value !== 'jogo' || result.value || cards.value) return
    if (e.build) e.cancelBuild()
    if (panel.value === p && p !== 'construcao') return closePanel()
    panel.value = p
    if (p !== 'construcao') {
      selected.value = null
      e.select(null)
    }
    if (FREEZES.includes(p)) e.pause('painel')
    else e.resume('painel')
    if (p === 'pausa') void autosave()
    click()
    refresh()
  }

  function closePanel() {
    panel.value = null
    selected.value = null
    engine.value?.select(null)
    engine.value?.resume('painel')
  }

  function openBuilding(id: number) {
    selected.value = id
    engine.value?.select(id)
    openPanel('construcao')
  }

  function onAction(a: KeyAction) {
    switch (a.a) {
      case 'pause': return openPanel(panel.value === 'pausa' ? null : 'pausa')
      case 'escape': return panel.value ? closePanel() : openPanel('pausa')
      case 'build': return openPanel('construir')
      case 'inventory': return openPanel('inventario')
      case 'troops': return openPanel('exercito')
      case 'auto': return toggleAuto()
      case 'speed': return toggleSpeed()
      case 'debug': debug.value = !debug.value
    }
  }

  function toggleAuto() {
    account.settings.autoAttack = !account.settings.autoAttack
    applySettings()
    toast(account.settings.autoAttack ? 'Ataque automático ligado' : 'Ataque automático desligado', 'info', 'crossed-swords')
  }

  function toggleSpeed() {
    const e = engine.value!
    e.speed = e.speed === 1 ? 1.5 : e.speed === 1.5 ? 2 : 1
    refresh()
  }

  function applySettings() {
    engine.value?.applySettings({ ...account.settings })
    void account.saveSettings()
  }

  function pick(id: string) {
    const e = engine.value!
    chooseCard(e.world!, id)
    e.scene?.refreshHero()
    cards.value = null
    rev.value++
    e.resume('cartas')
    refresh()
  }

  function reroll() {
    if (!rerollCards(engine.value!.world!)) engine.value!.audio.play('erro')
    refresh()
  }

  function build(t: BuildingId) {
    closePanel()
    engine.value!.beginBuild(t, buildLevel.value ?? engine.value!.world!.castle.level)
    click()
  }

  function callWave() {
    startWave(engine.value!.world!, true)
    refresh()
  }

  function click() {
    engine.value?.audio.play('clique')
  }

  /** Executa uma ação de simulação que devolve mensagem de erro ou null. */
  function act(fn: () => string | null | boolean | void, ok?: string) {
    const r = fn()
    if (typeof r === 'string') {
      engine.value?.audio.play('erro')
      toast(r, 'ruim')
    } else if (ok) toast(ok, 'bom')
    rev.value++
    engine.value?.scene?.refreshHero()
    refresh()
    return typeof r !== 'string'
  }

  return {
    engine, screen, page, panel, hud, cards, rerolls, selected, notices, banner, boss, result, lost, debug, diag, rev, hurt, ui, cine, unlocked, buildLevel, tutorial, endTutorial, replayTutorial,
    nextUnlocked, init, refresh, toast, toMenu, quit, start, resume, abandon, openPanel, closePanel, openBuilding, applySettings, toggleAuto, toggleSpeed, pick, reroll, build, callWave, click, act, autosave,
  }
})
