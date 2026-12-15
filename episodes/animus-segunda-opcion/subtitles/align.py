# Alineación palabra a palabra: tramos de voz reales (silencedetect) + reparto por sílabas.
import json, re, subprocess
E = '/home/user/TITANES-AWA/episodes/animus-segunda-opcion'
TEXT = ("A veces no aguantas por amor. Aguantas por miedo a que el silencio de estar solo te pese más. "
 "Cuando te acostumbras a ser segunda opción, te convences de que un poco es mejor que nada. "
 "Respondes rápido. Haces hueco y esperas, aunque te dejen en visto horas o aparezcan solo cuando no tienen otro plan. "
 "El truco mental es peligroso. Te dices que es solo una mala racha, pero en el fondo sabes que estás midiendo tus palabras para no perder lo poco que te dan. "
 "Y duele admitirlo. Pero muchas veces no te aferras a esa persona. Te aferras a la idea de no estar vacío. "
 "Soltar a quien te tiene de reserva da vértigo el primer día. Vivir encogiéndote para encajar en su agenda te va apagando todos los días. "
 "El lugar donde tienes que mendigar atención nunca fue tu sitio. "
 "Si esto te tocó por dentro, dale a Me gusta. Compártelo con alguien que lo necesite y sígueme para más.")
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
if prev < 56.6: segs.append((prev, 56.6))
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
