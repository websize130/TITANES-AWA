# Música original generada por código (sin muestras externas): piano de fieltro, cuerdas graves,
# latido, tic de reloj y roces de papel en los cortes. Re menor, cierre en Re abierto.
# Se ducka sola con la envolvente real de la voz para que la narración quede siempre por encima.
import json, subprocess, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

E = '/home/user/TITANES-AWA/episodes/animus-rectificar'
SR = 48000
DUR = 64.6
N = int(SR * DUR)
rng = np.random.default_rng(1307)
L = np.zeros(N); R = np.zeros(N)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def mid(s):  # 'D4', 'Bb3', 'F#2'
    n = NOTE[s[0]]; i = 1
    if s[i] == 'b': n -= 1; i += 1
    elif s[i] == '#': n += 1; i += 1
    return 12 * (int(s[i:]) + 1) + n

def add(sig, t0, pan=0.0, gain=1.0):
    a = int(t0 * SR); b = min(N, a + len(sig))
    if b <= a: return
    s = sig[:b - a] * gain
    L[a:b] += s * np.sqrt(0.5 * (1 - pan)); R[a:b] += s * np.sqrt(0.5 * (1 + pan))

def lp(x, f, order=2):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)
def bp(x, f1, f2):
    return sosfilt(butter(2, [f1, f2], 'band', fs=SR, output='sos'), x)

def piano(note, dur=3.5, vel=0.5):
    f = hz(mid(note)); n = int(SR * dur); t = np.arange(n) / SR
    s = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * (1 + 0.0004 * k * k)
        s += np.sin(2 * np.pi * fk * t) * (1 / k ** 1.7) * np.exp(-t * (1.1 + 0.55 * k))
    att = np.minimum(1, t / 0.006)
    s *= att * vel
    thump = np.sin(2 * np.pi * 2 * f * t) * np.exp(-t * 60) * 0.15 * vel  # mazo de fieltro
    return lp(s + thump, 2600)

def pad(notes, dur, vel=0.25, att=2.0, rel=2.5, bright=1400):
    n = int(SR * dur); t = np.arange(n) / SR; s = np.zeros(n)
    for nt in notes:
        f = hz(mid(nt))
        for det in (-0.12, 0.0, 0.13):
            ff = f * 2 ** (det / 12)
            ph = rng.random() * 6.28
            for k in range(1, 10):
                s += np.sin(2 * np.pi * ff * k * t + ph * k) / k * 0.33
    env = np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel).clip(0, 1)
    vib = 1 + 0.08 * np.sin(2 * np.pi * 0.23 * t)
    return lp(s * env * vib, bright, 2) * vel / max(1, len(notes))

def beat(t0, bpm, dur, vel=0.5):  # latido lub-dub
    per = 60 / bpm; t = t0
    while t < t0 + dur:
        for off, g in ((0, 1.0), (0.22, 0.62)):
            n = int(SR * 0.22); tt = np.arange(n) / SR
            f = 52 + 40 * np.exp(-tt * 30)
            ph = 2 * np.pi * np.cumsum(f) / SR
            add(np.sin(ph) * np.exp(-tt * 18) * g * vel, t + off)
        t += per

def paper(t0, vel=0.12, dur=0.45):  # roce de papel / cartón al cambiar de escena
    n = int(SR * dur); tt = np.arange(n) / SR
    x = rng.standard_normal(n)
    crack = (rng.random(n) < 0.004) * rng.standard_normal(n) * 6
    env = np.sin(np.pi * np.minimum(1, tt / dur)) ** 1.5
    s = bp(x + crack, 1800, 7000) * env * vel
    add(s, t0, pan=-0.3, gain=0.9); add(np.roll(s, 300), t0, pan=0.3, gain=0.7)

def rumble(t0, dur, vel=0.4):
    n = int(SR * dur); tt = np.arange(n) / SR
    x = np.cumsum(rng.standard_normal(n)); x -= lp(x, 8, 1); x = lp(x, 180, 2)
    x /= np.abs(x).max() + 1e-9
    env = np.minimum(1, tt / 1.5) * np.minimum(1, (dur - tt) / 1.8).clip(0, 1)
    swell = 0.6 + 0.4 * np.sin(2 * np.pi * 0.17 * tt) ** 2
    return x * env * swell * vel

