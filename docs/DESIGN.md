# Design

O jogador é um herói que defende um castelo de hordas sem fim. Cada partida é uma escolha de onde investir: no herói, no exército, nas torres ou na economia. Nenhum ramo deve bastar sozinho, e nenhum deve ser inútil.

## Princípios

1. **Todo perigo avisa.** Golpe de chefe tem área no chão, tempo para sair e hora de revidar. Nada mata sem aviso.
2. **Decisão antes de número.** Cartas de evolução, caminhos, fortaleza e eventos mudam o jeito de jogar e mostram o preço.
3. **O mundo muda.** Mapa, era, noite, clima e tipo de horda trocam as regras ao longo da partida.
4. **Perder ensina.** O relatório final diz de onde veio o dano, quem derrubou o castelo e o que tentar.
5. **Funciona sem internet e sem conta.** A nuvem é cópia, nunca condição.

## Conteúdo

| Conteúdo | Quantidade | Onde | Documento |
| --- | --- | --- | --- |
| Heróis, caminhos e evoluções | 4, 12 e 60 | `heroes.ts`, `specs.ts`, `evolutions.ts` | `HEROIS.md` |
| Cartas: comuns, evoluções, de caminho, combinações | 113, 12, 36 e 31 | `upgrades.ts` | `HEROIS.md` |
| Equipamento: espaços, conjuntos, runas | 10, 4 e 9 | `equipment.ts`, `runes.ts` | `HEROIS.md` |
| Tropas, patentes, traços | 12, 6 e 8 | `troops.ts`, `army.ts` | `EXERCITO.md` |
| Construções e fortalezas | 29 e 5 | `buildings.ts`, `fortress.ts` | `ECONOMIA.md` |
| Inimigos, chefes, modificadores | 18, 9 e 9 | `enemies.ts`, `bossMods.ts` | `CHEFES.md` |
| Mapas e cenários | 8 e 10 | `maps.ts`, `biomes.ts` | `MUNDO.md` |
| Eras, tipos de horda, eventos | 9, 25 e 23 | `eras.ts`, `waves.ts`, `worldEvents.ts` | `ERAS.md` |
| Relíquias, sinergias delas, desafios, objetivos | 21, 11, 6 e 8 | `journey.ts` | `JORNADA.md` |
| Modos e dificuldades | 9 e 4 | `modes.ts` | `MODOS.md` |
| Falas | 106 | `falas.json` | `FALAS.md` |
| Conquistas e melhorias permanentes | 33 e 131 | `achievements.ts`, `legacy.ts` | |

Outros documentos: `ARTE.md`, `INTERFACE.md`, `BALANCEAMENTO.md`, `DESEMPENHO.md`, `TESTES.md`, `MIGRACOES.md`, `RANKING.md` e `COOP.md`.
