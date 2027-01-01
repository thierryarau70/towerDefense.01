<script setup lang="ts">
import type { MenuClock } from '~/game/core/MenuScene'
import { HEROES } from '~/game/data/heroes'
import { MAPS } from '~/game/data/maps'
import type { ClassId } from '~/game/data/types'
const g = useGameStore()
const a = useAccountStore()
const s = a.settings
const open = ref(false)
const clocks: [MenuClock, string, string][] = [['auto', 'Hora do aparelho', 'sundial'], ['dia', 'Dia', 'sun'], ['tarde', 'Tarde', 'sunset'], ['noite', 'Noite', 'night-sky']]
const heroes = Object.values(HEROES)
const maps = Object.values(MAPS).map(m => ({ id: m.id, name: m.name }))
function map(id: string) { s.menuMap = id; g.click(); void g.redrawMenu() }
function hero(id: ClassId) { a.account.lastClass = id; void a.save(); g.click(); void g.redrawMenu() }
function clock(c: MenuClock) { s.menuClock = c; g.click(); g.applySettings() }
</script>
<template>
  <div class="pointer-events-auto absolute bottom-[max(1rem,var(--sb))] right-[max(1.6rem,var(--sr))] flex flex-col items-end gap-3 portrait:bottom-auto portrait:right-[max(.8rem,var(--sr))] portrait:top-[max(.8rem,var(--st))]">
    <div v-if="open" id="aparencia" class="placa order-1 flex w-[22rem] max-w-[calc(100vw-1.6rem)] flex-col gap-3 p-4 portrait:order-2 baixo:w-[30rem]" role="group" aria-label="Aparência do menu" data-teste="aparencia">
      <div><b class="titulo text-[.95rem] text-ouro">Reino</b>
        <select class="campo mt-1 w-full" aria-label="Reino mostrado" data-teste="menu-mapa" :value="s.menuMap" @change="map(($event.target as HTMLSelectElement).value)"><option value="">O da última partida</option><option v-for="m in maps" :key="m.id" :value="m.id">{{ m.name }}</option></select></div>
      <div class="baixo:hidden"><b class="titulo text-[.95rem] text-ouro">Herói</b>
        <div class="mt-1.5 grid grid-cols-4 gap-2"><button v-for="h in heroes" :key="h.id" class="moldura aspect-square p-0" :class="(a.run?.cls ?? a.account.lastClass) === h.id ? 'outline outline-2 outline-ouro' : 'opacity-75'" :aria-pressed="(a.run?.cls ?? a.account.lastClass) === h.id" :aria-label="h.name" :title="a.run ? 'O herói da partida salva aparece até ela terminar' : a.classes.includes(h.id) ? h.name : `${h.name}: libere na árvore de habilidades`" :disabled="!!a.run || !a.classes.includes(h.id)" :data-teste="`menu-heroi-${h.id}`" @click="hero(h.id)"><img :src="`/img/retratos/heroi-${h.id}.webp`" alt="" class="size-full object-contain" :class="!a.classes.includes(h.id) && 'brightness-[.35] grayscale'"></button></div></div>
      <div><b class="titulo text-[.95rem] text-ouro">Céu</b>
        <div class="mt-1.5 grid grid-cols-4 gap-2"><button v-for="c in clocks" :key="c[0]" class="btn btn-peq !px-1" :class="s.menuClock === c[0] && 'btn-ouro ligado'" :aria-pressed="s.menuClock === c[0]" :aria-label="c[1]" :title="c[1]" :data-teste="`ceu-${c[0]}`" @click="clock(c[0])"><GIcon :name="c[2]" size="1.5rem" /></button></div></div>
      <label class="flex min-h-[2.4rem] cursor-pointer items-center justify-between font-bold"><span>Câmera parada</span><input v-model="s.menuStill" type="checkbox" class="size-6 accent-[#398565]" data-teste="menu-parada" @change="g.applySettings()"></label>
      <label class="flex min-h-[2.4rem] cursor-pointer items-center justify-between font-bold"><span>Pular cenas e transições</span><input v-model="s.skipScenes" type="checkbox" class="size-6 accent-[#398565]" data-teste="menu-pular" @change="g.applySettings()"></label>
    </div>
    <div class="order-2 flex gap-3 portrait:order-1"><button class="btn btn-peq" aria-controls="aparencia" :aria-expanded="open" data-teste="menu-aparencia" @click="open = !open; g.click()"><GIcon name="palette" size="1.3rem" /><span class="portrait:hidden">Aparência</span></button><button v-if="!s.menuStill && !s.calm" class="btn btn-peq" aria-label="Próxima cena" title="Próxima cena" data-teste="menu-cena" @click="g.engine?.menu?.next()"><GIcon name="film-strip" size="1.3rem" /></button></div>
  </div>
</template>
