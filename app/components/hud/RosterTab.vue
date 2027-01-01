<script setup lang="ts">
import { CAPTAIN, DUTIES, RANKS, TRAITS, type DutyId } from '~/game/data/army'
import { TROOPS } from '~/game/data/troops'
import type { TroopId } from '~/game/data/types'
import type { Unit } from '~/game/entities/Unit'
import { setSquad } from '~/game/systems/FormationSystem'
import { dismiss } from '~/game/systems/RecruitSystem'
import { displayName, nextRank } from '~/game/systems/VeteranSystem'
const g = useGameStore()
const w = () => g.engine!.world!
const open = ref(0)
const sure = ref(0)
const sort = ref<'patente' | 'abates' | 'nivel'>('patente')
const SORTS = [['patente', 'Patente'], ['abates', 'Abates'], ['nivel', 'Nível']] as const
const list = computed(() => {
  void g.hud
  void g.rev
  const x = w()
  const k = (u: Unit) => (sort.value === 'abates' ? u.kills + u.bossKills * 10 : sort.value === 'nivel' ? u.level * 100 + u.rank : u.rank * 1000 + u.waves)
  return x.soldiers.filter(u => u.alive && !u.summoned).sort((a, b) => Number(b.fav) - Number(a.fav) || k(b) - k(a) || a.sid - b.sid)
    .map(u => ({ u, sid: u.sid, name: displayName(x, u), def: u.def as TroopId, rank: RANKS[u.rank]!, lead: u.rank >= CAPTAIN, trait: u.trait && u.rank >= CAPTAIN ? TRAITS[u.trait] : null, hp: u.hp, max: u.maxHp, level: u.level, waves: u.waves, kills: u.kills, bosses: u.bossKills, fav: u.fav, squad: u.squad, duty: u.duty, next: nextRank(x, u) }))
})
const need = (n: NonNullable<ReturnType<typeof nextRank>>) => {
  const l = [n.waves ? `${n.waves} waves` : '', n.kills ? `${n.kills} abates` : '', n.full ? 'uma vaga de líder' : ''].filter(Boolean)
  return l.length ? `${RANKS[n.rank]!.name}: falta ${l.join(', ')}` : `${RANKS[n.rank]!.name} no fim da wave`
}
function rename(u: Unit, e: Event) {
  u.name = (e.target as HTMLInputElement).value.replace(/\s+/g, ' ').trim().slice(0, 24)
  g.refresh()
}
function out(u: Unit) {
  if (sure.value !== u.sid) { sure.value = u.sid; return }
  g.act(() => dismiss(w(), u))
  sure.value = 0
}
const spread = () => {
  // um esquadrão por função: linha, distância e suporte, cavalaria e cerco
  for (const u of w().soldiers) {
    const r = TROOPS[u.def as TroopId].role
    setSquad(u, r === 'frente' ? 1 : r === 'distancia' || r === 'suporte' ? 2 : 3)
  }
  g.refresh()
}
</script>
<template>
  <div>
    <div class="mb-2 flex flex-wrap items-center gap-2 px-1"><b class="text-areia">Ordenar</b><button v-for="s in SORTS" :key="s[0]" class="btn btn-peq" :class="sort === s[0] && 'btn-ouro ligado'" @click="sort = s[0]">{{ s[1] }}</button>
      <button class="btn btn-peq btn-azul ml-auto" data-teste="dividir" @click="spread()">Dividir em esquadrões</button></div>
    <p v-if="!list.length" class="cova p-4 text-center">Nenhum soldado em campo.</p>
    <ul class="m-0 grid list-none items-start gap-2 p-0 lg:grid-cols-2" data-teste="tropa">
      <li v-for="s in list" :key="s.sid" class="papel p-2" :style="s.rank.id === 'capitao' || s.rank.id === 'lenda' ? { boxShadow: `0 0 0 .16rem ${s.rank.color}` } : {}">
        <div class="flex items-center gap-2.5">
          <div class="moldura size-[3.9rem] shrink-0"><img :src="`/img/retratos/${s.def}.webp`" alt="" class="size-full object-cover" loading="lazy"></div>
          <button class="min-w-0 flex-1 border-0 bg-transparent p-0 text-left leading-tight text-inherit" :aria-expanded="open === s.sid" @click="open = open === s.sid ? 0 : s.sid">
            <b class="titulo block truncate text-[1rem]">{{ s.name }}</b>
            <span class="flex items-center gap-1 text-[.9rem] font-bold"><GIcon :name="s.rank.icon" size="1.1rem" />{{ s.rank.name }}, {{ TROOPS[s.def].name }} nível {{ s.level }}</span>
            <span class="num block text-[.85rem]">{{ s.waves }} waves, {{ s.kills }} abates<template v-if="s.bosses">, {{ s.bosses }} {{ s.bosses > 1 ? 'chefes' : 'chefe' }}</template></span>
            <Barra class="mt-0.5 h-[.5rem]" :v="s.hp" :max="s.max" color="#5f9a3c" :aria-label="`Vida de ${s.name}`" />
          </button>
          <div class="flex shrink-0 flex-col gap-1.5"><button class="btn btn-peq !px-2" :class="s.fav && 'btn-ouro ligado'" :aria-label="s.fav ? 'Tirar dos favoritos' : 'Favoritar'" :aria-pressed="s.fav" @click="s.u.fav = !s.u.fav; g.refresh()"><GIcon name="heart-plus" size="1.1rem" /></button>
            <button class="btn btn-peq !px-2" :aria-label="`Esquadrão: ${s.squad || 'nenhum'}. Trocar`" @click="setSquad(s.u, (s.squad + 1) % 4); g.refresh()">{{ s.squad ? `E${s.squad}` : 'Livre' }}</button></div>
        </div>
        <div v-if="open === s.sid" class="mt-2 border-t border-[color-mix(in_srgb,var(--color-ouro-fundo)_27%,transparent)] pt-2 text-[.92rem]">
          <p v-if="s.trait" class="m-0 mb-1 flex items-center gap-1.5"><GIcon :name="s.trait.icon" size="1.3rem" /><span><b>{{ s.trait.name }}.</b> {{ s.trait.desc }}</span></p>
          <p v-if="s.next" class="num m-0 mb-1.5">{{ need(s.next) }}</p>
          <label class="mb-2 flex items-center gap-2"><b>Nome</b><input :value="s.name" maxlength="24" class="min-h-[2.4rem] min-w-0 flex-1 rounded border border-[color-mix(in_srgb,var(--color-ouro-fundo)_53%,transparent)] bg-[#fff6dc] px-2 text-[1rem] text-[#2a1a0c]" @change="rename(s.u, $event)"></label>
          <div v-if="s.lead" class="mb-2 flex flex-wrap gap-2"><button v-for="(d, id) in DUTIES" :key="id" v-dica="{ title: d.name, text: d.desc }" class="btn btn-peq" :class="s.duty === id && 'btn-ouro ligado'" @click="s.u.duty = id as DutyId; g.refresh()"><GIcon :name="d.icon" size="1.1rem" />{{ d.name }}</button></div>
          <button class="btn btn-peq btn-rubro" :disabled="s.fav" @click="out(s.u)">{{ s.fav ? 'Favorito: protegido' : sure === s.sid ? 'Confirmar dispensa' : 'Dispensar' }}</button>
        </div>
      </li>
    </ul>
  </div>
</template>
