<script setup lang="ts">
import { BALANCE } from '~/game/data/balance'
import { TROOP_IDS, TROOPS } from '~/game/data/troops'
import type { TroopId } from '~/game/data/types'
import { COMMANDS, FORMATIONS } from '~/game/systems/FormationSystem'
import { dismiss, recruit, recruitCost, troopLock } from '~/game/systems/RecruitSystem'
const g = useGameStore()
const w = () => g.engine!.world!
const tab = ref<'recrutar' | 'ordens'>('recrutar')
/** força média do soldado comum contra o inimigo comum da wave atual */
const war = computed(() => {
  void g.hud
  const x = w()
  const n = Math.max(1, x.wave.n)
  const t = x.training()
  const s = x.soldiers.filter(q => !q.summoned)
  const pct = (v: number) => `+${Math.round((v - 1) * 100)}%`
  return { hp: pct(t.hp), dmg: pct(t.dmg), fhp: pct(BALANCE.waves.hpScale(n)), fdmg: pct(BALANCE.waves.dmgScale(n)), avg: s.length ? s.reduce((q, u) => q + u.level, 0) / s.length : 0, rec: x.recruitLevel() }
})
const list = computed(() => { void g.hud; void g.rev; return TROOP_IDS.map(id => ({ d: TROOPS[id], n: g.hud!.army.count[id] ?? 0, cost: recruitCost(w(), id), lock: troopLock(w(), id) })) })
function drop(id: TroopId) {
  // dispensa primeiro o menos experiente
  const s = w().soldiers.filter(x => x.def === id && !x.summoned).sort((a, b) => a.level - b.level || a.hp - b.hp)[0]
  if (s) g.act(() => { dismiss(w(), s) })
}
</script>
<template>
  <Janela title="Exército" wide @close="g.closePanel()">
    <template #top>
      <div class="mb-2 flex flex-wrap items-center gap-2 px-1">
        <button class="btn btn-peq" :class="tab === 'recrutar' && 'btn-ouro ligado'" @click="tab = 'recrutar'">Recrutar</button>
        <button class="btn btn-peq" :class="tab === 'ordens' && 'btn-ouro ligado'" @click="tab = 'ordens'">Ordens e formações</button>
        <div class="num ml-auto flex items-center gap-1.5 text-[1.05rem]"><GIcon name="rally-the-troops" class="text-ouro" />{{ g.hud!.army.used }} / {{ g.hud!.army.max }} vagas</div>
      </div>
    </template>
    <div v-if="tab === 'recrutar'" class="grid grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))] gap-2.5 pt-1">
      <div class="cova col-span-full flex flex-wrap gap-x-6 gap-y-0.5 px-3 py-1.5 text-[.95rem]" data-teste="treinamento">
        <span v-dica="{ title: 'Treinamento de guerra', text: 'O exército aprende a cada wave. Níveis dos soldados, ferreiro e cartas somam por cima.' }"><b class="text-ouro">Treinamento:</b> <span class="num">{{ war.dmg }} dano, {{ war.hp }} vida</span></span>
        <span><b class="text-[#ff9a88]">Inimigos agora:</b> <span class="num">{{ war.fhp }} vida, {{ war.fdmg }} dano</span></span>
        <span class="num">Nível médio {{ dec(war.avg) }}, recrutas chegam no nível {{ war.rec }}</span>
      </div>
      <BuilderCard />
      <article v-for="t in list" :key="t.d.id" class="papel flex gap-2.5 p-2" :class="t.lock && 'opacity-70'">
        <div class="relative shrink-0"><div class="moldura size-[4.8rem]" :class="t.lock && 'grayscale'"><img :src="`/img/retratos/${t.d.id}.webp`" alt="" class="size-full object-cover" loading="lazy"></div><span v-if="t.n" class="num absolute -right-1.5 -top-1.5 rounded-md bg-[#23180d] px-1.5 text-[.95rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">{{ t.n }}</span></div>
        <div class="flex min-w-0 flex-1 flex-col text-[.9rem] leading-tight">
          <h3 class="text-[1rem]">{{ t.d.name }}</h3>
          <p class="my-0.5 flex-1">{{ t.d.desc }}</p>
          <div class="num mb-1 text-[.82rem]">{{ t.d.hp }} vida, {{ t.d.dmg }} dano, {{ t.d.pop }} {{ t.d.pop > 1 ? 'vagas' : 'vaga' }}</div>
          <div v-if="t.lock" class="flex items-center gap-1 font-extrabold text-[#8e1f1f]"><GIcon name="padlock" size="1rem" />{{ t.lock }}</div>
          <div v-else class="flex items-center gap-2.5 pb-1">
            <button class="btn btn-verde btn-peq flex-1" :data-teste="`recrutar-${t.d.id}`" @click="g.act(() => recruit(w(), t.d.id))"><CostTag :cost="t.cost" :have="g.hud!.res" /></button>
            <button v-if="t.n" class="btn btn-peq btn-rubro !px-2" :aria-label="`Dispensar ${t.d.name}`" title="Dispensar um" @click="drop(t.d.id)">-1</button>
          </div>
        </div>
      </article>
    </div>
    <div v-else class="grid gap-4 md:grid-cols-2">
      <div><h3 class="mb-2 text-ouro">Ordem</h3><div class="grid gap-2.5"><button v-for="c in COMMANDS" :key="c.id" class="btn !justify-start" :class="g.hud!.command === c.id ? 'btn-ouro ligado' : 'btn-ferro'" @click="g.engine!.command(c.id)"><GIcon :name="c.icon" size="1.6rem" />{{ c.name }}<span class="tecla ml-auto">{{ c.key }}</span></button></div></div>
      <div><h3 class="mb-2 text-ouro">Formação</h3><div class="grid gap-2.5"><button v-for="(f, i) in FORMATIONS" :key="f.id" class="btn !justify-start" :class="g.hud!.formation === f.id ? 'btn-ouro ligado' : 'btn-ferro'" @click="w().formation = f.id; g.click(); g.refresh()"><GIcon :name="f.icon" size="1.6rem" /><span class="text-left leading-tight">{{ f.name }}<small class="block font-[Alegreya_Sans] font-medium">{{ f.desc }}</small></span><span class="tecla ml-auto">⇧{{ i + 1 }}</span></button></div></div>
    </div>
  </Janela>
</template>