# ---------------------------------------------------------------- partitura (tiempos reales de la voz; la pregunta va desplazada 0,9 s)
hit = int(SR * 1.6); tt = np.arange(hit) / SR
def thud(t0, f0=45, v=0.8): add(np.sin(2 * np.pi * (f0 + 30 * np.exp(-tt * 12)) * tt) * np.exp(-tt * 3.5) * v, t0)
# 0–7.4 gancho: golpe seco al arrancar, giro del cartel y orgullo
thud(0.0, 42, 0.9)
add(pad(['D2', 'A2'], 4.0, vel=0.5, att=0.05, rel=0.8, bright=650), 0.0)
for t, nt in ((0.05, 'D4'), (1.96, 'A4'), (2.61, 'F4')): add(piano(nt, 3.0, 0.4), t, pan=0.15)
thud(1.98, 55, 0.5)
add(pad(['Bb1', 'F2', 'Db3'], 3.6, vel=0.45, att=0.2, rel=0.8, bright=800), 3.9)
for t, nt in ((4.44, 'F4'), (5.28, 'E4'), (5.79, 'Db4'), (6.29, 'C4')): add(piano(nt, 2.8, 0.36), t)
thud(5.85, 48, 0.6)
# 7.4–11.9 carácter vs terquedad: pulso tenso del pulso (latido) y trile
add(pad(['D2', 'A2', 'E3'], 4.6, vel=0.38, att=0.6, rel=0.8, bright=1000), 7.4)
for t, nt in ((7.57, 'A4'), (8.33, 'C5'), (9.09, 'A4'), (10.46, 'E4'), (10.92, 'D4')): add(piano(nt, 2.6, 0.33), t, pan=-0.1)
beat(10.3, 96, 1.6, 0.4)
# 11.9–20.9 idea rota y contradicción silenciosa
add(pad(['D2', 'A2', 'F3'], 6.3, vel=0.4, att=1.0, rel=1.0, bright=900), 11.9)
for t, nt in ((12.85, 'F4'), (13.58, 'E4'), (14.88, 'D4'), (15.61, 'Eb4'), (16.04, 'D4'), (17.20, 'A3')): add(piano(nt, 2.8, 0.32), t)
thud(13.6, 60, 0.5); thud(17.25, 40, 0.75)
add(pad(['D3', 'Eb3'], 2.9, vel=0.3, att=0.3, rel=0.8, bright=700), 18.1)
add(piano('Eb5', 2.0, 0.25), 18.75, pan=0.4); add(piano('D5', 2.0, 0.22), 19.37, pan=-0.4)
# 20.9–30.5 los datos y aferrarse: tensión que crece con latido acelerado
add(pad(['D2', 'A2', 'Eb3'], 9.7, vel=0.42, att=3.0, rel=1.0, bright=900), 20.9)
for t, nt in ((21.62, 'D4'), (22.16, 'F4'), (23.64, 'E4'), (25.51, 'A4'), (26.20, 'G4'), (27.23, 'F4'), (27.92, 'E4'), (29.30, 'D4')): add(piano(nt, 2.8, 0.32), t, pan=0.1)
beat(26.9, 100, 3.6, 0.45); thud(27.95, 50, 0.6)
# 30.5–37.9 el ego y la trampa: grave, la jaula cae
add(pad(['G1', 'D2', 'Bb2'], 7.5, vel=0.44, att=0.4, rel=1.0, bright=700), 30.5)
for t, nt in ((30.88, 'G3'), (31.19, 'Bb3'), (32.13, 'A3'), (33.93, 'D4'), (35.21, 'F4'), (36.33, 'A4'), (36.80, 'G4')): add(piano(nt, 2.8, 0.32), t)
add(rumble(30.5, 3.0, 0.4), 30.5); thud(34.9, 38, 0.9)
# 37.9–47.6 lucidez fría: armonía abierta, registro agudo, la cadena se corta
add(pad(['D3', 'A3', 'E4'], 9.7, vel=0.32, att=1.5, rel=1.5, bright=2600), 37.9)
add(pad(['D2'], 9.7, vel=0.35, att=1.5, rel=1.5, bright=260), 37.9)
for t, nt in ((38.54, 'A5'), (39.93, 'E5'), (41.40, 'D5'), (42.47, 'B4'), (42.93, 'A5'), (44.62, 'F#5'), (46.46, 'E5')): add(piano(nt, 3.2, 0.26), t, pan=0.25)
thud(42.95, 70, 0.45)
# 47.6–55.25 valor intacto: Re mayor cálido, el peso cae
for t0, ch in ((47.6, ['D2', 'A2', 'F#3']), (49.5, ['G2', 'D3', 'B3']), (51.4, ['D2', 'A2', 'F#3']), (53.3, ['A1', 'E2', 'C#3'])):
    add(pad(ch, 2.1, vel=0.4, att=0.4, rel=0.8, bright=1500), t0)
