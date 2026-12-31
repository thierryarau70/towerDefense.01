<script setup lang="ts">
import { builderCost, hireBuilder, maxBuilders } from '~/game/systems/BuilderSystem'
defineProps<{ slim?: boolean }>()
const g = useGameStore()
const w = () => g.engine!.world!
const b = computed(() => { void g.hud; void g.rev; return { n: w().builders.length, max: maxBuilders(w()), cost: builderCost(w()), on: w().autoRepair } })
</script>
<template>
  <article class="papel flex gap-2.5 p-2" data-teste="construtores">
    <div v-if="!slim" class="relative shrink-0"><div class="moldura size-[4.8rem]"><img src="/img/retratos/construtor.webp" alt="" class="size-full object-cover"></div><span class="num absolute -right-1.5 -top-1.5 rounded-md bg-[#23180d] px-1.5 text-[.95rem] text-ouro shadow-[0_0_0_.09rem_#c79a45]">{{ b.n }}/{{ b.max }}</span></div>
    <div class="flex min-w-0 flex-1 flex-col text-[.92rem] leading-tight">
      <h3 class="text-[1rem]">Construtor<span v-if="slim" class="num ml-1.5">{{ b.n }}/{{ b.max }}</span></h3>
      <p class="my-0.5 flex-1">Repara sozinho o que estiver danificado e acelera as obras. O conserto usa seus recursos.</p>
      <label class="my-1 flex min-h-[1.8rem] cursor-pointer items-center gap-2 font-bold"><input type="checkbox" class="size-5 accent-[#4c7a2c]" :checked="b.on" @change="w().autoRepair = !w().autoRepair; g.click(); g.refresh()">Reparo automático</label>
      <button class="btn btn-verde btn-peq mb-1" data-teste="contratar-construtor" :disabled="b.n >= b.max" @click="g.act(() => hireBuilder(w()))"><template v-if="b.n < b.max">Contratar<CostTag :cost="b.cost" :have="g.hud!.res" /></template><template v-else>{{ b.max >= 5 ? 'Equipe completa' : 'Evolua o castelo para ter mais' }}</template></button>
    </div>
  </article>
</template>
