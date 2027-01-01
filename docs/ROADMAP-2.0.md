# Eternal Bastion 2.0 • Plano de implementação para Claude Code

Projeto thierryarau70/towerDefense.01 • https://towerdefense01.vercel.app

## Comece aqui

Salve este plano em docs/ROADMAP-2.0.md e o acompanhamento em PROGRESS-2.0.md na raiz. Se só receber este plano, crie o acompanhamento com as 12 etapas abaixo. Preserve registros existentes. Este documento é suficiente para iniciar a 2.0 mesmo que não haja nenhum commit anterior dessa versão.

Confira branch, status, diff, histórico, README, PROGRESS.md e scripts disponíveis. Preserve os arquivos locais, correções de texto e automação de testes já feitas. Trabalhe em branch de desenvolvimento, sem descartar mudanças ou publicar em produção. Não execute push, migração remota ou contratação de infraestrutura. Use a auditoria anterior quando confirmada. Entregue código jogável já na primeira sessão.

**Ordem de execução sugerida** — 01 enxuta, 03 prioritária, 02, 04 a 12. Os números mantêm a referência do planejamento original. O primeiro resultado que o jogador deve perceber é um chefe mais difícil na wave 10. Não deixe o restante da auditoria ou do trabalho gráfico atrasar esse encontro.

## Contrato técnico

- Preserve Nuxt 4, Vue, Pinia, TypeScript, Three.js, Howler, IndexedDB, PWA e a simulação em World.step, sem DOM, Vue ou Three.js na lógica. Mantenha 30 passos/s, valores configuráveis, RNG determinístico e separação entre eventos de simulação, renderização e HUD.
- Use as funcionalidades existentes antes de criar sistemas paralelos. Preserve conteúdo e IDs. Novos campos opcionais em RunSnapshot com defaults e migrações versionadas. Não reordene pontos antigos. Teste partidas dos mapas de 200 e 300 m, ida e volta de saves e progresso offline. Preserve cópias locais, resolução de conflitos e atualização somente no menu. Meça o tamanho do save frente ao limite da nuvem, documentado como 400 KB.
- O banco é compartilhado com o Agenda Emi. Não acesse dados da clínica. Mantenha contas próprias, schema eternal_bastion e papel eternal_bastion_app. Sem Supabase Auth compartilhado, chaves no cliente ou operações destrutivas. Teste mudanças de servidor localmente com a estrutura existente.
- Interface em português brasileiro. Assets originais ou licenciados, créditos preservados. Atualize retratos, artes, áudio e ícones pelos scripts encontrados no projeto. Revise modelos em seis ângulos e em movimento. A cada versão destinada à publicação, registre as novidades em data/news.ts.
- Implemente cada entrega de ponta a ponta, incluindo controles, interface, simulação, persistência e testes. Se faltar dispositivo, dado ou serviço, registre a limitação e prossiga nas tarefas independentes. Não entregue botões sem função nem apresente estimativas como medições.

## 01 • Base técnica e desempenho

Primeiro localize o gerador de waves, seleção de chefes, IA, dano, efeitos, HUD e serialização. Inspecione data/waves.ts, data/balance.ts, data/enemies.ts e systems/WaveSystem.ts. Descubra o chefe real da wave 10 e como reproduzi-lo. Rode testes de referência e registre falhas anteriores. Passe à 03 assim que tiver um cenário repetível.

Complete a otimização com medições de 30×30, 60×60 e 120×120 unidades, castelo máximo, clima e chefes. Compare tempo de quadro mediano e p95, simulação, memória disponível, entidades, draw calls e triângulos. Investigue travas ao selecionar herói, alternar cenas, minimizar e retomar. Corrija vazamentos, listeners, descarte, colisões e unidades presas. Reutilize instâncias, LOD, culling, materiais, consultas espaciais e pools onde houver ganho medido. Ajuste sombras, partículas e resolução dinamicamente. Ofereça economia de bateria e limites de 30, 45, 60 FPS ou livre. Recupere perda de contexto WebGL com diagnóstico e nova tentativa. Metas de 60 FPS em desktop e 30 em celular intermediário exigem teste físico.

## 02 • Direção de arte

Mantenha fantasia medieval estilizada. Use ouro envelhecido #C9A45C, ferro #171A20, madeira #39271D, vermelho #A33333, azul #355B91, verde #398565, roxo #8053B7 e marfim #E8DFC9. Reserve o maior contraste para ameaças, comandos e recompensas. Unifique tipografia, cartões, ícones e painéis.

