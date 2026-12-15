# Alineación palabra a palabra: tramos de voz reales (silencedetect) + reparto por sílabas habladas.
import json, re, subprocess
E = '/home/user/TITANES-AWA/episodes/episode-005'
SPOKEN = ("Tu día debería durar más de sesenta horas. Y si no es así, es gracias al Sol. "
 "Cuando se formó la Luna, un día en la Tierra duraba menos de diez horas. "
 "La Luna frena el giro del planeta, y los días se alargan poco a poco. "
 "Pero hace unos dos_mil millones de años, el Sol empezó a empujar con fuerza en sentido contrario. "
 "Su calor formaba dos enormes bultos en la atmósfera, y su gravedad tiraba de ellos. "
 "Como empujar un columpio justo a tiempo: ese tirón compensó el freno de la Luna. "
 "Durante más de mil millones de años, el día se quedó atascado en diecinueve horas y media. "
 "Sin esa pausa, hoy tu día duraría más de sesenta horas. Nada es exactamente como parece.")
DISPLAY = {'sesenta': '60', 'diez': '10', 'dos_mil': '2.000', 'mil': '1.000', 'diecinueve': '19,5'}
words = SPOKEN.split()
def syl(w):
    w = re.sub(r'[^a-záéíóúüñ]', '', w.lower())
    return max(1, len(re.findall(r'[iuü]?[aeoáéíóú][iuy]?|[iu]+', w)))
S = [syl(w) for w in words]
import sys
SRC = sys.argv[1] if len(sys.argv) > 1 else E+'/audio/narracion_mateo_garcia.mp3'
END = float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',SRC],capture_output=True,text=True).stdout) - 0.05
out = subprocess.run(['ffmpeg','-i',SRC,'-af','silencedetect=n=-36dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
v = [float(x) for x in re.findall(r'silence_(?:start|end): ([0-9.]+)', out)]
segs=[]
if v and v[0] > 0.05: segs.append((0.0, v[0]))
prev=v[1]
for i in range(2,len(v)-1,2): segs.append((prev,v[i])); prev=v[i+1]
if len(v)%2==1: pass
if prev < END: segs.append((prev, min(END, v[-1] if len(v)%2==0 and v[-1]>prev else END)))
segs=[g for g in segs if g[1]-g[0]>0.12]
print(segs)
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
        raw=words[w]; core=re.sub(r'[.,:?]$','',raw); tail=raw[len(core):]
        txt=DISPLAY.get(core,core)+tail
        res.append({'id':f'w{w}','text':txt,'start':round(t,3),'end':round(t+dur,3),'num':core in DISPLAY}); t+=dur
    print(f'{a:6.2f}-{b:6.2f}  '+' '.join(words[k:i]))
# "diecinueve horas y media" -> "19,5 horas" (se muestra junto: y media se integra en la cifra)
json.dump(res,open(E+'/subtitles/words.json','w'),ensure_ascii=False,indent=1)
print(len(res),'palabras')
# «diecinueve horas y media» se escribe «19,5 horas.»: «y media» se funde en «horas.»
i = next(k for k, r in enumerate(res) if r['text'] == '19,5')
res[i+1]['end'] = res[i+3]['end']; res[i+1]['text'] = 'horas.'
del res[i+2:i+4]
json.dump(res,open(E+'/subtitles/words.json','w'),ensure_ascii=False,indent=1)
print(' '.join(f"{r['text']}@{r['start']:.2f}" for r in res))
