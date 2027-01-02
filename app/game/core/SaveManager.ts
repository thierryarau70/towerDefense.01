import type { MenuClock } from './MenuScene'
import type { Binds, PadPos, PaletteId } from '../data/controls'
import { type DBSchema, type IDBPDatabase, openDB } from 'idb'
import { ACHIEVEMENTS, EMPTY_STATS, type AccountStats } from '../data/achievements'
import type { EquipSlot, Item } from '../data/equipment'
import type { BuildingId, ClassId } from '../data/types'
import type { MemorialEntry } from '../data/army'
import { missionDef, type MissionState } from '../data/missions'
import type { DiffId, ModeId, RunOptions } from '../data/modes'
import { LEGACY_MAP } from '../data/legacy'
import { isSnapshot, type RunSnapshot } from './Serializer'

export interface RunRecord {
  wave: number; cls: ClassId; map: string; level: number; kills: number; time: number; at: number; points: number
  /** ausentes em partidas antigas: sobrevivência, Veterano, versão 1 das regras */
  mode?: ModeId; diff?: DiffId; ver?: number; seed?: number; won?: boolean; chapter?: number; day?: number
}
/** Salão dos Heróis: o que a conta já viu e quem ela perdeu. */
export interface Hall {
  /** abates por tipo de inimigo e de chefe */
  foes: Record<string, number>
  fallen: MemorialEntry[]
  heroes: Partial<Record<ClassId, { runs: number; wave: number; kills: number; time: number }>>
  /** relíquias e peças únicas, cartas já escolhidas, dias de desafio jogados */
  found: string[]
  cards: string[]
  days: number[]
  /** dificuldades vencidas de cada capítulo */
  chapters: Record<number, DiffId[]>
}
export const newHall = (): Hall => ({ foes: {}, fallen: [], heroes: {}, found: [], cards: [], days: [], chapters: {} })
export interface Account {
  v: 1
  points: number
  legacy: Record<string, number>
  stats: AccountStats
  achievements: string[]
  stash: Item[]
  loadout: Partial<Record<EquipSlot, Item>>
  ranking: RunRecord[]
  lastClass: ClassId
  lastMap: string
  tutorial: boolean
  hall: Hall
  missions: MissionState
  crest: string
  /** última configuração de partida, para repetir */
  lastRun: RunOptions
}
export interface BattlePlan { command: string; formation: string; squads: { command: string | null; formation: string | null }[] }
/** quando a barra aparece: `auto` é só quem está ferido, mais herói, elites e torres */
export type BarShow = 'auto' | 'sempre' | 'nunca'
export interface Settings {
  quality: 'auto' | 'baixa' | 'media' | 'alta'
  /** desenho da partida; menu e interface não mudam */
  look: 'classico' | 'pixel'
  music: number
  sfx: number
  /** botões, cartas e confirmações */
  ui: number
  /** menos golpes e estrondos ao mesmo tempo; os avisos continuam */
  softSound: boolean
  /** vento, chuva, grilos e brasas */
  ambient: number
  /** falas dos personagens e do arauto */
  voice: number
  /** mostra por escrito o que está sendo dito */
  captions: boolean
  shake: boolean
  /** força do tremor, de 0 a 1 */
  shakeK: number
  numbers: boolean
  autoAttack: boolean
  /** o tiro automático já passou a vir ligado para este jogador */
  autoDefault: boolean
  autoSkills: boolean
  /** escolhe a carta sozinho quando o jogador demora */
  autoCard: boolean
  dayNight: boolean
  weather: boolean
  /** quadros por segundo no máximo; 0 = livre */
  fps: 0 | 30 | 45 | 60
  /** menos resolução, sem partículas de clima e 30 quadros */
  battery: boolean
  /** mostra o rosto do herói mesmo de capacete */
  hideHelm: boolean
  /** vende sozinho o que cair abaixo desta raridade (0 desliga, 1 comuns, 2 incomuns, 3 raros) */
  autoSell: number
  /** planos de batalha: ordem e formação do exército e de cada esquadrão */
  plans: (BattlePlan | null)[]
  leftHanded: boolean
  hudScale: number
  /** joystick preso no canto ou nascendo onde o polegar tocar */
  joystick: 'fixo' | 'movel'
  /** celular: recolhe os botões menos usados */
  cleanHud: boolean
  minimap: boolean
  /** celular: pede a tela deitada */
  landscape: boolean
  /** última lista de novidades vista neste aparelho */
  news: number
  /** construções marcadas com estrela no painel de obras */
  favBuild: BuildingId[]
  /** teclas trocadas pelo jogador */
  keys: Binds
  /** toque: tamanho, transparência, sensibilidade do analógico e lugar de cada parte */
  padSize: number
  padAlpha: number
  joySens: number
  padPos: PadPos
  /** tempo mais devagar enquanto o menu de ordens está aberto */
  slowOrders: boolean
  /** menos partículas, sem clarões, tremor nem animações da interface */
  calm: boolean
  palette: PaletteId
  /** letra simples no lugar da medieval */
  plainFont: boolean
  /** barras de vida no campo: tamanho, quem mostra e marcas que dispensam a cor */
  barSize: number
  barHero: BarShow
  barAllies: BarShow
  barFoes: BarShow
  barWorks: BarShow
  barMarks: boolean
  /** tamanho dos números de dano */
  numSize: number
  /** fundos lisos e letras mais claras */
  contrast: boolean
  /** anel sob o herói */
  heroMark: boolean
  /** setas na borda para o que acontece fora da tela */
  edgeAlerts: boolean
  /** tela inicial: reino mostrado ('' = o da última partida), hora do céu e câmera parada */
  menuMap: string
  menuClock: MenuClock
  menuStill: boolean
  /** sem apresentação de chefe, cena de evolução e deslize da câmera do menu */
  skipScenes: boolean
}
export const DEFAULT_SETTINGS: Settings = {
  quality: 'auto', look: 'classico', music: 0.6, sfx: 0.8, ui: 0.8, softSound: false, ambient: 0.8, voice: 0.9, captions: true, shake: true, shakeK: 1, numbers: true, autoAttack: true, autoDefault: true, autoSkills: false, autoCard: true, dayNight: true, weather: true, fps: 0, battery: false, hideHelm: false, autoSell: 0, plans: [null, null, null], leftHanded: false, hudScale: 1,
  joystick: 'fixo', cleanHud: true, minimap: true, landscape: true, news: 0, favBuild: [],
  keys: {}, padSize: 1, padAlpha: 1, joySens: 1, padPos: {}, slowOrders: true, calm: false, palette: 'normal', plainFont: false, barSize: 1, barHero: 'auto', barAllies: 'auto', barFoes: 'auto', barWorks: 'auto', barMarks: false, numSize: 1, contrast: false, heroMark: true, edgeAlerts: true, menuMap: '', menuClock: 'auto', menuStill: false, skipScenes: false,
}
export const newAccount = (): Account => ({
  v: 1, points: 0, legacy: {}, stats: { ...EMPTY_STATS }, achievements: [], stash: [], loadout: {}, ranking: [], lastClass: 'guerreiro', lastMap: 'esmeralda', tutorial: false,
  hall: newHall(), missions: { day: 0, week: 0, list: [] }, crest: 'leao', lastRun: {},
})

