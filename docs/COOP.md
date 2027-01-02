# Cooperativo: 2 a 4 jogadores

**Situação em 02/01/2027.** Etapa 1 de 4 pronta: a partida aceita vários heróis, com regras, mapa e dificuldade próprios, e tudo isso roda em teste. **Ainda não dá para jogar com outra pessoa**: não há sala na tela, servidor nem botão no menu, de propósito. O protótipo de rede em `experimentos/coop/` continua isolado e ainda usa o formato antigo, herói e comandante.

| Etapa | O que entrega | Situação |
|---|---|---|
| 1 | Vários heróis na mesma partida, sem mudar o solo | pronta |
| 2 | Sala com código, telas, vários heróis desenhados, servidor local para dois aparelhos na mesma rede | próxima |
| 3 | Servidor na internet | depende de conta e autorização do dono do projeto |
| 4 | Equilíbrio com pessoas, reconexão, resultado final | depois |

## Regras aprovadas

- **Herói, cartas, nível, itens, recursos e tropa:** de cada um. Prêmio de wave, ouro, experiência e materiais chegam inteiros a todos; cada um recebe o próprio item. Dá para doar recursos.
- **Castelo:** um só. Caiu, todos perdem. Melhorias dele usam a bolsa de quem pediu.
- **Construções:** defendem o grupo e qualquer um conserta; só o dono evolui ou vende. O limite de cada tipo é de cada jogador (60% do limite solo). Tipos com limite 1 ou 2 são do reino.
- **Exército:** cada um treina e comanda o seu. As vagas de cada um são 75%, 66% ou 62% das vagas solo, e o total nunca passa do teto do jogo.
- **Queda:** um colega de pé a 3,2 m por 3 s levanta o herói com 40% da vida. Sem ajuda, vale o tempo de sempre.
- **Alvos:** inimigos procuram o mais próximo, como no solo. Chefes revezam entre os heróis por perto, e provocar continua funcionando.
- **Quem abandona:** obras, tropa e recursos passam para o grupo. A wave seguinte já vem para menos gente.
- **Quem chega no meio:** começa um nível abaixo da média, com as cartas por escolher.
- **Mapa:** 400, 460 ou 520 m de lado (o solo tem 300), com mais minas, vilas, acampamentos, santuários e baús na terra nova. A marcha até o castelo acelera na mesma proporção.

## Dificuldade por quantidade de jogadores

Por decisão do dono do projeto, o grupo enfrenta **bem mais** do que a soma dos jogadores. Os valores ficam em `BALANCE.coop` e contam quem está em campo quando a horda é planejada.

@@TAB@@

O aumento começa em 40% e chega inteiro na wave 8: sem isso, o castelo caía na wave 2, antes de haver defesa. Ouro e experiência de cada inimigo comum são divididos pelo tamanho da horda, então cada jogador ganha por wave perto do que ganharia sozinho.

@@SIM@@

## Como o código guarda vários jogadores

- `World.seats` são os assentos. Os campos de `SEAT` (herói, recursos, cartas, ordens, equipamento...) são sempre os do assento em foco. `focus(i)` troca, `as(i, fn)` troca e devolve, `each(fn)` passa por todos. O resto do `World` é do grupo.
- Sozinho há um assento e nada troca de lugar. Oito partidas solo gravadas antes da mudança saíram idênticas depois dela.
- `Actor.seat` e `Projectile.seat` dizem de quem é o soldado, a obra, o tiro e a queimadura: `damage` usa as cartas de quem bateu, ou do dono quando o alvo é aliado.
- `World.size` é o lado do mapa. `useMap`, em `WorldMap.ts`, troca as medidas; `World.step` já faz isso. Quem mexe na partida por fora do passo, em um processo com várias salas, chama `w.bind()` antes.
- `CrewSystem.ts` reúne as regras de grupo. O salvamento ganhou `seats`, opcional; partida solo não o grava.

**Sincronizado pela rede (etapa 2):** posição, vida e estado de heróis, tropas, inimigos, obras, recursos, wave, avisos de golpe, escolhas e resultado. **Só no aparelho:** câmera, som, qualidade, painéis abertos, construção ainda não confirmada e a previsão do próprio herói.

