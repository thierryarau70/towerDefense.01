# Prova de estilo: fantasia sombria em pixel art

**Estado:** prévia, aguardando a aprovação do dono do projeto. Só aparece com `?arte=pixel` no endereço; sem isso o jogo desenha como antes. Não publicada.

## Como funciona

O jogo continua em Three.js. O que muda é como a cena vira imagem:

1. A cena é desenhada com cerca de 380 linhas (`LINES` em `graphics/pixel.ts`) e ampliada por um número inteiro de pontos, sem borrar.
2. Contorno de um pixel por dentro da figura, na cor dela escurecida; gente leva contorno cheio, cenário só nas bordas grandes (`DepthPass.ts`).
3. Cada cor vira a mais próxima de uma paleta própria, em escalas que mudam de matiz da sombra à luz (`RAMPS`), com pontilhado leve (`PixelPass.ts`).
4. A câmera anda presa à grade de pixels para reduzir cintilação (`snap` em `SceneManager.ts`).
5. Barras de vida, números e interface ficam na resolução da tela.

Terreno com lajes e tufos chapados, castelo de pedra escura por nível (`KEEP`), árvores mortas e tochas de enfeite na beira da estrada. Regras, `World` e salvamento não mudaram.

## Referências, lidas com o Bright

- [3D Pixel Art Rendering](https://www.davidhol.land/articles/3d-pixel-art-rendering/), David Holland: contorno de um pixel por profundidade, quina clara e câmera presa à grade.
- [Using a 3D pipeline for 2D animation in Dead Cells](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-), Game Developer: modelo 3D desenhado pequeno e sem suavização; pixels piscando são o defeito conhecido da técnica.
- [The Art of Dithering and Retro Shading for the Web](https://blog.maximeheckel.com/posts/the-art-of-dithering-and-retro-shading-web/), Maxime Heckel: pontilhado ordenado e redução de cores.
- [Pixel Art Tutorial](https://www.derekyu.com/makegames/pixelart.html), Derek Yu: contorno seletivo e poucas massas de claro e escuro.
- [Color Palettes](https://www.slynyrd.com/blog/2018/1/10/pixelblog-1-color-palettes), Raymond Schlitter: escalas que mudam de matiz e saturação maior no meio.

Não consegui ler com o Bright: a entrevista sobre Blasphemous (erro da página), a da Unreal sobre Octopath Traveler II (sem resposta) e a busca por interface em pixel art (sem artigo útil).

## Falta

- Decidir entre seguir assim ou trocar para quadros 2D.
- Interface, cartas, retratos, efeitos, os outros sete mapas e as construções além do castelo.
- Ver em movimento e medir em celular físico. Até aqui foram conferidas imagens paradas, sem placa de vídeo.
