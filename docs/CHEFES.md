# Chefes

Como as lutas contra chefes funcionam, onde se ajusta cada coisa e como medir uma mudança.

## Estados

| Estado | O que acontece | O que o jogador faz |
| --- | --- | --- |
| `livre` | persegue, bate e escolhe o próximo golpe | posiciona-se |
| `preparo` | aviso no chão; a mira acompanha o alvo e trava antes do golpe | sai da área ou, se for canalização, quebra a postura |
| `execucao` | corre em investida | sai da frente |
| `recuperacao` | parado e exposto | contra-ataca |
| `quebrado` | postura no chão | concentra o dano |
| `transicao` | muda de fase; quase não recebe dano por 1,5 s | recua |

- Depois que a mira trava, a área não se move mais. Um teste confere se dá tempo de sair andando de todos os golpes.
- O chefe não repete o último golpe se tiver outro pronto e prefere golpes de grupo quando está cercado.
- As fases só andam para a frente. Um golpe que cruza dois limites muda de fase uma vez.
- Se o chefe cai, os avisos dele somem na hora.
- Atordoar e congelar valem 50% em chefes e, repetidos em 12 s, 100%, 60% e 30% disso. Cada controle também abala a postura.
- Soldados percebem os avisos e saem. A chance vai de 50% a 90%, conforme o nível.
- Tropas causam 60% do dano em chefes: o exército ajuda, mas quem decide é o herói.

## Onde ajustar

- `app/game/data/enemies.ts`: ficha, golpes, fases, momento de entrada (`enter`) e dica de cada chefe.
- `app/game/data/balance.ts`, em `boss`: vida, dano, postura, exposição, controle e modificadores.
- `app/game/data/bossMods.ts`: modificadores acima da wave 100 e as duplas proibidas.
- `app/game/systems/BossSystem.ts` e `BossModSystem.ts`: regras. Nada ali conhece a tela.

Campos de um golpe: `windup` (aviso), `lock` (quanto antes do golpe a mira trava), `recover` (exposição), `cd` (recarga), `chain` (repetições), `crowd` (mínimo de aliados por perto), `stun`, `weak` (interrompível), `mirror` (ilusões), `phase` e `until`.

## Os nove

| Chefe | Mecânica própria | Entra em |
| --- | --- | --- |
| Brakk | o chicote apressa a horda | 35% da fila |
| Sir Corvo | salta em quem está longe | 60% |
| Ossário | remonta-se: interrompa a cura | 25% |
| Mordrak | salto marcado, corrida dupla e anéis | 45% |
| Galdor | se bater numa construção, perde o equilíbrio | 55% |
| Darius | guarda erguida: ataque pelas costas | 30% |
| Valthor | ilusões e cura interrompível; mantém distância | 50% |
| Ignarys | voa; pousa depois do mergulho ou com a postura quebrada. Asas e cauda quebram | 25% |
| Aetherion | três estilos: espada, magia e fúria | 60% |

## Fôlego contra herói muito forte

Um herói no modo solo da wave 52 (1.965 de dano, 4,3 ataques/s, 90% de crítico a 577%) derrubava mini-chefe em 2,4 a 5,1 s, sem contar cartas, e o chefe inteiro tirava cerca de 5% da vida dele. Mais vida não resolveria: puniria quem usa equipamento comum.

- **Fases:** nenhum golpe passa do limite da próxima fase (`endure` em `Boss.ts`).
- **Fôlego** (`BALANCE.boss.endure`): até 5,5% da vida por segundo (5% nas lendas), numa janela de 2,5 s, o dano entra inteiro. Acima disso o ritmo cresce com a raiz oitava do excesso. Vale para todas as fontes de dano, e a barra mostra "Resistindo".
- **Mordida** (`bite`): com fúria, um golpe comum do chefe tira ao menos 13% da vida do herói (fúria 40; menos, em proporção, abaixo disso), e os especiais conforme o multiplicador deles. A armadura não reduz esse mínimo.
- **Roubo de vida** contra chefe: até 12% da vida por segundo (`steal`).

