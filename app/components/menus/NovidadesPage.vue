<script setup lang="ts">
import { NEWS } from '~/game/data/news'
const g = useGameStore()
const from = g.newsFrom
</script>
<template>
  <Janela title="O que mudou" wide @close="g.closeNews()">
    <section v-for="(n, k) in NEWS" :key="n.id" :data-teste="`novidade-${n.id}`" class="mb-5">
      <h3 class="mb-2.5 flex items-center gap-2.5 px-1 text-[1.3rem] text-ouro">{{ n.title }}<span v-if="n.id > from" class="rounded-md bg-[#a8312f] px-2 py-0.5 text-[.85rem] text-[#fff4d2]">Novo</span></h3>
      <ul class="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
        <li v-for="(i, j) in n.items" :key="i[1]" class="cova surge flex gap-3 p-2.5" :style="{ animationDelay: `${k * 200 + j * 60}ms` }"><span class="selo shrink-0" style="--d: 3.2rem; --k: var(--color-madeira)"><GIcon :name="i[0]" size="62%" /></span><span class="leading-tight"><b class="titulo text-[1.02rem] text-ouro-claro">{{ i[1] }}</b><br>{{ i[2] }}</span></li>
      </ul>
    </section>
    <template #footer><button class="btn btn-verde !px-9" data-teste="fechar-novidades" @click="g.closeNews()">Continuar</button></template>
  </Janela>
</template>
