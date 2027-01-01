# Mundo

O vale tem 300 m de lado. Partidas da época do mapa de 200 m continuam abrindo no tamanho antigo.

| Mapa | O que muda | Renda |
| --- | --- | --- |
| Vale Esmeralda | lobos caçam quem se afasta, sapadores derrubam pontes, o fogo corre pela mata | madeira +25% |
| Fronteira Gélida | o rio congelado abre rotas que quebram; a nevasca fere longe do fogo | pedra +35% |
| Terras Cinzentas | a lava esfria depois da erupção e vira ponte por pouco tempo | ouro +30%, madeira −15% |
| Deserto dos Reis Esquecidos | a energia volta devagar sob o sol; areia movediça | ouro +50%, madeira −20% |
| Pântano dos Condenados | mortos podem se erguer; o lodo é raso, mas envenena | madeira +20%, ouro −10% |
| Floresta da Lua Negra | a noite ocupa quase todo o dia | um cristal por wave, ouro −10% |
| Reino Celestial | quem é empurrado no vão das nuvens cai | pedra +30%, um cristal por wave |
| Abismo Eterno | fendas se abrem a cada wave, ferem aliados e curam inimigos | um cristal por wave, madeira −30% |

Dados em `maps.ts`, regras em `TerritorySystem.ts` e `PoiSystem.ts`.

- **Noite:** o ciclo dura cinco minutos. Torres longe de luz perdem alcance, e os inimigos batem mais forte e pagam mais (`DaySystem.ts`).
- **Pontos de interesse:** santuários, tumbas, acampamentos, fortalezas inimigas, veios e outros. Pontos novos entram sempre no fim da lista do mapa: a ordem faz parte do salvamento.
- **Fauna e marcas da batalha** são só visuais e usam sorteio próprio: não mudam a partida (`ARTE.md`).
- **Eras, hordas e eventos:** `ERAS.md`.

## Terreno de cada partida

`WorldOptions.land` é a semente do terreno. `landOf` (`data/biomes.ts`) sorteia um traçado (`LandShape`, em `data/maps.ts`) e a densidade da mata; regra, renda e tipo de rio do mapa continuam os mesmos.

| Traçado | Como é |
| --- | --- |
| vale | um rio com curva larga, em qualquer direção |
| serpente | um rio cheio de voltas |
| abraço | um rio que contorna o castelo |
| dois rios | dois leitos que se cruzam ou correm lado a lado |
| lagos | rio pequeno, com mais lagos |

Cada um também sorteia saídas da horda, curva das estradas, estradas de ligação, lagos, morros e o tamanho dos bosques. As pontes nascem onde as estradas cruzam a água, na direção da estrada.

- Partida nova: semente tirada da semente da partida. No desafio do dia ela é igual para todos.
- Campanha e partidas antigas: sem `land`, com o desenho original. Os 8 mapas originais ficaram idênticos byte a byte depois da mudança.
- Um sorteio só vale se as estradas e as entradas não caem na água (`WorldMap.sound`). Entrada fechada ou local cercado ganham uma passagem (`openWays`).
- Conferido em 288 terrenos (36 sementes nos 8 mapas): de 2 a 5 pontes, todos os pontos de interesse e nenhuma entrada fechada. Construir um leva cerca de 0,2 s neste ambiente.

## Cenários

A cada dez waves a partida troca de cenário: paleta, árvores, clima, flores, bichos e minimapa. `biomeAt` decide pela semente da partida e pelo tom da era, sem repetir o anterior. É só aparência: colisão, pontos, regras e renda não mudam. Rios de gelo, lava, areia, lodo e nuvem mantêm o aspecto porque têm regra própria.

A cena é refeita na preparação, atrás da tela de passagem (`GameEngine.redress`). O cenário não é salvo: é recalculado. Na campanha ele não muda.
