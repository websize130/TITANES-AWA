# Banda sonora original generada por código (sin muestras externas) para MENTE Y MUNDO 005.
# Espacial y cinematográfica en Re menor: drones, pulso que se frena con el giro de la Tierra, impactos en
# cada cifra, columpio en estéreo, reloj que se congela, silencio dramático y subida final.
# Se ducka con la envolvente real de la voz editada para que la narración quede siempre por encima.
import re, json, subprocess, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
import scipy.io.wavfile as wf
E = '/home/user/TITANES-AWA/episodes/episode-005'
SR = 48000
src = open(E + '/project/assets/espacio.js').read()
blk = src[src.index('export const T = {'):src.index('};', src.index('export const T = {'))]
T = {k: float(v) for k, v in re.findall(r'(\w+): ([0-9.]+)', blk)}
DUR = T['end']; N = int(SR * DUR) + SR
rng = np.random.default_rng(5005)
L = np.zeros(N); R = np.zeros(N)            # bus con reverb
DL = np.zeros(N); DR = np.zeros(N)          # bus seco (impactos, clics)

def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def mid(s):
    n = NOTE[s[0]]; i = 1
    if s[i] == 'b': n -= 1; i += 1
    elif s[i] == '#': n += 1; i += 1
    return 12 * (int(s[i:]) + 1) + n
def add(sig, t0, pan=0.0, gain=1.0, dry=False):
    a = int(t0 * SR)
    if a < 0: sig = sig[-a:]; a = 0
    b = min(N, a + len(sig))
    if b <= a: return
    s = sig[:b - a] * gain
    l, r = np.sqrt(0.5 * (1 - pan)), np.sqrt(0.5 * (1 + pan))
    if dry: DL[a:b] += s * l; DR[a:b] += s * r
    else: L[a:b] += s * l; R[a:b] += s * r
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, f1, f2, o=2): return sosfilt(butter(o, [f1, f2], 'band', fs=SR, output='sos'), x)
def tt(d): return np.arange(int(SR * d)) / SR
def saw(f, t, ph=0.0):
    x = (f * t + ph) % 1.0; return 2 * x - 1

# ---------------------------------------------------------------- instrumentos
def drone(notes, t0, t1, vel=0.2, cutoff=900, att=1.2, rel=1.6):
    d = t1 - t0; t = tt(d); s = np.zeros(len(t))
    for nt in notes:
        f = hz(mid(nt))
        for det in (-0.09, 0.0, 0.11):
            s += saw(f * 2 ** (det / 12), t, rng.random())
    s = lp(s, cutoff, 2)
    env = np.minimum(1, t / att) * np.clip((d - t) / rel, 0, 1)
    swell = 0.8 + 0.2 * np.sin(2 * np.pi * 0.11 * t)
    add(s * env * swell * vel / len(notes), t0, -0.25); add(np.roll(s, 900) * env * swell * vel / len(notes), t0, 0.25)
def sub_hit(t0, vel=0.9, f0=95, f1=34, dur=2.2):
    t = tt(dur); f = f1 + (f0 - f1) * np.exp(-t * 9)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.2) * vel
    click = hp(rng.standard_normal(len(t)), 2500) * np.exp(-t * 120) * 0.25 * vel
    add(s + click, t0, 0, 1, dry=True)
def impact(t0, vel=1.0, bright=1.0):
    sub_hit(t0, vel)
    t = tt(2.6); n = rng.standard_normal(len(t))
    body = lp(n, 1400 * bright) * np.exp(-t * 7) * 0.5 * vel
    ring = sum(np.sin(2 * np.pi * f * t) * np.exp(-t * (1.3 + i * 0.4)) for i, f in enumerate((293.7, 440.0, 587.3, 880.0 * 1.004, 1174.7))) * 0.06 * vel * bright
    add(body + ring, t0, -0.15); add(np.roll(body, 200) + ring, t0, 0.15)
