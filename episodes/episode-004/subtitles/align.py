# Alineación palabra a palabra del guion oficial: tramos de voz reales (silencedetect) + reparto por sílabas.
import json, re, subprocess
E = '/home/user/TITANES-AWA/episodes/episode-004'
TEXT = ("Nunca has visto tus ojos moverse en un espejo. Y no es casualidad. Mira tu ojo izquierdo y luego el derecho: "
 "se mueven… pero tú no lo ves. Y lo más raro: con la cámara frontal del móvil, también se ve. "
 "Cada vez que tus ojos saltan, pueden girar hasta 700 grados por segundo. Y durante esa fracción de segundo, "
 "tu cerebro bloquea la visión. Si no, lo verías todo borroso. Lo hace unas 3 veces por segundo. Más de 100.000 veces al día. "
 "Y el corte empieza antes de que el ojo se mueva. Pero entonces, ¿por qué no notas esos huecos? "
 "Porque tu cerebro los tapa estirando lo que ve justo después. Por eso, cuando miras de golpe un reloj de agujas, "
 "el primer segundo parece durar más que los demás. ¿Y la cámara? Muestra la imagen con un pequeño retraso. "
 "Cuando tu movimiento llega a la pantalla, tu cerebro ya ha vuelto a ver. "
 "Pruébalo en cuanto acabe el vídeo: el espejo, la cámara… y el reloj. Nada es exactamente como parece.")
words = TEXT.split()
SPOKEN = {'700': 'setecientos', '3': 'tres', '100.000': 'cien mil'}
def syl(w):
    w = SPOKEN.get(w, w)
    w = re.sub(r'[^a-záéíóúüñ ]', '', w.lower())
    return max(1, sum(max(1, len(re.findall(r'[iuü]?[aeoáéíóú][iuy]?|[iu]+', x))) for x in w.split()))
S = [syl(w) for w in words]
out = subprocess.run(['ffmpeg','-i',E+'/audio/narracion.mp3','-af','silencedetect=n=-36dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
ev = [(m.group(1), float(m.group(2))) for m in re.finditer(r'silence_(start|end): ([0-9.]+)', out)]
DUR = 66.048
segs=[]; cur = 0.0  # la voz empieza en 0 salvo que haya silencio inicial
for kind, t in ev:
    if kind == 'start':
        if cur is not None and t - cur > 0.05: segs.append((cur, t))
        cur = None
    else: cur = t
if cur is not None and DUR - cur > 0.1: segs.append((cur, DUR))
N=len(words); M=len(segs)
rate = sum(b-a for a,b in segs)/sum(S)
pref=[0]
for s in S: pref.append(pref[-1]+s)
punct=[bool(re.search(r'[.,:…?]$',w)) for w in words]
INF=1e18
dp=[[INF]*(N+1) for _ in range(M+1)]; bk=[[0]*(N+1) for _ in range(M+1)]
dp[0][0]=0
for j in range(1,M+1):
    d=segs[j-1][1]-segs[j-1][0]
    for i in range(1,N+1):
        for k in range(j-1,i):
            if dp[j-1][k]>=INF: continue
            exp=(pref[i]-pref[k])*rate
            c=((d-exp)/max(0.4,d))**2 + (0 if (punct[i-1] or i==N) else 0.6)
            if dp[j-1][k]+c<dp[j][i]: dp[j][i]=dp[j-1][k]+c; bk[j][i]=k
i=N; parts=[]
for j in range(M,0,-1):
    k=bk[j][i]; parts.append((segs[j-1],k,i)); i=k
parts.reverse()
res=[]
for (a,b),k,i in parts:
    tot=pref[i]-pref[k]; t=a
    for w in range(k,i):
        dur=(b-a)*S[w]/tot
        res.append({'id':f'w{w}','text':words[w],'start':round(t,3),'end':round(t+dur,3)}); t+=dur
    print(f'{a:6.2f}-{b:6.2f}  '+' '.join(words[k:i]))
json.dump(res,open(E+'/subtitles/words.json','w'),ensure_ascii=False,indent=1)
print(len(res),'palabras', 'segs', M)
