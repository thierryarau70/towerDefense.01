import { BALANCE } from '../data/balance'
import { HEROES, type HeroClassDef } from '../data/heroes'
import type { ClassId, SkillSlot } from '../data/types'
import { ALLY, Actor } from './Actor'

export interface HeroStats {
  dmg: number; armor: number; speed: number; interval: number; range: number; crit: number; critDmg: number
  regen: number; lifesteal: number; mana: number; manaRegen: number; cdr: number; skill: number; pickup: number
}

export class Hero extends Actor {
  cls: ClassId
  def: HeroClassDef
  level = 1
  xp = 0
  mana = 0
  energy = BALANCE.hero.energyMax as number
  stats!: HeroStats
  cds: Record<SkillSlot, number> = { q: 0, e: 0, c: 0, r: 0 }
  atkCd = 0
  windup = -1
  aimRot = 0
  combo = 0
  /** especialização: tempo parado mirando, efeito da suprema e próxima ação da passiva */
  aimT = 0
  specT = 0
  /** segundos restantes da forma lendária, próxima pulsação dela e recarga do poder de cada evolução */
  formT = 0
  formCd = 0
  evoCd: Record<string, number> = {}
  specCd = 1
  /** recargas das cartas de regra */
  walkCd = 1
  rainCd = 1
  packCd = 0
  emberCd = 0
  spreadCd = 1
  /** golpes seguidos no mesmo alvo */
  chillId = 0
  chillN = 0
  /** contadores das cartas: inimigos por perto, sequência no alvo, ataques fortalecidos, tempo parado e recargas */
  crowdN = 0
  crowdT = 0
  streakId = 0
  streakN = 0
  primed = 0
  stillT = 0
  trophyT = 0
  /** fúria de quem fechou uma fenda (RiftSystem) */
  riftT = 0
  backCd = 0
  skinN = 0
  galeD = 0
  bladeCd = 0
  vortexCd = 4
  pillarCd = 3
  rollN = 0
  surgeN = 0
  surgeT = 0
  heading = Math.PI
  vx = 0
  vz = 0
  dodgeT = 0
  /** gelado por um chefe glacial: anda mais devagar */
  chillT = 0
  dashT = 0
  dashKind: 'esquiva' | 'investida' = 'esquiva'
  dashHit = new Set<number>()
  dvx = 0
  dvz = 0
  invulnT = 0
  buffT = 0
  shieldCd = 0
  summonCd = 6
  meteorCd = 5
  secondCd = 0
  /** tempo desde o começo da última esquiva, e se ela já rendeu um contra-ataque */
  dodgeAge = 99
  perfectUsed = false
  counterT = 0
  blocking = false
  blockAge = 0
  /** última habilidade lançada e quanto resta para emendar outra */
  lastSkill: string | null = null
  comboT = 0
  novaCd = 3
  thunderCd = 3
  familiarCd = 1
  /** segundos restantes do Embalo */
  rushT = 0
  respawnT = 0
  /** segundos que um colega já passou ao lado para levantá-lo */
  helpT = 0
  respawnTotal = 1
  deaths = 0
  lastHitT = 99
  /** vida roubada de chefes no último segundo e quando foi contada */
  sipped = 0
  sipT = 0
  /** vida que os golpes mínimos de chefe tiraram há pouco */
  bitten = 0
  bitT = 0
  walk = 0
  move = 0
  attackAnim = 0
  attackDur = 0.4
  castAnim = 0

  constructor(cls: ClassId) {
    super()
    this.kind = 'hero'
    this.team = ALLY
    this.cls = cls
    this.def = HEROES[cls]
    this.radius = 0.65
  }
}
