# Interface, controles e conforto

## Onde fica cada coisa

| Região | Conteúdo |
| --- | --- |
| Esquerda, em cima | herói: vida, mana, experiência, energia |
| Topo, no meio | relógio, wave, castelo, era, eventos e barra do chefe |
| Direita, em cima | recursos, pausa, velocidade e minimapa |
| Bordas de baixo | ordens, habilidades, construir e inventário |
| Borda da tela | setas do que está fora do quadro (`EdgeAlerts.vue`) |

- **Placa da horda no celular** (`WaveMini.vue`, com a tela limpa ligada): wave, inimigos, eventos com prazo e a vida do castelo numa peça só. Era, fúria, bênçãos, objetivo e explicações abrem com um toque. Com a tela limpa desligada vale a placa completa (`WavePlate.vue`).
- **Cartão de decisão** (`EventCard.vue`): eventos do mundo, encruzilhada, banca e butim. Alt e o número escolhem. No toque começa recolhido, menos na escolha inicial.
- **Jornada** (`JourneyPanel.vue`): na pausa, as relíquias com origem e sinergia, o desafio, o objetivo e os efeitos em curso.
- **Minimapa:** segue o herói num raio de 78 m. O que fica de fora vira seta na borda: castelo, chefes, inimigos somados por direção e a entrada da próxima horda.
- **Altura no iPhone instalado** (`plugins/tela.client.ts`): ao girar, o sistema devolve uma página mais baixa que a tela; a altura passa a vir do aparelho. Conferido só por simulação.
- **Mapa do vale** (`MapPanel.vue`): pausa a batalha, mostra o que há em cada ponto e leva a câmera até ele. Minimapa e mapa usam o mesmo desenho (`utils/mapa.ts`).
- **Câmera:** `engine.lookAt(ponto, segundos)`. Andar devolve a câmera ao herói.
- **Setas** (`engine.alerts()`): chefe, castelo ou construção sob ataque, fenda, alvo especial, mercador, missão, ferido e o próprio herói. No máximo seis.
- **Menu circular** (`RadialOrders.vue`): a tecla ao lado do 1, ou segurar o botão no toque. Só vale o dedo que abriu. Com "Tempo lento no menu de ordens", o mundo corre a 30%.
- **Números de dano:** golpes do mesmo tipo a até 3 m, em 0,08 a 0,3 s, viram um número. Os próximos sobem em degraus.

## Configurações novas

Todas em `Settings` (`SaveManager.ts`), com valor padrão. Configuração antiga abre sem migração.

| Campo | Padrão | Efeito |
| --- | --- | --- |
| `keys` | `{}` | teclas trocadas; só guarda o que difere do original (`data/controls.ts`) |
| `padSize`, `padAlpha` | 1 | tamanho e opacidade dos controles de toque |
| `padPos` | `{}` | centro de cada controle em fração da tela; `_r` é com o aparelho em pé |
| `joySens` | 1 | quanto do curso do analógico basta para correr a toda |
| `slowOrders` | sim | tempo lento no menu circular |
| `calm` | não | 35% das partículas, sem clarão de raio nem tremor, interface sem animação |
| `palette` | `normal` | `verde` (protanopia e deuteranopia) e `azul` (tritanopia) |
| `voice`, `captions` | 0,9 e sim | volume e legendas das falas (`docs/FALAS.md`) |
| `menuMap`, `menuClock`, `menuStill`, `skipScenes` | vazio, `auto`, não, não | aparência do menu e pular cenas (`docs/ARTE.md`) |
| `plainFont` | não | letra simples nos títulos |
| `barSize`, `numSize` | 1 | tamanho das barras de vida e dos números de dano, de 70% a 200% |
| `barHero`, `barAllies`, `barFoes`, `barWorks` | `auto` | quando a barra aparece: `auto`, `sempre` ou `nunca`. Chefe e castelo usam a barra do alto da tela |
| `barMarks` | não | corte a cada quarto de vida e listras na barra do inimigo |
| `contrast` | não | fundos lisos e tons de texto mais fortes (`html.contraste`) |
| `heroMark`, `edgeAlerts` | sim | anel sob o herói e setas |

Trocar por uma tecla em uso inverte as duas ações, então nenhuma fica sem tecla. Esc, números, setas, F1 a F12, Ctrl, Alt e Meta são recusados.

## Testado por máquina

- `tests/unit/controles.test.ts`: teclas e distância entre as cores de aliado e inimigo na visão simulada de cada tipo de daltonismo.
- `tests/e2e/run.mjs interface`: setas, câmera, mapa, menu circular, troca de tecla, conforto, 1×, 1,5× e 2× contra o relógio (tolerância de 15%) e permanência depois de recarregar.
- `tests/e2e/run.mjs toque`: andar, atacar e usar habilidade com três dedos; oito direções; menu circular com o outro polegar andando; editor; e, a 130%, nada fora da tela nem sobreposto, destro e canhoto.


## Sair da janela não pausa

No computador, Alt+Tab, outra janela por cima ou outra aba deixam a partida seguir, com som e no mesmo ritmo; só as teclas presas são soltas. Quem para é Esc. Escondida, a página recebe o compasso de um Worker, porque o navegador deixa de pedir quadros. A escolha de carta ao subir de nível continua esperando a pessoa. No toque a partida pausa, já que o aparelho suspende a página.

## Depende de uma pessoa

- Conforto do polegar, sensibilidade e tamanho em aparelho de verdade.
- Entalhe e Dynamic Island: as margens usam `env(safe-area-inset-*)`, que o Chromium de teste devolve como zero.
- Safari instalado no iPhone: instalação, retomada e atualização.
- Alguém com daltonismo confirmar as paletas.