## Protótipo de rede (formato antigo)

- **Uma pessoa é o herói, a outra é o comandante.** O herói anda, luta e escolhe cartas. O comandante constrói, evolui, recruta e dá ordens. Cada papel só consegue fazer o que é seu.
- **O servidor manda.** Existe um único `World`, na sala (`sala.ts`). Os aparelhos enviam pedidos ("andar para cá", "erguer torre ali"), nunca resultados. Pedido inválido, fora do papel, atrasado ou em enxurrada é ignorado.
- **A simulação é a mesma do jogo.** `World.step` não usa tela nem navegador, então roda no servidor sem mudança. Nenhum arquivo do jogo foi alterado para isto.
- **Só viaja o que mudou.** Dez vezes por segundo, 10 bytes por unidade que andou ou perdeu vida (`protocolo.ts`). Construções e recursos vão duas vezes por segundo, também por diferença.
- **Volta depois de cair.** Quem entra recebe uma ficha. Com ela retoma o mesmo papel e recebe o estado inteiro, no formato do salvamento. Enquanto isso o herói luta no automático. Depois de 90 s com um só, a partida espera.
- **Decisões em comum.** Eventos com escolha abrem uma votação de 12 s. Acordo fecha na hora. Sem acordo, vale o voto do comandante. Chamar a wave antes da hora exige os dois.

## Medições (automáticas, rede simulada em memória)

`COOP_MEDIDAS=/tmp/coop.txt npx vitest run tests/unit/coop.test.ts`

| Momento | Unidades | Recebe cada jogador | Envia o herói | Processador por passo |
|---|---|---|---|---|
| Wave 3 | 40 | 2,7 KB/s | 1,2 KB/s | 0,48 ms |
| Wave 20 | 50 | 3,9 KB/s | 1,2 KB/s | 0,38 ms |
| Wave 60 | 115 | 4,0 KB/s | 1,2 KB/s | 0,47 ms |

O estado inteiro na entrada tem cerca de 8 KB no começo da partida. O passo dura 33 ms, então uma sala ocupou perto de 1,5% de um núcleo nesta máquina. Não medido: memória por sala, internet de verdade, celular em 4G e a sensação de atraso para quem joga.

## Custos estimados

Preços consultados em 1º de janeiro de 2027. São contas sobre as medições acima, não uma cobrança observada.

| Opção | Conta | Por sala e por hora |
|---|---|---|
| Máquina pequena sempre ligada (Fly.io, `shared-cpu-1x` 256 MB) | US$ 2,19 por mês na tabela geral; São Paulo tinha acréscimo de 1,6 vez na tabela anterior, a confirmar. Saída de dados para a América do Sul: US$ 0,04 por GB | cerca de 29 MB de saída, US$ 0,001 |
| Cloudflare Durable Objects | US$ 12,50 por milhão de GB-s, 128 MB cobrados enquanto a sala está aberta, mensagens recebidas contam 20 por 1, mensagens enviadas não são cobradas | 450 GB-s, US$ 0,006 |

Fontes: [preços da Fly.io](https://fly.io/pricing-update/), [preços de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing).

**O banco da clínica não participa.** Partidas em tempo real não usam o Supabase do Agenda Emi: dez mensagens por segundo por jogador disputariam recursos com a clínica. No máximo, o resultado final poderia ir para o schema `eternal_bastion`, uma linha por partida.

## Viabilidade

Dá para fazer, e a parte difícil da simulação já está pronta. O que falta para virar modo de jogo:

1. Transporte de verdade (WebSocket) e um endereço para as salas, com convite por código.
2. Cena 3D desenhada a partir dos quadros, com o herói previsto localmente para o controle não parecer atrasado.
3. Interface própria do comandante e da votação.
4. Equilíbrio para dois e recordes separados.
5. Limite de salas, encerramento de salas vazias e monitoramento.

Recomendação: só contratar servidor depois de testar com duas pessoas na mesma rede local. O risco maior não é custo, é a sensação de atraso para quem controla o herói.
