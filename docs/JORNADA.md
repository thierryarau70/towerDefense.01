# Jornada da partida

Relíquias, encruzilhadas, desafios, mercador, objetivos e butim: o que faz uma partida ser diferente da outra. Tudo vale só para a partida; nada mexe na progressão permanente.

Números em `BALANCE.journey` (`data/balance.ts`), catálogo em `data/journey.ts`, regras em `systems/JourneySystem.ts`. Os textos da tela são montados a partir dos números, então não há valor escrito à mão.

## Quando acontece

| Momento | O que aparece | Sem resposta |
| --- | --- | --- |
| Antes da wave 1 | uma vantagem entre relíquia simples, +6% de dano, 2 espadachins ou recursos | vale a bolsa de recursos |
| A cada 3 waves, na preparação | até três destinos e "Seguir em frente" | segue em frente |
| Depois de um chefe | 2 relíquias, 1 apoio ou ouro | fica guardado (até 3) |
| Depois de combate de elite ou desafio de relíquia | 3 relíquias ou ouro | fica guardado |

Tudo usa o mesmo cartão dos eventos com decisão (`EventCard.vue`): não pausa, recolhe, e fecha quando a wave começa. Alt e o número escolhem. Com uma escolha na mesa, outro evento com decisão espera. A encruzilhada e as recompensas garantem ao menos 20 a 30 s de leitura, e esse tempo extra não conta no bônus por chamar a wave antes.

Destinos: combate de elite, mercador, santuário, descanso, encontro (um dos eventos com decisão) e desafio. Só entra no sorteio o que faz sentido na hora.

## Relíquias

São 21, e o herói carrega até 4. Cada uma tem um custo fixo, uma condição ou começa em zero e cresce até um teto. Três só caem de chefes. Com a carga cheia, o jogo pergunta qual sai antes de cobrar ou trocar. Largar pede confirmação.

Modos sem exército ou sem obras não oferecem relíquias ligadas a eles. O que já foi visto só volta quando o resto acabou.

## Sinergias

Uma relíquia combina com outra relíquia, com uma carta, com cartas de uma família ou com o caminho do herói. A pausa mostra a conta ("2 de 3") e o bônus antes de ativar. São separadas das 31 combinações de cartas e **não** contam para conquistas.

## Desafios

Um por vez, de 2 a 3 waves, sempre com prêmio. Atingem inimigos comuns e de elite, nunca chefes. Os que fortalecem o inimigo perdem força conforme a fúria sobe: no teto dela, valem metade. O valor mostrado já é o final.

## Butim

A primeira relíquia segue o rumo da partida; a segunda é de outro rumo. O rumo sai das cartas, das sinergias, das relíquias, das torres e das tropas que o jogador tem. O apoio (herói, tropas, torres, economia ou defesa) não se repete em seguida. As três cartas raras do chefe continuam iguais.

## Objetivos

Aparecem na placa da wave, com prazo e prêmio. Perder o prazo ou dispensar não tira nada.

## Decisões até o fim

Gravador de runas, credor, vidente, capitão da ponte e máscara do rei morto são eventos do mundo (`ERAS.md`). Cada um vale uma vez por partida, não acumula e avisa quando não tem volta.

## Onde vale

Sobrevivência, hardcore, comandante e solo. Campanha, blitz, caçada, desafio diário e campo de testes têm roteiro próprio e ficam de fora.

## Sorteio e salvamento

Cada oferta sai de um sorteio próprio, feito com a semente da partida e o número da wave. Recarregar não muda a oferta e o sorteio não mexe no acaso da batalha.

`journey` é opcional em `RunSnapshot`. Partida antiga abre sem relíquias e sem a escolha inicial, e passa a ter encruzilhadas. Id desconhecido é descartado ao abrir. No pior caso o campo ocupa menos de 2,5 KB (o limite da nuvem é 400 KB).

## Medir

`node scripts/jornada.mjs <herói> <sementes> <wave> [recusa,aceita,desafia]` joga sozinho com três posturas: recusar tudo, sortear entre o que é possível e aceitar todo risco.

Em 01/01/2027, guerreiro, Vale de Esmeralda, sementes 1 a 12, até a wave 30. É o jogador automático, não uma pessoa: ele não adapta o jogo à relíquia que pegou.

| Postura | Chegaram à wave 30 | Waves das derrotas |
| --- | --- | --- |
| Antes da jornada existir | 5 de 12 | 10, 10, 18, 20, 21, 23, 24 |
| Recusa tudo | 7 de 12 | 10, 16, 19, 20, 20 |
| Sorteia | 7 de 12 | 15, 20, 25, 26, 27 |
| Aceita todo risco | 4 de 12 | 8, 10, 20, 22, 22, 23, 25, 25 |

Leitura: com 12 partidas por linha a diferença entre as três primeiras está dentro do acaso. Não há sinal de que aceitar as ofertas vire vantagem automática, e aceitar todo risco derruba mais cedo, como deve ser. Não foram medidos os outros heróis, as waves acima de 30 nem conta com equipamento forte.
