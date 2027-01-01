# Desempenho

Metas: 60 quadros por segundo em computador e 30 em celular intermediário. **Nenhuma das duas foi confirmada em aparelho de verdade.** Tudo abaixo foi medido em máquina sem placa de vídeo.

## Medido

| O quê | Resultado | Como |
| --- | --- | --- |
| Passo da simulação, 120 soldados × 141 inimigos e chefe | mediana 0,59 ms, p95 4,51 ms (sobram 33 ms por passo) | `node scripts/desempenho.mjs 600`, com outras tarefas rodando junto |
| Batalha, qualidade média | 0,37 milhão de triângulos | painel F3 |
| Menu, qualidade baixa | 0,28 milhão, 61 chamadas | castelo 10, plano geral |
| Menu, qualidade média | 1,65 milhão, 123 chamadas, com sombras | castelo 10, plano geral |
| Salvamento na wave 150 | 57 a 59 KB | teste automático |

O menu na média era de até 6,3 milhões de triângulos: todos os soldados usavam o modelo completo, mesmo longe.

## Como se adapta

- **Qualidade** (`graphics/quality.ts`): três níveis de resolução, sombra, partículas, grama, fauna e marcas no chão.
- **Automático:** se os quadros caem, a resolução desce até 80%; depois a qualidade desce um nível, sempre entre waves. Abaixo de metade da meta, vai direto a 60%.
- **Limite de quadros:** 30, 45, 60 ou livre, e economia de bateria.
- **Malhas:** três por personagem. `lodNear` diz até onde a completa aparece. No menu ela vale a 38% da distância.
- **Instâncias:** tropas, inimigos, árvores e objetos largados no chão são desenhados em lote.
- **Contexto perdido:** o jogo avisa, tenta de novo e registra no diagnóstico.

## Onde olhar primeiro

F3 ou `?debug=1` mostram quadros, mediana, p95, custo da simulação, chamadas, triângulos, entidades e memória. Em aparelho real, anote modelo, qualidade, wave e esses números.
