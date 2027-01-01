/** Listas que rolam de lado, no mouse: a roda anda para os lados e dá para arrastar. No toque o navegador já faz isso. */
const LISTS = '.rolagem-x, .overflow-x-auto'
const listOf = (t: EventTarget | null) => {
  const el = t instanceof Element ? t.closest<HTMLElement>(LISTS) : null
  return el && el.scrollWidth > el.clientWidth + 1 ? el : null
}

export default defineNuxtPlugin(() => {
  window.addEventListener('wheel', (e) => {
    const el = listOf(e.target)
    if (!el || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientWidth : 1)
  }, { passive: false })

  let drag: { el: HTMLElement; x: number; from: number; id: number } | null = null
  let moved = false
  window.addEventListener('pointerdown', (e) => {
    moved = false
    const el = e.pointerType === 'mouse' && e.button === 0 ? listOf(e.target) : null
    // abaixo do conteúdo fica a própria barra, que o navegador arrasta sozinho
    drag = el && e.clientY < el.getBoundingClientRect().top + el.clientHeight ? { el, x: e.clientX, from: el.scrollLeft, id: e.pointerId } : null
  }, true)
  window.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    if (!(e.buttons & 1)) { drag = null; return }
    const d = e.clientX - drag.x
    if (Math.abs(d) > 6) moved = true
    if (moved) drag.el.scrollLeft = drag.from - d
  })
  for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { drag = null })
  // arrastar não pode valer como clique no cartão que estava embaixo do cursor
  window.addEventListener('click', (e) => {
    if (moved && e.detail > 0) { e.preventDefault(); e.stopPropagation() }
    moved = false
  }, true)
})
