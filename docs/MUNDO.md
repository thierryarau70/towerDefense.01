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
