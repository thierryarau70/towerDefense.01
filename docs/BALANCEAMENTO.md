# Balanceamento

Os números ficam em `app/game/data/balance.ts`. Nada é fixado dentro das regras.

> Todos os resultados desta página são de um **jogador automático**, não de pessoas. Ele luta mal, não explora, não busca cristais e compra por uma regra simples. Serve para comparar caminhos e achar o que quebrou, não para prever até onde alguém chega.

## Curvas

| Wave | Vida do inimigo | Dano | Armadura |
| --- | --- | --- | --- |
| 1 | 1,0× | 1,0× | 1,0× |
| 10 | 1,9× | 1,4× | 1,1× |
| 25 | 4,7× | 2,5× | 1,3× |
| 50 | 12,7× | 4,8× | 1,6× |
| 100 | 40,6× | 11,8× | 2,2× |
| 200 | 142,6× | 34,0× | 3,4× |

Mapa, modo e dificuldade multiplicam por cima. Nos modos sem ser sobrevivência vale a força da horda (`w.level`), não o número da wave (`MODOS.md`).

- **Redução por armadura:** `armadura / (armadura + 60)`, com a armadura do alvo.
- **Crítico:** 5% e 1,6 vez, de base. Recarga reduzida: no máximo 60%. Roubo de vida: no máximo 40%.
- **Chefes:** vida 3× (mini), 3,6× (chefe) e 6× (lenda); dano 1,15×, 1,25× e 1,3×. Ver `CHEFES.md`.

## Tempo entre waves

`BALANCE.waves.prep(n)`: 60 s até a wave 20; depois cai cerca de 0,4 s por wave, até 35 s na 80, e para. Antes de chefe, no mínimo 45 s (`bossPrep`).

- Modo e dificuldade multiplicam (`prepFor`, em `ModeSystem.ts`), com piso de 20 s. A Blitz começa abaixo do piso e mantém o ritmo dela, cerca de 8 s.
- Avisos aos 20 e aos 10 s, com som no último; o número pulsa nos 10 finais. A primeira wave com pausa menor é anunciada.
- Chamar a wave na hora paga o mesmo que pagava com a pausa antiga de 20 s; esperar reduz na proporção. Assim a pausa maior não virou ouro.
- Motivo do fim em 35 s: cartas, conserto e uma rodada de obras e recrutas continuam cabendo. Testes em `tests/unit/preparo.test.ts`.

## Construir e treinar

**O problema.** Sem nenhuma torre ou tropa paga, o arqueiro automático passava da wave 103 com o castelo inteiro. Três causas: o golpe do herói cresce com forja, cartas e caminho e atravessava a horda; as 17 torres que o castelo dá de graça faziam a parte das construções; e o castelo perdia várias vidas por wave, recompradas na hora com o ouro que sobrava.

**O que mudou** (`PhalanxSystem.ts`). Entra aos poucos, da wave 20 à 100. Não vale no Aventureiro, nos modos com roteiro nem onde não se pode construir. Chefes não mudaram.

| Regra | Valor |
| --- | --- |
| Formação cerrada: o herói fere menos o inimigo comum | até 60% a menos, e no máximo 6% da vida dele por golpe |
| Golpe de tropa treinada ou torre do jogador abre a formação | 6 s, em 6 m; o herói fere 35% a mais na brecha |
| Atordoar ou congelar | metade do corte |
| Guarnição: 16 torres, 40 de tropa ou a soma das partes | protege o castelo em até 30% e permite o conserto inteiro em combate |
| Muralha vazia | castelo leva até 80% a mais, e cada conserto em combate devolve 8%, com espera |
| Depois da wave 40, torre e tropa do jogador crescem com a horda | dano e resistência |

Torre que veio com o castelo só conta se for evoluída além do que ele dá. Invocados não contam.

**Medição.** Jogador automático, Vale Esmeralda, começando na wave 100 com o mesmo nível e a mesma renda; parada na 103. Sementes 1 e 2.

