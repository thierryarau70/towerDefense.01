import { defineStore } from 'pinia'
import { shallowRef, ref, reactive, markRaw } from 'vue'
import { useAccountStore, saver, type RunResult } from './account'
import { useRankStore } from './rank'
import type { SfxId } from '../game/core/events'
import { SPEAKERS, type Fala } from '~/game/core/falas'
import { GameEngine, type Diagnostics } from '~/game/core/GameEngine'
import type { MenuLook } from '~/game/core/MenuScene'
import { buildHud, type Hud } from '~/game/core/hud'
import { deserialize } from '~/game/core/Serializer'
import { SPECS, type SpecId } from '~/game/data/specs'
import { evolve } from '~/game/systems/EvolutionSystem'
import { chooseSpec, postponeSpec } from '~/game/systems/SpecSystem'
import type { GameEvent } from '~/game/core/events'
import type { KeyAction } from '~/game/core/InputManager'
import { ACHIEVEMENTS, type AchievementDef } from '~/game/data/achievements'
import { HEROES } from '~/game/data/heroes'
import { BIOMES } from '~/game/data/biomes'
import { MAPS } from '~/game/data/maps'
import { MATERIALS, type MatId } from '~/game/data/materials'
import { LATEST_NEWS } from '~/game/data/news'
import { TIPS } from '~/game/data/tips'
import type { World } from '~/game/core/World'
import { WORLD_EVENTS } from '~/game/data/worldEvents'
import { eraAt, eraName, RULES } from '~/game/data/eras'
import { activeRules } from '~/game/systems/EraSystem'
import type { BossModId } from '~/game/data/bossMods'
import { BOSSES } from '~/game/data/enemies'
import { bossPhases } from '~/game/systems/BossSystem'
import { dailyOf, dayOf, MODES, type RunOptions } from '~/game/data/modes'
import type { BossId, BuildingId, ClassId } from '~/game/data/types'
import type { UpgradeDef } from '~/game/data/upgrades'
import { damage } from '~/game/systems/CombatSystem'
import { startWorldEvent } from '~/game/systems/WorldEventSystem'
import { chooseCard, rerollCards } from '~/game/systems/ProgressionSystem'
import { causeText } from '~/game/systems/ModeSystem'
import { startWave } from '~/game/systems/WaveSystem'

export type MenuPage = null | 'classe' | 'herois' | 'exercito' | 'inventario' | 'legado' | 'conquistas' | 'cartas' | 'ranking' | 'ajustes' | 'instalar' | 'ajuda' | 'conta' | 'novidades' | 'salao' | 'missoes'
export type Panel = null | 'pausa' | 'construir' | 'exercito' | 'inventario' | 'construcao' | 'ajustes' | 'ajuda' | 'conquistas' | 'cartas' | 'fortaleza' | 'mapa'
export interface Notice { id: number; text: string; tone: string; icon?: string }

/** Painéis que congelam a batalha. Construir e exército mantêm o jogo correndo. */
const FREEZES: Panel[] = ['pausa', 'inventario', 'ajustes', 'ajuda', 'conquistas', 'cartas', 'fortaleza', 'mapa']
let nid = 1
const screen_ = globalThis.screen

const FEATS = { mini: 'Inimigo abatido', chefe: 'Grande inimigo abatido', lenda: 'Lenda derrubada' } as const