def whoosh(t0, dur=0.9, vel=0.35, up=True, pan0=-0.6, pan1=0.6):
    t = tt(dur); n = rng.standard_normal(len(t)); out = np.zeros(len(t)); seg = 512
    for i in range(0, len(t), seg):
        u = i / len(t); fc = (400 + 5200 * (u if up else 1 - u) ** 1.4)
        out[i:i + seg] = bp(n[i:i + seg] if False else n[i:i + seg], max(80, fc * 0.6), min(18000, fc * 1.5), 1)[:len(out[i:i + seg])]
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    x = out * env * vel
    k = 8
    for j in range(k):
        a = j * len(t) // k; b = (j + 1) * len(t) // k; p = pan0 + (pan1 - pan0) * (j + 0.5) / k
        add(x[a:b], t0 + a / SR, p)
def riser(t0, t1, vel=0.3, note='D3'):
    d = t1 - t0; t = tt(d); u = t / d
    f = hz(mid(note)) * 2 ** (u * 2)
    tone = (saw(np.cumsum(f) / SR, 1.0) if False else np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR))) * 0.25
    n = hp(rng.standard_normal(len(t)), 1500) * 0.6
    s = lp(tone, 600) * (1 - u ** 2) + lp(tone, 4600) * u ** 2 + n * u ** 2
    env = u ** 2.2
    add(s * env * vel, t0, -0.2); add(np.roll(s, 300) * env * vel, t0, 0.2)
def pluck(t0, note, vel=0.2, pan=0.0, dur=0.5, cutoff=2200):
    t = tt(dur); f = hz(mid(note)) if isinstance(note, str) else note
    s = saw(f, t) + 0.5 * saw(f * 1.005, t)
    s = lp(s * np.exp(-t * 9), cutoff, 2) * vel
    add(s, t0, pan)
def bell(t0, note, vel=0.15, pan=0.0, dur=3.0):
    t = tt(dur); f = hz(mid(note))
    s = sum(np.sin(2 * np.pi * f * r * t) * np.exp(-t * (0.9 + 0.8 * i)) * g for i, (r, g) in enumerate(((1, 1), (2.01, 0.5), (2.76, 0.32), (5.4, 0.12))))
    add(s * np.minimum(1, t / 0.003) * vel, t0, pan)
def tick(t0, vel=0.25, pan=0.0, f=3200):
    t = tt(0.05); s = bp(rng.standard_normal(len(t)), f * 0.7, f * 1.4) * np.exp(-t * 160) * vel
    add(s, t0, pan, dry=True)
def thump(t0, vel=0.4):
    t = tt(0.35); f = 60 + 80 * np.exp(-t * 25)
    add(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11) * vel, t0, 0, dry=True)

# ---------------------------------------------------------------- partitura
# E1 · gancho: arranca con impacto en el fotograma 0 y otro en «+60»
impact(0.0, 0.85); drone(['D2', 'A2', 'D3'], 0.0, T['e3'] + 0.4, 0.16, 700, att=0.05)
impact(T['sesenta1'] - 0.02, 1.0, 1.2); bell(T['sesenta1'], 'A5', 0.08, 0.3)
# E2 · giro de cámara y aparición del Sol
whoosh(T['e2'] - 0.35, 1.0, 0.3)
riser(T['e2'] + 0.2, T['sol'] - 0.02, 0.22, 'D3')
impact(T['sol'] - 0.02, 0.75, 1.4); bell(T['sol'], 'F5', 0.1, -0.2); bell(T['sol'] + 0.05, 'A5', 0.08, 0.3)
drone(['F2', 'C3', 'F3', 'A3'], T['sol'] - 0.05, T['e3'] + 0.6, 0.12, 1600, att=0.05)
# E3–E4 · pulso que sigue al giro: rapidísimo con la Tierra joven y se frena con la Luna
whoosh(T['e3'] - 0.3, 0.8, 0.28, pan0=0.6, pan1=-0.6)
drone(['D2', 'A2', 'F3'], T['e3'], T['e5'] - 0.35, 0.14, 800)
def spin_rate(t):  # golpes por segundo del pulso
    if t < T['e4']: return 9.0
    u = np.clip((t - T['frena']) / (T['poco'] + 0.4 - T['frena']), 0, 1); u = u * u * (3 - 2 * u)
    return 9.0 + (2.2 - 9.0) * u
