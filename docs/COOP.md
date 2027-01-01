# Cooperativo para dois jogadores: estudo e protótipo

**Situação: protótipo isolado.** O código fica em `experimentos/coop/`, não entra no aplicativo publicado e nenhum servidor foi contratado. Serve para responder se vale a pena e quanto custaria.

## Como funciona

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
