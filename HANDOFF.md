# Handoff do Eternal Bastion

Documento para quem vai assumir o projeto: o que existe, como funciona, como mexer e o que falta. Situação em 01/01/2027: a 2.0 está no ar na versão `6d9f505` (novidade 20). A novidade 21 está pronta na branch e **ainda não foi publicada**.

- **Jogo:** https://towerdefense01.vercel.app
- **Código:** `thierryarau70/towerDefense.01`, branch `claude/happy-lovelace-s9okle` (é a branch padrão; não existe `main`). O repositório é público: nunca coloque nele senhas, chaves ou dados de pessoas.
- **Outros documentos:** `README.md` (comandos e controles), `PROGRESS.md` (decisões da 1.0), `PROGRESS-2.0.md` (situação da 2.0) e `docs/DESIGN.md` (desenho do jogo e índice dos demais).

## 1. Resumo

Jogo 3D de navegador em português que mistura Tower Defense, Action RPG, estratégia e roguelite. O jogador controla um herói, comanda soldados, constrói uma fortaleza e resiste a waves sem fim. Ele abre no computador e no celular, pode ser instalado como aplicativo e funciona sem internet.

O site é estático: não há servidor próprio. A única parte remota é a conta opcional, que guarda o progresso na nuvem.

| Parte | Tecnologia |
| --- | --- |
| Interface | Nuxt 4 (sem SSR), Vue 3, Pinia, Tailwind 4 |
| Gráficos | Three.js 0.188 |
| Som | Howler |
| Salvamento local | IndexedDB (`idb`) |
| Aplicativo e offline | `@vite-pwa/nuxt`, com service worker próprio |
| Conta | Supabase Edge Function e Postgres |
| Hospedagem | Vercel |
| Testes | Vitest e Playwright |

## 2. Começar

Requer Node 22.12 ou mais novo.

```bash
npm install
```

```bash
npm run dev
```

O jogo abre em `http://localhost:3000`. Não há variáveis de ambiente para configurar. Para testar offline e atualização é preciso a versão gerada, porque o service worker não existe no modo de desenvolvimento:

```bash
npm run generate && node scripts/serve.mjs
```

`?debug=1` ou F3 mostram o diagnóstico (FPS, triângulos, entidades). Com `?debug=1`, `window.__EB` dá acesso ao motor e à interface pelo console.

## 3. Arquitetura

```
Entrada (teclado, mouse, toque)
        │
   GameEngine ──── laço de quadros, pausas, câmera, qualidade, áudio
        │
      World ────── regras do jogo, 30 passos por segundo, sem Vue nem Three.js
        │
        ├── eventos ──► efeitos, sons e avisos
        ├── posições ─► GameScene (Three.js), que interpola entre os passos
        └── buildHud ─► Pinia ──► componentes Vue, cerca de 10 vezes por segundo
```

A separação entre `World` e o resto é a regra mais importante do projeto. Ela permite jogar partidas inteiras nos testes, sem navegador, e mantém a interface leve. Não importe Vue ou Three.js em `app/game/systems`, `entities` ou `data`.

| Pasta | Conteúdo |
| --- | --- |
| `app/game/data` | Números e textos do jogo |
| `app/game/systems` | Regras: combate, IA, waves, chefes, economia, construção, noite, eventos |
| `app/game/entities` | Herói, soldados, inimigos, construções, projéteis |
| `app/game/core` | Motor, mundo, mapa, entrada, áudio, salvamento |
| `app/game/graphics` | Modelos gerados por código, terreno, luz, clima, partículas |
| `app/stores` | `game` (telas e partida), `account` (progresso e ajustes), `cloud` (nuvem) |
| `app/components` | Menus, HUD, inventário, cartas, celular, aplicativo |
| `service-worker` | Funcionamento offline e troca de versão |
| `supabase` | Banco e função da conta |
| `scripts` | Geração de ícones, imagens, pinturas e sons; simulador de equilíbrio |
| `tests` | Unidade, ponta a ponta e galeria visual |

**Ordem de cada passo** (`World.step`): noite, waves, eventos de mundo, herói, formação, IA, chefes, movimento, construções, construtores, projéteis, zonas, avisos de golpe, estados, itens no chão, economia.

## 4. O que o jogo tem

