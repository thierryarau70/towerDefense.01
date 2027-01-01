<script setup lang="ts">
import { ACHIEVEMENTS } from '~/game/data/achievements'
import { RANKS } from '~/game/data/army'
import { CRESTS, crestOf } from '~/game/data/crests'
import { BOSSES, ENEMIES } from '~/game/data/enemies'
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import { CHAPTERS, DIFFS, MODES } from '~/game/data/modes'
import { TROOPS } from '~/game/data/troops'
import { RARITIES, UPGRADES } from '~/game/data/upgrades'
import { bucketOf, diffOf, modeOf } from '~/game/core/records'
import type { BossId, ClassId, EnemyId } from '~/game/data/types'
const g = useGameStore()
const a = useAccountStore()
const h = computed(() => a.account.hall)
const tabs = [{ id: 'trofeus', name: 'Troféus', icon: 'trophy-cup' }, { id: 'brasoes', name: 'Brasões', icon: 'checked-shield' }, { id: 'recordes', name: 'Recordes', icon: 'podium' }, { id: 'memorial', name: 'Memorial', icon: 'death-skull' }, { id: 'bestiario', name: 'Bestiário', icon: 'open-book' }, { id: 'colecoes', name: 'Coleções', icon: 'open-treasure-chest' }] as const
const tab = ref<typeof tabs[number]['id']>('trofeus')
const foes = computed(() => [...Object.values(BOSSES).map(b => ({ id: b.id, name: `${b.name}, ${b.title}`, n: h.value.foes[b.id] ?? 0, hint: b.tip ?? '', boss: true })), ...Object.values(ENEMIES).map(e => ({ id: e.id, name: e.name, n: h.value.foes[e.id] ?? 0, hint: `Vida ${e.hp}, dano ${e.dmg}, armadura ${e.armor}. Aparece da wave ${e.minWave} em diante.`, boss: false }))])
const fam = { humano: 'Humano', cavalaria: 'Cavalaria', magico: 'Mágico', monstro: 'Monstro', cerco: 'Cerco' }
const family = (id: string) => BOSSES[id as BossId] ? 'Chefe' : fam[ENEMIES[id as EnemyId].family]
const seen = computed(() => foes.value.filter(f => f.n).length)
const relics = computed(() => [...Object.values(MAPS).map(m => ({ id: m.id, land: m.land.id as string, name: m.land.relic.name, icon: m.land.relic.icon, where: m.name })), { id: 'coracao', land: 'coracao', name: 'Coração de Ignarys', icon: 'dragon-head', where: 'Derrube Ignarys' }])
const last = computed(() => ACHIEVEMENTS.filter(c => a.account.achievements.includes(c.id)).sort((x, y) => y.reward - x.reward).slice(0, 6))
const crest = computed(() => crestOf(a.account))
/** melhor de cada grupo, do modo principal para os outros; a versão atual das regras primeiro */
const bests = computed(() => {
  const seenB = new Set<string>()
  const o = Object.keys(MODES)
  return a.account.ranking.filter((r) => { const k = bucketOf(r); if (seenB.has(k)) return false; seenB.add(k); return true }).sort((x, y) => o.indexOf(modeOf(x)) - o.indexOf(modeOf(y)) || (x.chapter ?? 0) - (y.chapter ?? 0) || Object.keys(DIFFS).indexOf(diffOf(x)) - Object.keys(DIFFS).indexOf(diffOf(y)) || (y.ver ?? 1) - (x.ver ?? 1))
})
const heroes = computed(() => (Object.keys(HEROES) as ClassId[]).map(id => ({ id, d: HEROES[id], s: h.value.heroes[id] })))
function wear(id: string) { a.account.crest = id; void a.save(); g.click() }
const best = (r: { won?: boolean; time: number; wave: number }, rank: string) => r.won && rank === 'time' ? `Vitória em ${clock(r.time)}` : r.won ? `Vitória na wave ${r.wave}` : `Wave ${r.wave}`
</script>
<template>
  <Janela title="Salão dos Heróis" wide @close="g.page = null">
    <template #top>
      <nav class="rolagem-x mb-1 flex shrink-0 gap-1.5 px-1" role="tablist" aria-label="Seções do Salão"><button v-for="t in tabs" :key="t.id" role="tab" class="aba flex min-h-[2.7rem] shrink-0 items-center gap-1.5 !rounded-lg" :class="tab === t.id && 'ligado'" :aria-selected="tab === t.id" :data-teste="`salao-${t.id}`" @click="tab = t.id; g.click()"><GIcon :name="t.icon" size="1.3rem" />{{ t.name }}</button></nav>
    </template>

    <div v-if="tab === 'trofeus'" class="grid gap-3 pt-1 landscape:grid-cols-[17rem_1fr]">
      <section class="cova grid content-start justify-items-center gap-1 p-4 text-center"><GIcon :name="crest.icon" size="6.4rem" :style="{ color: crest.color }" /><b class="titulo text-[1.2rem]">{{ crest.name }}</b><span class="num text-areia">{{ a.account.stats.runs }} {{ a.account.stats.runs === 1 ? 'partida' : 'partidas' }}, {{ clock(a.account.stats.playTime) }} de batalha</span><template v-if="a.account.stats.bestWave"><span class="num titulo mt-1 text-[1.5rem] text-ouro">Wave {{ a.account.stats.bestWave }}</span><span class="text-areia">melhor defesa na Sobrevivência</span></template></section>
      <div class="grid content-start gap-3">
        <section class="papel p-3"><h3 class="mb-1.5 text-[1.1rem]">Campanha</h3><ol class="m-0 grid list-none gap-1 p-0"><li v-for="c in CHAPTERS" :key="c.n" class="flex min-h-[2rem] items-center gap-2"><b class="titulo w-5">{{ c.n }}</b><span class="flex-1" :class="!h.chapters[c.n] && 'opacity-60'">{{ c.name }}</span><GIcon v-for="d in h.chapters[c.n]" :key="d" :name="DIFFS[d].icon" size="1.3rem" :aria-label="DIFFS[d].name" /><span v-if="!h.chapters[c.n]" class="text-[.92rem] opacity-70">por vencer</span></li></ol></section>
        <section class="grid grid-cols-2 gap-2 landscape:grid-cols-4"><div v-for="q in heroes" :key="q.id" class="papel flex items-center gap-2 p-2" :class="!q.s && 'opacity-60'"><img :src="`/img/retratos/heroi-${q.id}-2.webp`" alt="" class="size-[3.6rem] object-contain" :class="!q.s && 'grayscale'"><span class="num min-w-0 leading-tight"><b class="titulo block text-[.98rem]">{{ q.d.name }}</b>{{ q.s ? `wave ${q.s.wave}` : 'sem partidas' }}<template v-if="q.s"><br>{{ fmt(q.s.kills) }} abates</template></span></div></section>
        <section><h3 class="mb-1.5 flex items-center justify-between text-[1.1rem] text-ouro">Maiores conquistas<button class="btn btn-peq" @click="g.page = 'conquistas'; g.click()">Ver todas</button></h3><p v-if="!last.length" class="m-0 text-areia">As conquistas aparecem aqui conforme você joga.</p><ul class="m-0 grid list-none gap-2 p-0 landscape:grid-cols-2"><li v-for="c in last" :key="c.id" class="cova flex items-center gap-2.5 p-2"><GIcon :name="c.icon" size="2rem" class="text-ouro" /><span class="leading-tight"><b>{{ c.name }}</b><br><small class="text-[.9rem] text-areia">{{ c.desc }}</small></span></li></ul></section>
      </div>
    </div>

    <ul v-else-if="tab === 'brasoes'" class="m-0 grid list-none grid-cols-2 gap-2.5 p-1 landscape:grid-cols-4">
      <li v-for="c in CRESTS" :key="c.id"><button class="papel flex h-full w-full flex-col items-center gap-1 border-0 p-3 text-center" :class="!c.ok(a.account) && 'opacity-65'" :disabled="!c.ok(a.account)" :aria-pressed="crest.id === c.id" :data-teste="`brasao-${c.id}`" :style="{ boxShadow: crest.id === c.id ? '0 0 0 .2rem var(--color-ouro)' : '' }" @click="wear(c.id)"><span class="grid size-[4.6rem] place-items-center rounded-full bg-[radial-gradient(circle_at_40%_30%,#3a4150,#14161b_85%)]" :style="{ color: c.ok(a.account) ? c.color : '#8a8374' }"><GIcon :name="c.icon" size="66%" /></span><b class="titulo leading-tight">{{ c.name }}</b><span class="text-[.93rem] leading-tight">{{ crest.id === c.id ? 'Em uso' : c.ok(a.account) ? 'Toque para usar' : c.how }}</span></button></li>
    </ul>

    <div v-else-if="tab === 'recordes'" class="p-1"><p v-if="!bests.length" class="papel m-0 p-6 text-center">O primeiro recorde de cada modo aparece aqui.</p>
      <ul class="m-0 grid list-none gap-2 p-0 landscape:grid-cols-2"><li v-for="r in bests" :key="bucketOf(r)" class="papel flex items-center gap-3 p-2"><GIcon :name="MODES[modeOf(r)].icon" size="2.1rem" class="shrink-0 text-madeira" /><div class="min-w-0 flex-1 leading-tight"><b class="titulo">{{ r.chapter ? `Capítulo ${r.chapter}` : MODES[modeOf(r)].name }}</b><div class="text-[.94rem]">{{ DIFFS[diffOf(r)].name }}, {{ HEROES[r.cls]?.name }}{{ (r.ver ?? 1) < 2 ? ', regras da 1.0' : '' }}</div></div><b class="num text-right">{{ best(r, MODES[modeOf(r)].rank) }}</b></li></ul>
      <button class="btn btn-peq mx-auto mt-4 flex" @click="g.page = 'ranking'; g.click()">Abrir o ranking completo</button></div>

    <div v-else-if="tab === 'memorial'" class="p-1"><p v-if="!h.fallen.length" class="papel m-0 p-6 text-center">Ninguém para lembrar ainda. Soldados de patente Veterano em diante entram aqui quando caem.</p>
      <ul class="m-0 grid list-none gap-2 p-0 landscape:grid-cols-2"><li v-for="(m, i) in h.fallen" :key="i" class="papel flex items-center gap-3 p-2"><div class="moldura size-[3.6rem] shrink-0 grayscale"><img :src="`/img/retratos/${m.d}.webp`" alt="" class="size-full object-cover"></div><span class="num leading-tight"><b class="titulo">{{ m.n }}</b><br>{{ RANKS[m.r]?.name }}, {{ TROOPS[m.d]?.name }}. {{ m.w }} waves, {{ m.k }} abates{{ m.b ? `, ${m.b} ${m.b === 1 ? 'chefe' : 'chefes'}` : '' }}.<br><span class="text-[.92rem]">Caiu na wave {{ m.wave }} ({{ m.by }}).</span></span></li></ul></div>

    <div v-else-if="tab === 'bestiario'" class="p-1"><Barra class="mb-3 h-5 text-[.86rem]" :v="seen" :max="foes.length" color="var(--color-ouro-velho)" :label="`${seen} de ${foes.length} conhecidos`" />
      <ul class="m-0 grid list-none gap-2 p-0 landscape:grid-cols-2"><li v-for="f in foes" :key="f.id" class="papel flex items-center gap-3 p-2" :class="!f.n && 'opacity-70'"><div class="moldura size-[4.2rem] shrink-0"><img :src="`/img/retratos/${f.id}.webp`" alt="" class="size-full object-cover" :class="!f.n && 'brightness-0'" loading="lazy"></div><div class="min-w-0 flex-1 leading-tight"><b class="titulo">{{ f.n ? f.name : f.boss ? 'Chefe desconhecido' : 'Ainda não visto' }}</b><div v-if="f.n" class="text-[.94rem]">{{ family(f.id) }}. {{ f.hint }}</div><div v-else class="text-[.94rem]">Derrube um para abrir a página.</div></div><b v-if="f.n" class="num flex items-center gap-1"><GIcon name="bloody-sword" size="1.1rem" />{{ fmt(f.n) }}</b></li></ul></div>

    <div v-else class="grid gap-3 p-1">
      <section class="papel p-3"><h3 class="mb-2 text-[1.1rem]">Relíquias do vale <span class="num">({{ h.found.length }} de {{ relics.length }})</span></h3><ul class="m-0 grid list-none grid-cols-2 gap-2 p-0 landscape:grid-cols-3"><li v-for="q in relics" :key="q.id" class="flex items-center gap-2.5" :class="!h.found.includes(q.land) && 'opacity-60'"><span class="grid size-[3rem] shrink-0 place-items-center rounded-lg bg-noite" :style="{ color: h.found.includes(q.land) ? 'var(--color-ouro)' : '#8a8374' }"><GIcon :name="h.found.includes(q.land) ? q.icon : 'padlock'" size="68%" /></span><span class="leading-tight"><b>{{ h.found.includes(q.land) ? q.name : 'Relíquia perdida' }}</b><br><small class="text-[.9rem]">{{ q.where }}</small></span></li></ul></section>
      <section class="papel p-3"><h3 class="mb-2 text-[1.1rem]">Cartas já escolhidas <span class="num">({{ UPGRADES.filter(c => h.cards.includes(c.id)).length }} de {{ UPGRADES.length }})</span></h3><ul class="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-1.5 p-0"><li v-for="c in UPGRADES" :key="c.id"><span v-dica="h.cards.includes(c.id) ? { title: c.name, text: c.desc } : { title: 'Carta por descobrir' }" tabindex="0" class="grid aspect-square place-items-center rounded-lg bg-noite" :style="{ color: h.cards.includes(c.id) ? RARITIES[c.rarity].color : '#4c5058' }" :aria-label="h.cards.includes(c.id) ? c.name : 'Carta por descobrir'"><GIcon :name="h.cards.includes(c.id) ? c.icon : 'card-random'" size="66%" /></span></li></ul></section>
    </div>
  </Janela>
</template>
