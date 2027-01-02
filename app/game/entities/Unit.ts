import type { AiKind, Rarity, BossId, EnemyId, ProjectileKind, TroopId } from '../data/types'
import type { DutyId, TraitId } from '../data/army'
import { Actor } from './Actor'
import type { Mark } from '../data/waves'
import type { BossState } from './Boss'

/** Unidade móvel controlada por IA: soldados, inimigos e chefes. */
export class Unit extends Actor {
  def: TroopId | EnemyId | BossId = 'recruta'
  ai: AiKind = 'melee'
  dmg = 1
  speed = 1
  range = 1
  interval = 1
  scale = 1
  splash = 0
  siege = 1
  flying = false
  projectile: ProjectileKind | undefined
  level = 1
  xp = 0
  elite = false
  /** soldado: número estável, história, patente e comando (ver data/army.ts) */
  sid = 0
  waves = 0
  kills = 0
  bossKills = 0
  rank = 0
  name = ''
  trait: TraitId | null = null
  fav = false
  squad = 0
  duty: DutyId = 'linha'
  aura: { dmg: number; armor: number; speed: number; regen: number; bossDmg: number; xp: number; nightDmg: number; dodge: number } | null = null

  vx = 0
  vz = 0
  /** velocidade aplicada por empurrões */
  kx = 0
  kz = 0
  cd = 0
  windup = -1
  windTarget: Actor | null = null
  target: Actor | null = null
  thinkT = 0
  wpX = 0
  wpZ = 0
  hasWp = false
  blocker: Actor | null = null

  slowT = 0
  slowF = 1
  stunT = 0
  freezeT = 0
  burnT = 0
  burnDps = 0
  poisonT = 0
  poisonDps = 0
  dotT = 0
  bleedT = 0
  bleedDps = 0
  /** descanso entre reações elementais */
  reactT = 0
  /** marcado pelo Estandarte: sofre mais */
  markT = 0
  tauntT = 0
  /** assento de quem provocou */
  taunter = 0
  hasteT = 0

  /** cavalaria: tempo restante de investida / recarga */
  chargeT = 0
  chargeCd = 0
  castCd = 0

  stuckT = 0
  sideT = 0
  sideDir = 1

  /** animação */
  walk = 0
  move = 0
  attackAnim = 0
  attackDur = 0.5
  spawnAnim = 0

  slot = 0
  slotX = 0
  slotZ = 0
  useField = false
  summoned = false
  ghostT = 0
  owner = 0
  camp = 0
  /** instante do último ataque à distância contra o jogador */
  hotAt = -99
  /** criatura noturna ou de evento: não conta para o fim da wave */
  stray = false
  /** some no escuro durante a lua cheia */
  hid = false
  /** papel na wave (ver data/waves.ts) e lado por onde entrou */
  mark: Mark | null = null
  side = -1
  /** protegido por um general próximo */
  ward = false
  /** menor distância ao castelo já alcançada e segundos sem melhorar */
  bestD = 1e9
  lostT = 0
  /** raridade do item que carrega, no lugar do sorteio */
  prize: Rarity | null = null
  /** horda à altura do herói: quanto a vida cresceu (tropas e torres causam isso a mais) e quanto o golpe no herói cresceu */
  tough = 1
  /** instante até o qual a formação dele está aberta (PhalanxSystem) */
  openT = -1
  sting = 1
  /** foge do jogador em vez de lutar */
  flee = false
  /** aliado de passagem */
  guest = false
  /** modelo desenhado no lugar do padrão */
  look: string | null = null
  homeX = 0
  homeZ = 0
  xpValue = 0
  goldValue = 0
  boss: BossState | null = null
}
