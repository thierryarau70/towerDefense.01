"""Deixa uma fala mais grave e solene, sem gravar de novo: o grito agudo desce, a melodia que oscila demais se firma, a frase
plana ganha relevo, o fim desce como quem afirma e tudo fica um pouco mais lento e encorpado. Reescreve o arquivo recebido.
Precisa de praat-parselmouth."""
import sys
import numpy as np
import parselmouth
from parselmouth.praat import call

BASE = 160      # altura de referência, em Hz
NEAR = 0.45     # quanto da distância até a referência cada frase conserva
RANGE = 12.0    # faixa desejada da melodia, em semitons
SLOW = 1.09
BODY = 0.95     # ressonância: abaixo de 1, peito maior

f = sys.argv[1]
s = parselmouth.Sound(f)
m = call(s, 'To Manipulation', 0.01, 90, 600)
t = call(m, 'Extract pitch tier')
n = call(t, 'Get number of points')
at = np.array([call(t, 'Get time from index', i + 1) for i in range(n)])
hz = np.array([call(t, 'Get value at index', i + 1) for i in range(n)])
st = 12 * np.log2(hz / BASE)
mid = np.median(st)
wide = np.percentile(st, 95) - np.percentile(st, 5)
k = (RANGE / max(wide, 1)) ** 0.7
# saltos de oitava são erro de leitura da voz rouca: ficam presos à faixa
new = np.clip((st - mid) * k, -8, 8) + mid * NEAR
end = at[-1]
new -= 2.0 * np.clip((at - (end - 0.45)) / 0.45, 0, 1)
call(t, 'Remove points between', 0, s.duration)
for x, v in zip(at, new):
    call(t, 'Add point', x, BASE * 2 ** (v / 12))
call([t, m], 'Replace pitch tier')
d = call('Create DurationTier', 'd', 0, s.duration)
call(d, 'Add point', 0, SLOW)
call([d, m], 'Replace duration tier')
o = call(m, 'Get resynthesis (overlap-add)')
# corpo: toca mais devagar por BODY e devolve tempo e altura ao lugar
p = call(o, 'To Pitch', 0.01, 75, 500)
o = call([o, p], 'Change gender', BODY, 0, 1, 1)
o.scale_peak(0.95)
o.save(f, 'WAV')
