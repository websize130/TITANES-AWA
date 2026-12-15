# Subtítulos dinámicos: grupos de 1–3 palabras, palabra activa en rojo con golpe de escala.
import json, re, math
E='/home/user/TITANES-AWA/episodes/animus-rectificar'
W=json.load(open(E+'/subtitles/words.json'))
KEY={'Rectificar','hechos','debilidad.','orgullo','carácter','torcer.','equivocaron','rota','ego.','contradicción','silenciosa.','datos','ningún','aferras','perdiste.','ego','falló.','razón','trampa','limpio.','lucidez','frialdad','soltar','evidencia.','opinión','valor.','años','inútil.'}
Q0=[i for i,w in enumerate(W) if w['text']=='¿Tú'][0]
phr=[];cur=[]
for w in W:
    cur.append(w)
    if re.search(r'[.,:…?]$',w['text']): phr.append(cur); cur=[]
if cur: phr.append(cur)
groups=[]
for p in phr:
    n=len(p); k=max(1,math.ceil(n/3)); sizes=[n//k+(1 if i<n%k else 0) for i in range(k)]
    i=0
    for sz in sizes: groups.append(p[i:i+sz]); i+=sz
html=[];js=[];srt=[]
def ts(t): h=int(t//3600); m=int(t%3600//60); s=t%60; return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.',',')
for gi,g in enumerate(groups):
    g0=g[0]['start']-0.06 if gi else 0.0
    nxt=groups[gi+1][0]['start']-0.06 if gi+1<len(groups) else 64.5
    g1=min(nxt,g[-1]['end']+0.45) if gi+1<len(groups) else 64.5
    rot=[-2,1.5,-1,2,-1.5,1][gi%6]
    spans=[]
    for w in g:
        key=w['text'] in KEY
        spans.append(f'<span id="{w["id"]}" class="w{" k" if key else ""}">{w["text"].upper()}</span>')
        js.append(f'tl.set("#{w["id"]}",{{backgroundColor:"#d3202a"}},{w["start"]:.3f});')
        if int(w['id'][1:])<Q0: js.append(f'tl.set("#{w["id"]}",{{backgroundColor:"rgba(211,32,42,0)"{",color:\"#e8312f\"" if key else ""}}},{max(w["end"],w["start"]+0.14):.3f});')
        js.append(f'tl.fromTo("#{w["id"]}",{{scale:1}},{{scale:1.14,duration:0.07,yoyo:true,repeat:1,ease:"power2.out",immediateRender:false}},{w["start"]:.3f});')
    html.append(f'    <div id="c{gi}" class="grp clip{" q" if int(g[0]["id"][1:])>=Q0 else ""}" data-start="{g0:.3f}" data-duration="{g1-g0:.3f}"><div class="t" style="transform:rotate({rot}deg)">'+' '.join(spans)+'</div></div>')
    js.append(f'tl.fromTo("#c{gi} .t",{{opacity:0,scale:0.82,y:18}},{{opacity:1,scale:1,y:0,duration:0.16,ease:"back.out(2.2)",immediateRender:false}},{g0:.3f});')
    js.append(f'tl.to("#c{gi} .t",{{opacity:0,duration:0.08}},{g1-0.08:.3f});')
    srt.append(f'{gi+1}\n{ts(g0)} --> {ts(g1)}\n'+' '.join(w['text'] for w in g)+'\n')
CSS='''
    @font-face { font-family: "Anton"; src: url("assets/fonts/anton-latin-400-normal.woff2") format("woff2"); }
    @font-face { font-family: "Anton"; src: url("assets/fonts/anton-latin-ext-400-normal.woff2") format("woff2"); unicode-range: U+0100-024F; }
    #root { position: absolute; inset: 0; }
    .grp { position: absolute; left: 120px; width: 660px; top: 1050px; height: 186px; display: flex; align-items: center; justify-content: center; }
    .t { width: 660px; text-align: center; font-family: "Anton", sans-serif; font-size: 78px; line-height: 1.16; letter-spacing: .01em; color: #f2e6d0;
         -webkit-text-stroke: 10px #17110d; paint-order: stroke fill; text-shadow: 0 8px 0 rgba(23,17,13,.55), 0 10px 24px rgba(0,0,0,.45); }
    .q .t { font-size: 88px; color: #fbf3e4; }
    .w { display: inline-block; transform-origin: 50% 60%; margin: 0 .03em; padding: .02em .16em .04em; border-radius: 8px; background-color: rgba(211,32,42,0); }
'''
out=['<template>','  <style>'+CSS+'  </style>','  <div id="root" data-composition-id="subtitulos" data-width="1080" data-height="1920" data-layout-allow-overflow data-layout-allow-overlap>']+html+['  </div>','  <script>','    (function () {','    var tl = gsap.timeline({ paused: true });']+['    '+l for l in js]+['    window.__timelines = window.__timelines || {};','    window.__timelines["subtitulos"] = tl;','    })();','  </script>','</template>','']
open(E+'/project/compositions/subtitulos.html','w').write('\n'.join(out))
open(E+'/subtitles/animus-rectificar.srt','w').write('\n'.join(srt))
print('grupos',len(groups))
