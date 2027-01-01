# Falas em português

106 falas originais em `app/game/data/falas.json`, ditas por 16 personagens: arauto, quatro heróis, tropa, obras e os nove chefes. Gravações em `public/audio/fala/<assunto>_<n>.mp3` (mono, 56 kbps, 2 MB ao todo), carregadas só quando ditas.

## Quem fala e quando

`core/falas.ts` (`FalaDirector`) ouve os eventos da simulação. Não faz parte dela: usa sorteio próprio e não entra no salvamento.

- Uma voz por vez. Chefe e fim de partida cortam a tropa; a tropa nunca corta o chefe.
- Falas comuns esperam 3,5 s de silêncio. Aviso urgente (castelo em perigo, fenda, chefe) não espera.
- Cada assunto tem seu intervalo para voltar (5 s nas ordens, 40 a 60 s nas demais) e uma chance de ser dito.
- A variação nunca se repete em seguida. A música baixa enquanto alguém fala.

Nas configurações: volume próprio em **Falas** (`voice`) e **Legendas das falas** (`captions`). Com o volume em zero e as legendas ligadas, o texto continua aparecendo.

## Vozes do HeyGen

Pedido de 01/01/2027: refazer todas as vozes pelo HeyGen, em português do Brasil. Prontos: **guerreiro** e **obras**. O arauto tem uma parte de três. A cota gratuita de voz da conta conectada acabou, então os demais continuam com a voz anterior.

- Elenco, tom, ritmo e emoção de cada fala: `scripts/falas/elenco.json`. Gravações originais: `scripts/falas/<personagem>_<parte>.mp3`.
- `node scripts/falas-heygen.mjs texto` lista as 16 partes que faltam, com a voz e o texto a enviar.
- Cada resposta vira `scripts/falas/<personagem>_<parte>.mp3`. Depois, `node scripts/falas-heygen.mjs cortar` separa as falas e substitui as antigas. Personagem incompleto não é trocado.
- O plano gratuito também não permite criar vozes próprias; por isso o elenco usa vozes prontas com o tom alterado.

## Como gravar com o modelo local

As demais vozes são geradas por computador com o Supertonic 3, de Supertone (código MIT, pesos OpenRAIL-M), rodando nesta máquina, sem serviço pago. Nenhuma pessoa real foi imitada, e a tela de configurações informa que as vozes são geradas por computador, como a licença pede.

1. Obter os arquivos do modelo (`duration_predictor.onnx`, `text_encoder.onnx`, `vector_estimator.onnx`, `vocoder.onnx`, `tts.json`, `unicode_indexer.bin`, `voice.bin`). Foram lidos do pacote npm `@3sln/donki-lle-voice-multi` (três partes, blocos em base64), porque a Hugging Face é bloqueada no ambiente.
2. `pip install sherpa-onnx sherpa-onnx-core numpy`
3. `python scripts/build-falas.py <pasta do modelo> [filtro]`

Personagem novo: acrescente em `SPEAKERS` (`core/falas.ts`) e em `CAST` (`build-falas.py`). O teste `falas.test.ts` acusa fala sem gravação.

## Falta ouvir

Nenhuma fala foi ouvida por uma pessoa. Conferir pronúncia, entonação e se a voz combina com cada personagem, em especial os chefes com a altura mais baixa (Galdor e Ignarys).
