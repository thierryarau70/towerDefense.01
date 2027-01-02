# Eternal Bastion 2.0 • Registro de execução

**Estado** — As doze etapas estão implementadas e testadas por máquina. O trabalho está na branch `claude/happy-lovelace-s9okle`, enviada ao GitHub com permissão do usuário. Produção está em `c830028` (novidade 34).

**Próxima ação** — Cooperativo, etapa 2 (`docs/COOP.md`). Do roteiro da 2.0, o que falta depende de pessoas ou de autorização (veja "Pendências que dependem de alguém").

- Próximo comando, se pedirem a publicação: a seção 9 do `HANDOFF.md`.
- Próximo teste: uma pessoa jogando a prévia em um Android intermediário e em um iPhone, com o F3 ligado.

## Etapas

- [x] 01 • Base técnica e desempenho — cenário repetível, medição, limite de FPS e economia de bateria
- [x] 02 • Direção de arte — menu vivo, fauna, ruínas, marcas da batalha, avisos medidos e paleta única
- [x] 03 • Chefes mais difíceis — prioridade máxima
- [x] 04 • Combate
- [x] 05 • Exército
- [x] 06 • Heróis — doze caminhos
- [x] 07 • Equipamento, forja e cartas
- [x] 08 • Exploração — oito territórios
- [x] 09 • Fortaleza — cinco rumos
- [x] 10 • Eras e hordas — nove eras, 25 tipos de wave, dez eventos com decisão
- [x] 11 • Interface, mobile e som — interface, controles, trilha, ambiente e falas em português com legenda
- [x] 12 • Modos e progressão — nove modos, quatro dificuldades, campanha, Salão, missões, relatório; ranking online pronto e desligado; cooperativo como protótipo isolado

## Primeira entrega verificável

- [x] Confirmar branch, mudanças locais e scripts de teste.
- [x] Registrar chefe, seed, versão, atributos, tropas, equipamento e resultado original.
- [x] Implementar aviso, travamento de mira, execução, recuperação, recarga e mudança de fase.
- [x] Exibir área de perigo e estado do chefe no jogo.
- [x] Testar esquiva, dano, transição única, morte e salvamento durante ataque.
- [x] Comparar estratégia passiva e ativa com o mesmo cenário.
- [x] Registrar medições e pendências. Expandir para os demais chefes.

## Ressalvas das etapas marcadas

- **Aetherion (03)** dura de 41 a 168 s conforme a montagem, menos que os 120 a 180 s sugeridos. A vida não foi aumentada: o multiplicador já passa do teto do roteiro e a wave 100 já derruba a maioria das fortalezas automáticas (`docs/CHEFES.md`).
- **Waves 200 e 300:** com o automático, o herói faz quase todo o dano e a luta fica mais fácil que na 100 (`docs/BALANCEAMENTO.md`). Precisa de confirmação com pessoas antes de mexer.

## Como verificar

- Tipos: `npm run typecheck`. O comando `npx vue-tsc --noEmit` não verifica nada neste projeto.
- Unidade, em três partes que podem rodar juntas: `npx vitest run tests/unit/world.test.ts`; `npx vitest run tests/unit/chefes.test.ts tests/unit/modificadores.test.ts`; e o resto com `--exclude`.
- Simulação: `node scripts/desempenho.mjs 600`. Chefes: `node scripts/chefes.mjs <herói> <sementes> <waves>`.
- Retratos de um modelo só: `node scripts/build-images.mjs retratos <filtro>`.

## Sessões

### Novidade 35 • lugares no mini mapa (não publicada)

Cada lugar do vale tem símbolo e cor no mini mapa e no mapa grande (`app/utils/mapa.ts`, `poiTodo`): dourado quando há o que fazer, vermelho com guardas, verde quando já é do jogador. Os mais próximos fora do recorte aparecem na borda; o mapa grande lista todos com a distância.

### Cooperativo, etapa 1 (sem efeito no jogo publicado)

