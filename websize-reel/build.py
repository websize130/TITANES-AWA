#!/usr/bin/env python3
"""Genera index.html (HyperFrames) del reel WEB SIZE sincronizado con words.json."""
import json, re, sys, random

WORDS = json.load(open(sys.argv[1]))
OUT = sys.argv[2]
DUR = 63.77

# ---------------------------------------------------------------- iconos (24x24, trazo)
IC = {
 "search": '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.6-4.6"/>',
 "phone": '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
 "cal": '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
 "chat": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
 "brief": '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
 "clock": '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
 "check": '<path d="M20 6L9 17l-5-5"/>',
 "x": '<path d="M18 6L6 18M6 6l12 12"/>',
 "bolt": '<path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>',
 "eye": '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
 "store": '<path d="M3 9l1.5-5h15L21 9M3 9v11h18V9M3 9h18M9 20v-6h6v6"/>',
 "user": '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 "bookmark": '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
 "flag": '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
 "cart": '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
 "warn": '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
 "coffee": '<path d="M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 2v2M10 2v2M14 2v2"/>',
 "scissors": '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
 "wrench": '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z"/>',
 "heart": '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.8 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
 "pointer": '<path d="M9 11V5a2 2 0 0 1 4 0v5M13 10V9a2 2 0 0 1 4 0v3M17 11a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.3L4.2 15a2 2 0 0 1 3.3-2.3L9 15"/>',
 "arrow": '<path d="M5 12h14M13 5l7 7-7 7"/>',
 "globe": '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
}
FILLED = {
 "star": '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
 "pin": '<path d="M12 1.5C7.4 1.5 3.7 5.2 3.7 9.8c0 6.2 8.3 12.7 8.3 12.7s8.3-6.5 8.3-12.7c0-4.6-3.7-8.3-8.3-8.3z"/><circle cx="12" cy="9.8" r="3.2" fill="#fff"/>',
}

def icon(m):
    name, size = m.group(1), m.group(2) or "48"
    cls = m.group(3) or ""
    sw = "2.2"
    if name in FILLED:
        return f'<svg class="ic {cls}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="currentColor">{FILLED[name]}</svg>'
    return (f'<svg class="ic {cls}" width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" '
            f'stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{IC[name]}</svg>')

# ---------------------------------------------------------------- subtítulos
CHUNKS = [
 ("La mayoría|de los",4), ("negocios *locales*",2), ("*pierden* clientes",2), ("en *Google Maps*",3),
 ("por un *detalle*",3), ("que *nadie*|les explica",4),
 ("No es por|el *precio*",5), ("ni por las|*reseñas*",4),
 ("Es porque|cuando",3), ("alguien *busca*",2), ("un servicio",2), ("con *prisa*",2), ("en el *móvil*",3),
 ("compara|*2 o 3 fichas*",5), ("en *10 segundos*",3),
 ("Si entras",2), ("a una *página*",3), ("que *tarda*|en cargar",4), ("tiene el texto",3), ("*amontonado*",1),
 ("o te obliga",3), ("a *buscar*|el teléfono",4), ("por toda|la pantalla",4), ("*cierras*",1), ("y pasas",2),
 ("a la *siguiente*",3),
 ("Así funciona",2), ("el comportamiento|*real*",3), ("de quien|*compra*",3), ("desde el *móvil*",3),
 ("Otro *fallo*",2), ("muy *común*",2), ("es tener|una ficha",4), ("de *Google Maps*",3), ("bien *trabajada*",2),
 ("pero *sin*|información clara",4), ("de qué *haces*",3), ("cómo pedir *cita*",3), ("o cómo hablar",3),
 ("*rápido* contigo",2),
 ("Al cliente",2), ("le genera *duda*",3), ("y la duda",3), ("*mata*|la decisión",4), ("en ese mismo|*momento*",4),
 ("Lo que marca",3), ("la *diferencia*",2), ("en una|*web local*",4), ("es muy|*sencillo*",3),
 ("Que cargue|*rápido*",3), ("que se *entienda*",3), ("a los|*3 segundos*",4), ("qué *ofrece*",2),
 ("y que el|*contacto*",4), ("esté *visible*",2), ("sin tener|que *pensar*",4),
 ("*Guárdate*|este vídeo",3), ("si tienes|*negocio*",3), ("o gestionas uno",5), ("porque *mañana*",2),
 ("veremos cómo|*revisar*",3), ("una ficha de|*Google Maps*",5), ("en *2 minutos*",3), ("para *detectar*",2),
 ("estos *fallos*",2),
]
assert sum(n for _, n in CHUNKS) == len(WORDS), (sum(n for _, n in CHUNKS), len(WORDS))