Duração simulada, em segundos, jogador automático que desvia:

| Chefe (wave 52, fúria 37, arqueiro) | Antes | Depois | Depois, com 5× o dano |
|---|---:|---:|---:|
| Brakk | 2,5 | 11,2 | 8,8 |
| Sir Corvo | 2,7 | 12,0 | 9,4 |
| Ossário | 2,8 | 11,6 | 9,1 |
| Mordrak | 7,7 | 14,7 | 10,7 |
| Galdor | 12,3 | 17,2 | 12,3 |
| Darius | 13,5 | 17,6 | 12,2 |
| Valthor | 9,8 | 15,4 | 11,4 |
| Ignarys | 24,5 | 32,4 | 15,1 |

Com equipamento comum (guerreiro, `scripts/chefes.mjs`): wave 10, 29,8 → 30,3 s; wave 20, 30,2 → 33,2 s; wave 30, 31,2 → 32,7 s; wave 50, 28,2 → 36,5 s. São medianas de 2 ou 3 sementes, não partidas de pessoas. Repetir: `node scripts/chefe-forte.mjs arqueiro 52 37 5`.

## Partes do corpo

Um chefe pode ter `parts` na ficha. Ignarys tem duas: asas (22% da vida dele) e cauda (10%). O dano numa parte também conta na vida do chefe.

- No ar, todo golpe pega nas asas. No chão vale o lado: a frente fere só o corpo, os lados ferem as asas e as costas ferem a cauda. Veneno e queimadura não contam.
- Tropas e torres causam 40% do dano em partes (`BALANCE.boss.parts`).
- Asas rasgadas derrubam o dragão para sempre, e Queda do Dragão e Rasante somem. Cauda quebrada acaba com a Rabada.
- O que resta de cada parte vai em `bs.pt`, opcional: partidas antigas abrem com todas inteiras.

Medido na wave 50 com o guerreiro, sementes 1 e 2: a luta passou de 31 s para 33 s (ativo) e seguiu em 37 s (passivo). A dificuldade não mudou.

## Acima da wave 100

Um modificador a partir da 101 e dois a partir da 151: Incendiário, Glacial, Vampírico, Tempestuoso, Corrompido, Blindado, Invocador, Berserker e Espectral. Todas as duplas permitidas são simuladas nos testes.

## Salvamento

O estado do chefe vai em `enemies[].bs` e os avisos em `tele`, ambos opcionais. Partidas antigas abrem com a fase deduzida da vida. Recarregar no meio de um golpe mantém golpe, mira, tempo restante e quem já foi atingido.

## Medir uma mudança

```bash
node scripts/chefes.mjs guerreiro,arqueiro,mago,paladino 1,2,3,4,5,6 10
```

O comando luta a partir de partidas fixas em `tests/fixtures`, com o herói passivo (ignora os avisos) e ativo (desvia e usa habilidades). As partidas das waves 30 em diante são assistidas, e da wave 20 em diante o castelo é restaurado a cada passo: servem para comparar chefes, não para dizer até onde se chega. Não refaça as partidas com `--gravar`: isso troca a base de comparação.

## Duração de Aetherion na wave 100

O roteiro sugere de 120 a 180 s como hipótese. Com o castelo restaurado a cada passo e partidas preparadas pelo comparador (`scripts/estrategias.mjs`, nível 80), a luta durou:

| Montagem | Herói | Semente | Duração |
| --- | --- | --- | --- |
| Herói | Guerreiro | 1 | 41 s |
| Herói | Arqueiro | 1 | 42 s |
| Híbrida | Guerreiro | 1 | 168 s |
| Híbrida | Guerreiro | 2 | 49 s |
| Exército | Guerreiro | 1 | 71 s |
| Torres | Guerreiro | 1 | 73 s |

A vida dele ficou como está, e a duração continua abaixo da sugerida na maioria das montagens. O multiplicador já é 6, acima do teto de 4 do roteiro, e quase todas as fortalezas automáticas caem entre as waves 100 e 104. Mais vida alongaria uma luta que já derruba o castelo. Falta a opinião de pessoas que cheguem lá.