No menu, mostre o maior castelo conquistado e o herói atual, patrulhas, bandeiras, ferreiro, comércio, fogo, pássaros e câmera suave. Permita trocar aparência e pular transições. Enriqueça terreno, vegetação, fauna, ruínas, água, pegadas, cinzas, névoa e clima. Registre crateras, queimaduras, flechas, destroços e danos nas muralhas com limites por qualidade. Confira se os sinais de ataque continuam visíveis de noite e na qualidade baixa.

## 03 • Chefes mais difíceis — prioridade máxima

### Primeiro encontro jogável

1. Reproduza a wave 10 com a mesma seed, equipamento, tropas, torres e sequência de comandos antes e depois. Registre tempo até a morte, golpes especiais concluídos, dano no herói e castelo, baixas e origem do dano. Se o simulador atual não alcançar a wave, crie uma fixture determinística usando World.step. Identifique claramente o que foi simulado.
2. Preserve a identidade do chefe encontrado. Dê a ele um ataque de pressão contra grupos e outro que force reposicionamento. Para cada ataque defina alvo, aviso, instante de travar a mira, execução, recuperação e recarga. Dê ao jogador uma rota de fuga e uma janela de contra-ataque. Exiba o aviso real no chão, inclusive no celular. Não persiga o herói com a área já travada.
3. Faça pelo menos uma transição visível de fase que mude o padrão. Use limiares configuráveis. Evite eventos repetidos ao cruzar dois limiares num golpe, reiniciar ou carregar a partida. Dê prioridade à morte quando o dano for letal. Elimine zonas pendentes ao terminar a batalha, exceto efeitos persistentes explicitamente definidos.
4. Teste que o aviso não causa dano, sair da área funciona, permanecer nela pune, o chefe não repete a mesma ação sem recarga e o save no meio da preparação mantém o tempo restante. Confirme que personagens corpo a corpo conseguem contra-atacar. Compare uma defesa passiva com uma partida que reage aos avisos. Mostre o diff e as medições.

### Expandir para os nove chefes

- Modele entrada, perseguição, ataque, reposicionamento, defesa, invocação, recuperação, mudança de fase, fúria e morte conforme cada perfil. Considere densidade, distância, portões, torres, obstáculos e últimas ações. Varie o momento de entrada hoje associado a cerca de 45% da fila. Preserve a prioridade dos eventos especiais.
- Mini-chefes devem ter ao menos um especial. Chefes principais devem ter três habilidades distintas e duas ou três fases. Experimente transições a 70% e 35%. Diferencie comando de tropas, cerco, ressurreição, investida, emboscada, magia territorial, ilusões, pontos fracos e combate de múltiplos estilos. Adapte aos IDs reais.
- Acrescente postura quebrável, vulnerabilidade temporária e retornos decrescentes de controle com recuperação. Experimente 100%, 60% e 30% da duração permitida. Evite imunidade permanente, dano inevitável e ataques simultâneos sem saída. Use som, formas, animação e indicadores de direção além da cor.
- Mostre nome, título, retrato, vida segmentada, postura, estados, introdução pulável e recompensa. Ignarys alterna voo e sopro com pousos acessíveis, asas vulneráveis, cauda, invocações, meteoros e canalização interrompível. Crie Coração de Ignarys, equipamento, aparência e torre dracônica.
- Acima da wave 100, combine modificadores incendiário, glacial, vampírico, tempestuoso, corrompido, blindado, invocador, berserker e espectral. Valide combinações antes de permitir duplas de chefes.

### Balanceamento

Na dificuldade Veterano, use como hipóteses 15–30 s para mini-chefe, 40–75 s para chefe comum, 60–120 s para especial e 120–180 s para a wave 100. Meça tempo invulnerável separadamente. Teste primeiro os padrões. Se continuarem fáceis, experimente em simulação 1,5–2× de vida e 1,15–1,3× de dano para minis, 2–3× e 1,25–1,5× para principais, até 2,5–4× de vida para especiais quando justificado. Não empilhe multiplicadores cegamente sobre mapa, wave e dificuldade. Priorize uma diferença perceptível entre ignorar e responder à mecânica. Permita vitórias rápidas com builds excepcionais.

Valide waves 5, 10, 20, 25, 50 e 100. Confira o evento efetivo de cada marco. A wave 25 pode ser uma invasão especial sem chefe. Teste também cada ID individualmente.