Assentos no `World`, mapa de 400 a 520 m e dificuldade por jogador em campo (`docs/COOP.md`, `CrewSystem.ts`, `tests/unit/coop-mundo.test.ts`). Próximo comando: `npx vitest run tests/unit/coop-mundo.test.ts tests/unit/coop.test.ts`. Próximo passo: etapa 2, levar `experimentos/coop/` ao formato de assentos e abrir a sala em um servidor local. Próximo teste: dois aparelhos na mesma rede.

### Novidade 34 • gráfico clássico na partida

A batalha volta ao desenho clássico por padrão; o pixel art é opção em Configurações (`look`, `setPixel`). Menu e interface seguem em pixel art. Publicada com autorização.

### Novidade 33 • fantasia sombria, ritmo, exército e som

Visual em pixel art no jogo inteiro (`docs/PIXEL.md`), um minuto entre waves, formação cerrada e guarnição (`docs/BALANCEAMENTO.md`) e mesa de som (`docs/SONS.md`). Publicada com autorização. Próximo: o multiplayer, pausado. Falta a avaliação de pessoas ao ouvido, no equilíbrio e em celular físico.

### 01/01/2027 • verificação final

**Feito.** Asas e cauda de Ignarys quebram (`docs/CHEFES.md`). No Solo somem botões e cartas que não fariam nada. Comparador de cinco estratégias (`scripts/estrategias.mjs`) com 30 partidas inteiras e 60 preparadas. Documentos de design, balanceamento, heróis, exército, mundo, economia, desempenho, testes e migrações. README e HANDOFF atualizados.

**Defeitos achados e corrigidos.** Com "Pular cenas", o cartão do chefe cobria a batalha. O teste do teto de abates montava 120 mapas e estourava o tempo de vez em quando, também na integração contínua; agora monta dois.

**Medições automáticas.** 466 testes de unidade e tipos sem erro. Bateria completa no navegador: 14 de 16 passaram de primeira; "celular deitado" e "toque" falharam por esperas curtas do próprio teste, foram corrigidos e passaram repetidos sozinhos. Estratégias: tabelas em `docs/BALANCEAMENTO.md`.

**Não verificado por pessoas.** Nada desta sessão foi jogado por uma pessoa.

### 01/01/2027 • etapa 02 e falas

**Feito.** Menu vivo com o castelo e o herói da conta (`docs/ARTE.md`), painel de aparência, pular cenas, bichos por mapa, ruínas e margens, crateras, queimaduras, pegadas, flechas, entulho, rachaduras nas muralhas, contorno escuro nos avisos, paleta única em toda a interface. 106 falas em português com legenda e volume próprio (`docs/FALAS.md`).

**Defeitos achados e corrigidos.** Avisos de ataque sumiam sob a superfície do rio. O rio ficava claro como de dia durante a noite. No menu, castelo 6 ou maior aparecia com muralha pequena e sem portões, e todo soldado usava o modelo mais detalhado. Dois testes de navegador dependiam de sorte.

**Medições automáticas.** 457 testes de unidade. Dezesseis cenários de navegador passam; cinco falharam na bateria completa, com a gravação das falas disputando a máquina, e passaram depois, dois deles com o teste corrigido. Avisos na qualidade baixa, 8 mapas, dia e noite: diferença de cor mínima 53 (Lab) e contraste mínimo de 4,1:1 (`node scripts/sinais.mjs todos baixa`). Menu na qualidade média: 1,6 milhão de triângulos e 120 chamadas com castelo 10; na baixa, 0,28 milhão e 61.

**Não verificado por pessoas.** As falas não foram ouvidas. Quadros por segundo do menu e das marcas em celular de verdade. Gosto pela paleta.

### 01/01/2027 • etapa 12

**Feito.** Modos e dificuldades (`docs/MODOS.md`), campanha de cinco capítulos, objetivos na tela, campo de testes isolado, relatório com gráfico, conselhos e cartaz, Salão dos Heróis, 16 brasões, missões que não vencem, recordes por modo, dificuldade e versão, música de vitória. Ranking online com conferência no servidor, desligado (`docs/RANKING.md`). Cooperativo em `experimentos/coop/` (`docs/COOP.md`).

