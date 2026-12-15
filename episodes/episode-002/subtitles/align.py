# Alineación palabra a palabra del guion oficial: tramos de voz reales (silencedetect) + reparto por sílabas.
import json, re, subprocess
E = '/home/user/TITANES-AWA/episodes/episode-002'
TEXT = ("Estas dos casillas son exactamente del mismo color. La A parece oscura. La B, clara. Pero en tu pantalla son idénticas. "
 "¿No te lo crees? Quitemos todo lo demás… ¿Lo ves? El mismo color. Ahora vuelve a mirar la escena. "
 "Aunque ya lo sabes… tu cerebro te sigue engañando. No es un fallo: tu cerebro no se limita a medir la luz que le llega, "
 "intenta adivinar el color real de las cosas. Y cuando ve una sombra, la descuenta. "
 "Una hoja blanca en sombra puede reflejar menos luz que una negra al sol… y aun así la ves blanca. "
 "Los científicos creen que este mismo truco dividió a internet en 2015, con un vestido. "
 "Último reto: en esta escena hay más casillas de ese mismo color. ¿Cuántas encuentras? Nada es exactamente como parece.")
words = TEXT.split()
SPOKEN = {'2015,': 'dos mil quince', 'A': 'a', 'B,': 'be'}
def syl(w):
    w = SPOKEN.get(w, w)
    w = re.sub(r'[^a-záéíóúüñ ]', '', w.lower())
    return max(1, sum(max(1, len(re.findall(r'[iuü]?[aeoáéíóú][iuy]?|[iu]+', x))) for x in w.split()))
S = [syl(w) for w in words]
out = subprocess.run(['ffmpeg','-i',E+'/audio/narracion_mateo_garcia.mp3','-af','silencedetect=n=-36dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
v = [float(x) for x in re.findall(r'silence_(?:start|end): ([0-9.]+)', out)]
segs=[]; prev=v[1]
for i in range(2,len(v)-1,2): segs.append((prev,v[i])); prev=v[i+1]
END = 51.88
if len(v) % 2 == 0: segs.append((prev, END))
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
print(len(res),'palabras')
