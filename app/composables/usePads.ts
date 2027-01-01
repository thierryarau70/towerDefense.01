import type { CSSProperties } from 'vue'
import type { PadId } from '~/game/data/controls'

/** Tamanho, transparência e lugar dos controles de toque. */
export function usePads() {
  const g = useGameStore()
  const s = useAccountStore().settings
  const px = (n: number) => `${n * s.padSize}px`
  const key = (id: PadId) => (g.ui.portrait ? `${id}_r` as const : id)
  const pos = (id: PadId) => (g.ui.touch && !(id === 'joystick' && s.joystick === 'movel') ? s.padPos[key(id)] : undefined)
  /** estilo de quem foi mudado de lugar; `hw` e `hh` são metade do tamanho, para nunca sair da tela */
  const place = (id: PadId, hw: string, hh: string): CSSProperties => {
    const p = pos(id)
    if (!p) return {}
    return { left: `clamp(calc(var(--sl) + ${hw}), ${p[0] * 100}%, calc(100% - var(--sr) - ${hw}))`, top: `clamp(calc(var(--st) + ${hh}), ${p[1] * 100}%, calc(100% - var(--sb) - ${hh}))`, right: 'auto', bottom: 'auto', translate: '-50% -50%' }
  }
  return { px, key, pos, place }
}
