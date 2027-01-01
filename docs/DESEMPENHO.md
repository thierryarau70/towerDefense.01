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

### Mundo novo, mesma cena antes e depois

Vale Esmeralda com mapa fixo, em chamadas e mil triângulos. O lugar e a câmera são os mesmos nas duas medições. O peso cresceu de propósito; **o efeito em quadros por segundo não foi medido em aparelho.**

| Cena | Alta, computador | Média, celular |
| --- | --- | --- |
| Mata fechada | 88 / 627 → 89 / 698 | 71 / 609 → 89 / 657 |
| Rio | 78 / 253 → 79 / 278 | 61 / 348 → 79 / 377 |
| Acampamento | 81 / 421 → 83 / 473 | 77 / 513 → 95 / 562 |
| Castelo | 84 / 370 → 88 / 402 | 73 / 315 → 91 / 321 |
| Câmera longe | 134 / 803 → 136 / 843 | 110 / 569 → 128 / 578 |

As 18 chamadas a mais são o acabamento de tela. Tempo por quadro sem placa de vídeo, tela de 852 × 393 com densidade 3 (só para comparar; não prevê aparelho real): Baixa 76 → 65 ms, Média 340 → 437 ms, Alta 902 → 906 ms.

## Como se adapta

- **Qualidade** (`graphics/quality.ts`): três níveis de resolução, sombra, partículas, grama, fauna e marcas no chão.
- **Densidade** (`sharpness`): a partida começa na densidade padrão do nível. Com folga de quadros, sobe 12,5% por vez até a densidade do aparelho, dentro de um orçamento de pontos: 2,25 na Média e 2,5 na Alta. Se não segurar, volta e não tenta de novo na sessão. Vale também na qualidade escolhida à mão.
- **Acabamento de tela** (`post`): Média usa o leve, com menos amostras de sombra de contato e brilho em meia resolução; Alta, o cheio; Baixa, nenhum.
- **Automático, para baixo:** se os quadros caem, a resolução desce até 80%; depois a qualidade desce um nível, sempre entre waves. Abaixo de metade da meta, vai direto a 60%.
- **Limite de quadros:** 30, 45, 60 ou livre, e economia de bateria.
- **Malhas:** três por personagem. `lodNear` diz até onde a completa aparece. No menu ela vale a 38% da distância.
- **Instâncias:** tropas, inimigos, árvores e objetos largados no chão são desenhados em lote.
- **Contexto perdido:** o jogo avisa, tenta de novo e registra no diagnóstico.

## Onde olhar primeiro

F3 ou `?debug=1` mostram quadros, mediana, p95, custo da simulação, chamadas, triângulos, entidades e memória. Em aparelho real, anote modelo, qualidade, wave e esses números.
