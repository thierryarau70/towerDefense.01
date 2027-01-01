<script setup lang="ts">
const emit = defineEmits<{ close: [] }>()
const g = useGameStore()
const keys = [['W A S D', 'andar'], ['Mouse', 'mirar e atacar (botão esquerdo)'], ['Espaço', 'esquivar'], ['Shift', 'segurar o escudo (Guerreiro e Paladino)'], ['Q E R C', 'habilidades'], ['F', 'interagir'], ['B', 'construir'], ['T', 'exército'], ['I', 'inventário'], ['1 a 7', 'ordens às tropas'], ['Tab', 'escolher o esquadrão que recebe as ordens'], ['Shift + 1 a 6', 'formações'], ['N', 'chamar a próxima wave'], ['V', 'ataque automático'], ['Z X e roda', 'girar e aproximar a câmera'], ['P', 'pausar']]
const touch = [['Polegar esquerdo', 'arraste para andar'], ['Botão grande', 'segure para atacar o inimigo mais próximo'], ['Botões ao redor', 'habilidades, esquiva e escudo'], ['Dois dedos', 'aproximar, afastar e girar a câmera'], ['Toque em uma construção', 'evoluir, reparar ou vender']]
const tips = [['castle', 'Proteja o castelo', 'A partida só termina quando ele cai. Se você tombar, renasce na fortaleza.'], ['hammer-nails', 'Construa entre as waves', 'Torres, muralhas e armadilhas seguram a horda. O minimapa mostra em vermelho de onde ela vem.'], ['rally-the-troops', 'Recrute tropas', 'Elas seguem você em formação, atacam sozinhas e saem para derrubar arqueiros e catapultas que ferem a base. Mais quartéis e níveis de castelo dão mais vagas.'], ['medal', 'Cuide dos veteranos', 'Quem sobrevive sobe de patente, até capitão e lenda. Levante os feridos chegando perto deles, ou construa um Hospital.'], ['crossed-swords', 'Combine habilidades', 'Use um par em até 5 segundos e a segunda sai melhorada. O botão dela brilha enquanto o par está valendo.'], ['campfire', 'Cuidado com a noite', 'Inimigos ficam mais fortes e as torres no escuro perdem alcance. Braseiros iluminam a defesa, e o saque é maior.'], ['auto-repair', 'Contrate construtores', 'No castelo ou no painel do exército. Eles reparam a base sozinhos e aceleram as obras.'], ['treasure-map', 'Explore', 'Minas, acampamentos, santuários e baús rendem recursos, bênçãos e equipamentos.'], ['card-random', 'Escolha cartas', 'A cada nível, uma de três melhorias. Algumas combinam entre si.']]
</script>
<template>
  <Janela title="Como jogar" wide @close="emit('close')">
    <div class="grid gap-4 landscape:grid-cols-2">
      <div class="flex flex-col gap-2"><div v-for="t in tips" :key="t[0]" class="papel flex items-center gap-3 p-2.5"><GIcon :name="t[0]!" size="2.6rem" /><div class="leading-tight"><b class="titulo text-[1.05rem]">{{ t[1] }}</b><p class="m-0 mt-0.5 text-[1.02rem]">{{ t[2] }}</p></div></div></div>
      <div class="cova p-3"><h3 class="mb-1.5 text-ouro">Controles</h3><div v-for="k in g.ui.touch ? touch : keys" :key="k[0]" class="flex items-center gap-3 border-b border-[#ffffff14] py-1"><b class="w-[9.5rem] shrink-0 text-[#fff1cd]">{{ k[0] }}</b><span>{{ k[1] }}</span></div></div>
    </div>
    <template #footer><button class="btn btn-azul" data-teste="rever-tutorial" @click="g.replayTutorial()">Fazer o tutorial</button><button class="btn btn-verde" data-teste="entendi" @click="emit('close')">{{ g.screen === 'jogo' ? 'Para a batalha' : 'Entendi' }}</button></template>
  </Janela>
</template>