## 04 • Combate

Aprimore impacto com reação direcional, som por material, faíscas, poeira, rastros, bloqueios, críticos e mortes variadas. Teste pausa visual localizada de 40–70 ms e tremor regulável sem congelar simulação ou entrada. Adicione esquiva perfeita, bloqueio direcional e contra-ataque quando compatível.

Implemente e ensine os pares Investida/Terremoto, Provocação/Grito de Guerra, Armadilhas/Chuva de Flechas, Disparo Perfurante/Flechas Múltiplas, Congelamento/Bola de Fogo, Teletransporte/Meteoros, Proteção Coletiva/Luz Sagrada e Bênção Curativa/Ressurreição. Defina janelas e teste expiração. Interações incluem condução elétrica na água, fragmentação do gelo, fogo, veneno, sangramento, magia, luz e sombra. Limite reações em cadeia.

## 05 • Exército

Dê IDs estáveis, experiência, histórico compacto e evolução visual individual. Teste promoções de recruta a soldado, veterano, elite e capitão após 3, 8, 15 e 25 waves sobrevividas. Exija feitos para capitão e lendário. Limite líderes e acúmulo de auras. Capitães ganham nome, traço, inspeção, favoritos, renomeação e função. Inclua esquadrões com ordens, atalhos, menu radial e formações salvas. Implemente moral recuperável, hospital, resgate de incapacitados, sucessores e memorial. Verifique recrutamento, morte, ressurreição, limite de 120 e persistência sem duplicação.

## 06 • Heróis

Escolha de especialização durante a partida. Guerreiro recebe Berserker, Guardião e Comandante. Arqueiro recebe Atirador de Elite, Caçador e Arqueiro Elemental. Mago recebe Piromante, Criomante e Necromante. Paladino recebe Inquisidor, Protetor e Sacerdote. Cada caminho deve ter passiva, mudança mecânica de habilidade, evolução da suprema, três melhorias exclusivas, interação com equipamento e silhueta reconhecível. Preserve desbloqueios do Legado. Teste os 12 caminhos e a restauração da escolha.

## 07 • Equipamento, forja e cartas

Represente os dez slots reais no modelo conforme seu tipo. Adicione prévia 3D, zoom, rotação, ocultar capacete e seis raridades visuais. Revise encaixes durante golpes. Inclua comparação de conjuntos, filtros, ordenação, favoritos, bloqueio, venda automática opcional, desmontagem e origem. Proteja itens bloqueados em todas as vendas. Forja com refino, reforja, runas removíveis, fusão e materiais de chefes.

Preserve 75 cartas e 17 combinações. Acrescente Exército dos Mortos, Rei Solitário, Fortaleza Ambulante, Chuva Infinita, Terra Arrasada, Último Bastião, Pacto Demoníaco, Mestre Engenheiro, Irmandade de Ferro e Senhor das Feras. Crie evoluções ramificadas, como fogo explosivo, propagação ou meteoros. Mostre afinidades, conflitos, combinações próximas e enciclopédia. Ajuste pesos, trocas e elegibilidade para manter builds viáveis.

## 08 • Exploração

No mapa de 300 m implemente minas, vilas, cemitérios, templos, cavernas, observatórios, fortalezas, ferreiros, portais, ninhos, acampamentos, baús e altares aproveitando os pontos atuais. Fortalezas anunciam reforços e podem ser reconhecidas, atacadas por esquadrão, destruídas ou convertidas. Regiões neutras, aliadas, inimigas, contestadas e corrompidas aparecem no minimapa.

Vale Esmeralda recebe emboscadas, lobos, pontes reparáveis e incêndios. Fronteira Gélida recebe rotas de gelo quebrável, nevascas e fogueiras. Terras Cinzentas recebe lava, erupções e pontes temporárias. Recalcule navegação e preserve rotas válidas. Depois implemente Deserto dos Reis Esquecidos, Pântano dos Condenados, Floresta da Lua Negra, Reino Celestial e Abismo Eterno, cada qual com regra territorial, clima, recursos, eventos, som e recompensa próprios.

## 09 • Fortaleza

Após o nível 10 ofereça Fortaleza Imperial, Cidadela Arcana, Bastião de Ferro, Reino Mercantil e Fortaleza Sombria. Diferencie arquitetura, bônus, custos e limitações. Preserve melhorias infinitas. Integre hospital, academia, estábulo, observatório, oficina, biblioteca, templo, mercado, monumento, quartel de elite, posto avançado, torre dracônica e altar de runas sem duplicar funções. Adicione filas, lotes, prioridades de reparo, alcance, rotação aplicável, validação de rotas, produção por minuto, favoritos e automações opcionais. Verifique custos acumulados e cancelamentos.