**Defeitos achados pelos testes e corrigidos.** A muralha dos capítulos que começam com castelo maior nascia sobre outra construção. A placa de conquista cobria o relatório final.

**Medições automáticas.** 446 testes de unidade passam. Sobrevivência em Veterano idêntica à anterior. Salvamento da wave 150: 57 a 59 KB. Passo da simulação com 120 soldados, 141 inimigos e chefe: mediana 0,59 ms, p95 4,51 ms, medido com outras tarefas rodando junto.

**Não verificado por pessoas.** Diversão e dificuldade de cada modo, capítulo 3 em especial; folha de compartilhar do celular; música de vitória de ouvido.

**Depende de autorização.** Migração e função do ranking no projeto remoto.

### 01/01/2027 • etapa 11

- **Interface:** mapa do vale, setas do que está fora da tela, câmera no castelo ou em qualquer ponto, menu circular com tempo lento, números de dano somados e anel sob o herói.
- **Controles:** teclas trocáveis; no toque, posição, tamanho, opacidade, sensibilidade e modo canhoto completo.
- **Conforto:** menos efeitos, duas paletas para daltonismo, letra simples.
- Detalhes em `docs/INTERFACE.md`.

**Testes automatizados:** 389 testes de unidade. Dois cenários novos de navegador ("interface" e "toque"), que passam; "celular deitado", "partida no computador" e "tutorial" repetidos e passando.

**Testes humanos pendentes:** aparelho com entalhe, Safari instalado, conforto do polegar e confirmação das paletas.

### 01/01/2027 • etapa 10

- **Nove eras** (`data/eras.ts`, `EraSystem`): cada uma muda uma regra, a luz, o clima e a cobertura do chão. A Ascensão combina duas regras por dezena, pela semente.
- **25 tipos de wave** com dica de como vencer, histórico para não repetir tipo nem lado, alívio depois do chefe, teto de 200 na fila e objetivo na tela. Alvos especiais levam um losango sobre a cabeça.
- **Dez eventos com decisão** (`ChoiceSystem`, `EventCard.vue`): preço e consequência à vista, sem pausar, recolhidos em momento crítico, gravados no Memorial.
- **Presos:** quem fica 16 s sem avançar nem lutar volta para a estrada.
- **Salvamento:** `era` opcional; `mk`, `sd`, `sp` e `pz` opcionais nos inimigos. Partida antiga testada.
- Detalhes, números e como medir em `docs/ERAS.md`.

**Testes automatizados:** tipos sem erro; 382 testes de unidade (30 novos em `tests/unit/eras.test.ts`). Save da wave 150 com mais de 220 inimigos nos oito mapas: de 56 a 59 KB, ida e volta igual. Passo da simulação nesse cenário: 0,36 a 1,10 ms no contêiner.

Navegador: 9 dos 11 cenários passaram de primeira. "conta" e "novidades" estouraram o tempo enquanto outros testes pesados rodavam; repetidos depois, passaram (uma vez e três vezes). "novidades" agora mostra o estado da partida se falhar.

**Testes humanos pendentes:** sensação de cada era em partida longa; cartão de decisão no celular em pé.

### 01/01/2027 • etapa 09

- **Cinco fortalezas** (`data/fortress.ts`, `FortressSystem`, `models/forts.ts`): escolha única com o castelo no nível 10. Cada uma tem modelo, preço, bônus, um limite e um ganho por nível de castelo que não tem teto.
- **Nove construções:** academia, observatório, oficina, biblioteca, monumento, quartel de elite, posto avançado, torre dracônica e altar de runas. Hospital, estábulo, templo e mercado já existiam e foram mantidos.
- **Obras:** fila com até 24 itens (cobra só ao começar), evolução em lote, muros em linha, cancelamento com devolução exata, prioridade de reparo, produção por minuto, favoritas e duas automações desligadas por padrão.
- **Salvamento:** campos opcionais `fort`, `queue`, `auto`, `repairFirst` e, na construção, `p` (o que foi pago na obra em andamento).

