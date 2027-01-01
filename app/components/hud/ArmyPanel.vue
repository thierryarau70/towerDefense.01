<script setup lang="ts">
import { BALANCE } from '~/game/data/balance'
import { TROOP_IDS, TROOPS } from '~/game/data/troops'
import type { TroopId } from '~/game/data/types'
import { COMMANDS, FORMATIONS, setCommand, setFormation, type FormationId } from '~/game/systems/FormationSystem'
import type { CommandId } from '~/game/core/World'
import { dismiss, recruit, recruitCost, troopLock } from '~/game/systems/RecruitSystem'
const g = useGameStore()
const w = () => g.engine!.world!
const a = useAccountStore()
function keep(i: number) {
  const x = w()
  a.settings.plans[i] = { command: x.command, formation: x.formation, squads: x.squads.map(q => ({ command: q.command, formation: q.formation })) }
  g.applySettings()
  g.toast(`Plano ${i + 1} gravado`, 'bom')
}
function load(i: number) {
  const p = a.settings.plans[i]
  if (!p) return
  const x = w()
  setFormation(x, p.formation as FormationId)
  setCommand(x, p.command as CommandId)
  p.squads.forEach((q, k) => {
    if (q.formation) setFormation(x, q.formation as FormationId, k + 1)
    if (q.command) setCommand(x, q.command as CommandId, k + 1)
  })
  g.toast(`Plano ${i + 1} em ação`, 'bom')
  g.refresh()
}
const tab = ref<'recrutar' | 'tropa' | 'ordens' | 'memorial'>('recrutar')
const TABS = [['recrutar', 'Recrutar'], ['tropa', 'Tropa'], ['ordens', 'Ordens'], ['memorial', 'Memorial']] as const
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
  const s = w().soldiers.filter(x => x.def === id && !x.summoned && !x.fav && x.rank < 4).sort((a, b) => a.rank - b.rank || a.level - b.level || a.hp - b.hp)[0]
  g.act(() => s ? dismiss(w(), s) : 'Só restam favoritos e capitães. Dispense pela aba Tropa.')
}
</script>
<template>
  <Janela title="Exército" wide @close="g.closePanel()">
    <template #top>
      <div class="mb-2 flex flex-wrap items-center gap-2 px-1">
        <button v-for="t in TABS" :key="t[0]" class="btn btn-peq" :class="tab === t[0] && 'btn-ouro ligado'" :data-teste="`aba-${t[0]}`" @click="tab = t[0]">{{ t[1] }}</button>
        <div class="num ml-auto flex items-center gap-1.5 text-[1.05rem]"><GIcon name="rally-the-troops" class="text-ouro" />{{ g.hud!.army.used }} / {{ g.hud!.army.max }} vagas</div>
      </div>
    </template>
    <div v-if="tab === 'recrutar'" class="grid grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))] gap-2.5 pt-1">
      <div class="cova col-span-full flex flex-wrap gap-x-6 gap-y-0.5 px-3 py-1.5 text-[.95rem]" data-teste="treinamento">
        <span v-dica="{ title: 'Treinamento de guerra', text: 'O exército aprende a cada wave. Níveis dos soldados, ferreiro e cartas somam por cima.' }"><b class="text-ouro">Treinamento:</b> <span class="num">{{ war.dmg }} dano, {{ war.hp }} vida</span></span>
        <span><b class="text-[#ff9a88]">Inimigos agora:</b> <span class="num">{{ war.fhp }} vida, {{ war.fdmg }} dano</span></span>
        <span v-dica="{ title: 'Moral', text: 'Sobe com abates, chefes e waves vencidas. Cai quando soldados tombam, mais ainda um capitão. Volta ao normal com o tempo.' }"><b class="text-ouro">Moral:</b> <span class="num">{{ g.hud!.army.mood }}, {{ Math.round(g.hud!.army.morale) }}</span></span>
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
    <RosterTab v-else-if="tab === 'tropa'" />
    <MemorialTab v-else-if="tab === 'memorial'" />
    <div v-else class="grid gap-4 md:grid-cols-2">
      <div class="cova col-span-full flex flex-wrap items-center gap-2 px-3 py-2"><b class="text-ouro">Ordens para</b><button class="btn btn-peq" :class="!g.hud!.squad && 'btn-ouro ligado'" @click="g.engine!.pickSquad(0)">Exército inteiro</button><button v-for="q in g.hud!.squads" :key="q.n" class="btn btn-peq" :class="g.hud!.squad === q.n && 'btn-ouro ligado'" :disabled="!q.size" @click="g.engine!.pickSquad(q.n)">Esquadrão {{ q.n }} ({{ q.size }})</button><span class="text-[.92rem]">{{ g.ui.touch ? 'Monte os esquadrões na aba Tropa.' : 'Tab troca de esquadrão. Monte-os na aba Tropa.' }}</span></div>
      <div class="cova col-span-full flex flex-wrap items-center gap-2 px-3 py-2"><b class="text-ouro">Planos</b><template v-for="(p, i) in a.settings.plans" :key="i"><button class="btn btn-peq" :disabled="!p" @click="load(i)">Usar {{ i + 1 }}</button><button class="btn btn-peq btn-azul" @click="keep(i)">{{ p ? 'Regravar' : 'Gravar' }} {{ i + 1 }}</button></template></div>
      <div><h3 class="mb-2 text-ouro">Ordem</h3><div class="grid gap-2.5"><button v-for="c in COMMANDS" :key="c.id" class="btn !justify-start" :class="g.hud!.command === c.id ? 'btn-ouro ligado' : 'btn-ferro'" @click="g.engine!.command(c.id)"><GIcon :name="c.icon" size="1.6rem" />{{ c.name }}<span class="tecla ml-auto">{{ c.key }}</span></button></div></div>
      <div><h3 class="mb-2 text-ouro">Formação</h3><div class="grid gap-2.5"><button v-for="(f, i) in FORMATIONS" :key="f.id" class="btn !justify-start" :class="g.hud!.formation === f.id ? 'btn-ouro ligado' : 'btn-ferro'" @click="g.engine!.formation(f.id); g.click()"><GIcon :name="f.icon" size="1.6rem" /><span class="text-left leading-tight">{{ f.name }}<small class="block font-[Alegreya_Sans] font-medium">{{ f.desc }}</small></span><span class="tecla ml-auto">⇧{{ i + 1 }}</span></button></div></div>
    </div>
  </Janela>
</template>
