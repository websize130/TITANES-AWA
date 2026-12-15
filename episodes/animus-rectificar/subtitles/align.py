# Alineación palabra a palabra: tramos de voz reales (silencedetect) + reparto por sílabas.
import json, re, subprocess
E = '/home/user/TITANES-AWA/episodes/animus-rectificar'
TEXT = ("Rectificar cuando cambian los hechos no es debilidad. Seguir defendiendo un error por orgullo sí lo es. "
 "La mayoría confunde tener carácter con no dar nunca el brazo a torcer. "
 "Les cuesta tanto admitir que se equivocaron que prefieren estirar una idea rota antes que soltar su ego. "
 "Es una contradicción silenciosa. "
 "Alguien te demuestra con datos que el camino no lleva a ningún lado y, en vez de ajustar el rumbo, te aferras más fuerte para no sentir que perdiste. "
 "El ego odia admitir que falló. Prefiere tener razón en una trampa que cambiar de postura y avanzar limpio. "
 "Pero la lucidez no consiste en no equivocarte nunca. Consiste en tener la frialdad de soltar lo que ya no sirve cuando la realidad te pone delante otra evidencia. "
 "Cambiar de opinión cuando tienes información nueva no te resta valor. Te ahorra años cargando con un peso inútil. "
 "¿Tú has defendido alguna vez una idea solo por no darle la razón a otro, o has sabido soltar a tiempo?")
words = TEXT.split()
def syl(w):
    w = re.sub(r'[^a-záéíóúüñ]', '', w.lower())
    n = len(re.findall(r'[iuü]?[aeoáéíóú][iuy]?|[iu]+', w))  # grupos vocálicos ≈ sílabas
    return max(1, n)
S = [syl(w) for w in words]
out = subprocess.run(['ffmpeg','-i',E+'/audio/voz_original.mp3','-af','silencedetect=n=-36dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
v = [float(x) for x in re.findall(r'silence_(?:start|end): ([0-9.]+)', out)]
segs=[]; prev=v[1]
for i in range(2,len(v)-1,2): segs.append((prev,v[i])); prev=v[i+1]
if prev < 61.35: segs.append((prev, 61.35))
segs=[g for g in segs if g[1]-g[0]>0.12]
N=len(words); M=len(segs)
rate = sum(b-a for a,b in segs)/sum(S)
pref=[0]
for s in S: pref.append(pref[-1]+s)
punct=[bool(re.search(r'[.,:?]$',w)) for w in words]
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
print(len(res),'palabras')
# pausa marcada antes de la pregunta final: la segunda parte de la voz se coloca 0,9 s más tarde
SPLIT, PAUSE = 55.33, 0.9
for r in res:
    if r['start'] > SPLIT: r['start'] = round(r['start'] + PAUSE, 3); r['end'] = round(r['end'] + PAUSE, 3)
json.dump(res,open(E+'/subtitles/words.json','w'),ensure_ascii=False,indent=1)