**Testes automatizados:** tipos sem erro e 342 testes de unidade (24 novos em `tests/unit/fortaleza.test.ts`). Quatro cenários de navegador repetidos e aprovados. Fotos conferidas no computador e no celular deitado.

**Testes humanos pendentes:** equilíbrio entre as cinco fortalezas em partida longa.

### 01/01/2027 • etapa 08

- **Territórios** (`data/maps.ts`, `TerritorySystem`): cinco mapas novos (deserto, pântano, lua, celestial, abismo), todos de 300 m, e uma regra, uma fase e uma relíquia para cada um dos oito. Números em `BALANCE.land`.
- **Terreno** (`WorldMap`): travessias que abrem e fecham, pontes que caem e são refeitas, leitos rasos. Nenhuma mudança pode isolar uma entrada (`linked()`), e os 31 pontos antigos mantêm número e lugar.
- **Pontos** (`PoiSystem`): vila, cemitério, templo, caverna, observatório, fortaleza, forja, portal, ninho, altar, fogueira, oásis e tumba; regiões aliadas, inimigas, contestadas e corrompidas no minimapa.
- **Resistência dos mapas novos** cresce até a wave 12 (`foeHp`). Sem melhorias permanentes, o jogador automático chega entre a wave 8 e a 15 neles.
- **Salvamento:** campo opcional `land`; pontos ganharam `gone`, `won` e `seen`, também opcionais.
- **Som:** ambiente próprio para cada território novo e vendaval nas fases de vento.

### 01/01/2027 • etapas 04 a 07 e som

- **Som:** músicas em camadas que acompanham a batalha, voz própria por chefe e ambientes, todos sintetizados por `scripts/build-audio.mjs`. Nenhuma pessoa ouviu ainda.
- **04 • Combate** (`GuardSystem`, `ReactionSystem`, `data/combos.ts`): bloqueio, aparo, esquiva perfeita com contra-ataque, reações entre elementos e oito pares de habilidades.
- **05 • Exército** (`VeteranSystem`, `SquadSystem`): patentes, capitães com traço e função, feridos, hospital, memorial, moral, três esquadrões e planos de batalha.
- **06 • Heróis** (`data/specs.ts`, `SpecSystem`): três caminhos por herói a partir do nível 8, com passiva, habilidade alterada, suprema evoluída no 16, três cartas, conjunto afim e silhueta. A escolha vai para o salvamento (`spec`, `specWait`).
- **07 • Equipamento** (`ForgeSystem`, `data/runes.ts`, `models/gear.ts`, `graphics/preview.ts`): dez peças visíveis em seis raridades, prévia 3D, comparação com conjuntos, filtros, favoritos, trava, origem, desmonte, venda automática, refino, reforja, fusão, item coroado e runas removíveis.
- **07 • Cartas** (`CardSystem`): dez cartas novas, doze evoluções em ramos, quatro combinações novas, afinidades e conflitos no sorteio e livro das cartas. As 75 antigas mantêm ordem e id. A antiga "Último Bastião" (`ultimo`) passou a se chamar "Última Defesa", porque o roteiro pede uma carta nova com aquele nome.
- **Campos novos no salvamento**, todos opcionais: `spec`, `specWait`, `runes`, `autoSell`, `mats`, `uniques`, `downed`, `ward`, `fallen`, `memorial`, `squads`, `morale`.

**Testes automatizados:** tipos sem erro e 278 testes de unidade passando (32 de mundo, 44 de chefes, 202 nos demais). Telas novas conferidas por foto no computador e no celular deitado.

**Medição da simulação** neste ambiente, com 120 soldados contra 120 inimigos, antes da etapa 06: mediana 0,57 ms e p95 1,12 ms por passo.

**Testes humanos pendentes:** ouvir o som, sentir a dificuldade dos caminhos e medir quadros por segundo em aparelho físico.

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

### 01/01/2027: pedidos de quem joga

