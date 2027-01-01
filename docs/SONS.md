# Sons de armas e magias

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