| Conteúdo | Quantidade | Arquivo em `app/game/data` |
| --- | --- | --- |
| Heróis | 4, com 4 habilidades cada (Paladino e Mago são liberados no Legado) | `heroes.ts` |
| Tropas | 12 | `troops.ts` |
| Evoluções de classe | 60 (5 por caminho, nos níveis 24, 40 e 60), mais a ascensão do 100 em diante | `evolutions.ts` |
| Inimigos e chefes | 18 e 9 | `enemies.ts` |
| Construções | 29, além do castelo, e 5 rumos de fortaleza | `buildings.ts` |
| Caminhos dos heróis | 12 | `specs.ts` |
| Cartas, evoluções, cartas de caminho e combinações | 113, 12, 36 e 31, mais 1 Maestria quando tudo está no máximo | `upgrades.ts` |
| Equipamento | 10 espaços, 4 conjuntos e 9 runas | `equipment.ts` |
| Conquistas | 33 | `achievements.ts` |
| Árvore permanente | 131 melhorias em 10 galhos | `legacy.ts` |
| Eras e tipos de horda | 9 e 25 | `eras.ts`, `waves.ts` |
| Modos e dificuldades | 9 e 4 | `modes.ts` |
| Eventos de mundo | 18 | `worldEvents.ts` |
| Mapas e cenários | 8 mapas, com traçado sorteado por partida, e 10 cenários que se revezam a cada dez waves | `maps.ts`, `biomes.ts` |
| Traços de chefe | 9 | `bossMods.ts` |

- **Waves:** a cada 5 vem um mini-chefe e a cada 10, um chefe. As waves 25, 50 e 100 (e seus múltiplos) têm evento próprio; vale sempre o maior. As lutas contra chefes, com ajustes e medições, estão em `docs/CHEFES.md`.
- **Castelo:** dez níveis com nome e aparência próprios e melhorias sem fim depois disso. A muralha se afasta até o nível 5. **Cada nível a refaz inteira**, portões incluídos, e traz um ganho: duas torres por nível do 6 ao 10 (`GIFTS` em `ConstructionSystem.ts`) e 10% de resistência por nível daí em diante (`BALANCE.castle.ringHp`). O que o jogador construiu não é mexido, e peça dada pelo castelo vale pouco na venda.
- **Dificuldade que acompanha o jogador:** a fúria da horda sobe quando o herói vence com folga, a horda fica à altura do equipamento e os chefes ganham mais barras de vida (`docs/BALANCEAMENTO.md`, `docs/CHEFES.md`).
- **Cartas:** sem escolha em 10 segundos, o jogo pega a melhor das três. Dá para desligar.
- **Exército:** limite absoluto de 120 soldados. Castelo, quartel (até o nível 15, três vagas por nível) e fazendas aumentam as vagas. Patentes, capitães e feridos: `docs/EXERCITO.md`.
- **Noite:** o ciclo dura cinco minutos. No escuro as torres longe de luz perdem alcance, e os inimigos batem mais forte e pagam mais.

**Eras, hordas e decisões:** ver `docs/ERAS.md`. **Interface, controles e conforto:** ver `docs/INTERFACE.md`.

## 5. Tarefas comuns

| Quero… | Onde mexer | Depois |
| --- | --- | --- |
| Ajustar dificuldade, custos ou ritmo | `data/balance.ts` | `node scripts/balance.mjs guerreiro 40` simula partidas |
| Mudar uma tropa, inimigo, construção ou carta | o arquivo de `data` correspondente | `npm test` |
| Criar um tipo novo de unidade | `data/types.ts`, o arquivo de dados e o modelo em `graphics/models` | refazer retratos |
| Usar um ícone novo de game-icons | citar o nome no código | `npm run assets:icons` |
| Mudar um modelo 3D | `graphics/models` | `node scripts/build-images.mjs retratos` |
| Mudar o visual de uma habilidade | `graphics/EffectsRenderer.ts` | `node scripts/build-artes.mjs [filtro]` |
| Mudar um som | `scripts/build-audio.mjs` (precisa de `ffmpeg`) | `node scripts/build-audio.mjs [filtro]` |
| Ajustar desempenho | `graphics/quality.ts` | medir em aparelho real |
| Conferir um boneco de perto | `npm run gallery` | abrir `/tests/visual/gallery.html?m=perto&s=h:mago:2,i:troll` |

