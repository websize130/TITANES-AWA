import json, re, math
E='/home/user/TITANES-AWA/episodes/episode-005'
W=[w for w in json.load(open(E+'/subtitles/words.json')) if w['start']>2.5]  # E1 sin subtítulos: el gancho grande los sustituye

def key(t): return re.sub(r'[^\wáéíóúñü.]','',t.lower()).strip('.')
phr=[]; cur=[]
for w in W:
    cur.append(w)
    if re.search(r'[.,:…?]$',w['text']): phr.append(cur); cur=[]
if cur: phr.append(cur)
groups=[]
for p in phr:
    n=len(p); k=max(1,math.ceil(n/3)); sizes=[n//k+(1 if i<n%k else 0) for i in range(k)]
    i=0
    for sz in sizes: groups.append(p[i:i+sz]); i+=sz
# fusionar grupos de 1 palabra con el vecino si queda <=3
m=[]
for g in groups:
    if m and (len(g)==1 or len(m[-1])==1) and len(m[-1])+len(g)<=3 and g[0]['start']-m[-1][-1]['end']<0.5: m[-1]=m[-1]+g
    else: m.append(g)
groups=m
html=[]; js=[]; srt=[]
def ts(t): h=int(t//3600); mm=int(t%3600//60); s=t%60; return f'{h:02d}:{mm:02d}:{s:06.3f}'.replace('.',',')
for gi,g in enumerate(groups):
    g0=max(0.05,g[0]['start']-0.06)
    nxt=groups[gi+1][0]['start']-0.06 if gi+1<len(groups) else g[-1]['end']+0.4
    g1=min(nxt, g[-1]['end']+0.45)
    spans=[]
    for w in g:
        gold=w.get('num') or w['text']=='19,5' or (w['text'].startswith('millones') and gi>=0 and any(x.get('num') for x in g) )
        cls='w g' if gold else 'w'
        spans.append(f'<span id="{w["id"]}" class="{cls}">{w["text"]}</span>')
        if not gold:
            js.append(f'tl.set("#{w["id"]}",{{color:"#20C8E8"}},{w["start"]:.3f});tl.set("#{w["id"]}",{{color:"#E9EEF4"}},{max(w["end"],w["start"]+0.12):.3f});')
        js.append(f'tl.fromTo("#{w["id"]}",{{scale:1}},{{scale:1.08,duration:0.08,yoyo:true,repeat:1,ease:"power2.out",immediateRender:false}},{w["start"]:.3f});')
    html.append(f'    <div id="c{gi}" class="grp clip" data-start="{g0:.3f}" data-duration="{g1-g0:.3f}"><div class="t">'+' '.join(spans)+'</div></div>')
    js.append(f'tl.fromTo("#c{gi} .t",{{opacity:0,y:12}},{{opacity:1,y:0,duration:0.12,ease:"power2.out",immediateRender:false}},{g0:.3f});')
    js.append(f'tl.to("#c{gi} .t",{{opacity:0,duration:0.08,ease:"power2.in"}},{g1-0.08:.3f});')
    srt.append(f'{gi+1}\n{ts(g0)} --> {ts(g1)}\n'+' '.join(w['text'] for w in g)+'\n')
CSS='''
    @font-face { font-family: "Inter"; font-weight: 800; src: url("assets/fonts/inter-latin-800-normal.woff2") format("woff2"); }
    @font-face { font-family: "Inter"; font-weight: 800; src: url("assets/fonts/inter-latin-ext-800-normal.woff2") format("woff2"); unicode-range: U+0100-024F; }
    #root { position: absolute; inset: 0; }
    .grp { position: absolute; left: 80px; width: 780px; top: 1300px; height: 190px; display: flex; align-items: flex-end; justify-content: center; overflow: visible; }
    .t { width: 780px; text-align: center; font-family: "Inter", sans-serif; font-weight: 800; font-size: 66px; line-height: 1.12; color: #E9EEF4;
         text-shadow: 0 0 28px rgba(11,18,32,.95), 0 3px 14px rgba(11,18,32,.95), 0 1px 3px rgba(11,18,32,1); }
    .w { display: inline-block; }
    .w.g { color: #E7A94B; text-shadow: 0 0 28px rgba(11,18,32,.95), 0 0 16px rgba(231,169,75,.35), 0 3px 14px rgba(11,18,32,.95); }
'''
out=['<template>','  <style>'+CSS+'  </style>','  <div id="root" data-composition-id="subtitulos" data-width="1080" data-height="1920" data-layout-allow-overflow data-layout-allow-overlap>']+html+['  </div>','  <script>','    (function () {','    var tl = gsap.timeline({ paused: true });']+['    '+l for l in js]+['    window.__timelines = window.__timelines || {};','    window.__timelines["subtitulos"] = tl;','    })();','  </script>','</template>','']
open(E+'/project/compositions/subtitulos.html','w').write('\n'.join(out))
open(E+'/subtitles/episode-005.srt','w').write('\n'.join(srt))
print('grupos',len(groups),'tamaños',sorted(set(len(g) for g in groups)))
for g in groups: print(f"{g[0]['start']:6.2f} "+' '.join(w['text'] for w in g))
