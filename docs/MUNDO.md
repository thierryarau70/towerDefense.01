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

`WorldOptions.land` é a semente do terreno. `landOf` (`data/biomes.ts`) troca a semente, a posição do rio e a densidade da mata; o resto da ficha do mapa não muda, e a regra, a renda e o tipo de rio continuam os mesmos.

- Partida nova: semente tirada da semente da partida. No desafio do dia ela é igual para todos.
- Campanha e partidas antigas: sem `land`, com o desenho original. Um salvamento antigo abre no mapa em que foi feito.
- Conferido em 360 terrenos (45 sementes nos 8 mapas): sempre 2 pontes e todos os pontos de interesse. Construir um leva cerca de 0,16 s neste ambiente. Em 19 entradas da horda o ponto exato cai em chão fechado; `nearestFree` leva o inimigo ao chão livre mais próximo, como já fazia.

## Cenários

A cada dez waves a partida troca de cenário: paleta, árvores, clima, flores, bichos e minimapa. `biomeAt` decide pela semente da partida e pelo tom da era, sem repetir o anterior. É só aparência: colisão, pontos, regras e renda não mudam. Rios de gelo, lava, areia, lodo e nuvem mantêm o aspecto porque têm regra própria.

A cena é refeita na preparação, atrás da tela de passagem (`GameEngine.redress`). O cenário não é salvo: é recalculado. Na campanha ele não muda.
