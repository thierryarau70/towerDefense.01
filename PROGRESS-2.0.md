# Eternal Bastion 2.0 • Registro de execução

**Estado** — Os nove chefes foram refeitos e a primeira entrega verificável está completa. Nada foi publicado nem enviado: o trabalho da 2.0 está em commits locais na branch `claude/happy-lovelace-s9okle`. Produção segue em `2b5cd8e`.

**Próxima ação** — Fechar o que falta da etapa 03 e seguir para os benchmarks da 01.

- Próximo comando: `node scripts/chefes.mjs guerreiro 1,2,3,4,5,6 5,10,20`
- Próximo teste a escrever: recompensa Coração de Ignarys cai uma vez e sobrevive ao salvamento.

## Etapas

- [ ] 01 • Base técnica e desempenho — **parcial**: cenário repetível pronto; faltam benchmarks, limites de FPS, economia de bateria e travas
- [ ] 02 • Direção de arte
- [ ] 03 • Chefes mais difíceis — prioridade máxima — **parcial**: nove chefes, postura, fases e modificadores prontos; pendências abaixo
- [ ] 04 • Combate
- [ ] 05 • Exército
- [ ] 06 • Heróis
- [ ] 07 • Equipamento, forja e cartas
- [ ] 08 • Exploração
- [ ] 09 • Fortaleza
- [ ] 10 • Eras e hordas
- [ ] 11 • Interface, mobile e som
- [ ] 12 • Modos e progressão

## Primeira entrega verificável

- [x] Confirmar branch, mudanças locais e scripts de teste.
- [x] Registrar chefe, seed, versão, atributos, tropas, equipamento e resultado original.
- [x] Implementar aviso, travamento de mira, execução, recuperação, recarga e mudança de fase.
- [x] Exibir área de perigo e estado do chefe no jogo.
- [x] Testar esquiva, dano, transição única, morte e salvamento durante ataque.
- [x] Comparar estratégia passiva e ativa com o mesmo cenário.
- [x] Registrar medições e pendências. Expandir para os demais chefes.

## Etapa 03: o que falta

- Coração de Ignarys, com equipamento, aparência e torre dracônica. Entra junto da etapa 09, que já prevê essa torre.
- Cauda e asas de Ignarys como alvos separados.
- Retrato do chefe na barra e introdução que possa ser pulada.
- Som próprio por tipo de golpe; hoje são usados os sons que já existiam.
- Duplas de chefes. As duplas de modificadores já são validadas.
- Lutas ainda abaixo da hipótese do roteiro: Brakk com herói ativo (12 s para um alvo de 15 a 30), Mordrak com guerreiro, arqueiro e paladino ativos (24 a 34 s para 40 a 75) e Aetherion (50 a 57 s para 120 a 180).
- Dificuldade Veterano: o jogo ainda não tem dificuldades; elas são da etapa 12.

## Sessões

### 01/01/2027 • chefes

- **Branch e commit inicial:** `claude/happy-lovelace-s9okle`, `a25b1c3`.
- **Critério:** reproduzir a wave 10, tornar Mordrak um chefe que se lê e se vence reagindo, expandir para os nove.
- **Arquivos principais:** `BossSystem.ts`, `BossModSystem.ts`, `Boss.ts`, `enemies.ts`, `bossMods.ts`, `balance.ts`, `Serializer.ts`, `BossBar.vue`. Detalhes em `docs/CHEFES.md`.

**Decisões**

- O estado do chefe é todo serializável. Antes, recarregar no meio de um golpe apagava aviso, recarga e investida.
- Cada partida conta os próprios ids. Antes o contador era do processo, e a mesma semente podia dar partidas diferentes.
- Só padrões não bastavam: o chefe caía antes de mostrá-los. Vida dos principais ×3,6, lendas ×6, minis ×3; dano ×1,15 a ×1,3. Está acima da faixa sugerida no roteiro porque as lutas mediam 4 a 8 s.
- Tropas causam 60% do dano em chefes. Antes faziam até 89% do trabalho na wave 10.
- As conquistas esperam o chefe cair para aparecer: a placa cobria os avisos.

**Medições** — simulação, mediana de 6 sementes (wave 10) ou 4 (demais; Brakk 6 no "depois"), sobre as partidas de `tests/fixtures`. "Ativo" desvia e usa habilidades; "passivo" ignora os avisos.

