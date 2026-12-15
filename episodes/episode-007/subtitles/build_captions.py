# Subtítulos palabra a palabra (E2–E16): grupos de 1–4 palabras en y≈320–620; palabra activa con caja cian y texto azul noche,
# palabras ya dichas al 50 %, cifras en dorado. Escribe project/compositions/subtitulos.html y subtitles/episode-007.srt.
import json, re, math
E='/home/user/TITANES-AWA/episodes/episode-007'
W=[w for w in json.load(open(E+'/subtitles/words.json')) if w['start']>4.7]   # E1 sin subtítulos (gancho grande)
phr=[]; cur=[]
for w in W:
    cur.append(w)
    if re.search(r'[.,:…?]$',w['text']): phr.append(cur); cur=[]
if cur: phr.append(cur)
groups=[]
for p in phr:
    n=len(p); k=max(1,math.ceil(n/4)); sizes=[n//k+(1 if i<n%k else 0) for i in range(k)]
    i=0
    for sz in sizes: groups.append(p[i:i+sz]); i+=sz
m=[]
for g in groups:
    if m and len(g)==1 and len(m[-1])+1<=4 and g[0]['start']-m[-1][-1]['end']<0.35 and not re.search(r'[.…:]$',m[-1][-1]['text']): m[-1]=m[-1]+g
    else: m.append(g)
groups=m
for i in range(len(groups)-1):
    g=groups[i]
    if len(g)>1 and g[-1].get('num') and not re.search(r'[.,:…]$',g[-1]['text']) and len(groups[i+1])<4:
        groups[i+1]=[g[-1]]+groups[i+1]; groups[i]=g[:-1]
assert max(len(g) for g in groups)<=4
html=[]; js=[]; srt=[]
def ts(t): h=int(t//3600); mm=int(t%3600//60); s=t%60; return f'{h:02d}:{mm:02d}:{s:06.3f}'.replace('.',',')
for gi,g in enumerate(groups):
    g0=max(4.75,g[0]['start']-0.05)
    nxt=groups[gi+1][0]['start']-0.05 if gi+1<len(groups) else min(54.7,g[-1]['end']+0.6)
    g1=min(nxt, g[-1]['end']+0.6)
    spans=[]
    for wi,w in enumerate(g):
        num=w.get('num')
        spans.append(f'<span id="{w["id"]}" class="w{" n" if num else ""}">{w["text"]}</span>')
        t_on=w['start']; t_off=g[wi+1]['start'] if wi+1<len(g) else g1
        base='#E7A94B' if num else '#E9EEF4'
        js.append(f'tl.set("#{w["id"]}",{{backgroundColor:"rgba(32,200,232,1)",color:"#0B1220",opacity:1}},{t_on:.3f});')
        if t_off<g1-0.01: js.append(f'tl.set("#{w["id"]}",{{backgroundColor:"rgba(32,200,232,0)",color:"{base}",opacity:0.5}},{t_off:.3f});')
    html.append(f'    <div id="c{gi}" class="grp clip" data-start="{g0:.3f}" data-duration="{g1-g0:.3f}"><div class="t">'+' '.join(spans)+'</div></div>')
    js.append(f'tl.fromTo("#c{gi} .t",{{opacity:0,y:14}},{{opacity:1,y:0,duration:0.12,ease:"power2.out",immediateRender:false}},{g0:.3f});')
    srt.append(f'{gi+1}\n{ts(g0)} --> {ts(g1)}\n'+' '.join(w['text'] for w in g)+'\n')
CSS='''
    @font-face { font-family: "Inter"; font-weight: 800; src: url("assets/fonts/inter-latin-800-normal.woff2") format("woff2"); }
    @font-face { font-family: "Inter"; font-weight: 800; src: url("assets/fonts/inter-latin-ext-800-normal.woff2") format("woff2"); unicode-range: U+0100-024F; }
    #root { position: absolute; inset: 0; }
    .grp { position: absolute; left: 70px; width: 840px; top: 330px; height: 280px; display: flex; align-items: center; justify-content: center; overflow: visible; }
    .t { width: 840px; text-align: center; font-family: "Inter", sans-serif; font-weight: 800; font-size: 72px; line-height: 1.32; color: #E9EEF4;
         text-shadow: 0 0 26px rgba(11,18,32,.9), 0 3px 12px rgba(11,18,32,.9); }
    .w { display: inline-block; padding: 0 .14em; margin: 0 -.04em; border-radius: .2em; background-color: rgba(32,200,232,0); }
    .w.n { color: #E7A94B; }
'''
out=['<template>','  <style>'+CSS+'  </style>','  <div id="root" data-composition-id="subtitulos" data-width="1080" data-height="1920" data-layout-allow-overflow data-layout-allow-overlap>']+html+['  </div>','  <script>','    (function () {','    var tl = gsap.timeline({ paused: true });']+['    '+l for l in js]+['    window.__timelines = window.__timelines || {};','    window.__timelines["subtitulos"] = tl;','    })();','  </script>','</template>','']
open(E+'/project/compositions/subtitulos.html','w').write('\n'.join(out))
open(E+'/subtitles/episode-007.srt','w').write('\n'.join(srt))
print('grupos',len(groups))
for g in groups: print(f"{g[0]['start']:6.2f} "+' '.join(w['text'] for w in g))
