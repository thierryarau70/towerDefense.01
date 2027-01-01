/**
 * Solta o controle quando não há mais nenhum dedo nele. O Safari às vezes não entrega o fim do toque (gesto do sistema,
 * aviso por cima, vários dedos), e o controle ficaria preso. A lista `touches` de qualquer toque seguinte diz a verdade.
 */
export function useTouchGuard(el: Ref<HTMLElement | undefined>, on: (fingers: number, e: TouchEvent) => void, free: () => void) {
  const check = (e: TouchEvent) => on([...e.touches].filter(t => el.value?.contains(t.target as Node)).length, e)
  const hide = () => { if (document.hidden) free() }
  const ev = ['touchstart', 'touchend', 'touchcancel'] as const
  onMounted(() => {
    for (const k of ev) window.addEventListener(k, check, { capture: true, passive: true })
    document.addEventListener('visibilitychange', hide)
  })
  onBeforeUnmount(() => {
    for (const k of ev) window.removeEventListener(k, check, { capture: true })
    document.removeEventListener('visibilitychange', hide)
  })
}
