# Música original generada por código (sin muestras externas): piano de fieltro, cuerdas graves,
# latido, tormenta y roces de papel en los cortes. Re menor -> Fa mayor -> Re (cierre abierto).
# Se ducka sola con la envolvente real de la voz para que la narración quede siempre por encima.
import json, subprocess, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

E = '/home/user/TITANES-AWA/episodes/animus-paz-aburre'
SR = 48000
DUR = 61.6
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

# ---------------------------------------------------------------- partitura (tiempos reales de la voz)
# Gancho 0–7: golpe sordo + dron de Re + motivo de piano
hit = int(SR * 1.6); tt = np.arange(hit) / SR
add(np.sin(2 * np.pi * (45 + 30 * np.exp(-tt * 12)) * tt) * np.exp(-tt * 3.5) * 0.9, 0.0)
add(pad(['D2', 'A2'], 7.6, vel=0.5, att=0.05, rel=1.2, bright=600), 0.0)
for t, nt in ((0.05, 'D4'), (1.0, 'F4'), (1.9, 'A4'), (2.9, 'E4'), (4.05, 'D4'), (4.9, 'F4'), (5.45, 'C5'), (6.05, 'Bb4')):
    add(piano(nt, 3.2, 0.42), t, pan=0.15)
beat(4.07, 72, 3.2, 0.35)
# Caos 7.0–15.0: cluster disonante que crece + latido acelerado
add(pad(['D3', 'Eb3', 'A3', 'Bb3'], 8.4, vel=0.42, att=3.5, rel=1.0, bright=1100), 6.9)
add(pad(['D2'], 8.4, vel=0.55, att=1.0, rel=1.0, bright=300), 6.9)
beat(7.4, 96, 7.3, 0.5)
for t in np.arange(7.4, 14.3, 0.625): add(piano('A5', 0.6, 0.06), t, pan=0.5)  # tic nervioso
# Familiar 15.0–21.3: el motivo vuelve, como algo conocido
add(pad(['D3', 'F3', 'A3'], 6.6, vel=0.3, att=0.8, rel=1.5, bright=900), 14.9)
for t, nt in ((15.56, 'D4'), (16.59, 'F4'), (17.6, 'A4'), (18.79, 'E4'), (19.92, 'D4'), (20.53, 'A3')):
    add(piano(nt, 3.0, 0.4), t, pan=-0.1)
# Calma 21.3–27.7: casi nada (la "falta de chispa")
add(pad(['F2', 'C3'], 6.8, vel=0.28, att=1.5, rel=2.0, bright=500), 21.2)
for t, nt in ((22.7, 'C5'), (24.2, 'A4'), (26.95, 'F4')):
    add(piano(nt, 3.5, 0.22), t, pan=0.2)
# Conexión 27.7–32.9: acorde cálido
add(pad(['F2', 'C3', 'G3', 'A3', 'E4'], 5.6, vel=0.34, att=1.2, rel=1.6, bright=1300), 27.6)
for t, nt in ((28.13, 'F4'), (28.98, 'A4'), (30.32, 'G4'), (31.55, 'E4')):
    add(piano(nt, 3.0, 0.3), t, pan=0.1)
# Mariposas / miedo 32.9–38.2: trémolo que sube y corte seco
n = int(SR * 4.6); tt = np.arange(n) / SR
trem = pad(['A3', 'Bb3', 'D4'], 4.6, vel=0.5, att=3.2, rel=0.25, bright=1800) * (0.6 + 0.4 * np.sin(2 * np.pi * 9 * tt))
add(trem, 33.0)
beat(33.3, 108, 4.2, 0.42)
add(pad(['D2'], 5.3, vel=0.5, att=0.8, rel=0.4, bright=260), 32.9)
# Descanso 38.2–44.9: Fa mayor lento
add(pad(['F2', 'C3', 'A3'], 7.0, vel=0.3, att=1.5, rel=2.0, bright=800), 38.2)
for t, nt in ((38.65, 'A4'), (39.34, 'C5'), (40.89, 'F4'), (41.76, 'G4'), (42.92, 'A4'), (44.09, 'C4')):
    add(piano(nt, 3.4, 0.3), t, pan=-0.15)
# Tormenta 44.9–50.5 y cielo despejado 50.5–54.1
add(rumble(44.9, 6.3, 0.55), 44.9, pan=0.0)
add(pad(['D2', 'A2', 'Bb2'], 6.0, vel=0.42, att=2.5, rel=1.5, bright=700), 44.9)
for t, nt in ((45.4, 'D4'), (46.51, 'F4'), (48.43, 'E4'), (49.71, 'D4')):
    add(piano(nt, 3.0, 0.32), t)
add(pad(['Bb2', 'F3', 'A3', 'C4', 'D4'], 6.0, vel=0.34, att=0.6, rel=2.5, bright=2200), 50.4)
for t, nt in ((50.7, 'F5'), (51.02, 'C5'), (52.46, 'A4'), (53.09, 'D5')):
    add(piano(nt, 4.0, 0.25), t, pan=0.25)
# Cierre 54.1–61.6: Re abierto (sin tercera) que respira
add(pad(['D2', 'A2', 'E3', 'A3'], 7.5, vel=0.36, att=1.0, rel=3.0, bright=1200), 54.1)
for t, nt in ((54.58, 'D4'), (55.56, 'A4'), (57.01, 'E4'), (57.79, 'F#4'), (59.11, 'A4'), (60.09, 'D5')):
    add(piano(nt, 3.6, 0.3), t, pan=0.1)
# roces de papel en los cortes de escena
for t in (6.85, 14.85, 21.2, 27.6, 32.8, 38.1, 44.8, 50.4, 53.95): paper(t)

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
