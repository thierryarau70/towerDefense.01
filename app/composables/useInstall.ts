/** medido ao abrir: depois, a tela cheia da partida pareceria um aplicativo instalado */
const standalone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true

/** versão que o servidor respondeu por último */
const newest = shallowRef<string>()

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
  /** Pergunta ao servidor qual versão está no ar. Não depende do service worker, que pode estar atrasado. */
  const checkUpdate = async () => {
    if (import.meta.dev || !navigator.onLine) return
    try {
      const r = await fetch(`/?v=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
      const v = r.ok ? (await r.text()).match(/version:"([^"]+)"/)?.[1] : undefined
      if (v) newest.value = v
      await (await navigator.serviceWorker?.getRegistration())?.update()
    } catch { /* sem rede: tenta na próxima */ }
  }
  const mine = String(useRuntimeConfig().public.version)
  const update = computed(() => !!newest.value && newest.value !== mine)
  /** já tentou abrir esta versão nesta sessão e continuou na antiga */
  const tried = () => sessionStorage.getItem('eb-versao') === newest.value
  /** Recarrega na versão nova. O progresso está no IndexedDB e não é afetado; `clean` descarta antes o service worker. */
  const applyUpdate = async (clean = false) => {
    sessionStorage.setItem('eb-versao', newest.value!)
    if (clean) for (const r of await navigator.serviceWorker?.getRegistrations() ?? []) await r.unregister().catch(() => {})
    location.reload()
  }
  /** Imagens e sons são guardados em segundo plano, para jogar sem rede. */
  const saveOffline = async () => { (await navigator.serviceWorker?.ready)?.active?.postMessage({ type: 'GUARDAR' }) }
  return { ios, android, safari, installed, canPrompt, install, update, checkUpdate, applyUpdate, tried, saveOffline }
}
