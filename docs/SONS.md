# Som

## Mesa de mixagem

`app/game/core/mix.ts` decide o que toca, sem Howler, e por isso é testada. `AudioManager.ts` só executa.

- **Cinco grupos:** aviso, interface, golpe do herói, mundo e massa (tropa, torre, inimigo comum). São 26 vozes ao todo; a massa tem no máximo 12 e cada som, até 3 cópias.
- **Aviso nunca é descartado:** com a mesa cheia, cala a voz mais fraca da massa. Também não some com a distância, e o lado de onde vem continua valendo.
- **Repetição:** a mesma gravação não sai duas vezes seguidas, e um golpe distante não cala um próximo.
- **Anúncios** abaixam a trilha inteira (base e camada) e a massa.
- **Ajustes:** música, efeitos, interface, ambiente e falas, mais "Menos sons intensos", que rareia golpes e estrondos e mantém os avisos.
- **Volumes:** partem da força medida em cada arquivo (janela de 80 ms mais forte) e, na música, de LUFS: calmaria perto de −20, batalha −19, chefe −17,5.
- **Gerador:** versões de um mesmo som saem com a mesma força, e cada MP3 é reaberto para conferir o pico (teto de −1 dB).

Sons próprios novos: golpe da tropa, herói ferido, castelo em perigo, horda especial, dez segundos para a wave, fim de wave, castelo evoluído, melhoria, conserto, recruta, confirmar, voltar, comprar, pausar e retomar. Música nova: `assalto`, que reveza com `batalha` a cada duas waves.

Conferido no Chromium com 2.469 pedidos em 30 s: pico de −3,4 dB na saída, 15 vozes no máximo, 9 de 9 avisos tocados e dez faixas sem silêncio na emenda. **Nenhuma pessoa avaliou ao ouvido, e não houve teste em aparelho físico.**

### Referências lidas com o Bright

- [Baldur's Gate 3](https://www.asoundeffect.com/baldurs-gate-3-game-sound-design/): graves e agudos para o combate, médios para voz e música.
- [Helldivers 2](https://www.asoundeffect.com/helldivers-2-game-sound-design/): hordas, prioridade entre sons e abaixar mais quando há mais barulho.
- [The Midnight Walk](https://www.asoundeffect.com/the-midnight-walk-game-audio/): fantasia sombria com materiais táteis.
- [Game UI sound design](https://www.asoundeffect.com/game-ui-sound-design/) e [uisfx.com](https://uisfx.com/ui-sound-design): hierarquia, o frequente é curto e baixo.
- [Wwise HDR best practices](https://bradleymeyer.com/wp-core/2013/05/19/wwise-hdr-best-practices/): volume relativo.
- [Mobile loudness](https://audiomediainternational.com/mobile-loudness-an-adaptive-approach/) e [Howler](https://github.com/goldfire/howler.js).

Não achei artigo de design de som específico de tower defense, só pacotes à venda. As decisões para hordas vêm das fontes acima.

## Armas e magias

Até a versão anterior o tiro de arco era sintetizado com um algoritmo de corda dedilhada, o mesmo usado para imitar violão. Agora armas, tiros, magias e impactos são montados com gravações reais. Cada som tem até três versões, sorteadas pelo jogo.

| Quem | Som | Feito de |
| --- | --- | --- |
| Arqueiro (herói) | `arco`, `arco_forte`, `arco_leque` | três solturas de arco, tranco da madeira e ar cortado |
| Guerreiro | `espada`, `impacto` | lâminas, aço e baque |
| Mago | `cajado`, `fogo`, `magia` | conjurações e sopro de fogo |
| Paladino | `maca`, `maca_hit`, `escudo` | golpe pesado, metal grave e choque de aço |
| Tropas e inimigos | `flecha`, `cajado`, `fogo`, `catapulta` | versões mais leves |
| Torres de arqueiros e castelo | `besta` | três bestas |
| Alvos | `flecha_hit`, `hit_madeira`, `hit_pedra` | flecha em madeira, madeira e pedras |

Os recortes estão em `scripts/sons/`, e as receitas, em `REAL` (`scripts/build-audio.mjs`). Para refazer:

```bash
node scripts/build-audio.mjs sfx/arco
```

## Trilha dos chefes

Cada chefe tem um tema (`THEME`, em `core/score.ts`). Mordrak e Ignarys usam `chefe` e `lenda`; os outros sete saem de `THEMES`, em `scripts/build-audio.mjs`, cada um com base e camada forte na mesma partitura. A camada abre nas fases seguintes e na última barra de vida. A trilha cala antes do rugido de entrada e depois da queda. Refazer: `node scripts/build-audio.mjs tema_`.

## Origem

Tudo em [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), conferido na página de cada item em 01/01/2027. CC0 não exige crédito; ele fica aqui por respeito e para rastrear a origem.

| Arquivos | Autor e página |
| --- | --- |
| `arco_longo` | saturdaysoundguy, [freesound 394179](https://freesound.org/s/394179/) |
| `arco_solta`, `besta_alvo` | Ali_6868, [384918](https://freesound.org/s/384918/) e [384919](https://freesound.org/s/384919/) |
| `arco_seco` | EminYILDIRIM, [536068](https://freesound.org/s/536068/) |
| `arco_alvo` | calvarychurchatlanta, [179996](https://freesound.org/s/179996/) |
| `flecha_madeira` | JoeDinesSound, [534956](https://freesound.org/s/534956/) |
| `besta_curta` | LeMudCrab, [163453](https://freesound.org/s/163453/) |
| `besta_seca` | DUDE_X-SoundLab, [752211](https://freesound.org/s/752211/) |
| `besta_mola` | Lunevix, [246015](https://freesound.org/s/246015/) |
| `besta_pesada` | GameWithBepis, [561475](https://freesound.org/s/561475/) |
| `golpe_forte` | SypherZent, [420670](https://freesound.org/s/420670/) |
| `golpe_grave` | bolkmar, [475135](https://freesound.org/s/475135/) |
| `feitico`, `fogo_magia` | qubodup, [442774](https://freesound.org/s/442774/) e [442872](https://freesound.org/s/442872/) |
| `fogo_sopro` | wjl, [267887](https://freesound.org/s/267887/) |
| `vento_*` | artisticdude, [Swishes Sound Pack](https://opengameart.org/content/swishes-sound-pack) |
| `blade_*`, `metal_*`, `spell_*`, `wood_*`, `stones_*` | rubberduck, [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx) |
| `aco_*`, `choque_*` | StarNinjas, [20 Sword Sound Effects](https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes) |

Volume, duração, ataque e ausência de nota musical foram conferidos por análise da onda. A escolha final ao ouvido é de quem joga.
