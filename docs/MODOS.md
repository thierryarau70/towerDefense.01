# Modos, dificuldades e progressão

Dados em `app/game/data/modes.ts`. Regras aplicadas por `rulesOf()` e `app/game/systems/ModeSystem.ts`. Sem nenhuma opção, as regras são neutras: a **Sobrevivência em Veterano é idêntica à de antes** (comparada passo a passo com a versão anterior em 2 mapas e sementes).

## A ideia central: `w.level`

`w.level` é a força da horda. Na sobrevivência ela é a própria wave; nos outros modos, `rules.level(wave)`. Tudo o que escala (vida, dano, recompensas, itens) usa `w.level`. Contadores, recordes e prazos continuam na wave.

## Modos

| Modo | Fim | Particularidade |
|---|---|---|
| Sobrevivência | castelo cai | o jogo de sempre |
| Campanha | objetivos ou queda | cinco capítulos, abertos em ordem |
| Blitz | 12 minutos | força sobe 2 por wave, tudo rende mais |
| Desafio diário | castelo cai | herói, mapa, semente e duas variações iguais para todos; vira à meia-noite de Brasília; não usa a conta |
| Caçada a chefes | nove chefes | só chefes, com pouca escolta |
| Sobrevivente solo | herói cai | sem exército e sem obras |
| Comandante | castelo cai | herói fraco, exército maior |
| Hardcore | herói ou castelo cai | uma vida |
| Campo de testes | quando quiser | recursos infinitos; não grava nem muda a conta |

## Dificuldades

Não mexem só em vida e dano. Pesadelo acrescenta elites, um lado a mais e a regra "Reservas", que põe o fim da horda onde faltam torres. Inferno acrescenta generais, começa os chefes com os golpes da segunda fase e dá a eles dois modificadores.

## Simulações com jogador automático

`node scripts/modos.mjs campanha:1,blitz veterano,inferno 2 1500`. **Não são testes humanos**: o automático é simples, não explora e decide mal. Servem para comparar.

- Campanha 1, 2 e 4: vencidas em 7, 9 e 11 waves. Capítulo 3: vencida em Aventureiro com arqueiro; nas outras três tentativas o automático demorou a evoluir o castelo ao nível 4. Capítulo 5: resistiu 25 minutos, sem procurar as fendas.
- Blitz: vencida em Aventureiro e Veterano, resultado misto em Pesadelo e Inferno.
- Sobrevivência em cerca de 22 minutos, wave alcançada: Aventureiro 17 a 18 ou mais, Veterano 13 a 19 ou mais, Pesadelo 12 a 20, Inferno 4 a 19.

O capítulo 3 merece um teste com uma pessoa antes de publicar.

## Progressão

- **Relatório** (`ReportSystem.ts`): dano por origem, quem feriu o castelo, economia, baixas, capitão, linha por wave (até 240) e no máximo três conselhos, todos tirados dos números da partida.
- **Recordes** (`core/records.ts`): separados por modo, dificuldade, versão das regras (`RULES_VERSION`) e capítulo. Registros antigos ficam como "regras da 1.0". Ao mudar o equilíbrio de forma que recordes deixem de ser comparáveis, aumente `RULES_VERSION`.
- **Missões** (`data/missions.ts`): duas por dia e duas por semana, com teto de 6 e 4. Não vencem.
- **Salão dos Heróis**: troféus, 16 brasões, recordes, memorial, bestiário (27) e coleções.
- **Cartaz** (`utils/cartaz.ts`): imagem 1080 × 1350 feita no aparelho, sem apelido nem dado da conta.

## Salvamento

Campos novos e opcionais em `RunSnapshot`: `goals`, `sealed`, `slain`, `report`; em `opts`: `mode`, `diff`, `chapter`, `day`, `twists`. Partidas e contas antigas abrem com valores padrão. Wave 150 com exército cheio: 57 a 59 KB, frente ao limite de 400 KB da nuvem.
