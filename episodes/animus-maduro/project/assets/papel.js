// animus spectrum · "Te llaman maduro" — cartón recortado y papel kraft, determinista.
// Todo se dibuja con SVG generado por código. renderAt(t) solo depende de t (sin rAF, sin azar sin semilla).
const NS = 'http://www.w3.org/2000/svg';
const W = 1080, H = 1920;
const K = { kraft: '#a67b4f', kraftL: '#c49a6c', kraftD: '#7a5636', board: '#4a3322', deep: '#2a1d14', black: '#191411', cream: '#eadbc2', ink: '#17110d', red: '#d3202a', wood: '#d4b27a' };
// tiempos reales de la voz (alineados con los silencios del audio)
const T = {
  maduro: 1.54, aguantes: 2.84, otros: 3.65, soportar: 4.78,
  c1: 6.0, trampa: 6.56, elegante: 6.82,
  c2: 7.9, obliga: 8.53, ceder: 9.16, suben: 10.17, pedestal: 10.79, dicen: 12.11, entiende: 13.18, drama: 14.89, ve: 15.88, alla: 16.20,
  c3: 17.2, cuenta: 18.12, tragar: 19.63, faltas: 19.97, respeto: 20.49, cambios: 21.50, cargas: 22.52, ajenas: 22.86, solo2: 23.70, mantener: 24.30, ese: 24.75, papel: 25.05,
  c4: 26.05, quejas: 26.83, limite: 27.75, repente: 28.73, bajaste: 29.68, nivel: 30.22, como: 31.30, claro: 31.84, menos: 32.64, maduro2: 32.90,
  c5: 34.1, entiendas: 34.70, porque: 35.26, alguien: 35.68, significa: 36.24, pagar: 37.37, precio: 37.79, desorden: 38.35,
  c6: 39.0, paz: 39.32, premio: 39.93, aguantando: 40.84, mas: 41.45,
  c7: 41.9, clic: 43.08, meGusta: 44.43, compartelo: 45.30, sigueme: 47.74, end: 50.3,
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
  for (const mk of [sHook, sTrampa, sPedestal, sCarga, sLimite, sPrecio, sPaz, sCierre]) scenes.push(mk(group(world)));
  stampLayer = group(svg);
  // hoja de cartón que barre la pantalla en cada corte
  wipe = group(svg);
  cut(wipe, 'M0,-60 L1500,-60 L1500,1980 L0,1980 C30,1700 -25,1500 18,1300 C-20,1000 25,800 -10,560 C20,300 -15,120 0,-60 Z', K.board, { sw: 5 });
  el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#vig)' }, svg);
  el('rect', { x: 0, y: 0, width: W, height: H, filter: 'url(#grain)', opacity: 0.5 }, svg);
}

