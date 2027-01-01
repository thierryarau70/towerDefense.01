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

## Mundo: folhas, água, fogo e transparência

Tudo continua gerado por código, sem modelo ou textura baixada.

- **Folhas** (`graphics/foliage.ts`): um desenho de 512 × 256 com ramo de folha larga e ramo de agulhas. `MeshBuilder.crown` e `fir` montam as copas com cartões desse desenho em volta de um miolo escuro. Contra o sol a folha acende. Na Média há menos ramos, cada um maior (`lush`); a Baixa usa as copas antigas, de poucos lados.
- **Água** (`graphics/WaterRenderer.ts`): cada ponto sabe a profundidade. Perto da margem aparece o fundo; longe, a cor da terra e o reflexo do céu. Sete tipos: água, gelo, lava, areia, lodo, nuvem e vazio. Ondas em volta de quem pisa só existem em areia e lodo, porque nos outros mapas ninguém entra no rio.
- **Fogo** (`MeshBuilder.fire`): chama que olha para a câmera e muda de forma por ruído. A luz no chão vem de `LightPools.ts`.
- **Transparência** (`EB_OCCLUDE` em `graphics/materials.ts`): some o que fica entre a câmera e o herói. A folhagem some até encostar nele; construção e gente param 5% antes, para não apagar quem luta ao lado. Com acabamento de tela a passagem é lisa; na Baixa é pontilhada.

## Mundo: chão e construções

- **Peças comuns** (`graphics/models/parts.ts`): janela em arco, porta, ameia, mísula, cunhal, barraca, pavilhão, banca, cerca e chão batido. Castelos, torres, fortalezas e cenário usam as mesmas, e por isso combinam.
- **Telhados** (`MeshBuilder.spire` e `saddle`): fiadas sobrepostas com beiral aberto; na Baixa viram uma peça só.
- **Torres** (`buildings.ts`): uma silhueta por tipo. A altura de cada nível é a mesma de antes, porque é dela que sai o tiro. Evolução igual em todas: pedra no 2º modelo, estandartes no 3º, cinta de ouro no 4º, flâmulas no 5º.
- **Muralha:** o estandarte fica só nas colunas; um por trecho virava ruído.
- **Terreno** (`TerrainGenerator.ts`): relevo pintado (crista clara, baixada escura), manchas largas de capim seco e beira de estrada irregular. Só muda o desenho: `WorldMap.groundHeight`, que a simulação lê, continua igual. Terra sem cor (neve, cinza) não recebe o tom de capim seco.
- **Fendas** (`LandRenderer.ts`, `riftGeo`): rasgo em pé que murcha enquanto é fechado. Regras em `RiftSystem.ts`, números em `BALANCE.rift`.

## Personagens

- **Leitura:** azul é aliado, vermelho é inimigo. `RUBRO` e `AZUL` em `units.ts` valem para os dois exércitos. Couro é fundo, nunca a cor principal: quem usa `armor: 1` leva peitilho e tabardo da cor do exército.
- **Luz própria:** só os bonecos têm contorno reforçado (`EB_RIM`) e um pouco de luz sem sombra, no fim de `materials.ts`. Sem isso eles somem nas Cinzas.
- **Silhueta por tipo:** chapéu de palha no camponês, peito nu e pele no orc, no troll e no gigante, roxo no assassino. Opções novas de `humanoid`: `helm: 'palha'` e `paint`.
- **Pernas (`GAIT` e `ebLeg` em `materials.ts`):** a pose parte do pé. No apoio ele anda para trás na velocidade em que o corpo avança; no ar volta em arco. Coxa, joelho e tornozelo saem dessa posição. Só vale para quem é feito por `humanoid` a pé (`MeshBuilder.biped`, gravado na fração do osso). Cavaleiro montado, golem, lobo, dragão e máquinas seguem com a pose antiga. Túnica usa 40% da passada, e por isso o pé dela ainda desliza um pouco debaixo do pano.
- **A passada depende das contas de `walk`** em `MovementSystem` e `HeroSystem`. Mudou a velocidade ou a fase, rode `tests/unit/passada.test.ts`: ele reprova se o pé deslizar mais de 15% em velocidade cheia.
- **Espera:** o peso troca de perna a cada poucos segundos, o peito enche, a cabeça olha em volta e a mão ajeita a arma ou o escudo. Tudo vem de `uTime` e da identidade do boneco (`own`, no resto da fração do estilo em `iAnim.w`), nunca da fase do passo: a fase dispara ao parar e arrancar, e a pose tremeria junto. Não toca na simulação.
- **Conferir de perto:** `npm run gallery`, `gallery.html?m=poses&u=t:recruta` (ou `i:orc`, `c:aetherion`), com `s=espera`, `s=golpe` ou `s=queda`, `d` para a distância e `tm` para o instante. Em sequência, 30 quadros: `m=tempo&u=t:recruta&v=4.6` (parar e arrancar), com `g=golpe` ou `g=reacao` (guarda, dano e queda).
- **Pano:** o osso `BONE.saia` empurra saia, túnica e tabardo com a coxa da frente. A capa tem ondas que descem. Penacho, aba e barba seguem a cabeça com atraso. Tudo no shader, sem custo no processador.
- **Chefes:** `dressed(modelo, peças)` acrescenta peças presas ao tronco. Cada chefe tem uma que aparece de longe.
- **Criaturas e máquinas** (`creatures.ts`): as alturas e os eixos de giro são os mesmos de antes.

## Avisos de ataque

Todo aviso tem borda acesa e um contorno escuro por dentro, para aparecer em qualquer chão, e nunca fica abaixo da superfície do rio.

O aviso pousa no terreno **desenhado** (`graphics/ground.ts`), não no relevo exato: na Baixa a malha tem placas de 3,75 m e cobria de 1 a 3% do vale. A borda nunca fica mais fina que dois pixels, e cabem 72 avisos ao mesmo tempo (eram 28).

Medição automática (`node scripts/sinais.mjs todos baixa`), qualidade baixa, 8 mapas, dia e noite, 5 elementos, comparando a tela com e sem o aviso ao longo da borda:

| | pior caso |
| --- | --- |
| Diferença de cor (Lab, mediana da borda) | 43, gelo à noite na Fronteira Gélida |
| Contraste claro/escuro dentro da borda | 4,0:1, sombra |

São números de tela, não de percepção: falta confirmar com pessoas, em celular de verdade e sob sol.

## Câmera afastada

- `SHARED.uFar` vai de 0 (câmera a 38 m) a 1 (100 m). Com ele, personagens ganham luz própria e a tela ganha realce de contorno (`DepthPass`, só na Média e na Alta).
- `SHARED.uBig` aumenta o desenho dos personagens em até 42%. É só visual: alcance, colisão e mira não mudam. Chefes já são grandes e não crescem. O menu e as prévias usam 1.
- A sombra perde desfoque de longe, e na Média o mapa dela passou de 1536 para 2048. A grama rareia menos (`StaticField.thin`).
- Densidade: no celular, a Média e a Alta vão até 2,25 e a Baixa até 1,5, se houver folga.
- Lentidão persistente na qualidade escolhida à mão reduz a densidade em até 25% (`scaleFloor`). Se não adiantar, a nitidez volta.
- Em aparelhos de toque, a sombra é refeita quadro sim, quadro não, e a suavização usa 2 amostras.
- O recorte de grama e árvores é refeito a cada `distância / 16` metros, com a mesma folga.
