# Heróis, cartas e equipamento

## Os quatro

| Herói | Vida | Dano | Armadura | Alcance | Liderança | Habilidades (recarga em s) |
| --- | --- | --- | --- | --- | --- | --- |
| Guerreiro | 260 | 24 | 16 | corpo a corpo | 2 | Investida 7, Provocação 13, Grito de Guerra 22, Terremoto 32 |
| Arqueiro | 170 | 21 | 7 | 15 m | 1 | Disparo Perfurante 6, Armadilhas 11, Flechas Múltiplas 9, Chuva de Flechas 30 |
| Mago | 150 | 26 | 5 | 13,5 m | 1 | Bola de Fogo 4,5, Congelamento 12, Teletransporte 8, Meteoros 34 |
| Paladino | 230 | 25 | 13 | corpo a corpo | 4 | Luz Sagrada 7, Proteção Coletiva 15, Bênção Curativa 13, Ressurreição 60 |

Valores de base, em `app/game/data/heroes.ts`. As habilidades abrem nos níveis 1, 2, 4 e 6.

## Caminhos

No nível 8 o herói escolhe um de três caminhos; no 16 a suprema evolui. A escolha pode ser adiada por dois níveis. Cada caminho tem passiva, habilidade alterada, suprema evoluída e três cartas próprias (`specs.ts`, `SpecSystem.ts`).

- **Guerreiro:** Berserker, Guardião, Comandante.
- **Arqueiro:** Atirador de Elite, Caçador, Arqueiro Elemental.
- **Mago:** Piromante, Criomante, Necromante.
- **Paladino:** Inquisidor, Protetor, Sacerdote.

## Evoluções do caminho

Depois do caminho, o herói evolui mais três vezes na mesma partida (`evolutions.ts`, `EvolutionSystem.ts`): são 5 classes por caminho, 15 por herói e 60 no total.

| Degrau | Nível | Opções por caminho | O que traz |
| --- | --- | --- | --- |
| Classe avançada | 24 | 2 | atributos e o efeito de uma carta |
| Classe mestre | 40 | 2 | atributos, cartas do caminho e uma regra nova |
| Classe lendária | 60 | 1 | atributos e a forma lendária, por 10 s depois da suprema |
| Ascensão | 100, 150, 200… | automática | +6% de dano e +6% de vida, sem limite |

- A escolha da mestre não depende da avançada. Pode ser adiada por dois níveis, como o caminho.
- As regras novas têm gatilho (habilidade, eliminação, ferimento ou tempo) e recarga. O dano delas conta como contínuo: não aciona cartas nem outras regras, então nada se encadeia sem fim.
- Com a classe lendária, a Ressurreição pode ser usada mesmo sem soldado caído, para abrir a forma.
- O texto de cada classe é montado a partir dos números (`evoText`), então descrição e regra não se separam.
- Save: campo opcional `evos`. Partida antiga abre sem ele e recebe as escolhas pendentes, uma por vez.

## Carta automática

Sem escolha em 10 s (`BALANCE.autoCard`), sai a melhor das três (`autoPick`): sem conflito, mais rara, que feche combinação. Liga e desliga na tela das cartas e em Configurações; vem ligada. Caminho e evolução nunca são escolhidos pelo jogo.

## Defesa ativa

- **Esquiva:** gasta 30 de 100 de energia. Escapar de um golpe nos primeiros 0,24 s é esquiva perfeita e libera um contra-ataque de 2,2 vezes o dano.
- **Bloqueio** (Guerreiro e Paladino): passa só 25% do dano que vem da frente. Erguer o escudo até 0,2 s antes do golpe apara tudo.

## Reações elementais

| Situação | Golpe | Efeito |
| --- | --- | --- |
| alvo molhado ou lento | raio | +35% e salta para quem está perto |
| alvo congelado | físico forte | +50% e estilhaça |
| alvo envenenado | fogo | queima o veneno de uma vez |
| alvo lento por gelo | fogo | +25% e descongela |
| alvo sangrando | arcano | +15% |
| morto-vivo | sagrado | +30% |

Uma reação por inimigo a cada 1,5 s e no máximo cinco por passo. Elas nunca se encadeiam.

## Cartas

- A raridade é sorteada antes da carta: ter mais cartas comuns não muda a chance das raras.
- O que combina com o que você já tem aparece mais; o que atrapalha, menos.
- Três cópias de uma base abrem uma evolução com três ramos, e escolher um exclui os outros.
- Sem exército ou sem obras (modo Solo), as cartas que não fariam nada ficam de fora do sorteio (`ProgressionSystem.ts`).

### Cartas de posição, ritmo e risco

São 28, no fim de `UPGRADES`: 16 gerais e 3 por herói. Os bônus de dano delas somam entre si (`cardDeals`, em `CardSystem.ts`) em vez de multiplicar, para muitas cartas juntas não dispararem o dano. As que ferem sozinhas (Lâminas, Vórtice, Colunas, Passo do Vento, Retaliação) contam como dano contínuo e não acionam outras cartas.

### Espólio do chefe

Chefe vencido abre três cartas com raridade mínima: rara nos mini-chefes, épica nos grandes, lendária nas lendas. Não gasta nível e tem uma troca. A fila (`World.spoils`) é salva.

## Equipamento

Dez espaços, seis raridades, quatro conjuntos com bônus de 2 e 4 peças. A forja aprimora até `2 + 2 × nível do Ferreiro`. Raras e épicas têm um encaixe de runa; lendárias, dois; míticas, três. Materiais raros só saem de chefes.
