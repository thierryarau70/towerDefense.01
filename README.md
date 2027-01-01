# Eternal Bastion

Jogo 3D de navegador que mistura Tower Defense, Action RPG, estratégia e roguelite. Você controla um herói, comanda tropas, ergue uma fortaleza e segura ondas infinitas de inimigos. São nove modos, da sobrevivência sem fim a uma campanha de cinco capítulos. Tudo em português do Brasil, instalável como aplicativo e jogável sem internet.

Vai assumir o projeto? Comece pelo [HANDOFF.md](HANDOFF.md). O desenho do jogo e o índice dos documentos estão em [docs/DESIGN.md](docs/DESIGN.md).

## Rodar

Requer Node 22 ou mais novo.

| Comando | O que faz |
| --- | --- |
| `npm install` | instala as dependências |
| `npm run dev` | abre o jogo em `http://localhost:3000` |
| `npm run generate` | gera o site estático em `.output/public` |
| `node scripts/serve.mjs` | serve a versão gerada em `http://localhost:4173` (com service worker) |
| `npm run typecheck` | confere os tipos |
| `npm test` | testes da simulação, das waves e do salvamento |
| `npm run test:e2e` | testes no Chromium contra a versão gerada (requer Playwright na máquina) |
| `npm run gallery` | galeria dos modelos 3D para inspeção |
| `node scripts/estrategias.mjs` | compara jeitos de jogar com um jogador automático; os outros medidores estão em [docs/TESTES.md](docs/TESTES.md) |

O service worker só existe na versão gerada. `?debug=1` ou F3 abrem o painel de diagnóstico.

## Controles

| Computador | Ação | Celular |
| --- | --- | --- |
| W A S D | andar | manche à esquerda (fixo ou móvel nas configurações) |
| Mouse, botão esquerdo | mirar e atacar | segurar o botão grande (mira sozinho) |
| Espaço | esquivar | botão de esquiva |
| Q E R C | habilidades | botões ao redor do ataque |
| F | interagir | botão que aparece perto do objeto |
| B, T, I, P | construir, exército, inventário, pausa | botões na tela |
| 1 a 7 | ordens às tropas | botão da bandeira |
| Shift + 1 a 6 | formações | painel Exército |
| N | chamar a próxima wave | botão Chamar |
| V, G | ataque automático, velocidade | botões na tela |
| Z, X, roda do mouse | girar, aproximar e afastar a câmera | dois dedos |
| Mouse parado sobre um botão | ver o que ele faz | segurar o botão |

## Como o código se organiza

```
app/game/core       laço principal, mundo, entrada, áudio, salvamento
app/game/data       números e textos: heróis, tropas, inimigos, chefes, construções, cartas, itens
app/game/entities   herói, unidades, construções, projéteis
app/game/systems    regras: combate, waves, chefes, economia, construção, recrutamento
app/game/graphics   Three.js: modelos, terreno, câmera, luz, partículas, efeitos
app/stores          conta e estado da interface (Pinia)
app/components      menus, HUD, painéis, controles de toque, PWA
service-worker      offline e troca de versão
scripts             geração de ícones, imagens, músicas e efeitos
tests               unidade, ponta a ponta e galeria visual
```

A simulação (`World`) é TypeScript puro, roda a 30 passos por segundo e não conhece Vue nem Three.js. A tela interpola entre os passos. A interface recebe uma fotografia do estado cerca de dez vezes por segundo, então nenhuma entidade é reativa.

## Salvamento

O progresso fica no IndexedDB do aparelho, em duas cópias alternadas com soma de verificação. A partida é gravada a cada 20 segundos, a cada wave, ao pausar e ao sair do aplicativo. Em Configurações dá para exportar e importar um arquivo.

## Conta opcional

Quem quiser cria uma conta com apelido e senha (sem e-mail) para levar o progresso a outros aparelhos. Sem conta, ou sem internet, o jogo funciona do mesmo jeito.

- O aparelho continua sendo a fonte do jogo. A nuvem recebe cópias numeradas ao pausar, ao fim da partida, ao voltar ao menu, ao sair do aplicativo e, em batalha, no máximo a cada dois minutos.
- Se dois aparelhos mudaram, o jogo pergunta qual progresso manter.
- O servidor é a Edge Function `eternal-bastion` (`supabase/functions`), no projeto Supabase do Agenda Emi, com as tabelas no schema `eternal_bastion` (`supabase/migrations`).
- O isolamento da clínica: o jogo não usa o login do Supabase, o schema não aparece na API pública, e a função troca, em toda transação, para o papel `eternal_bastion_app`, que não tem permissão em nenhuma outra tabela. Senhas, sessões e códigos ficam só como hash. Nenhuma chave vai para o navegador.
- Para publicar uma mudança na função: `supabase functions deploy eternal-bastion --no-verify-jwt`.
- Para desligar o login, deixe `runtimeConfig.public.cloud` vazio em `nuxt.config.ts`.

## Publicar na Vercel

O projeto gera um site estático. Importe o repositório na Vercel; `vercel.json` já define o comando. Não há variáveis de ambiente.

## Capacitor

O jogo é um SPA estático, sem rotas de servidor. Para empacotar, aponte o `webDir` do Capacitor para `.output/public`.

## Créditos

- Ícones da interface: [game-icons.net](https://game-icons.net), por Lorc, Delapouite e outros autores, sob [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- Falas: escritas para o jogo e geradas por computador com [HeyGen](https://www.heygen.com) (guerreiro e obras) e [Supertonic 3](https://github.com/supertone-inc/supertonic), de Supertone (código MIT, pesos OpenRAIL-M). Veja `docs/FALAS.md`.
- Fontes Cinzel e Alegreya Sans, sob SIL Open Font License.
- Sons de arco, besta, espada, maça, escudo, magia e impacto: gravações reais em domínio público (CC0). Autores em `docs/SONS.md`.
- Modelos 3D, texturas, músicas, ambientes e os demais efeitos são gerados por código deste repositório.
