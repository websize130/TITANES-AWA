// animus spectrum · "Rectificar" — cartón recortado y papel kraft, determinista.
// Todo se dibuja con SVG generado por código. renderAt(t) solo depende de t (sin rAF, sin azar sin semilla).
const NS = 'http://www.w3.org/2000/svg';
const W = 1080, H = 1920;
const K = { kraft: '#a67b4f', kraftL: '#c49a6c', kraftD: '#7a5636', board: '#4a3322', deep: '#2a1d14', black: '#191411', cream: '#eadbc2', ink: '#17110d', red: '#d3202a', wood: '#d4b27a' };
// tiempos reales de la voz (alineados con los silencios del audio)
const T = {
  hechos: 1.96, debilidad: 2.61,
  c1: 3.9, defendiendo: 4.44, error: 5.28, orgullo: 5.79, sies: 6.29,
  c2: 7.4, confunde: 8.33, caracter: 9.09, nunca: 10.01, brazo: 10.46, torcer: 10.92,
  c3: 11.9, admitir: 12.85, equivocaron: 13.58, estirar: 14.88, idea: 15.61, rota: 16.04, soltar: 16.77, ego: 17.20,
  c4: 18.1, contradiccion: 18.75, silenciosa: 19.37,
  c5: 20.9, demuestra: 21.62, datos: 22.16, camino: 22.70, ningun: 23.64, ajustar: 25.51, rumbo: 26.20, aferras: 27.23, fuerte: 27.92, perdiste: 29.30,
  c6: 30.5, ego2: 30.88, odia: 31.19, fallo: 32.13, razon: 33.93, trampa: 34.73, cambiar: 35.21, avanzar: 36.33, limpio: 36.80,
  c7: 37.9, lucidez: 38.54, consiste: 41.40, frialdad: 42.47, soltar2: 42.93, sirve: 43.85, realidad: 44.62, evidencia: 46.46,
  c8: 47.6, opinion: 48.31, informacion: 49.43, valor: 51.39, ahorra: 52.61, anos: 53.08, peso: 54.18, inutil: 54.50,
  pausa: 55.25, c9: 56.45, defendido: 56.88, idea2: 58.27, razon2: 59.67, o: 60.84, soltar3: 61.55, tiempo: 61.97, end: 64.6,
};
const CUTS = [T.c1, T.c2, T.c3, T.c4, T.c5, T.c6, T.c7, T.c8];

