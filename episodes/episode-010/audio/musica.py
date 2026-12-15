# Banda sonora de tensión generada por código (sin muestras externas). Re menor, 96 bpm, sincronizada con las escenas.
import numpy as np, wave
from scipy.signal import butter, sosfilt
sr = 48000; D = 59.848; n = int(sr * D); t = np.arange(n) / sr
rng = np.random.default_rng(7)
L = np.zeros(n); R = np.zeros(n)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def lp(x, fc, o=2): return sosfilt(butter(o, fc, 'low', fs=sr, output='sos'), x)
def hp(x, fc, o=2): return sosfilt(butter(o, fc, 'high', fs=sr, output='sos'), x)
def add(x, t0, g=1.0, pan=0.0):
    i = int(t0 * sr); j = min(n, i + len(x));
    if j <= i: return
    L[i:j] += x[:j - i] * g * (1 - max(0, pan)); R[i:j] += x[:j - i] * g * (1 + min(0, pan))
def env_pts(pts):  # [(t, v)...] → curva
    ts, vs = zip(*pts); return np.interp(t, ts, vs)
# ---------------------------------------------------------------- secciones (intensidad del ostinato)
ost_g = env_pts([(0, .55), (4.6, .7), (7.1, .85), (8.45, .85), (8.5, 0), (11.0, 0), (11.1, .45), (13.6, .5), (17.5, .55), (22.0, .6), (24.5, .6), (24.7, 0), (26.7, 0), (26.8, .55), (31.9, 1.0), (32.3, 0), (33.4, 0), (33.45, 1.0), (36.1, .9), (40.9, 1.0), (41.15, 0), (51.85, 0), (52.2, .45), (55.5, .55), (59.848, .4)])
BEAT = 60 / 96; E8 = BEAT / 2
# ---------------------------------------------------------------- drone grave (Re + La) con lento vaivén
dr = (np.sin(2 * np.pi * hz(38) * t) + .6 * np.sin(2 * np.pi * hz(45) * t + .3) + .35 * np.sin(2 * np.pi * hz(50) * t)) * (0.85 + 0.15 * np.sin(2 * np.pi * .11 * t))
dr += .25 * lp(rng.standard_normal(n), 120)
dr_g = env_pts([(0, .5), (8.4, .55), (8.5, .8), (13.6, .6), (24.6, .6), (24.8, .85), (26.7, .6), (32.0, .9), (32.3, .25), (33.4, .25), (33.45, .8), (41.0, .7), (41.6, .15), (46.0, .15), (46.2, .9), (47.9, .5), (48.6, .1), (51.6, .1), (52.2, .5), (59.848, .5)])
dr = dr * dr_g * .12; L += dr; R += dr
# beating desafinado (inquietud) en E3 y E6-rotura
beat = (np.sin(2 * np.pi * hz(62) * t) + np.sin(2 * np.pi * (hz(62) + 3.1) * t)) * env_pts([(0, 0), (8.5, 0), (8.6, .5), (10.9, .5), (11.1, 0), (24.6, 0), (24.9, .5), (26.6, .5), (26.8, 0), (59.848, 0)]) * .025
L += beat; R += beat
# ---------------------------------------------------------------- ostinato pulsado (pluck en corcheas) Re menor
pat = [50, 57, 53, 57, 50, 57, 52, 57, 50, 57, 53, 58, 50, 57, 52, 61]  # D A F A D A E A / D A F Bb D A E C#
def pluck(f, dur=.5, bright=3500):
    k = np.arange(int(dur * sr)) / sr
    x = sum((1 / h) * np.sin(2 * np.pi * f * h * k) * np.exp(-k * (6 + 3 * h)) for h in range(1, 6))
    return lp(x * np.minimum(1, k / .004), bright)
cache = {}
step = 0; tt = 0.0
while tt < D:
    dbl = 33.42 <= tt < 36.2  # E8: doble tiempo
    g = float(np.interp(tt, t[::480], ost_g[::480]))
    if g > 0.01:
        m = pat[step % 16]
        if (m, dbl) not in cache: cache[(m, dbl)] = pluck(hz(m), .45 if not dbl else .25)
        acc = 1.0 if step % 4 == 0 else .62
        add(cache[(m, dbl)], tt, g * acc * .16, pan=(.25 if step % 2 else -.25))
    step += 1; tt += E8 / (2 if dbl else 1)
