# Banda sonora original generada por código (sin muestras externas) para MENTE Y MUNDO 006.
# Cinematográfica y oceánica en Mi menor: vaciado, descenso a la cuenca, pulso que crece con el Atlántico,
# subidas antes de cada relanzamiento, impactos en cada cifra y resolución mayor cuando el mar se llena.
# Se ducka con la envolvente real de la voz editada para que la narración quede siempre por encima.
import re, json, subprocess, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
import scipy.io.wavfile as wf
E = '/home/user/TITANES-AWA/episodes/episode-006'
SR = 48000
src = open(E + '/project/assets/escena.js').read()
blk = src[src.index('export const T = {'):src.index('};', src.index('export const T = {'))]
T = {k: float(v) for k, v in re.findall(r'(\w+): ([0-9.]+)', blk)}
T.setdefault('e1', 0.0)
DUR = T['end']; N = int(SR * DUR) + SR
rng = np.random.default_rng(6006)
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
def pulse(t0, t1, rate0, rate1, seq, vel=0.09, cut0=1400, cut1=3200):
    t = t0; i = 0
    while t < t1:
        u = (t - t0) / max(1e-6, t1 - t0)
        pluck(t, seq[i % len(seq)], vel * (0.8 + 0.4 * u), (-0.35, 0.35)[i % 2], 0.32, cut0 + (cut1 - cut0) * u); i += 1
        t += 1 / (rate0 + (rate1 - rate0) * u)
def kick(t0, vel=0.35): thump(t0, vel)
# E1 · gancho: impacto en el fotograma 0, el mar se vacía (barrido descendente)
impact(0.0, 0.8); drone(['E2', 'B2', 'E3'], 0.0, T['e2'] + 0.3, 0.16, 700, att=0.05)
whoosh(0.15, 2.6, 0.22, up=False, pan0=0.5, pan1=-0.5)
impact(T['casiSeco'] - 0.02, 1.0, 1.2); bell(T['casiSeco'], 'B5', 0.08, 0.3)
# E2 · vuelve a entrar por el oeste: barrido izquierda→derecha y subida hasta «2 años»
whoosh(T['e2'] - 0.2, 1.8, 0.3, up=True, pan0=-0.8, pan1=0.8)
riser(T['e2'] + 0.3, T['dos'] - 0.02, 0.2, 'E3')
impact(T['dos'] - 0.02, 0.9, 1.3); bell(T['dos'] + 0.45, 'G5', 0.08, -0.3); bell(T['dos'] + 0.55, 'B5', 0.07, 0.3)
# E3 · evaporación: pad abierto y burbujas que suben
drone(['C3', 'G3', 'B3', 'E4'], T['e3'] - 0.1, T['e4'] + 0.3, 0.12, 1900, att=0.3)
for k in range(14): pluck(T['e3'] + 0.2 + k * 0.22, ('E5', 'G5', 'B5', 'D6', 'E6')[k % 5], 0.045, -0.5 + 0.07 * k, 0.3, 4200)
thump(T['evap'] - 0.02, 0.35)
# E4 · se cierra Gibraltar: latido, golpe de la barrera y nivel que baja
drone(['E2', 'B2', 'G3'], T['e4'], T['e5'] - 0.2, 0.14, 800)
for k in range(8): kick(T['e4'] + k * 0.62, 0.32)
impact(10.25, 0.7, 0.8)
riser(10.6, T['mil'] - 0.02, 0.14, 'B3')
impact(T['mil'] - 0.02, 0.95, 1.2); bell(T['mil'], 'E5', 0.08)
# E5 · viaje al pasado
whoosh(T['e5'] - 0.5, 0.9, 0.32, up=False, pan0=0.6, pan1=-0.6)
impact(T['cinco'] - 0.02, 1.0, 1.0); drone(['C2', 'G2', 'C3', 'E3'], T['cinco'] - 0.03, T['e6'] + 0.3, 0.15, 1100, att=0.05)
bell(T['cinco'] + 0.1, 'G5', 0.08, -0.3); bell(T['cinco'] + 0.2, 'C6', 0.06, 0.3)
thump(T['paso'] - 0.02, 0.5)
# E6 · descenso a la cuenca seca: barrido grave descendente, golpes sub y «−2 km»
whoosh(T['e6'] - 0.3, 2.2, 0.26, up=False)
drone(['E1', 'B1', 'E2', 'G2'], T['e6'], T['e7'] - 0.3, 0.18, 500, att=0.4)
for k in range(5): sub_hit(T['e6'] + 0.4 + k * 0.55, 0.22, 60, 32, 0.8)
impact(T['dosKm'] - 0.02, 1.1, 0.9); bell(T['dosKm'] + 0.05, 'E5', 0.07, 0.3); bell(T['dosKm'] + 0.12, 'B4', 0.06, -0.3)
for k in range(6): tick(T['dosKm'] + 0.6 + k * 0.33, 0.08, (-0.5, 0.5)[k % 2], 2400)
# E7 · RELANZAMIENTO: subida y golpe; arranca el pulso que crecerá con el Atlántico
riser(T['e7'] - 1.3, T['e7'] - 0.02, 0.3, 'E3'); impact(T['e7'] - 0.02, 1.1, 1.4); whoosh(T['e7'] - 0.25, 0.8, 0.3)
drone(['E2', 'B2', 'E3', 'G3'], T['e7'], T['e10'] - 0.1, 0.14, 900, att=0.1)
pulse(T['e7'] + 0.3, T['e9'], 3.0, 4.0, ['E3', 'B3', 'G3', 'B3'], 0.08)
# E8 · miles de años: reloj acelerando
t = T['e8']; k = 0
while t < T['miles'] - 0.05:
    u = (t - T['e8']) / (T['miles'] - T['e8']); tick(t, 0.1 + 0.05 * u, (-0.3, 0.3)[k % 2], 2800 + 800 * u); k += 1; t += max(0.07, 0.3 - 0.23 * u)
