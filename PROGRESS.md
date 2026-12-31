# Progresso

## Pronto

- Simulação completa: 4 heróis, 12 tropas, 7 ordens, 6 formações, 18 inimigos, 9 chefes, 20 construções, 10 níveis de castelo com aparência própria (a muralha se afasta até o oitavo) e melhorias sem fim, quartel até o nível 15 e exército de até 120 soldados, waves infinitas, cartas com raridades e combinações, 10 espaços de equipamento, conjuntos, forja, árvore permanente, conquistas e ranking local.
- Dia e noite com regras próprias: à noite as torres enxergam menos, os inimigos ficam mais fortes e pagam mais; braseiros iluminam e devolvem o alcance.
- Eventos de mundo, construtores que reparam sozinhos, soldados que saem da muralha contra quem ataca de longe, recrutas que acompanham o avanço das waves.
- Obra em nível alto: o painel de construção oferece erguer no nível do castelo, pelo custo somado das evoluções.
- 29 conquistas, liberadas durante a partida.
- 75 cartas de melhoria, 15 delas exclusivas de um ou dois heróis, e 17 combinações.
- Personagens com passada, três golpes por arma, armas longas seguradas com as duas mãos e modelos revisados de perto em seis ângulos.
- Telas de carregamento animadas na abertura, ao começar, ao continuar e ao voltar para o menu.
- Habilidades em cartas pintadas; janela "O que mudou" uma vez por atualização; venda da mochila inteira ou só dos itens comuns e incomuns.
- Tutorial na primeira partida: sete passos que se cumprem jogando, com Pular; a horda espera. Volta por Como jogar.
- Conta opcional com progresso em vários aparelhos.
- Renderização: unidades instanciadas e animadas na GPU, mapa com rio, pontes, florestas e ruínas, dia e noite, clima, partículas, telegrafia dos golpes, câmera com enquadramento de chefes, três níveis de qualidade e modo automático.
- Interface: menu com o castelo ao fundo, HUD, construção com prévia, exército, inventário, cartas, pausa, fim de partida, configurações e ajuda.
- Celular: manche fixo ou móvel, tela limpa, aviso para deitar o aparelho, ataque com mira automática, habilidades, pinça, paisagem e retrato, opção para canhotos.
- PWA: manifesto, ícones, telas de abertura, cache offline, guia de instalação do iPhone, prompt nativo onde existe, atualização verificada a cada abertura e aplicada sozinha, só no menu.

## Decisões técnicas

- **IndexedDB primeiro, nuvem opcional.** `stores/cloud.ts` só copia; a nuvem escreve no aparelho apenas no menu e nunca por cima de algo não enviado sem perguntar.
- **Contas próprias, não o Auth do Supabase.** O projeto é compartilhado com o Agenda Emi; um jogador no Auth viraria usuário autenticado da clínica. O papel `eternal_bastion_app` só enxerga o schema do jogo.
- **`api.ts` roda igual no Deno e no Node.** Os testes usam a migração e a API reais sobre um Postgres embutido (PGlite).
- **Vale de 300 m.** `BALANCE.map.size` define tudo; além de `marchFrom` a horda corre, para a espera não crescer. Partidas do mapa de 200 m são deslocadas ao abrir (`grid` no salvamento). Pontos novos do mapa entram sempre no fim da lista, para os números antigos valerem.
- **Árvore de longe tem a mesma silhueta da de perto**, sem as folhas soltas, com folga na troca; o efeito que abre as copas em volta do herói some com o zoom afastado.
- **Service worker próprio.** Com rede, a página vem sempre do servidor; a instalação depende só do código e das fontes, e imagens e sons são guardados depois, um a um. Antes, um único arquivo bloqueado (anúncios, proteção contra robôs) prendia o navegador na versão antiga.
- **Simulação separada da tela.** `World.step` roda sem DOM; por isso os testes jogam partidas inteiras no Node.
- **Retratos feitos dos modelos.** Mudou um modelo? Rode `npm run assets:images`.
- **Pinturas das habilidades.** São cenas do próprio jogo com filtro de pincel. Mudou um efeito? Rode `node scripts/build-artes.mjs [filtro]`.
- **Novidades.** Cada versão publicada ganha uma entrada no topo de `data/news.ts`, com `id` maior; `settings.news` guarda a última vista.
- **Boneco com defeito?** A galeria `tests/visual/gallery.html?m=perto&s=h:mago:2,i:troll` mostra cada um de frente, de lado, de costas, correndo e atacando (`npx vite --config tests/visual/vite.config.ts`).
- **Bichos de quatro patas não se inclinam.** No shader, a cabeça com pivô à frente do corpo (`bp`) ignora o balanço dos bípedes; sem isso a cabeça do dragão se solta.
- **Ícones extraídos por uso.** Usou um nome novo de game-icons? Rode `npm run assets:icons`.
- **`200.html` e `404.html` ficam fora da lista do service worker.** São cópias da página inicial, e um endereço de código ausente impediria a instalação.
- **Redimensionar redesenha na hora.** Mudar o tamanho do canvas o apaga; sem isso a tela pisca.

- **Personagens em duas versões.** `humanoid.ts` gera um modelo detalhado (até 18 mil triângulos) e um simples; `lodNear` e o zoom decidem qual aparece. A qualidade baixa usa só o simples.
- **Shaders presos entre cenas.** `keepShaders` evita recompilar tudo ao trocar de partida.
- **Verificação de versão explícita.** O menu lê a versão na página do servidor (`checkUpdate`) ao abrir e ao voltar ao aplicativo, sem depender do service worker, e recarrega se ela mudou.
- **Áudio.** Mudou um som? Rode `node scripts/build-audio.mjs [filtro]`.

## Ainda não verificado

- Tela cheia e trava de orientação em Android físico. O iPhone não permite travar; lá aparece só o aviso.
- Desempenho em celulares e placas de vídeo reais. Os testes usaram Chromium com renderização por software.
- Instalação em um iPhone físico, incluindo a Dynamic Island.
- Qualidade das músicas e dos efeitos ao ouvido: foram conferidos só volume, duração e ausência de distorção.

## Próximos passos

1. Jogar em um iPhone e em um Android intermediário e ajustar `app/game/graphics/quality.ts`.
2. Ajustar o equilíbrio das waves 20 em diante com partidas de pessoas, não só do jogador automático.
3. Ranking on-line, se desejado, no mesmo servidor das contas.