export const useGameStore = defineStore('jogo', () => {
  const account = useAccountStore()
  const rank = useRankStore()
  const engine = shallowRef<GameEngine | null>(null)
  const screen = ref<'carregando' | 'menu' | 'jogo'>('carregando')
  const page = ref<MenuPage>(null)
  const panel = ref<Panel>(null)
  const hud = shallowRef<Hud | null>(null)
  const cards = shallowRef<UpgradeDef[] | null>(null)
  /** chefe de quem é o espólio na mesa */
  const spoil = shallowRef<BossId | null>(null)
  /** escolha de especialização aberta */
  const path = ref(false)
  /** o inventário abre direto na forja */
  const forge = ref(false)
  const rerolls = ref(0)
  const selected = ref<number | null>(null)
  const notices = ref<Notice[]>([])
  const banner = shallowRef<{ id: number; title: string; sub: string; tone: string } | null>(null)
  const boss = shallowRef<{ id: BossId; name: string; title: string; color: string; bars: number; mods: BossModId[] } | null>(null)
  /** letreiro de chefe vencido */
  const feat = shallowRef<{ id: number; title: string; sub: string; loot: string } | null>(null)
  const result = shallowRef<RunResult | null>(null)
  const lost = ref(false)
  const debug = ref(false)
  const diag = shallowRef<Diagnostics | null>(null)
  /** incrementado quando algo do mundo muda por ação da interface */
  const rev = ref(0)
  const hurt = ref(0)
  /** palavra curta no meio da tela: esquiva perfeita, aparada */
  /** fala em legenda */
  const caption = shallowRef<{ id: number; who: string; text: string } | null>(null)
  let captionT = 0
  function onFala(f: Fala, delay: number) {
    clearTimeout(captionT)
    caption.value = null
    if (!account.settings.captions) return
    captionT = window.setTimeout(() => {
      const id = nid++
      caption.value = { id, who: SPEAKERS[f.who], text: f.text }
      captionT = window.setTimeout(() => { if (caption.value?.id === id) caption.value = null }, 1500 + f.text.length * 60)
    }, delay * 1000)
  }
  const word = shallowRef<{ id: number; text: string } | null>(null)
  const ui = reactive({ touch: false, portrait: false, error: '' })
  /** menu circular de ordens: onde nasceu e qual dedo o segura (-1 = teclado) */
  const radial = shallowRef<{ x: number; y: number; id: number } | null>(null)
  /** sobe quando a tecla do menu é solta */
  const radialEnd = ref(0)
  /** sobe quando o botão recebeu só um toque rápido, sem escolher */
  const radialTap = ref(0)
  // abrir a pausa, voltar à luta e fechar uma janela soam diferente de tocar num botão
  watch(panel, (now, was) => {
    if (now === 'pausa') ring('pausar')
    else if (!now && screen.value === 'jogo' && !engine.value?.build) ring(was === 'pausa' ? 'retomar' : 'voltar')
  })
  watch(page, (now, was) => { if (!now && was && screen.value === 'menu') ring('voltar') })
  watch(radial, (v) => { if (engine.value) engine.value.ordering = !!v })
  // a tela de cartas ou de evolução cobre as ordens: o dedo que as abriu já não conta
  watch([cards, path], () => { if (cards.value || path.value) radial.value = null })
  /** ajuste da posição dos controles de toque */
  const padEdit = ref(false)
  let castleHp = 0
  /** a câmera está mostrando uma cena: a interface some */
  const cine = ref(false)
  /** nível das obras novas; vazio acompanha o nível do castelo */
  const buildLevel = ref<number | null>(null)
  const tutorial = ref(false)
  const load = ref<null | { title: string; sub?: string; art: string; tip: string; pct: number; ms: number }>(null)
  const newsFrom = ref(0)
  /** aba aberta no painel de construção */
  const buildTab = ref('defesa')
  const unlocked = shallowRef<AchievementDef | null>(null)
  const queue: AchievementDef[] = []
  let checkT = 0
  let toastT = 0

  function init(canvas: HTMLCanvasElement) {
    ui.touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1
    const up = matchMedia('(orientation: portrait)')
    ui.portrait = up.matches
    up.addEventListener('change', () => { ui.portrait = up.matches })
    try {
      engine.value = markRaw(new GameEngine(canvas, { ...account.settings }, {
        event: onEvent, action: onAction, hud: refresh, interact: (_k, id) => openBuilding(id), save: () => { void autosave() }, context: (v) => { lost.value = v }, fala: onFala, biome: id => { void changeLand(id) }, cine: (v) => { cine.value = v; if (!v) boss.value = null },
      }))
    } catch (e) {
      console.error(e)
      ui.error = 'Este aparelho não conseguiu iniciar o WebGL, necessário para os gráficos 3D. Atualize o navegador ou ative a aceleração por hardware.'
      return
    }
    debug.value = new URLSearchParams(location.search).has('debug')
    const unlock = () => engine.value?.audio.unlock()
    for (const t of ['pointerup', 'keydown', 'touchend']) window.addEventListener(t, unlock, { once: true })
    if (import.meta.dev || debug.value) Object.assign(window, { __set: (o: Partial<typeof account.settings>) => { Object.assign(account.settings, o); applySettings() }, __EB: { damage, startWorldEvent, engine: engine.value, store: { result, leave, screen, page, panel, hud, start, resume, toMenu, openPanel, openBuilding, pick, pickSpec } } })
    toMenu()
  }

  function refresh() {
    const e = engine.value
    if (!e?.world || e.mode !== 'jogo') return
    hud.value = buildHud(e)
    cards.value = e.world.cardChoices
    spoil.value = e.world.cardChoices ? e.world.spoil : null
    path.value = !e.world.cardChoices && e.pauses.has('caminho')
    rerolls.value = e.world.rerolls
    if (debug.value) diag.value = { ...e.diag }
    const hp = e.world.castle.hp
    if (hp < castleHp - 1) hurt.value++
    castleHp = hp
    // com chefe ou uma janela aberta, a placa espera a vez
    const wait = busy()
    if (wait && unlocked.value) {
      // a placa já estava aberta quando o chefe entrou: volta para a fila
      clearTimeout(toastT)
      queue.unshift(unlocked.value)
      unlocked.value = null
    }
    const now = performance.now()
    if (now - checkT > 900 && !e.world.over) {
      checkT = now
      const got = account.checkAchievements(e.world)
      queue.push(...got)
      if (queue.length && !unlocked.value && !wait) nextUnlocked()
    }
  }

  /** A placa cobriria os avisos do chefe no chão ou a janela aberta. */
  const busy = () => !!hud.value?.boss || !!cards.value || path.value || !!panel.value

  function nextUnlocked() {
    clearTimeout(toastT)
    unlocked.value = null
    if (busy()) return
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

  let landOn = false
  function onEvent(e: GameEvent) {
    switch (e.t) {
      case 'word': word.value = { id: nid++, text: e.text }; break
      case 'notice': toast(e.text, e.tone, e.icon); break
      case 'wave': if (e.event === 'normal' || e.event === 'grande') announce(`Wave ${e.wave}`, e.title, e.event === 'grande' ? 'epico' : 'guerra'); break
      case 'waveclear': if (feat.value) break
        announce('Vitória', `Wave ${e.wave} vencida, +${e.gold} de ouro`, 'bom', 2200); break
      case 'boss': {
        const b = BOSSES[e.id]
        // sem cenas, o chefe chega com um aviso e a batalha segue
        if (account.settings.skipScenes) announce(b.name, b.title, 'ruim', 3200)
        else boss.value = { id: e.id, name: b.name, title: b.title, color: b.color, bars: e.unit.boss!.bars, mods: e.unit.boss!.mods }
        break
      }
      case 'phase': {
        if (!e.unit.boss) break
        const d = e.unit.boss.def
        announce(['', '', 'Segunda fase', 'Fase final'][e.phase] ?? `Fase ${e.phase}`, `${d.name} ${bossPhases(d)[e.phase - 2]?.name ?? 'se enfurece'}`, 'guerra', 2600)
        break
      }
      case 'bossdown': {
        const m = (Object.keys(e.mats) as MatId[]).map(k => `${e.mats[k]} ${MATERIALS[k].name}`)
        const b = BOSSES[e.id]
        const id = nid++
        banner.value = null
        feat.value = { id, title: FEATS[b.tier], sub: `${b.name}, ${b.title}`, loot: [...e.items, ...m].join(', ') }
        setTimeout(() => { if (feat.value?.id === id) feat.value = null }, 4600)
        break
      }
      case 'world': {
        const d = WORLD_EVENTS[e.id]
        // o cartão de decisão já diz tudo
        if (e.on && !d.ask) announce(d.name, d.desc, d.tone === 'bom' ? 'bom' : d.tone, 4200)
        break
      }
      case 'era': {
        const q = engine.value!.world!
        const d = eraAt(q.wave.n)
        const r = activeRules(q).map(k => RULES[k])
        // espera o anúncio da wave sair
        setTimeout(() => { if (engine.value?.world === q && !boss.value) announce(eraName(d, q.map.def.land.id, q.wave.n), r.map(k => k.text).join(' '), 'epico', 5600) }, 2700)
        break
      }
      case 'land': {
        const q = engine.value?.world
        if (!q || q.land.on === landOn) break
        landOn = q.land.on
        const d = q.map.def.land.phase
        if (landOn) announce(d.name, d.desc, d.tone, 4200)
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
    const w = e.world!
    if (w.won) announce('Vitória', causeText[w.cause!], 'bom', 2600)
    const r = await account.finishRun(w)
    void rank.finish(w)
    setTimeout(() => {
      e.pause('fim')
      // o relatório já lista as conquistas: o aviso não fica por cima dele
      queue.length = 0
      unlocked.value = null
      result.value = r
    }, 2600)
  }

  /** Encerra por vontade própria: conta como partida concluída. */
  async function abandon() {
    const e = engine.value!
    if (e.world!.rules.mode.id === 'sandbox') return leave()
    e.world!.over = true
    e.world!.cause = 'desistiu'
    panel.value = null
    e.resume('pausa')
    const r = await account.finishRun(e.world!)
    void rank.finish(e.world!)
    queue.length = 0
    unlocked.value = null
    result.value = r
    e.pause('fim')
  }

  async function autosave() {
    const s = engine.value?.snapshot()
    if (s) await account.saveRun(s)
  }

  /* ------------------------------------------------------------ carregamento */
  /** Mostra a tela de carregamento, executa os passos com um respiro entre eles e só sai com a cena desenhada. */
  async function veil(o: { title: string; sub?: string; art: string }, steps: (() => unknown)[]) {
    if (load.value) return
    const t0 = performance.now()
    const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
    // com a aba escondida não há quadros: o relógio garante que o passo anda
    const beat = () => Promise.race([wait(400), new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())))])
    const im = new Image()
    im.src = `/img/artes/${o.art}.webp`
    await Promise.race([im.decode().catch(() => {}), wait(500)])
    load.value = { ...o, art: im.src, tip: TIPS[Math.floor(Math.random() * TIPS.length)]!, pct: 0.05, ms: 200 }
    try {
      await beat()
      for (let i = 0; i < steps.length; i++) {
        // a barra anda sozinha até perto do fim do passo enquanto ele ocupa o aparelho
        load.value = { ...load.value, pct: (i + 0.85) / steps.length, ms: 1800 }
        await beat()
        await steps[i]!()
      }
      load.value = { ...load.value, pct: 1, ms: 260 }
      await beat()
      await wait(Math.max(260, 900 - (performance.now() - t0)))
    } finally {
      load.value = null
    }
  }
  /** O cenário mudou com a dezena de waves: a cena é refeita por trás da tela de passagem. */
  async function changeLand(id: string) {
    const e = engine.value
    const b = BIOMES[id]
    if (!e || !b || load.value) return
    e.pause('carga')
    await veil({ title: b.name, sub: 'O tempo passa e a terra ao redor muda', art: anyArt() }, [() => e.redress()])
    e.resume('carga')
  }
  const anyArt = () => {
    const h = Object.values(HEROES)
    return h[Math.floor(Math.random() * h.length)]!.skills[Math.floor(Math.random() * 4)]!.id
  }

  /** Volta ao menu com a tela de carregamento. */
  async function leave(to: MenuPage = null) {
    await veil({ title: 'Voltando ao castelo', art: anyArt() }, [autosave, () => { toMenu(); page.value = to }])
  }

  /* --------------------------------------------------------------- novidades */
  /** Abre sozinha uma vez por atualização; quem está começando agora não precisa ver. */
  function checkNews() {
    const seen = account.settings.news
    newsFrom.value = seen
    if (seen >= LATEST_NEWS) return
    const { stats, tutorial, points } = account.account
    if (account.run || stats.runs || tutorial || points) page.value = 'novidades'
    else closeNews()
  }
  function closeNews() {
    if (page.value === 'novidades') page.value = null
    if (account.settings.news === LATEST_NEWS) return
    account.settings.news = LATEST_NEWS
    void account.saveSettings()
  }

  function toMenu() {
    clearTimeout(captionT)
    caption.value = null
    tutorial.value = false
    result.value = null
    panel.value = null
    cards.value = null
    cine.value = false
    boss.value = null
    feat.value = null
    queue.length = 0
    buildLevel.value = null
    unlocked.value = null
    hud.value = null
    page.value = null
    screen.value = 'menu'
    engine.value?.startMenu(menuLook())
  }

  const quit = () => leave()

  /** O que o menu mostra: partida salva, se houver; senão, a conta. */
  function menuLook(): MenuLook {
    const a = account.account
    const r = account.run
    const cls = r?.cls ?? a.lastClass
    const map = account.settings.menuMap || r?.map || a.lastMap
    return {
      map: MAPS[map] ? map : 'esmeralda', clock: account.settings.menuClock,
      // quem nunca jogou vê o que pode construir
      castle: a.stats.castleMax || 5,
      hero: { cls, level: r?.level ?? a.ranking.find(q => q.cls === cls)?.level ?? 1, spec: r?.spec ?? null, evos: [...(r?.evos ?? [])], gear: toRaw(r?.gear ?? a.loadout) },
    }
  }
  /** Remonta a cena do menu, com um véu por cima enquanto os modelos são criados. */
  const curtain = ref(false)
  async function redrawMenu() {
    applySettings()
    if (screen.value !== 'menu' || curtain.value) return
    curtain.value = true
    await new Promise(r => setTimeout(r, account.settings.skipScenes ? 30 : 280))
    engine.value?.startMenu(menuLook())
    curtain.value = false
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

  async function start(cls: ClassId, map: string, o: RunOptions = {}) {
    ring('confirmar')
    // o desafio é sempre o de hoje, mesmo repetindo o de ontem
    const daily = o.mode === 'diario' ? dailyOf(dayOf(Date.now()), Object.keys(MAPS)) : null
    if (daily) {
      cls = daily.cls
      map = daily.map
      o = { mode: 'diario', day: daily.day, twists: daily.twists }
    }
    const e = engine.value!
    void goLandscape()
    if (load.value) return
    let w: World
    await veil({ title: HEROES[cls].name, sub: MAPS[map]?.name, art: HEROES[cls].skills[Math.floor(Math.random() * 4)]!.id }, [
      async () => {
        const sandbox = o.mode === 'sandbox'
        // o campo de testes não encosta na partida guardada
        const old = account.run && !sandbox ? await saver.loadRun() : null
        if (old) {
          const o2 = deserialize(old)
          await account.finishRun(o2)
          void rank.finish(o2)
        }
        if (!sandbox) {
          // herói e mapa do desafio não viram a sua escolha
          if (!daily) Object.assign(account.account, { lastClass: cls, lastMap: map })
          account.account.lastRun = { ...o }
          void account.save()
        }
        void saver.persist()
        const plain = MODES[o.mode ?? 'sobrevivencia'].plain
        const seed = daily?.seed ?? ((Math.random() * 1e9) | 0)
        // terreno novo a cada partida; o desafio do dia é igual para todos e a campanha mantém os mapas desenhados para ela
        const land = o.mode === 'campanha' ? undefined : (seed % 1e9) + 1
        w = e.newWorld({ cls, map, seed, land, legacy: plain ? {} : { ...account.account.legacy }, ...(plain ? {} : { loadout: JSON.parse(JSON.stringify(account.account.loadout)) }), ...o })
      },
      () => {
        result.value = null
        page.value = null
        castleHp = 0
        screen.value = 'jogo'
        e.begin(w)
        void rank.begin(w)
        refresh()
      },
      autosave,
    ])
    e.resume('carga')
    if (!account.account.tutorial && (o.mode ?? 'sobrevivencia') === 'sobrevivencia') {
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
    if (load.value) return
    const e = engine.value!
    let w: World
    await veil({ title: HEROES[r.opts.cls].name, sub: `De volta à wave ${r.wave.n}`, art: HEROES[r.opts.cls].skills[Math.floor(Math.random() * 4)]!.id }, [
      () => { w = e.savedWorld(r) },
      () => {
        castleHp = 0
        page.value = null
        screen.value = 'jogo'
        e.begin(w)
        refresh()
      },
    ])
    e.resume('carga')
    if (!engine.value!.world!.cardChoices) openPanel('pausa')
  }

  /* ---------------------------------------------------------------- painéis */
  function openPanel(p: Panel) {
    const e = engine.value
    if (!e || screen.value !== 'jogo' || result.value || cards.value || path.value) return
    if (e.build) e.cancelBuild()
    radial.value = null
    if (panel.value === p && p !== 'construcao') return closePanel()
    panel.value = p
    if (p !== 'construcao') {
      selected.value = null
      e.select(null)
    }
    if (FREEZES.includes(p)) e.pause('painel')
    else e.resume('painel')
    if (p === 'pausa') void autosave()
    else click()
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
      case 'build': return hud.value?.mode.build === false ? undefined : openPanel('construir')
      case 'inventory': return openPanel('inventario')
      case 'troops': return hud.value?.mode.army === false ? undefined : openPanel('exercito')
      case 'auto': return toggleAuto()
      case 'speed': return toggleSpeed()
      case 'map': return openPanel('mapa')
      case 'radial': return a.on ? hud.value?.mode.army !== false && openRadial(-1) : void radialEnd.value++
      case 'debug': debug.value = !debug.value
    }
  }

  function openRadial(id: number, x?: number, y?: number) {
    const e = engine.value
    if (!e?.world || e.paused || panel.value) return
    const p = e.input.pointer
    radial.value = { id, x: x ?? p?.x ?? innerWidth / 2, y: y ?? p?.y ?? innerHeight / 2 }
  }

  function toggleAuto() {
    account.settings.autoAttack = !account.settings.autoAttack
    applySettings()
    toast(account.settings.autoAttack ? 'Ataque automático ligado' : 'Ataque automático desligado', 'info', 'crossed-swords')
  }

  function toggleSpeed() {
    const e = engine.value!
    e.speed = e.speed === 1 ? 1.5 : e.speed === 1.5 ? 2 : e.speed === 2 ? 3 : 1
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

  /** Caminho ou evolução; nulo decide depois. */
  function pickSpec(id: string | null) {
    const e = engine.value!
    if (id && id in SPECS) chooseSpec(e.world!, id as SpecId)
    else if (id) evolve(e.world!, id)
    else postponeSpec(e.world!)
    e.scene?.refreshHero()
    path.value = false
    rev.value++
    e.resume('caminho')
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

  function ring(id: SfxId) { engine.value?.audio.play(id) }
  function click() { ring('clique') }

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

  /** De novo: mesmo herói, mapa, modo e dificuldade. */
  function again() {
    const r = result.value
    const c = account.account
    return r ? start(r.cls, r.map, { mode: r.mode, diff: r.diff, ...(r.chapter ? { chapter: r.chapter } : {}) }) : start(c.lastClass, c.lastMap, { ...c.lastRun })
  }

  return {
    again, engine, screen, page, panel, hud, cards, spoil, feat, path, forge, pickSpec, rerolls, selected, notices, banner, boss, result, lost, debug, diag, rev, hurt, word, caption, ui, cine, unlocked, buildLevel, buildTab, tutorial, endTutorial, replayTutorial,
    radial, radialEnd, radialTap, padEdit, openRadial, nextUnlocked, init, refresh, toast, toMenu, leave, quit, load, menuLook, redrawMenu, curtain, newsFrom, checkNews, closeNews, start, resume, abandon, openPanel, closePanel, openBuilding, applySettings, toggleAuto, toggleSpeed, pick, reroll, build, callWave, click, act, autosave,
  }
})
