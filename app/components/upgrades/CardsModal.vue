<script setup lang="ts">
import { RARITIES, SYNERGIES, capOf, isSupreme, SUPREME, UPGRADE_MAP, type UpgradeDef } from '~/game/data/upgrades'
import { BOSSES } from '~/game/data/enemies'
import { BALANCE } from '~/game/data/balance'
import { autoPick, cardPool, conflictsOf, rerollCost, suits } from '~/game/systems/ProgressionSystem'
import { cardBond } from '~/game/systems/JourneySystem'
const g = useGameStore()
const a = useAccountStore()
const w = () => g.engine!.world!
const cost = computed(() => { void g.hud; return rerollCost(w()) })
const owned = (id: string) => w().cards[id] ?? 0
/** avisa quando a carta completa ou prepara uma combinação */
const syn = (c: UpgradeDef) => {
  const s = SYNERGIES.find(x => x.needs.includes(c.id) && !w().synergies.has(x.id) && x.needs.some(n => n !== c.id && owned(n)))
  return s ? `Combina com ${UPGRADE_MAP[s.needs.find(n => n !== c.id)!]!.name}: ${s.name}` : ''
}
/** esta cópia torna a carta Aprimorada */
const crown = (c: UpgradeDef) => owned(c.id) + 1 === SUPREME.need && isSupreme(c, SUPREME.need)
/** já passou do limite do efeito: a cópia vale o bônus fixo e conta para a Aprimorada */
const spare = (c: UpgradeDef) => owned(c.id) >= c.max && !isSupreme(c, owned(c.id) + 1)
const clash = (c: UpgradeDef) => conflictsOf(w(), c.id)[0]
const foe = computed(() => (g.spoil ? BOSSES[g.spoil] : null))
const evo = computed(() => { const b = g.cards?.[0]?.evo; return b ? UPGRADE_MAP[b]! : null })
/** sem outra carta para mostrar, só resta escolher um ramo */
const other = computed(() => { void g.cards; return cardPool(w()).length > 0 })
/** combinações a uma carta de distância, que não estão entre as três da mesa */
const near = computed(() => SYNERGIES.filter(s => !w().synergies.has(s.id) && s.needs.filter(owned).length === 1 && !g.cards?.some(c => s.needs.includes(c.id))).filter((s) => { const c = UPGRADE_MAP[s.needs.find(n => !owned(n))!]!; return owned(c.id) < capOf(c) && suits(w(), c) }).slice(0, 3).map(s => ({ s, c: UPGRADE_MAP[s.needs.find(n => !owned(n))!]! })))
const ready = ref(false)
const gone = ref('')
let t = 0
/* sem escolha em dez segundos, a melhor carta sai sozinha; conta pelo relógio para valer também com a janela em segundo plano */
const best = computed(() => autoPick(w(), g.cards ?? []))
const left = ref<number>(BALANCE.autoCard)
let end = 0
const rewind = () => { end = Date.now() + BALANCE.autoCard * 1000; left.value = BALANCE.autoCard }
const clock = window.setInterval(() => {
  if (!a.settings.autoCard || gone.value || !g.cards?.length) return
  left.value = Math.max(0, Math.ceil((end - Date.now()) / 1000))
  if (end <= Date.now() && best.value) choose(best.value.id)
}, 200)
const auto = computed({ get: () => a.settings.autoCard, set: (v: boolean) => { a.settings.autoCard = v; rewind(); void a.saveSettings() } })
watch(() => g.cards, () => {
  // meio segundo de guarda: quem está apertando o ataque não escolhe carta sem querer
  ready.value = false
  gone.value = ''
  rewind()
  clearTimeout(t)
  t = window.setTimeout(() => { ready.value = true }, 450)
}, { immediate: true })
function choose(id: string) {
  if (!ready.value || gone.value) return
  gone.value = id
  setTimeout(() => g.pick(id), 260)
}
function key(e: KeyboardEvent) {
  const i = ['1', '2', '3'].indexOf(e.key)
  if (i >= 0 && g.cards?.[i]) choose(g.cards[i]!.id)
}
onMounted(() => window.addEventListener('keydown', key))
onBeforeUnmount(() => { window.removeEventListener('keydown', key); clearTimeout(t); clearInterval(clock) })
</script>
<template>
  <div class="vinheta pointer-events-auto absolute inset-0 flex flex-col items-center justify-center gap-4 p-4 landscape:gap-3 portrait:gap-2 portrait:p-2" role="dialog" aria-label="Escolha uma melhoria">
    <div class="text-center"><h2 class="dourado text-[2.3rem] leading-none">{{ foe ? `Espólio de ${foe.name}` : evo ? 'Evolução' : `Nível ${g.hud?.hero.level}` }}</h2><p class="m-0 text-[1.1rem] text-areia portrait:text-[1rem]">{{ foe ? 'O poder do chefe agora é seu. Escolha uma carta: ela não gasta nível.' : evo ? `${evo.name} está pronta para evoluir. Siga um dos três ramos.` : 'Escolha uma melhoria para esta partida' }}</p></div>
    <div class="flex max-w-full items-stretch justify-center gap-5 portrait:flex-col portrait:gap-2.5">
      <button v-for="(c, i) in g.cards ?? []" :key="c.id + i" class="group relative flex w-[16rem] flex-col items-center overflow-hidden rounded-xl border-0 p-3 pb-4 text-center transition-all duration-200 portrait:w-[23rem] portrait:p-2 portrait:pb-2.5 portrait:max-w-[92vw]" data-teste="carta"
        :class="[gone && gone !== c.id ? 'scale-90 opacity-0' : gone === c.id ? 'scale-110' : 'hover:-translate-y-2 active:scale-95', ready ? '' : 'pointer-events-none']"
        :style="{ animation: `surge .45s ${i * 0.09}s both`, background: `linear-gradient(#0000, #0008), radial-gradient(circle at 50% 24%, ${RARITIES[c.rarity].color}77, transparent 58%), var(--madeira)`, boxShadow: `0 0 0 .2rem ${RARITIES[c.rarity].color}, 0 0 0 .36rem #1a0f06, 0 0 2.2rem -.2rem ${RARITIES[c.rarity].color}, inset 0 0 1.6rem #000a` }" @click="choose(c.id)">
        <span v-if="['epico', 'lendario', 'mitico'].includes(c.rarity)" class="pointer-events-none absolute -left-1/2 top-0 h-full w-1/3 animate-[brilho_2.4s_infinite]" style="background: linear-gradient(90deg, transparent, #fff5, transparent)" />
        <span class="text-[.9rem] font-extrabold" :style="{ color: RARITIES[c.rarity].color }">{{ RARITIES[c.rarity].name }}<span v-if="c.classes" class="ml-1.5 text-ouro-claro">de {{ w().hero.def.name }}</span></span>
        <span class="my-2 grid size-[6rem] place-items-center rounded-full portrait:my-1 portrait:size-[3.6rem]" :style="{ background: `radial-gradient(circle at 40% 30%, ${RARITIES[c.rarity].color}, #120c07 80%)`, boxShadow: '0 0 0 .16rem var(--color-ouro), 0 0 0 .26rem #1a0f06' }"><GIcon :name="c.icon" size="68%" class="drop-shadow-[0_.15rem_.15rem_#000]" /></span>
        <h3 class="text-[1.25rem] leading-tight text-ouro-claro">{{ c.name }}</h3>
        <span class="papel mt-2 flex w-full flex-1 flex-col items-center justify-center gap-1 px-2 py-2.5 text-[1.05rem] font-bold leading-tight portrait:py-1.5"><span v-if="crown(c)" class="text-roxo-papel" data-teste="vira-aprimorada">Vira Aprimorada: {{ c.instant && !c.effect && !c.mods ? 'vale em dobro' : 'efeito 50% mais forte' }}, +{{ SUPREME.mods.dmgPct }}% de dano e +{{ SUPREME.mods.hpPct }}% de vida</span><template v-else-if="spare(c)">+1% de dano e +1% de vida. Falta{{ SUPREME.need - owned(c.id) - 1 === 1 ? '' : 'm' }} {{ SUPREME.need - owned(c.id) - 1 }} depois desta para virar Aprimorada</template><template v-else>{{ c.desc }}</template><span v-if="syn(c)" class="text-[.88rem] text-roxo-papel">{{ syn(c) }}</span><span v-if="cardBond(w(), c.id)" class="text-[.88rem] text-roxo-papel" data-teste="carta-sinergia">{{ cardBond(w(), c.id) }}</span><span v-if="clash(c)" class="text-[.88rem] text-ruim-papel">Conflito com {{ clash(c)!.card.name }}: {{ clash(c)!.why }}</span></span>
        <span class="num mt-1.5 text-[.88rem] text-areia">{{ isSupreme(c, owned(c.id)) ? 'Aprimorada' : owned(c.id) ? `Você tem ${owned(c.id)}${isSupreme(c, SUPREME.need) ? ` de ${SUPREME.need}` : ''}` : 'Nova' }}<span class="tecla ml-2">{{ i + 1 }}</span></span>
      </button>
    </div>
    <label class="flex min-h-[2.4rem] cursor-pointer items-center gap-2.5 text-[1.02rem] text-osso"><input v-model="auto" type="checkbox" class="size-6 shrink-0 accent-musgo" data-teste="carta-sozinha"><span v-if="auto && best">{{ best.name }} será escolhida em <b class="num text-ouro-claro" data-teste="carta-tempo">{{ left }}</b> s</span><span v-else>Escolher sozinho após {{ BALANCE.autoCard }} s</span></label>
    <p v-if="near.length && !evo" class="m-0 flex flex-wrap justify-center gap-x-5 text-[.95rem] text-areia baixo:hidden portrait:hidden"><span v-for="n in near" :key="n.s.id" class="flex items-center gap-1"><GIcon :name="n.c.icon" size="1.2rem" />{{ n.c.name }} abre {{ n.s.name }}</span></p>
    <button v-if="evo" v-show="other" class="btn" data-teste="sem-evoluir" @click="g.reroll()"><GIcon name="card-random" />Agora não: ver outras cartas</button>
    <button v-else class="btn" :disabled="g.rerolls <= 0 || g.hud!.res.gold < cost" @click="g.reroll()"><GIcon name="card-random" />Trocar cartas ({{ g.rerolls }})<CostTag :cost="{ gold: cost }" :have="g.hud!.res" /></button>
  </div>
</template>