- **3x:** velocidade 1, 1,5, 2 e 3.
- **Sons:** arco, besta, espada, maça, escudo, magia e impactos montados com gravações CC0 (`docs/SONS.md`).
- **Dificuldade:** fúria da horda, que reage a herói forte vencendo com folga (`FurySystem.ts`, `docs/BALANCEAMENTO.md`).
- **Chefes:** fases garantidas, fôlego contra dano muito alto, golpe que fere com fúria e teto de roubo de vida (`docs/CHEFES.md`).
- **Sair da janela:** no computador a partida segue, mesmo com a página escondida (`docs/INTERFACE.md`).
- **Partida travada no nível alto:** carta Maestria quando todas estão no máximo. Em produção (`af9dc8f`).
- **Novidade 18, em produção (`f3a4334`):** traçado de mapa por partida e cenário a cada dez waves (`docs/MUNDO.md`), barras de vida, traços, música e espólio de chefe (`docs/CHEFES.md`), horda à altura do equipamento (`docs/BALANCEAMENTO.md`), 28 cartas e 10 combinações, árvore de habilidades com 131 nós em dez galhos (`legacy.ts`, `utils/arvore.ts`, `LegacyPage.vue`) e herói em 3D na página Heróis.
- **Novidade 19, em produção (`9fd07db`):** evoluções de classe nos níveis 24, 40 e 60 e ascensão do 100 em diante, carta automática após 10 s, Lâminas Orbitais e Orbe Familiar desenhados (`docs/HEROIS.md`), placa compacta no celular, minimapa de perto com setas na borda e altura corrigida no app do iPhone (`docs/INTERFACE.md`).
- **Novidade 20, em produção (`6d9f505`):** pacote Mundo: folhas, água, fogo, transparência e nitidez no celular (`docs/ARTE.md`, `docs/DESEMPENHO.md`); analógico que não prende (`useTouchGuard.ts`), menu de opções que recolhe e avisos no chão legíveis na Baixa. Próximos pacotes combinados: chão e construções; personagens.
- **Novidade 21 (`050a8a6`):** cada nível do castelo refaz a muralha inteira e traz um ganho (torres do 6 ao 10, resistência depois), e toda torre mostra a vida (`ConstructionSystem.ts`, `OverlayRenderer.ts`, `HANDOFF.md` seção 4).
- **Próximo comando:** `node tests/e2e/run.mjs`. **Próximo teste humano:** wave 50 em diante com equipamento forte, escolhendo as três evoluções; conferir se a forma lendária deixa chefe fácil demais.
- **Vozes pelo HeyGen:** as 106 falas refeitas em português do Brasil pela API, uma voz por personagem (`docs/FALAS.md`).

## Pendências que dependem de alguém

| Pendência | O que falta |
| --- | --- |
| Ajuste de desempenho | medir em um Android intermediário e em um iPhone |
| Equilíbrio das waves 20 em diante | partidas de pessoas |
| Publicação da 2.0 | pedido explícito a cada versão; no ar está a `68bd01b` |
| Ranking on-line | pronto e desligado; ligar muda a função e o banco compartilhados com o Agenda Emi |
| Falas e músicas | alguém ouvir, com atenção à pronúncia |
| Branch `main` | decisão de quem cuida do repositório |

## Regras que continuam valendo

- Nada vai para produção sem pedido. O envio da branch de desenvolvimento está liberado.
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

## Novidade 22 (`20c56d0`)

Perigo dos chefes por barra de vida (`BALANCE.boss.peril`, `docs/CHEFES.md`) e barras de vida maiores (`OverlayRenderer.ts`).

## Novidade 23: pacote 2 e fendas (publicada em `20294b3`)

- Pacote 2, chão e construções: `docs/ARTE.md`, seção "Mundo: chão e construções".
- Fendas: `RiftSystem.ts`. Defeito antigo corrigido: todas as manchas do chão dividiam o mesmo círculo e só a última aparecia.
- Falta: teste em aparelho físico.
- Próximo comando: `npm run typecheck && npm test`. Próximo teste: `npm run test:e2e`. Depois, pacote 3 (personagens).

