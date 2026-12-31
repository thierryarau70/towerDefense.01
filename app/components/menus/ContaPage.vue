<script setup lang="ts">
const g = useGameStore()
const c = useCloudStore()
const mode = ref<'criar' | 'entrar' | 'recuperar'>('entrar')
const nick = ref(c.meta?.nick ?? '')
const pass = ref('')
const code = ref('')
const show = ref(false)
const busy = ref(false)
const err = ref('')
/** código de recuperação recém-criado: fica na tela até a pessoa confirmar que guardou */
const fresh = ref('')
const copied = ref(false)
const erase = ref(false)
const M = [['entrar', 'Entrar'], ['criar', 'Criar conta']] as const
const logged = computed(() => !!c.meta?.token)
const label = computed(() => ({ ok: 'Tudo salvo na sua conta.', enviando: 'Enviando o progresso...', pendente: 'Há progresso novo; ele será enviado em instantes.', semrede: 'Sem conexão agora. O progresso está neste aparelho e será enviado quando a internet voltar.', expirou: '' })[c.status])
function to(m: typeof mode.value) { mode.value = m; err.value = '' }
async function go() {
  if (busy.value) return
  err.value = ''
  busy.value = true
  if (mode.value === 'entrar') err.value = await c.login(nick.value, pass.value) ?? ''
  else {
    const r = await c.register(nick.value, pass.value, mode.value === 'recuperar' ? code.value : undefined)
    err.value = r.erro ?? ''
    fresh.value = r.codigo ?? ''
  }
  busy.value = false
  if (err.value) g.engine?.audio.play('erro')
  else { pass.value = code.value = '' }
}
async function copy() {
  try { await navigator.clipboard.writeText(`Eternal Bastion, código de recuperação de ${c.meta?.nick}: ${fresh.value}`); copied.value = true } catch { copied.value = false }
}
async function remove() {
  busy.value = true
  err.value = await c.remove(pass.value) ?? ''
  busy.value = false
  if (!err.value) { erase.value = false; pass.value = '' }
}
async function leave() {
  busy.value = true
  await c.logout()
  busy.value = false
}
const field = 'w-full rounded-md border-2 border-[#6b431a] bg-[#fff6dd] px-3 py-2 font-bold text-[#2c1c0a] outline-none focus:border-[#c0862a]'
</script>
<template>
  <Janela title="Conta" @close="g.page = null">
    <div v-if="fresh" class="papel flex flex-col items-center gap-3 p-4 text-center">
      <h3 class="text-[1.2rem]">Guarde este código</h3>
      <p class="m-0 text-[1.05rem]">Se você esquecer a senha, só ele recupera a conta de {{ c.meta?.nick }}. Ele não será mostrado de novo.</p>
      <b class="num select-all rounded-md bg-[#2c1c0a] px-4 py-2 text-[1.35rem] tracking-wider text-[#ffe9b0] portrait:text-[1.05rem]" data-teste="codigo">{{ fresh }}</b>
      <div class="flex flex-wrap justify-center gap-4 pb-1"><button class="btn btn-azul btn-peq" @click="copy()">{{ copied ? 'Copiado' : 'Copiar' }}</button><button class="btn btn-verde btn-peq" data-teste="guardei" @click="fresh = ''">Já guardei</button></div>
    </div>
    <div v-else-if="logged" class="flex flex-col gap-4">
      <section class="papel p-4"><h3 class="text-[1.3rem]" data-teste="apelido">{{ c.meta!.nick }}</h3>
        <p class="m-0 mt-1 text-[1.05rem]" role="status" data-teste="situacao">{{ label }}</p>
        <p v-if="c.meta!.sent" class="num m-0 mt-1 text-[.95rem]">Último envio: {{ new Date(c.meta!.sent).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) }}</p>
        <p class="m-0 mt-2 text-[.98rem]">Entre com o mesmo apelido em outro aparelho para continuar de onde parou: pontos, árvore, itens, conquistas e a partida em andamento.</p>
        <div class="mt-3 flex flex-wrap gap-4 px-1 pb-1.5"><button class="btn btn-verde btn-peq" :disabled="c.status === 'enviando'" @click="c.sync()"><Roda v-if="c.status === 'enviando'" size="1.2rem" /><GIcon v-else name="cloud-upload" size="1.2rem" />Sincronizar agora</button><button class="btn btn-peq" :disabled="busy" data-teste="sair-conta" @click="leave()">Sair da conta</button><button class="btn btn-rubro btn-peq" @click="erase = !erase; err = ''">Apagar conta</button></div>
      </section>
      <form v-if="erase" class="papel flex flex-col gap-2 p-4" @submit.prevent="remove()"><b>Apagar a conta remove a cópia na nuvem para sempre. O progresso deste aparelho continua aqui.</b><input type="text" autocomplete="username" :value="c.meta!.nick" class="hidden"><input v-model="pass" type="password" autocomplete="current-password" placeholder="Sua senha" aria-label="Sua senha" :class="field" style="font-size: max(16px, 1.05rem)"><p v-if="err" class="m-0 font-bold text-[#9c2417]" role="alert">{{ err }}</p><button class="btn btn-rubro btn-peq self-start" :disabled="busy || !pass">Apagar de vez</button></form>
    </div>
    <form v-else class="papel mx-auto flex max-w-[30rem] flex-col gap-3 p-4" @submit.prevent="go()">
      <p v-if="c.status === 'expirou'" class="m-0 font-bold text-[#9c2417]">Sua sessão terminou. Entre de novo para voltar a sincronizar; nada se perdeu neste aparelho.</p>
      <div v-if="mode !== 'recuperar'" class="flex gap-3 px-1"><button v-for="m in M" :key="m[0]" type="button" class="btn btn-peq flex-1" :class="mode === m[0] && 'btn-ouro ligado'" :aria-pressed="mode === m[0]" :data-teste="`modo-${m[0]}`" @click="to(m[0])">{{ m[1] }}</button></div>
      <p class="m-0 text-[1rem] leading-tight">{{ mode === 'criar' ? 'Escolha um apelido e uma senha. Não pedimos e-mail.' : mode === 'entrar' ? 'A conta guarda seu progresso e leva para outros aparelhos. É opcional: o jogo funciona sem ela.' : 'Informe o código recebido ao criar a conta e escolha uma senha nova.' }}</p>
      <label class="font-bold">Apelido<input v-model.trim="nick" type="text" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="16" required :class="field" style="font-size: max(16px, 1.05rem)" data-teste="campo-apelido"></label>
      <label v-if="mode === 'recuperar'" class="font-bold">Código de recuperação<input v-model.trim="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40" required :class="field" style="font-size: max(16px, 1.05rem)" data-teste="campo-codigo"></label>
      <label class="font-bold">{{ mode === 'recuperar' ? 'Senha nova' : 'Senha' }}<input v-model="pass" :type="show ? 'text' : 'password'" name="password" :autocomplete="mode === 'entrar' ? 'current-password' : 'new-password'" :minlength="mode === 'entrar' ? undefined : 8" maxlength="200" required :class="field" style="font-size: max(16px, 1.05rem)" data-teste="campo-senha"></label>
      <label class="flex items-center gap-2 text-[.98rem]"><input v-model="show" type="checkbox" class="size-5 accent-[#4c7a2c]">Mostrar a senha</label>
      <p v-if="err" class="m-0 font-bold text-[#9c2417]" role="alert" data-teste="erro-conta">{{ err }}</p>
      <div class="flex flex-wrap items-center gap-4 px-1 pb-1"><button class="btn btn-verde" :disabled="busy" data-teste="enviar-conta"><Roda v-if="busy" />{{ busy ? 'Aguarde...' : mode === 'criar' ? 'Criar conta' : mode === 'entrar' ? 'Entrar' : 'Trocar a senha' }}</button><button type="button" class="min-h-[2.6rem] border-0 bg-transparent font-bold text-[#5a3208] underline" data-teste="esqueci" @click="to(mode === 'recuperar' ? 'entrar' : 'recuperar')">{{ mode === 'recuperar' ? 'Voltar' : 'Esqueci a senha' }}</button></div>
    </form>
  </Janela>
</template>
