# Progresso

## Pronto

- Simulação completa: 4 heróis, 12 tropas, 7 ordens, 6 formações, 18 inimigos, 9 chefes, 19 construções, 5 fases do castelo e melhorias sem fim, waves infinitas, cartas com raridades e combinações, 10 espaços de equipamento, conjuntos, forja, árvore permanente, conquistas e ranking local.
- Renderização: unidades instanciadas e animadas na GPU, mapa com rio, pontes, florestas e ruínas, dia e noite, clima, partículas, telegrafia dos golpes, câmera com enquadramento de chefes, três níveis de qualidade e modo automático.
- Interface: menu com o castelo ao fundo, HUD, construção com prévia, exército, inventário, cartas, pausa, fim de partida, configurações e ajuda.
- Celular: manche, ataque com mira automática, habilidades, pinça, paisagem e retrato, opção para canhotos.
- PWA: manifesto, ícones, telas de abertura, cache offline, guia de instalação do iPhone, prompt nativo onde existe, atualização oferecida só no menu.

## Decisões técnicas

- **Sem Supabase.** O jogo funciona inteiro com IndexedDB. Ranking e conta são locais.
- **Simulação separada da tela.** `World.step` roda sem DOM; por isso os testes jogam partidas inteiras no Node.
- **Retratos feitos dos modelos.** Mudou um modelo? Rode `npm run assets:images`.
- **Ícones extraídos por uso.** Usou um nome novo de game-icons? Rode `npm run assets:icons`.
- **`200.html` e `404.html` ficam fora do cache do service worker.** Um endereço ausente na lista impede a instalação inteira.
- **Redimensionar redesenha na hora.** Mudar o tamanho do canvas o apaga; sem isso a tela pisca.

## Ainda não verificado

- Desempenho em celulares e placas de vídeo reais. Os testes usaram Chromium com renderização por software.
- Instalação em um iPhone físico, incluindo a Dynamic Island.
- Qualidade das músicas e dos efeitos ao ouvido: foram conferidos só volume, duração e ausência de distorção.

## Próximos passos

1. Jogar em um iPhone e em um Android intermediário e ajustar `app/game/graphics/quality.ts`.
2. Ajustar o equilíbrio das waves 20 em diante com partidas de pessoas, não só do jogador automático.
3. Ranking on-line, se desejado: esquema `eternal_bastion` isolado, com RLS própria, enviado só ao fim da partida.
