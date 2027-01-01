# Testes

| Comando | O que confere |
| --- | --- |
| `npm run typecheck` | tipos. `npx vue-tsc --noEmit` não verifica nada neste projeto |
| `npm test` | simulação, regras, salvamento, API da conta sobre Postgres embutido |
| `npm run generate && npm run test:e2e` | 17 cenários no Chromium, contra a versão gerada |
| `npm run test:e2e <texto>` | só os cenários com esse texto no nome |

`.github/workflows/testes.yml` roda tipos, unidade e geração a cada push. Os cenários de navegador são rodados à mão: sem placa de vídeo são lentos, e mais de dois ao mesmo tempo falham por tempo.

## Medições

Nenhuma prevê o que uma pessoa faz. Servem para comparar antes e depois, com a mesma semente.

| Comando | Mede |
| --- | --- |
| `node scripts/estrategias.mjs` | herói, exército, economia, torres e híbrida (`BALANCEAMENTO.md`) |
| `node scripts/chefes.mjs <heróis> <sementes> <waves>` | lutas contra chefes, passivo e ativo |
| `node scripts/modos.mjs <modos> <dificuldades> <sementes>` | cada modo até o fim |
| `node scripts/alcance.mjs <heróis> <sementes> <wave>` | até onde o automático chega |
| `node scripts/jornada.mjs <herói> <sementes> <wave>` | escolhas da jornada com três posturas (`JORNADA.md`) |
| `node scripts/desempenho.mjs 600` | custo da simulação |
| `node scripts/sinais.mjs todos baixa` | visibilidade dos avisos no chão |

## Só uma pessoa pode conferir

- Quadros por segundo, calor e bateria em celular intermediário e em iPhone.
- Falas, músicas e efeitos ao ouvido.
- Dificuldade da wave 20 em diante e do capítulo 3 da campanha.
- Avisos no chão sob sol forte, e as paletas para daltonismo com quem precisa delas.
- Recorte da tela (notch), Safari, instalação e a folha de compartilhar.
