// animus spectrum · "Segunda opción" — cartón recortado y papel kraft, determinista.
// Todo se dibuja con SVG generado por código. renderAt(t) solo depende de t (sin rAF, sin azar sin semilla).
const NS = 'http://www.w3.org/2000/svg';
const W = 1080, H = 1920;
const K = { kraft: '#a67b4f', kraftL: '#c49a6c', kraftD: '#7a5636', board: '#4a3322', deep: '#2a1d14', black: '#191411', cream: '#eadbc2', ink: '#17110d', red: '#d3202a', wood: '#d4b27a' };
// tiempos reales de la voz (alineados con los silencios del audio)
const T = {
  amor: 1.32, aguantas: 2.26, miedo: 2.86, silencio: 3.61, solo: 4.52, pese: 4.97,
  c1: 5.95, acostumbras: 6.43, segunda: 7.30, convences: 8.57, poco: 9.41, nada: 10.25,
  c2: 11.85, respondes: 11.98, rapido: 12.49, hueco: 13.93, esperas: 14.41, visto: 16.25, horas: 16.54, aparezcan: 16.98, quehaces: 17.57, plan: 18.60,
  c3: 19.55, truco: 19.84, peligroso: 20.59, dices: 22.34, racha: 23.66, fondo: 25.02, midiendo: 26.03, palabras: 26.60, perder: 27.47, dan: 28.47,
  c4: 29.45, duele: 29.78, aferras: 32.46, persona: 33.27, aferras2: 34.55, idea: 35.17, vacio: 36.04,
  c5: 36.85, soltar: 37.05, reserva: 38.38, vertigo: 38.97, dia: 39.86, vivir: 40.50, encog: 40.79, agenda: 42.54, apagando: 44.01, todos: 44.68, dias: 45.19,
  c6: 46.30, lugar: 46.60, mendigar: 47.70, atencion: 48.18, nunca: 48.65, sitio: 49.28,
  c7: 50.15, clic: 50.99, meGusta: 52.35, compartelo: 53.18, sigueme: 55.51, end: 57.4,
};
const CUTS = [T.c1, T.c2, T.c3, T.c4, T.c5, T.c6, T.c7];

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
  for (const mk of [sHook, sSegunda, sEspera, sTruco, sDuele, sVertigo, sSitio, sCierre]) scenes.push(mk(group(world)));
  stampLayer = group(svg);
  // hoja de cartón que barre la pantalla en cada corte
  wipe = group(svg);
  cut(wipe, 'M0,-60 L1500,-60 L1500,1980 L0,1980 C30,1700 -25,1500 18,1300 C-20,1000 25,800 -10,560 C20,300 -15,120 0,-60 Z', K.board, { sw: 5 });
  el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#vig)' }, svg);
  el('rect', { x: 0, y: 0, width: W, height: H, filter: 'url(#grain)', opacity: 0.5 }, svg);
}

// ---------------------------------------------------------------- escenas
// Cada escena: { g, t0, t1, bg, light, upd(t) } — t ya viene cuantizado a 12 fps (stop-motion)
// El único elemento rojo es el corazón (y su hilo): lo que entregas y lo que recuperas.
function stamp(st, a, rot, x = 500, y = 450) { st.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a); }
const pulse = (t, t0, d = 0.12) => smooth(t0 - 0.03, t0 + d * 0.4, t) * (1 - smooth(t0 + d * 0.6, t0 + d * 3, t));
function txt(parent, x, y, s, size, o = {}) { const e = el('text', { x, y, 'text-anchor': o.anchor || 'middle', 'font-family': 'Special Elite', 'font-size': size, fill: o.fill || K.ink, 'letter-spacing': o.ls ?? 1 }, parent); e.textContent = s; return e; }