## Novidade 24: pacote 3 e cartas Aprimoradas (publicada em `72d4129`)

- Cartas Aprimoradas (10 cópias): `docs/BALANCEAMENTO.md`. Não há campo novo no salvamento: tudo sai da contagem de cópias.
- Heróis, tropas, inimigos, chefes, dragões, golem e máquinas: `docs/ARTE.md`, seção "Personagens". Esta parte não muda regras.
- Câmera afastada: `docs/ARTE.md`, seção "Câmera afastada".
- Intermitente: o cenário "perda de contexto" falhou 1 vez em 6 com `object does not belong to this context` no console; a partida voltou. Causa não encontrada.
- Falta: teste em aparelho físico e opinião de quem joga.
- Próximo comando: `npm run typecheck && npm test`. Próximo teste: `npm run test:e2e`.

## Novidade 25: Alta mais fluida no celular (publicada em `f2f68eb`)

- Relato: no iPhone, na Alta, o jogo começa a travar do nada. Não reproduzido em aparelho físico.
- Lógica e memória descartadas por medição (49 waves seguidas). Mudanças em `quality.ts`, `GameEngine.adapt`, `SceneManager` e `StaticField`.
- Próximo passo: confirmar no iPhone do usuário.

## Novidade 26: jornada da partida (publicada em `f2f68eb`)

- Relíquias, encruzilhada, desafios, mercador, butim, objetivos, vantagem inicial e cinco decisões até o fim: `docs/JORNADA.md`.
- Campo novo opcional no salvamento: `journey`. Nada muda no servidor nem na progressão permanente. Chefes não mudaram.
- Testes: `tests/unit/jornada.test.ts` e o cenário de navegador "jornada da partida".
- `estrategias.test.ts` passou a exigir duas de três sementes: uma semente só dependia da ordem das compras do jogador automático.
- Falta: teste em aparelho físico, opinião de quem joga e equilíbrio com conta forte.
- Próximo passo pedido: modelos e animações dos personagens (articulação, espera viva, passada sem deslizar). O que já existe está em `docs/ARTE.md`, seção "Personagens".

## Novidade 27: passos, espera e golpes dos personagens (publicada em `b3f096d`)

Só a camada gráfica mudou (`materials.ts`, `MeshBuilder.ts`, `models/humanoid.ts`). Nada em `systems`, `entities` ou `core`.

- **Causa da rigidez:** as pernas eram um pêndulo de seno, com o joelho travado na espera, e o pé passava sob o corpo mais depressa do que ele avançava.
- **Agora:** a pose parte do pé firme no chão e calcula quadril, joelho e tornozelo. Peso, respiração, olhar e mãos variam por unidade na espera. Golpe, defesa e dano mexem na base.
- **Teste novo:** `tests/unit/passada.test.ts` confere o deslize por conta, com as velocidades dos dados: menos de 15% em velocidade cheia e menos de 35% acelerando.
- **Galeria:** modos novos `u=`, `s=espera`, `s=golpe`, `s=queda`, `z=` e `tm=` (veja `docs/ARTE.md`).
- **Conferido por imagem:** galeria (espera, andar, correr, golpe, defesa, queda) e batalha na Esmeralda, na Alta. São quadros parados, não vídeo.
- **Falta:** ver em celular físico. Túnicas ainda deslizam um pouco. Cavaleiro montado, golem, lobo, dragão e máquinas não mudaram. Os retratos não foram refeitos: a postura em que eles são feitos quase não mudou.

## Novidade 28: comércio em quantidade (publicada em `fe2c890`)

- No mercado, 1x, 10x, 100x ou Máx. antes de comprar ou vender. Mesmo preço por lote. Teste: `tests/unit/comercio.test.ts`.

## Novidade 29: listas de lado no mouse (em produção, `68bd01b`)

- Roda, arraste e barra visível em todas as listas horizontais (`app/plugins/rolagem.client.ts`). Coberto no cenário "partida no computador".

## Novidade 30: movimentos mais naturais (publicada)