// ---------------------------------------------------------------- escenas
// Cada escena: { g, t0, t1, bg, light, upd(t) } — t ya viene cuantizado a 12 fps (stop-motion).
// El único elemento rojo es el corazón: tu paz. Las cargas, la medalla y el pedestal son cartón y papel.
function stamp(st, a, rot, x = 500, y = 420) { st.setAttribute('transform', `translate(${x} ${y}) rotate(${rot}) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a); }
function txt(parent, x, y, s, size, o = {}) { const e = el('text', { x, y, 'text-anchor': o.anchor || 'middle', 'font-family': 'Special Elite', 'font-size': size, fill: o.fill || K.ink, 'letter-spacing': o.ls ?? 1 }, parent); e.textContent = s; return e; }
const pulse = (t, t0, d = 0.12) => smooth(t0 - 0.03, t0 + d * 0.4, t) * (1 - smooth(t0 + d * 0.6, t0 + d * 3, t));
const shakeAt = (t, t0, amp = 20, k = 6) => (t < t0 ? 0 : amp * Math.exp(-(t - t0) * k));
const jit = (t, a, s = 0) => ((hash(Math.floor(t * 12) + s) - 0.5) * a);
function box(parent, w, h, label, fill = K.kraft, fs = 34) { // caja de cartón con cinta y etiqueta
  const g = group(parent);
  cut(g, `M${-w / 2},${-h} L${w / 2},${-h} L${w / 2},0 L${-w / 2},0 Z`, fill, { sw: 4 });
  el('rect', { x: -w / 2 + 4, y: -h * 0.62, width: w - 8, height: 22, fill: K.wood, opacity: 0.9 }, g);
  el('path', { d: `M${-w / 2 + 10},${-h + 12} L${w / 2 - 10},${-h + 12}`, stroke: K.ink, 'stroke-width': 2, opacity: 0.35 }, g);
  if (label) { const lines = label.split('|'); lines.forEach((l, i) => txt(g, 0, -h * 0.32 + (i - (lines.length - 1) / 2) * fs * 1.05, l, fs, { ls: 1 })); }
  return g;
}
function medal(parent, s = 1) { // medalla de cartón "MADURO"
  const g = group(parent);
  cut(g, 'M-30,-96 L-8,-40 L8,-40 L30,-96 L12,-96 L0,-66 L-12,-96 Z', K.board, { sw: 3, rough: 's' });
  cut(g, 'M-62,0 A62,62 0 1,0 62,0 A62,62 0 1,0 -62,0 Z', K.wood, { sw: 4, rough: 's' });
  el('circle', { cx: 0, cy: 0, r: 46, fill: 'none', stroke: K.ink, 'stroke-width': 2, opacity: 0.5 }, g);
  txt(g, 0, 9, 'MADURO', 24, { ls: 1 }).setAttribute('data-layout-ignore', '');
  tf(g, 0, 0, s); return g;
}
function crowd(parent, n, seed, y, x0, x1) { // cabezas de cartón (el público que aplaude)
  const r = mulberry32(seed); const hs = [];
  for (let i = 0; i < n; i++) { const g = group(parent); const x = lerp(x0, x1, (i + 0.5) / n) + (r() - 0.5) * 30; const s = 0.8 + r() * 0.35;
    cut(g, 'M-60,90 C-60,40 -40,20 0,20 C40,20 60,40 60,90 Z M-38,-20 A38,40 0 1,0 38,-20 A38,40 0 1,0 -38,-20 Z', [K.kraftL, K.cream, K.wood, K.kraft][i % 4], { sw: 3, rough: 's' });
    hs.push({ g, x, y: y + (r() - 0.5) * 20, s, ph: r() * 6 }); }
  return hs;
}
const HAND = 'M-500,-30 L-60,-40 C-30,-42 -10,-30 -10,-10 L-10,10 C-10,30 -30,40 -60,38 L-500,30 Z M-90,-40 C-80,-70 -40,-74 -30,-44 Z';

function sHook(g) { // 0 – 6.0 · te ponen la medalla de "maduro" y te cargan lo que otros no soportarían
  const cam = group(g);
  const floor = cut(group(cam), 'M-400,1250 L1500,1250 L1500,1800 L-400,1800 Z', K.deep, { sw: 4 });
  const shadow = el('ellipse', { cx: 540, cy: 1258, rx: 170, ry: 24, fill: K.ink, opacity: 0.4 }, cam);
  const me = person(group(cam), K.black, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const md = medal(group(cam));
  const hand = cut(group(cam), HAND, K.kraftL, { sw: 4 });
  const boxes = [box(group(cam), 300, 180, 'LO SUYO', K.kraft, 40), box(group(cam), 250, 160, 'SUS PRISAS', K.kraftL, 34), box(group(cam), 330, 200, 'SU DESORDEN', K.wood, 38)];
  const st = tag(group(cam), 'TÚ PUEDES CON TODO', { size: 66, ls: 3 });
  return { g, t0: 0, t1: T.c1, bg: '#3d2b1e', light: 0.05, upd(t) {
    const B = t >= T.aguantes - 0.05 ? 1 : 0; // corte interno: primer plano → plano general
    const drops = [T.aguantes + 0.05, T.otros, T.soportar - 0.1];
    let squash = 0, shake = 0;
    drops.forEach((d) => { const u = smooth(d + 0.25, d + 0.33, t); squash += 0.06 * u; shake += shakeAt(t, d + 0.3, 16, 7); });
    const bend = 1 - squash;
    me.setAttribute('transform', `translate(540 1250) scale(0.98 ${(0.98 * bend).toFixed(3)})`);
    const hb = 0.05 * Math.exp(-((t * 1.25) % 1) * 6);
    tf(heart, 515, 1250 - 330 * bend, 0.2 + hb, 0);
    // la mano trae la medalla y la clava en el pecho justo en "maduro"
    const pin = easeOut(smooth(0.0, T.maduro + 0.02, t));
    const mx = lerp(720, 575, pin), my = lerp(830, 1250 - 330 * bend, pin);
    tf(md, mx, my, 0.82, lerp(-25, 6, pin) + (t > T.maduro ? 3 * Math.sin((t - T.maduro) * 9) * Math.exp(-(t - T.maduro) * 3) : 0));
    const hOut = smooth(T.maduro + 0.15, T.maduro + 0.7, t);
    tf(hand, mx + 560 + 600 * hOut, my + 10, 1, 180); op(hand, 1 - hOut);
    let z, fx, fy;
    if (!B) { z = lerp(2.35, 2.15, t / T.aguantes) + 0.12 * pulse(t, T.maduro, 0.2); fx = 560; fy = 950; }
    else { z = lerp(1.3, 1.2, (t - T.aguantes) / 3); fx = 540; fy = lerp(930, 820, (t - T.aguantes) / 3); }
    tf(cam, 540 - fx * z + jit(t, shake), 960 - fy * z + jit(t, shake, 5), z, 0.4 * Math.sin(t * 0.7));
    boxes.forEach((b, i) => { const u = smooth(drops[i] - 0.05, drops[i] + 0.3, t); const yTop = 1250 - 455 * bend - [0, 180, 340][i];
      tf(b, 540 + [0, -20, 15][i], lerp(-500, yTop, u * u), 1, (1 - u) * [8, -12, 6][i] + [0, -3, 2][i]); op(b, B ? 1 : 0); });
    op(shadow, 0.4 + 0.2 * squash);
    stamp(st, smooth(T.otros - 0.05, T.otros + 0.15, t), -3, 540, 1545);
    g.appendChild(st.parentNode);
  } };
}
function sTrampa(g) { // 6.0 – 7.9 · una trampa elegante: el cebo es la medalla
  const cam = group(g);
  const base = group(cam);
  cut(base, 'M-360,0 L360,0 L360,90 L-360,90 Z', K.wood, { sw: 5 });
  for (let i = 0; i < 6; i++) el('path', { d: `M${-330 + i * 130},12 L${-300 + i * 130},78`, stroke: K.ink, 'stroke-width': 2, opacity: 0.25 }, base);
  const spring = el('path', { d: 'M-40,0 C-40,-50 40,-50 40,0 C40,-40 -30,-40 -30,0', fill: 'none', stroke: K.ink, 'stroke-width': 8 }, base);
  const bar = group(cam); cut(bar, 'M0,-12 L420,-12 L420,12 L0,12 Z', '#8e8475', { sw: 4 });
  const md = medal(group(cam), 0.9);
  const bow = cut(group(cam), 'M0,0 C-60,-70 -150,-40 -110,10 C-80,40 -30,20 0,0 C30,20 80,40 110,10 C150,-40 60,-70 0,0 Z M-18,-16 L18,-16 L18,18 L-18,18 Z', K.cream, { sw: 3 });
  const st = tag(group(cam), 'TRAMPA ELEGANTE', { size: 86, ls: 6 });
  return { g, t0: T.c1, t1: T.c2, bg: '#5d4029', light: 0.12, upd(t) {
    const snap = smooth(T.trampa - 0.02, T.trampa + 0.06, t);
    const sh = shakeAt(t, T.trampa + 0.05, 26, 8);
    const z = lerp(1.25, 1.1, easeOut((t - T.c1) / 1.0)) + 0.08 * snap;
    tf(cam, 540 - 540 * z + jit(t, sh), 960 - 1000 * z + jit(t, sh, 3), z, -1.5 + 1.0 * Math.sin(t));
    tf(base, 540, 1080, 1, 0);
    tf(bar, 160, 1080, 1, lerp(-160, -4, snap * snap));
    tf(md, 600, 1000 + 8 * Math.sin(t * 5) * (1 - snap), 1, 8 * (1 - snap));
    const ba = back(smooth(T.elegante - 0.05, T.elegante + 0.25, t)); tf(bow, 820, 980, 0.8 * ba, 10); op(bow, smooth(T.elegante - 0.05, T.elegante, t));
    stamp(st, smooth(T.elegante - 0.05, T.elegante + 0.12, t), 2.5, 540, 430);
    g.appendChild(st.parentNode);
  } };
}
function sPedestal(g) { // 7.9 – 17.2 · te suben a un pedestal y te cuelgan etiquetas
  const cam = group(g);
  const crowdL = group(cam);
  const heads = crowd(crowdL, 7, 77, 1500, -80, 1160);
  const ped = group(cam);
  cut(ped, 'M-190,0 L190,0 L190,1400 L-190,1400 Z', K.cream, { sw: 5 });
  cut(ped, 'M-230,-40 L230,-40 L230,0 L-230,0 Z', K.kraftL, { sw: 4 });
  for (let i = 0; i < 5; i++) el('path', { d: `M${-140 + i * 70},20 L${-140 + i * 70},1380`, stroke: K.ink, 'stroke-width': 3, opacity: 0.22 }, ped);
  const me = person(group(cam), K.black, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const md = medal(group(cam), 0.42);
  const hands = [0, 1].map((i) => cut(group(cam), HAND, K.kraftL, { sw: 4 }));
  const labels = ['EL QUE ENTIENDE', 'EL QUE NO HACE DRAMA', 'EL QUE VE MÁS ALLÁ'].map((s) => tag(group(cam), s, { size: 52, ls: 2 }));
  const st = tag(group(cam), 'NADIE TE OBLIGA', { size: 72, ls: 4 });
  return { g, t0: T.c2, t1: T.c3, bg: '#6b4a30', light: 0.12, upd(t) {
    const rise = easeOut(smooth(T.suben - 0.05, T.pedestal + 0.5, t)); // el pedestal sube
    const topY = lerp(1250, 700, rise);
    tf(ped, 540, topY, 1, 0);
    me.setAttribute('transform', `translate(540 ${(topY - 40).toFixed(1)}) scale(0.62)`);
    const hb = 0.04 * Math.exp(-((t * 1.2) % 1) * 6);
    tf(heart, 524, topY - 40 - 330 * 0.62, 0.13 + hb, 0); tf(md, 560, topY - 40 - 215, 1, 4);
    // manos suaves que empujan hacia arriba ("nadie te obliga")
    const hIn = smooth(T.c2, T.obliga, t) * (1 - smooth(T.pedestal, T.pedestal + 0.5, t));
    tf(hands[0], 540 - 240 + 40 * hIn - 300 * (1 - hIn), topY - 120, 0.7, -20); tf(hands[1], 540 + 240 - 40 * hIn + 300 * (1 - hIn), topY - 120, 0.7, 200); hands.forEach((h) => op(h, hIn));
    heads.forEach((h, i) => { const clap = Math.abs(Math.sin((t - T.dicen) * 7 + h.ph)) * smooth(T.dicen - 0.3, T.dicen, t); tf(h.g, h.x, h.y - 14 * clap, h.s, 4 * Math.sin(t * 2 + h.ph)); });
    const at = [T.entiende - 0.1, T.drama - 0.1, T.ve - 0.1];
    labels.forEach((l, i) => { const a = smooth(at[i], at[i] + 0.18, t); const sw = 4 * Math.sin((t - at[i]) * 4) * Math.exp(-Math.max(0, t - at[i]) * 2);
      tf(l, 540 + [-40, 30, -20][i], topY + 170 + i * 120, lerp(1.4, 1, easeOut(a)), [-3, 2.5, -1.5][i] + sw); op(l, a); });
    // encuadres: plano bajo → sigue la subida → etiquetas → vista general
    let z, fx, fy, rot = 0;
    if (t < T.suben - 0.05) { z = lerp(1.3, 1.22, (t - T.c2) / 2); fx = 540; fy = 1050; rot = 1.5; }
    else if (t < T.dicen - 0.1) { z = lerp(1.15, 1.05, rise); fx = 540; fy = lerp(1050, 800, rise); rot = -1; }
    else if (t < T.drama - 0.15) { z = lerp(1.25, 1.3, (t - T.dicen) / 2.7); fx = 520; fy = lerp(780, 860, smooth(T.entiende - 0.2, T.entiende + 0.4, t)); rot = 1.2; }
    else if (t < T.ve - 0.1) { z = 1.35; fx = lerp(560, 540, (t - T.drama) / 1); fy = 960; rot = -1.6; }
    else { z = lerp(0.98, 0.9, (t - T.ve) / 1.3); fx = 540; fy = 1000; rot = 0.5; }
    tf(cam, 540 - fx * z, 960 - fy * z, z, rot + 0.4 * Math.sin(t * 0.8));
    stamp(st, smooth(T.obliga - 0.05, T.obliga + 0.12, t) * (1 - smooth(T.suben - 0.2, T.suben, t)), -2, 540, 400);
    g.appendChild(st.parentNode);
  } };
}
function sCarga(g) { // 17.2 – 26.05 · sin darte cuenta, tragas cargas ajenas para mantener el papel
  const cam = group(g);
  const ped = group(cam); cut(ped, 'M-190,0 L190,0 L190,1400 L-190,1400 Z', K.cream, { sw: 5 }); cut(ped, 'M-230,-40 L230,-40 L230,0 L-230,0 Z', K.kraftL, { sw: 4 });
  const me = person(group(cam), K.black, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const md = medal(group(cam), 0.6);
  const B = [['FALTAS DE|RESPETO', 380, 190, K.kraft], ['CAMBIOS DE|PLANES', 340, 170, K.kraftL], ['CARGAS|AJENAS', 420, 210, K.wood], ['', 300, 140, K.kraft], ['', 260, 120, K.kraftL], ['', 340, 130, K.wood], ['', 220, 110, K.kraft]];
  const boxes = B.map(([l, w, h, f]) => ({ g: box(group(cam), w, h, l, f, 40), h }));
  const mask = group(cam); cut(mask, P.mask, '#efe2cb', { sw: 4 }); el('path', { d: 'M-70,90 Q0,140 70,90', fill: 'none', stroke: K.ink, 'stroke-width': 7, 'stroke-linecap': 'round' }, mask);
  const st = tag(group(cam), 'MANTENER EL PAPEL', { size: 70, ls: 4 });
  return { g, t0: T.c3, t1: T.c4, bg: '#5d4029', light: 0.08, upd(t) {
    const drops = [T.faltas, T.cambios, T.cargas, T.ajenas + 0.25, T.solo2 - 0.05, T.mantener - 0.1, T.ese];
    let load = 0, shake = 0; const yTop = 820;
    drops.forEach((d, i) => { const u = smooth(d + 0.22, d + 0.3, t); load += u; shake += shakeAt(t, d + 0.28, i < 3 ? 22 : 12, 7); });
    const bend = 1 - 0.035 * load;
    tf(ped, 540, yTop, 1, 0);
    me.setAttribute('transform', `translate(540 ${yTop - 40}) scale(0.78 ${(0.78 * bend).toFixed(3)})`);
    const dim = clamp(load / 7);
    const hb = 0.04 * Math.exp(-((t * 1.5) % 1) * 6);
    tf(heart, 522, yTop - 40 - 330 * 0.78 * bend, (0.17 + hb) * lerp(1, 0.6, dim), 0); heart.setAttribute('opacity', lerp(1, 0.75, dim).toFixed(3));
    tf(md, 552, yTop - 40 - 270 * 0.78 * bend, 0.6, 3);
    let stackY = yTop - 40 - 430 * 0.78 * bend;
    boxes.forEach((b, i) => { const d = drops[i]; const u = smooth(d - 0.05, d + 0.28, t); const tgtY = stackY; stackY -= b.h - 4;
      tf(b.g, 540 + [0, -25, 18, -10, 20, -15, 8][i], lerp(-400 - i * 200, tgtY, u * u), 1, (1 - u) * 14 * (i % 2 ? -1 : 1) + [1, -2.5, 2, -1.5, 3, -2, 1][i]); op(b.g, u > 0 ? 1 : 0); });
    const ma = smooth(T.papel - 0.05, T.papel + 0.2, t);
    tf(mask, 540, yTop - 40 - 452 * 0.78 * bend + lerp(-200, 0, easeOut(ma)), 0.27, -3); op(mask, ma);
    let z, fx, fy, rot = 0;
    if (t < T.tragar - 0.1) { z = lerp(1.5, 1.6, (t - T.c3) / 2.4); fx = 540; fy = yTop - 300; rot = -1; }
    else if (t < T.cargas - 0.1) { z = lerp(1.25, 1.2, (t - T.tragar) / 2.9); fx = 540; fy = yTop - 360; rot = 1.2; }
    else if (t < T.papel - 0.1) { z = lerp(0.95, 0.88, (t - T.cargas) / 2.5); fx = 540; fy = lerp(700, 560, smooth(T.cargas, T.papel, t)); rot = -0.8; }
    else { z = lerp(1.9, 2.0, (t - T.papel) / 1); fx = 540; fy = yTop - 40 - 452 * 0.78 * bend + 60; rot = 2; }
    tf(cam, 540 - fx * z + jit(t, shake), 960 - fy * z + jit(t, shake, 9), z, rot + 0.3 * Math.sin(t));
    stamp(st, smooth(T.mantener - 0.05, T.mantener + 0.12, t), -2.5, 540, 1545);
    g.appendChild(st.parentNode);
  } };
}
function sLimite(g) { // 26.05 – 34.1 · pones un límite y te bajan del pedestal
  const cam = group(g);
  const crowdL = group(cam); const heads = crowd(crowdL, 6, 31, 1560, -40, 1120);
  const ped = group(cam); cut(ped, 'M-190,0 L190,0 L190,1400 L-190,1400 Z', K.cream, { sw: 5 }); cut(ped, 'M-230,-40 L230,-40 L230,0 L-230,0 Z', K.kraftL, { sw: 4 });
  const pile = [box(group(cam), 330, 150, '', K.kraft), box(group(cam), 280, 130, '', K.wood)];
  const me = person(group(cam), K.black, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const line = el('path', { d: 'M-210,0 L210,0', stroke: K.cream, 'stroke-width': 14, 'stroke-linecap': 'round', filter: 'url(#thr)' }, cam);
  const lineTag = tag(group(cam), 'LÍMITE', { size: 54, ls: 6 });
  const gauge = group(cam); cut(gauge, 'M-60,-330 L60,-330 L60,330 L-60,330 Z', '#efe2cb', { sw: 4 });
  for (let i = 0; i <= 10; i++) el('path', { d: `M-60,${-300 + i * 60} L${i % 5 ? -30 : -10},${-300 + i * 60}`, stroke: K.ink, 'stroke-width': 4 }, gauge);
  txt(gauge, 0, -350, 'NIVEL', 40, { ls: 4, fill: K.cream });
  const needle = cut(group(gauge), 'M-80,0 L40,-22 L40,22 Z', K.black, { sw: 2, rough: 's' });
  const bub = group(cam); cut(bub, 'M-130,-80 L130,-80 L130,80 L-20,80 L-60,130 L-55,80 L-130,80 Z', '#fbf3e4', { sw: 4 }); txt(bub, 0, 28, 'NO.', 88, { ls: 4 });
  const mdL = group(cam), mdR = group(cam);
  cut(mdL, 'M0,-62 A62,62 0 0,0 0,62 L10,30 L-6,8 L8,-20 Z', K.wood, { sw: 4 }); txt(mdL, -30, 9, 'MAD', 24);
  cut(mdR, 'M0,-62 A62,62 0 0,1 0,62 L10,30 L-6,8 L8,-20 Z', K.wood, { sw: 4 }); txt(mdR, 30, 9, 'URO', 24);
  const st = tag(group(cam), 'MENOS MADURO', { size: 84, ls: 5 });
  return { g, t0: T.c4, t1: T.c5, bg: '#4a3322', light: 0.06, upd(t) {
    const drop = smooth(T.bajaste - 0.1, T.nivel + 0.25, t); // el pedestal se hunde
    const topY = lerp(820, 1250, drop * drop);
    tf(ped, 540, topY, 1, 0);
    const put = easeOut(smooth(T.quejas - 0.1, T.quejas + 0.4, t)); // deja las cajas a un lado
    tf(pile[0], lerp(540, 300, put), lerp(topY - 380, topY, put), 0.8, lerp(0, -6, put)); tf(pile[1], lerp(540, 300, put), lerp(topY - 500, topY - 116, put), 0.8, lerp(0, 4, put));
    const stand = smooth(T.quejas, T.limite, t);
    me.setAttribute('transform', `translate(600 ${(topY - 40).toFixed(1)}) scale(0.78 ${(0.78 * lerp(0.9, 1, stand)).toFixed(3)})`);
    const hb = 0.05 * Math.exp(-((t * 1.2) % 1) * 6);
    tf(heart, 582, topY - 40 - 330 * 0.78, 0.17 + hb + 0.03 * stand, 0);
    const la = smooth(T.limite - 0.1, T.limite + 0.3, t);
    line.setAttribute('transform', `translate(540 ${(topY - 14).toFixed(1)}) scale(${la.toFixed(3)} 1)`); op(line, la);
    tf(lineTag, 540, topY + 60, lerp(1.3, 1, la), -2); op(lineTag, la * (1 - smooth(T.bajaste - 0.2, T.bajaste, t)));
    heads.forEach((h, i) => { const turn = smooth(T.repente - 0.1 + i * 0.06, T.repente + 0.2 + i * 0.06, t); h.g.setAttribute('transform', `translate(${h.x.toFixed(1)} ${h.y.toFixed(1)}) scale(${(h.s * lerp(1, -1, turn)).toFixed(3)} ${h.s.toFixed(3)})`); });
    const ga = smooth(T.repente - 0.1, T.repente + 0.2, t);
    tf(gauge, 900, 700, 0.9 * ga, 0); op(gauge, ga * (1 - smooth(T.como - 0.3, T.como, t)));
    tf(needle, 70, lerp(-260, 280, easeOut(drop)), 1, 0);
    const bb = smooth(T.claro - 0.1, T.claro + 0.15, t) * (1 - smooth(T.menos - 0.05, T.menos + 0.1, t));
    tf(bub, 820, topY - 520, lerp(0.6, 1, back(bb)), 2); op(bub, bb);
    const md = smooth(T.como - 0.2, T.como + 0.2, t), tear = easeOut(smooth(T.menos - 0.05, T.maduro2 + 0.3, t));
    tf(mdL, 540 - 140 * tear, 1000 + 160 * tear * tear, 1.6, -30 * tear); tf(mdR, 540 + 140 * tear, 1000 + 190 * tear * tear, 1.6, 34 * tear); op(mdL, md); op(mdR, md);
    let z, fx, fy, rot = 0;
    if (t < T.limite - 0.15) { z = lerp(1.25, 1.3, (t - T.c4) / 1.6); fx = 560; fy = 650; rot = -1; }
    else if (t < T.repente - 0.1) { z = lerp(1.55, 1.6, (t - T.limite) / 1); fx = 540; fy = 760; rot = 1.5; }
    else if (t < T.como - 0.15) { z = lerp(0.95, 0.9, (t - T.repente) / 2.5); fx = 560; fy = lerp(900, 1100, drop); rot = lerp(0, -3, drop); }
    else { z = lerp(1.1, 1.18, (t - T.como) / 2.8); fx = 600; fy = lerp(800, 900, smooth(T.menos - 0.3, T.menos, t)); rot = 1; }
    const sh = shakeAt(t, T.nivel, 24, 6) + shakeAt(t, T.menos, 14, 7);
    tf(cam, 540 - fx * z + jit(t, sh), 960 - fy * z + jit(t, sh, 4), z, rot);
    stamp(st, smooth(T.maduro2 - 0.05, T.maduro2 + 0.12, t), -3, 540, 420);
    g.appendChild(st.parentNode);
  } };
}
function sPrecio(g) { // 34.1 – 39.0 · entender su porqué ≠ pagar el precio de su desorden
  const cam = group(g);
  const other = person(group(cam), K.cream, { sw: 3 });
  const knot = el('path', { d: scribble(91, 0, 0, 120, 90, 46), fill: 'none', stroke: K.ink, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.9 }, cam);
  const lens = group(cam); cut(lens, 'M-130,0 A130,130 0 1,0 130,0 A130,130 0 1,0 -130,0 Z M-104,0 A104,104 0 1,1 104,0 A104,104 0 1,1 -104,0 Z', K.wood, { sw: 4, evenodd: true });
  el('circle', { cx: 0, cy: 0, r: 104, fill: '#f3dfb8', opacity: 0.22 }, lens); cut(lens, 'M80,90 L110,70 L230,200 L200,225 Z', K.board, { sw: 4 });
  const me = person(group(cam), K.black, { sw: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const rec = group(cam); const recBody = cut(rec, 'M-170,0 L170,0 L170,620 L150,640 L130,620 L110,640 L90,620 L70,640 L50,620 L30,640 L10,620 L-10,640 L-30,620 L-50,640 L-70,620 L-90,640 L-110,620 L-130,640 L-150,620 L-170,640 Z', '#fbf3e4', { sw: 3 });
  const items = [['SU DESORDEN', ''], ['· plantones', '1'], ['· gritos', '1'], ['· cargas', '3'], ['· excusas', '∞']];
  items.forEach(([a, b], i) => { txt(rec, -140, 70 + i * 70, a, i ? 34 : 38, { anchor: 'start' }); if (b) txt(rec, 140, 70 + i * 70, b, 34, { anchor: 'end' }); });
  el('path', { d: 'M-140,430 L140,430', stroke: K.ink, 'stroke-width': 3, 'stroke-dasharray': '10 8' }, rec);
  txt(rec, -140, 500, 'TOTAL:', 44, { anchor: 'start' }); const recHeart = cut(group(rec), P.heart, K.red, { sw: 2, so: 0.5 });
  const no = tag(group(cam), 'NO TE TOCA PAGAR', { size: 58, ls: 3, fill: K.cream });
  const st = tag(group(cam), 'ENTENDER ≠ PAGAR', { size: 68, ls: 4 });
  return { g, t0: T.c5, t1: T.c6, bg: '#7d5a3a', light: 0.15, upd(t) {
    const A = t < T.significa - 0.1;
    other.setAttribute('transform', 'translate(760 1250) scale(0.9)'); 
    tf(knot, 760, 1250 - 452 * 0.9 + 10, 0.7 + 0.04 * Math.sin(t * 5), t * 20);
    const la = easeOut(smooth(T.entiendas - 0.2, T.entiendas + 0.25, t)), lb = smooth(T.porque - 0.1, T.porque + 0.4, t);
    tf(lens, lerp(1250, 760, la), 1250 - 452 * 0.9 + 10, 1 + 0.15 * lb, 0); op(lens, A ? 1 : 0);
    knot.setAttribute('stroke-width', (6 - 2 * lb).toFixed(1));
    me.setAttribute('transform', 'translate(320 1250) scale(0.9)');
    const hb = 0.05 * Math.exp(-((t * 1.2) % 1) * 6); tf(heart, 300, 1250 - 330 * 0.9, 0.2 + hb, 0);
    const ra = easeOut(smooth(T.pagar - 0.3, T.precio + 0.2, t)), back_ = easeOut(smooth(T.desorden - 0.05, T.desorden + 0.4, t));
    tf(rec, lerp(760, 470, ra) + 380 * back_, lerp(900, 560, ra), lerp(0.4, 1, ra), lerp(10, -3, ra) + 14 * back_); op(rec, A ? 0 : 1);
    tf(recHeart, 90, 488, 0.28, 0);
    tf(no, 540, 1545, lerp(1.4, 1, smooth(T.precio - 0.05, T.precio + 0.12, t)), -4); op(no, smooth(T.precio - 0.05, T.precio + 0.12, t));
    let z, fx, fy, rot = 0;
    if (A) { z = lerp(1.15, 1.35, smooth(T.entiendas - 0.1, T.alguien + 0.4, t)); fx = lerp(560, 740, smooth(T.entiendas - 0.1, T.porque + 0.3, t)); fy = 900; rot = -1; }
    else { z = lerp(1.0, 1.08, (t - T.significa) / 2.7); fx = 540; fy = 930; rot = 1; }
    const sh = shakeAt(t, T.desorden + 0.05, 14, 8);
    tf(cam, 540 - fx * z + jit(t, sh), 960 - fy * z, z, rot + 0.4 * Math.sin(t * 0.9));
    stamp(st, smooth(T.significa - 0.05, T.significa + 0.12, t) * (1 - smooth(T.desorden - 0.15, T.desorden, t)), 2.5, 540, 380);
    g.appendChild(st.parentNode); g.appendChild(no.parentNode);
  } };
}
function sPaz(g) { // 39.0 – 41.9 · tu paz no es un premio que se gana aguantando
  const cam = group(g);
  const floor = cut(group(cam), 'M-400,1250 L1500,1250 L1500,1800 L-400,1800 Z', K.board, { sw: 4 });
  const fallen = [box(group(cam), 300, 150, '', K.kraft), box(group(cam), 260, 130, '', K.wood), box(group(cam), 220, 110, '', K.kraftL)];
  const me = person(group(cam), K.black, { sw: 3 });
  const cupL = group(cam), cupR = group(cam);
  cut(cupL, 'M-150,-200 L0,-200 L0,140 L-40,140 L-40,200 L-100,200 L-100,240 L0,240 L0,270 L-130,270 L-130,240 L-110,240 C-120,150 -150,60 -150,-200 Z M-150,-170 C-230,-170 -240,-40 -140,-20 L-140,-50 C-200,-60 -190,-140 -150,-140 Z', K.wood, { sw: 4 });
  cut(cupR, 'M150,-200 L0,-200 L0,140 L40,140 L40,200 L100,200 L100,240 L0,240 L0,270 L130,270 L130,240 L110,240 C120,150 150,60 150,-200 Z M150,-170 C230,-170 240,-40 140,-20 L140,-50 C200,-60 190,-140 150,-140 Z', K.wood, { sw: 4 });
  const plaque = txt(cupL, 0, 210, 'PREMIO', 40, { ls: 3 });
  const heart = cut(group(cam), P.heart, K.red, { sw: 4, so: 0.55 });
  const glow = el('circle', { cx: 0, cy: 0, r: 260, fill: 'url(#spot)', opacity: 0 }, cam);
  const st = tag(group(cam), 'TU PAZ NO SE GANA', { size: 72, ls: 4 });
  return { g, t0: T.c6, t1: T.c7, bg: '#9a7049', light: 0.28, upd(t) {
    const lt = t - T.c6;
    fallen.forEach((b, i) => { const u = easeOut(smooth(T.c6 - 0.1 + i * 0.08, T.c6 + 0.4 + i * 0.08, t)); tf(b, lerp(540, [200, 860, 330][i], u), lerp(700 - i * 140, 1250, u * u), 1, lerp(0, [-14, 18, -8][i], u)); });
    me.setAttribute('transform', `translate(540 1250) scale(0.96)`);
    const cup = smooth(T.premio - 0.1, T.premio + 0.2, t), crack = easeOut(smooth(T.aguantando - 0.05, T.aguantando + 0.5, t));
    const hy = lerp(1250 - 330 * 0.96, 540, easeOut(smooth(T.paz - 0.1, T.paz + 0.5, t)));
    const hb = 0.06 * Math.exp(-((t * 1.1) % 1) * 5);
    tf(heart, 540, hy, 0.62 + hb, 0);
    tf(cupL, 540 - 220 * crack, 500 + 260 * crack * crack, 1.05, -28 * crack); tf(cupR, 540 + 220 * crack, 500 + 300 * crack * crack, 1.05, 32 * crack); op(cupL, cup * (1 - smooth(T.mas, T.mas + 0.3, t))); op(cupR, cup * (1 - smooth(T.mas, T.mas + 0.3, t)));
    glow.setAttribute('transform', `translate(540 ${hy.toFixed(1)})`); op(glow, 0.8 * smooth(T.paz - 0.1, T.paz + 0.4, t));
    const z = lerp(1.12, 1.0, easeOut(lt / 1.2)) + 0.1 * smooth(T.aguantando, T.mas + 0.4, t);
    const sh = shakeAt(t, T.aguantando + 0.05, 16, 8);
    tf(cam, 540 - 540 * z + jit(t, sh), 960 - 950 * z, z, 0.5 * Math.sin(lt));
    stamp(st, smooth(T.premio - 0.05, T.premio + 0.12, t), -2, 540, 380);
    g.appendChild(st.parentNode);
  } };
}
function sCierre(g) { // 41.9 – fin · llamada a la acción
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
