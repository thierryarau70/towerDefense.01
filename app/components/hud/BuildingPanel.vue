<script setup lang="ts">
import { BALANCE } from '~/game/data/balance'
import { FORT_IDS, FORT_LEVEL } from '~/game/data/fortress'
import { maxLevelFor, movable, repairBuilding, repairCost, sellBuilding, sellValueOf, upCost, upgradeBuilding } from '~/game/systems/ConstructionSystem'
import { perMinute, trade, tradeMax, tradePrice } from '~/game/systems/EconomySystem'
import { batchCost, batchOf, cancelWork, dequeue, fort, queuedAt, queueUpgrade, upgradeBatch } from '~/game/systems/FortressSystem'
import { isLit, towerRange } from '~/game/systems/DaySystem'
import { ringBounds, ringGift } from '~/game/systems/ConstructionSystem'
import { tierOf } from '~/game/graphics/models/buildings'
const g = useGameStore()
const w = computed(() => g.engine!.world!)
const b = computed(() => { void g.hud; void g.rev; return g.selected !== null ? w.value.buildingById.get(g.selected) ?? null : null })
const side = (l: number) => { const r = ringBounds(w.value, l); return (r.x1 - r.x0 + r.z1 - r.z0) }
const info = computed(() => {
  const x = b.value
  if (!x) return null
  void g.hud
  const castle = x === w.value.castle
  const max = maxLevelFor(w.value, x)
  const a = x.def.attack
  const dmg = (l: number) => Math.round((castle ? BALANCE.castle.dmg(l) : (a?.dmg ?? 0) * BALANCE.building.levelStat(l)) * (1 + (w.value.mods.towerDmgPct ?? 0) / 100))
  return {
    castle, name: w.value.buildingName(x), level: x.level, hp: x.hp, maxHp: x.maxHp, busy: x.buildT > 0 ? Math.ceil(x.buildT) : 0, max: x.level >= max, cap: x.level >= x.def.maxLevel && !castle,
    up: upCost(w.value, x), rep: x.hp < x.maxHp ? repairCost(x) : null, sell: castle ? null : sellValueOf(w.value, x), desc: x.def.desc,
    dmg: a ? [dmg(x.level), dmg(x.level + 1)] : null, range: a ? towerRange(w.value, x).toFixed(1) : null, dark: !!a && w.value.night && !isLit(w.value, x),
    pop: castle ? [BALANCE.castle.pop(x.level), BALANCE.castle.pop(x.level + 1)] : x.type === 'quartel' ? [x.level * 3, x.level * 3 + 3] : x.type === 'fazenda' || x.type === 'quartel_elite' ? [x.level * 2, x.level * 2 + 2] : null,
    make: perMinute(w.value, x), makeUp: perMinute(w.value, x, x.level + 1), cancel: !!x.paid && x.buildT > 0, queued: queuedAt(w.value, x.cx, x.cz), batch: castle ? 0 : batchOf(w.value, x).length,
    move: movable(w.value, x) && w.value.owns(x), moveNow: w.value.wave.phase === 'prep' && x.buildT <= 0,
    fort: castle ? fort(w.value) : null, canFort: castle && x.level >= FORT_LEVEL && !w.value.fort,
    gift: castle && !w.value.rules.mode.noBuild ? ringGift(x.level + 1) : null,
    grow: castle && x.level < 5 ? side(x.level + 1) - side(x.level) : 0,
    img: castle && w.value.fort ? `castelo-${11 + FORT_IDS.indexOf(w.value.fort)}` : castle && x.level > 1 ? `castelo-${Math.min(10, x.level)}` : x.type, next: castle && !w.value.fort && x.level < 10 ? BALANCE.castle.names[x.level] : null, tier: tierOf(x.type, x.level), market: x.type === 'mercado' && x.buildT <= 0,
  }
})
const sure = ref(false)
watch(() => g.selected, () => { sure.value = false })
watch(b, (v) => { if (!v) g.closePanel() })
const KINDS = ['wood', 'stone', 'crystals'] as const
/* quantos lotes por toque no Comércio; 0 é tudo o que der */
const LOTS = [1, 10, 100, 0] as const
const lots = ref<number>(1)
const offers = computed(() => {
  void g.hud; void g.rev
  if (!info.value?.market) return []
  return KINDS.map(k => {
    const p = tradePrice(w.value, k)
    const side = (mode: 'comprar' | 'vender', gold: number) => {
      const max = tradeMax(w.value, k, mode), n = lots.value || Math.max(1, max)
      return { mode, n, ok: n <= max, amount: n * p.lot, gold: n * gold }
    }
    return { k, sides: [side('comprar', p.buy), side('vender', p.sell)] }
  })
})
function upgrade() {
  g.act(() => upgradeBuilding(w.value, b.value!.id))
  g.engine?.select(b.value?.id ?? null)
}
function move() {
  const id = b.value!.id
  g.closePanel()
  g.engine!.beginMove(id)
}
function sell() {
  if (!sure.value) { sure.value = true; return }
  const id = b.value!.id
  g.closePanel()
  g.act(() => sellBuilding(w.value, id), 'Construção vendida')
}
</script>
<template>
  <section v-if="info" class="placa pointer-events-auto flex max-h-full w-[21rem] max-w-full flex-col p-3 pt-0" role="dialog" :aria-label="info.name">
    <header class="relative z-10 -mt-3 mb-2 flex justify-center"><h2 class="fita !px-7 text-[1.1rem]">{{ info.name }}</h2>
      <button class="selo absolute -right-6 -top-1" style="--d: 2.9rem; --k: var(--color-vida)" aria-label="Fechar" @click="g.closePanel()"><GIcon name="cross-mark" size="1.2rem" /></button></header>
    <div class="rolagem min-h-0 flex-1 pb-2">
      <div class="papel flex gap-3 p-2.5">
        <img :src="`/img/retratos/${info.img}.webp`" alt="" class="size-[5.6rem] shrink-0 object-contain">
        <div class="min-w-0 text-[.94rem] leading-tight">
          <div class="num text-[1.05rem]">Nível {{ info.level }}<span v-if="info.busy" class="text-[#8a5a14]"> em obras, {{ info.busy }} s</span></div>
          <p class="my-1">{{ info.desc }}</p>
          <div v-if="info.dmg" class="num">Dano {{ info.dmg[0] }}<span v-if="!info.max" class="text-bom-papel"> → {{ info.dmg[1] }}</span></div>
          <div v-if="info.range" class="num">Alcance {{ info.range }} m<span v-if="info.dark" class="text-ruim-papel"> no escuro: construa um Braseiro perto</span></div>
          <div v-if="info.pop" class="num">Soldados +{{ info.pop[0] }}<span v-if="!info.max" class="text-bom-papel"> → +{{ info.pop[1] }}</span></div>
          <div v-if="info.make" class="num flex flex-wrap items-center gap-x-1.5">Por minuto <CostTag :cost="info.make" dark /><span v-if="!info.max && info.makeUp" class="flex items-center gap-x-1.5 text-bom-papel">→ <CostTag :cost="info.makeUp" dark /></span></div>
          <div v-if="info.fort" class="font-bold">{{ info.fort.growText }} a cada nível acima do {{ FORT_LEVEL }}</div>
          <div v-if="info.grow" class="font-bold text-bom-papel">Evoluir afasta a muralha e aumenta o espaço da base</div>
          <div v-else-if="info.gift" class="font-bold text-bom-papel" data-teste="ganho-muralha">Evoluir refaz a muralha inteira. Ganho: {{ info.gift }}</div>
        </div>
      </div>
      <Barra class="mx-1 mt-3 h-5 text-[.86rem]" :v="info.hp" :max="info.maxHp" color="var(--color-musgo)" :label="`${fmt(info.hp)} / ${fmt(info.maxHp)}`" />
      <div class="mt-4 flex flex-col gap-3.5 px-1.5">
        <button class="btn btn-ouro w-full flex-col !gap-0.5 !py-1.5" :disabled="info.max || !!info.busy" data-teste="evoluir" @click="upgrade()">
          <span>{{ info.max ? (info.cap ? 'Nível máximo' : 'Evolua o castelo primeiro') : info.next ? `Evoluir para ${info.next}` : `Evoluir ao nível ${info.level + 1}` }}</span>
          <CostTag v-if="!info.max" :cost="info.up" :have="g.hud!.res" />
        </button>
        <button v-if="info.canFort" class="btn btn-verde w-full" data-teste="abrir-fortaleza" @click="g.openPanel('fortaleza')"><GIcon name="crown" />Escolher a fortaleza</button>
        <button v-if="info.cancel" class="btn w-full" data-teste="cancelar-obra" @click="g.act(() => cancelWork(w, b!.id), 'Obra cancelada, recursos devolvidos')"><GIcon name="cross-mark" />Cancelar a obra e receber tudo de volta</button>
        <button v-else-if="info.queued" class="btn w-full" @click="g.act(() => dequeue(w, w.queue.indexOf(info!.queued!)), 'Fora da fila')"><GIcon name="sands-of-time" />Na fila{{ info.queued.k === 'nivel' ? ` até o nível ${info.queued.to}` : '' }}: tirar</button>
        <div v-else-if="!info.max && !info.busy" class="flex gap-4">
          <button class="btn flex-1 text-[.9rem]" data-teste="por-na-fila" @click="g.act(() => queueUpgrade(w, b!), 'Na fila: evolui quando houver recursos')">Pôr na fila</button>
          <button v-if="info.batch > 1" class="btn flex-1 flex-col !gap-0 text-[.9rem]" data-teste="evoluir-todas" @click="g.act(() => upgradeBatch(w, b!) ? null : 'Recursos insuficientes', 'Evoluções iniciadas')"><span>Evoluir as {{ info.batch }}</span><CostTag :cost="batchCost(w, b!)" :have="g.hud!.res" /></button>
        </div>
        <div class="flex gap-4">
          <button class="btn btn-azul flex-1 flex-col !gap-0 text-[.9rem]" :disabled="!info.rep" @click="g.act(() => repairBuilding(w, b!.id), 'Reparo concluído')"><span>Reparar</span><CostTag v-if="info.rep" :cost="info.rep" :have="g.hud!.res" /></button>
          <button v-if="info.sell" class="btn btn-rubro flex-1 flex-col !gap-0 text-[.9rem]" @click="sell()"><span>{{ sure ? 'Confirmar venda' : 'Vender' }}</span><CostTag :cost="info.sell" /></button>
        </div>
        <button v-if="info.move" class="btn w-full" data-teste="mover" :disabled="!info.moveNow" @click="move()"><GIcon name="hand" />{{ info.moveNow ? 'Mover de lugar' : info.busy ? 'Mover: espere a obra terminar' : 'Mover: só entre as waves' }}</button>
        <BuilderCard v-if="info.castle" slim />
        <button v-if="info.castle" class="btn w-full" @click="g.openPanel('exercito')"><GIcon name="rally-the-troops" />Recrutar tropas</button>
        <button v-if="b!.type === 'ferreiro'" class="btn w-full" @click="g.forge = true; g.openPanel('inventario')"><GIcon name="hammer-nails" />Abrir a forja</button>
      </div>
      <div v-if="info.market" class="papel mt-4 p-2.5">
        <h3 class="text-[1rem]">Comércio</h3>
        <div class="mt-1.5 grid grid-cols-4 gap-1" role="group" aria-label="Quantidade por toque">
          <button v-for="n in LOTS" :key="n" class="btn btn-peq !px-1" :class="lots === n && 'btn-ouro'" :aria-pressed="lots === n" :data-teste="`lote-${n || 'max'}`" @click="lots = n">{{ n ? `${n}x` : 'Máx.' }}</button>
        </div>
        <div v-for="o in offers" :key="o.k" class="mt-3">
          <div class="flex items-center gap-1.5 text-[.9rem]"><GIcon :name="RES[o.k].icon" size="1.2rem" /><b>{{ RES[o.k].name }}</b></div>
          <div class="mt-0.5 grid grid-cols-2 gap-1.5">
            <button v-for="s in o.sides" :key="s.mode" class="btn btn-peq flex-col !gap-0 !px-1 leading-tight" :class="s.mode === 'comprar' && 'btn-verde'" :disabled="!s.ok" :data-teste="`${s.mode}-${o.k}`" @click="g.act(() => trade(w, o.k, s.mode, s.n) ? null : s.mode === 'comprar' ? 'Ouro insuficiente' : 'Quantidade insuficiente')">
              <span>{{ s.mode === 'comprar' ? 'Comprar' : 'Vender' }} {{ fmt(s.amount) }}</span><span class="text-[.78rem]">por {{ fmt(s.gold) }} de ouro</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
