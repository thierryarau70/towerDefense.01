<script setup lang="ts">
import { EQUIP_SLOTS, type EquipSlot, type Item } from '~/game/data/equipment'
import type { ClassId } from '~/game/data/types'
import { RARITY_ORDER } from '~/game/data/upgrades'
import { SETS, type SetId, type SlotKind } from '~/game/data/equipment'
import type { SpecId } from '~/game/data/specs'
const p = defineProps<{ equipped: Partial<Record<EquipSlot, Item>>; bag: Item[]; limit: number; cls: ClassId; level: number; spec?: SpecId | null; evos?: string[]; verb: string; unit: string; value: (it: Item) => number; dust?: (uids: string[]) => number }>()
const emit = defineEmits<{ sell: [uids: string[]]; melt: [uids: string[]]; mark: [it: Item, k: 'fav' | 'lock']; helm: [] }>()
defineSlots<{ tools(): unknown; actions(p: { it: Item; slot: EquipSlot | null; to: EquipSlot | null; clear: () => void }): unknown; hint(): unknown }>()
const sel = ref<string | null>(null)
const cur = computed(() => {
  for (const s of EQUIP_SLOTS) if (p.equipped[s.id]?.uid === sel.value) return { it: p.equipped[s.id]!, slot: s.id as EquipSlot | null }
  const it = p.bag.find(b => b.uid === sel.value)
  return it ? { it, slot: null } : null
})
/* onde o item entraria: o espaço vazio, ou o anel escolhido */
const ring = ref<'anel1' | 'anel2'>('anel1')
const to = computed<EquipSlot | null>(() => {
  if (!cur.value || cur.value.slot) return null
  const slots = EQUIP_SLOTS.filter(s => s.kind === cur.value!.it.kind)
  return (slots.find(s => !p.equipped[s.id]) ?? slots.find(s => s.id === ring.value) ?? slots[0]!).id
})
const vs = computed(() => (to.value ? p.equipped[to.value] ?? null : null))
const twoRings = computed(() => cur.value && !cur.value.slot && cur.value.it.kind === 'anel' && p.equipped.anel1 && p.equipped.anel2)
/* filtro e ordem da mochila */
const kind = ref<SlotKind | SetId | 'todos' | 'favoritos'>('todos')
const order = ref<'raridade' | 'nivel' | 'recente' | 'valor'>('raridade')
const KINDS = [...new Map(EQUIP_SLOTS.map(s => [s.kind, s.kind === 'anel' ? 'Anéis' : s.kind === 'arma' ? 'Armas' : s.kind === 'escudo' ? 'Escudos' : s.name])).entries()]
const rk = (i: Item) => RARITY_ORDER.indexOf(i.rarity)
const sorted = computed(() => {
  const at = new Map(p.bag.map((i, n) => [i.uid, n]))
  const by = { raridade: (a: Item, b: Item) => rk(b) - rk(a) || b.ilvl - a.ilvl, nivel: (a: Item, b: Item) => b.ilvl - a.ilvl || rk(b) - rk(a), recente: (a: Item, b: Item) => at.get(b.uid)! - at.get(a.uid)!, valor: (a: Item, b: Item) => p.value(b) - p.value(a) }[order.value]
  return p.bag.filter(i => kind.value === 'todos' || (kind.value === 'favoritos' ? i.fav : i.kind === kind.value || i.set === kind.value)).sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || by(a, b))
})
const free = computed(() => p.bag.filter(i => !i.lock))
const setCount = computed(() => Object.values(p.equipped).filter(i => i?.set && i.set === cur.value?.it.set).length)
/* venda em lote: tudo, ou só o que é comum e incomum */
const bulk = ref(false)
const lots = computed(() => {
  const low = free.value.filter(i => rk(i) < 2)
  const lot = (name: string, l: Item[]) => ({ name, uids: l.map(i => i.uid), sum: l.reduce((t, i) => t + p.value(i), 0) })
  return [lot('Todos', free.value), ...(low.length && low.length < free.value.length ? [lot('Só comuns e incomuns', low)] : [])]
})
function melt(uids: string[]) { bulk.value = false; sel.value = null; emit('melt', uids) }
function sell(uids: string[]) { bulk.value = false; sel.value = null; emit('sell', uids) }
const L = EQUIP_SLOTS.slice(0, 5)
const R = EQUIP_SLOTS.slice(5)
</script>
<template>
  <div class="grid gap-3 md:grid-cols-[19rem_1fr_17rem] landscape:grid-cols-[17rem_1fr_16rem] landscape:xl:grid-cols-[23rem_1fr_16rem]">
    <div class="cova flex gap-2 self-start p-2.5">
      <div class="flex w-[3.7rem] flex-col gap-2.5"><ItemTile v-for="s in L" :key="s.id" :it="equipped[s.id]" :empty="s.icon" :label="s.name" :on="!!equipped[s.id] && sel === equipped[s.id]!.uid" @click="sel = equipped[s.id]?.uid ?? null" /></div>
      <HeroPreview :cls="cls" :level="level" :spec="spec" :evos="evos" :equipped="equipped" :art="`/img/retratos/heroi-${cls}-${level >= 30 ? 4 : level >= 12 ? 2 : 0}.webp`" @helm="emit('helm')" />
      <div class="flex w-[3.7rem] flex-col gap-2.5"><ItemTile v-for="s in R" :key="s.id" :it="equipped[s.id]" :empty="s.icon" :label="s.name" :on="!!equipped[s.id] && sel === equipped[s.id]!.uid" @click="sel = equipped[s.id]?.uid ?? null" /></div>
    </div>
    <div class="cova p-2.5">
      <div class="mb-2 flex min-h-[2.4rem] items-center justify-between gap-3 px-0.5"><span class="num text-[.95rem] text-areia">Mochila {{ bag.length }} / {{ limit }}</span><button v-if="free.length > 1 && !bulk" class="btn btn-peq" data-teste="vender-todos" @click="bulk = true">{{ verb }} todos</button></div>
      <div v-if="bag.length > 1" class="mb-2.5 flex flex-wrap gap-2"><select v-model="kind" class="campo min-w-0 flex-1" aria-label="Mostrar"><option value="todos">Todos os tipos</option><option value="favoritos">Favoritos</option><optgroup label="Tipo"><option v-for="k in KINDS" :key="k[0]" :value="k[0]">{{ k[1] }}</option></optgroup><optgroup label="Conjunto"><option v-for="(s, id) in SETS" :key="id" :value="id">{{ s.name }}</option></optgroup></select><select v-model="order" class="campo min-w-0 flex-1" aria-label="Ordenar"><option value="raridade">Por raridade</option><option value="nivel">Por nível</option><option value="recente">Mais recentes</option><option value="valor">Por valor</option></select></div>
      <slot name="tools" />
      <div v-if="bulk && bag.length" class="papel mb-3 flex flex-col gap-3 p-3" role="alertdialog" :aria-label="`${verb} itens`">
        <p class="m-0">{{ verb }} os itens da mochila? O que está equipado ou travado fica com você.</p>
        <div class="flex flex-wrap gap-x-4 gap-y-3"><button v-for="l in lots" :key="l.name" class="btn btn-rubro !px-3 text-[.92rem]" data-teste="vender-lote" @click="sell(l.uids)">{{ l.name }} ({{ l.uids.length }}) por {{ fmt(l.sum) }} de {{ unit }}</button><button v-for="l in dust ? lots : []" :key="`d${l.name}`" class="btn !px-3 text-[.92rem]" @click="melt(l.uids)">Desmontar {{ l.name.toLowerCase() }}: {{ dust!(l.uids) }} de pó</button><button class="btn text-[.92rem]" @click="bulk = false">Cancelar</button></div>
      </div>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))] gap-2.5"><ItemTile v-for="i in sorted" :key="i.uid" :it="i" :on="sel === i.uid" data-teste="item" @click="sel = i.uid" /></div>
      <p v-if="!bag.length" class="px-2 py-6 text-center text-areia"><slot name="hint">Chefes, elites, baús e acampamentos deixam equipamentos.</slot></p>
      <p v-else-if="!sorted.length" class="px-2 py-6 text-center text-areia">Nada deste tipo na mochila.</p>
    </div>
    <div>
      <template v-if="cur"><ItemInfo :it="cur.it" :vs="vs" :slot-id="to" :equipped="equipped" :count="setCount" />
        <div class="mt-2 flex gap-2 px-1"><button class="btn btn-peq flex-1" :aria-pressed="!!cur.it.fav" data-teste="favorito" @click="emit('mark', cur.it, 'fav')"><GIcon name="round-star" :class="cur.it.fav ? 'text-ouro' : 'opacity-40'" />Favorito</button><button class="btn btn-peq flex-1" :aria-pressed="!!cur.it.lock" data-teste="travar" @click="emit('mark', cur.it, 'lock')"><GIcon name="padlock" :class="cur.it.lock ? 'text-ouro' : 'opacity-40'" />{{ cur.it.lock ? 'Travado' : 'Travar' }}</button></div>
        <div v-if="twoRings" class="mt-2 flex gap-2 px-1" role="group" aria-label="Trocar qual anel"><button v-for="r in (['anel1', 'anel2'] as const)" :key="r" class="btn btn-peq flex-1" :class="to === r && 'btn-ouro'" :aria-pressed="to === r" @click="ring = r">{{ r === 'anel1' ? 'Anel I' : 'Anel II' }}</button></div><div class="mt-3.5 flex flex-col gap-3.5 px-1.5 pb-2"><slot name="actions" :it="cur.it" :slot="cur.slot" :to="to" :clear="() => { sel = null }" /></div></template>
      <div v-else class="papel p-4 text-center">Toque em um item para ver os atributos e compará-lo com o que está equipado.</div>
    </div>
  </div>
</template>