t = T['e3'] + 0.05; seq = ['D3', 'A3', 'F3', 'A3', 'D4', 'A3', 'F3', 'E3']; i = 0
while t < T['e5'] - 0.45:
    pluck(t, seq[i % 8], 0.11, (-0.35, 0.35)[i % 2], 0.35, 1800 + 900 * (i % 2)); i += 1; t += 1 / spin_rate(t)
impact(T['diez'] - 0.02, 0.8, 1.0); bell(T['diez'], 'D5', 0.09)
thump(T['frena'] - 0.02, 0.45)
for k in range(9):  # el contador sube 10 → 19 h: un clic por hora
    tick(T['dias'] + (T['poco'] + 0.6 - T['dias']) * (k + 0.5) / 9, 0.12, 0.4, 2600)
# E5 · el giro: silencio corto y acorde dorado en «2.000 millones»
whoosh(T['e5'] - 0.55, 0.7, 0.3, up=False)
impact(T['dosmil'] - 0.02, 1.0, 1.1)
drone(['Bb1', 'F2', 'Bb2', 'D3', 'F3'], T['dosmil'] - 0.03, T['e6'] + 0.5, 0.17, 1300, att=0.04)
bell(T['dosmil'], 'F5', 0.09, -0.3); bell(T['dosmil'] + 0.12, 'Bb5', 0.07, 0.3)
riser(T['solEmp'], T['empujar'] - 0.02, 0.18, 'F3'); thump(T['empujar'] - 0.02, 0.5)
for k in range(8): pluck(T['empujar'] + k * 0.18, ('Bb3', 'D4', 'F4', 'Bb4')[k % 4], 0.08, -0.3 + 0.08 * k, 0.4, 2600)
thump(T['contrario'] - 0.02, 0.4)
# E6 · bultos atmosféricos y tirón gravitatorio
whoosh(T['e6'] - 0.3, 0.9, 0.28)
drone(['D2', 'A2', 'E3', 'A3'], T['e6'], T['e7'] + 0.3, 0.15, 1000)
for tm in (T['dos'], T['bultos']): thump(tm - 0.02, 0.42)
for k in range(6): sub_hit(T['gravedad'] + k * 0.32, 0.25 - 0.03 * k, 70, 40, 0.5)
bell(T['tiraba'], 'E5', 0.07, 0.2)
# E7 · columpio: tic-tac pendular en estéreo, empujones dorados y resolución en la balanza
whoosh(T['e7'] - 0.35, 0.8, 0.26, pan0=0.6, pan1=-0.6)
P = T['justo'] - T['empujar2']
for k in range(-1, 3):
    a = T['empujar2'] + k * P
    if a < T['e7']: continue
    tick(a, 0.16, -0.7, 2200); tick(a + P / 2, 0.13, 0.7, 2000)
for tm in (T['empujar2'], T['justo']): thump(tm - 0.01, 0.45); bell(tm, 'A4', 0.06, -0.4)
impact(T['tiron'] - 0.02, 0.6, 0.9)
drone(['F2', 'C3', 'F3', 'A3'], T['tiron'] - 0.03, T['e8'] + 0.4, 0.15, 1500, att=0.05)
bell(T['luna2'], 'C5', 0.07, 0.3); bell(T['luna2'] + 0.1, 'F5', 0.06, -0.3)
# E8 · el tiempo corre: reloj que acelera y se congela en «19,5»
whoosh(T['e8'] - 0.35, 0.8, 0.3)
drone(['D2', 'A2', 'D3', 'F3'], T['e8'], T['diecinueve'] + 0.05, 0.14, 900)
t = T['mil'] - 0.3; k = 0
while t < T['diecinueve'] - 0.05:
    u = (t - T['mil']) / (T['diecinueve'] - T['mil']); tick(t, 0.1 + 0.06 * max(0, u), (-0.3, 0.3)[k % 2], 3000 + 600 * max(0, u)); k += 1
    t += max(0.07, 0.32 - 0.25 * max(0, u))
