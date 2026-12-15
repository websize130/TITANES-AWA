# Alineación palabra a palabra con el guion oficial: tramos de voz reales (silencedetect) + reparto por sílabas.
# Tokens "hablado=mostrado"; "hablado=" funde la palabra con la anterior (p. ej. «cinco millones y medio» -> «5,5 millones»).
import json, re, subprocess, sys
E = '/home/user/TITANES-AWA/episodes/episode-010'
SCRIPT = """Imagina que tu madre entra en casa… y sabes que no es ella.
Tiene su cara y su ropa… pero es una impostora.=impostora
Esto existe. Se llama delirio de Capgras,=Capgras y es muy poco frecuente.
El cerebro reconoce la cara perfectamente.
Al ver a alguien que quieres, tu cuerpo reacciona: hasta sudas un poco, sin notarlo.
Según los investigadores, en estas personas esa señal no llega.
La cara encaja, pero no se siente nada.
Así que el cerebro concluye: es una impostora.=impostora
Pero lo más inquietante llegó con una llamada.
Un paciente decía que sus padres eran impostores… pero solo al verlos.
Por teléfono, eran ellos.
La voz sí despertaba la emoción.
La cara, no.
Imagina mirar a quien más quieres… y no sentir nada.
Mándaselo a alguien a quien reconocerías en cualquier parte.
Y síguenos, porque nada es exactamente como parece."""
NUM = set()
toks = SCRIPT.split()
spoken = [t.split('=')[0] for t in toks]
def syl(w):
    w = re.sub(r'[^a-záéíóúüñ]', '', w.lower())
    return max(1, len(re.findall(r'[iuü]?[aeoáéíóú][iuy]?|[iu]+', w)))
S = [syl(w) for w in spoken]
SRC = E+'/audio/narracion_valentin_garcia.mp3'
END = float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',SRC],capture_output=True,text=True).stdout) - 0.05
out = subprocess.run(['ffmpeg','-i',SRC,'-af','silencedetect=n=-36dB:d=0.12','-f','null','-'],capture_output=True,text=True).stderr
v = [float(x) for x in re.findall(r'silence_(?:start|end): ([0-9.]+)', out)]
segs=[]
if v[0] > 0.05: segs.append((0.0, v[0]))
prev=v[1]
for i in range(2,len(v)-1,2): segs.append((prev,v[i])); prev=v[i+1]
if prev < END: segs.append((prev, END if len(v)%2==0 else v[-1]))
segs=[g for g in segs if g[1]-g[0]>0.12]
N=len(spoken); M=len(segs)
rate = sum(b-a for a,b in segs)/sum(S)
pref=[0]
for s in S: pref.append(pref[-1]+s)
punct=[bool(re.search(r'[.,:?…]$',w)) for w in spoken]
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
res=[]; sent=0
for (a,b),k,i in parts:
    tot=pref[i]-pref[k]; t=a
    print(f'{a:6.2f}-{b:6.2f}  '+' '.join(spoken[k:i]))
    for w in range(k,i):
        dur=(b-a)*S[w]/tot; tk=toks[w]
        if '=' in tk:
            sp,disp=tk.split('=')
            core=re.sub(r'[.,:?…]$','',sp); tail=sp[len(core):]
            if disp=='' or disp=='.':        # se funde con la anterior
                res[-1]['end']=round(t+dur,3); res[-1]['text']+=tail; t+=dur; continue
            txt=disp.replace('_',' ')+tail; num=True
        else:
            txt=tk; num=False
        res.append({'id':f'w{len(res)}','text':txt,'start':round(t,3),'end':round(t+dur,3),'num':num,'sent':sent})
        if re.search(r'[.…]$',txt) and not txt.endswith('casa…') and not txt.endswith('ropa…') and not txt.endswith('impostores…') and not txt.endswith('quieres…'): sent+=1
        t+=dur
json.dump(res,open(E+'/subtitles/words.json','w'),ensure_ascii=False,indent=1)
print(len(res),'palabras'); print(' '.join(f"{r['text']}@{r['start']:.2f}" for r in res))