// ---------------------------------------------------------------- utilidades
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const back = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (n) => { const r = mulberry32(n * 9973 + 17); return r(); };
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e); return e;
}
const tf = (e, x = 0, y = 0, s = 1, r = 0) => e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(2)}) scale(${(+s).toFixed(4)})`);
const op = (e, a) => { e.setAttribute('opacity', clamp(a).toFixed(3)); e.style.display = a <= 0.001 ? 'none' : ''; };
function catmull(pts, closed = false) {
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

// ---------------------------------------------------------------- piezas de cartón
const cuts = []; // grupos con borde rasgado que "hierven" a 12 fps
function cut(parent, d, fill, o = {}) {
  const g = el('g', {}, parent);
  const p = el('path', { d, fill, 'fill-rule': o.evenodd ? 'evenodd' : 'nonzero' }, g);
  if (o.stroke !== false) el('path', { d, fill: 'none', stroke: K.ink, 'stroke-width': o.sw || 4, 'stroke-linejoin': 'round', opacity: o.so ?? 0.75 }, g);
  g.dataset.rough = o.rough ?? 'r'; cuts.push(g); return g;
}
function group(parent, attrs) { return el('g', attrs || {}, parent); }
const P = {
  head: 'M400,1150 C405,1060 380,1000 345,950 C290,875 270,790 285,700 C310,560 430,470 570,470 C720,470 820,580 825,700 C828,745 845,775 870,815 C885,840 870,852 848,856 L845,895 C852,915 840,932 822,936 C832,958 822,985 790,990 C745,995 715,1000 705,1045 L698,1150 Z',
  body: 'M-62,-410 C-95,-405 -112,-380 -116,-340 L-126,-170 C-128,-150 -104,-146 -100,-166 L-86,-300 L-80,-170 L-76,-8 C-76,4 -40,4 -40,-8 L-22,-190 L22,-190 L40,-8 C40,4 76,4 76,-8 L80,-170 L86,-300 L100,-166 C104,-146 128,-150 126,-170 L116,-340 C112,-380 95,-405 62,-410 C40,-414 22,-418 0,-418 C-22,-418 -40,-414 -62,-410 Z M-46,-452 A46,48 0 1,0 46,-452 A46,48 0 1,0 -46,-452 Z',
  heart: 'M0,60 C-10,50 -100,-10 -100,-60 C-100,-105 -55,-120 -25,-100 C-12,-92 -4,-82 0,-70 C4,-82 12,-92 25,-100 C55,-120 100,-105 100,-60 C100,-10 10,50 0,60 Z',
  wing: 'M0,0 C-20,-50 -80,-80 -70,-22 C-64,6 -28,6 0,0 C-28,12 -60,32 -44,60 C-28,76 -8,38 0,0 Z',
  bolt: 'M0,0 L70,0 L26,150 L92,150 L-50,420 L2,214 L-62,214 Z',
  bell: 'M-110,40 C-110,-60 -80,-130 0,-140 C80,-130 110,-60 110,40 L135,72 L-135,72 Z M-16,-140 L-16,-172 L16,-172 L16,-140 Z',
  bust: 'M540,420 C650,420 720,500 720,640 C720,760 670,850 600,880 L600,930 C760,950 900,1010 940,1150 L940,1260 L140,1260 L140,1150 C180,1010 320,950 480,930 L480,880 C410,850 360,760 360,640 C360,500 430,420 540,420 Z',
  mask: 'M0,-200 C110,-200 160,-110 160,0 C160,120 90,210 0,210 C-90,210 -160,120 -160,0 C-160,-110 -110,-200 0,-200 Z M-95,-40 C-80,-70 -35,-70 -25,-40 C-35,-18 -80,-18 -95,-40 Z M95,-40 C80,-70 35,-70 25,-40 C35,-18 80,-18 95,-40 Z',
  kite: 'M0,-120 L80,0 L0,150 L-80,0 Z',
  arrow: 'M-90,-40 L40,-40 L40,-95 L140,0 L40,95 L40,40 L-90,40 Z',
};
function person(parent, fill, o = {}) { const g = group(parent); cut(g, P.body, fill, o); return g; }
function house(parent, x, y, s) {
  const g = group(parent); tf(g, x, y, s);
  cut(g, 'M-270,-290 L0,-520 L270,-290 Z', K.deep);
  cut(g, 'M-230,0 L-230,-300 L230,-300 L230,0 Z', K.board);
  const win = []; for (const wx of [-160, 50]) win.push(cut(g, `M${wx},-240 h110 v110 h-110 Z`, K.cream));
  cut(g, 'M-40,0 L-40,-150 L40,-150 L40,0 Z', K.black);
  return { g, win };
}
function tag(parent, text, o = {}) { // tira de papel crema con texto mecanografiado
  const g = group(parent);
  const fs = o.size || 60;
  const t = el('text', { x: 0, y: fs * 0.34, 'text-anchor': 'middle', 'font-family': 'Special Elite', 'font-size': fs, fill: o.color || K.ink, 'letter-spacing': o.ls ?? 2 }, null);
  t.textContent = text;
  const tmp = el('g', {}, parent); tmp.appendChild(t); const w = t.getComputedTextLength(); tmp.remove();
  const pw = w + fs * 0.9, ph = fs * 1.45;
  cut(g, `M${-pw / 2},${-ph / 2} h${pw} v${ph} h${-pw} Z`, o.fill || K.cream, { sw: 3, so: 0.35 });
  g.appendChild(t); return g;
}
function scribble(seed, cx, cy, rx, ry, n) { // ovillo de hilo rojo
  const r = mulberry32(seed); const pts = []; let a = 0;
  for (let i = 0; i < n; i++) { a += 0.9 + r() * 1.6; const rr = 0.25 + r() * 0.75; pts.push([cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr]); }
  return catmull(pts);
}
function thread(parent, d, w = 7) {
  const p = el('path', { d, fill: 'none', stroke: K.red, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', filter: 'url(#thr)' }, parent);
  return p;
}
function drawFrac(p, u) { // dibuja el trazo progresivamente
  if (!p._len) p._len = p.getTotalLength();
  p.setAttribute('stroke-dasharray', `${p._len.toFixed(1)} ${p._len.toFixed(1)}`);
  p.setAttribute('stroke-dashoffset', (p._len * (1 - clamp(u))).toFixed(1));
}
function ecg(x0, x1, y, amp, spikes, seed, phase = 0) {
  const r = mulberry32(seed); const pts = []; const n = 90;
  for (let i = 0; i <= n; i++) {
    const x = lerp(x0, x1, i / n); let yy = y + Math.sin(i * 0.35 + phase) * amp * 0.08;
    if (spikes) { const k = (i + Math.floor(phase * 3)) % 15; if (k === 6) yy -= amp; else if (k === 7) yy += amp * 0.7; else if (k === 5) yy += amp * 0.15; }
    yy += (r() - 0.5) * 2; pts.push(`${x.toFixed(1)},${yy.toFixed(1)}`);
  }
  return 'M' + pts.join(' L');
}

// ---------------------------------------------------------------- construcción
let svg, bgCol, bgLight, scenes = [], wipe, stampLayer;
export async function build(host) {
  await document.fonts.load('60px "Special Elite"'); await document.fonts.ready;
  svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, host);
  const defs = el('defs', {}, svg);
  defs.innerHTML = `
    ${[0, 1, 2].map((i) => `<filter id="r${i}" x="-15%" y="-15%" width="130%" height="135%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="${3 + i * 11}" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="7" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feDropShadow in="d" dx="0" dy="9" stdDeviation="7" flood-color="#0b0604" flood-opacity="0.55"/></filter>`).join('')}
    ${[0, 1, 2].map((i) => `<filter id="s${i}" x="-15%" y="-15%" width="130%" height="135%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="${5 + i * 7}" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feDropShadow in="d" dx="0" dy="4" stdDeviation="3" flood-color="#0b0604" flood-opacity="0.45"/></filter>`).join('')}
    <filter id="thr" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#0b0604" flood-opacity="0.5"/></filter>
    <filter id="fiber" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.18" numOctaves="3" seed="21" result="f"/>
      <feColorMatrix in="f" type="matrix" values="0 0 0 0 0.10  0 0 0 0 0.07  0 0 0 0 0.04  0 0 0 -1.6 1.05"/></filter>
    <filter id="grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="9" result="g"/>
      <feColorMatrix in="g" type="matrix" values="0 0 0 0 0.08  0 0 0 0 0.05  0 0 0 0 0.03  0 0 0 -2.2 1.25"/></filter>
    <radialGradient id="vig" cx="50%" cy="42%" r="75%"><stop offset="0.45" stop-color="#0b0604" stop-opacity="0"/><stop offset="1" stop-color="#0b0604" stop-opacity="0.78"/></radialGradient>
    <radialGradient id="spot" cx="50%" cy="38%" r="55%"><stop offset="0" stop-color="#f3dfb8" stop-opacity="0.32"/><stop offset="1" stop-color="#f3dfb8" stop-opacity="0"/></radialGradient>`;
  bgCol = el('rect', { x: 0, y: 0, width: W, height: H, fill: K.kraftD }, svg);
  bgLight = el('rect', { x: 0, y: 0, width: W, height: H, fill: K.kraftL, opacity: 0 }, svg);
  el('rect', { x: 0, y: 0, width: W, height: H, filter: 'url(#fiber)', opacity: 0.55 }, svg);
  el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#spot)' }, svg);
  const world = group(svg, { transform: 'translate(540 960) scale(0.96) translate(-540 -1085)' }); // deja sitio a los subtítulos en la zona segura
  for (const mk of [sHechos, sOrgullo, sBrazo, sIdeaRota, sSilencio, sCamino, sTrampa, sSoltar, sValor, sPausa, sPregunta]) scenes.push(mk(group(world)));
  stampLayer = group(svg);
  // hoja de cartón que barre la pantalla en cada corte
  wipe = group(svg);
  cut(wipe, 'M0,-60 L1500,-60 L1500,1980 L0,1980 C30,1700 -25,1500 18,1300 C-20,1000 25,800 -10,560 C20,300 -15,120 0,-60 Z', K.board, { sw: 5 });
  el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#vig)' }, svg);
  el('rect', { x: 0, y: 0, width: W, height: H, filter: 'url(#grain)', opacity: 0.5 }, svg);
}

// ---------------------------------------------------------------- escenas
// Cada escena: { g, t0, t1, bg, light, upd(t) } — t ya viene cuantizado a 12 fps (stop-motion).
// El único elemento rojo es el EGO: una bola de lastre encadenada al tobillo que crece, pesa y al final se suelta.
function stamp(st, a, rot, x = 540, y = 420) { st.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a); }
function txt(parent, x, y, s, size, o = {}) { const e = el('text', { x, y, 'text-anchor': o.anchor || 'middle', 'font-family': 'Special Elite', 'font-size': size, fill: o.fill || K.ink, 'letter-spacing': o.ls ?? 1 }, parent); e.textContent = s; return e; }
const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const pulse = (t, t0, d = 0.12) => smooth(t0 - 0.03, t0 + d * 0.4, t) * (1 - smooth(t0 + d * 0.6, t0 + d * 3, t));
const shakeAt = (t, t0, amp = 20, k = 6) => (t < t0 ? 0 : amp * Math.exp(-(t - t0) * k));
const jit = (t, a, s = 0) => ((hash(Math.floor(t * 12) + s) - 0.5) * a);
const HAND = 'M-500,-30 L-60,-40 C-30,-42 -10,-30 -10,-10 L-10,10 C-10,30 -30,40 -60,38 L-500,30 Z M-90,-40 C-80,-70 -40,-74 -30,-44 Z';
function sign(parent, s, w = 300, fill = K.cream, fs = 44, dir = 1) { const g = group(parent); cut(g, 'M-12,0 L12,0 L12,-520 L-12,-520 Z', K.board, { sw: 3 }); const d = (x) => (x * dir).toFixed(1); cut(g, `M${d(-w / 2)},-560 L${d(w / 2 - 30)},-560 L${d(w / 2 + 20)},-500 L${d(w / 2 - 30)},-440 L${d(-w / 2)},-440 Z`, fill, { sw: 4 }); txt(g, -10 * dir, -486, s, fs, { ls: 2 }); return g; }
function ego(parent) { // bola de lastre roja (el ego)
  const g = group(parent); cut(g, 'M-80,0 A80,80 0 1,0 80,0 A80,80 0 1,0 -80,0 Z', K.red, { sw: 4, so: 0.6 });
  el('path', { d: 'M-46,-34 A56,56 0 0,1 -10,-60', fill: 'none', stroke: '#f2b3a8', 'stroke-width': 7, 'stroke-linecap': 'round', opacity: 0.55 }, g);
  txt(g, 0, 14, 'EGO', 40, { fill: K.cream, ls: 4 }); return g;
}
function chain(parent) { return el('path', { d: 'M0,0', fill: 'none', stroke: K.ink, 'stroke-width': 9, 'stroke-dasharray': '22 9', 'stroke-linecap': 'round' }, parent); }
const setChain = (c, x0, y0, x1, y1, sag = 60) => c.setAttribute('d', `M${x0.toFixed(1)},${y0.toFixed(1)} Q${((x0 + x1) / 2).toFixed(1)},${(Math.max(y0, y1) + sag).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`);
function camAt(cam, t, z, fx, fy, rot = 0, sh = 0) { tf(cam, 540 - fx * z + jit(t, sh), 960 - fy * z + jit(t, sh, 5), z, rot); }

function sHechos(g) { // 0 – 3.9 · rectificar cuando cambian los hechos
  const cam = group(g);
  const floor = cut(group(cam), 'M-400,1250 L1500,1250 L1500,1800 L-400,1800 Z', K.deep, { sw: 4 });
  const path1 = cut(group(cam), 'M420,1250 L660,1250 L760,1800 L320,1800 Z', K.kraftL, { sw: 3, so: 0.4 });
  const sg = sign(group(cam), 'POR AQUÍ', 330);
  const sg2 = sign(group(cam), 'MEJOR POR AQUÍ', 400, K.wood, 40, -1);
  const cards = ['HECHOS', 'NUEVOS', 'HECHOS'].map((s, i) => tag(group(cam), s, { size: 70, ls: 6, fill: i === 1 ? K.wood : K.cream }));
  const me = person(group(cam), K.black, { sw: 3 });
  const arrow = cut(group(cam), P.arrow, K.cream, { sw: 4 });
  const st = tag(group(cam), 'NO ES DEBILIDAD', { size: 80, ls: 5 });
  return { g, t0: 0, t1: T.c1, bg: '#3d2b1e', light: 0.06, upd(t) {
    const B = t >= T.hechos - 0.04;
    const flip = smooth(T.hechos - 0.05, T.hechos + 0.25, t);
    // el cartel gira: el camino cambia, y el personaje gira con él (rectifica)
    sg.setAttribute('transform', `translate(620 1250) scale(${Math.max(0.001, 1 - 2 * flip).toFixed(3)} 1)`); op(sg, flip < 0.5 ? 1 : 0);
    sg2.setAttribute('transform', `translate(620 1250) scale(${Math.max(0.001, 2 * flip - 1).toFixed(3)} 1)`); op(sg2, flip > 0.5 ? 1 : 0);
    const turn = smooth(T.hechos + 0.2, T.debilidad, t);
    me.setAttribute('transform', `translate(${lerp(560, 500, turn).toFixed(1)} 1250) scale(${(0.9 * lerp(1, -1, turn) || 0.01).toFixed(3)} 0.9)`);
    tf(arrow, lerp(760, 320, turn), 760, 0.9, lerp(0, 180, turn)); op(arrow, smooth(T.hechos + 0.1, T.hechos + 0.3, t));
    cards.forEach((c, i) => { const a = i === 0 ? 1 - smooth(T.hechos - 0.1, T.hechos, t) : i === 1 ? pulse(t, T.hechos, 0.4) : 0; tf(c, 540, 600 + (i === 1 ? 20 * Math.sin(t * 8) : 0), lerp(1.3, 1, a), i ? 3 : -2); op(c, a); });
    let z, fx, fy, rot;
    if (!B) { z = lerp(1.55, 1.45, t / T.hechos); fx = 590; fy = 900; rot = -2; }
    else { z = lerp(1.0, 1.08, (t - T.hechos) / 2); fx = 540; fy = 960; rot = 1; }
    camAt(cam, t, z, fx, fy, rot, shakeAt(t, T.hechos, 14));
    stamp(st, smooth(T.debilidad - 0.05, T.debilidad + 0.12, t), -3, 540, 400);
    g.appendChild(st.parentNode);
  } };
}
function sOrgullo(g) { // 3.9 – 7.4 · defender un error por orgullo
  const cam = group(g);
  const wall = group(cam); cut(wall, 'M-300,0 L300,0 L300,-360 L250,-360 L250,-410 L190,-410 L190,-360 L110,-360 L110,-410 L50,-410 L50,-360 L-50,-360 L-50,-410 L-110,-410 L-110,-360 L-190,-360 L-190,-410 L-250,-410 L-250,-360 L-300,-360 Z', K.board, { sw: 5 });
  const errSign = tag(group(cam), 'MI ERROR', { size: 68, ls: 5, fill: K.cream });
  const me = person(group(cam), K.black, { sw: 3 });
  const ch = chain(group(cam)); const eg = ego(group(cam));
  const arrows = [0, 1, 2].map(() => cut(group(cam), 'M0,-8 L160,-8 L160,-26 L210,0 L160,26 L160,8 L0,8 Z', K.cream, { sw: 3, rough: 's' }));
  const st = tag(group(cam), 'POR ORGULLO', { size: 92, ls: 7 });
  const st2 = tag(group(cam), 'ESO SÍ ES DEBILIDAD', { size: 66, ls: 3 });
  return { g, t0: T.c1, t1: T.c2, bg: '#5d4029', light: 0.06, upd(t) {
    const lt = t - T.c1;
    tf(wall, 540, 1250, 1);
    tf(errSign, 540, 950 + 6 * Math.sin(t * 6), 1, -2 + 2 * Math.sin(t * 3));
    me.setAttribute('transform', `translate(540 ${(1250 - 360).toFixed(1)}) scale(0.62)`);
    const ea = back(smooth(T.orgullo - 0.1, T.orgullo + 0.25, t)); const ex = 800, ey = 940;
    tf(eg, ex, ey, 0.75 * ea, 0); op(eg, smooth(T.orgullo - 0.1, T.orgullo, t));
    setChain(ch, 560, 880, ex - 40, ey - 20, 40); op(ch, smooth(T.orgullo - 0.1, T.orgullo, t)); drawFrac(ch, smooth(T.orgullo - 0.1, T.orgullo + 0.3, t));
    arrows.forEach((a, i) => { const t0 = T.defendiendo + i * 0.45; const u = clamp((t - t0) / 0.35); tf(a, lerp(-300, 260, u), 820 + i * 90, 1, 0); op(a, u > 0 && t < t0 + 0.7 ? 1 : 0); });
    const B = t >= T.sies - 0.05;
    const z = B ? lerp(1.5, 1.6, (t - T.sies) / 1) : lerp(1.15, 1.08, lt / 2.3);
    const fx = B ? 640 : 540, fy = B ? 1000 : 1030;
    camAt(cam, t, z, fx, fy, B ? 2 : -1, shakeAt(t, T.orgullo + 0.05, 16));
    stamp(st, smooth(T.error - 0.05, T.error + 0.12, t) * (1 - smooth(T.orgullo, T.orgullo + 0.1, t)), 2.5, 540, 400);
    stamp(st2, smooth(T.orgullo + 0.05, T.orgullo + 0.2, t), -2, 540, 400);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sBrazo(g) { // 7.4 – 11.9 · carácter ≠ no dar nunca el brazo a torcer
  const cam = group(g);
  const table = cut(group(cam), 'M-420,0 L420,0 L420,60 L-420,60 Z', K.wood, { sw: 5 });
  const armA = group(cam), armB = group(cam);
  cut(armA, 'M-520,40 L-120,40 L-40,-260 L20,-250 L-50,70 L-520,90 Z', K.black, { sw: 4 });
  cut(armB, 'M520,40 L120,40 L40,-260 L-20,-250 L50,70 L520,90 Z', K.kraftL, { sw: 4 });
  const fist = cut(group(cam), 'M-55,-55 L55,-55 C70,-55 75,-40 75,-25 L75,30 C75,50 60,60 45,60 L-45,60 C-60,60 -75,50 -75,30 L-75,-25 C-75,-40 -70,-55 -55,-55 Z', K.kraft, { sw: 4 });
  const l1 = tag(group(cam), 'CARÁCTER', { size: 76, ls: 6 }), l2 = tag(group(cam), 'TERQUEDAD', { size: 76, ls: 6, fill: K.wood });
  const st = tag(group(cam), 'NO SON LO MISMO', { size: 74, ls: 4 });
  return { g, t0: T.c2, t1: T.c3, bg: '#6b4a30', light: 0.1, upd(t) {
    const lt = t - T.c2;
    tf(table, 540, 1180);
    const strain = Math.sin(t * 22) * 4 * smooth(T.brazo - 0.3, T.brazo, t);
    tf(armA, 540, 1150, 1, strain); tf(armB, 540, 1150, 1, strain); tf(fist, 540 + strain * 3, 880, 1, strain);
    // las etiquetas se intercambian como en un trile: la gente las confunde
    const sw = ease(smooth(T.confunde - 0.1, T.confunde + 0.5, t)) - ease(smooth(T.caracter + 0.3, T.caracter + 0.8, t)) + ease(smooth(T.nunca + 0.0, T.nunca + 0.4, t));
    const a1 = smooth(T.c2, T.c2 + 0.2, t);
    tf(l1, lerp(330, 750, sw), 560 - 80 * Math.sin(Math.PI * clamp(sw)), 0.78, -3); op(l1, a1);
    tf(l2, lerp(750, 330, sw), 560 + 80 * Math.sin(Math.PI * clamp(sw)), 0.78, 3); op(l2, a1);
    const B = t >= T.brazo - 0.05;
    const z = B ? lerp(1.3, 1.36, (t - T.brazo) / 1.4) : lerp(1.12, 1.2, lt / 3);
    camAt(cam, t, z, 540, B ? 860 : 880, B ? -2 : 0.5, B ? 6 : 0);
    stamp(st, smooth(T.nunca - 0.05, T.nunca + 0.12, t), -2.5, 540, 400);
    g.appendChild(st.parentNode);
  } };
}
function sIdeaRota(g) { // 11.9 – 18.1 · estirar una idea rota antes que soltar el ego
  const cam = group(g);
  const bulbD = 'M0,-230 C120,-230 190,-140 190,-40 C190,40 140,90 110,130 L100,200 L-100,200 L-110,130 C-140,90 -190,40 -190,-40 C-190,-140 -120,-230 0,-230 Z';
  const halfL = group(cam), halfR = group(cam);
  el('clipPath', { id: 'cl' }, svg.querySelector('defs')).innerHTML = '<path d="M-400,-400 L10,-400 L-20,-150 L30,-20 L-15,120 L10,400 L-400,400 Z"/>';
  el('clipPath', { id: 'cr' }, svg.querySelector('defs')).innerHTML = '<path d="M400,-400 L10,-400 L-20,-150 L30,-20 L-15,120 L10,400 L400,400 Z"/>';
  const inL = group(halfL, { 'clip-path': 'url(#cl)' }), inR = group(halfR, { 'clip-path': 'url(#cr)' });
  cut(inL, bulbD, '#efe2cb', { sw: 5 }); cut(inR, bulbD, '#efe2cb', { sw: 5 });
  for (const h of [inL, inR]) { el('path', { d: 'M-90,200 L90,200 L90,290 L-90,290 Z', fill: K.board }, h); txt(h, 0, -10, 'IDEA', 74, { ls: 8 }); }
  const tapes = [0, 1, 2].map(() => cut(group(cam), 'M-70,-16 L70,-16 L70,16 L-70,16 Z', K.wood, { sw: 2, so: 0.4, rough: 's' }));
  const hands = [0, 1].map(() => cut(group(cam), HAND, K.kraftL, { sw: 4 }));
  const eg = ego(group(cam));
  const st = tag(group(cam), 'IDEA ROTA', { size: 96, ls: 9 });
  const st2 = tag(group(cam), 'ANTES QUE SOLTAR EL EGO', { size: 58, ls: 2 });
  return { g, t0: T.c3, t1: T.c4, bg: '#7d5a3a', light: 0.12, upd(t) {
    const lt = t - T.c3;
    const crack = smooth(T.equivocaron - 0.1, T.equivocaron + 0.15, t);
    const pull = smooth(T.estirar - 0.1, T.rota + 0.3, t);
    const gap = 14 * crack + 120 * pull;
    tf(halfL, 540 - gap / 2, 760, 1, -6 * pull); tf(halfR, 540 + gap / 2, 760, 1, 6 * pull);
    tapes.forEach((tp, i) => { const a = smooth(T.admitir + 0.3 + i * 0.25, T.admitir + 0.45 + i * 0.25, t); tp.setAttribute('transform', `translate(540 ${(620 + i * 140).toFixed(1)}) rotate(${(-12 + i * 9)}) scale(${(1 + gap / 140).toFixed(3)} 1)`); op(tp, a); });
    tf(hands[0], 540 - gap / 2 - 210, 800, 0.8, 0); tf(hands[1], 540 + gap / 2 + 210, 800, 0.8, 180); hands.forEach((h) => op(h, smooth(T.estirar - 0.2, T.estirar, t)));
    const ea = back(smooth(T.ego - 0.05, T.ego + 0.3, t)); tf(eg, 540, 1180, 1.25 * ea, 0); op(eg, smooth(T.ego - 0.05, T.ego, t));
    let z, fx, fy, rot = 0;
    if (t < T.estirar - 0.15) { z = lerp(1.35, 1.45, lt / 3); fx = 540; fy = 700; rot = -1.5; }
    else if (t < T.soltar - 0.1) { z = lerp(1.0, 0.95, (t - T.estirar) / 1.9); fx = 540; fy = 800; rot = 1; }
    else { z = lerp(1.1, 1.2, (t - T.soltar) / 1.3); fx = 540; fy = 1000; rot = -1; }
    camAt(cam, t, z, fx, fy, rot, shakeAt(t, T.equivocaron, 18) + shakeAt(t, T.ego + 0.05, 14));
    stamp(st, smooth(T.idea - 0.05, T.idea + 0.12, t) * (1 - smooth(T.rota + 0.1, T.rota + 0.25, t)), -3, 540, 400);
    stamp(st2, smooth(T.rota + 0.25, T.rota + 0.4, t), 2, 540, 400);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sSilencio(g) { // 18.1 – 20.9 · contradicción silenciosa
  const cam = group(g);
  const head = cut(group(cam), P.head, K.deep, { sw: 5 });
  const tape1 = cut(group(cam), 'M-140,-28 L140,-28 L140,28 L-140,28 Z', K.wood, { sw: 3 });
  const tape2 = cut(group(cam), 'M-140,-28 L140,-28 L140,28 L-140,28 Z', K.wood, { sw: 3 });
  const thA = tag(group(cam), 'ME EQUIVOQUÉ', { size: 50, ls: 2, fill: '#fbf3e4' }), thB = tag(group(cam), 'TENGO RAZÓN', { size: 50, ls: 2, fill: K.kraftL });
  const st = tag(group(cam), 'POR DENTRO LO SABES', { size: 64, ls: 3 });
  return { g, t0: T.c4, t1: T.c5, bg: '#4a3322', light: 0.03, upd(t) {
    const lt = t - T.c4;
    tf(head, -10, 40, 1);
    const ta = smooth(T.c4 + 0.05, T.c4 + 0.3, t), tb = smooth(T.silenciosa - 0.05, T.silenciosa + 0.15, t);
    tf(tape1, 780, 900, ta, 24); op(tape1, ta); tf(tape2, 780, 900, tb, -24); op(tape2, tb);
    const a = smooth(T.contradiccion - 0.1, T.contradiccion + 0.15, t);
    tf(thA, 380 + 20 * Math.sin(t * 3), 360, 1, -4); op(thA, a); tf(thB, 720 - 20 * Math.sin(t * 3), 450, 1, 4); op(thB, a);
    camAt(cam, t, lerp(1.08, 1.18, lt / 2.8), 600, 860, 0.6 * Math.sin(t), shakeAt(t, T.silenciosa, 10));
    stamp(st, smooth(T.silenciosa - 0.05, T.silenciosa + 0.12, t), -2, 540, 1545);
    g.appendChild(st.parentNode);
  } };
}
function sCamino(g) { // 20.9 – 30.5 · los datos dicen que el camino no lleva a nada; te aferras más fuerte
  const cam = group(g);
  const ground = cut(group(cam), 'M-600,1250 L1200,1250 L1200,1900 L-600,1900 Z', K.deep, { sw: 4 });
  const road = cut(group(cam), 'M-500,1250 L820,1250 L900,1300 L-500,1300 Z', K.kraftL, { sw: 3 });
  const cliff = cut(group(cam), 'M820,1250 L900,1250 C880,1400 930,1600 900,1900 L820,1900 Z', '#120d0a', { sw: 3, so: 0.3 });
  const sg = sign(group(cam), 'MI IDEA', 300);
  const other = person(group(cam), K.cream, { sw: 3 });
  const chart = group(cam); cut(chart, 'M-170,-130 L170,-130 L170,130 L-170,130 Z', '#fbf3e4', { sw: 4 });
  for (let i = 0; i < 4; i++) el('path', { d: `M-140,${-80 + i * 50} L140,${-80 + i * 50}`, stroke: K.ink, 'stroke-width': 1.5, opacity: 0.25 }, chart);
  const line = el('path', { d: 'M-140,-90 L-70,-60 L0,-10 L60,30 L140,100', fill: 'none', stroke: K.ink, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, chart);
  txt(chart, 0, -96, 'DATOS', 34, { ls: 5 });
  const comp = group(cam); cut(comp, 'M-90,0 A90,90 0 1,0 90,0 A90,90 0 1,0 -90,0 Z', K.cream, { sw: 4 }); const needle = cut(group(comp), 'M0,-70 L16,0 L0,70 L-16,0 Z', K.board, { sw: 2, rough: 's' });
  const me = person(group(cam), K.black, { sw: 3 });
  const ch = chain(group(cam)); const eg = ego(group(cam));
  const deadend = tag(group(cam), 'SIN SALIDA', { size: 64, ls: 6, fill: K.cream });
  const st = tag(group(cam), 'PARA NO SENTIR QUE PERDISTE', { size: 52, ls: 2 });
  return { g, t0: T.c5, t1: T.c6, bg: '#5d4029', light: 0.06, upd(t) {
    tf(sg, 600, 1250, 1);
    other.setAttribute('transform', 'translate(160 1250) scale(0.82)');
    const ca = smooth(T.demuestra - 0.1, T.datos + 0.1, t); tf(chart, 290, 610, lerp(0.6, 1, back(ca)), -4); op(chart, ca * (1 - smooth(T.aferras, T.aferras + 0.3, t))); drawFrac(line, smooth(T.datos, T.camino + 0.3, t));
    op(deadend, smooth(T.ningun - 0.1, T.ningun + 0.1, t)); tf(deadend, 820, 1560, 1, 4);
    const cp = smooth(T.ajustar - 0.15, T.ajustar + 0.15, t) * (1 - smooth(T.aferras - 0.3, T.aferras, t)); tf(comp, 860, 560, cp, 0); op(comp, cp);
    tf(needle, 0, 0, 1, 40 * Math.sin((t - T.ajustar) * 9) * Math.exp(-Math.max(0, t - T.ajustar) * 1.5) + 120 * smooth(T.ajustar, T.rumbo, t));
    const hug = smooth(T.aferras - 0.15, T.fuerte + 0.2, t);
    const mx = lerp(780, 640, hug);
    me.setAttribute('transform', `translate(${mx.toFixed(1)} 1250) rotate(${(-6 * hug).toFixed(2)} 0 -300) scale(${(0.82 * (1 - 0.06 * hug)).toFixed(3)} 0.82)`);
    const egS = 0.7 + 0.45 * smooth(T.aferras, T.perdiste + 0.3, t); const ex = mx + 190, ey = 1250 - 80 * egS;
    tf(eg, ex, ey, egS); setChain(ch, mx + 15, 1235, ex - 60 * egS, ey, 30);
    let z, fx, fy, rot = 0;
    if (t < T.camino - 0.15) { z = lerp(1.35, 1.4, (t - T.c5) / 1.8); fx = 320; fy = 900; rot = -1; }
    else if (t < T.ajustar - 0.2) { z = lerp(0.85, 0.8, (t - T.camino) / 2.8); fx = 560; fy = 1000; rot = 1; }
    else if (t < T.aferras - 0.15) { z = lerp(1.2, 1.3, (t - T.ajustar) / 1.7); fx = 760; fy = 800; rot = -2; }
    else { z = lerp(1.25, 1.45, (t - T.aferras) / 3.2); fx = 680; fy = 1000; rot = 2 * Math.sin((t - T.aferras) * 2); }
    camAt(cam, t, z, fx, fy, rot, shakeAt(t, T.fuerte, 16));
    stamp(st, smooth(T.fuerte - 0.05, T.fuerte + 0.12, t), -2, 540, 400);
    g.appendChild(st.parentNode);
  } };
}
function sTrampa(g) { // 30.5 – 37.9 · el ego prefiere tener razón en una trampa
  const cam = group(g);
  const floor = cut(group(cam), 'M-400,1250 L1500,1250 L1500,1800 L-400,1800 Z', K.deep, { sw: 4 });
  const path = cut(group(cam), 'M720,1250 L1500,1250 L1500,1290 L760,1290 Z', K.cream, { sw: 3, so: 0.4 });
  const go = tag(group(cam), 'AVANZAR →', { size: 56, ls: 4, fill: K.cream });
  const eg = ego(group(cam));
  const me = person(group(cam), K.black, { sw: 3 });
  const flag = group(cam); el('path', { d: 'M0,0 L0,-260', stroke: K.ink, 'stroke-width': 8 }, flag); cut(flag, 'M0,-260 L220,-230 L0,-180 Z', '#fbf3e4', { sw: 3 }); txt(flag, 80, -215, 'RAZÓN', 30);
  const cage = group(cam); const bars = [];
  cut(cage, 'M-260,-700 L260,-700 L260,-660 L-260,-660 Z', K.board, { sw: 4 });
  for (let i = 0; i < 8; i++) bars.push(cut(cage, `M${-250 + i * 70},-660 L${-236 + i * 70},-660 L${-236 + i * 70},0 L${-250 + i * 70},0 Z`, K.board, { sw: 2, rough: 's' }));
  const st = tag(group(cam), 'EL EGO ODIA PERDER', { size: 70, ls: 4 });
  const st2 = tag(group(cam), 'RAZÓN… EN UNA TRAMPA', { size: 66, ls: 3 });
  return { g, t0: T.c6, t1: T.c7, bg: '#3d2b1e', light: 0.02, upd(t) {
    const lt = t - T.c6;
    const big = 1.0 + 0.9 * smooth(T.ego2 - 0.1, T.odia + 0.4, t) - 0.25 * smooth(T.razon, T.trampa, t);
    tf(eg, lerp(720, 300, smooth(T.razon - 0.2, T.razon + 0.2, t)), 1250 - 80 * big * 1.2, 1.2 * big, 0);
    me.setAttribute('transform', 'translate(460 1250) scale(0.8)');
    const fl = smooth(T.razon - 0.1, T.razon + 0.2, t); tf(flag, 520, 1250 - 230 * 0.8, 0.9 * fl, 6 * Math.sin(t * 4)); op(flag, fl);
    const drop = easeOut(smooth(T.trampa - 0.05, T.trampa + 0.2, t)); tf(cage, 440, lerp(-200, 1250, drop), 1); op(cage, drop > 0 ? 1 : 0);
    const ga = smooth(T.avanzar - 0.1, T.avanzar + 0.2, t); tf(go, 1000, 1180, 1, -2); op(go, ga); op(path, ga);
    let z, fx, fy, rot = 0;
    if (t < T.razon - 0.15) { z = lerp(1.2, 1.35, (t - T.c6) / 3.4); fx = 440; fy = 1040; rot = -1.5; }
    else if (t < T.cambiar - 0.1) { z = lerp(1.0, 1.05, (t - T.razon) / 1.3); fx = 470; fy = 960; rot = 1; }
    else { z = lerp(0.95, 0.88, (t - T.cambiar) / 2.6); fx = lerp(500, 640, smooth(T.avanzar - 0.3, T.limpio, t)); fy = 1000; rot = 0; }
    camAt(cam, t, z, fx, fy, rot, shakeAt(t, T.trampa + 0.15, 26) + shakeAt(t, T.odia, 10));
    stamp(st, smooth(T.odia - 0.05, T.odia + 0.12, t) * (1 - smooth(T.razon - 0.2, T.razon, t)), -2.5, 540, 400);
    stamp(st2, smooth(T.trampa - 0.05, T.trampa + 0.15, t), 2, 540, 400);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sSoltar(g) { // 37.9 – 47.6 · lucidez: la frialdad de soltar lo que ya no sirve
  const cam = group(g);
  const floor = cut(group(cam), 'M-400,1250 L1500,1250 L1500,1800 L-400,1800 Z', '#2d2b29', { sw: 4 });
  const me = person(group(cam), K.black, { sw: 3 });
  const ch = chain(group(cam)); const ch2 = chain(group(cam)); const eg = ego(group(cam));
  const sc = group(cam); const bl1 = group(sc), bl2 = group(sc);
  for (const [b, sg] of [[bl1, -1], [bl2, 1]]) { cut(b, `M10,0 L-190,${-14 * sg} L-170,${4 * sg} Z`, '#ece7dd', { sw: 4 }); cut(b, `M20,0 C40,${50 * sg} 120,${70 * sg} 130,${30 * sg} C140,${-10 * sg} 70,${-10 * sg} 20,0 Z M60,${22 * sg} C70,${40 * sg} 110,${44 * sg} 112,${28 * sg} C112,${14 * sg} 80,${12 * sg} 60,${22 * sg} Z`, K.ink, { sw: 3, evenodd: true }); }
  cut(sc, 'M-8,-8 L8,-8 L8,8 L-8,8 Z', K.board, { sw: 2 });
  const evid = group(cam); cut(evid, 'M-200,-140 L200,-140 L200,140 L-200,140 Z', '#fbf3e4', { sw: 4 }); txt(evid, 0, -40, 'NUEVA', 54, { ls: 6 }); txt(evid, 0, 40, 'EVIDENCIA', 54, { ls: 4 });
  const ice = tag(group(cam), 'LUCIDEZ', { size: 92, ls: 10, fill: '#d9d6cf' });
  const st = tag(group(cam), 'SOLTAR LO QUE NO SIRVE', { size: 60, ls: 2, fill: '#d9d6cf' });
  return { g, t0: T.c7, t1: T.c8, bg: '#3e3c39', light: 0.02, upd(t) {
    const lt = t - T.c7;
    me.setAttribute('transform', 'translate(500 1250) scale(0.85)');
    const cutA = smooth(T.soltar2 - 0.05, T.soltar2 + 0.05, t); // la tijera corta la cadena
    const roll = easeOut(smooth(T.soltar2 + 0.1, T.sirve + 0.6, t));
    const ex = lerp(720, 1400, roll), ey = 1250 - 90; tf(eg, ex, ey, 1.1, roll * 420);
    const mid = lerp(560, 640, 1);
    if (cutA < 1) { setChain(ch, 515, 1235, ex - 80, ey, 30); op(ch, 1); op(ch2, 0); }
    else { setChain(ch, 515, 1235, 610, 1240, 10); setChain(ch2, 640 + 600 * roll, 1240, ex - 80, ey, 10); op(ch, 1); op(ch2, 1 - roll); }
    const sa = smooth(T.frialdad - 0.1, T.frialdad + 0.25, t) * (1 - smooth(T.sirve, T.sirve + 0.3, t));
    const opn = (1 - cutA) * (0.55 + 0.45 * Math.abs(Math.sin((t - T.frialdad) * 9))); tf(bl1, 0, 0, 1, -16 * opn); tf(bl2, 0, 0, 1, 16 * opn);
    tf(sc, 655, 960 + 30 * cutA, 1.5, -78 + 4 * cutA); op(sc, sa);
    const ev = easeOut(smooth(T.realidad - 0.1, T.realidad + 0.4, t)); tf(evid, lerp(1500, 620, ev), 640, 1, -3); op(evid, ev > 0 ? 1 : 0);
    const la = smooth(T.lucidez - 0.1, T.lucidez + 0.15, t) * (1 - smooth(T.consiste - 0.3, T.consiste, t)); tf(ice, 540, 460, lerp(1.3, 1, la), -1); op(ice, la);
    let z, fx, fy, rot = 0;
    if (t < T.consiste - 0.1) { z = lerp(0.95, 1.05, lt / 3.5); fx = 560; fy = 960; rot = 0.5; }
    else if (t < T.soltar2 - 0.2) { z = lerp(1.6, 1.7, (t - T.consiste) / 1.4); fx = 600; fy = 1120; rot = -1; }
    else if (t < T.realidad - 0.15) { z = lerp(1.0, 0.92, (t - T.soltar2) / 1.7); fx = lerp(620, 760, roll); fy = 1050; rot = 0; }
    else { z = lerp(1.0, 1.08, (t - T.realidad) / 3); fx = 580; fy = 900; rot = 1; }
    camAt(cam, t, z, fx, fy, rot, shakeAt(t, T.soltar2, 12));
    stamp(st, smooth(T.soltar2 - 0.05, T.soltar2 + 0.12, t) * (1 - smooth(T.evidencia - 0.2, T.evidencia, t)), -2, 540, 400);
    g.appendChild(st.parentNode);
  } };
}
function sValor(g) { // 47.6 – 55.2 · cambiar de opinión no resta valor; te ahorra años de peso inútil
  const cam = group(g);
  const floor = cut(group(cam), 'M-400,1250 L1500,1250 L1500,1800 L-400,1800 Z', K.board, { sw: 4 });
  const bulb = group(cam); cut(bulb, 'M0,-150 C80,-150 125,-90 125,-25 C125,25 92,58 72,85 L66,130 L-66,130 L-72,85 C-92,58 -125,25 -125,-25 C-125,-90 -80,-150 0,-150 Z', '#fbf3e4', { sw: 4 }); el('path', { d: 'M-55,130 L55,130 L55,190 L-55,190 Z', fill: K.board }, bulb);
  const rays = [0, 1, 2, 3, 4].map((i) => el('path', { d: 'M0,-190 L0,-235', stroke: K.ink, 'stroke-width': 7, 'stroke-linecap': 'round', transform: `rotate(${-60 + i * 30})` }, bulb));
  const me = person(group(cam), K.black, { sw: 3 });
  const valor = tag(group(cam), 'TU VALOR: INTACTO', { size: 58, ls: 3, fill: K.cream });
  const pages = [0, 1, 2, 3, 4, 5].map((i) => { const p = group(cam); cut(p, 'M-100,-120 L100,-120 L100,120 L-100,120 Z', '#fbf3e4', { sw: 3, so: 0.4 }); txt(p, 0, -60, 'AÑO', 30, { ls: 4 }); txt(p, 0, 50, String(i + 1), 96); return p; });
  const eg = ego(group(cam));
  const st = tag(group(cam), 'PESO INÚTIL', { size: 96, ls: 8 });
  return { g, t0: T.c8, t1: T.pausa, bg: '#9a7049', light: 0.25, upd(t) {
    const lt = t - T.c8;
    const ba = back(smooth(T.opinion - 0.1, T.opinion + 0.25, t)); tf(bulb, 540, 560, 0.95 * ba, 0); op(bulb, smooth(T.opinion - 0.1, T.opinion, t) * (1 - smooth(T.ahorra - 0.2, T.ahorra, t)));
    rays.forEach((r) => op(r, smooth(T.informacion - 0.1, T.informacion + 0.1, t)));
    me.setAttribute('transform', `translate(540 1250) scale(${(0.86 + 0.06 * smooth(T.valor - 0.2, T.valor + 0.3, t)).toFixed(3)})`);
    const va = smooth(T.valor - 0.1, T.valor + 0.15, t) * (1 - smooth(T.ahorra - 0.2, T.ahorra, t)); tf(valor, 540, 1440, lerp(1.3, 1, va), -2); op(valor, va);
    pages.forEach((p, i) => { const u = clamp((t - T.anos - i * 0.16) / 0.7); tf(p, 300 + i * 90 + 300 * u, 520 - 160 * u + 700 * u * u, 1, -12 + 60 * u); op(p, u > 0 && u < 1 ? 1 : 0); });
    const fall = smooth(T.peso - 0.05, T.inutil + 0.5, t); tf(eg, 760, lerp(-200, 2300, fall * fall), 1.2, 200 * fall); op(eg, fall > 0 && fall < 1 ? 1 : 0);
    let z, fx, fy, rot = 0;
    if (t < T.valor - 0.2) { z = lerp(1.25, 1.15, lt / 3.6); fx = 540; fy = 760; rot = -1; }
    else if (t < T.ahorra - 0.1) { z = lerp(1.05, 1.1, (t - T.valor) / 1.2); fx = 540; fy = 1060; rot = 1; }
    else { z = lerp(0.95, 1.0, (t - T.ahorra) / 2.6); fx = 600; fy = 900; rot = 0; }
    camAt(cam, t, z, fx, fy, rot);
    stamp(st, smooth(T.inutil - 0.05, T.inutil + 0.12, t), -3, 540, 400);
    g.appendChild(st.parentNode);
  } };
}
function sPausa(g) { // 55.2 – 56.45 · pausa marcada: todo se detiene antes de la pregunta
  const cam = group(g);
  const me = person(group(cam), K.black, { sw: 3 });
  const bar = el('rect', { x: 340, y: 1380, width: 400, height: 8, rx: 4, fill: K.cream, opacity: 0.7 }, cam);
  return { g, t0: T.pausa, t1: T.c9, bg: '#191411', light: 0, upd(t) {
    const u = clamp((t - T.pausa) / (T.c9 - T.pausa));
    me.setAttribute('transform', `translate(540 1250) scale(${(0.9 + 0.05 * u).toFixed(3)})`);
    bar.setAttribute('width', (400 * (1 - u)).toFixed(1)); bar.setAttribute('x', (340 + 200 * u).toFixed(1));
    tf(cam, 540 - 540 * 1.0, 960 - 960, 1, 0);
  } };
}
function sPregunta(g) { // 56.45 – fin · la pregunta para comentar
  const cam = group(g);
  const big = tag(group(cam), '¿Y TÚ?', { size: 150, ls: 10, fill: K.cream });
  const cardA = group(cam), cardB = group(cam);
  cut(cardA, 'M-420,-120 L420,-120 L420,120 L-420,120 Z', '#fbf3e4', { sw: 5 }); txt(cardA, -340, 30, '1', 110, { fill: K.red }); txt(cardA, 40, -18, 'DEFENDÍ UNA IDEA', 44, { ls: 2 }); txt(cardA, 40, 46, 'POR NO DAR LA RAZÓN', 44, { ls: 2 });
  cut(cardB, 'M-420,-120 L420,-120 L420,120 L-420,120 Z', K.kraftL, { sw: 5 }); txt(cardB, -340, 30, '2', 110, { fill: K.red }); txt(cardB, 40, -18, 'SUPE SOLTAR', 50, { ls: 3 }); txt(cardB, 40, 46, 'A TIEMPO', 50, { ls: 3 });
  const bub = group(cam); cut(bub, 'M-300,-70 L300,-70 L300,70 L-40,70 L-90,130 L-84,70 L-300,70 Z', K.deep, { sw: 4 }); txt(bub, 0, 20, 'COMENTA 1 O 2', 52, { fill: K.cream, ls: 4 });
  return { g, t0: T.c9, t1: T.end + 1, bg: '#2a1d14', light: 0.12, upd(t) {
    const lt = t - T.c9;
    const ba = back(smooth(T.c9, T.c9 + 0.35, t)); tf(big, 540, 380, ba * (1 + 0.03 * Math.sin(lt * 5)), -3);
    const a = back(smooth(T.defendido - 0.05, T.defendido + 0.3, t)), b = back(smooth(T.o - 0.05, T.o + 0.3, t));
    tf(cardA, lerp(-500, 540, clamp(a)), 690, 0.98, -2 + 2 * pulse(t, T.razon2, 0.3)); op(cardA, smooth(T.defendido - 0.05, T.defendido, t));
    tf(cardB, lerp(1580, 540, clamp(b)), 990, 0.98, 2); op(cardB, smooth(T.o - 0.05, T.o, t));
    const ca = smooth(T.tiempo + 0.35, T.tiempo + 0.6, t); tf(bub, 540, 1440, lerp(1.3, 1, ca) * (1 + 0.035 * Math.sin(Math.max(0, t - T.tiempo) * 6)), -1); op(bub, ca);
    const z = lerp(1.05, 1.0, easeOut(lt / 1.5));
    camAt(cam, t, z, 540, 900, 0.5 * Math.sin(lt * 0.8));
  } };
}

// ---------------------------------------------------------------- render
let lastBg = null;
export function renderAt(time) {
  const t = Math.floor(time * 12 + 1e-6) / 12; // stop-motion a 12 fps
  const k = Math.floor(time * 12 + 1e-6);
  let cur = scenes[0];
  for (const s of scenes) { const on = t >= s.t0 && t < s.t1; s.g.style.display = on ? '' : 'none'; if (on) cur = s; }
  cur.upd(t);
  // fondo
  let bg = cur.bg, light = cur.light;
  if (cur.lightNow !== undefined) light = cur.lightNow;
  if (cur.bgNow !== undefined) bg = cur.bgNow;
  if (bg !== lastBg) { bgCol.setAttribute('fill', bg); lastBg = bg; }
  bgLight.setAttribute('opacity', light.toFixed(3));
  // borde rasgado que "hierve"
  for (let i = 0; i < cuts.length; i++) { const c = cuts[i]; const f = `url(#${c.dataset.rough === 's' ? 's' : 'r'}${(k + i) % 3})`; if (c._f !== f) { c.setAttribute('filter', f); c._f = f; } }
  // barrido de cartón en los cortes
  let wx = 2000;
  for (const c of CUTS) { if (time > c - 0.4 && time < c + 0.4) { const u = (time - (c - 0.4)) / 0.8; wx = lerp(1150, -1600, u * u * (3 - 2 * u)); } }
  wipe.setAttribute('transform', `translate(${wx.toFixed(1)} 0)`); wipe.style.display = wx > 1100 ? 'none' : '';
}
