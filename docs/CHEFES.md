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

- **Teto** (`endure.most`): a perda de vida nunca passa de 1,7 vez o ritmo sem resistência, por mais dano que venha.

## Perigo contra herói forte

Motivo: com muitas cartas e itens, os chefes duravam, mas não ameaçavam. A mordida tirava 13% da vida por golpe, o roubo de vida devolvia 12% por segundo e o escudo das cartas segurava o resto.

A medida é o número de barras de vida, que já acompanha a força do herói (`BALANCE.boss.peril`). Com uma barra nada muda, então equipamento comum joga como antes.

| Barras | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- |
| Golpe comum tira ao menos, da vida do herói | 13% | 16% | 20% | 24% | 28% |
| Roubo de vida, teto por segundo | 8,9% | 7,1% | 5,9% | 5% | 4,4% |
| Ritmo dos golpes | +7% | +14% | +21% | +28% | +35% |
| Avisos mais curtos | 4% | 8% | 12% | 16% | 20% |
| Marcas extras aonde o herói vai estar | 0 | 1 | 1 | 2 | 2 |

- Golpes especiais tiram o mínimo vezes o multiplicador deles. Esse mínimo soma no máximo 65% da vida em 1,5 s: nenhum combo mata de vida cheia só por ele.
- O escudo segura metade de cada golpe. Cartas que reduzem dano tiram no máximo 30% do mínimo. Defesa erguida, aparada e esquiva valem por inteiro.
- O dano do chefe em tropas, torres e castelo não mudou por golpe; o ritmo maior também vale para elas.

Simulado (herói de 9.120 de dano, 5,1 golpes/s, 28.577 de vida, 721 de armadura, carta de escudo 3, solo, Inferno, wave 104, contra Mordrak, Darius e Galdor; uma semente por chefe, amostra pequena):

| | Menor vida, antes | Menor vida, agora | Quedas antes → agora |
| --- | --- | --- | --- |
| Guerreiro parado, sem desviar | 67 a 71% | 4 a 26% | 0 → 3 de 3 |
| Arqueiro parado, sem desviar | 2 a 73% | 1 a 9% | 1 → 3 de 3 |
| Guerreiro que desvia | 86 a 100% | 56 a 82% | 0 → 0 |
| Arqueiro que desvia | 100% | 82 a 90% | 0 → 0 |

O jogador automático desvia melhor do que uma pessoa. Repetir: `node scripts/perigo.mjs 104 9120 5.1 28577 721`. Falta a avaliação de quem joga.

## Barras de vida

Motivo: na wave 104, com cerca de 224 mil de dano por segundo, um jogador derrubou o chefe em três golpes.

- **Quantas:** `bossSeconds` calcula em quantos segundos o dano do herói derrubaria um chefe grande comum da mesma wave. Cada marca de `BALANCE.boss.bars.under` alcançada (20, 10, 5, 2,5 e 1,2 s) soma uma barra: até 3 nos mini-chefes e 6 nos demais. Vale nos modos com fúria.
- **Cada barra é uma vida inteira**, e nenhum golpe atravessa para a seguinte.
- **Traços:** um com 2 barras, dois com 4.
- **Postura:** com mais de uma barra, cada quebra exige mais e a queda dura menos (`firm`).
- **Espólio:** ao cair, o chefe abre três cartas raras ou melhores, sem gastar nível.

Duração simulada com arqueiro que desvia, sem cartas (não são partidas de pessoas):

| Situação | Mini-chefes | Chefes grandes | Ignarys |
| --- | --- | --- | --- |
| wave 52, fúria 37 | 3 barras, 40 a 47 s | 3 barras, 51 a 62 s | 116 s |
| wave 105, cerca de 224 mil de dano por segundo | 33 a 35 s | 5 barras, 69 a 72 s | 94 s |

Repetir: `node scripts/chefe-forte.mjs arqueiro 52 37`.

