# Eras, hordas e eventos com decisão

Onde está: `data/eras.ts` (eras e regras), `data/waves.ts` (tipos e plano), `EraSystem.ts` (regras em campo), `ChoiceSystem.ts` (decisões), `data/worldEvents.ts` (catálogo). Números em `BALANCE.era` e `BALANCE.choices`.

## Eras

| Waves | Era | Regra |
|---|---|---|
| 1–10 | Fundação | Obras 30% mais rápidas |
| 11–20 | Invasão | O último quarto da horda entra pelo lado com menos torres, decidido na hora |
| 21–30 | Corrupção | 16% dos abatidos deixam poça que fere aliados; fogo, luz e golpe sagrado impedem |
| 31–40 | Guerra dos Reinos | Toda horda tem um general: a 15 m dele os inimigos sofrem 25% menos dano |
| 41–50 | Grande Inverno | Longe do fogo, aliados andam 12% mais devagar e não se recuperam na preparação. Nome e clima mudam com o mapa |
| 51–75 | Dragões | Rasante com faixa de fogo avisada 2,3 s antes, a cada 34 s de combate |
| 76–99 | Apocalipse | Um terço da horda sai de duas fendas no vale; 3,5 s sobre uma delas a fecha |
| 100 | Último Cerco | Oito lados, e até dez nomes do memorial voltam a campo |
| 101+ | Ascensão | Cada dezena junta duas regras, sorteadas pela semente da partida |

Cada era também muda luz, neblina, clima e a cobertura do chão e da folhagem (`uEra`).

## Tipos de wave

São 25. O plano nunca repete um tipo dentro de quatro waves nem o lado principal da wave anterior, usando o histórico salvo em `era.kinds` e `era.sides`. Waves marcadas (15, 20, 25, 30, 50, 75, 100) têm tipo fixo e podem quebrar a regra do tipo. Com chefe em campo não saem tipos que têm alvo próprio.

Ritmo: a wave depois de um chefe tem orçamento ×0,85 e a anterior ao próximo, ×1,1. A fila comum tem teto de 200; o que passaria disso vira tropa de elite com a mesma ameaça.

Reforço por batedor que escapa: 5% cada, até 30%, sempre anunciado na tela. Não existe bônus escondido por jogar bem.

## Eventos com decisão

Quinze eventos com decisão, cada um com duas ou três alternativas. Cinco deles valem até o fim da partida (`JORNADA.md`). A última não custa nada e é a que vale se o tempo acabar. Não começam com chefe em campo, castelo abaixo de 35% ou herói caído, e o cartão se recolhe se isso acontecer. A partida não para. As decisões ficam em `era.log` e aparecem no Memorial.

## Salvamento

`era` é opcional em `RunSnapshot`; inimigos ganharam `mk`, `sd`, `sp` e `pz`, também opcionais. Partidas antigas abrem com a era certa para a wave delas e o plano que já estava na tela.

## Medir

`node scripts/ritmo.mjs <herói> <sementes> <wave final> [mapa]` mostra, por tipo, duração, segundos sem combate, menor vida do castelo e inimigos devolvidos à estrada.

Em 01/01/2027, com o jogador automático no Vale de Esmeralda até a wave 22: 5 de 8 partidas chegaram ao fim. Uma wave comum dura de 25 a 75 s, com cerca de 20 s até o primeiro contato, que é a caminhada da estrada. Três inimigos presos foram devolvidos à estrada nas oito partidas.
