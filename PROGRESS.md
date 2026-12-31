# Progresso

## Pronto

- Simulação completa: 4 heróis, 12 tropas, 7 ordens, 6 formações, 18 inimigos, 9 chefes, 20 construções, 5 fases do castelo (a muralha se afasta a cada fase) e melhorias sem fim, waves infinitas, cartas com raridades e combinações, 10 espaços de equipamento, conjuntos, forja, árvore permanente, conquistas e ranking local.
- Dia e noite com regras próprias: à noite as torres enxergam menos, os inimigos ficam mais fortes e pagam mais; braseiros iluminam e devolvem o alcance.
- Eventos de mundo, construtores que reparam sozinhos, soldados que saem da muralha contra quem ataca de longe, recrutas que acompanham o avanço das waves.
- Obra em nível alto: o painel de construção oferece erguer no nível do castelo, pelo custo somado das evoluções.
- 29 conquistas, liberadas durante a partida.
- Renderização: unidades instanciadas e animadas na GPU, mapa com rio, pontes, florestas e ruínas, dia e noite, clima, partículas, telegrafia dos golpes, câmera com enquadramento de chefes, três níveis de qualidade e modo automático.
- Interface: menu com o castelo ao fundo, HUD, construção com prévia, exército, inventário, cartas, pausa, fim de partida, configurações e ajuda.
- Celular: manche fixo ou móvel, tela limpa, aviso para deitar o aparelho, ataque com mira automática, habilidades, pinça, paisagem e retrato, opção para canhotos.
- PWA: manifesto, ícones, telas de abertura, cache offline, guia de instalação do iPhone, prompt nativo onde existe, atualização verificada a cada abertura e aplicada sozinha, só no menu.

## Decisões técnicas

- **Sem Supabase.** O jogo funciona inteiro com IndexedDB. Ranking e conta são locais.
- **Simulação separada da tela.** `World.step` roda sem DOM; por isso os testes jogam partidas inteiras no Node.
- **Retratos feitos dos modelos.** Mudou um modelo? Rode `npm run assets:images`.
- **Ícones extraídos por uso.** Usou um nome novo de game-icons? Rode `npm run assets:icons`.
- **`200.html` e `404.html` ficam fora do cache do service worker.** Um endereço ausente na lista impede a instalação inteira.
- **Redimensionar redesenha na hora.** Mudar o tamanho do canvas o apaga; sem isso a tela pisca.

- **Personagens em duas versões.** `humanoid.ts` gera um modelo detalhado (até 18 mil triângulos) e um simples; `lodNear` e o zoom decidem qual aparece. A qualidade baixa usa só o simples.
- **Shaders presos entre cenas.** `keepShaders` evita recompilar tudo ao trocar de partida.
- **Verificação de versão explícita.** O navegador pode levar horas para conferir o `sw.js`; `checkUpdate` pergunta ao abrir o menu e ao voltar ao aplicativo.
- **Áudio.** Mudou um som? Rode `node scripts/build-audio.mjs [filtro]`.

## Ainda não verificado

- Tela cheia e trava de orientação em Android físico. O iPhone não permite travar; lá aparece só o aviso.
- Desempenho em celulares e placas de vídeo reais. Os testes usaram Chromium com renderização por software.
- Instalação em um iPhone físico, incluindo a Dynamic Island.
- Qualidade das músicas e dos efeitos ao ouvido: foram conferidos só volume, duração e ausência de distorção.

## Próximos passos

1. Jogar em um iPhone e em um Android intermediário e ajustar `app/game/graphics/quality.ts`.
2. Ajustar o equilíbrio das waves 20 em diante com partidas de pessoas, não só do jogador automático.
3. Ranking on-line, se desejado: esquema `eternal_bastion` isolado, com RLS própria, enviado só ao fim da partida.