Modelos, músicas, efeitos e texturas são gerados por código; não há arquivos-fonte externos. Os ícones são de game-icons.net (CC BY 3.0) e o crédito nas configurações precisa continuar lá.

## 6. Salvamento

Tudo fica no IndexedDB do aparelho (banco `eternal-bastion`, tabela `dados`), com soma de verificação em cada registro.

| Chave | O que guarda |
| --- | --- |
| `conta`, `conta-copia` | Progresso permanente e sua cópia |
| `partida-a`, `partida-b` | Partida em andamento, gravada alternando as duas |
| `ajustes` | Configurações e a última novidade vista |
| `nuvem` | Vínculo com a conta e a sessão |

A partida é gravada a cada 20 segundos, a cada wave, ao pausar e ao sair. **Campo novo no salvamento precisa ser opcional** em `RunSnapshot` (`Serializer.ts`) e ter valor padrão, para não invalidar partidas antigas. Pontos novos do mapa entram sempre no fim da lista.

## 7. Conta e nuvem

A conta usa apelido e senha, sem e-mail. Quem perde a senha usa o código de recuperação mostrado no cadastro. Sem conta ou sem internet, o jogo funciona igual.

- **Função:** `supabase/functions/eternal-bastion`. Um único endereço recebe `criar`, `entrar`, `recuperar`, `baixar`, `enviar`, `sair` e `apagar`.
- **Banco:** schema `eternal_bastion`, com `players`, `sessions`, `saves` e `attempts`, todas com RLS ativa.
- **Envio:** ao pausar, ao terminar, ao voltar ao menu e, em batalha, no máximo a cada dois minutos. Nunca por golpe ou movimento.
- **Dois aparelhos:** cada progresso tem um número de revisão. Se os dois lados mudaram, o jogo pergunta qual manter.
- **Limites:** 5.000 contas, 400 KB por progresso, 10 sessões por conta e bloqueio temporário após várias tentativas erradas (`LIMITS` em `api.ts`).

### Cuidado: o banco é compartilhado com o Agenda Emi

O projeto Supabase é o mesmo do Agenda Emi, que tem dados de pacientes. Regras que não podem ser quebradas:

1. Não altere tabelas, políticas, autenticação ou dados fora do schema `eternal_bastion`.
2. Não use o login do Supabase no jogo: um jogador viraria usuário autenticado da clínica.
3. Não exponha o schema na API pública nem coloque chaves no navegador.
4. Mantenha o `set local role eternal_bastion_app` em toda transação. Esse papel não recebeu permissão nas tabelas da clínica.
5. Não rode `reset`, `drop` nem migrações destrutivas no projeto.

Para publicar uma mudança na função:

```bash
supabase functions deploy eternal-bastion --no-verify-jwt
```

Para desligar as contas, deixe `runtimeConfig.public.cloud` vazio em `nuxt.config.ts`.

## 8. Offline e atualizações

O service worker (`service-worker/sw.js`) segue três regras:

1. **Com rede, a página vem do servidor.** A cópia guardada só entra se a rede falhar ou demorar mais de 3,5 segundos.
2. **A instalação depende só do código e das fontes.** Imagens e sons são baixados depois, um a um. Antes, um único arquivo bloqueado impedia a atualização inteira; em teste, isso reproduziu o sintoma visto no Opera.
3. **Ele nunca recarrega a página.** O menu compara a sua versão com a do servidor e recarrega. A batalha não é interrompida.

O jogo só pode ser usado offline depois que o menu terminou de guardar imagens e sons na primeira visita. A versão em uso aparece no fim das Configurações. Se alguém relatar versão antiga, peça esse número e um Ctrl+F5.

## 9. Publicar

1. Acrescente uma entrada no topo de `app/game/data/news.ts` com `id` maior que o anterior. É ela que abre a janela "O que mudou".
2. Rode os testes da seção 10.
3. Faça commit e push. A Vercel cria uma **prévia**, não a produção.
4. Na Vercel, em *Deployments*, abra a prévia desse commit e escolha *Promote to Production*.
5. Abra o site e confira a versão nas Configurações.

O push não chega sozinho à produção porque a Vercel espera uma branch `main`, que não existe. Para automatizar, crie a `main` ou troque a *Production Branch* nas configurações do projeto.

