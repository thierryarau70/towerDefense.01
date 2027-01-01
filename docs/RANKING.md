# Ranking online

**Situação: pronto e testado só no servidor local. Nada foi aplicado no projeto remoto.** A chave `public.ranking` em `nuxt.config.ts` está desligada; sem ela o jogo não mostra nem envia nada.

## Como confere

1. Ao começar, o aparelho pede um **bilhete**. O servidor anota a hora e a configuração (modo, dificuldade, herói, mapa, semente).
2. Ao terminar, envia o resultado com o histórico por wave. O bilhete vale uma vez.
3. O servidor recusa o que nenhuma partida honesta alcança: mais tempo de jogo do que o relógio permite em 3x, waves rápidas demais, abates acima da maior horda possível, histórico incoerente, vitória sem cumprir o modo, desafio de outro dia (`supabase/functions/eternal-bastion/score.ts`).
4. Sem bilhete (partida começada sem internet), o resultado vai para uma **lista separada**, "Sem confirmação".

**Limite honesto:** isto barra resultado inventado, não barra um jogo adulterado que jogue devagar. A defesa completa seria reproduzir a partida no servidor a partir dos comandos gravados, possível porque a simulação é determinística, mas fora desta etapa.

## Privacidade

Só participa quem tem conta **e** liga "Mostrar minhas partidas". Aparecem apelido, herói, mapa, semente e números. Desligar apaga tudo o que foi enviado; apagar a conta também.

## Para ligar (precisa de autorização)

1. Aplicar `supabase/migrations/20270101120000_eternal_bastion_ranking.sql` (só acrescenta duas tabelas ao schema `eternal_bastion`).
2. Publicar a função `eternal-bastion` com `api.ts`, `score.ts` e `index.ts`.
3. Mudar `ranking` para `true` e publicar o jogo.

Teste: `npx vitest run tests/unit/ranking.test.ts` e `node tests/e2e/run.mjs "placar"`.
