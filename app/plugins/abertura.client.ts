/** O Nuxt apaga a tela de abertura assim que a página monta; sem o id ela fica até a cena do menu estar pronta (ver index.vue). */
export default defineNuxtPlugin(() => { document.getElementById('__nuxt-loader')?.removeAttribute('id') })