| Estratégia | Herói | Antes | Agora |
| --- | --- | --- | --- |
| Herói sozinho | Guerreiro | cai na 100, 100 (7 min) | cai na 100, 100 (1 min) |
| Herói sozinho | Arqueiro | 103+, 103+ | cai na 100, 100 (1 min) |
| Só torres | Guerreiro | 103+, 103+ | 103+, 103+ |
| Só torres | Arqueiro | 103+, 103+ | 103+, 103+ |
| Só exército | Guerreiro | 103+, 102 | 103+, 102 |
| Só exército | Arqueiro | 103+, 100 | 102, 102 |
| Híbrida | Guerreiro | 103+, 102 | 103+, 102 |
| Híbrida | Arqueiro | 103+, 103+ | 103+, 103+ |

Com 38 torres no início, "só torres" terminava com 0 a 10 de pé e agora termina com 25 a 31. Só exército segue como o caminho mais apertado dos três. Duas sementes é amostra pequena, e falta ouvir quem joga. Na wave 60, com uma semente, o guerreiro sozinho caiu na 60 com a regra antiga e na 63 com a nova: ali a formação ainda está pela metade.

Repetir com a regra antiga: `REGRA=antiga MAIS=3 node scripts/estrategias.mjs pronta 100 1,2 guerreiro,arqueiro sozinho,sotorres,soexercito,hibrida esmeralda`.

## Cinco estratégias comparadas

Versão: código da 2.0 em 01/01/2027. Modo sobrevivência, Veterano, Vale Esmeralda. Cada estratégia divide o que ganha de um jeito (`PLANS` em `tests/helpers/estrategia.ts`) e escolhe cartas, caminho e fortaleza que combinam. "+" quer dizer que ainda estava de pé quando a medição parou.

### Partida inteira, da wave 1, até no máximo a 60 (sementes 1, 2 e 3)

Equipamento: só o que caiu na partida.

| Estratégia | Herói | Wave alcançada | Minutos | Dano: herói / exército / torres (%) |
| --- | --- | --- | --- | --- |
| Herói | Guerreiro | 14, 16, 19 | 16, 20, 22 | 42 / 20 / 34 |
| Exército | Guerreiro | 18, 18, 12 | 22, 23, 14 | 20 / 40 / 37 |
| Economia | Guerreiro | 10, 10, 10 | 10, 12, 11 | 26 / 16 / 54 |
| Torres | Guerreiro | 17, 20, 38 | 19, 25, 78 | 38 / 21 / 39 |
| Híbrida | Guerreiro | 20, 10, 9 | 25, 13, 10 | 26 / 24 / 46 |
| Herói | Mago | 10, 17, 25 | 11, 18, 34 | 65 / 7 / 23 |
| Exército | Mago | 13, 18, 18 | 13, 20, 20 | 59 / 15 / 23 |
| Economia | Mago | 60+, 32, 60+ | 131, 54, 148 | 28 / 37 / 33 |
| Torres | Mago | 29, 27, 60+ | 38, 41, 136 | 53 / 11 / 35 |
| Híbrida | Mago | 60+, 29, 19 | 128, 43, 21 | 63 / 13 / 22 |

- **O começo decide.** Quem passa das waves 10 a 20 com o castelo crescendo tende a disparar; quem fica no castelo 2 ou 3 cai. O castelo 3 pede 2 cristais, e o automático não sai para buscá-los.
- **A variação é enorme.** Uma versão anterior do automático, com outra ordem de compras, levou a economia com guerreiro às waves 36, 43 e 41; esta caiu três vezes na 10. Diferenças pequenas entre estratégias não significam nada aqui.
- **Apostar no herói ou no exército** nunca passou da wave 30, em nenhuma das duas versões do automático. As outras três passaram. Para o herói o número é pessimista: uma pessoa desvia e usa habilidades melhor.

### Partidas prontas (sementes 1 e 2)

Cada uma começa na wave pedida, para no máximo dez waves, com o mesmo nível de herói, o mesmo equipamento de base e o mesmo ouro estimado. Só a divisão dos gastos muda. O ouro suposto é de cinco vezes os prêmios de wave; as partidas inteiras que chegaram à 60 tiveram de 12 a 28 vezes, então é uma suposição baixa.