/** Vínculo deste aparelho com a conta na nuvem. */
export interface RankRun { mode: ModeId; diff: DiffId; hero: ClassId; map: string; seed: number; chapter: number; rules: number }
export interface RankSend { run: RankRun; ticket?: string; out: { wave: number; kills: number; bosses: number; secs: number; level: number; won: boolean; log: number[][] } }
export interface CloudMeta {
  token: string; nick: string; rev: number; dirty: boolean; changed: number; sent: number
  /** ranking online: só envia com `on`, que a pessoa liga */
  rank?: { on: boolean; tickets: Record<string, string>; queue: RankSend[] }
}

interface Boxed<T> { sum: number; at: number; data: T }
interface Schema extends DBSchema {
  dados: { key: string; value: unknown }
}
export interface ExportFile { app: 'eternal-bastion'; v: 1; at: number; sum: number; account: Account; run: RunSnapshot | null }

/** FNV-1a: detecta gravações truncadas ou arquivos editados com erro. */
export function checksum(o: unknown): number {
  const s = JSON.stringify(o)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return h >>> 0
}

/** Aceita contas de versões anteriores ou parciais sem perder o que já existe. */
export function normalizeAccount(raw: unknown): Account {
  const a = (raw && typeof raw === 'object' ? raw : {}) as Partial<Account>
  const b = newAccount()
  const legacy: Record<string, number> = {}
  for (const [k, v] of Object.entries(a.legacy ?? {})) if (LEGACY_MAP[k] && typeof v === 'number') legacy[k] = Math.max(0, Math.min(LEGACY_MAP[k]!.max, Math.floor(v)))
  return {
    ...b, ...a, v: 1,
    points: Math.max(0, Math.floor(Number(a.points) || 0)), legacy,
    stats: { ...b.stats, ...(a.stats ?? {}) },
    achievements: Array.isArray(a.achievements) ? a.achievements.filter(x => ACHIEVEMENTS.some(d => d.id === x)) : [],
    stash: Array.isArray(a.stash) ? a.stash : [], loadout: a.loadout ?? {}, ranking: Array.isArray(a.ranking) ? a.ranking : [],
    hall: { ...b.hall, ...(a.hall ?? {}) }, crest: typeof a.crest === 'string' ? a.crest : b.crest, lastRun: a.lastRun ?? {},
    missions: { ...b.missions, ...(a.missions ?? {}), list: Array.isArray(a.missions?.list) ? a.missions.list.filter(q => missionDef(q.id)) : [] },
  }
}

/**
 * Persistência local (IndexedDB). A partida é gravada em dois compartimentos alternados:
 * se o sistema matar o aplicativo no meio de uma gravação, o outro continua íntegro.
 */