riser(T['atascado'] - 0.2, T['diecinueve'] - 0.02, 0.18, 'A3')
impact(T['diecinueve'] - 0.02, 0.95, 1.5)
for i2, nt in enumerate(('D6', 'A6', 'E6', 'A5')): bell(T['diecinueve'] + 0.02 + i2 * 0.07, nt, 0.06, -0.4 + 0.25 * i2, 3.5)  # hielo
drone(['D3', 'A3', 'E4'], T['diecinueve'], T['e9'] - 0.75, 0.07, 3000, att=0.02, rel=0.25)
# E9 · silencio dramático, luego reloj y subida hasta «60»
t = T['e9']; k = 0
while t < T['sesenta2'] - 0.1:
    tick(t, 0.14, (-0.5, 0.5)[k % 2], 2400); k += 1; t += 0.5
thump(T['e9'] - 0.01, 0.5)
drone(['D2', 'A2'], T['e9'], T['sesenta2'], 0.14, 600, att=0.4, rel=0.1)
riser(T['hoy'] - 0.2, T['sesenta2'] - 0.02, 0.3, 'D3')
impact(T['sesenta2'] - 0.03, 1.15, 1.4); bell(T['sesenta2'], 'A5', 0.1, 0.3); bell(T['sesenta2'] + 0.08, 'D6', 0.08, -0.3)
# E10 · resolución y logotipo
whoosh(T['e10'] - 0.4, 1.1, 0.26, up=False)
drone(['D2', 'A2', 'D3', 'F#3', 'A3', 'E4'], T['e10'] - 0.1, DUR + 0.6, 0.17, 1700, att=0.3, rel=1.6)
bell(T['exactamente'] + 0.45, 'A5', 0.09, 0.2); bell(T['exactamente'] + 0.55, 'D6', 0.07, -0.2); bell(T['exactamente'] + 0.7, 'F#6', 0.05, 0.4)
sub_hit(T['exactamente'] + 0.45, 0.5)

# ---------------------------------------------------------------- reverb y ducking con la voz
irn = int(SR * 2.8); ti = np.arange(irn) / SR
ir_l = rng.standard_normal(irn) * np.exp(-ti * 2.4); ir_r = rng.standard_normal(irn) * np.exp(-ti * 2.4)
ir_l = lp(ir_l, 6000); ir_r = lp(ir_r, 6000)
wetL = fftconvolve(L, ir_l)[:N] * 0.06; wetR = fftconvolve(R, ir_r)[:N] * 0.06
mL = L + wetL + DL; mR = R + wetR + DR
# silencio dramático antes de «Sin esa pausa»: la música desaparece y vuelve con la frase
tg = np.arange(N) / SR
gate = 1 - 0.96 * np.clip((tg - (T['e9'] - 0.75)) / 0.25, 0, 1) * np.clip((T['e9'] - 0.02 - tg) / 0.05, 0, 1)
mL *= gate; mR *= gate
voz, vsr = None, None
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', E + '/project/assets/audio/voz.wav', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
v = np.frombuffer(raw, np.float32).astype(np.float64)
env = np.zeros(N); w = int(0.04 * SR)
e = np.sqrt(np.convolve(v * v, np.ones(w) / w, 'same')); env[:len(e)] = e[:N]
env = env / (np.percentile(e[e > 1e-4], 90) + 1e-9)
env = np.clip(env, 0, 1)
a_att, a_rel = np.exp(-1 / (0.03 * SR)), np.exp(-1 / (0.35 * SR))  # seguidor rápido de ataque, lento de caída
sm = np.zeros(N); acc = 0.0
for i in range(0, N, 48):
    x = env[i]; c = a_att if x > acc else a_rel
    acc = x + (acc - x) * c ** 48; sm[i:i + 48] = acc
duck = 1 - 0.62 * sm          # ≈ −8 dB bajo la voz
mL *= duck; mR *= duck
out = np.stack([mL, mR], 1)[:int(SR * DUR)]
fade = int(SR * 0.6); out[-fade:] *= np.linspace(1, 0, fade)[:, None]
out /= np.abs(out).max() + 1e-9
wf.write(E + '/audio/_musica_raw.wav', SR, (out * 0.95 * 32767).astype(np.int16))
# música ~9,5 LU por debajo de la voz (−14 LUFS): la narración manda siempre
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', E + '/audio/_musica_raw.wav', '-af', 'loudnorm=I=-23.5:TP=-3:LRA=11', '-ar', str(SR), E + '/project/assets/audio/musica.wav'], check=True)
print('ok', DUR)