impact(T['miles'] - 0.02, 0.85, 1.1)
# E9 · retroalimentación: el pulso se acelera y sube de registro
pulse(T['e9'], T['e10'] - 0.1, 4.0, 8.0, ['E3', 'B3', 'G3', 'B3', 'E4', 'B3', 'A3', 'G3'], 0.09)
for tm in (T['excavaba'], T['cuanto'], T['entraba']): kick(tm - 0.02, 0.4)
riser(T['entraba'] - 0.2, T['e10'] - 0.02, 0.32, 'E3')
# E10 · RELANZAMIENTO: el torrente, máxima energía
impact(T['e10'] - 0.02, 1.2, 1.4); whoosh(T['e10'] - 0.3, 1.0, 0.32)
drone(['E2', 'B2', 'E3', 'G3', 'B3'], T['e10'], T['e11'] + 0.2, 0.17, 1300, att=0.05)
pulse(T['e10'] + 0.05, T['e11'], 8.0, 8.0, ['E3', 'E4', 'B3', 'G3'], 0.1, 2600, 3600)
for k in range(9): kick(T['e10'] + k * 0.47, 0.42)
impact(T['cientos'] - 0.02, 1.0, 1.2)
n = hp(rng.standard_normal(int(SR * 4.0)), 200); add(lp(n, 900) * 0.05 * np.minimum(1, np.arange(len(n)) / SR / 0.3), T['e10'], 0)  # estruendo
# E11 · el mar sube 10 m al día
whoosh(T['e11'] - 0.3, 0.8, 0.26)
drone(['C2', 'G2', 'C3', 'E3'], T['e11'], T['e12'] + 0.1, 0.15, 1000)
pulse(T['e11'] + 0.1, T['e12'], 4.0, 4.0, ['C3', 'G3', 'E3', 'G3'], 0.075)
riser(T['diez'] - 1.4, T['diez'] - 0.02, 0.18, 'C3'); impact(T['diez'] - 0.02, 0.95, 1.2)
# E12 · un día: el sol cruza, 3 pisos
drone(['A1', 'E2', 'A2', 'C3'], T['e12'], T['e13'] - 0.2, 0.15, 900)
for k in range(10): tick(T['e12'] + k * 0.3, 0.1, -0.6 + 0.13 * k, 2600)
impact(T['tres'] - 0.02, 0.95, 1.1); bell(T['tres'], 'A5', 0.07)
riser(T['cada'], T['e13'] - 0.02, 0.3, 'E3')
# E13 · RELANZAMIENTO: Sicilia y la cascada de 1,5 km
impact(T['e13'] - 0.02, 1.15, 1.4); whoosh(T['e13'] - 0.25, 0.9, 0.3)
drone(['E2', 'B2', 'E3', 'G3'], T['e13'], T['kmMedio'] - 0.05, 0.15, 1000)
pulse(T['e13'] + 0.1, T['cascada'], 5.0, 7.0, ['E3', 'B3', 'G3', 'B3'], 0.08)
whoosh(T['sicilia'] - 0.3, 1.6, 0.3, up=False)
riser(T['cascada'] - 0.6, T['kmMedio'] - 0.02, 0.3, 'B2')
impact(T['kmMedio'] - 0.02, 1.25, 1.0)
n = rng.standard_normal(int(SR * 6.0)); add(bp(n, 120, 1600) * 0.07 * np.minimum(1, np.arange(len(n)) / SR / 0.2), T['kmMedio'], 0)  # rugido de la cascada
drone(['C2', 'G2', 'C3', 'E3', 'G3'], T['kmMedio'], T['e15'] + 0.2, 0.17, 1300, att=0.05)
# E14 · 4 torres Eiffel: cuatro golpes apilados
for k in range(4): kick(T['cuatro'] + k * 0.16, 0.38 + 0.04 * k); bell(T['cuatro'] + k * 0.16, ('C5', 'E5', 'G5', 'C6')[k], 0.06, -0.4 + 0.27 * k)
impact(T['cuatro'] - 0.02, 0.9, 1.0)
# E15 · la mayor inundación: el este se llena, resolución mayor y épica
whoosh(T['e15'] - 0.3, 1.2, 0.3, up=True)
drone(['C2', 'G2', 'C3', 'E3', 'G3', 'D4'], T['e15'], T['e16'] + 0.4, 0.2, 2200, att=0.6)
riser(T['e15'] + 0.5, T['tierra'] - 0.02, 0.2, 'C3'); impact(T['tierra'] - 0.02, 1.0, 1.3)
for i2, nt in enumerate(('C5', 'G5', 'E6', 'G6')): bell(T['tierra'] + i2 * 0.09, nt, 0.06, -0.4 + 0.27 * i2, 3.5)
# E16 · mar de postal y el corte: calma submarina, golpe en «2 km de sal»
drone(['A2', 'E3', 'A3', 'C4', 'E4'], T['e16'], T['e17'] + 0.2, 0.12, 1400, att=0.4)
whoosh(57.0, 0.7, 0.3, up=False)
impact(T['dosSal'] - 0.02, 1.0, 1.0); bell(T['dosSal'] + 0.05, 'E5', 0.07)
# E17 · lema y vuelta al principio
whoosh(T['e17'] - 0.35, 1.0, 0.26, up=True)
drone(['E2', 'B2', 'E3', 'G#3', 'B3', 'F#4'], T['e17'] - 0.05, DUR + 0.6, 0.17, 1700, att=0.3, rel=1.0)
bell(T['e17'] + 0.4, 'B5', 0.08, 0.2); bell(T['e17'] + 0.5, 'E6', 0.06, -0.2); bell(T['e17'] + 0.65, 'G#6', 0.05, 0.4)
sub_hit(T['e17'] + 0.4, 0.5)

# ---------------------------------------------------------------- reverb y ducking con la voz
irn = int(SR * 2.8); ti = np.arange(irn) / SR
ir_l = rng.standard_normal(irn) * np.exp(-ti * 2.4); ir_r = rng.standard_normal(irn) * np.exp(-ti * 2.4)
ir_l = lp(ir_l, 6000); ir_r = lp(ir_r, 6000)
wetL = fftconvolve(L, ir_l)[:N] * 0.06; wetR = fftconvolve(R, ir_r)[:N] * 0.06
mL = L + wetL + DL; mR = R + wetR + DR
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
fade = int(SR * 0.25); out[-fade:] *= np.linspace(1, 0, fade)[:, None]
out /= np.abs(out).max() + 1e-9
wf.write(E + '/audio/_musica_raw.wav', SR, (out * 0.95 * 32767).astype(np.int16))
# música ~8,5 LU por debajo de la voz (−14 LUFS): la narración manda siempre
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', E + '/audio/_musica_raw.wav', '-af', 'loudnorm=I=-22.5:TP=-3:LRA=11', '-ar', str(SR), E + '/project/assets/audio/musica.wav'], check=True)
print('ok', DUR)