Só a camada gráfica mudou: `materials.ts` e `UnitRenderer.ts`. Nada em `systems`, `entities`, `core` ou `data` além de `news.ts`.

- **Causa:** a espera usava a fase do passo como identidade do boneco. Como a fase dispara ao parar e arrancar, respiração, peso, olhar e mãos eram varridos junto. A isso somavam-se passos demais por segundo, braço da arma balançando como o livre e saltos de um quadro na guarda, no dano e na queda.
- **Por cálculo** (`walk` e `move` da simulação, 40 unidades parando e arrancando): pico da cabeça de 920 para 146 graus por segundo; da mão, de 1013 para 92; do quadril, de 171 para 24 cm por segundo. Passos por segundo: herói 5,3 para 3,7; tropa 5,6 para 3,9; recruta inimigo 3,8 para 2,6.
- **Galeria:** `m=tempo&u=t:recruta&v=4.6` mostra parar e arrancar em 30 quadros; `g=golpe` e `g=reacao` mostram golpes, guarda, dano e queda.
- **Testes:** `passada.test.ts` cobra a cadência e que a espera não use a fase do passo.
- **Falta:** ver em movimento, com gente, e em celular físico. Foram conferidos quadros parados. Retratos não refeitos. Montado, golem, lobo, dragão e máquinas: só ganharam a identidade própria na espera.

Referências, buscadas com Bright e lidas:

- [Procedural Animation: Locomotion 1](https://blog.littlepolygon.com/posts/loco1/) e [2](https://blog.littlepolygon.com/posts/loco2/), Little Polygon: pé preso no apoio, entrada rasante no chão, cadência alta fica cômica.
- [Walk Cycle](https://rustyanimator.com/walk-cycle-animation/), Rusty Animator: braço oposto à perna, corpo mais baixo logo após o apoio.
- [The attack starts before the hit](https://stillbrook.dev/articles/the-attack-starts-before-the-hit), Still Brook: aviso, golpe, contato e volta à guarda.
- [Moving Kratos](https://www.eurogamer.net/moving-kratos-a-deep-dive-into-god-of-war-ragnaroks-animation), Eurogamer: o tempo do combate manda na animação.
- [What makes a great idle animation?](https://www.gamedeveloper.com/art/what-makes-a-great-idle-animation-devs-share-their-favorites), Game Developer: espera viva, sem chamar atenção.
- Sem artigo bom encontrado: postura de escudo, tiro com arco e mistura de transições.

## Novidade 32: chefes a partir do nível 100 (publicada)

- Faixas Ascendido, Exaltado, Ancestral e Eterno, pelo nível do herói. Regras em `docs/CHEFES.md`, medições em `docs/BALANCEAMENTO.md`.
- `tests/unit/chefes100.test.ts`: 17 testes passaram. Os de chefes, modificadores, modos e ranking também.
- A pedido, a bateria completa não rodou depois desta mudança. O cenário "modos, relatório e salão", com a etiqueta pós-100, passou.
- Com a horda, 10 waves seguidas a partir da 200 e da 300: 6 de 8 fortalezas automáticas de pé com a escalada e 6 de 8 sem ela.
- Próximo comando: `npm run typecheck && npm test`. Próximo teste: `npm run test:e2e`.

## Novidade 31: barras de vida e acessibilidade (publicada)

- Configurações, "Barras de vida e números": tamanho, quem mostra, marcas que dispensam a cor, tamanho dos números e o botão "Aplicar leitura fácil". Alto contraste em "Conforto e leitura". Campos em `docs/INTERFACE.md`.
- Campos novos em `Settings`, com padrão igual ao de antes: configuração antiga abre sem migração.
- Teste: cenário "interface" (aplica na cena e permanece depois de recarregar).
- Intermitente: "perda de contexto" falhou 1 vez em 4, com dois cenários em paralelo; sozinho passou 3 de 3. Causa não encontrada.
- Próximo comando: `npm run typecheck && npm test`. Próximo teste: `npm run test:e2e`.
