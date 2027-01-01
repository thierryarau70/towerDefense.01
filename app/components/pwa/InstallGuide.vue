<script setup lang="ts">
const { ios, android, safari, installed, canPrompt, install } = useInstall()
const g = useGameStore()
const steps = [
  { t: 'Abra o jogo no Safari', d: 'Outros navegadores do iPhone podem não oferecer a instalação.' },
  { t: 'Toque em Compartilhar', d: 'O quadrado com a seta para cima, na barra do Safari.' },
  { t: 'Escolha Adicionar à Tela de Início', d: 'Role a lista de opções para baixo se ela não aparecer.' },
  { t: 'Ative Abrir como App da Web', d: 'Quando a opção estiver disponível na sua versão do iOS.' },
  { t: 'Toque em Adicionar', d: 'O ícone do castelo aparece na sua tela de início.' },
]
async function go() {
  const r = await install()
  if (r?.outcome === 'accepted') g.toast('Eternal Bastion instalado', 'bom')
}
</script>
<template>
  <Janela title="Instalar aplicativo" :wide="ios" @close="g.page = null">
    <div v-if="installed" class="papel p-5 text-center text-[1.1rem]"><b>O jogo já está instalado neste aparelho.</b><br>Ele abre em tela cheia e funciona sem internet.</div>
    <template v-else-if="ios">
      <p v-if="!safari" class="cova m-0 mb-3 p-3 text-center font-bold text-[#ffb39a]">Você está em outro navegador. Copie o endereço e abra no Safari para instalar.</p>
      <ol class="m-0 grid list-none gap-3 p-0 landscape:grid-cols-5" data-teste="guia-ios">
        <li v-for="(s, i) in steps" :key="i" class="papel flex gap-3 p-3 landscape:flex-col landscape:items-center landscape:text-center">
          <svg viewBox="0 0 120 96" class="h-[5.6rem] shrink-0" aria-hidden="true" fill="none" stroke="#35220f" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <template v-if="i === 0"><circle cx="60" cy="48" r="34" fill="#dcecff" stroke="#355b91" /><path d="M76 32 54 42 44 64 66 54Z" fill="#fff" stroke="none" /><path d="M76 32 54 42 66 54Z" fill="#d63a2f" stroke="none" /><path d="M60 18v5M60 73v5M30 48h5M85 48h5" stroke="#355b91" /></template>
            <template v-else-if="i === 1"><rect x="10" y="60" width="100" height="26" rx="6" fill="#fff8e4" /><path d="M46 34H40v36h40V34h-6" stroke="#355b91" stroke-width="4" fill="#fff" /><path d="M60 54V14M48 25l12-12 12 12" stroke="#355b91" stroke-width="4" /></template>
            <template v-else-if="i === 2"><rect x="8" y="10" width="104" height="76" rx="8" fill="#fff8e4" /><path d="M8 35h104M8 61h104" stroke-width="1.5" /><path d="M20 23h50M20 73h44" stroke="#b8a37a" /><path d="M20 48h52" stroke="#355b91" stroke-width="4" /><rect x="86" y="39" width="18" height="18" rx="4" stroke="#355b91" /><path d="M95 43v10M90 48h10" stroke="#355b91" /></template>
            <template v-else-if="i === 3"><rect x="8" y="30" width="104" height="36" rx="10" fill="#fff8e4" /><path d="M20 48h38" stroke-width="4" /><rect x="68" y="37" width="36" height="22" rx="11" fill="#4faa45" stroke="none" /><circle cx="93" cy="48" r="9" fill="#fff" stroke="none" /></template>
            <template v-else><rect x="30" y="8" width="60" height="80" rx="10" fill="#27463a" /><image href="/icons/apple-touch-icon.png" x="42" y="22" width="36" height="36" /><path d="M46 68h28" stroke="#f3e7c9" /></template>
          </svg>
          <div class="leading-tight"><b class="titulo text-[1rem]">{{ i + 1 }}. {{ s.t }}</b><p class="m-0 mt-1 text-[.95rem]">{{ s.d }}</p></div>
        </li>
      </ol>
    </template>
    <div v-else class="papel flex flex-col items-center gap-4 p-5 text-center text-[1.08rem]">
      <img src="/icons/icon-192.png" alt="" class="size-24 rounded-2xl shadow-[0_.3rem_.8rem_#0008]">
      <template v-if="canPrompt"><p class="m-0">Jogue em tela cheia, com ícone próprio e sem precisar de internet.</p><button class="btn btn-verde" data-teste="instalar-nativo" @click="go()"><GIcon name="cloud-download" />Instalar agora</button></template>
      <p v-else-if="android" class="m-0">Abra o menu do navegador (três pontos) e escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>.</p>
      <p v-else class="m-0">No Chrome ou no Edge, use o ícone de instalação na barra de endereço. No Safari do Mac, abra <b>Arquivo</b> e escolha <b>Adicionar ao Dock</b>.</p>
    </div>
    <p class="mb-0 mt-3 text-center text-areia">Depois de aberto uma vez, o jogo funciona sem conexão. O progresso fica guardado neste aparelho.</p>
  </Janela>
</template>
