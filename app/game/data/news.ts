/** O que mudou em cada atualização, da mais nova para a mais antiga. `id` só cresce: é ele que diz o que o jogador já viu. */
export interface News { id: number; title: string; items: [icon: string, name: string, text: string][] }
export const NEWS: News[] = [
  {
    id: 39, title: 'Aprender, olhar e reposicionar', items: [
      ['watchtower', 'Torres mudam de lugar', 'Toque em uma torre ou braseiro e escolha Mover de lugar. É de graça, entre uma horda e outra.'],
      ['treasure-map', 'Câmera mais alta e botões de zoom', 'A partida começa mostrando mais do vale. Os botões − e + abaixo do minimapa aproximam e afastam.'],
      ['scroll-unfurled', 'Guia completo para quem começa', 'A primeira partida agora apresenta zoom, esquiva, torres, ordens, mapa, mochila e recursos, passo a passo. Para rever: Ajuda, Fazer o tutorial.'],
    ],
  },
  {
    id: 38, title: 'Tiro solto, mapa em ordem', items: [
      ['crossed-swords', 'Ataque sem precisar mirar', 'O ataque automático agora vem ligado: o herói acerta o inimigo ou o chefe mais próximo, olhe você para onde olhar. Com o botão segurado apontando para o vazio, o golpe vai no inimigo também. Dá para desligar no botão Auto.'],
      ['treasure-map', 'Mapa do vale arrumado', 'A janela do mapa ficou larga: a lista de lugares e os botões não se espremem mais ao lado do desenho.'],
      ['shouting', 'Narradora mais séria', 'As falas da narradora foram gravadas de novo, com mais peso e sem tom de brincadeira.'],
    ],
  },
  {
    id: 37, title: 'Brilho no lugar', items: [
      ['sun-radiations', 'Clarão que cobria a tela', 'Um único reflexo forte podia deixar a tela toda branca, principalmente à noite. Agora o brilho tem limite.'],
    ],
  },
  {
    id: 36, title: 'Chefe à vista', items: [
      ['crowned-skull', 'Vida e nome em cima do chefe', 'Cada chefe anda com a barra de vida, o nome e uma caveira sobre a cabeça, e um círculo roxo no chão em volta dele.'],
    ],
  },
  {
    id: 35, title: 'O vale no mapa', items: [
      ['village', 'Lugares com símbolo no mini mapa', 'Vilas, madeireiras, minas, acampamentos e os outros lugares agora têm símbolo próprio. Dourado: há o que fazer ali. Vermelho: há guardas. Verde: já é seu.'],
      ['gold-mine', 'A direção do que falta', 'Os lugares mais próximos que ainda pedem uma visita aparecem na borda do mini mapa. No mapa grande há uma lista deles, com a distância.'],
      ['fireball', 'Habilidades automáticas corrigidas', 'Com a opção ligada em Configurações, as habilidades voltaram a sair sozinhas, na direção do inimigo, também no arqueiro e no mago. A suprema espera chefe, elite ou grupo.'],
    ],
  },
  {
    id: 34, title: 'Escolha o seu gráfico', items: [
      ['castle', 'Gráfico clássico de volta', 'A batalha voltou ao visual de antes. Quem gostou do pixel art pode ligar em Configurações, Gráficos, Estilo da partida, até no meio da luta.'],
    ],
  },
  {
    id: 33, title: 'Fantasia sombria', items: [
      ['castle', 'Tudo em pixel art', 'Mapas, castelo, tropas, inimigos, chefes, cartas e menus ganharam um visual novo, escuro e pixelado. As regras de combate não dependem dele.'],
      ['hourglass', 'Um minuto entre as waves', 'Mais tempo para construir, treinar e escolher. Da wave 21 em diante a pausa encurta aos poucos, até 35 segundos, e nunca menos de 45 antes de um chefe. Há aviso aos 20 e aos 10 segundos.'],
      ['shield', 'Formação cerrada', 'Da wave 20 em diante a horda avança de escudos unidos e o herói sozinho fere menos. Um golpe de tropa treinada ou de torre sua abre a brecha, e nela você bate mais forte.'],
      ['stone-tower', 'Guarnição do castelo', 'Torres suas e tropas protegem e consertam o castelo durante a luta. Com a muralha vazia ele apanha mais. Torres e tropas também crescem com a horda depois da wave 40.'],
      ['hunting-horn', 'Sons mais pesados', 'Avisos nunca somem no meio da batalha, a tropa soa diferente do herói, e há uma nova marcha de guerra. Em Configurações: volume da interface e menos sons intensos.'],
    ],
  },
  {
    id: 32, title: 'Chefes de fim de jogo', items: [
      ['crowned-skull', 'A partir do nível 100 do herói', 'Os chefes ganham muito mais vida, dano e resistência, e continuam subindo a cada nível até o 300. Inimigos comuns não mudaram.'],
      ['quake-stomp', 'Dois golpes novos por chefe', 'Um abre o chão em oito direções, em dois tempos. O outro desaba de fora para dentro: corra para onde ele já caiu.'],
      ['laurel-crown', 'Ascendido, Exaltado, Ancestral e Eterno', 'A faixa e a fase aparecem na barra do chefe. Do nível 150 em diante há uma fase final, nos últimos 15% da vida.'],
    ],
  },
  {
    id: 31, title: 'Barras do seu jeito', items: [
      ['all-seeing-eye', 'Barras de vida ajustáveis', 'Em Configurações, escolha o tamanho das barras e quem mostra: herói, tropas, inimigos e construções, cada um em automático, sempre ou nunca.'],
      ['palette', 'Sem depender da cor', 'Um corte a cada quarto de vida e listras na barra dos inimigos ajudam quem confunde as cores.'],
      ['open-book', 'Leitura fácil', 'Alto contraste e números de dano maiores. Um botão liga tudo de uma vez.'],
    ],
  },
  {
    id: 30, title: 'Movimentos mais naturais', items: [
      ['run', 'Corrida no ritmo certo', 'Passadas mais longas e menos passos por segundo. Os braços balançam menos, e o da arma menos ainda. A velocidade não mudou.'],
      ['knight-banner', 'Parado, mas firme', 'A espera não treme mais quando o personagem para ou arranca. Cabeça, mãos e quadril se mexem pouco e devagar.'],
      ['shield', 'Guarda, dano e queda sem salto', 'O escudo sobe e desce em um movimento só, o susto do golpe é mais curto e quem cai correndo desfaz a passada. O bloqueio vale no mesmo instante de antes.'],
      ['wizard-staff', 'Cajado e arco no lugar', 'O cajado sobe ao lado da cabeça, e a mão que puxa a corda não entra mais no capuz.'],
    ],
  },
  {
    id: 29, title: 'Listas que andam no mouse', items: [
      ['hammer-nails', 'Todas as torres ao alcance', 'No computador, a lista de construções agora anda para o lado com a roda do mouse, arrastando ou pela barra dourada embaixo dela.'],
    ],
  },
  {
    id: 28, title: 'Comércio em quantidade', items: [
      ['trade', 'Compre e venda de monte', 'No mercado, escolha 1x, 10x, 100x ou Máx. antes de comprar ou vender madeira, pedra e cristais. O botão mostra a quantidade e o ouro total.'],
    ],
  },
  {
    id: 27, title: 'Personagens mais vivos', items: [
      ['run', 'Passos de verdade', 'Joelhos e tornozelos dobram, e o pé firma no chão em vez de deslizar. Vale para heróis, soldados, inimigos e chefes que andam sobre duas pernas.'],
      ['knight-banner', 'Espera natural', 'Parados, eles respiram, trocam o peso de perna, olham em volta e ajeitam a arma ou o escudo, cada um no seu tempo.'],
      ['sword-clash', 'Golpes com base', 'O corpo abaixa e dá o passo junto com o golpe, firma na defesa e cede ao levar dano. Alcance, dano e velocidade não mudaram.'],
    ],
  },
  {
    id: 26, title: 'Cada partida, uma jornada', items: [
      ['crossroad', 'Encruzilhadas', 'A cada 3 waves você escolhe um caminho: combate de elite, mercador, santuário, descanso, encontro ou desafio. Dá para ver o custo e o ganho antes, e seguir em frente é sempre possível.'],
      ['amber-mosquito', '21 relíquias', 'Passivas que valem até o fim da partida, cada uma com um custo ou uma condição. Você carrega até 4, e algumas combinam entre si ou com as suas cartas.'],
      ['crowned-skull', 'Butim do chefe', 'Além das cartas, cada chefe deixa uma escolha de relíquia ou apoio que acompanha o rumo da sua partida.'],
      ['skull-crossed-bones', 'Desafios opcionais', 'Aceite uma dificuldade por algumas waves em troca de um prêmio. Os chefes não mudam.'],
      ['scroll-unfurled', 'Começo diferente', 'Toda partida nova abre com uma vantagem à sua escolha, e cinco decisões novas valem até o fim.'],
      ['treasure-map', 'Objetivos sorteados', 'Cumpra e ganhe um prêmio. Ignorar não custa nada. A pausa mostra tudo o que está valendo.'],
    ],
  },
  {
    id: 25, title: 'Alta mais fluida no celular', items: [
      ['run', 'Menos travadas na Alta', 'No celular, a grama e as sombras pesam menos. Se o aparelho não acompanhar, a nitidez cai um pouco sozinha e volta quando houver folga.'],
    ],
  },
  {
    id: 24, title: 'Cartas Aprimoradas e monstros de cara nova', items: [
      ['card-random', 'Dez iguais, uma melhor', 'Junte 10 cópias da mesma carta e ela vira Aprimorada: efeito 50% mais forte, +5% de dano e +5% de vida. Todas as cartas que acumulam chegam a 10, e a que você mais tem aparece mais.'],
      ['spyglass', 'Nítido de longe', 'Com a câmera afastada, heróis, soldados e inimigos aparecem maiores e mais claros, com contorno e sombra mais definidos.'],
      ['battle-gear', 'Dá para saber quem é quem', 'O azul é seu e o vermelho é do inimigo, agora com cores mais vivas e um contorno de luz em todos os mapas. O camponês usa chapéu de palha, o orc luta de peito nu com pintura de guerra e o assassino veste roxo.'],
      ['dragon-head', 'Dragões de verdade', 'Pescoço em curva, asas com dedos e pele esticada, mandíbula aberta e cauda com ferrão. Golem, aríete e catapulta também foram refeitos.'],
      ['crowned-skull', 'Chefes com identidade', 'Estandartes de guerra em Brakk e Darius, manto de penas em Corvo, capa em Ossário, almas presas em volta de Valthor e um halo em chamas em Aetherion.'],
      ['cape', 'Roupas com movimento', 'Capas ondulam, saias e túnicas acompanham as pernas, e penachos, chapéus e barbas balançam. Os rostos também ficaram mais expressivos.'],
    ],
  },
  {
    id: 23, title: 'Chão, pedra e fendas', items: [
      ['portal', 'Fendas que importam', 'A fenda virou um rasgo em pé, com barra de fechamento. Aberta, solta criaturas e cura a horda. Fechada, implode: fere os inimigos em volta, cura você e dá 25% de dano por 12 segundos.'],
      ['watchtower', 'Cada torre com sua forma', 'Arqueiros na torre alta, canhão no bastião, fornalha de fogo, gelo em lâminas, pilão elétrico, tonel de veneno e agulha de mago. Dá para reconhecer de longe.'],
      ['castle', 'Castelo e muralha refeitos', 'Do acampamento à fortaleza imperial, com telhados em camadas, janelas em arco, mísulas e portão de pedra. As barracas ganharam pano, cordas e listras.'],
      ['forest', 'Terreno mais rico', 'Estradas com beira irregular, pedrinhas e sulcos de roda, capim seco e viçoso em manchas e relevo mais marcado.'],
    ],
  },
  {
    id: 22, title: 'Chefes que dão medo', items: [
      ['crowned-skull', 'Mais forte você, mais perigoso o chefe', 'Cada barra de vida extra do chefe também aumenta o dano dele em você, mesmo com muita armadura. Escudo segura só metade do golpe e o roubo de vida rende menos nessas lutas.'],
      ['bullseye', 'Correr em volta não basta', 'Com três barras ou mais, os golpes especiais trazem marcas no chão aonde você está indo, os avisos ficam mais curtos e os ataques vêm mais depressa.'],
      ['broken-heart', 'Barras de vida bem visíveis', 'As barras do herói, das tropas, dos inimigos e das torres estão maiores, com moldura clara, e crescem quando a câmera se afasta.'],
    ],
  },
  {
    id: 21, title: 'Muralha de pé', items: [
      ['stone-wall', 'O castelo refaz a muralha', 'Cada nível do castelo ergue de novo tudo o que foi destruído na muralha e nos portões. Antes isso parava no nível 5.'],
      ['watchtower', 'E sempre com um reforço', 'Do nível 6 ao 10 a muralha ganha duas torres por nível: arqueiros, gelo, fogo, mágica e elétrica. Depois disso, 10% de resistência por nível.'],
      ['broken-heart', 'Vida em cima das torres', 'Toda torre mostra a própria barra de vida, mesmo inteira. Ela fica vermelha quando a torre está quase caindo.'],
    ],
  },
  {
    id: 20, title: 'O mundo ganhou vida', items: [
      ['forest', 'Árvores com folhas', 'Copas em camadas, galhos, raízes e pinheiros com ramos, em todos os mapas. Contra o sol, a luz atravessa as folhas.'],
      ['ice-cube', 'Água de verdade', 'O fundo aparece perto da margem, a água reflete o céu e recebe sombra. Cada terra tem a sua: gelo rachado, lava, lodo, areia movediça, nuvens e vazio. Na areia e no lodo, quem pisa deixa ondas.'],
      ['campfire', 'Fogo que dança', 'Tochas e fogueiras têm chama animada e brasas, e a luz treme no chão à noite.'],
      ['visored-helm', 'Nada esconde seu herói', 'Árvores, tendas e telhados ficam transparentes aos poucos, só onde cobrem o herói.'],
      ['falling-leaf', 'Imagem mais nítida no celular', 'A qualidade Média ganhou sombra de contato e brilho. E a nitidez sobe sozinha quando o aparelho aguenta.'],
      ['hand', 'Analógico solto e menu no lugar', 'O analógico não fica mais preso quando o celular perde um toque. O menu de opções recolhe quando você sobe de nível ou toca fora dele.'],
      ['bullseye', 'Avisos no chão mais fortes', 'De longe ou no gráfico baixo, a borda dos ataques fica mais grossa e nenhum morro a cobre. Pegadas e marcas de batalha também aparecem na Baixa.'],
    ],
  },
  {
    id: 19, title: 'De três para dezoito classes', items: [
      ['laurel-crown', 'Mais três evoluções na partida', 'Depois do caminho, o herói evolui de novo nos níveis 24, 40 e 60: classe avançada, classe mestre e classe lendária. São 60 classes novas, 15 para cada herói.'],
      ['magic-swirl', 'Cada classe joga diferente', 'Explosões ao eliminar, lobos e esqueletos que aparecem na luta, chão em chamas, escudos para a tropa. O herói também muda de roupa, arma e tamanho.'],
      ['evil-hand', 'Forma lendária', 'A classe lendária transforma o herói por 10 segundos depois da suprema, com mais dano e um poder que se repete.'],
      ['rank-3', 'Ascensão sem fim', 'Com a classe lendária, a partir do nível 100 o herói ganha 6% de dano e 6% de vida a cada 50 níveis.'],
      ['save', 'Vale na partida em andamento', 'Quem já passou dos níveis escolhe as evoluções pendentes, uma por vez, ao continuar a partida.'],
      ['card-random', 'A carta sai sozinha em 10 segundos', 'Se você não escolher, o jogo pega a melhor das três e a batalha continua. Dá para desligar na própria tela das cartas ou em Configurações.'],
      ['hourglass', 'Tela do celular mais limpa', 'Wave, inimigos e castelo cabem numa placa pequena. Toque nela para ver era, fúria, objetivos e eventos. Os letreiros grandes também encolheram.'],
      ['treasure-map', 'Minimapa maior e mais nítido', 'Ele segue o herói de perto. Setas na borda apontam o castelo, os chefes, os inimigos distantes e a entrada da próxima horda. O vale inteiro continua a um toque.'],
      ['spinning-blades', 'Lâminas e orbe aparecem', 'As Lâminas Orbitais e o Orbe Familiar causavam dano, mas não eram desenhados. Agora giram em volta do herói.'],
    ],
  },
  {
    id: 18, title: 'Terra nova, chefes de verdade', items: [
      ['forest', 'Um mapa diferente a cada partida', 'Cada partida nova sorteia rios, pontes, estradas, lagos, morros, mata e a posição dos locais. Às vezes são dois rios, ou um que abraça o castelo. A partida em andamento e a campanha mantêm o mapa que tinham.'],
      ['falling-leaf', 'O cenário muda no caminho', 'A cada dez waves a terra ao redor vira outra: outono, cerejeiras, deserto, pântano, gelo, vulcão e mais. Só a aparência muda.'],
      ['broken-heart', 'Chefes com várias barras de vida', 'O chefe mede a sua força: quanto mais dano você causa, mais barras ele tem. Até três nos menores e seis nos grandes. Nenhum golpe atravessa uma barra.'],
      ['crossed-swords', 'A horda à sua altura', 'Com equipamento muito forte, os inimigos comuns também crescem: mais vida, golpes que machucam e um limite para o roubo de vida. Ao lado da fúria aparece quantas vezes. Com equipamento comum, nada muda.'],
      ['spell-book', 'Árvore de habilidades gigante', 'São 131 habilidades em dez galhos, com um só para cada herói, e dá para arrastar e aproximar. O que você já comprou continua valendo.'],
      ['visored-helm', 'Seu herói em 3D', 'A página Heróis mostra o personagem em 3D com o seu equipamento. Gire, aproxime e veja como ele fica nos níveis 1, 12 e 30.'],
      ['crowned-skull', 'Entrada, música e queda de chefe', 'Cada chefe tem a própria música, que cresce durante a luta. O mundo escurece na cor dele, e o golpe final vem em câmera lenta.'],
      ['daemon-skull', 'Traços sorteados', 'Com duas barras o chefe vem com um traço, como Vampírico ou Glacial. Com quatro, vem com dois.'],
      ['card-random', 'Espólio do chefe', 'Vencer um chefe abre três cartas raras ou melhores. A escolha não gasta nível.'],
      ['spinning-blades', '28 cartas e 10 combinações novas', 'Lâminas que giram ao seu redor, vórtice que junta inimigos, golpes em sequência, postura, retaliação e três cartas só de cada herói.'],
    ],
  },
  {
    id: 17, title: 'A partida não trava mais', items: [
      ['laurel-crown', 'Maestria', 'Quem já tem todas as cartas no máximo ganha 1% de dano e 1% de vida por nível, sem parar a partida. Antes, a tela de nível abria vazia e travava o jogo.'],
    ],
  },
  {
    id: 16, title: 'Chefes à altura', items: [
      ['crowned-skull', 'Nenhum chefe cai num golpe', 'Cada fase acontece, e dano muito alto em poucos segundos rende menos contra chefes. Com equipamento comum, a luta é quase a mesma de antes.'],
      ['flame', 'Chefe enfurecido machuca', 'Com a fúria alta, o golpe do chefe fere mesmo quem tem muita armadura, e o roubo de vida contra ele tem limite. Desvie das marcas no chão.'],
    ],
  },
  {
    id: 15, title: 'A batalha não espera', items: [
      ['hourglass', 'Sair da janela não pausa', 'No computador, a partida continua quando você troca de janela ou de aba. Para parar, use Esc.'],
    ],
  },
  {
    id: 14, title: 'Cada um com a sua voz', items: [
      ['shouting', 'Uma voz para cada personagem', 'Uma narradora conta a batalha, e cada herói, chefe e tropa tem a própria voz. Ninguém mais divide a mesma.'],
    ],
  },
  {
    id: 13, title: 'Um reino mais vivo', items: [
      ['flame', 'A horda reage a você', 'Da wave 8 em diante, vencer com folga aumenta a fúria: inimigos mais fortes, mais elites e mais ouro. Se a defesa sofrer, ela diminui.'],
      ['shouting', 'Novas vozes', 'Heróis, tropa, arauto e os nove chefes falam com vozes brasileiras mais naturais e com emoção.'],
      ['bow-arrow', 'Armas com som de verdade', 'Arco, besta, espada, maça e magia agora usam gravações reais. Cada herói tem o seu som.'],
      ['hourglass', 'Velocidade 3x', 'O botão de velocidade agora vai de 1x a 3x, para as waves que você já domina.'],
      ['castle', 'O menu é o seu reino', 'Seu maior castelo, seu herói, patrulhas, ferreiro e mercado. Em Aparência você troca o mapa, o herói e o céu, ou deixa a câmera parada.'],
      ['film-strip', 'Pule as cenas', 'Quem prefere ir direto à batalha pode desligar cenas e transições.'],
      ['deer', 'Bichos em cada mapa', 'Cervos, lebres, raposas, sapos, borboletas e bandos de aves. Eles fogem quando a guerra chega perto.'],
      ['stone-wall', 'A batalha deixa marcas', 'Crateras, queimaduras, pegadas, flechas fincadas e entulho. Muralhas feridas racham até serem reparadas.'],
      ['shouting', 'O vale fala', 'Arauto, heróis, tropas e os nove chefes agora têm voz em português, com legenda. Volume próprio nas configurações.'],
      ['target-poster', 'Avisos de ataque mais claros', 'Ganharam contorno escuro e aparecem bem na neve, na areia, no rio e à noite.'],
      ['feathered-wing', 'Derrube o dragão do céu', 'As asas e a cauda de Ignarys agora quebram. Sem asas ele nunca mais voa; sem cauda, as costas dele ficam livres.'],
      ['palette', 'Novas cores', 'Ouro envelhecido, ferro e madeira em toda a interface. O brilho fica para ameaças, comandos e recompensas.'],
    ],
  },
  {
    id: 12, title: 'Novas formas de jogar', items: [
      ['open-book', 'Campanha de cinco capítulos', 'Da Ponte Velha ao Abismo, cada capítulo tem história, objetivos, um chefe e um brasão.'],
      ['hourglass', 'Oito modos', 'Blitz de 12 minutos, desafio diário, caçada aos nove chefes, sobrevivente solo, comandante e hardcore, além da sobrevivência e da campanha.'],
      ['daemon-skull', 'Quatro dificuldades', 'Aventureiro, Veterano, Pesadelo e Inferno mudam a horda e o jeito de os chefes atacarem. Veterano é o jogo que você já conhecia.'],
      ['trophy-cup', 'Salão dos Heróis', 'Troféus, brasões, memorial, bestiário e coleções em um só lugar.'],
      ['scroll-unfurled', 'Missões sem prazo', 'Chegam novas todo dia e toda semana. As que você não fizer esperam por você.'],
      ['podium', 'Relatório da partida', 'Veja de onde veio o dano, para onde foram os recursos e o que mudar na próxima. Dá para compartilhar em imagem.'],
      ['anvil', 'Campo de testes', 'Recursos infinitos e qualquer chefe à sua escolha, sem mexer no seu progresso.'],
    ],
  },
  {
    id: 11, title: 'Do seu jeito', items: [
      ['treasure-map', 'Mapa grande do vale', 'Toque no minimapa, ou aperte M, para ver tudo e levar a câmera até qualquer ponto.'],
      ['sheikah-eye', 'Setas na borda da tela', 'Chefes, fendas, castelo sob ataque e feridos fora da tela aparecem com direção e distância. Tocar leva a câmera até lá.'],
      ['rally-the-troops', 'Menu circular de ordens', 'Segure o botão de ordens e arraste. O tempo desacelera enquanto você escolhe.'],
      ['hand', 'Controles onde você quiser', 'No celular, mude posição, tamanho, transparência e sensibilidade nas configurações.'],
      ['cog', 'Troque as teclas', 'No computador, cada ação aceita a tecla que você preferir.'],
      ['person', 'Mais fácil de enxergar', 'Anel sob o herói, danos somados, cores para daltonismo, letra simples e menos efeitos.'],
    ],
  },
  {
    id: 10, title: 'Nove eras', items: [
      ['hourglass', 'O mundo muda com as waves', 'Da Fundação à Ascensão Infinita, cada era tem regra, clima e luz próprios. Toque na placa da era para ver a regra.'],
      ['crossed-swords', 'Vinte e cinco tipos de horda', 'Pinça, emboscada, túneis, comboio, duelo, capitães, portais, batedores e mais. A dica de como vencer aparece antes de cada wave.'],
      ['hooded-figure', 'Dez eventos com decisão', 'Refugiados, espada amaldiçoada, eclipse, pacto do dragão e outros. Cada escolha mostra o preço e a consequência.'],
      ['portal', 'Feche as fendas', 'Parte da horda sai de dentro do vale. Fique sobre a fenda para fechá-la.'],
      ['rally-the-troops', 'Menos repetição', 'Tipos e lados não se repetem em waves seguidas, e depois de um chefe a horda alivia.'],
      ['scroll-unfurled', 'Suas decisões ficam escritas', 'Veja no Memorial o que você escolheu em cada evento.'],
    ],
  },
  {
    id: 9, title: 'Cinco fortalezas', items: [
      ['crown', 'Escolha a fortaleza', 'Com o castelo no nível 10, siga como Imperial, Arcana, de Ferro, Mercantil ou Sombria. Cada uma tem visual, bônus e um limite.'],
      ['dragon-spiral', 'Torre Dracônica', 'O coração de Ignarys vira uma torre que cospe fogo e deixa o chão em brasa.'],
      ['hill-fort', 'Posto avançado', 'Construa longe do castelo: o posto abre espaço, ilumina e cura.'],
      ['sword-brandish', 'Mais sete construções', 'Academia, quartel de elite, oficina, observatório, biblioteca, altar de runas e monumento.'],
      ['hammer-nails', 'Fila de obras', 'Faltou recurso? Ponha na fila e a obra começa sozinha. Cancelar devolve tudo.'],
      ['stone-wall', 'Muros em linha e em lote', 'Marque as duas pontas para erguer uma linha inteira, ou evolua todas as iguais de uma vez.'],
      ['gears', 'Automático, se quiser', 'Reconstruir o que cair, evoluir muros e escolher o que os construtores consertam primeiro.'],
      ['round-star', 'Favoritas', 'Toque na estrela de uma construção para achá-la mais rápido.'],
    ],
  },
  {
    id: 8, title: 'Oito territórios', items: [
      ['treasure-map', 'Cinco mapas novos', 'Deserto, Pântano, Floresta da Lua Negra, Reino Celestial e Abismo. Libere na árvore de habilidades.'],
      ['wolf-head', 'Cada mapa tem suas regras', 'Gelo que quebra, lava que vira ponte, mortos que voltam, areia que engole o passo e fendas para fechar.'],
      ['guarded-tower', 'Fortes inimigos', 'Eles mandam reforços até você derrubá-los. Depois ocupe o forte ou destrua o que sobrou.'],
      ['village', 'Mapa cheio de lugares', 'Vilas, cavernas, templos, portais, tumbas, altares e forjas abandonadas, cada um com sua recompensa.'],
      ['stone-bridge', 'Pontes caem', 'Sapadores derrubam pontes e a horda muda de rota. Você pode reconstruir.'],
      ['compass', 'Regiões no minimapa', 'Verde é sua, vermelho é inimiga, amarelo está sob ataque e roxo está corrompida.'],
      ['gems', 'Relíquia de cada terra', 'Vença a wave 20 para ganhar uma peça única do mapa.'],
    ],
  },
  {
    id: 7, title: 'Doze caminhos e a forja completa', items: [
      ['crossed-swords', 'Escolha seu caminho', 'No nível 8 cada herói segue um de três caminhos, com visual, passiva, habilidades e cartas próprias. No 16 a suprema evolui.'],
      ['visored-helm', 'Herói em 3D no inventário', 'Gire e aproxime. As dez peças aparecem no corpo e mudam com a raridade, e dá para ocultar o capacete.'],
      ['anvil', 'Forja completa', 'Refine, reforje, funda três itens em um melhor, coroe um item e encaixe runas que podem ser retiradas.'],
      ['padlock', 'Mochila organizada', 'Trave, favorite, filtre, ordene, desmonte e escolha o que vender ao coletar. A comparação já conta os conjuntos.'],
      ['card-random', 'Dez cartas e doze evoluções', 'Três cópias de fogo, gelo, raio ou veneno abrem três ramos. O jogo avisa o que combina e o que atrapalha.'],
      ['open-book', 'Livro das cartas', 'Veja todas as cartas e combinações no menu ou na pausa.'],
    ],
  },
  {
    id: 6, title: 'Veteranos, combate e som', items: [
      ['medal', 'Soldados com história', 'Cada soldado tem nome e patente. Quem sobrevive vira veterano, elite, capitão e até lenda, com visual próprio.'],
      ['healing', 'Feridos e hospital', 'Soldados com patente caem feridos. Chegue perto para levantá-los ou deixe o Hospital cuidar deles.'],
      ['flying-flag', 'Três esquadrões', 'Dê ordens e formações diferentes a cada grupo e guarde seus planos de batalha.'],
      ['checked-shield', 'Escudo e esquiva perfeita', 'Guerreiro e Paladino bloqueiam com Shift. Escapar no último instante abre um contra-ataque.'],
      ['sparkles', 'Pares de habilidades', 'Oito pares ganham um efeito extra quando usados em seguida.'],
      ['crown', 'Coração de Ignarys', 'Uma peça mítica única, e chefes em dupla a partir da wave 160.'],
      ['drum', 'Som refeito', 'Músicas novas que crescem com a batalha, e voz própria para cada chefe.'],
    ],
  },
  {
    id: 5, title: 'Chefes de verdade', items: [
      ['crowned-skull', 'Nove chefes refeitos', 'Cada um tem golpes, fases e uma mecânica própria. Leia a dica de cada chefe na página Exército.'],
      ['dodging', 'Aviso, esquiva e revide', 'A marca no chão segue você e depois trava. Saia dela e ataque enquanto o chefe está exposto.'],
      ['broken-shield', 'Postura', 'Esvazie a barra dourada para derrubar o chefe e causar mais dano.'],
      ['three-friends', 'Soldados atentos', 'As tropas percebem os golpes marcados e saem da área. Contra chefes, o dano delas é menor e o do herói pesa mais.'],
      ['ghost', 'Além da wave 100', 'Os chefes ganham modificadores, como Glacial, Vampírico e Espectral.'],
    ],
  },
  {
    id: 4, title: 'Reino nítido de longe', items: [
      ['castle', 'Câmera afastada sem perder qualidade', 'Pedra, madeira, telhas e chão mantêm a textura no zoom máximo. Personagens e árvores usam os modelos completos, com sombras melhores.'],
    ],
  },
  {
    id: 3, title: 'Atualização sem travar', items: [
      ['cloud-upload', 'Versão nova sempre', 'O jogo agora abre direto na versão mais recente, mesmo com bloqueador de anúncios. Uma partida aberta nunca é interrompida.'],
    ],
  },
  {
    id: 2, title: 'Exército maior e combate vivo', items: [
      ['running-ninja', 'Personagens mais soltos', 'Passadas, golpes e tiros refeitos. Cada unidade alterna três ataques, dobra o joelho, gira o tronco e avança no golpe.'],
      ['visored-helm', 'Bonecos revisados um a um', 'Capuz, ombros, armaduras, capas e cavalos refeitos. Armas longas agora são seguradas com as duas mãos.'],
      ['castle', 'Castelo até o nível 10', 'Cinco castelos novos depois do Castelo Real, terminando no Bastião Eterno.'],
      ['barracks', 'Quartel até o nível 15', 'Três vagas por nível. O limite do exército passou de 60 para 120.'],
      ['paint-brush', 'Habilidades em cartas pintadas', 'Passe o mouse ou segure o dedo para ver uma pintura da habilidade.'],
      ['castle-ruins', 'Carregamento animado', 'O jogo abre, começa e volta ao menu com telas animadas.'],
      ['swap-bag', 'Vender tudo', 'Venda a mochila inteira ou só os itens comuns e incomuns.'],
      ['scroll-unfurled', 'O que mudou', 'Esta janela aparece uma vez depois de cada atualização.'],
    ],
  },
  {
    id: 1, title: 'Reino maior e conta', items: [
      ['treasure-map', 'Mapa maior', 'O vale cresceu e a câmera se afasta mais.'],
      ['card-pickup', '75 cartas de melhoria', 'Novas cartas para todos os heróis.'],
      ['cloud-upload', 'Conta opcional', 'Entre para guardar o progresso e continuar em outro aparelho.'],
      ['open-book', 'Tutorial', 'Um guia curto na primeira partida, que pode ser pulado.'],
      ['pine-tree', 'Árvores firmes', 'As árvores não somem mais ao afastar a câmera.'],
    ],
  },
]
export const LATEST_NEWS = NEWS[0]!.id