caps = []
i = 0
for disp, n in CHUNKS:
    ws = WORDS[i:i + n]
    dwords = disp.replace("|", " ").split()
    kw_t = None
    for j, dw in enumerate(dwords):
        if dw.startswith("*"):
            kw_t = ws[j]["s"] if len(dwords) == n and j < n else ws[0]["s"]
            break
    caps.append({"disp": disp, "s": ws[0]["s"], "e": ws[-1]["e"], "kw": kw_t})
    i += n

for k, c in enumerate(caps):
    c["start"] = 0.0 if k == 0 else round(max(c["s"] - 0.06, caps[k - 1]["s"] + 0.2), 2)
for k, c in enumerate(caps):
    if k + 1 < len(caps):
        nxt = caps[k + 1]["start"]
        c["end"] = nxt if nxt - c["e"] < 0.55 else round(c["e"] + 0.45, 2)
    else:
        c["end"] = 63.6
    c["fade"] = (k + 1 == len(caps)) or (caps[k + 1]["start"] - c["e"] >= 0.55)

def cap_html(k, c):
    lines = c["disp"].split("|")
    plain = [l.replace("*", "") for l in lines]
    maxlen = max(len(l) for l in plain)
    fs = min(104, int(880 / (maxlen * 0.70)))
    def kw(l):
        return re.sub(r"\*([^*]+)\*", r'<span class="k">\1</span>', l)
    inner = "<br>".join(kw(l) for l in lines)
    dur = round(c["end"] - c["start"], 2)
    return (f'<div id="cap{k}" class="clip cap" data-start="{c["start"]}" data-duration="{dur}" '
            f'data-track-index="6"><div class="ci" style="font-size:{fs}px">{inner}</div></div>')

cap_js = []
for k, c in enumerate(caps):
    st = c["start"]
    if k == 0:
        cap_js.append(f'tl.fromTo("#cap0 .ci",{{opacity:1,scale:1.18,y:0}},{{opacity:1,scale:1,y:0,duration:.35,ease:"back.out(2)"}},0);')
    else:
        cap_js.append(f'tl.fromTo("#cap{k} .ci",{{opacity:0,y:28,scale:.84}},{{opacity:1,y:0,scale:1,duration:.17,ease:"back.out(2.4)"}},{st});')
    if "*" in c["disp"] and c["kw"] is not None:
        cap_js.append(f'tl.fromTo("#cap{k} .k",{{scale:1.08,y:-6}},{{scale:1,y:0,duration:.32,ease:"power2.out",immediateRender:false}},{max(st, c["kw"] - 0.02):.2f});')
    if c["fade"]:
        cap_js.append(f'tl.to("#cap{k} .ci",{{opacity:0,y:-14,duration:.14,ease:"power2.in"}},{c["end"] - 0.15:.2f});')

# ---------------------------------------------------------------- chip de sección
CHIPS = [(0, 5.9, "Negocios locales"), (5.9, 9.0, "El motivo real"), (9.0, 15.6, "10 segundos"),
         (15.6, 24.6, "Web lenta = cliente perdido"), (24.6, 28.9, "Cómo compra el cliente"),
         (28.9, 38.2, "Fallo nº 2"), (38.2, 43.3, "La duda"), (43.3, 54.3, "La solución"),
         (54.3, DUR, "Parte 2 · mañana")]
chip_html = "\n".join(
    f'<div id="chip{k}" class="clip chip" data-start="{a}" data-duration="{round(b - a, 2)}" data-track-index="7">'
    f'<div class="chipIn"><span class="dot"></span><b>WEB SIZE</b><span class="sep"></span>{t}</div></div>'
    for k, (a, b, t) in enumerate(CHIPS))
chip_js = "\n".join(
    f'tl.fromTo("#chip{k} .chipIn",{{opacity:0,y:-16,scale:.9}},{{opacity:1,y:0,scale:1,duration:.3,ease:"back.out(2)"}},{a + (0 if k == 0 else 0.02)});'
    for k, (a, b, t) in enumerate(CHIPS))

