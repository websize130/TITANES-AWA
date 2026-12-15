# Alineación palabra a palabra: tramos de voz reales (silencedetect) + reparto por sílabas.
import json, re, subprocess
E = '/home/user/TITANES-AWA/episodes/animus-maduro'
TEXT = ("A veces te llaman maduro solo para que aguantes lo que otros no tendrían que soportar. Es una trampa elegante. "
 "Nadie te obliga a ceder: te suben a un pedestal, te dicen que eres el que entiende, el que no hace drama, el que ve más allá. "
 "Y sin darte cuenta, empiezas a tragar faltas de respeto, cambios de planes o cargas ajenas solo para mantener ese papel. "
 "Porque si te quejas o pones un límite, de repente parece que bajaste el nivel. Como si ser claro te hiciera menos maduro. "
 "Pero que entiendas el porqué de alguien no significa que tengas que pagar el precio de su desorden. "
 "Tu paz no es un premio que se gana aguantando más. "
 "Si esto te hizo clic por dentro, dale a Me gusta, compártelo con alguien que lo necesite y sígueme para más.")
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
if prev < 48.73: segs.append((prev, 48.73))
N=len(words); M=len(segs)
rate = sum(b-a for a,b in segs)/sum(S)
pref=[0]
for s in S: pref.append(pref[-1]+s)
punct=[bool(re.search(r'[.,:]$',w)) for w in words]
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
