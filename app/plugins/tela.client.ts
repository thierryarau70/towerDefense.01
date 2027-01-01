/**
 * App instalado no iPhone: depois de girar, a página fica mais baixa que a tela e sobra uma faixa vazia embaixo.
 * O tamanho real do aparelho corrige a altura; fora do app instalado, nada muda.
 */
export default defineNuxtPlugin(() => {
  if ((navigator as { standalone?: boolean }).standalone !== true) return
  const fit = () => {
    const tall = innerHeight >= innerWidth
    const [w, h] = tall ? [Math.min(screen.width, screen.height), Math.max(screen.width, screen.height)] : [Math.max(screen.width, screen.height), Math.min(screen.width, screen.height)]
    // no iPad em tela dividida a largura não bate com a do aparelho: vale a da janela
    const real = Math.abs(innerWidth - w) < 2 && h > innerHeight && h - innerHeight < 120 ? h : innerHeight
    document.documentElement.style.setProperty('--tela', `${real}px`)
  }
  const later = () => { fit(); setTimeout(fit, 120); setTimeout(fit, 500) }
  addEventListener('resize', fit)
  addEventListener('orientationchange', later)
  later()
})
