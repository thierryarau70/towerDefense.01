#!/usr/bin/env python3
"""Grava as falas de app/game/data/falas.json em public/audio/fala/<id>_<n>.mp3, sem usar a internet.

Uso: python build-falas.py <pasta do modelo> [filtro]
Precisa de ffmpeg com libmp3lame e de `pip install sherpa-onnx numpy`.
Modelo: Supertonic 3 (Supertone Inc., pesos OpenRAIL-M), arquivos .onnx, tts.json, unicode_indexer.bin e voice.bin.
As vozes são geradas por computador: nenhuma pessoa foi imitada.
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np
import sherpa_onnx as so

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SR = 44100
ROOM = 'aecho=0.9:0.5:38|71:0.16|0.1'
HALL = 'aecho=0.85:0.6:90|170|260:0.3|0.2|0.12'
# voz do modelo, velocidade, altura (1 = natural), efeito
CAST = {
    'arauto': (4, 1.05, 1, ROOM), 'guerreiro': (8, 1.05, .95, ROOM), 'arqueiro': (5, 1.1, 1, ROOM), 'mago': (9, .98, .96, HALL), 'paladino': (7, 1, 1, ROOM),
    'tropa': (6, 1.15, 1.06, ROOM), 'obras': (2, 1.1, 1, ROOM),
    'brakk': (6, 1.1, .8, ROOM), 'corvo': (9, .95, .94, HALL), 'ossario': (5, 1.05, .84, 'chorus=0.6:0.8:28|41:0.5|0.4:0.6|0.9:1.5|2,' + ROOM),
    'mordrak': (7, 1.1, .76, ROOM), 'galdor': (6, .95, .66, HALL), 'darius': (8, 1, .86, 'aecho=0.9:0.7:9|17:0.35|0.25,' + ROOM),
    'valthor': (9, .92, .84, HALL), 'ignarys': (9, .98, .64, 'chorus=0.6:0.8:45|60:0.5|0.4:0.3|0.4:2|2.5,' + HALL), 'aetherion': (8, .92, .78, 'chorus=0.6:0.8:35:0.5:0.25:2,' + HALL),
}


def main():
    m = sys.argv[1].rstrip('/') + '/'
    only = re.compile(sys.argv[2]) if len(sys.argv) > 2 else None
    c = so.OfflineTtsSupertonicModelConfig(duration_predictor=m + 'duration_predictor.onnx', text_encoder=m + 'text_encoder.onnx', vector_estimator=m + 'vector_estimator.onnx',
                                           vocoder=m + 'vocoder.onnx', tts_json=m + 'tts.json', unicode_indexer=m + 'unicode_indexer.bin', voice_style=m + 'voice.bin')
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=c, num_threads=2)))
    out = os.path.join(ROOT, 'public/audio/fala')
    os.makedirs(out, exist_ok=True)
    for name, q in json.load(open(os.path.join(ROOT, 'app/game/data/falas.json'), encoding='utf8')).items():
        sid, speed, pitch, fx = CAST[q['who']]
        for i, text in enumerate(q['lines']):
            if only and not only.search(f'{name}_{i + 1}'):
                continue
            g = so.GenerationConfig()
            g.sid, g.speed, g.num_steps, g.extra = sid, speed, 20, {'lang': 'pt'}
            r = tts.generate(text, g)
            x = np.array(r.samples, dtype=np.float32)
            loud = np.flatnonzero(np.abs(x) > .012)
            x = x[max(0, loud[0] - 900):loud[-1] + 3000]
            with tempfile.NamedTemporaryFile(suffix='.wav') as f:
                so.write_wave(f.name, x.tolist(), r.sample_rate)
                # baixar a altura estica o som; metade do esticamento é desfeita para a fala não arrastar
                chain = [f'asetrate={SR * pitch:.0f}', f'aresample={SR}', f'atempo={pitch ** -.5:.4f}'] if pitch != 1 else [f'aresample={SR}']
                chain += ['highpass=f=70', 'acompressor=threshold=-20dB:ratio=3:attack=5:release=90', 'apad=pad_dur=0.35', fx, 'loudnorm=I=-17:TP=-1.5:LRA=7']
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-af', ','.join(chain), '-ac', '1', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '56k', f'{out}/{name}_{i + 1}.mp3'], check=True)
            print(f'{name}_{i + 1}', f'{len(x) / r.sample_rate:.1f} s', flush=True)


main()
