# Migrações e compatibilidade

## No aparelho

`RunSnapshot` (`app/game/core/Serializer.ts`) está na versão 1 desde o começo. A regra que evita quebrar partidas:

1. Campo novo é **sempre opcional**, e quem lê põe o valor padrão.
2. Nada é renomeado nem muda de sentido.
3. Listas com posição (pontos do mapa, golpes de chefe, objetivos) só crescem no fim.
4. Id desconhecido é ignorado, não derruba a leitura.

| Campos da 2.0 | O que acontece numa partida antiga |
| --- | --- |
| `grid`, `ring` | sem `grid`, o mapa abre com 200 m |
| `spec`, `specWait` | o jogo oferece o caminho se o herói já passou do nível 8 |
| `downed`, `ward`, `memorial`, `squads`, `morale` | vazios; moral 60 |
| `fort`, `queue`, `auto`, `repairFirst` | sem fortaleza, fila vazia, automações desligadas |
| `era`, `land`, `tele` | calculados pela wave; sem avisos no chão |
| `goals`, `sealed`, `slain`, `report` | contagem a partir da reabertura |
| `enemies[].bs` | fase do chefe deduzida da vida |
| `enemies[].bs.pt` | partes do corpo do chefe inteiras |

As configurações seguem a mesma regra, em `SaveManager.ts`. Uma partida real do mapa de 200 m está em `tests/fixtures/partida-mapa-200.json` e é aberta nos testes.

**Tamanho:** wave 150 com exército cheio ocupa de 57 a 59 KB. O limite da nuvem é 400 KB.

## No banco

O banco é o do Agenda Emi. O jogo só existe no schema `eternal_bastion`, com o papel `eternal_bastion_app`.

| Migração | Situação |
| --- | --- |
| `20261231220000_eternal_bastion.sql` | aplicada |
| `20270101120000_eternal_bastion_ranking.sql` | **não aplicada**: testada só no Postgres embutido dos testes. Depende de autorização (`RANKING.md`) |

Nenhuma migração apaga ou altera tabela existente.

## Recordes

Mudança de equilíbrio que torna recordes incomparáveis pede aumentar `RULES_VERSION` (`core/records.ts`). Os antigos continuam visíveis, marcados com a versão deles.
