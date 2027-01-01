<script setup lang="ts">
import { BOSSES, ENEMIES } from '~/game/data/enemies'
import { BALANCE } from '~/game/data/balance'
import { TROOPS } from '~/game/data/troops'
const g = useGameStore()
const tab = ref<'tropas' | 'inimigos' | 'chefes'>('tropas')
const TABS = [['tropas', 'Suas tropas'], ['inimigos', 'Inimigos'], ['chefes', 'Chefes']] as const
const HINT: Record<string, string> = { melee: 'Avança em linha reta contra o que estiver na frente.', ranged: 'Atira de longe, atrás da linha de frente.', shield: 'O escudo bloqueia parte dos golpes.', cavalry: 'Investe em alta velocidade contra suas linhas.', assassin: 'Desvia das tropas e procura o herói.', mage: 'Conjura fogo em área de longe.', necro: 'Ergue esqueletos enquanto viver.', giant: 'Esmaga vários alvos a cada golpe.', dragon: 'Voa por cima das muralhas cuspindo fogo.', ram: 'Ignora as tropas e vai direto às construções.', siege: 'Bombardeia construções de muito longe.' }
const list = computed(() => {
  if (tab.value === 'tropas') return Object.values(TROOPS).map(d => ({ id: d.id as string, name: d.name, sub: '', desc: d.desc, hp: d.hp, dmg: d.dmg }))
  if (tab.value === 'inimigos') return Object.values(ENEMIES).map(d => ({ id: d.id as string, name: d.name, sub: `A partir da wave ${d.minWave}`, desc: HINT[d.ai] ?? '', hp: d.hp, dmg: d.dmg }))
  return Object.values(BOSSES).map(d => ({ id: d.id as string, name: d.name, sub: d.title, desc: `${d.tip} Golpes: ${d.abilities.map(x => x.name).join(', ')}.`, hp: Math.round(d.hp * BALANCE.boss.hp[d.tier]), dmg: Math.round(d.dmg * BALANCE.boss.dmg[d.tier]) }))
})
</script>
<template>
  <Janela title="Exército" wide @close="g.page = null">
    <template #top><div class="flex justify-center gap-3 pb-3"><button v-for="t in TABS" :key="t[0]" class="btn btn-peq" :class="tab === t[0] && 'btn-ouro ligado'" @click="tab = t[0]">{{ t[1] }}</button></div></template>
    <ul class="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] gap-2.5 p-0">
      <li v-for="u in list" :key="u.id" class="papel flex gap-3 p-2"><div class="moldura size-[5.6rem] shrink-0" :style="tab !== 'tropas' ? { background: 'radial-gradient(circle at 50% 30%, #7a4a44, #211012 78%) padding-box, var(--aro) border-box' } : {}"><img :src="`/img/retratos/${u.id}.webp`" alt="" class="size-full object-cover" loading="lazy"></div><div class="leading-tight"><h3 class="text-[1.05rem]">{{ u.name }}</h3><b v-if="u.sub">{{ u.sub }}</b><p class="my-0.5 text-[.96rem]">{{ u.desc }}</p><span class="num text-[.86rem]">{{ fmt(u.hp) }} vida, {{ u.dmg }} dano</span></div></li>
    </ul>
  </Janela>
</template>