# ---------------------------------------------------------------- latido (lub-dub) a 64 bpm en momentos de tensión
hb_g = env_pts([(0, .5), (4.6, .5), (8.45, .6), (8.5, .9), (11.0, .5), (13.6, 0), (26.7, 0), (26.8, .4), (32.0, .8), (32.3, .5), (33.4, .5), (36.2, .6), (41.0, .7), (41.2, 0), (47.9, 0), (48.2, .35), (51.8, .35), (52.0, 0), (59.848, 0)])
def thump(f=52, d=.28):
    k = np.arange(int(d * sr)) / sr; return np.sin(2 * np.pi * f * k * (1 - .25 * k / d)) * np.exp(-k * 16) * np.minimum(1, k / .003)
th = thump(); th2 = thump(46, .3)
tt = 0.15
while tt < D:
    g = float(np.interp(tt, t[::480], hb_g[::480]))
    if g > .01: add(th, tt, .42 * g); add(th2, tt + .22, .3 * g)
    tt += 60 / 64
# ---------------------------------------------------------------- clúster agudo (cuerdas tensas) que crece
cl_freqs = [hz(m) for m in (74, 75, 81, 82)]
cl = sum(np.sin(2 * np.pi * f * t + i) * (1 + .3 * np.sin(2 * np.pi * (5.2 + i * .7) * t)) for i, f in enumerate(cl_freqs))
cl_g = env_pts([(0, 0), (4.7, 0), (7.1, .35), (7.2, 0), (8.5, .18), (11.0, .25), (11.1, 0), (26.8, 0), (31.9, .5), (32.3, 0), (36.2, 0), (40.9, .4), (41.15, 0), (59.848, 0)])
cl = lp(cl, 6000) * cl_g * .022; L += cl; R += cl * .9
# ---------------------------------------------------------------- campanas de cristal (cian) y pad cálido (dorado)
def bell(f, d=2.2):
    k = np.arange(int(d * sr)) / sr; return (np.sin(2 * np.pi * f * k) + .4 * np.sin(2 * np.pi * f * 2.76 * k) * np.exp(-k * 3)) * np.exp(-k * 2.2) * np.minimum(1, k / .002)
for tb, m, g in [(15.2, 86, .14), (23.2, 86, .12), (46.15, 86, .12), (13.95, 81, .06), (22.25, 81, .06)]: add(bell(hz(m)), tb, g, pan=.3)
def pad(ms, t0, t1, a=.8, r=1.2, g=.05):
    d = t1 - t0 + r; k = np.arange(int(d * sr)) / sr
    x = sum(np.sin(2 * np.pi * hz(m) * k + j) + .3 * np.sin(2 * np.pi * hz(m) * 2.003 * k) for j, m in enumerate(ms))
    e = np.minimum(1, k / a) * np.clip((d - k) / r, 0, 1); add(lp(x, 2200) * e, t0, g)
pad([50, 54, 57, 62], 17.5, 21.9, a=.6, g=.045)             # E5: la emoción llega (Re mayor)
pad([50, 54, 57, 62, 66], 41.15, 46.1, a=1.2, r=.4, g=.06)   # E9b-E10: la voz sí (cálido)
pad([50, 53, 57, 64], 46.15, 47.9, a=.05, r=1.5, g=.045)     # «la cara, no»: vuelve el menor
pad([86], 48.0, 51.6, a=1.5, r=1.2, g=.025)                  # E11: una sola nota alta, casi silencio
pad([50, 53, 57, 64, 69], 55.6, 59.848, a=1.0, r=.1, g=.045) # E13: cierre en menor (add9), deja el bucle abierto
# ---------------------------------------------------------------- golpes suaves (sin sustos) y subidas
def boom(d=2.4):
    k = np.arange(int(d * sr)) / sr; s = np.sin(2 * np.pi * (38 + 30 * np.exp(-k * 8)) * k) * np.exp(-k * 2.4)
    return s + .25 * lp(rng.standard_normal(len(k)), 400) * np.exp(-k * 6)
def riser(d):
    k = np.arange(int(d * sr)) / sr; x = hp(rng.standard_normal(len(k)), 1500) * (k / d) ** 2.2
    return lp(x, 7000)
B = boom()
for tb, g in [(3.9, .35), (7.18, .45), (8.47, .5), (11.08, .3), (32.02, .5), (33.42, .55), (38.32, .35), (46.15, .4)]: add(B, tb, g)
for t1, d, g in [(7.18, 1.6, .05), (8.47, 1.2, .05), (11.08, 1.8, .04), (32.02, 3.0, .06), (33.42, .8, .05), (41.15, 1.6, .035)]: add(riser(d), t1 - d, g)
# ---------------------------------------------------------------- master
mix = np.stack([L, R], 1)
mix *= np.minimum(1, t / .02)[:, None]  # sin clic inicial
mix /= np.abs(mix).max() / .7
w = wave.open('musica.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes((mix * 32767).astype('<i2').tobytes()); w.close()
print('ok')
