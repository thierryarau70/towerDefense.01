# Direção de arte

Fantasia medieval estilizada, tudo gerado por código: modelos, texturas, retratos e sons são originais do projeto. Os ícones são do game-icons.net (créditos no README).

## Cores

Definidas uma vez em `app/assets/css/main.css` (`@theme`). Componente novo usa o nome (`text-ouro`, `bg-madeira`, `var(--color-…)`), não o código da cor.

| Matéria | Cor | Onde |
| --- | --- | --- |
| Ouro envelhecido | `#C9A45C` | aros, títulos, números de nível |
| Ferro | `#171A20` | placas da partida, botões redondos, fundo |
| Madeira | `#39271D` | janelas e botões comuns |
| Vermelho | `#A33333` | fitas, recusar, fechar |
| Azul | `#355B91` | exército, defesa, mana |
| Verde | `#398565` | confirmar, construir, castelo |
| Roxo | `#8053B7` | sombra, combinação de cartas |
| Marfim | `#E8DFC9` | texto |

O maior contraste é reservado para três coisas: **ameaça** (`--color-ameaca`, avisos no chão, barra do chefe), **comando** (botão principal dourado, habilidade pronta) e **recompensa** (`--color-ouro-claro`). Texto de bom e ruim tem duas versões: clara sobre madeira e escura sobre pergaminho (`-papel`).

As cores dos gráficos do relatório não seguem esta tabela: foram escolhidas para continuarem distintas com daltonismo.

## Menu vivo

`core/MenuScene.ts` monta um mundo de verdade, sem horda, com o maior castelo conquistado, o herói e o equipamento da partida salva ou da última. Quem nunca jogou vê um castelo de nível 5 como amostra. Cinco cenas em rodízio: reino, herói, ferreiro, patrulha e mercado. A câmera desliza 3,2 s entre elas e desvia o assunto dos botões conforme a proporção da tela.

Em Aparência o jogador troca reino, herói liberado e céu, para a câmera e desliga cenas e transições (`menuMap`, `menuClock`, `menuStill`, `skipScenes` em `Settings`).

## Marcas da batalha

`graphics/ScarRenderer.ts`. Só desenho: não entra na simulação nem no salvamento, e some ao recarregar.

| | baixa | média | alta |
| --- | --- | --- | --- |
| Marcas no chão | 20 | 64 | 130 |
| Pegadas | nenhuma | 260 | 600 |
| Flechas e pedras, de cada | 14 | 60 | 140 |
| Duração | 25 s | 60 s | 120 s |

- As marcas multiplicam a cor do chão (cinza médio não muda nada), então acompanham a luz do dia e da noite. Todas saem em uma única chamada de desenho; a mais antiga cede o lugar.
- Pegadas são mais fundas na neve, na areia e na cinza.
- Construção ferida racha e escurece na proporção da vida perdida (`iFx.y`, só em construções) e solta entulho a cada terço.

## Fauna e cenário

`graphics/FaunaRenderer.ts`: cada mapa tem suas espécies. Os bichos não colidem, não são alvo, fogem de quem chega a 10 m e usam o acaso do navegador, nunca o da partida. Na qualidade baixa há só um bando de aves. Há também ruínas baixas sem colisão e vegetação de margem (juncos, gelo, pedra quente).

O rio agora escurece à noite; antes ficava claro como de dia.

## Avisos de ataque

Todo aviso tem borda acesa e um contorno escuro por dentro, para aparecer em qualquer chão, e nunca fica abaixo da superfície do rio.

Medição automática (`node scripts/sinais.mjs todos baixa`), qualidade baixa, 8 mapas, dia e noite, 5 elementos, comparando a tela com e sem o aviso ao longo da borda:

| | pior caso |
| --- | --- |
| Diferença de cor (Lab, mediana da borda) | 53, gelo à noite no Reino Celestial |
| Contraste claro/escuro dentro da borda | 4,1:1, sombra |

São números de tela, não de percepção: falta confirmar com pessoas, em celular de verdade e sob sol.