## 10 • Eras e hordas

1–10 Fundação, 11–20 Invasão, 21–30 Corrupção, 31–40 Guerra dos Reinos, 41–50 Grande Inverno adaptado ao bioma, 51–75 Era dos Dragões, 76–99 Apocalipse, 100 Último Cerco e 101+ Ascensão Infinita. Cada era altera pelo menos uma regra e o ambiente. Preserve marcos e prioridades existentes.

Use histórico determinístico de temas, famílias, lados, chefes e eventos. Intercale pressão e recuperação. Varie cerco, emboscada, cavalaria, voo, divisão de forças, mortos-vivos, escolta, infiltração, subterrâneos, duelo, elites, enxame, múltiplos objetivos, reconhecimento, portais, ataque noturno, generais, chuva de criaturas e colapso territorial. Evite filas excessivas sob o limite ativo. Meça tempos sem combate e recupere inimigos presos. Não puna eficiência com bônus ocultos.

Mantenha os oito eventos atuais. Acrescente refugiados, espada amaldiçoada, pacto do dragão, desertor, vila cercada, mercador misterioso, eclipse, rebelião, relíquia perdida e exército aliado. Ofereça alternativas com custos e consequências visíveis. Grave decisões e evite modais durante ataques críticos.

## 11 • Interface, mobile e som

Organize HUD com herói à esquerda, wave e era no topo, minimapa à direita e ações nas bordas inferiores. Inclua mapa expandido, alertas fora da tela, foco no herói e castelo, números agrupados e destaque do jogador. No celular preserve analógico de 360° fixo ou móvel, edição de posição, sensibilidade, tamanho, transparência e modo canhoto. Teste andar, atacar e usar habilidade ao mesmo tempo. Menu radial com sete ordens e câmera lenta opcional no solo. Ofereça redução de efeitos, daltonismo, fontes ajustáveis, remapeamento, pausa e velocidades 1×, 1,5× e 2× estáveis.

Teste áreas seguras, notch, Dynamic Island, rotação, Safari instalado, atualização, retomada e offline. Crie áudio original dinâmico para exploração, preparação, noite, batalha, cerco, chefes, vitória, derrota e ascensão. Misture ambientes e falas originais em pt-BR com variações, intervalo e volumes separados. Registre o que depender de revisão humana.

## 12 • Modos e progressão

Crie Salão dos Heróis com troféus, memorial, bestiário, coleções, brasões e recordes. Missões diárias e semanais sem punição por ausência. Fim de partida com histórico, dano por origem, baixas, economia, capitão, causa da derrota, sugestões baseadas nos dados, repetir configuração e imagem compartilhável.

Preserve sobrevivência. Implemente Blitz de 10–15 min, desafio diário por seed, caçada a chefes, sobrevivente solo, comandante, hardcore, sandbox isolado e campanha original de cinco capítulos com objetivos, derrota, vitória, recompensa e chefe. Dificuldades Aventureiro, Veterano, Pesadelo e Inferno devem variar padrões e pressão. Separe recordes por dificuldade, modo e versão.

Preserve ranking local. Projete ranking online por período, herói, mapa, modo e seed com validação no servidor e resultados offline separados. Teste localmente. Para cooperativo de dois jogadores, documente custos e viabilidade, prototipe isoladamente autoridade do servidor, reconexão e sincronização de decisões. Não use o banco da clínica para partidas em tempo real.

## Verificação e continuidade

Para cada etapa registre código, testes, medições, limites e próxima ação no acompanhamento. Rode os scripts válidos de typecheck, testes, geração e e2e. Teste migrações, offline e múltiplas seeds. Compare estratégias de herói, exército, economia, torres e híbridas até 100, 200 e cenários extremos. Registre versão, seed, equipamento, duração, danos e diferenças. Separe resultados automatizados de testes humanos. Documente design, balanceamento, chefes, heróis, exército, mundo, economia, desempenho, testes e migrações em docs conforme avançar.

Faça commits locais pequenos com apenas os arquivos da tarefa. Se a sessão acabar, deixe o próximo comando e o próximo teste registrados. Continue pelas etapas independentes sem solicitar aprovação a cada tarefa rotineira.