## Partes do corpo

Um chefe pode ter `parts` na ficha. Ignarys tem duas: asas (22% da vida dele) e cauda (10%). O dano numa parte também conta na vida do chefe.

- No ar, todo golpe pega nas asas. No chão vale o lado: a frente fere só o corpo, os lados ferem as asas e as costas ferem a cauda. Veneno e queimadura não contam.
- Tropas e torres causam 40% do dano em partes (`BALANCE.boss.parts`).
- Asas rasgadas derrubam o dragão para sempre, e Queda do Dragão e Rasante somem. Cauda quebrada acaba com a Rabada.
- O que resta de cada parte vai em `bs.pt`, opcional: partidas antigas abrem com todas inteiras.

Medido na wave 50 com o guerreiro, sementes 1 e 2: a luta passou de 31 s para 33 s (ativo) e seguiu em 37 s (passivo). A dificuldade não mudou.

## Acima da wave 100

Um modificador a partir da 101 e dois a partir da 151: Incendiário, Glacial, Vampírico, Tempestuoso, Corrompido, Blindado, Invocador, Berserker e Espectral. Todas as duplas permitidas são simuladas nos testes.

## A partir do nível 100 do herói

Conta o **nível do herói** quando o chefe nasce, não a wave. Abaixo do 100 nada muda. Regras em `data/bossLate.ts`, valores em `BALANCE.boss.late`, aplicação em `ascend` e `lateLife` (`entities/Boss.ts`).

| Faixa | Nível | O que traz |
| --- | --- | --- |
| I, Ascendido | 100 a 149 | atributos da escalada e um golpe novo |
| II, Exaltado | 150 a 199 | segundo golpe e fase final, nos últimos 15% da vida |
| III, Ancestral | 200 a 249 | mais uma marca no chão à frente do herói; uma barra mínima a mais |
| IV, Eterno | 250 em diante | atributos sobem até o nível 300 e param |

Os atributos sobem a cada nível. Com `k` = 1 no nível 100 e mais 1 a cada 50 níveis, cada um vale `1 + valor × k × peso`, por cima do que a wave já dá:

| Chefe comum (peso 1) | Nível 100 | 150 | 200 | 300 |
| --- | --- | --- | --- | --- |
| Vida | 1,5× | 2× | 2,5× | 3,5× |
| Dano | 1,35× | 1,7× | 2,05× | 2,75× |
| Armadura | 1,25× | 1,5× | 1,75× | 2,25× |
| Resistência (menos vida perdida por segundo) | 1,25× | 1,5× | 1,75× | 2,25× |

Minichefes têm peso 0,8 e lendas 1,2.

- **Por que a resistência conta tanto**: o fôlego (`endure`) já limita quanto da vida o chefe perde por segundo. Só aumentar a vida quase não alongaria a luta de um herói forte.
- **Golpes novos**: `cruz` abre quatro faixas e, 0,8 s depois, as quatro do meio. `colapso` cai de fora para dentro. Um teste confere que há saída andando, com meio segundo de reação.
- **Limites**: golpe comum tira no máximo 40% da vida do herói pela regra das barras, e o teto de 65% em 1,5 s continua.
- **Castelo e muralhas** levam o mesmo por golpe que antes. Como a luta dura mais, podem somar mais dano.
- **Não muda**: inimigos comuns, fúria da horda, modificadores por wave e modos. Sem fúria (Aventureiro), o chefe ganha os atributos e os golpes, mas segue com uma barra.
- **Na tela**: etiqueta "Pós-100", faixa e fase na barra do chefe, aviso na entrada, corpo um pouco maior e mais brasas.
- **Salvamento**: `bs.lv`, opcional. Chefe salvo antes desta versão termina a luta sem a escalada.
- **Recordes**: `RULES_VERSION` passou a 3.

As medições estão em `docs/BALANCEAMENTO.md`.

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
