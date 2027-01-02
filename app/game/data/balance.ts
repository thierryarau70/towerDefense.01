import type { ClassId } from './types'

/**
 * Todos os números globais de balanceamento ficam aqui.
 * Valores específicos de cada tropa/inimigo/construção estão nos respectivos arquivos de dados.
 */
export const BALANCE = {
  /** segundos até a carta sair sozinha, com a opção ligada */
  autoCard: 10,
  tick: 1 / 30,

  /** `marchFrom`/`march`: longe do castelo a horda corre, para o vale grande não alongar a espera */
  map: { size: 300, cell: 2, baseRadius: 25, marchFrom: 88, march: 1.8 },

  /**
   * cooperativo (CrewSystem), por quantidade de jogadores em campo: 1, 2, 3 e 4.
   * A horda cresce bem mais que o grupo: com dois, cada um enfrenta mais do que enfrentaria sozinho, e a diferença aumenta a cada herói.
   * O ouro e a experiência de cada inimigo se dividem pelo `budget`, então cada jogador ganha por wave perto do que ganharia sozinho.
   */
  coop: {
    size: [300, 400, 460, 520],
    budget: [1, 2.1, 2.6, 3.2], hp: [1, 3.4, 3.9, 4.9], dmg: [1, 1.75, 1.85, 1.95], boss: [1, 7, 10, 13], elite: [0, 0.06, 0.09, 0.12], active: [1, 1.25, 1.45, 1.6],
    /** as primeiras waves pegam o grupo sem defesa: o aumento começa nesta fração e chega inteiro na wave `full` */
    ramp: 0.4, full: 10,
    /** depois disso o grupo fica forte mais depressa do que a horda: vida e dano seguem subindo esta fração por wave, até `most` */
    later: 0.07, most: 1.2,
    pop: [1, 0.75, 0.66, 0.62],
    /** construções: fração do limite para cada jogador; tipos com limite até `unique` valem para o reino inteiro */
    limit: 0.6, unique: 2,
    /** levantar um colega: distância, segundos ao lado e vida com que ele volta */
    help: { r: 3.2, time: 3, hp: 0.4 },
  },

  start: { gold: 150, wood: 120, stone: 60, crystals: 0, soldiers: 3 },

  combat: {
    /** dano final = dano * k / (k + armadura) */
    armorK: 60,
    critBase: 0.05,
    critDmgBase: 1.6,
    maxCdr: 0.6,
    maxLifesteal: 0.4,
    shieldFrontReduction: 0.7,
    executeThreshold: 0.12,
    /** metros da margem em que se está molhado; segundos entre reações no mesmo inimigo; teto por passo */
    wetBank: 7,
    reactGap: 1.5,
    reactCap: 5,
  },

  hero: {
    energyMax: 100,
    energyRegen: 16,
    dodgeCost: 30,
    dodgeTime: 0.38,
    dodgeSpeed: 17,
    /** instantes iniciais do rolamento em que escapar de um golpe conta como perfeito */
    perfect: 0.24,
    /** contra-ataque depois de esquiva perfeita ou aparada: um golpe comum certeiro e mais forte */
    counter: { time: 2.5, mul: 2.2 },
    guard: { arc: 1.2, through: 0.25, parry: 0.2, drain: 9, min: 12, slow: 0.45 },
    respawnBase: 8,
    respawnPerDeath: 4,
    respawnMax: 45,
    pickupRadius: 5.5,
    interactRadius: 5,
    skillUnlock: { q: 1, e: 2, c: 4, r: 6 },
    /** xp necessário para sair do nível L */
    xpForLevel: (l: number) => Math.round(24 + 16 * l + 5.2 * Math.pow(l, 1.62)),
  },

  army: {
    hardCap: 120,
    xpPerLevel: (l: number) => 26 + 22 * l,
    maxLevel: 20,
    levelBonus: 0.12,
    /** quanto o exército acompanha a vida e o dano dos inimigos a cada wave (expoentes) */
    trainDmg: 0.55,
    trainHp: 0.5,
    engageFollow: 11,
    engageAttack: 40,
    engageHold: 7,
    refund: 0.4,
    /** cura fora de combate por segundo (fração da vida) */
    restRegen: 0.012,
    /** ferido no chão: segundos até ser dado como perdido; quem chega perto o levanta */
    downTime: 24,
    rescueRadius: 3,
    rescueTime: 1.2,
    wardTime: 50,
    auraRadius: 12,
    /** moral de 0 a 100: volta ao repouso sozinha */
    morale: { rest: 60, drift: 0.35 },
  },

  waves: {
    /**
     * segundos de preparação antes da wave `n`: um minuto até a 20, depois cai um pouco por wave até 35 s na 80 e para ali.
     * Antes de chefe nunca passa para baixo de `bossPrep`. Dificuldade, modo e desafio multiplicam por cima (`prepFor`, em WaveSystem).
     */
    prep: (n: number) => Math.round(60 - 25 * Math.min(1, Math.max(0, (n - 20) / 60))),
    bossPrep: 45,
    /** nenhum multiplicador leva a preparação abaixo disto, a não ser no modo que já começa com menos */
    prepMin: 20,
    /** avisos de tempo restante, em segundos */
    prepWarn: [20, 10],
    /** adiantar a wave inteira paga o mesmo ouro de quando a pausa era de `earlySeconds`; adiantar metade paga metade */
    earlySeconds: 20,
    earlyBonusPerSecond: (w: number) => 1.5 + w * 0.25,
    rewardGold: (w: number) => Math.round(30 + w * 9 + Math.pow(w, 1.35)),
    rewardWood: (w: number) => Math.round(34 + w * 6),
    rewardStone: (w: number) => Math.round(20 + w * 4),
    budget: (w: number) => 8 + 4.4 * (w - 1) + 0.12 * Math.pow(w - 1, 1.8),
    hpScale: (w: number) => 1 + 0.07 * (w - 1) + 0.0042 * Math.pow(w - 1, 1.95),
    dmgScale: (w: number) => 1 + 0.04 * (w - 1) + 0.0014 * Math.pow(w - 1, 1.85),
    armorScale: (w: number) => 1 + 0.012 * (w - 1),
    goldScale: (w: number) => 1 + 0.03 * (w - 1),
    eliteChance: (w: number) => Math.min(0.25, Math.max(0, (w - 8) * 0.008)),
    maxActive: 120,
    spawnInterval: (w: number) => Math.max(0.16, 0.7 - w * 0.012),
    /** segundos sem novos spawns até a próxima preparação começar mesmo com sobreviventes */
    stallTimeout: 150,
  },

  /** fúria da horda (FurySystem): cada ponto soma vida, dano, recompensa e chance de elite; limites em fração da vida */
  fury: {
    /** força comum do herói (raiz de dano por segundo × vida efetiva) nas waves 10, 20, 30 e 40, medida em partidas simuladas */
    power: { arqueiro: [350, 777, 1745, 3247], mago: [269, 911, 1692, 2247], guerreiro: [951, 1606, 2583, 3827], paladino: [431, 964, 1889, 2603] } as Record<ClassId, number[]>,
    /** quantas vezes acima do comum conta como herói forte; abaixo disso a fúria só sobe da wave `late` em diante, e devagar */
    strong: 1.35, late: 20,
    from: 8, max: 40, hp: 0.09, dmg: 0.05, gain: 0.03, elite: 0.005,
    trivial: { castle: 0.01, hero: 0.7 }, easy: { castle: 0.04, hero: 0.45 },
    tense: { castle: 0.1, hero: 0.15 }, hard: { castle: 0.2 },
  },

  /**
   * formação cerrada (PhalanxSystem): nas waves altas os inimigos comuns avançam de escudos unidos e o herói fere menos (até `cut`),
   * sem passar de `cap` da vida do alvo por golpe: por mais forte que esteja, não atravessa a linha de escudos de uma vez.
   * O primeiro golpe de uma tropa treinada ou de torre do jogador abre a formação em volta (`reach`) por `open` segundos, e a brecha rende `cross` a mais ao herói.
   * Atordoar ou congelar só reduz o corte (`daze`). O que o castelo dá de graça e o que é invocado não abrem nada.
   * Chefes ficam de fora. Cresce da wave `from` até a `full`.
   */
  formation: { from: 20, full: 100, cut: 0.6, cap: 0.06, daze: 0.5, cross: 0.35, open: 6, reach: 6 },
  /**
   * guarnição: torre erguida ou evoluída pelo jogador acompanha a horda depois da wave `from`, como o exército já faz com o treinamento.
   * Dano e resistência sobem com a vida e o dano dos inimigos daquela wave, elevados a estes expoentes.
   */
  watch: { from: 40, dmg: 0.8, hp: 0.6 },
  /** treino de guerra (PhalanxSystem): depois da wave `from`, a tropa treinada acompanha parte da subida da horda em dano e resistência. Contra chefe o dano não muda. */
  drill: { from: 40, dmg: 0.5, hp: 0.5 },
  /**
   * mãos no castelo: com a luta acontecendo, quem conserta o castelo é a guarnição. `towers` torres ou `pop` de tropa (ou a soma das partes) dão o conserto inteiro;
   * sem ninguém sobra `least`. Cada conserto pago espera até `wait` segundos pelo próximo. Guarnição completa ainda corta `hold` do dano que o castelo recebe; muralha vazia leva `bare` a mais. Entra aos poucos, da wave `from` à `full` da formação; entre as waves nada muda.
   */
  hands: { towers: 16, pop: 40, least: 0.08, wait: 10, hold: 0.3, bare: 0.8 },

  /**
   * horda à altura (FurySystem): mede em quantos segundos o herói derruba um espadachim inimigo desta wave, e quanto da vida um golpe dele tira.
   * Abaixo de `secs` e de `hit` o inimigo ganha vida e fere mais o herói, na proporção elevada a `pow`. Com equipamento comum dá de 0,5 a 1,4 s.
   * O golpe nunca cresce mais que a vida elevada a 1,5; `steal` é o teto do roubo de vida por segundo contra esses inimigos.
   * Tropas e torres causam mais dano na mesma medida, para não perderem força por causa do herói.
   */
  match: { secs: 0.6, hit: 0.012, pow: 0.95, max: 40, maxHit: 25, steal: 0.08, gain: 0.25 },

  /** chefes: multiplicam a ficha de `enemies.ts` e o crescimento por wave */
  boss: {
    hp: { mini: 3, chefe: 3.6, lenda: 6 },
    dmg: { mini: 1.15, chefe: 1.25, lenda: 1.3 },
    /** dano recebido com a guarda alta, exposto após um golpe, com a postura quebrada e mudando de fase */
    guard: 0.55,
    /**
     * fôlego: fração da vida que o chefe perde por segundo sem resistir. Acima disso o dano rende cada vez menos
     * (ritmo = rate × (excesso)^(1/curve)), contado numa janela de `window` segundos, e nunca passa de `most` × rate
     */
    endure: { rate: { mini: 0.055, chefe: 0.055, lenda: 0.05 }, window: 2.5, curve: 8, most: 1.7 },
    /** com a fúria no teto, um golpe comum do chefe tira ao menos esta fração da vida do herói; especiais, na proporção deles */
    bite: 0.13,
    /**
     * perigo: cada barra de vida extra quer dizer um herói mais forte, e o chefe fere na mesma medida. Tudo é por barra além da primeira.
     * `bite` é a fração da vida que um golpe comum tira ao menos, com 2, 3, 4, 5 e 6 barras; `burst` é o máximo que esse mínimo soma em `window` segundos, para nunca matar de vida cheia.
     * `cards` é quanto do golpe as cartas que reduzem dano deixam passar, no mínimo; `shield`, a parte que o escudo consegue segurar; `steal` divide o roubo de vida;
     * `pace` apressa os golpes e `windup` encurta os avisos. Com `hunt` barras, cada golpe especial traz uma marca a mais aonde o herói vai estar, e com a segunda marca, duas.
     */
    peril: { bite: [0.13, 0.16, 0.2, 0.24, 0.28], burst: 0.65, window: 1.5, cards: 0.7, shield: 0.5, steal: 0.35, pace: 0.07, windup: 0.04, hunt: [3, 5], mark: { r: 2.8, dmg: 1.2, after: 0.35, step: 0.45 } },
    /**
     * chefes com o herói no nível 100 ou acima (data/bossLate.ts). `k` é 1 no nível 100 e soma 1 a cada `every` níveis, até `top`.
     * Cada atributo vale 1 + valor × k × peso do tipo de chefe, por cima do que a wave já dá.
     * `grit` divide o fôlego: sem ele, vida a mais não alongaria a luta de um herói forte. `bars` é o mínimo de barras, só nos modos com fúria.
     * `share` é o teto do que um golpe comum tira da vida do herói; `mark` é a faixa que traz uma marca a mais no chão.
     */
    late: { from: 100, every: 50, top: 300, weight: { mini: 0.8, chefe: 1, lenda: 1.2 }, hp: 0.5, dmg: 0.35, armor: 0.25, grit: 0.25, bite: 0.12, pace: 0.05, bars: { mini: 2, chefe: 3, lenda: 4 }, share: 0.4, lastPhase: 0.15, mark: 3, step: 0.8 },
    /** roubo de vida do herói contra chefe: teto por segundo, em fração da vida */
    steal: 0.12,
    /**
     * barras de vida, pela força do herói: em quantos segundos o dano dele derrubaria um chefe grande comum da mesma wave.
     * Cada marca de `under` alcançada soma uma barra, e cada barra vale uma vida inteira. Com equipamento comum a conta dá de 35 a 120 s.
     */
    bars: { under: [20, 10, 5, 2.5, 1.2], max: { mini: 3, chefe: 6, lenda: 6 } },
    /** com tantas barras o chefe vem com um e com dois traços, os mesmos da wave 100 em diante */
    traits: [2, 4],
    /** vida de cada chefe quando vêm dois */
    duo: 0.65,
    /** no ar, golpes acertam as asas: a postura sofre mais */
    wings: 1.6,
    /** partes do corpo: a partir deste ângulo (radianos, 0 é a frente) o golpe pega na asa e na cauda; tropas e torres pesam menos */
    parts: { side: 0.9, back: 2.2, others: 0.4 },
    /** dano das tropas no chefe: o exército ajuda, mas quem decide é o herói */
    troops: 0.6,
    exposed: 1.1,
    broken: 1.5,
    shift: 0.15,
    shiftTime: 1.5,
    /** postura: fração da vida máxima; tropas e torres pesam menos que o herói */
    poise: 0.1,
    poiseOthers: 0.25,
    brokenTime: 4.5,
    /** com mais de uma barra a postura cresce tanto a cada quebra, até o teto, e ele levanta neste tempo: herói forte não o deixa caído a luta toda */
    firm: { growth: 2, cap: 10, down: 3 },
    /** canalizando: a postura sofre mais, para dar tempo de interromper */
    poiseWeak: 3,
    /** guarda erguida: fração do dano que passa pela frente, meia abertura em radianos e duração */
    ward: { front: 0.2, arc: 1.25, time: 5 },
    /** chicote e ordens: segundos de pressa e raio */
    command: { time: 7, radius: 24 },
    /** segundos sem apanhar até a postura voltar, e quanto volta por segundo */
    poiseCalm: 4,
    poiseRegen: 0.08,
    /** atordoar e congelar chefes: fração da duração normal, menor a cada repetição em 12 s */
    control: 0.5,
    controlSteps: [1, 0.6, 0.3],
    controlReset: 12,
    gap: [1.6, 1.1, 0.7],
    /** modificadores acima da wave 100 */
    mods: {
      echoDelay: 1.3, echoDmg: 0.4, chill: 2.5, chillSpeed: 0.65, sip: 0.35, sipCap: 0.008, stormEvery: 6.5, stormDmg: 1.1,
      rotRadius: 6, rot: 0.02, armorTaken: 0.72, callEvery: 18, frenzy: 0.6, veilEvery: 14, veilTime: 2.5, veilTaken: 0.15,
    },
    /** chance de um soldado perceber a área marcada e sair: base + por nível, até o teto */
    evade: { base: 0.5, perLevel: 0.035, max: 0.9 },
  },

  /** construções avançadas e fortalezas (FortressSystem) */
  fortress: {
    workshopFire: 0.03, workshopWork: 0.15, workshopTrap: 0.25,
    watchRange: 0.03,
    libraryXp: 6, librarySkill: 3, libraryReroll: 3,
    monumentMorale: 30, monumentStep: 5, monumentLegacy: 0.03,
    academyXp: 0.15, academyLevel: 0.5,
    elitePop: 2, eliteVeteran: 4,
    /** raio de construção em volta do posto avançado */
    outpost: 16, outpostStep: 2, outpostLight: 12, outpostHeal: 2,
    runeEvery: 8,
    /** muros automáticos só gastam com este múltiplo do preço em caixa */
    reserve: 2,
    breath: { r: 3.6, t: 2.4, every: 0.6, dmg: 0.1 },
  },

  /** fendas abertas, das eras e do Abismo (RiftSystem): o que soltam enquanto abertas e o que rende fechá-las */
  rift: {
    first: 4, every: 7, max: 6,
    /** cura por segundo dos inimigos perto da fenda da era, em fração da vida */
    aura: { r: 12, heal: 0.01 },
    blast: { r: 13, hurt: 0.25, boss: 0.03 },
    rage: { t: 12, dmg: 0.25 },
    heal: 0.25, crystals: 3, gold: [60, 12],
  },

  /** regras das eras e dos tipos de wave (EraSystem) */
  era: {
    works: 1.3,
    rift: { r: 4.5, seal: 3.5, gap: 26 },
    blight: { chance: 0.16, r: 3, t: 11, hurt: 0.009, max: 12 },
    general: { r: 15, taken: 0.75, hp: 2 },
    champion: { hp: 3.2, dmg: 1.3, stun: 4 },
    captainHp: 1.8,
    convoy: { hp: 2.4, speed: 0.8, gold: 9 },
    /** metros além da muralha de onde o batedor observa, segundos até ele sumir, aumento por batedor e teto */
    scout: { dist: 16, time: 11, each: 0.05, max: 1.3 },
    sneak: 11,
    dig: 1.2, fall: 1.6,
    coldSpeed: 0.88,
    pass: { every: 34, warn: 2.3, len: 46, r: 3.2, dmg: 30 },
    spirits: 10, spiritTime: 240,
    /** segundos sem avançar nem lutar até voltar para a estrada */
    lost: 16,
    /** segundos entre os fogos do pacto */
    pact: 9,
  },

  /** eventos com decisão (ChoiceSystem): waves de efeito, segundos de cada busca e prazo para responder */
  choices: { ask: 45, sword: 5, pact: 3, village: 80, relic: 95, eclipse: 50, allies: 8, alliesTime: 100, log: 60, darkDmg: 1.1, darkGold: 1.5 },

  /**
   * jornada da partida (JourneySystem): relíquias, destinos entre waves, desafios, butim, banca, objetivos e efeitos que duram até o fim.
   * Pares [base, por nível da horda] são preços e prêmios.
   */
  journey: {
    /** relíquias carregadas ao mesmo tempo, waves entre destinos, recompensas guardadas sem resposta */
    carry: 4, every: 3, stored: 3,
    /** segundos mínimos de preparação com uma escolha na mesa; o tempo a mais não rende bônus por antecipar */
    pause: 30, pauseMin: 20,
    start: { gold: 120, wood: 90, stone: 60, dmg: 6, troops: 2 },
    /** `base` vale sempre; `bonus`, só na condição `when`; `grow` soma a cada ocorrência, até `max` vezes */
    relics: {
      presa: { base: { dmgPct: -5 }, when: 'noite', bonus: { dmgPct: 25 } },
      ampulheta: { base: { cdr: 12, manaRegen: -1 } },
      manopla: { base: { dmgPct: 18, armyDmgPct: -10 } },
      olho: { base: { crit: 8, hpPct: -6 } },
      calice: { when: 'ferido', bonus: { dmgPct: 22, lifesteal: 4 } },
      estandarte: { when: 'tropa', bonus: { armyDmgPct: 15, armyHpPct: 15 } },
      trombeta: { base: { armyDmgPct: 18, armyHpPct: -10 } },
      juramento: { base: { leadership: 4, dmgPct: -6 } },
      caldeirao: { base: { armyRegen: 3, goldPct: -8 } },
      lente: { when: 'perto', bonus: { towerDmgPct: 18 } },
      brasa: { base: { towerDmgPct: 15, armyDmgPct: -8 } },
      angular: { base: { castleHpPct: 15, movePct: -6 } },
      moeda: { base: { goldPct: 20, hpPct: -6 } },
      livro: { grow: { goldPct: 2 }, by: 'intacta', max: 10 },
      selo: { base: { luck: 1 } },
      casca: { base: { hpPct: 18, dmgPct: -8 } },
      raiz: { when: 'prep', bonus: { regen: 12, armyRegen: 5 } },
      elmo: { base: { armor: 12, movePct: -4 } },
      coroa: { grow: { dmgPct: 3, armyDmgPct: 3 }, by: 'chefe', max: 5 },
      sino: { when: 'cerco', bonus: { dmgPct: 25, armyDmgPct: 25, towerDmgPct: 25 } },
      martelo: { base: { towerDmgPct: 22, atkSpeedPct: -8 } },
    },
    /** soldados para o estandarte e vida do castelo para o sino; desconto do selo na banca */
    tropa: 12, cerco: 0.6, selo: 0.25,
    bonds: {
      lua: { need: 1, mods: { dmgPct: 8 } },
      ambar: { need: 3, mods: { critDmg: 25 } },
      tempo: { need: 3, mods: { skillPct: 10 } },
      rubro: { need: 1, mods: { lifesteal: 3, regen: 4 } },
      legiao: { need: 1, mods: { armyDmgPct: 8 } },
      fornalha: { need: 3, mods: { towerDmgPct: 10 } },
      vigilia: { need: 1, mods: { towerDmgPct: 8, castleHpPct: 5 } },
      tesouro: { need: 2, mods: { goldPct: 8, luck: 1 } },
      aco: { need: 3, mods: { armyHpPct: 10 } },
      casca: { need: 3, mods: { regen: 5, armor: 6 } },
      linhagem: { need: 1, mods: { dmgPct: 5, hpPct: 5 } },
    },
    /** desafios: um por vez. A parte que fortalece inimigos comuns perde até `fury` dela com a fúria no teto. Chefes nunca mudam */
    curse: {
      fury: 0.5,
      sede: { waves: 2, dmg: 0.25 }, casco: { waves: 2, hp: 0.3 }, enxame: { waves: 2, size: 0.25 },
      penuria: { waves: 3, mods: { goldPct: -40 } }, jejum: { waves: 2, mods: { hpPct: -20 } }, desarme: { waves: 2, mods: { dmgPct: -15, armyDmgPct: -15 } },
      crystals: [3, 0.1],
    },
    elite: { base: 2, per: 12, max: 6 },
    shrine: { waves: 3, pct: 15, gold: [90, 18] },
    rest: { castle: 0.2, morale: 10 },
    stall: { relic: [120, 24], heal: [40, 8], troops: [90, 16], goods: [60, 10], amount: [90, 12], castle: 0.3, count: 2 },
    boss: { waves: 4, tower: 15, hero: 8, gold: [120, 25], crystals: 2, castle: 0.5, troops: 2 },
    /** ouro de quem recusa uma recompensa */
    pass: [30, 6],
    goal: { first: 2, rest: 2, gold: [50, 10], crystals: 1, per: 15 },
    lasting: {
      runes: { gold: [140, 22], hero: 6, wall: 8, tower: 6 },
      mask: { xp: 20, luck: 2, army: -12, tower: -12, crystals: 3 },
      captain: { army: 8, morale: 6, xp: [60, 8] },
      lender: { gold: [250, 30], pct: -12, cost: [150, 20], back: 12 },
      seer: { stake: [80, 12], mul: 2.5 },
    },
  },

  /** regras dos territórios (TerritorySystem) */
  land: {
    /** metros em que o castelo e o fogo aquecem e iluminam */
    hearth: 28, fire: 13,
    sandSight: 0.7, snowSight: 0.85, windSight: 1.2, snowSpeed: 0.85, windSpeed: 1.25,
    /** leito raso: passo de aliados e de inimigos */
    mud: 0.5, mudFoe: 0.62,
    sunEnergy: 0.7,
    /** frio por segundo, em fração da vida */
    cold: 0.022,
    moonSight: 11,
    wolfFar: 48,
    ice: { hold: 5, crack: 3.5, freeze: 40 },
    basalt: 48,
    eruption: { every: 0.9, r: 3.4, dmg: 26 },
    fireLife: 28, fireMax: 11, douse: 3.5, ashMax: 40,
    rift: { count: 3, max: 15, grow: 0.11, seal: 4, hurt: 0.028, heal: 0.015 },
    /** empurrão mínimo para derrubar alguém nas nuvens */
    fallKick: 4.5,
    rise: 0.08, risePhase: 0.33,
  },

  castle: {
    /** nível 1..10 têm nome e modelo próprios; acima disso os atributos crescem continuamente */
    hp: (l: number) => (l <= 5 ? [2200, 3600, 5800, 9000, 14000][l - 1]! : Math.round(14000 * (1 + 0.18 * (l - 5)))),
    armor: (l: number) => 8 + l * 4,
    pop: (l: number) => (l <= 10 ? [6, 9, 13, 17, 22, 27, 32, 38, 44, 50][l - 1]! : 50 + (l - 10) * 2),
    buildRadius: (l: number) => 30 + Math.min(l, 8) * 7,
    dmg: (l: number) => 12 + l * 10,
    range: 17,
    interval: 1.1,
    upgradeCost: (l: number) => {
      const table = [
        { gold: 260, wood: 160, stone: 60, crystals: 0 },
        { gold: 620, wood: 320, stone: 280, crystals: 2 },
        { gold: 1400, wood: 620, stone: 700, crystals: 6 },
        { gold: 3000, wood: 1200, stone: 1500, crystals: 14 },
      ]
      if (l <= 4) return table[l - 1]!
      const k = Math.pow(1.22, l - 5)
      return { gold: Math.round(4200 * k), wood: Math.round(1500 * k), stone: Math.round(1900 * k), crystals: Math.round(16 * k) }
    },
    names: ['Acampamento', 'Vila', 'Fortaleza', 'Cidadela', 'Castelo Real', 'Castelo Imperial', 'Palácio de Guerra', 'Bastião Dourado', 'Bastião Celeste', 'Bastião Eterno'],
    /** células mínima e máxima da muralha no nível 1; cada nível afasta os quatro lados */
    ringMin: 64,
    ringMax: 85,
    ringStep: 2,
    /** resistência da muralha do castelo por nível acima do 10 */
    ringHp: 0.1,
    regen: 0.0015,
  },

  building: {
    levelStat: (l: number) => Math.pow(1.42, l - 1),
    levelCost: (l: number) => 0.8 * Math.pow(1.62, l),
    sellRatio: 0.6,
    repairCostRatio: 0.35,
    combatCostMul: 1.25,
  },

  economy: {
    pickupLife: 16,
    autoCollectRatio: 0.75,
    maxPickups: 140,
    towerXpRatio: 0.7,
    marketRates: { sell: 0.45, buy: 1.6 },
    itemDropChance: 0.018,
  },

  legacy: {
    points: (w: number, kills: number, bosses: number) =>
      Math.floor(w * 1.2 + Math.pow(w, 1.25) * 0.6 + kills / 40 + bosses * 5),
  },

} as const
