import { reactive, type Directive } from 'vue'

export interface Dica { title: string; text?: string; rows?: [string, string][]; warn?: string
  /** carta ilustrada: pintura em public/img/artes, selos e números; o texto fica para leitores de tela */
  art?: string; tags?: [icon: string, text: string][]; stats?: { icon: string; v: string; bad?: boolean }[]; key?: string; lock?: string; combo?: string; path?: string }
/** Dica visível no momento. Uma só na tela, desenhada por DicaCaixa.vue. */
export const dica = reactive({ show: null as Dica | null, x: 0, y: 0, below: false })

type El = HTMLElement & { _d?: { v: Dica | null; t: number; off: () => void } }
let owner: El | null = null

function open(el: El) {
  if (!el._d?.v) return
  const r = el.getBoundingClientRect()
  owner = el
  dica.below = r.top < innerHeight * 0.4
  dica.x = r.left + r.width / 2
  dica.y = dica.below ? r.bottom + 10 : r.top - 10
  dica.show = el._d.v
}
function close(el: El) {
  clearTimeout(el._d?.t)
  if (owner !== el) return
  owner = null
  dica.show = null
}

/** `v-dica="{ title, text }"`: aparece ao passar o mouse, ao focar pelo teclado ou ao segurar o dedo. */
export const vDica: Directive<El, Dica | null | undefined> = {
  mounted(el, { value }) {
    const later = (ms: number) => {
      clearTimeout(el._d!.t)
      el._d!.t = window.setTimeout(() => open(el), ms)
    }
    const enter = (e: PointerEvent) => { if (e.pointerType === 'mouse') later(110) }
    const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse') later(420) }
    const hide = () => close(el)
    const focus = () => { if (el.matches(':focus-visible')) later(200) }
    const on: [string, EventListener][] = [['pointerenter', enter as EventListener], ['pointerdown', down as EventListener], ['pointerleave', hide], ['pointerup', hide], ['pointercancel', hide], ['focus', focus], ['blur', hide]]
    for (const [k, f] of on) el.addEventListener(k, f)
    el._d = { v: value ?? null, t: 0, off: () => { for (const [k, f] of on) el.removeEventListener(k, f) } }
  },
  updated(el, { value }) {
    if (!el._d) return
    el._d.v = value ?? null
    if (owner === el) {
      if (value) dica.show = value
      else close(el)
    }
  },
  beforeUnmount(el) {
    close(el)
    el._d?.off()
  },
}