function sHook(g) { // 0 – 5.95 · aguantar por miedo: el bloque del silencio cae sobre ti
  const cam = group(g);
  const floor = cut(group(cam), 'M-300,1250 L1400,1250 L1400,1700 L-300,1700 Z', K.deep, { sw: 4 });
  const shadow = el('ellipse', { cx: 540, cy: 1258, rx: 150, ry: 22, fill: K.ink, opacity: 0.4 }, cam);
  const me = person(group(cam), K.black, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const blockG = group(cam);
  cut(blockG, 'M-330,-210 L330,-210 L330,210 L-330,210 Z', K.black, { sw: 6 });
  txt(blockG, 0, 40, 'SILENCIO', 108, { fill: K.cream, ls: 10 });
  const chain = el('path', { d: 'M0,-210 L0,-1400', stroke: K.ink, 'stroke-width': 10, 'stroke-dasharray': '26 12' }, blockG);
  const dust = [0, 1, 2, 3, 4, 5].map((i) => cut(group(cam), 'M0,0 C-20,-8 -24,-36 0,-40 C24,-42 30,-14 12,-4 Z', '#8e8475', { sw: 2, so: 0.3 }));
  const st = tag(group(cam), '¿AMOR?', { size: 96, ls: 6 });
  const st2 = tag(group(cam), 'O MIEDO A ESTAR SOLO', { size: 64, ls: 3 });
  return { g, t0: 0, t1: T.c1, bg: '#3d2b1e', light: 0, upd(t) {
    const fall = smooth(T.silencio - 0.1, T.pese + 0.05, t); const slam = smooth(T.pese - 0.05, T.pese + 0.05, t);
    const shake = slam * Math.exp(-Math.max(0, t - T.pese) * 5) * 22;
    const jx = (hash(Math.floor(t * 12)) - 0.5) * shake, jy = (hash(Math.floor(t * 12) + 7) - 0.5) * shake;
    const z = lerp(1.0, 1.1, t / T.c1);
    tf(cam, 540 - 540 * z + jx, 960 - 1000 * z + jy, z, 0.3 * Math.sin(t * 0.6));
    const squash = 1 - 0.16 * slam;
    me.setAttribute('transform', `translate(540 1250) scale(0.95 ${(0.95 * squash).toFixed(3)})`);
    op(shadow, 0.4);
    const hb = 0.06 * Math.exp(-((t * 66 / 60) % 1) * 6) * (1 - slam * 0.7);
    tf(heart, 540, 1250 - 330 * squash, (0.42 + hb) * (1 - 0.25 * slam), 0);
    const by = lerp(-500, 1250 - 440 * squash - 215, fall * fall);
    tf(blockG, 540, by, 1, (1 - fall) * -4);
    dust.forEach((d, i) => { const u = clamp((t - T.pese) / 0.9); tf(d, 540 + (i - 2.5) * 120 + (i - 2.5) * 80 * u, by + 190 - 60 * u, 0.6 + u, i * 40); op(d, u > 0 ? (1 - u) * 0.9 : 0); });
    stamp(st, 1 - smooth(T.miedo - 0.15, T.miedo, t), -3);
    stamp(st2, smooth(T.miedo - 0.05, T.miedo + 0.15, t) * (1 - smooth(T.pese - 0.35, T.pese - 0.1, t)), 2);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sSegunda(g) { // 5.95 – 11.85 · el escalón de abajo y las migajas
  const cam = group(g);
  const p1 = cut(group(cam), 'M-170,0 L170,0 L170,420 L-170,420 Z', K.board, { sw: 4 });
  const p2 = cut(group(cam), 'M-170,0 L170,0 L170,240 L-170,240 Z', K.kraft, { sw: 4 });
  const n1 = txt(cam, 0, 0, '1', 150, { fill: K.cream }), n2 = txt(cam, 0, 0, '2', 120, { fill: K.ink });
  const other = person(group(cam), K.cream, { sw: 3 });
  const me = person(group(cam), K.deep, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const crumbs = []; for (let i = 0; i < 16; i++) { const r = mulberry32(60 + i); const w = 10 + r() * 14; crumbs.push({ c: cut(group(cam), `M${-w},${-w * 0.6} L${w},${-w * 0.8} L${w * 0.7},${w * 0.7} L${-w * 0.8},${w * 0.5} Z`, K.cream, { sw: 2, so: 0.4, rough: 's' }), r }); }
  const light = el('path', { d: 'M260,-200 L180,1000 L520,1000 L420,-200 Z', fill: '#f3dfb8', opacity: 0.18 }, cam);
  const st = tag(group(cam), 'SEGUNDA OPCIÓN', { size: 76, ls: 4 });
  const st2 = tag(group(cam), 'MIGAJAS', { size: 96, ls: 10 });
  return { g, t0: T.c1, t1: T.c2, bg: K.kraftD, light: 0.1, upd(t) {
    const lt = t - T.c1;
    const push = smooth(T.convences - 0.2, T.poco + 0.4, t);
    const z = lerp(1.0, 1.05, lt / 6) + 0.38 * push;
    const fx = lerp(540, 720, push), fy = lerp(1000, 900, push);
    tf(cam, 540 - fx * z, 960 - fy * z, z, 0.5 * Math.sin(lt * 0.5));
    const up = easeOut(smooth(T.c1, T.c1 + 0.6, t)), up2 = easeOut(smooth(T.c1 + 0.3, T.c1 + 0.9, t));
    tf(p1, 360, lerp(1700, 830, up), 1); tf(n1, 360, lerp(1700, 830, up) + 230, 1);
    tf(p2, 720, lerp(1700, 1010, up2), 1); tf(n2, 720, lerp(1700, 1010, up2) + 160, 1);
    tf(other, 360, lerp(1700, 830, up), 0.78); op(light, 0.16);
    tf(me, 720, lerp(1700, 1010, up2), 0.72, 0);
    const beg = smooth(T.poco - 0.3, T.poco + 0.1, t);
    tf(heart, 720, lerp(1700, 1010, up2) - 245 - 40 * beg, 0.34, 0);
    crumbs.forEach(({ c, r }, i) => { const t0 = T.poco - 0.2 + i * 0.09; const u = clamp((t - t0) / 0.7); const x = 720 + (r() - 0.5) * 0 + Math.sin(i * 2.1) * 60; tf(c, x + Math.sin(t * 4 + i) * 8, lerp(-150, 700 + (i % 4) * 12, u * u), 1, i * 37 + t * 90 * (1 - u)); op(c, u > 0 ? 1 : 0); });
    stamp(st, smooth(T.segunda - 0.05, T.segunda + 0.15, t) * (1 - smooth(T.nada - 0.3, T.nada - 0.1, t)), -2.5);
    stamp(st2, smooth(T.nada - 0.05, T.nada + 0.15, t), 3);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sEspera(g) { // 11.85 – 19.55 · respondes rápido, te dejan en visto
  const cam = group(g);
  const ph = group(cam);
  cut(ph, 'M-290,-560 C-290,-600 -260,-620 -230,-620 L230,-620 C260,-620 290,-600 290,-560 L290,560 C290,600 260,620 230,620 L-230,620 C-260,620 -290,600 -290,560 Z', K.black, { sw: 5 });
  el('rect', { x: -255, y: -560, width: 510, height: 1080, rx: 18, fill: '#e7d6b8' }, ph);
  el('rect', { x: -255, y: -560, width: 510, height: 90, rx: 18, fill: K.board }, ph);
  el('circle', { cx: -200, cy: -515, r: 26, fill: K.kraftL }, ph); txt(ph, -150, -503, 'ÉL / ELLA', 32, { anchor: 'start', fill: K.cream });
  const bub = (x, y, w, s, mine) => { const b = group(ph); cut(b, `M${-w / 2},-42 L${w / 2},-42 L${w / 2},42 L${-w / 2},42 Z`, mine ? K.kraftL : '#fbf3e4', { sw: 3, so: 0.4, rough: 's' }); txt(b, 0, 13, s, 36); return { b, x, y }; };
  const mine = [bub(85, -380, 300, '¡Claro!', 1), bub(55, -270, 360, 'Cuando quieras', 1), bub(40, -160, 390, 'Te hago hueco', 1), bub(60, -50, 350, '¿Sigues ahí?', 1)];
  const ticks = el('text', { x: 220, y: 20, 'text-anchor': 'end', 'font-family': 'Special Elite', 'font-size': 34, fill: K.board }, ph); ticks.textContent = '✓✓ visto';
  const theirs = bub(-60, 140, 380, '¿Qué haces hoy?', 0);
  const heart = cut(group(ph), P.heart, K.red, { sw: 2, so: 0.5 });
  const clock = group(cam); cut(clock, 'M-110,0 A110,110 0 1,0 110,0 A110,110 0 1,0 -110,0 Z', K.cream, { sw: 4 });
  for (let i = 0; i < 12; i++) el('path', { d: 'M0,-92 L0,-76', stroke: K.ink, 'stroke-width': 5, transform: `rotate(${i * 30})` }, clock);
  const hh = el('path', { d: 'M0,10 L0,-55', stroke: K.ink, 'stroke-width': 9, 'stroke-linecap': 'round' }, clock), mh = el('path', { d: 'M0,14 L0,-85', stroke: K.ink, 'stroke-width': 6, 'stroke-linecap': 'round' }, clock);
  const st = tag(group(cam), 'EN VISTO', { size: 92, ls: 8 });
  const st2 = tag(group(cam), 'PLAN B', { size: 110, ls: 12 });
  return { g, t0: T.c2, t1: T.c3, bg: '#5d4029', light: 0, upd(t) {
    const lt = t - T.c2;
    const z = lerp(1.08, 1.0, easeOut(lt / 1.5)) + 0.06 * smooth(T.visto, T.plan, t);
    tf(cam, 540 - 540 * z + 6 * Math.sin(lt), 960 - 1000 * z, z, -0.6 + 0.3 * Math.sin(lt * 0.7));
    tf(ph, 470, 860, 1, -2 + 1.5 * Math.sin(lt * 0.6));
    const at = [T.respondes - 0.05, T.rapido - 0.05, T.hueco - 0.05, T.esperas + 0.9];
    mine.forEach(({ b, x, y }, i) => { const a = smooth(at[i], at[i] + 0.12, t); tf(b, x, y + 30 * (1 - a), lerp(0.6, 1, back(a))); op(b, a); });
    tf(heart, 205, -105, 0.22 * back(smooth(T.hueco + 0.1, T.hueco + 0.35, t))); op(heart, smooth(T.hueco + 0.1, T.hueco + 0.2, t));
    op(ticks, smooth(T.visto - 0.05, T.visto + 0.1, t));
    const th = smooth(T.quehaces - 0.1, T.quehaces + 0.1, t); tf(theirs.b, theirs.x, theirs.y + 30 * (1 - th), lerp(0.6, 1, back(th))); op(theirs.b, th);
    const ca = smooth(T.esperas - 0.1, T.esperas + 0.3, t);
    tf(clock, 860, 330, 0.9 * ca, 6); op(clock, ca);
    const spin = (t - T.esperas) * 40 + 1500 * easeOut(smooth(T.horas - 0.1, T.aparezcan, t));
    hh.setAttribute('transform', `rotate(${(spin / 12).toFixed(1)})`); mh.setAttribute('transform', `rotate(${spin.toFixed(1)})`);
    stamp(st, smooth(T.visto - 0.05, T.visto + 0.15, t) * (1 - smooth(T.aparezcan - 0.1, T.aparezcan + 0.1, t)), 3, 500, 380);
    stamp(st2, smooth(T.plan - 0.05, T.plan + 0.15, t), -4, 500, 380);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sTruco(g) { // 19.55 – 29.45 · el truco mental: "mala racha" y medir cada palabra
  const cam = group(g);
  const head = cut(group(cam), P.head, K.deep, { sw: 5 });
  const gears = [0, 1].map((i) => { const c = group(cam); let d = ''; const R = i ? 70 : 100, n = i ? 8 : 10; for (let k = 0; k < n * 2; k++) { const a = k / (n * 2) * Math.PI * 2, rr = k % 2 ? R : R + 24; d += (k ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ',' + (Math.sin(a) * rr).toFixed(1); } d += 'Z M-30,0 A30,30 0 1,0 30,0 A30,30 0 1,0 -30,0 Z'; cut(c, d, i ? K.wood : K.kraftL, { sw: 3, evenodd: true }); return c; });
  const cloud = tag(group(cam), 'SOLO ES UNA MALA RACHA', { size: 46, ls: 1, fill: '#fbf3e4' });
  const bubble = group(cam); cut(bubble, 'M-300,-80 L300,-80 L300,80 L-60,80 L-110,140 L-100,80 L-300,80 Z', '#fbf3e4', { sw: 4 });
  const words = ['LO', 'QUE', 'SIENTO', 'DE', 'VERDAD'].map((w, i) => txt(bubble, -230 + [0, 75, 205, 330, 440][i], 18, w, 46));
  const ruler = group(cam); cut(ruler, 'M-330,-34 L330,-34 L330,34 L-330,34 Z', K.wood, { sw: 3 });
  for (let i = 0; i <= 30; i++) el('path', { d: `M${-320 + i * 21.3},-34 L${-320 + i * 21.3},${i % 5 ? -14 : 0}`, stroke: K.ink, 'stroke-width': 3 }, ruler);
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const st = tag(group(cam), 'TRUCO MENTAL', { size: 84, ls: 6 });
  const st2 = tag(group(cam), 'MIDES CADA PALABRA', { size: 66, ls: 3 });
  return { g, t0: T.c3, t1: T.c4, bg: '#6b4a30', light: 0.05, upd(t) {
    const lt = t - T.c3;
    const push = smooth(T.fondo - 0.3, T.midiendo + 0.3, t);
    const z = lerp(1.0, 1.05, lt / 10) + 0.03 * push;
    tf(cam, 540 - 560 * z, 960 - 1040 * z, z, 0.4 * Math.sin(lt * 0.5));
    tf(head, -10, 0, 1);
    gears.forEach((c, i) => { const sp = (i ? -1 : 1) * (40 + 140 * smooth(T.peligroso - 0.2, T.peligroso + 0.4, t) * (1 - 0.7 * smooth(T.dices, T.racha, t))); tf(c, i ? 690 : 560, i ? 640 : 720, 0.9 * smooth(T.c3, T.c3 + 0.4, t), (t - T.c3) * sp); });
    const ca = smooth(T.dices - 0.1, T.dices + 0.15, t) * (1 - smooth(T.fondo - 0.2, T.fondo + 0.1, t));
    tf(cloud, 560, 360 + 10 * Math.sin(t * 2), lerp(0.7, 1, back(ca)), -3); op(cloud, ca);
    const ba = smooth(T.fondo - 0.05, T.fondo + 0.25, t);
    const shrink = smooth(T.palabras - 0.1, T.perder + 0.2, t);
    tf(bubble, 560, 400, lerp(0.7, 1, back(ba))); op(bubble, ba);
    words.forEach((w, i) => { const gone = i >= 2 && i <= 4 ? smooth(T.palabras + (i - 2) * 0.25, T.palabras + 0.2 + (i - 2) * 0.25, t) : 0; w.setAttribute('opacity', (1 - gone).toFixed(3)); w.setAttribute('transform', `translate(0 ${(gone * 40).toFixed(1)})`); });
    bubble.firstChild.setAttribute('transform', `scale(${lerp(1, 0.52, shrink).toFixed(3)} 1) translate(${(-280 * shrink).toFixed(1)} 0)`);
    const ra = smooth(T.midiendo - 0.15, T.midiendo + 0.15, t);
    tf(ruler, lerp(1300, 560, easeOut(ra)) - 120 * shrink, 545, 1, -1); op(ruler, ra);
    const hp = 0.05 * Math.exp(-((t * 1.4) % 1) * 6);
    tf(heart, 470, 1010 + 140 * easeOut(smooth(T.perder, T.dan + 0.3, t)), (0.36 + hp) * lerp(1, 0.55, smooth(T.perder, T.dan, t)), -6);
    stamp(st, smooth(T.peligroso - 0.05, T.peligroso + 0.15, t) * (1 - smooth(T.dices - 0.3, T.dices - 0.1, t)), -2, 500, 380);
    stamp(st2, smooth(T.midiendo - 0.05, T.midiendo + 0.15, t), 2, 540, 1090);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sDuele(g) { // 29.45 – 36.85 · te aferras a la idea, no a la persona
  const cam = group(g);
  const me = person(group(cam), K.deep, { sw: 3 });
  const other = person(group(cam), K.cream, { sw: 3 });
  const ghost = el('path', { d: P.body, fill: 'none', stroke: K.ink, 'stroke-width': 6, 'stroke-dasharray': '18 14', opacity: 0 }, cam);
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const rope = thread(group(cam), 'M0,0', 8);
  const st = tag(group(cam), 'DUELE', { size: 100, ls: 12 });
  const st2 = tag(group(cam), 'MIEDO AL VACÍO', { size: 80, ls: 5 });
  return { g, t0: T.c4, t1: T.c5, bg: '#7d5a3a', light: 0.15, upd(t) {
    const lt = t - T.c4;
    const z = lerp(1.12, 1.0, smooth(T.c4, T.aferras, t)) + 0.08 * smooth(T.aferras2, T.vacio + 0.6, t);
    tf(cam, 540 - 540 * z, 960 - 1000 * z, z, 0);
    const lean = smooth(T.aferras - 0.2, T.persona + 0.3, t);
    me.setAttribute('transform', `translate(330 1230) rotate(${(8 * lean).toFixed(2)} 0 -200) scale(0.92)`);
    const fade = smooth(T.aferras2 - 0.1, T.idea + 0.4, t);
    tf(other, 790 + 40 * lean, 1230, 0.92); op(other, 1 - fade);
    ghost.setAttribute('transform', 'translate(830 1230) scale(0.92)'); op(ghost, fade * 0.85);
    tf(heart, 345 + 40 * lean, 870, 0.3 + 0.03 * Math.sin(t * 6), 0);
    const tight = smooth(T.aferras - 0.2, T.aferras + 0.3, t), sag = 70 * (1 - tight) + 160 * fade;
    rope.setAttribute('d', `M${(380 + 40 * lean).toFixed(1)},880 Q${(580 + 20 * lean).toFixed(1)},${(920 + sag).toFixed(1)} ${(760 + 40 * lean).toFixed(1)},880`);
    drawFrac(rope, smooth(T.c4 + 0.3, T.aferras, t));
    stamp(st, smooth(T.duele - 0.05, T.duele + 0.15, t) * (1 - smooth(T.aferras - 0.3, T.aferras - 0.1, t)), -3);
    stamp(st2, smooth(T.idea - 0.05, T.idea + 0.15, t), 2);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
  } };
}
function sVertigo(g) { // 36.85 – 46.30 · soltar da vértigo un día; encogerse apaga todos los días
  const cam = group(g);
  const cliffA = group(cam);
  cut(cliffA, 'M-400,1000 L520,1000 C540,1080 500,1200 530,1350 C510,1600 540,1900 520,2400 L-400,2400 Z', K.board, { sw: 5 });
  const meA = person(group(cliffA), K.black, { sw: 3 });
  const rope = thread(group(cliffA), 'M0,0', 7);
  const hA = cut(group(cliffA), P.heart, K.red, { sw: 3, so: 0.5 });
  const cal = group(cam); const cells = [];
  cut(cal, 'M-380,-470 L380,-470 L380,470 L-380,470 Z', '#efe2cb', { sw: 5 });
  cut(cal, 'M-380,-470 L380,-470 L380,-360 L-380,-360 Z', K.board, { sw: 3 });
  txt(cal, 0, -398, 'SU AGENDA', 52, { fill: K.cream, ls: 6 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const x = -360 + c * 146, y = -340 + r * 200; const busy = (r * 5 + c) !== 13; cells.push(cut(cal, `M${x},${y} h130 v180 h-130 Z`, busy ? K.kraftL : '#fbf3e4', { sw: 2, so: 0.35, rough: 's' })); if (busy) txt(cal, x + 65, y + 100, ['PLAN', 'CENA', 'AMIGOS', 'GYM', 'CURRO'][(r * 5 + c) % 5], 26).setAttribute('data-layout-ignore', ''); }
  const meB = person(group(cam), K.deep, { sw: 3 });
  const pages = [0, 1, 2, 3, 4].map((i) => { const p = group(cam); cut(p, 'M-110,-140 L110,-140 L110,140 L-110,140 Z', '#fbf3e4', { sw: 3, so: 0.4 }); txt(p, 0, 40, String(i + 2), 110); return p; });
  const st = tag(group(cam), 'VÉRTIGO… UN DÍA', { size: 74, ls: 4 });
  const st2 = tag(group(cam), 'TE APAGAS CADA DÍA', { size: 66, ls: 3 });
  const sc = { g, t0: T.c5, t1: T.c6, bg: '#4a3322', light: 0.1, upd(t) {
    const B = smooth(T.vivir - 0.35, T.vivir + 0.1, t); // cambio de plano interno
    const tilt = smooth(T.vertigo - 0.2, T.vertigo + 0.5, t) * (1 - B);
    const z = (1 - B) * (lerp(1.0, 1.08, (t - T.c5) / 3.5) + 0.08 * tilt) + B * lerp(1.0, 1.08, clamp((t - T.vivir) / 6));
    const sway = tilt * (6 * Math.sin((t - T.vertigo) * 3.2));
    tf(cam, 540 - 540 * z + 60 * tilt, 960 - (1000 + 120 * tilt) * z, z, sway);
    op(cliffA, 1 - B); op(cal, B); op(meB, B);
    tf(meA, 430, 1000, 0.72); const rel = smooth(T.soltar - 0.05, T.soltar + 0.5, t);
    tf(hA, 470 + 260 * rel, 760 + 900 * rel * rel, 0.26, 120 * rel); op(hA, 1 - smooth(T.reserva, T.vertigo, t));
    rope.setAttribute('d', `M470,770 Q${(560 + 200 * rel).toFixed(1)},${(900 + 400 * rel).toFixed(1)} ${(600 + 260 * rel).toFixed(1)},${(1300 + 600 * rel).toFixed(1)}`); op(rope, 1 - rel);
    tf(cal, 540, 900, 1, -1.5);
    const shr = easeOut(smooth(T.encog - 0.1, T.agenda + 0.2, t));
    const dim = smooth(T.apagando - 0.2, T.dias + 0.6, t);
    tf(meB, lerp(540, -360 + 3 * 146 + 65 + 540, shr), lerp(1330, 900 - 340 + 2 * 200 + 180 - 4, shr), lerp(0.9, 0.34, shr));
    meB.firstChild.firstChild.setAttribute('fill', K.deep); op(meB, B * (1 - 0.55 * dim));
    pages.forEach((p, i) => { const u = clamp((t - T.todos - i * 0.18) / 0.6); tf(p, 820 + 400 * u, 300 - 200 * u + 600 * u * u, 1, -10 + 70 * u); op(p, smooth(T.apagando, T.apagando + 0.2, t) * (u < 1 ? 1 : 0)); });
    stamp(st, smooth(T.vertigo - 0.05, T.vertigo + 0.15, t) * (1 - B), 3, 500, 380);
    stamp(st2, smooth(T.apagando - 0.05, T.apagando + 0.15, t), -2.5, 500, 380);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
    this.lightNow = 0.1 * (1 - dim); this.bgNow = dim > 0.5 ? '#2a1d14' : '#4a3322';
  } };
  return sc;
}
function sSitio(g) { // 46.30 – 50.15 · donde mendigas atención no es tu sitio: recuperas el corazón y te vas
  const cam = group(g);
  const door = group(cam); cut(door, 'M-170,0 L170,0 L170,-560 L-170,-560 Z', K.black, { sw: 5 }); el('rect', { x: -140, y: -530, width: 280, height: 530, fill: '#f3dfb8', opacity: 0.9 }, door);
  const hand = cut(group(cam), 'M-500,-30 L-60,-40 C-30,-42 -10,-30 -10,-10 L-10,10 C-10,30 -30,40 -60,38 L-500,30 Z M-90,-40 C-80,-70 -40,-74 -30,-44 Z', K.kraftL, { sw: 4 });
  const cup = cut(group(cam), 'M-80,-90 L80,-90 L62,70 L-62,70 Z M-90,-100 L90,-100 L90,-84 L-90,-84 Z', '#8e8475', { sw: 4 });
  const me = person(group(cam), K.black, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const st = tag(group(cam), 'NO ES TU SITIO', { size: 96, ls: 6 });
  return { g, t0: T.c6, t1: T.c7, bg: '#9a7049', light: 0.25, upd(t) {
    const lt = t - T.c6;
    const z = lerp(1.06, 1.0, easeOut(lt / 1.2)) - 0.05 * smooth(T.nunca, T.sitio + 0.5, t);
    tf(cam, 540 - 540 * z, 960 - 1000 * z, z, 0);
    tf(door, 840, 1250, 1);
    const ha = easeOut(smooth(T.c6 + 0.05, T.mendigar, t)), back_ = smooth(T.nunca - 0.1, T.sitio, t);
    tf(hand, lerp(-200, 460, ha) - 500 * back_, 880, 1); tf(cup, lerp(-200, 380, ha) - 500 * back_ + (back_ > 0 ? -300 * back_ : 0), 790 + 600 * back_ * back_, 1, -40 * back_);
    const fly = easeOut(smooth(T.nunca - 0.1, T.nunca + 0.45, t));
    const walk = smooth(T.sitio - 0.1, T.c7 - 0.2, t);
    const mx = lerp(560, 840, walk), stand = lerp(0.86, 0.98, smooth(T.nunca - 0.2, T.nunca + 0.3, t));
    me.setAttribute('transform', `translate(${mx.toFixed(1)} 1250) scale(${(stand * (1 - 0.25 * walk)).toFixed(3)})`); op(me, 1 - smooth(T.c7 - 0.6, T.c7 - 0.2, t));
    tf(heart, lerp(380, mx, fly), lerp(760, 1250 - 330 * stand, fly) - 120 * Math.sin(Math.PI * fly), lerp(0.34, 0.34, fly), 0); op(heart, 1 - smooth(T.c7 - 0.6, T.c7 - 0.2, t));
    stamp(st, smooth(T.nunca - 0.05, T.nunca + 0.15, t), -3);
    g.appendChild(st.parentNode);
  } };
}
function sCierre(g) { // 54.07 – 61.60 · llamada a la acción
  const cam = group(g);
  const heartG = group(cam); const heart = cut(heartG, P.heart, K.red, { sw: 5, so: 0.6 });
  const clicks = [0, 1, 2, 3, 4].map((i) => el('path', { d: 'M0,-170 L0,-215', stroke: K.ink, 'stroke-width': 8, 'stroke-linecap': 'round' }, heartG));
  const arrow = cut(group(cam), P.arrow, K.cream, { sw: 4 });
  const name = tag(group(cam), 'ANIMUS SPECTRUM', { size: 54, ls: 5, fill: K.cream });
  const follow = tag(group(cam), '+ SÍGUEME', { size: 56, ls: 4, fill: K.deep, color: K.cream });
  return { g, t0: T.c7, t1: T.end + 1, bg: '#9a7049', light: 0.35, upd(t) {
    const lt = t - T.c7;
    const z = lerp(1.06, 1.0, easeOut(lt / 2));
    tf(cam, 540 - 540 * z, 960 - 960 * z, z, 0.6 * Math.sin(lt * 0.6));
    const ap = back(smooth(T.c7 + 0.05, T.c7 + 0.5, t));
    const press = smooth(T.clic - 0.04, T.clic + 0.06, t) * (1 - smooth(T.clic + 0.1, T.clic + 0.35, t)) + smooth(T.meGusta - 0.04, T.meGusta + 0.06, t) * (1 - smooth(T.meGusta + 0.1, T.meGusta + 0.35, t));
    const beatS = 0.04 * Math.exp(-((t * 1.1) % 1) * 5);
    tf(heartG, lerp(540, 390, smooth(T.compartelo - 0.2, T.compartelo + 0.3, t)), 700, (1.55 + beatS - 0.22 * press) * ap, 0);
    clicks.forEach((c, i) => { const c1 = smooth(T.clic, T.clic + 0.1, t) * (1 - smooth(T.clic + 0.3, T.clic + 0.6, t)) + smooth(T.meGusta, T.meGusta + 0.1, t) * (1 - smooth(T.meGusta + 0.3, T.meGusta + 0.6, t));
      c.setAttribute('transform', `rotate(${(-60 + i * 30)}) translate(0 ${(-20 * c1).toFixed(1)})`); op(c, c1); });
    const ar = smooth(T.compartelo - 0.1, T.compartelo + 0.35, t);
    tf(arrow, lerp(560, 740, easeOut(ar)), 700, 1.0, 0); op(arrow, ar);
    const n = smooth(T.c7 + 0.6, T.c7 + 1.1, t);
    tf(name, 470, 1060, lerp(1.2, 1, n), -1.5); op(name, n);
    const f = smooth(T.sigueme - 0.45, T.sigueme - 0.25, t);
    tf(follow, 470, 1160, lerp(1.4, 1, f) * (1 + 0.03 * Math.sin(Math.max(0, t - T.sigueme) * 6)), 2); op(follow, f);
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