| Wave 10, Mordrak | Antes, passivo / ativo | Depois, passivo / ativo | Baixas depois, passivo / ativo | Dano especial no herói depois |
| --- | --- | --- | --- | --- |
| Guerreiro | 5,4 / 4,8 s | 26,1 / 24,4 s | 7 / 7 de 22 | 54 / 0 |
| Arqueiro | 6,0 / 5,3 s | 36,7 / 28,3 s | 14 / 10 de 17 | 344 / 0 |
| Mago | 6,4 / 7,2 s | 54,1 / 46,4 s | 18 / 12 de 19 | 456 / 0 |
| Paladino | 5,6 / 5,3 s | 39,3 / 34,3 s | 17 / 5 de 22 | 545 / 0 |

| Guerreiro | Antes, passivo / ativo | Depois, passivo / ativo |
| --- | --- | --- |
| Wave 5, Brakk | 3,9 / 3,5 s | 18,2 / 12,4 s |
| Wave 20, Galdor | 4,4 / 3,1 s | 20,4 / 28,4 s |
| Wave 30, Darius | 5,9 / 6,1 s | 24,7 / 31,6 s |
| Wave 40, Valthor | 5,6 / 6,1 s | 50,2 / 32,9 s |
| Wave 50, Ignarys | 6,7 / 5,4 s | 39,4 / 46,6 s |
| Wave 100, Aetherion | 29,1 / 11,5 s | 57,0 / 50,0 s |

Todas as lutas da wave 10 terminaram com o chefe morto e o castelo de pé. Com o guerreiro na wave 10 a diferença entre reagir e ignorar ainda é pequena. Nas waves 20 em diante o castelo é restaurado a cada passo.

Jogador automático, 8 sementes por herói, limite na wave 20: 26 de 32 partidas chegavam lá antes e 22 de 32 chegam agora. Nenhuma cai antes da wave 10.

**Salvamento:** as partidas medidas têm de 14 KB (wave 5) a 42 KB (wave 100), para um limite de 400 KB na nuvem. Partidas antigas abrem normalmente.

**Testes automatizados:** 177 de unidade e tipos sem erro. No navegador, 10 dos 11 cenários passaram na rodada completa; "celular deitado" falhou com a máquina ocupada por medições e passou sozinho em seguida. Fotos conferidas no computador e no celular, de dia e de noite, na qualidade alta e na baixa.

**Falhas encontradas e corrigidas**

- O efeito de lentidão do modificador Glacial nunca passava.
- As setas da corrida apontavam para o chefe, e não para onde ele vai. O erro vinha da versão 1.
- O herói simulado ficava preso atrás do castelo e distorcia as medições das waves 20 em diante.

**Testes humanos pendentes:** dificuldade sentida por pessoas em cada chefe, leitura dos avisos num celular real e desempenho em aparelho físico.

### 01/01/2027 • auditoria da versão 1

#### Auditoria da versão 1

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

#### Testes a cada push

`.github/workflows/testes.yml` roda tipos, testes de unidade e geração do site. Os cenários no navegador continuam manuais: sem placa de vídeo são lentos e falham por tempo.

## Pendências que dependem de alguém

| Pendência | O que falta |
| --- | --- |
| Envio da branch | permissão para o push; até lá os commits existem só na máquina da sessão |
| Ajuste de desempenho | medir em um Android intermediário e em um iPhone |
| Equilíbrio das waves 20 em diante | partidas de pessoas |
| Ranking on-line | confirmar se é desejado; muda a função e o banco compartilhados com o Agenda Emi |
| Branch `main` | decisão de quem cuida do repositório |

## Regras que continuam valendo

- Nada vai para produção nem para o repositório remoto sem pedido.
- Campo novo no salvamento é sempre opcional.
- Nada muda fora do schema `eternal_bastion`.
- As decisões técnicas estão no `PROGRESS.md`; a arquitetura, no `HANDOFF.md`.

## Modelo para cada sessão

Duplique este bloco e mantenha o histórico. Só marque uma etapa concluída com evidência. Distinga pendência, execução, bloqueio e validação humana.

- Data, branch e commit inicial
- Tarefa e critérios de aceitação
- Arquivos alterados e decisões
- Comandos executados e resultados
- Medições antes e depois, com seed e ambiente
- Compatibilidade de saves, interface e desempenho
- Falhas anteriores, regressões e correções
- Testes físicos ou humanos pendentes
- Commit local e próxima ação executável
