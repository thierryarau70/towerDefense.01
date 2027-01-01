<script setup lang="ts">
import { SPECS } from '~/game/data/specs'
import { HEROES } from '~/game/data/heroes'
import { CONFLICTS, EVO_CARDS, EVO_NEED, RARITIES, RARITY_ORDER, capOf, isSupreme, SPEC_CARDS, SUPREME, SYNERGIES, TAGS, tagsOf, UPGRADE_MAP, UPGRADES, type CardTag, type UpgradeDef } from '~/game/data/upgrades'
const g = useGameStore()
const close = () => { if (g.screen === 'jogo') g.closePanel(); else g.page = null }
const w = computed(() => { void g.rev; return g.screen === 'jogo' ? g.engine?.world ?? null : null })
const have = (id: string) => w.value?.cards[id] ?? 0
const tab = ref<CardTag | 'combos' | 'evo' | 'caminho'>(w.value && Object.keys(w.value.cards).length ? 'combos' : 'golpe')
const tabs = [...Object.entries(TAGS).map(([id, t]) => ({ id, ...t })), { id: 'combos', name: 'Combinações', icon: 'chain-lightning' }, { id: 'evo', name: 'Evoluções', icon: 'laurel-crown' }, { id: 'caminho', name: 'Dos caminhos', icon: 'visored-helm' }]
const list = computed(() => {
  const l = tab.value === 'evo' ? [...EVO_CARDS] : tab.value === 'caminho' ? [...SPEC_CARDS] : UPGRADES.filter(c => tagsOf(c).includes(tab.value as CardTag))
  return tab.value === 'evo' || tab.value === 'caminho' ? l : l.sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity))
})
const who = (c: UpgradeDef) => c.spec ? SPECS[c.spec].name : c.evo ? `Com ${EVO_NEED} de ${UPGRADE_MAP[c.evo]!.name}` : c.classes ? c.classes.map(x => HEROES[x].name).join(' e ') : ''
/** combinações: as que você pode fechar com uma carta vêm primeiro */
const combos = computed(() => SYNERGIES.map(s => ({ s, n: s.needs.filter(have).length })).sort((a, b) => at(a) - at(b)))
/** a partida atual não oferece cartas de outro herói */
const shut = (s: { needs: string[] }) => !!w.value && s.needs.some(n => { const c = UPGRADE_MAP[n]!; return !!c.classes && !c.classes.includes(w.value!.hero.cls) })
const at = (x: { s: { needs: string[] }; n: number }) => (shut(x.s) ? 3 : x.n === 1 ? 0 : x.n === 2 ? 1 : 2)
const links = (id: string) => [...SYNERGIES.filter(s => s.needs.includes(id)).map(s => `Com ${UPGRADE_MAP[s.needs.find(n => n !== id)!]!.name}: ${s.name}`), ...CONFLICTS.filter(c => c[0] === id || c[1] === id).slice(0, 2).map(c => `Briga com ${UPGRADE_MAP[c[0] === id ? c[1] : c[0]]!.name}`)]
</script>
<template>
  <Janela title="Cartas" wide @close="close()">
    <template #top><div class="mb-2.5 flex flex-wrap justify-center gap-2" role="tablist"><button v-for="t in tabs" :key="t.id" class="btn btn-peq !min-h-[2.4rem] !px-2 text-[.84rem]" :class="tab === t.id && 'btn-ouro'" role="tab" :aria-selected="tab === t.id" :data-teste="`cartas-${t.id}`" @click="tab = t.id as typeof tab; g.click()"><GIcon :name="t.icon" size="1.2rem" />{{ t.name }}</button></div></template>
    <ul v-if="tab === 'combos'" class="m-0 grid list-none gap-2 p-0 md:grid-cols-2 landscape:grid-cols-2">
      <li v-for="{ s, n } in combos" :key="s.id" class="papel flex items-center gap-3 p-2.5" :class="w && !n && 'opacity-70'"><GIcon :name="s.icon" size="2.6rem" class="shrink-0" />
        <div class="min-w-0 leading-tight"><b class="titulo text-[1.05rem]">{{ s.name }}</b><div>{{ s.desc }}</div><div class="mt-1 flex flex-wrap gap-x-3 text-[.92rem] font-bold"><span v-for="c in s.needs" :key="c" class="flex items-center gap-1" :class="w ? have(c) ? 'text-bom-papel' : n ? 'text-ruim-papel' : '' : ''"><GIcon :name="UPGRADE_MAP[c]!.icon" size="1.1rem" />{{ UPGRADE_MAP[c]!.name }}</span><span v-if="w && n === 2" class="text-bom-papel">Ativa</span><span v-else-if="w && shut(s)">Só com outro herói</span><span v-else-if="w && n === 1" class="text-roxo-papel">Falta uma</span></div></div></li>
    </ul>
    <p v-if="tab !== 'combos' && tab !== 'evo'" class="papel m-0 mb-2 p-2.5 leading-tight" data-teste="regra-aprimorada"><b>Carta Aprimorada:</b> com {{ SUPREME.need }} cópias da mesma carta, o efeito fica 50% mais forte e você ganha +{{ SUPREME.mods.dmgPct }}% de dano e +{{ SUPREME.mods.hpPct }}% de vida. As que dão recompensa na hora passam a valer em dobro. Cartas de uma cópia só não evoluem assim.</p>
    <ul v-if="tab !== 'combos'" class="m-0 grid list-none gap-2 p-0 md:grid-cols-2 landscape:grid-cols-2 lg:grid-cols-3">
      <li v-for="c in list" :key="c.id" class="papel flex gap-2.5 p-2.5"><span class="grid size-[3.2rem] shrink-0 place-items-center rounded-full text-ouro-claro" :style="{ background: `radial-gradient(circle at 40% 30%, ${RARITIES[c.rarity].color}, #241a10 85%)`, boxShadow: '0 0 0 .12rem var(--color-ouro-fundo)' }"><GIcon :name="c.icon" size="64%" /></span>
        <div class="min-w-0 leading-tight"><b class="titulo text-[1.02rem]">{{ c.name }}</b><div>{{ c.desc }}</div><div class="mt-1 text-[.86rem]"><b :style="{ color: `color-mix(in srgb, ${RARITIES[c.rarity].color}, #2a1505 48%)` }">{{ RARITIES[c.rarity].name }}</b><template v-if="who(c)">, {{ who(c) }}</template>. <template v-if="isSupreme(c, have(c.id))"><b class="text-roxo-papel">Aprimorada</b>, com {{ have(c.id) }} cópias</template><template v-else>{{ have(c.id) ? `Você tem ${have(c.id)} de ${capOf(c)}` : `Até ${capOf(c)}` }}</template>.</div><div v-for="l in links(c.id)" :key="l" class="text-[.86rem]" :class="l.startsWith('Com') ? 'text-roxo-papel' : 'text-ruim-papel'">{{ l }}</div></div></li>
    </ul>
  </Janela>
</template>
