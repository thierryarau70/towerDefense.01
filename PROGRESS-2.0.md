# Progresso do Eternal Bastion 2.0

Este arquivo foi criado em 01/01/2027. Antes disso não havia `PROGRESS-2.0.md` nem `docs/ROADMAP-2.0.md`: eles não aparecem no histórico do Git, em outra branch nem nas publicações da Vercel. **Nenhum código da versão 2.0 havia sido iniciado.** O ponto de partida é a versão 1, no commit `2b5cd8e`.

## Falta para começar

O escopo da 2.0. Quando o roadmap existir, salve-o em `docs/ROADMAP-2.0.md` e liste aqui as etapas dele. Não deduza o escopo a partir deste arquivo.

## Feito antes do roadmap

### Auditoria da versão 1

Conferido se o que o `PROGRESS.md` marca como pronto existe e funciona. O teste `tests/unit/auditoria.test.ts` repete a parte automática a cada execução:

- os 30 atributos mudam a partida;
- todo efeito de carta e de conjunto e as 17 combinações são lidos por alguma regra;
- os números nos textos de cartas, conjuntos e Legado são os aplicados;
- conjuntos de duas e quatro peças, melhorias do Legado e construções de apoio fazem o que dizem;
- toda conquista tem um contador que o jogo alimenta;
- os totais da documentação batem com os dados.

Encontrado e corrigido:

- O texto do conjunto Juramento da Aurora não dizia que ele dá +3 de regeneração ao exército.
- O texto do Coração de Fênix não dizia que ele dá +20% de vida.
- O efeito `warcry` estava nos dados do Estandarte Real e do Leão Dourado, mas nenhuma regra o lia. Foi removido; os bônus anunciados continuam iguais.

### Testes a cada push

`.github/workflows/testes.yml` roda tipos, testes de unidade e geração do site. Os cenários no navegador continuam manuais: sem placa de vídeo são lentos e falham por tempo.

## Pendências que dependem de alguém

| Pendência | O que falta |
| --- | --- |
| Roadmap da 2.0 | o documento ou a lista do que a versão deve ter |
| Ajuste de desempenho | medir em um Android intermediário e em um iPhone |
| Equilíbrio das waves 20 em diante | partidas de pessoas |
| Ranking on-line | confirmar se é desejado; muda a função e o banco compartilhados com o Agenda Emi |
| Branch `main` | decisão de quem cuida do repositório |

## Regras que continuam valendo

- Nada vai para produção sem pedido.
- Campo novo no salvamento é sempre opcional.
- Nada muda fora do schema `eternal_bastion`.
- As decisões técnicas estão no `PROGRESS.md`; a arquitetura, no `HANDOFF.md`.