for t, nt in ((48.31, 'F#4'), (49.43, 'A4'), (51.39, 'D5'), (52.61, 'C#5'), (53.08, 'A4'), (54.18, 'E4'), (54.50, 'D4')): add(piano(nt, 3.0, 0.36), t)
thud(54.9, 40, 0.8)
# 55.25–56.45 PAUSA: silencio casi total (solo cola de sala)
# 56.45–fin pregunta: suspensión sin resolver para invitar a responder
add(pad(['D2', 'A2', 'E3', 'G3'], 8.2, vel=0.3, att=0.8, rel=2.2, bright=1100), 56.45)
for t, nt in ((56.6, 'A4'), (58.27, 'G4'), (59.67, 'E4'), (60.84, 'A4'), (61.97, 'B4')): add(piano(nt, 3.4, 0.3), t, pan=0.1)
for t in np.arange(62.6, 64.3, 0.5): add(piano('E5', 0.6, 0.06), t, pan=0.5)
for t in (3.75, 7.25, 11.75, 17.95, 20.75, 30.35, 37.75, 47.45): paper(t)

# ---------------------------------------------------------------- reverb de sala pequeña (determinista)
irn = int(SR * 2.2); ti = np.arange(irn) / SR
irL = rng.standard_normal(irn) * np.exp(-ti * 2.6); irR = rng.standard_normal(irn) * np.exp(-ti * 2.6)
irL = lp(irL, 5000); irR = lp(irR, 5000); irL[0] = irR[0] = 0
irL /= np.sqrt((irL ** 2).sum()); irR /= np.sqrt((irR ** 2).sum())
wetL = fftconvolve(L, irL)[:N]; wetR = fftconvolve(R, irR)[:N]
L = L + 0.42 * wetL; R = R + 0.42 * wetR
# limpiar graves bajo 35 Hz
L = sosfilt(butter(2, 35, 'high', fs=SR, output='sos'), L); R = sosfilt(butter(2, 35, 'high', fs=SR, output='sos'), R)

# ---------------------------------------------------------------- ducking con la voz real
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', E + '/audio/voz_original.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
v = np.frombuffer(raw, dtype=np.float32).astype(float)
sp = int(55.33 * SR); v = np.concatenate([v[:sp], np.zeros(int(0.9 * SR)), v[sp:]])
v = np.pad(v, (0, max(0, N - len(v))))[:N]
hop = 480; fr = np.sqrt(np.convolve(v ** 2, np.ones(hop * 4) / (hop * 4), 'same'))[::hop]
act = (fr > 0.012).astype(float)
# mantener 0.25 s tras cada palabra y suavizar ataque/relajación
k = int(0.25 * SR / hop); act = np.convolve(act, np.ones(k), 'same') > 0
g = np.where(act, 0.42, 1.0)  # -7.5 dB bajo la voz
sm = np.zeros_like(g); a_att, a_rel = 0.35, 0.06; cur = 1.0
for i, x in enumerate(g):
    cur += (x - cur) * (a_att if x < cur else a_rel); sm[i] = cur
gain = np.interp(np.arange(N), np.arange(len(sm)) * hop, sm)
# fundido final
tail = np.arange(N) / SR; gain *= np.clip((DUR - tail) / 1.2, 0, 1)
gain *= 1 - 0.92 * np.clip((tail - 55.1) / 0.15, 0, 1) * np.clip((56.45 - tail) / 0.15, 0, 1)
L *= gain; R *= gain

# ---------------------------------------------------------------- nivel: la cama ~14 dB por debajo de la voz
st = np.stack([L, R], 1)
st /= np.abs(st).max() + 1e-9
st *= 10 ** (-3 / 20)
import wave
pcm = (np.clip(st, -1, 1) * 32767).astype('<i2')
with wave.open(E + '/project/assets/audio/musica.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', DUR)
