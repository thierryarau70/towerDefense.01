import type { DamageType } from '../entities/Projectile'
import type { Unit } from '../entities/Unit'
import type { BossId } from '../data/types'
import type { Mats } from '../data/materials'
import type { WorldEventId } from '../data/worldEvents'
import type { EraId } from '../data/eras'
import type { Building } from '../entities/Building'

export type SfxId =
  | 'espada' | 'impacto' | 'escudo' | 'flecha' | 'flecha_hit' | 'canhao' | 'explosao' | 'fogo' | 'gelo' | 'raio' | 'magia' | 'cura'
  | 'arco' | 'arco_forte' | 'arco_leque' | 'besta' | 'cajado' | 'maca' | 'maca_hit' | 'catapulta'
  | 'construir' | 'pronto' | 'destruir' | 'moeda' | 'nivel' | 'carta' | 'chefe' | 'wave' | 'vitoria' | 'derrota' | 'morte' | 'heroi_morte'
  | 'esquiva' | 'cavalo' | 'passo' | 'clique' | 'erro' | 'item' | 'trombeta' | 'terremoto'
  | 'trava' | 'corte' | 'salto' | 'queda' | 'carga' | 'sopro' | 'asas' | 'chicote' | 'ossos' | 'sombra' | 'guarda' | 'quebra' | 'invocar' | 'canalizar'
  | 'brado' | 'risada' | 'rugido_dragao' | 'rugido_pedra'
  | 'hit_pedra' | 'hit_madeira' | 'critico' | 'perfeita' | 'combo' | 'reforco' | 'promocao' | 'sino' | 'sela' | 'abatido'
  | 'martelo' | 'evento' | 'mau_agouro' | 'noite' | 'amanhecer' | 'conquista' | 'rugido' | 'coruja'
  | 'tropa_golpe' | 'tropa_baque' | 'ferido' | 'recruta' | 'reparo' | 'evoluir' | 'castelo' | 'wave_fim' | 'perigo' | 'elite' | 'aviso'
  | 'confirmar' | 'voltar' | 'compra' | 'pausar' | 'retomar'

/** Eventos emitidos pela simulação e consumidos por gráficos, áudio e interface. */
/** `seat`: no cooperativo, de quem é o que aconteceu; ausente, é de todos. */
export type GameEvent = { seat?: number } & (
  | { t: 'dmg'; x: number; y: number; z: number; v: number; crit: boolean; type: DamageType; team: number; hero: boolean }
  | { t: 'heal'; x: number; z: number; v: number }
  | { t: 'swing'; x: number; z: number; rot: number; r: number; arc: number; color: number; big?: boolean }
  | { t: 'death'; unit: Unit }
  | { t: 'boom'; x: number; z: number; r: number; type: DamageType }
  | { t: 'ring'; x: number; z: number; r: number; color: number }
  | { t: 'beam'; pts: number[]; color: number }
  | { t: 'pillar'; x: number; z: number; r: number; color: number }
  | { t: 'dust'; x: number; z: number; n: number }
  | { t: 'spark'; x: number; y: number; z: number; type: DamageType }
  | { t: 'shake'; v: number }
  | { t: 'word'; x: number; z: number; text: string }
  | { t: 'sfx'; id: SfxId; x?: number; z?: number }
  | { t: 'notice'; text: string; tone: 'info' | 'bom' | 'ruim' | 'epico'; icon?: string }
  | { t: 'boss'; id: BossId; x: number; z: number; unit: Unit }
  | { t: 'cast'; name: string }
  | { t: 'bossdown'; id: BossId; items: string[]; mats: Mats }
  | { t: 'phase'; unit: Unit; phase: number }
  /** uma barra de vida do chefe acabou */
  | { t: 'barra'; unit: Unit; left: number }
  | { t: 'levelup' }
  | { t: 'wave'; wave: number; title: string; event: string }
  | { t: 'waveclear'; wave: number; gold: number }
  | { t: 'collapse'; b: Building }
  | { t: 'built'; b: Building }
  | { t: 'castleup'; level: number }
  | { t: 'panel'; kind: 'building'; id: number }
  | { t: 'night'; on: boolean }
  | { t: 'world'; id: WorldEventId; on: boolean }
  | { t: 'land'; on: boolean }
  | { t: 'era'; id: EraId }
  | { t: 'gameover' }
  | { t: 'checkpoint' }
)
