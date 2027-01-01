<script setup lang="ts">
import type { Item } from '~/game/data/equipment'
import { MATERIALS, type MatId, type Mats } from '~/game/data/materials'
import { FORGE_NEEDS, RUNE_COST, RUNES, SOCKETS, type RuneId } from '~/game/data/runes'
import type { Cost } from '~/game/data/types'
import { RARITIES, RARITY_ORDER } from '~/game/data/upgrades'
import { carveRune, crownCost, crownItem, fuseCost, fuseFodder, fuseItem, hasMats, pullRune, refineCost, refineItem, reforgeCost, reforgeItem, setRune } from '~/game/systems/ForgeSystem'
import { FORGE_MAX, forgeCost, forgeItem } from '~/game/systems/LootSystem'
const g = useGameStore()
const w = () => g.engine!.world!
const MATS = Object.keys(MATERIALS) as MatId[]
const ALL = Object.keys(RUNES) as RuneId[]
const st = computed(() => {
  void g.rev
  const x = w()
  return { lv: x.bestLevel('ferreiro'), n: x.wave.n, worn: Object.values(x.equipped) as Item[], bag: [...x.bag].sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || b.ilvl - a.ilvl), mats: { ...x.mats }, runes: { ...x.runes } }
})
const sel = ref<string | null>(null)
const it = computed(() => [...st.value.worn, ...st.value.bag].find(i => i.uid === sel.value) ?? st.value.worn[0] ?? st.value.bag[0] ?? null)
interface Job { id: string; name: string; text: string; c: { res: Cost; mats: Mats }; no: string; go: () => string | null; ok: string }
/** Serviços para o item escolhido, cada um com custo e o motivo quando não dá. */
const jobs = computed<Job[]>(() => {
  const i = it.value
  const s = st.value
  if (!i) return []
  const x = w()
  const lack = (k: keyof typeof FORGE_NEEDS) => (s.lv < FORGE_NEEDS[k] ? `Ferreiro nível ${FORGE_NEEDS[k]}` : '')
  const r = RARITY_ORDER.indexOf(i.rarity)
  const food = fuseFodder(x, i)
  const up = RARITY_ORDER[r + 1]
  return [
    { id: 'aprimorar', name: `Aprimorar para +${i.plus + 1}`, text: 'Todos os atributos sobem 12%.', c: { res: forgeCost(i), mats: {} }, no: !s.lv ? 'Construa um Ferreiro' : i.plus >= FORGE_MAX(s.lv) ? 'Evolua o Ferreiro' : '', go: () => forgeItem(x, i.uid), ok: 'Item aprimorado' },
    { id: 'refinar', name: 'Refinar', text: `Leva o item do nível ${i.ilvl} ao ${Math.max(i.ilvl, s.n)}, com os mesmos atributos.`, c: refineCost(x, i), no: lack('refinar') || (i.ilvl >= s.n ? 'Já está no nível da wave' : ''), go: () => refineItem(x, i.uid), ok: 'Item refinado' },
    { id: 'reforjar', name: 'Reforjar', text: 'Sorteia de novo os atributos secundários.', c: reforgeCost(i), no: lack('reforjar') || (i.unique ? 'Peça única' : !r ? 'Comum não tem secundários' : ''), go: () => reforgeItem(x, i.uid), ok: 'Atributos refeitos' },
    { id: 'fundir', name: up && r < 4 ? `Fundir em ${RARITIES[up].name.toLowerCase()}` : 'Fundir', text: r >= 4 || i.unique ? 'Três itens iguais em raridade viram um da raridade seguinte.' : food.length === 2 ? `Consome ${food[0]!.name} e ${food[1]!.name}.` : `Precisa de mais dois itens ${RARITIES[i.rarity].name.toLowerCase()}s, sem trava nem estrela, na mochila.`, c: fuseCost(i), no: lack('fundir') || (i.unique ? 'Peça única' : r >= 4 ? 'Vai só até lendário' : food.length < 2 ? 'Faltam itens iguais' : ''), go: () => fuseItem(x, i.uid), ok: 'Itens fundidos' },
    { id: 'coroar', name: 'Coroar', text: 'O fragmento da coroa de Aetherion torna o item mítico.', c: crownCost(i), no: lack('coroar') || (i.rarity === 'mitico' ? 'Já é mítico' : ''), go: () => crownItem(x, i.uid), ok: 'O item agora é mítico' },
  ]
})
const pick = ref(false)
const slots = computed(() => (it.value ? SOCKETS[it.value.rarity] : 0))
const full = computed(() => (it.value?.runes?.length ?? 0) >= slots.value)
</script>
<template>
  <div>
    <div class="cova mb-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-1 p-2"><span v-for="m in MATS" :key="m" v-dica="{ title: MATERIALS[m].name, text: MATERIALS[m].desc }" class="num flex items-center gap-1.5" tabindex="0"><GIcon :name="MATERIALS[m].icon" size="1.5rem" :style="{ color: MATERIALS[m].color }" />{{ st.mats[m] ?? 0 }}<span class="text-[.86rem] text-areia">{{ MATERIALS[m].name }}</span></span></div>
    <p v-if="!it" class="papel m-0 p-4 text-center">Você ainda não tem nenhum item. Chefes, elites, baús e acampamentos deixam equipamentos.</p>
    <div v-else class="grid gap-3 md:grid-cols-[15rem_16rem_1fr] landscape:grid-cols-[13rem_15rem_1fr]">
      <div class="cova self-start p-2.5">
        <template v-for="l in ([['Equipados', st.worn], ['Mochila', st.bag]] as const)" :key="l[0]"><template v-if="l[1].length"><h3 class="mb-1.5 mt-1 text-[.95rem] text-areia">{{ l[0] }}</h3><div class="mb-2 grid grid-cols-[repeat(auto-fill,minmax(3.2rem,1fr))] gap-2"><ItemTile v-for="i in l[1]" :key="i.uid" :it="i" :on="it.uid === i.uid" data-teste="forja-item" @click="sel = i.uid" /></div></template></template>
      </div>
      <ItemInfo :it="it" class="self-start" />
      <div class="flex min-w-0 flex-col gap-2.5">
        <div v-for="j in jobs" :key="j.id" class="papel flex flex-wrap items-center gap-x-3 gap-y-1.5 p-2.5">
          <div class="min-w-[11rem] flex-1 leading-tight"><b class="text-[1.05rem]">{{ j.name }}</b><div class="text-[.9rem]">{{ j.text }}</div></div>
          <button class="btn btn-peq btn-ouro flex-col !gap-0" :data-teste="`forja-${j.id}`" :disabled="!!j.no || !hasMats(w(), j.c.mats)" @click="g.act(j.go, j.ok)">
            <span v-if="j.no">{{ j.no }}</span>
            <template v-else><CostTag :cost="j.c.res" :have="g.hud!.res" /><span v-if="Object.keys(j.c.mats).length" class="num flex gap-2 text-[.86rem]"><span v-for="m in (Object.keys(j.c.mats) as MatId[])" :key="m" class="flex items-center gap-0.5" :class="(st.mats[m] ?? 0) < j.c.mats[m]! && 'text-[#8e1414]'"><GIcon :name="MATERIALS[m].icon" size="1.1rem" />{{ j.c.mats[m] }}</span></span></template>
          </button>
        </div>
        <div class="papel p-2.5"><b class="text-[1.05rem]">Runas</b>
          <p v-if="st.lv < FORGE_NEEDS.runas" class="m-0 text-[.92rem]">O Ferreiro de nível {{ FORGE_NEEDS.runas }} grava e encaixa runas.</p>
          <template v-else>
            <p v-if="!slots" class="m-0 text-[.9rem]">Só itens raros ou melhores têm encaixe.</p>
            <div v-else class="my-1.5 flex flex-wrap gap-2"><template v-for="n in slots" :key="n"><button v-if="it.runes?.[n - 1]" class="btn btn-peq" :title="RUNES[it.runes[n - 1]!].text" @click="g.act(() => pullRune(w(), it!.uid, n - 1))"><GIcon :name="RUNES[it.runes[n - 1]!].icon" :style="{ color: RUNES[it.runes[n - 1]!].color }" />Tirar</button><span v-else class="grid min-h-[2.6rem] place-items-center rounded-md border border-dashed border-ouro-fundo px-3 text-[.88rem]">Encaixe vazio</span></template></div>
            <div v-if="ALL.some(r => st.runes[r])" class="flex flex-wrap gap-3 px-1"><button v-for="r in ALL.filter(x => st.runes[x])" :key="r" class="btn btn-peq" :disabled="full" :title="RUNES[r].text" :data-teste="`runa-${r}`" @click="g.act(() => setRune(w(), it!.uid, r))"><GIcon :name="RUNES[r].icon" :style="{ color: RUNES[r].color }" />{{ RUNES[r].name.split(' ')[2] }} ({{ st.runes[r] }})</button></div>
            <button class="btn btn-peq ml-1 mt-3" data-teste="gravar" :aria-expanded="pick" @click="pick = !pick">Gravar runa: {{ RUNE_COST.insignia }} insígnia e {{ RUNE_COST.po }} de pó</button>
            <div v-if="pick" class="mt-3 grid gap-3 px-1 lg:grid-cols-2"><button v-for="r in ALL" :key="r" class="btn btn-peq !justify-start text-left" :disabled="!hasMats(w(), RUNE_COST)" :data-teste="`gravar-${r}`" @click="g.act(() => carveRune(w(), r), `${RUNES[r].name} gravada`)"><GIcon :name="RUNES[r].icon" size="1.5rem" class="shrink-0" :style="{ color: RUNES[r].color }" /><span class="min-w-0 leading-tight">{{ RUNES[r].name }}<small class="block">{{ RUNES[r].text }}</small></span></button></div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
