# Música original generada por código (sin muestras externas): piano de fieltro, cuerdas graves,
# latido, tic de reloj y roces de papel en los cortes. Re menor, cierre en Re abierto.
# Se ducka sola con la envolvente real de la voz para que la narración quede siempre por encima.
import json, subprocess, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt

E = '/home/user/TITANES-AWA/episodes/animus-segunda-opcion'
SR = 48000
DUR = 57.4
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
# Gancho 0–5.95: golpe sordo, dron de Re y latido lento: el peso del silencio
hit = int(SR * 1.6); tt = np.arange(hit) / SR
add(np.sin(2 * np.pi * (45 + 30 * np.exp(-tt * 12)) * tt) * np.exp(-tt * 3.5) * 0.9, 0.0)
add(pad(['D2', 'A2'], 6.4, vel=0.5, att=0.05, rel=1.0, bright=600), 0.0)
for t, nt in ((0.05, 'D4'), (1.32, 'F4'), (2.26, 'A4'), (3.61, 'G4'), (4.97, 'F4')):
    add(piano(nt, 3.2, 0.4), t, pan=0.15)
beat(2.86, 66, 3.0, 0.4)
add(np.sin(2 * np.pi * (40 + 25 * np.exp(-tt * 10)) * tt) * np.exp(-tt * 3) * 0.7, 5.27)  # "pese más"
# Segunda opción 5.95–11.85: motivo que desciende, siempre un escalón por debajo
add(pad(['Bb1', 'F2', 'D3'], 6.1, vel=0.4, att=1.0, rel=1.4, bright=800), 5.9)
for t, nt in ((6.43, 'A4'), (7.30, 'G4'), (7.73, 'F4'), (8.57, 'E4'), (9.41, 'D4'), (10.25, 'C#4')):
    add(piano(nt, 3.0, 0.36), t, pan=-0.1)
# Espera 11.85–19.55: tic de reloj, cluster que aprieta; "visto" corta el aire
add(pad(['D3', 'E3', 'A3'], 7.9, vel=0.36, att=2.5, rel=0.8, bright=1000), 11.8)
add(pad(['D2'], 7.9, vel=0.5, att=0.8, rel=0.8, bright=280), 11.8)
for t in np.arange(12.0, 19.3, 0.5): add(piano('A5', 0.5, 0.07 if t < 16.2 else 0.04), t, pan=0.5)
for t, nt in ((11.98, 'F4'), (12.49, 'A4'), (13.93, 'G4'), (14.41, 'E4'), (16.25, 'D5'), (18.60, 'C4')):
    add(piano(nt, 2.6, 0.3), t)
beat(15.4, 84, 3.8, 0.3)
# Truco mental 19.55–29.45: tensión grave que crece hasta "lo poco que te dan"
add(pad(['D2', 'A2', 'Eb3'], 10.0, vel=0.42, att=4.0, rel=1.2, bright=900), 19.5)
for t, nt in ((19.84, 'D4'), (20.59, 'Eb4'), (22.34, 'F4'), (23.66, 'D4'), (25.31, 'A3'), (26.03, 'Bb3'), (27.47, 'A3'), (28.47, 'D4')):
    add(piano(nt, 3.0, 0.32), t, pan=0.1)
beat(24.4, 92, 4.8, 0.42)
# Duele admitirlo 29.45–36.85: la herida, armonía triste pero cálida (Rem–Sib–Fa–Do)
for t0, ch in ((29.45, ['D2', 'A2', 'F3']), (31.35, ['Bb1', 'F2', 'D3']), (33.25, ['F2', 'C3', 'A3']), (35.05, ['C2', 'G2', 'E3'])):
    add(pad(ch, 2.3, vel=0.36, att=0.6, rel=1.0, bright=1100), t0)
for t, nt in ((29.78, 'A4'), (30.10, 'F4'), (31.65, 'D5'), (32.46, 'Bb4'), (33.27, 'A4'), (34.55, 'C5'), (35.17, 'G4'), (36.04, 'E4')):
    add(piano(nt, 3.4, 0.34), t, pan=-0.15)
# Vértigo 36.85–40.4: rumor que sube; encogerse 40.4–46.3: todo se apaga poco a poco
add(rumble(36.85, 3.8, 0.5), 36.85)
add(pad(['D3', 'A3', 'E4'], 3.6, vel=0.4, att=2.6, rel=0.5, bright=2400), 36.85)
add(piano('D5', 2.5, 0.38), 38.97, pan=0.3)
add(pad(['D2', 'A2', 'C3', 'F3'], 6.0, vel=0.34, att=0.8, rel=2.5, bright=700), 40.4)
for t, nt, v in ((40.79, 'F4', 0.3), (41.81, 'E4', 0.27), (42.54, 'D4', 0.24), (44.01, 'C4', 0.2), (44.68, 'A3', 0.16), (45.19, 'A3', 0.12)):
    add(piano(nt, 3.0, v), t)
# Cierre firme 46.3–50.15: acorde pleno y golpe en "sitio"
add(pad(['D2', 'A2', 'D3', 'F3', 'A3'], 3.9, vel=0.46, att=0.3, rel=1.2, bright=1600), 46.3)
for t, nt in ((46.6, 'D4'), (47.7, 'F4'), (48.65, 'A4'), (49.28, 'D5')):
    add(piano(nt, 3.2, 0.42), t, pan=0.1)
add(np.sin(2 * np.pi * (48 + 30 * np.exp(-tt * 12)) * tt) * np.exp(-tt * 3.2) * 0.75, 49.28)
# Llamada a la acción 50.15–fin: Re abierto que respira
add(pad(['D2', 'A2', 'E3', 'A3'], 7.3, vel=0.34, att=1.0, rel=3.0, bright=1200), 50.15)
for t, nt in ((50.5, 'D4'), (51.94, 'A4'), (53.18, 'E4'), (54.55, 'F#4'), (55.51, 'A4')):
    add(piano(nt, 3.6, 0.28), t, pan=0.1)
# roces de papel en los cortes de escena
for t in (5.8, 11.7, 19.4, 29.3, 36.7, 46.15, 50.0): paper(t)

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
