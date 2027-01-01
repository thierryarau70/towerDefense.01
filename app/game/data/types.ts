export type ResourceKey = 'gold' | 'wood' | 'stone' | 'crystals'
export type Resources = Record<ResourceKey, number>
export type Cost = Partial<Resources>

export type Rarity = 'comum' | 'incomum' | 'raro' | 'epico' | 'lendario' | 'mitico'

/** Todos os modificadores do jogo (cartas, itens, legado, construções) usam a mesma linguagem. */
export type StatKey =
  | 'hp' | 'hpPct' | 'mana' | 'manaRegen' | 'dmg' | 'dmgPct' | 'armor'
  | 'movePct' | 'atkSpeedPct' | 'crit' | 'critDmg' | 'regen' | 'lifesteal'
  | 'range' | 'leadership' | 'cdr' | 'skillPct'
  | 'goldPct' | 'xpPct' | 'pickup' | 'resourcePct'
  | 'armyDmgPct' | 'armyHpPct' | 'armyArmor' | 'armyRegen' | 'armySpeedPct'
  | 'towerDmgPct' | 'buildDiscount' | 'castleHpPct' | 'luck'
export type StatMods = Partial<Record<StatKey, number>>

/** Efeitos especiais acumuláveis (cartas e itens lendários). */
export type EffectKey =
  | 'flame' | 'shock' | 'frost' | 'poison' | 'explode' | 'multishot' | 'pierce'
  | 'aura' | 'shield' | 'summon' | 'thorns' | 'execute' | 'secondwind' | 'whirl'
  | 'bounty' | 'dodgeblast' | 'meteor'
  | 'opener' | 'berserk' | 'reap' | 'rush' | 'nova' | 'guard' | 'giantslayer' | 'nightblade' | 'mend' | 'thunder' | 'phoenix'
  | 'charge' | 'quake' | 'mark' | 'trapper' | 'ricochet' | 'echo' | 'overload' | 'familiar' | 'smite' | 'bless'
  | 'undeadarmy' | 'lonely' | 'walker' | 'endlessrain' | 'scorch' | 'laststand' | 'pact' | 'engineer' | 'brotherhood' | 'beasts'
  | 'fireburst' | 'firespread' | 'embers' | 'conductor' | 'skywrath' | 'stormhost' | 'deepwinter' | 'shards' | 'rime' | 'toxic' | 'paralytic' | 'lethal'
  | 'crowd' | 'streak' | 'finisher' | 'punish' | 'elitehunter' | 'primed' | 'stance' | 'skulls' | 'trophy' | 'backlash' | 'stoneskin' | 'gale' | 'blades' | 'vortex'
  | 'windcut' | 'steelwall' | 'duel' | 'sniper' | 'splinter' | 'roll' | 'manashield' | 'surge' | 'prism' | 'pillars' | 'zeal' | 'radiance'

export type ClassId = 'guerreiro' | 'arqueiro' | 'mago' | 'paladino'
export type SkillSlot = 'q' | 'e' | 'r' | 'c'

export type TroopId =
  | 'recruta' | 'espadachim' | 'lanceiro' | 'arqueiro' | 'cavaleiro' | 'montado'
  | 'berserker' | 'mago' | 'curandeiro' | 'guarda' | 'catapulta' | 'golem'

export type EnemyId =
  | 'campones' | 'recruta_ini' | 'espadachim_ini' | 'lanceiro_ini' | 'arqueiro_ini' | 'escudeiro'
  | 'cavalaria' | 'assassino' | 'barbaro' | 'mago_ini' | 'necromante' | 'esqueleto'
  | 'orc' | 'troll' | 'gigante' | 'dragao' | 'ariete' | 'catapulta_ini'

export type BossId =
  | 'brakk' | 'corvo' | 'ossario'
  | 'mordrak' | 'galdor' | 'darius' | 'valthor' | 'ignarys' | 'aetherion'

export type BuildingId =
  | 'castelo' | 'torre_arqueiros' | 'torre_canhao' | 'torre_fogo' | 'torre_gelo' | 'torre_eletrica'
  | 'torre_veneno' | 'torre_magica' | 'muralha' | 'portao' | 'espinhos' | 'barricada' | 'braseiro'
  | 'quartel' | 'hospital' | 'ferreiro' | 'estabulo' | 'mina' | 'fazenda' | 'mercado' | 'templo'
  | 'academia' | 'observatorio' | 'oficina' | 'biblioteca' | 'monumento' | 'quartel_elite' | 'posto' | 'torre_draconica' | 'altar_runas'

export type AiKind =
  | 'melee' | 'ranged' | 'healer' | 'cavalry' | 'siege' | 'assassin' | 'ram' | 'mage'
  | 'necro' | 'giant' | 'dragon' | 'shield' | 'boss'

export type ProjectileKind = 'flecha' | 'bala' | 'fogo' | 'gelo' | 'raio' | 'veneno' | 'arcano' | 'pedra' | 'luz' | 'osso'

export interface UnitDef {
  id: string
  name: string
  hp: number
  dmg: number
  armor: number
  speed: number
  range: number
  interval: number
  radius: number
  scale: number
  ai: AiKind
  projectile?: ProjectileKind
  splash?: number
  /** Multiplicador de dano contra construções. */
  siege?: number
  flying?: boolean
}