**Wave 100 (herói nível 80)**

| Estratégia | Herói | Wave alcançada | Minutos | Dano: herói / exército / torres (%) |
| --- | --- | --- | --- | --- |
| Herói | Arqueiro | 109+, 109+ | 19, 25 | 90 / 2 / 7 |
| Exército | Arqueiro | 100, 109+ | 2, 22 | 72 / 4 / 22 |
| Economia | Arqueiro | 104, 103 | 15, 12 | 64 / 7 / 26 |
| Torres | Arqueiro | 103, 109+ | 12, 33 | 66 / 4 / 28 |
| Híbrida | Arqueiro | 109+, 101 | 30, 5 | 84 / 4 / 11 |
| Herói | Guerreiro | 101, 100 | 4, 1 | 45 / 22 / 28 |
| Exército | Guerreiro | 109+, 101 | 24, 5 | 54 / 32 / 12 |
| Economia | Guerreiro | 100, 109+ | 19, 34 | 44 / 14 / 40 |
| Torres | Guerreiro | 109+, 109+ | 27, 29 | 64 / 17 / 17 |
| Híbrida | Guerreiro | 102, 102 | 8, 8 | 39 / 30 / 28 |

**Wave 200 (nível 130)**

| Estratégia | Herói | Wave alcançada | Minutos | Dano: herói / exército / torres (%) |
| --- | --- | --- | --- | --- |
| Herói | Arqueiro | 209+, 209+ | 20, 19 | 99 / 0 / 0 |
| Exército | Arqueiro | 209+, 209+ | 22, 25 | 96 / 4 / 0 |
| Economia | Arqueiro | 209+, 209+ | 22, 19 | 96 / 2 / 2 |
| Torres | Arqueiro | 209+, 209+ | 21, 18 | 96 / 2 / 2 |
| Híbrida | Arqueiro | 209+, 209+ | 25, 21 | 96 / 3 / 0 |
| Herói | Guerreiro | 204, 209+ | 17, 20 | 90 / 6 / 3 |
| Exército | Guerreiro | 209+, 209+ | 22, 23 | 84 / 15 / 1 |
| Economia | Guerreiro | 209+, 209+ | 19, 17 | 86 / 9 / 4 |
| Torres | Guerreiro | 209+, 209+ | 23, 22 | 88 / 7 / 4 |
| Híbrida | Guerreiro | 209+, 209+ | 22, 20 | 70 / 24 / 6 |

**Wave 300 (nível 180)**

| Estratégia | Herói | Wave alcançada | Minutos | Dano: herói / exército / torres (%) |
| --- | --- | --- | --- | --- |
| Herói | Arqueiro | 309+, 309+ | 18, 18 | 99 / 0 / 0 |
| Exército | Arqueiro | 309+, 309+ | 20, 20 | 97 / 2 / 0 |
| Economia | Arqueiro | 309+, 309+ | 18, 15 | 98 / 2 / 0 |
| Torres | Arqueiro | 309+, 309+ | 18, 21 | 98 / 0 / 0 |
| Híbrida | Arqueiro | 309+, 309+ | 27, 21 | 98 / 1 / 0 |
| Herói | Guerreiro | 309+, 309+ | 21, 19 | 94 / 5 / 2 |
| Exército | Guerreiro | 309+, 300 | 24, 2 | 90 / 7 / 0 |
| Economia | Guerreiro | 309+, 309+ | 20, 18 | 88 / 10 / 2 |
| Torres | Guerreiro | 309+, 309+ | 20, 18 | 91 / 6 / 3 |
| Híbrida | Guerreiro | 309+, 309+ | 21, 17 | 89 / 8 / 3 |

