/** Situação da instalação como aplicativo e das atualizações do service worker. */
export function useInstall() {
  const pwa = usePWA()
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const android = /Android/.test(ua)
  const safari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|Instagram|FBAN|FBAV/.test(ua)
  const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true
  const installed = computed(() => standalone || (!ios && pwa?.isPWAInstalled === true))
  /** existe prompt nativo de verdade (nunca no iOS) */
  const canPrompt = computed(() => !ios && pwa?.showInstallPrompt === true)
  const install = () => pwa?.install()
  const update = computed(() => pwa?.needRefresh === true)
  const offline = computed(() => pwa?.offlineReady === true || pwa?.swActivated === true)
  const applyUpdate = () => pwa?.updateServiceWorker(true)
  /** Pergunta ao servidor se há versão nova: sozinho, o navegador pode levar horas para conferir. */
  const checkUpdate = async () => {
    try { await (await navigator.serviceWorker?.getRegistration())?.update() } catch { /* sem rede: tenta na próxima */ }
  }
  return { ios, android, safari, installed, canPrompt, install, update, offline, applyUpdate, checkUpdate }
}