**Voltar atrás:** promova de novo a publicação anterior na mesma tela. O progresso dos jogadores não é afetado, desde que a versão antiga entenda os campos salvos.

## 10. Testes

```bash
npm run typecheck && npm test
```

```bash
npm run generate && npm run test:e2e
```

São 556 testes de unidade (simulação, waves, chefes, cartas, salvamento, a auditoria do que os textos prometem e a API real sobre um Postgres embutido) e 16 cenários no Chromium. As medições e o que só uma pessoa confere estão em `docs/TESTES.md`. `npm run test:e2e offline` roda só os cenários com esse texto no nome. Os cenários e os geradores de imagem precisam do Playwright com Chromium instalado na máquina; ele não é dependência do projeto.

Sem placa de vídeo os cenários são lentos. Rode no máximo dois ao mesmo tempo, ou eles falham por tempo.

## 11. Limites conhecidos

- **Aparelhos reais:** desempenho, tela cheia, trava de orientação e instalação não foram medidos por nós em celulares físicos nem com placa de vídeo.
- **Opera:** o problema foi reproduzido e corrigido no Chromium, que usa o mesmo motor. O próprio Opera não estava disponível para teste.
- **Som:** volume, duração e distorção foram conferidos; a qualidade ao ouvido, não. As 106 falas geradas também não foram ouvidas por uma pessoa.
- **Muralha com torres de graça:** a novidade 21 dá dez torres a quem leva o castelo ao nível 10. As tabelas de `docs/BALANCEAMENTO.md` são de antes disso.
- **Equilíbrio:** da wave 20 em diante foi ajustado com um jogador automático (`docs/BALANCEAMENTO.md`).
- **Ranking:** é local, por aparelho. O on-line está pronto e desligado: falta autorizar a migração e a função no banco compartilhado (`docs/RANKING.md`).
- **Cooperativo:** existe só como protótipo isolado em `experimentos/coop/` (`docs/COOP.md`).
- **iPhone:** o sistema não permite travar a orientação nem oferecer instalação direta; o jogo mostra um guia.
- **Integração contínua:** `.github/workflows/testes.yml` roda tipos, testes de unidade e geração a cada push. Os cenários no navegador são rodados à mão.

## 12. De onde continuar

**Pronto e esperando decisão**

| Item | Situação | O que falta |
| --- | --- | --- |
| Novidade 21: muralha refeita a cada nível e vida em cima das torres | na branch, testada por máquina | autorização para publicar (seção 9) |
| Ranking on-line | pronto e desligado | autorização para mexer no banco compartilhado (`docs/RANKING.md`) |

**Combinado e não começado**: a melhoria do 3D foi dividida em três pacotes. O primeiro (mundo: folhas, água, fogo) está no ar.

1. **Chão e construções:** relevo, barracas, telhados, torres e castelo em cada nível. Começa em `graphics/models/buildings.ts` e `graphics/ground.ts`.
2. **Personagens:** soldados, inimigos, heróis e chefes. Começa em `graphics/models`; confira de perto com `npm run gallery`.

**Precisa de uma pessoa**

1. Jogar em um Android intermediário e em um iPhone com o F3 ligado, e ajustar `quality.ts`.
2. Confirmar no iPhone que o analógico não prende mais. A causa foi deduzida e simulada, não observada no aparelho.
3. Jogar da wave 50 em diante com equipamento forte e dizer se os chefes estão na medida.
4. Ouvir as falas e músicas.

**Estrutura**

1. Criar a `main` e apontar a produção da Vercel para ela.
2. Se as contas crescerem, mover o jogo para um projeto Supabase próprio e separá-lo de vez da clínica.

## 13. Regras combinadas com o dono do projeto

- Nada vai para o site sem autorização, versão por versão. O envio da branch está liberado.
- Cada versão publicada ganha uma entrada em `news.ts`.
- Interface em português do Brasil; imagens, sons e modelos originais ou licenciados, com crédito.
- Sem botão que não faz nada e sem estimativa apresentada como medição. Teste de máquina e teste de gente são relatados separados.
- Sair da janela no computador não pausa a partida.
- O histórico detalhado, etapa por etapa, está no `PROGRESS-2.0.md`.
