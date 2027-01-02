# Falas em português

106 falas originais em `app/game/data/falas.json`, ditas por 16 personagens: narradora (`arauto`), quatro heróis, tropa, obras e os nove chefes. Gravações em `public/audio/fala/<assunto>_<n>.mp3` (mono, 56 kbps, 2,4 MB ao todo), carregadas só quando ditas.

## Quem fala e quando

`core/falas.ts` (`FalaDirector`) ouve os eventos da simulação. Não faz parte dela: usa sorteio próprio e não entra no salvamento.

- Uma voz por vez. Chefe e fim de partida cortam a tropa; a tropa nunca corta o chefe.
- Falas comuns esperam 3,5 s de silêncio. Aviso urgente (castelo em perigo, fenda, chefe) não espera.
- Cada assunto tem seu intervalo para voltar (5 s nas ordens, 40 a 60 s nas demais) e uma chance de ser dito.
- A variação nunca se repete em seguida. A música baixa enquanto alguém fala.

Nas configurações: volume próprio em **Falas** (`voice`) e **Legendas das falas** (`captions`). Com o volume em zero e as legendas ligadas, o texto continua aparecendo.

## Como gravar de novo

Em 01/01/2027 as 106 falas foram refeitas com o HeyGen, em português do Brasil. Cada um dos 16 personagens tem voz própria. Quatro são do catálogo (Lucilene narra, Murilo é o arqueiro, Afonso o paladino, Thiago as obras); as outras 12 foram criadas para o jogo a partir de uma descrição (`desc` em `elenco.json`). Nenhuma imita uma pessoa real, e a tela de configurações informa que são geradas por computador. Antes eram do Supertonic 3, que roda sem internet (`scripts/build-falas.py` continua funcionando como alternativa).

- **Elenco:** `scripts/falas/elenco.json` guarda voz, tom, ritmo, efeito e a emoção de cada fala.
- **Gravações originais:** `scripts/falas/<personagem>_<parte>.mp3`. O jogo usa os recortes em `public/audio/fala`.
- **Refazer um personagem:** apague as partes dele e rode os comandos abaixo. `gerar` gasta crédito da API e só grava o que falta; a chave vem de `HEYGEN_API_KEY` e nunca fica no repositório.

```bash
node scripts/falas-heygen.mjs texto brakk
HEYGEN_API_KEY=... node scripts/falas-heygen.mjs gerar brakk
node scripts/falas-heygen.mjs cortar brakk
```

Personagem novo: acrescente em `SPEAKERS` (`core/falas.ts`) e em `elenco.json`. O teste `falas.test.ts` acusa fala sem gravação.

## Narradora mais séria

Regravada em 02/01/2027 com a mesma voz (Lucilene), porque soava brincalhona: a altura ia de 135 Hz numa frase a 345 Hz na outra, com emoções como "animada" e "calorosa". Agora pede gravidade e tensão, e só grita nos chamados de batalha, na fenda e na vitória final. Tom -2, ritmo 0,9 e variação de melodia (`variance`) 1,2. A altura típica das frases fica entre 123 e 274 Hz.

A gravação sai pela API (`HEYGEN_API_KEY` do ambiente, paga por uso); a cota grátis do conector é outra conta e pode acabar antes.

## Falta ouvir

Os cortes foram conferidos pelo tempo de cada trecho. Nenhuma fala foi ouvida por quem desenvolveu: pronúncia, emoção e se a voz combina com cada personagem são de quem joga.

Comparação do timbre (distância entre médias de MFCC das gravações): quem dividia voz ficava entre 0,11 e 0,15; agora o par mais próximo, Aetherion e Sir Corvo, está em 0,21. Serve para comparar, não diz se a voz agrada.

A conta gratuita guarda 10 vozes próprias. Brakk, Mordrak, Ossário e Galdor foram apagados da conta depois de gravados, para caber os outros: fala nova deles pede uma voz nova e a regravação do personagem inteiro.
