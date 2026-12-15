# Edición de la voz (copia; el original no se toca): pausas ajustadas, tempo +4 %, EQ de presencia,
# compresión suave y loudness. Escribe también el mapa de tiempos original → editado.
import json, re, subprocess, numpy as np
E = '/home/user/TITANES-AWA/episodes/episode-005'
SRC = E + '/audio/narracion_mateo_garcia.mp3'
SR = 48000; TEMPO = 1.04; PAD = 0.06
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', SRC, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.float32).astype(np.float64)
out = subprocess.run(['ffmpeg', '-i', SRC, '-af', 'silencedetect=n=-36dB:d=0.12', '-f', 'null', '-'], capture_output=True, text=True).stderr
v = [float(t) for t in re.findall(r'silence_(?:start|end): ([0-9.]+)', out)]
segs = [(0.0, v[0])] if v[0] > 0.05 else []
prev = v[1]
for i in range(2, len(v) - 1, 2): segs.append((prev, v[i])); prev = v[i + 1]
if prev < len(x) / SR - 0.05: segs.append((prev, len(x) / SR))
segs = [s for s in segs if s[1] - s[0] > 0.12]
# arranque inmediato; pausas: coma 0,16 s · punto 0,30 s · giros dramáticos más largos
GAP = {}
for i, (a, b) in enumerate(segs):
    print(i, round(a, 2), round(b, 2))
# índice del tramo que EMPIEZA tras la pausa → duración de la pausa
FIRST = segs[0][0]
def gap_for(k):  # k = índice del tramo siguiente
    a = segs[k][0]
    if abs(a - 16.61) < 0.3: return 0.55   # «Pero hace unos dos mil millones…» (el giro)
    if abs(a - 39.30) < 0.3: return 0.70   # «Sin esa pausa…» (silencio dramático)
    if abs(a - 43.28) < 0.3: return 0.50   # «Nada es exactamente como parece.»
    if abs(a - 28.55) < 0.3: return 0.38   # cambio a la metáfora del columpio
    prevb = segs[k - 1][1]
    return 0.30 if (a - prevb) > 0.55 else 0.16
pieces = []; mapping = []; tnew = 0.04
for k, (a, b) in enumerate(segs):
    a0 = max(0, a - PAD); b0 = min(len(x) / SR, b + PAD)
    if k > 0: tnew += max(0.0, gap_for(k) - 2 * PAD)
    seg = x[int(a0 * SR):int(b0 * SR)].copy()
    f = int(0.012 * SR); seg[:f] *= np.linspace(0, 1, f); seg[-f:] *= np.linspace(1, 0, f)
    mapping.append([a0, b0, tnew])
    pieces.append((tnew, seg)); tnew += len(seg) / SR
total = tnew + 0.08
y = np.zeros(int(total * SR) + 1)
for t0, seg in pieces: i = int(t0 * SR); y[i:i + len(seg)] += seg
tmp = E + '/audio/_voz_cortada.wav'
import scipy.io.wavfile as wf
wf.write(tmp, SR, (y * 32767).clip(-32767, 32767).astype(np.int16))
chain = ('highpass=f=75,lowpass=f=15500,'
         'equalizer=f=220:t=q:w=1.2:g=-1.5,equalizer=f=3400:t=q:w=1.4:g=2.5,equalizer=f=8500:t=q:w=1.5:g=1.2,'
         'acompressor=threshold=0.09:ratio=3:attack=6:release=90:makeup=1.6,'
         f'atempo={TEMPO},loudnorm=I=-14:TP=-1.5:LRA=7')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', chain, '-ar', str(SR), '-ac', '1', E + '/project/assets/audio/voz.wav'], check=True)
# mapa: tiempo original → editado (después del tempo)
json.dump({'tempo': TEMPO, 'segments': [[a, b, s / TEMPO] for a, b, s in mapping], 'duration': total / TEMPO}, open(E + '/audio/mapa_tiempos.json', 'w'), indent=1)
d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', E + '/project/assets/audio/voz.wav'], capture_output=True, text=True).stdout)
print('original', round(len(x) / SR, 2), 's → editado', round(d, 2), 's')
