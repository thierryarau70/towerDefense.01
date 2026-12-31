/** medido ao abrir: depois, a tela cheia da partida pareceria um aplicativo instalado */
const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true

/** Situação da instalação como aplicativo e das atualizações do service worker. */
export function useInstall() {
  const pwa = usePWA()
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/.test(ua)
  const safari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV/.test(ua)
  const installed = computed(() => standalone || (!ios && pwa?.isPWAInstalled === true))
  /** existe prompt nativo de verdade (nunca no iOS) */
  const canPrompt = computed(() => !ios && pwa?.showInstallPrompt === true)
  const install = () => pwa?.install()
  const update = computed(() => pwa?.needRefresh === true)
  const offline = computed(() => pwa?.offlineReady === true || pwa?.swActivated === true)
  const applyUpdate = () => pwa?.updateServiceWorker(true)
  /**
   * Às vezes o navegador deixa a versão nova esperando para sempre. Descarta o service worker preso
   * e recarrega da rede; o progresso está no IndexedDB e não é afetado. Só uma vez por sessão.
   */
  const forceUpdate = async () => {
    if (!navigator.onLine || sessionStorage.getItem('eb-forcou')) return false
    try {
      // confirma que o servidor responde antes de abrir mão da cópia offline
      if (!(await fetch(`/sw.js?t=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) })).ok) return false
      sessionStorage.setItem('eb-forcou', '1')
      await (await navigator.serviceWorker.getRegistration())?.unregister()
      location.reload()
      return true
    } catch {
      return false
    }
  }
  /** Pergunta ao servidor se há versão nova: sozinho, o navegador pode levar horas para conferir. */
  const checkUpdate = async () => {
    try { await (await navigator.serviceWorker?.getRegistration())?.update() } catch { /* sem rede: tenta na próxima */ }
  }
  return { ios, android, safari, installed, canPrompt, install, update, offline, applyUpdate, forceUpdate, checkUpdate }
}