- **A wave 100 é o muro.** Onze das 20 fortalezas caíram entre ela e a 104, sete delas em menos de dez minutos.
- **Depois disso o herói faz quase tudo.** Nas waves 200 e 300 ele responde pela maior parte do dano em todas as estratégias, e as torres ficam em poucos pontos. Nessas condições o jogo fica mais fácil na 200 do que na 100.
- **Nenhum número foi mudado por causa disso.** O resultado depende do nível e do ouro supostos. Antes de mexer, vale ver uma partida de pessoa que passe da 100. Se confirmar, o lugar certo é o crescimento de dano das torres (`building.levelStat`) ou o das cartas do herói depois da wave 100.

O teste automático não compara mais a fatia gasta em economia: no cenário pronto todas as estratégias erguem as oito produções e param no limite do castelo. Em 8 sementes, a estratégia Economia ficou na frente em 4 antes das cartas Aprimoradas e em 1 depois.

## Repetir

```bash
node scripts/estrategias.mjs inteira 60 1,2,3 guerreiro,mago heroi,exercito,economia,torres,hibrida esmeralda -v
```

```bash
node scripts/estrategias.mjs pronta 100,200,300 1,2 guerreiro,arqueiro heroi,exercito,economia,torres,hibrida esmeralda -v
```

`tests/unit/estrategias.test.ts` garante a cada push que as cinco passam da wave 6.

## Fúria da horda

Dado humano que motivou: com itens muito bons, a wave 30 ainda estava fácil. O jogo olha o resultado de cada wave e a força do herói (`FurySystem.ts`, constantes em `BALANCE.fury`).

| Wave vencida com | Herói forte | Herói comum |
| --- | --- | --- |
| castelo perdendo até 1% e herói sempre acima de 70% | +3 | +1, só da wave 20 em diante |
| castelo até 4% e herói acima de 45% | +1 | 0 |
| castelo mais de 10% ou herói abaixo de 15% | −2 | −2 |
| castelo mais de 20% ou queda do herói | −4 | −4 |

- Herói forte: 1,35 vez a força comum da classe naquela wave (`BALANCE.fury.power`), medida em partidas simuladas com equipamento comum.
- Vale da wave 8 em diante, de 0 a 40. Cada ponto: +9% de vida, +5% de dano, +3% de ouro e experiência, +0,5 ponto de chance de elite.
- Fica fora do Aventureiro, da campanha, do desafio diário, da blitz, da caçada e do campo de testes.
- Aparece ao lado da era, com explicação ao tocar. É salva na partida (`fury?`); partida antiga começa em 0 e sobe nas waves seguintes.

Jogador automático, estratégia híbrida, uma semente por linha (amostra pequena, não prevê pessoas):

| Partida | Wave final sem fúria | Com fúria | Fúria no fim |
| --- | --- | --- | --- |
| mago, itens comuns | 24 | 24 | 0 |
| guerreiro, itens comuns | 25 | 25 | 0 |
| arqueiro, dez itens lendários ou míticos +8 | 34 | 29 | 29 |

Falta a avaliação de quem joga: se a wave 30 com itens fortes ficou no ponto.

## Horda à altura

Motivo: na wave 104, no Inferno e no mapa mais difícil, com 9.120 de dano, 5,1 ataques por segundo e 721 de armadura, um espadachim inimigo caía em 0,07 s e um golpe dele tirava 0,06% da vida. A fúria estava em 4 e sobe devagar demais para isso.

`foeMatch` (`FurySystem.ts`, constantes em `BALANCE.match`) mede o herói contra um espadachim da wave, na hora em que cada inimigo nasce:

- **Vida:** se ele cairia em menos de 0,6 s, a vida dos inimigos comuns cresce na proporção elevada a 0,95, até 40 vezes. Mais dano nunca deixa a luta mais longa.
- **Golpe no herói:** se tiraria menos de 1,2% da vida, cresce do mesmo jeito, até 25 vezes e nunca mais que a vida elevada a 1,5.
- **Roubo de vida** contra esses inimigos: até 8% da vida por segundo.
- **Tropas e torres** causam mais dano na mesma medida, para não perderem força por causa do herói. O castelo e o exército não sofrem mais por golpe.
- **Ouro e experiência** sobem com a raiz quarta da vida extra.
- Vale nos mesmos modos da fúria, da wave 8 em diante. Aparece ao lado dela (×7,3, por exemplo). Chefes usam as barras de vida, não isto.