export class SaveManager {
  private db: Promise<IDBPDatabase<Schema>> | null = null
  private slot: 'a' | 'b' = 'a'
  private queue: Promise<unknown> = Promise.resolve()
  /** chamado quando o armazenamento falha (cota cheia, modo privado) */
  onError: (kind: 'cota' | 'indisponivel') => void = () => {}

  /** chamado quando a conta ou a partida guardadas mudam */
  onChange: () => void = () => {}

  private open() {
    this.db ??= openDB<Schema>('eternal-bastion', 1, {
      upgrade(db) {
        db.createObjectStore('dados')
      },
      terminated: () => { this.db = null },
    })
    return this.db
  }

  private put(key: string, data: unknown): Promise<boolean> {
    // cópia imediata: o jogo continua mudando enquanto a gravação espera na fila
    if (key === 'conta' || key.startsWith('partida')) this.onChange()
    const box: Boxed<unknown> = { sum: checksum(data), at: Date.now(), data: JSON.parse(JSON.stringify(data)) }
    const job = this.queue.then(async () => {
      try {
        await (await this.open()).put('dados', box, key)
        return true
      } catch (e) {
        this.onError((e as DOMException)?.name === 'QuotaExceededError' ? 'cota' : 'indisponivel')
        return false
      }
    })
    this.queue = job
    return job
  }

  private async get<T>(key: string): Promise<Boxed<T> | null> {
    try {
      const b = (await (await this.open()).get('dados', key)) as Boxed<T> | undefined
      return b && checksum(b.data) === b.sum ? b : null
    } catch {
      this.onError('indisponivel')
      return null
    }
  }

  /** Pede ao navegador para não apagar os dados sob pressão de espaço. */
  async persist() {
    try {
      return (await navigator.storage?.persist?.()) ?? false
    } catch {
      return false
    }
  }

  async loadAccount(): Promise<Account> {
    const main = await this.get<Account>('conta')
    const back = main ? null : await this.get<Account>('conta-copia')
    return normalizeAccount((main ?? back)?.data)
  }

  async saveAccount(a: Account) {
    const ok = await this.put('conta', a)
    if (ok) await this.put('conta-copia', a)
    return ok
  }

  async loadSettings(): Promise<Settings> {
    const s = await this.get<Partial<Settings>>('ajustes')
    const old = s?.data as (Partial<Settings> & { fps30?: boolean }) | undefined
    return { ...DEFAULT_SETTINGS, ...(old?.fps30 && old.fps === undefined ? { fps: 30 as const } : {}), ...(old ?? {}), ...(old && !old.autoDefault ? { autoAttack: true, autoDefault: true } : {}) }
  }

  async loadCloud(): Promise<CloudMeta | null> {
    return (await this.get<CloudMeta | null>('nuvem'))?.data ?? null
  }

  saveCloud(m: CloudMeta | null) {
    return this.put('nuvem', m)
  }

  saveSettings(s: Settings) {
    return this.put('ajustes', s)
  }

  saveRun(r: RunSnapshot) {
    this.slot = this.slot === 'a' ? 'b' : 'a'
    return this.put(`partida-${this.slot}`, r)
  }

  async loadRun(): Promise<RunSnapshot | null> {
    const [a, b] = await Promise.all([this.get<RunSnapshot>('partida-a'), this.get<RunSnapshot>('partida-b')])
    const list = [a, b].filter((x): x is Boxed<RunSnapshot> => !!x && isSnapshot(x.data)).sort((x, y) => y.at - x.at)
    if (!list[0]) return null
    this.slot = list[0] === a ? 'a' : 'b'
    return list[0].data
  }

  /** Apaga tudo o que o jogo guardou neste aparelho. */
  async wipe() {
    await this.queue
    try {
      await (await this.open()).clear('dados')
    } catch {
      this.onError('indisponivel')
    }
  }

  async clearRun() {
    this.onChange()
    await this.queue
    try {
      const db = await this.open()
      await Promise.all([db.delete('dados', 'partida-a'), db.delete('dados', 'partida-b')])
    } catch {
      this.onError('indisponivel')
    }
  }

  exportFile(account: Account, run: RunSnapshot | null): Blob {
    const body = { account, run }
    const f: ExportFile = { app: 'eternal-bastion', v: 1, at: Date.now(), sum: checksum(body), ...body }
    return new Blob([JSON.stringify(f)], { type: 'application/json' })
  }

  /** Valida um arquivo exportado. Lança erro com mensagem legível se ele não servir. */
  parseFile(text: string): { account: Account; run: RunSnapshot | null } {
    let f: ExportFile
    try {
      f = JSON.parse(text)
    } catch {
      throw new Error('Este arquivo não é um progresso do Eternal Bastion.')
    }
    if (f?.app !== 'eternal-bastion' || !f.account) throw new Error('Este arquivo não é um progresso do Eternal Bastion.')
    if (checksum({ account: f.account, run: f.run }) !== f.sum) throw new Error('O arquivo está incompleto ou foi alterado.')
    return { account: normalizeAccount(f.account), run: isSnapshot(f.run) ? f.run : null }
  }
}