# ---------------------------------------------------------------- SFX
SFX = [
 (0.0, "thud", .30), (1.0, "pop", .25), (1.98, "whoosh", .22), (3.0, "whoosh", .25), (3.15, "pop", .22),
 (3.86, "tick", .35), (4.45, "pop", .22),
 (6.15, "whoosh", .25), (7.08, "thud", .35), (7.84, "thud", .35),
 (9.3, "whoosh", .25), (10.6, "tick", .25), (10.78, "tick", .25), (10.96, "tick", .25), (11.14, "tick", .25),
 (11.72, "tick", .35), (13.16, "pop", .22), (13.36, "pop", .22), (13.52, "pop", .22), (14.3, "tick", .3),
 (14.9, "tick", .3), (15.5, "tick", .3),
 (15.75, "whoosh", .25), (17.38, "tick", .3), (18.4, "thud", .25), (19.86, "whoosh", .18), (22.5, "buzz", .35),
 (22.6, "whoosh", .25), (23.1, "pop", .25),
 (24.85, "whoosh", .25), (25.38, "pop", .2), (25.84, "pop", .2), (26.2, "pop", .2), (27.32, "ding", .2),
 (29.2, "thud", .35), (30.6, "whoosh", .25), (32.24, "ding", .22), (33.12, "buzz", .3),
 (34.52, "pop", .22), (35.26, "pop", .22), (36.18, "pop", .22),
 (38.4, "whoosh", .25), (39.68, "pop", .25), (40.64, "thud", .4),
 (43.1, "rise", .28), (43.7, "ding", .22), (46.24, "ding", .22),
 (47.8, "whoosh", .25), (48.3, "pop", .2), (50.3, "ding", .18), (51.32, "pop", .22), (52.6, "ding", .22),
 (54.55, "whoosh", .25), (55.2, "pop", .25), (56.0, "pop", .2), (56.82, "pop", .2), (57.8, "whoosh", .25),
 (58.9, "whoosh", .2), (60.82, "tick", .35), (61.6, "pop", .22), (61.9, "pop", .22), (62.2, "pop", .22),
 (62.85, "ding", .25),
]
SDUR = {"whoosh": .55, "pop": .18, "tick": .05, "ding": .8, "thud": .35, "buzz": .3, "rise": .7}
sfx_html = "\n".join(
    f'<audio id="sfx{k}" class="clip" src="assets/sfx/{n}.wav" data-start="{t}" data-duration="{SDUR[n]}" '
    f'data-track-index="{3 + (k % 2)}" data-volume="{v}"></audio>'
    for k, (t, n, v) in enumerate(SFX))

# ---------------------------------------------------------------- partículas (semilla fija)
rnd = random.Random(42)
parts, part_js = [], []
for k in range(26):
    x, y, s = rnd.randint(20, 1060), rnd.randint(200, 1500), rnd.choice([4, 5, 6, 8, 10])
    o = round(rnd.uniform(.25, .7), 2)
    parts.append(f'<div id="pt{k}" class="pt" style="left:{x}px;top:{y}px;width:{s}px;height:{s}px;opacity:{o}"></div>')
    d = round(rnd.uniform(5, 9), 2)
    rep = int(DUR / d) + 1
    part_js.append(f'tl.fromTo("#pt{k}",{{y:0,x:0}},{{y:-{rnd.randint(140, 320)},x:{rnd.randint(-40, 40)},duration:{d},ease:"sine.inOut",yoyo:true,repeat:{rep}}},{round(rnd.uniform(0, 2), 2)});')

# ---------------------------------------------------------------- plantilla
T = open(sys.argv[3]).read()
T = T.replace("<!--CAPTIONS-->", "\n".join(cap_html(k, c) for k, c in enumerate(caps)))
T = T.replace("<!--CHIPS-->", chip_html).replace("<!--SFX-->", sfx_html).replace("<!--PARTICLES-->", "\n".join(parts))
T = T.replace("//CAPTION_JS", "\n".join(cap_js)).replace("//CHIP_JS", chip_js).replace("//PARTICLE_JS", "\n".join(part_js))
T = re.sub(r"\[\[(\w+)(?::(\d+))?(?::([\w-]+))?\]\]", icon, T)
T = T.replace("__DUR__", str(DUR))
open(OUT, "w").write(T)
for k, c in enumerate(caps):
    print(k, c["start"], c["end"], c["disp"])