Simulado com o equipamento acima (arqueiro automático, modo solo, Inferno, Abismo, wave 104, 2 sementes):

| | Sem medida | À altura |
| --- | --- | --- |
| Vida e golpe dos inimigos | 1 e 1 | 7,3 e 16,6 vezes |
| Acertos por inimigo | 11 a 14 | 27 a 30 |
| Menor vida do herói na wave | 91 e 100% | 66 e 48% |

Repetir: `node scripts/horda-forte.mjs 104 9120 5.1 28577 721 4`. Falta a avaliação de quem joga.

## Chefes a partir do nível 100 do herói

Mesma partida, com e sem a escalada: Guerreiro automático que desvia, fortaleza Híbrida, 2 sementes, contra Darius, Mordrak e Aetherion. Duração média até o chefe cair:

| Nível do herói | Sem | Com | Diferença |
| --- | --- | --- | --- |
| 100 | 82 s | 115 s | 1,4× |
| 150 | 82 s | 142 s | 1,7× |
| 200 | 81 s | 161 s | 2,0× |
| 300 | 91 s | 214 s | 2,4× |

No 300 ficou de fora o par de Aetherion da semente 1: sem a escalada, o jogador automático não o derrubou em 400 s.

- Sem a escalada a luta durava o mesmo do nível 100 ao 300. É isso que ela corrige.
- Com Arqueiro, Mago e Paladino (1 semente, níveis 100, 200 e 300) o chefe também caiu, menos Aetherion contra o Paladino no 300, que passou de 400 s. Por isso a resistência baixou de 0,3 para 0,25 e o crescimento para no 300. Depois do ajuste essa luta levou 317 s. **As demais linhas foram medidas antes do ajuste** e não foram refeitas.
- Nenhum desses heróis caiu desviando. Num ensaio anterior, também com 0,3, o Arqueiro que ignora os avisos caiu 7 vezes contra Aetherion no nível 200 e não venceu em 270 s.
- Com a horda junto, 10 waves seguidas (2 sementes, estratégia Herói): o Guerreiro na 200 perdeu a fortaleza em 1 de 2 partidas com e sem a escalada; o Arqueiro na 300, em 1 de 2 com e em nenhuma sem. É amostra pequena demais para concluir.

**Limites destes números**: a luta isolada não tem horda, e o castelo é restaurado a cada passo. O nível suposto para cada wave é uma estimativa. O jogador automático desvia sempre no tempo certo, e às vezes fica preso longe do chefe. Nada disso prova que o equilíbrio está bom para pessoas.

```bash
node scripts/chefes-100.mjs guerreiro 100,150,200 comum darius,aetherion ativo hibrida 1
```

Com `SEM100=1` na frente, o comando desliga a escalada.

## Cartas Aprimoradas

Dez cópias da mesma carta a tornam Aprimorada (`SUPREME`, `capOf`, `rankOf` e `spareOf` em `data/upgrades.ts`).

- Até o limite antigo (`max`), cada cópia vale o mesmo de antes. Dali até a décima, cada uma vale uma Maestria (+1% de dano e de vida).
- Na décima: efeito 1,5 vez (arredondado para cima nos efeitos por nível), mais 5% de dano e de vida. O que a carta cobra não aumenta. Recompensa imediata vale em dobro.
- Ficam de fora as cartas de cópia única, os ramos de evolução e a Maestria.
- Tetos que seguram o exagero: Última Defesa e Último Bastião até 75% menos dano, Égide Arcana até 90%, Irmandade até 60%.
- A chance de repetir uma carta cresce 35% por cópia, dentro da raridade.

Medição por sorteio simulado, 12 sementes, sem combate: quem sempre pega a carta que mais tem consegue a primeira no nível 38 (mediana; de 26 a 70), 5,4 no nível 120 e 15,4 no nível 240. A escolha automática consegue a primeira no nível 148 (mediana). Não mede o efeito na dificuldade das lutas.
