// animus spectrum · "Por qué la paz te aburre" — cartón recortado y papel kraft, determinista.
// Todo se dibuja con SVG generado por código. renderAt(t) solo depende de t (sin rAF, sin azar sin semilla).
const NS = 'http://www.w3.org/2000/svg';
const W = 1080, H = 1920;
const K = { kraft: '#a67b4f', kraftL: '#c49a6c', kraftD: '#7a5636', board: '#4a3322', deep: '#2a1d14', black: '#191411', cream: '#eadbc2', ink: '#17110d', red: '#d3202a', wood: '#d4b27a' };
// tiempos reales de la voz (alineados con los silencios del audio)
const T = {
  personas: 2.60, esQue: 4.07, ansiedad: 5.44, quimica: 6.05,
  c1: 6.95, tenso: 8.88, imprev: 9.58, alerta: 11.35, cuerpo: 12.32, estado: 13.56,
  c2: 14.99, drama: 15.72, distancia: 16.76, dudas: 17.60, extranos: 18.79, teResultan: 19.92, familiares: 20.53,
  c3: 21.30, aparece: 22.16, tranquilo: 23.10, claro: 24.16, estable: 24.63, sientes: 26.05, chispa: 26.95,
  c4: 27.70, conexion: 28.98, paz: 30.73, activa: 31.00, alarma: 32.10,
  c5: 32.90, mariposas: 33.93, intensidad: 34.70, miedo: 36.23, disfrazado: 36.54, emocion: 37.31,
  c6: 38.20, aburrimiento: 39.34, descanso: 41.76, adivinar: 42.92, pasar: 44.09,
  c7: 44.90, calma: 46.51, tiempo: 47.14, tormenta: 49.71, cielo: 50.70, despejado: 51.02, vacio: 52.46, principio: 53.09,
  c8: 54.07, clic: 55.56, meGusta: 57.01, compartelo: 57.79, sigueme: 60.09, end: 61.6,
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
  for (const mk of [sHook, sChaos, sFamiliar, sCalm, sConexion, sMariposas, sDescanso, sTormenta, sCierre]) scenes.push(mk(group(world)));
  stampLayer = group(svg);
  // hoja de cartón que barre la pantalla en cada corte
  wipe = group(svg);
  cut(wipe, 'M0,-60 L1500,-60 L1500,1980 L0,1980 C30,1700 -25,1500 18,1300 C-20,1000 25,800 -10,560 C20,300 -15,120 0,-60 Z', K.board, { sw: 5 });
  el('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#vig)' }, svg);
  el('rect', { x: 0, y: 0, width: W, height: H, filter: 'url(#grain)', opacity: 0.5 }, svg);
}

// ---------------------------------------------------------------- escenas
// Cada escena: { g, t0, t1, bg, light, upd(t) } — t ya viene cuantizado a 12 fps (stop-motion)
function sHook(g) { // 0 – 6.95 · gancho: la cabeza y el ovillo rojo
  const cam = group(g);
  const crowd = group(cam); for (let i = 0; i < 3; i++) { const p = person(crowd, K.board); tf(p, 820 + i * 260, 1290, 0.42); }
  const head = cut(group(cam), P.head, K.deep, { sw: 5 });
  const tg = group(cam);
  const tangle = thread(tg, scribble(7, 565, 700, 175, 150, 46), 7);
  const lose = group(cam); // personas que pasan
  const ppl = [0, 1, 2].map((i) => { const p = person(lose, i === 1 ? K.cream : K.kraftL); return p; });
  const tagA = tag(group(cam), 'ANSIEDAD', { size: 58 });
  const tagB = tag(group(cam), 'QUÍMICA', { size: 50, fill: '#f4e9d6' });
  const st = tag(group(cam), '¿MALA SUERTE?', { size: 88, ls: 4 });
  return { g, t0: 0, t1: T.c1, bg: K.kraftD, light: 0.0, upd(t) {
    const z = lerp(1.0, 1.06, t / T.c1) + 0.16 * smooth(T.esQue - 0.1, T.esQue + 1.2, t);
    tf(cam, 540 - 540 * z + 20 * Math.sin(t * 0.7), 960 - 960 * z - 90 * smooth(T.esQue, T.esQue + 1.2, t), z, -0.6 + 0.4 * Math.sin(t * 0.5));
    drawFrac(tangle, 0.38 + 0.62 * smooth(0, 6.2, t));
    tf(crowd, 0, 0, 1); op(crowd, 0.6 * (1 - smooth(T.esQue - 0.4, T.esQue, t)));
    ppl.forEach((p, i) => { const x = 1300 - (t - 0.2 - i * 0.55) * 520; tf(p, x, 1180 + (i % 2) * 12, 0.5, Math.sin(t * 9 + i) * 3); op(p, 1 - smooth(T.esQue - 0.4, T.esQue, t)); });
    tf(st, 500, 462, back_(t, 0, 0.3) * lerp(1.25, 1, smooth(0, 0.25, t)), -3); op(st, 1 - smooth(3.3, 3.7, t));
    const a = smooth(T.ansiedad - 0.05, T.ansiedad + 0.2, t);
    tf(tagA, 610, 690 + 30 * (1 - a), lerp(0.6, 1, back(a)), -6 + 2 * Math.sin(t * 2)); op(tagA, a);
    const b = smooth(T.quimica - 0.02, T.quimica + 0.16, t);
    tf(tagB, 625, 700, lerp(1.6, 1, b), 7); op(tagB, b);
  } };
}
const back_ = (t, a, d) => 1; // marcador: el sello entra ya visible en el primer fotograma
function sChaos(g) { // 6.95 – 14.99 · casa tensa, niño en alerta
  const cam = group(g);
  const bolt = cut(group(cam), P.bolt, K.cream, { sw: 3 }); tf(bolt, 330, 300, 1.2, 8);
  const h = house(cam, 540, 1180, 1.25);
  const shout = group(cam); const sh = [];
  for (let i = 0; i < 7; i++) { const r = mulberry32(40 + i); const pts = []; for (let k = 0; k < 7; k++) pts.push([k * 26, (k % 2 ? -1 : 1) * (12 + r() * 16)]); sh.push(el('path', { d: 'M' + pts.map((p) => p.join(',')).join(' L'), fill: 'none', stroke: K.ink, 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, shout)); }
  const kid = person(group(cam), K.black, { sw: 3 });
  const pulse = thread(group(cam), ecg(150, 930, 1120, 120, true, 3), 7);
  const st = tag(group(cam), 'ESTADO DE AVISO', { size: 70, ls: 4 });
  return { g, t0: T.c1, t1: T.c2, bg: '#5d4029', light: 0, upd(t) {
    const lt = t - T.c1;
    const shake = smooth(T.tenso - 0.2, T.tenso + 0.3, t) * (1 - 0.6 * smooth(T.cuerpo - 0.3, T.cuerpo + 0.4, t));
    const jx = (hash(Math.floor(t * 12)) - 0.5) * 18 * shake, jy = (hash(Math.floor(t * 12) + 99) - 0.5) * 12 * shake;
    const push = smooth(T.cuerpo - 0.2, T.estado + 0.6, t);
    const z = lerp(0.98, 1.06, lt / 8) + 0.45 * push;
    const fx = lerp(540, 800, push), fy = lerp(960, 1110, push);
    tf(cam, 540 - fx * z + jx, 960 - fy * z + jy, z, jx * 0.08);
    const fl = smooth(T.imprev - 0.05, T.imprev + 0.05, t) * (1 - smooth(T.imprev + 0.35, T.imprev + 0.9, t)) + 0.8 * smooth(11.0, 11.1, t) * (1 - smooth(11.3, 11.7, t));
    op(bolt, fl);
    h.win.forEach((w, i) => w.firstChild.setAttribute('fill', (Math.floor(t * 6) + i) % 3 === 0 && shake > 0.3 ? '#f6e7c4' : K.cream));
    sh.forEach((p, i) => { const side = i % 2 ? 1 : -1; const k = Math.floor(t * 12) + i * 3; const on = shake > 0.05 && hash(k) > 0.35;
      tf(p, 540 + side * (300 + (i % 3) * 40) - 90, 640 + i * 55 + (hash(k + 5) - 0.5) * 30, 1.1, side * (12 + i * 4)); op(p, on ? shake : 0); });
    tf(kid, 820, 1290, 0.62); op(kid, smooth(T.c1 + 0.1, T.c1 + 0.5, t));
    pulse.setAttribute('d', ecg(150, 930, 1135, 70 + 60 * smooth(T.alerta - 0.3, T.alerta + 0.4, t), true, 3 + Math.floor(t * 12) % 4, t * 9));
    drawFrac(pulse, smooth(T.alerta - 0.4, T.alerta + 0.6, t));
    const a = smooth(T.estado - 0.05, T.estado + 0.15, t);
    st.setAttribute('transform', `translate(500 450) rotate(2.5) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a);
    g.appendChild(st.parentNode); // el sello queda por encima, fuera del zoom
  } };
}
function sFamiliar(g) { // 14.99 – 21.30 · drama, distancia, dudas colgados del hilo rojo → en casa
  const cam = group(g);
  const roof = cut(group(cam), 'M60,640 L540,250 L1020,640 L960,640 L540,330 L120,640 Z', K.deep, { sw: 4 });
  const walls = cut(group(cam), 'M120,620 L190,620 L190,1250 L120,1250 Z M890,620 L960,620 L960,1250 L890,1250 Z', K.deep, { sw: 4 });
  const line = thread(group(cam), 'M60,560 C300,620 780,620 1020,560', 6);
  const cards = [['EL', 'DRAMA', T.drama], ['LA', 'DISTANCIA', T.distancia], ['LAS', 'DUDAS', T.dudas]].map(([a, b, t0], i) => {
    const c = group(cam);
    cut(c, 'M-125,0 L125,0 L125,330 L-125,330 Z', i === 1 ? '#efe2cb' : K.cream, { sw: 3, so: 0.4 });
    const t1 = el('text', { x: 0, y: 120, 'text-anchor': 'middle', 'font-family': 'Special Elite', 'font-size': 40, fill: K.ink }, c); t1.textContent = a;
    const t2 = el('text', { x: 0, y: 190, 'text-anchor': 'middle', 'font-family': 'Special Elite', 'font-size': b.length > 6 ? 40 : 52, fill: K.ink }, c); t2.textContent = b;
    if (i === 2) { const q = el('text', { x: 0, y: 290, 'text-anchor': 'middle', 'font-family': 'Special Elite', 'font-size': 80, fill: K.ink }, c); q.textContent = '?'; }
    if (i === 0) el('path', { d: 'M-80,240 L-20,270 L-50,300 L40,290 L20,250 L90,275', fill: 'none', stroke: K.ink, 'stroke-width': 5 }, c);
    if (i === 1) { el('circle', { cx: -70, cy: 270, r: 14, fill: K.ink }, c); el('circle', { cx: 70, cy: 270, r: 14, fill: K.ink }, c); el('path', { d: 'M-45,270 L45,270', stroke: K.ink, 'stroke-width': 3, 'stroke-dasharray': '6 8' }, c); }
    cut(c, 'M-14,-34 L14,-34 L14,24 L-14,24 Z', K.wood, { sw: 2 });
    return { c, t0, x: [270, 540, 810][i] };
  });
  const st = tag(group(cam), 'FAMILIAR', { size: 84, ls: 6 });
  return { g, t0: T.c2, t1: T.c3, bg: K.kraftD, light: 0.15, upd(t) {
    const lt = t - T.c2;
    const pull = smooth(T.teResultan - 0.2, T.familiares + 0.4, t);
    const z = lerp(1.32, 1.12, smooth(T.c2, T.extranos, t)) - 0.2 * pull;
    tf(cam, 540 - 540 * z + 10 * Math.sin(lt * 0.8), 960 - 760 * z - 200 * (1 - pull) * 0, z, 0.8 * Math.sin(lt * 0.4));
    drawFrac(line, smooth(T.c2 + 0.05, T.drama - 0.05, t));
    cards.forEach(({ c, t0, x }, i) => { const a = smooth(t0 - 0.05, t0 + 0.25, t); const sw = Math.sin((t - t0) * 5) * 10 * Math.exp(-(t - t0) * 1.6) * a;
      tf(c, x, lerp(-300, 610, easeOut(a)) + (i === 1 ? 14 : 0), 1, sw + (i - 1) * 3); op(c, a > 0 ? 1 : 0); });
    const r = smooth(T.teResultan - 0.1, T.familiares, t);
    tf(roof, 0, lerp(-700, 0, easeOut(r)), 1); op(roof, r > 0 ? 1 : 0); tf(walls, 0, lerp(900, 0, easeOut(r)), 1); op(walls, r > 0 ? 1 : 0);
    const a = smooth(T.familiares - 0.05, T.familiares + 0.15, t);
    st.setAttribute('transform', `translate(500 450) rotate(-2) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a);
    g.appendChild(st.parentNode);
  } };
}
function sCalm(g) { // 21.30 – 27.70 · alguien tranquilo; la cerilla que no prende
  const cam = group(g);
  const horizon = el('path', { d: 'M-200,1200 L1300,1200', stroke: K.ink, 'stroke-width': 4, opacity: 0.6 }, cam);
  const pp = person(group(cam), K.cream, { sw: 3 });
  const me = person(group(cam), K.deep, { sw: 3 });
  const match = group(cam);
  cut(match, 'M-13,0 L13,0 L13,380 L-13,380 Z', K.wood, { sw: 3 });
  const headM = cut(match, 'M-24,-8 C-24,-48 24,-48 24,-8 C24,14 -24,14 -24,-8 Z', K.red, { sw: 3, so: 0.6 });
  const box = cut(group(cam), 'M-150,0 L150,0 L150,90 L-150,90 Z M-150,20 L150,20 L150,40 L-150,40 Z', K.board, { sw: 3, evenodd: true });
  const smoke = group(cam); const puffs = [0, 1, 2, 3].map((i) => cut(smoke, `M0,0 C-30,-10 -30,-50 0,-56 C30,-60 40,-20 18,-6 Z`, '#8e8475', { sw: 2, so: 0.3 }));
  const st = tag(group(cam), '¿SIN CHISPA?', { size: 78, ls: 4 });
  return { g, t0: T.c3, t1: T.c4, bg: '#b08559', light: 0.55, upd(t) {
    const lt = t - T.c3;
    const z = lerp(1.0, 1.08, lt / 6.4);
    tf(cam, 540 - 540 * z - lt * 6, 960 - 960 * z, z, 0);
    const walk = easeOut(smooth(T.aparece - 0.3, T.tranquilo + 0.2, t));
    tf(pp, lerp(1250, 840, walk), 1200, 0.95); // entra y se queda quieta: estable
    tf(me, 240, 1200, 0.95, 0); op(me, 1);
    const m = smooth(T.sientes - 0.3, T.sientes + 0.3, t); const strike = smooth(T.chispa - 0.25, T.chispa + 0.12, t);
    tf(box, 540, 1060, 1); op(box, m); op(match, m);
    tf(match, lerp(420, 640, strike), lerp(700, 1035, m) - 40 * strike * (1 - strike) * 4, 1, lerp(-35, -75, strike));
    puffs.forEach((p, i) => { const u = clamp((t - T.chispa - 0.08 - i * 0.07) / 0.9); tf(p, 640 + i * 22, 1020 - u * 160 - i * 20, 0.6 + u * 0.8, i * 30); op(p, u > 0 ? (1 - u) * 0.85 : 0); });
    const a = smooth(T.chispa - 0.05, T.chispa + 0.15, t);
    st.setAttribute('transform', `translate(500 450) rotate(-2.5) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a);
    g.appendChild(st.parentNode); op(horizon, 1);
  } };
}
function sConexion(g) { // 27.70 – 32.90 · sí hay conexión; la paz no activa la alarma
  const cam = group(g);
  const bellG = group(cam); const bell = cut(bellG, P.bell, K.board, { sw: 4 }); const clap = cut(bellG, 'M-22,90 A22,22 0 1,0 22,90 A22,22 0 1,0 -22,90 Z', K.deep, { sw: 3 });
  const a = person(group(cam), K.deep, { sw: 3 }); const b = person(group(cam), K.cream, { sw: 3 });
  const th = thread(group(cam), 'M352,1047 C440,1150 640,1150 728,1047', 7);
  const st = tag(group(cam), 'PAZ ≠ VACÍO', { size: 76, ls: 4 });
  return { g, t0: T.c4, t1: T.c5, bg: '#9c744c', light: 0.4, upd(t) {
    const lt = t - T.c4;
    const z = lerp(1.18, 1.0, easeOut(lt / 2.5)) + 0.05 * smooth(T.paz, T.alarma + 0.4, t);
    tf(cam, 540 - 540 * z, 960 - 960 * z + 20 * Math.sin(lt * 0.6), z, 0);
    tf(a, 280, 1250, 0.9); tf(b, 800, 1250, 0.9);
    drawFrac(th, smooth(T.c4 + 0.3, T.conexion + 0.3, t));
    const bi = smooth(T.paz - 0.3, T.paz + 0.2, t);
    tf(bellG, 540, lerp(-200, 520, easeOut(bi)), 1.25, Math.sin((t - T.alarma) * 14) * 3 * smooth(T.alarma - 0.05, T.alarma + 0.05, t) * Math.exp(-Math.max(0, t - T.alarma) * 3)); op(bellG, bi > 0 ? 1 : 0);
    const s = smooth(T.alarma + 0.1, T.alarma + 0.3, t) * 0; op(st, s);
  } };
}
function sMariposas(g) { // 32.90 – 38.20 · mariposas = miedo disfrazado
  const cam = group(g);
  const bust = cut(group(cam), P.bust, K.deep, { sw: 5 });
  const eyes = group(cam); for (const ex of [470, 610]) { cut(eyes, `M${ex - 34},640 A34,40 0 1,0 ${ex + 34},640 A34,40 0 1,0 ${ex - 34},640 Z`, K.cream, { sw: 3 }); el('circle', { cx: ex, cy: 646, r: 9, fill: K.ink }, eyes); }
  const heart = cut(group(cam), P.heart, K.red, { sw: 3, so: 0.5 });
  const maskG = group(cam); cut(maskG, P.mask, K.cream, { sw: 4, evenodd: true }); el('path', { d: 'M-70,80 C-30,130 30,130 70,80', fill: 'none', stroke: K.ink, 'stroke-width': 7, 'stroke-linecap': 'round' }, maskG);
  el('path', { d: 'M-8,210 L-8,420', stroke: K.wood, 'stroke-width': 14 }, maskG);
  const bf = []; for (let i = 0; i < 9; i++) { const b = group(cam); const L = cut(b, P.wing, i % 3 === 0 ? K.cream : K.black, { sw: 2, rough: 's' }); const R = group(b); R.setAttribute('transform', 'scale(-1 1)'); cut(R, P.wing, i % 3 === 0 ? K.cream : K.black, { sw: 2, rough: 's' }); bf.push({ b, L, R, ph: i * 0.7 }); }
  const st = tag(group(cam), 'MIEDO DISFRAZADO', { size: 66, ls: 3 });
  return { g, t0: T.c5, t1: T.c6, bg: '#6b4a30', light: 0.1, upd(t) {
    const lt = t - T.c5;
    const z = lerp(1.0, 1.1, lt / 5.3) + 0.1 * smooth(T.miedo, T.emocion, t);
    tf(cam, 540 - 540 * z, 960 - 860 * z - 100, z, 0);
    const bpm = lerp(80, 128, smooth(T.mariposas, T.miedo, t)); const ph = (t * bpm / 60) % 1; const pulse = Math.exp(-ph * 6) * 0.14;
    tf(heart, 610, 1080, 0.62 + pulse, -8);
    const lift = smooth(T.disfrazado - 0.05, T.disfrazado + 0.45, t);
    tf(maskG, 540 + 160 * lift, 640 - 380 * easeOut(lift), 1, -20 * lift); op(maskG, 1);
    tf(eyes, 0, 0, 1); op(eyes, smooth(T.disfrazado + 0.05, T.disfrazado + 0.2, t));
    const fly = smooth(T.mariposas - 0.2, T.mariposas + 0.4, t), flee = smooth(T.miedo - 0.1, T.miedo + 0.6, t), sp = 1 + 1.6 * smooth(T.intensidad - 0.2, T.intensidad + 0.4, t);
    bf.forEach((o, i) => { const a = o.ph + t * 1.3 * sp; const rx = 280 + (i % 3) * 60, ry = 210 + (i % 4) * 35;
      const x = 540 + Math.cos(a) * rx + flee * (i % 2 ? 900 : -900), y = 640 + Math.sin(a * 1.3) * ry - flee * 500;
      tf(o.b, x, y, 0.7 + (i % 3) * 0.15, Math.cos(a) * 25); const f = Math.abs(Math.cos(t * 14 * sp + i));
      o.L.setAttribute('transform', `scale(${(0.25 + 0.75 * f).toFixed(3)} 1)`); o.R.firstChild.setAttribute('transform', `scale(${(0.25 + 0.75 * f).toFixed(3)} 1)`);
      op(o.b, fly * (1 - flee)); });
    const a = smooth(T.disfrazado - 0.05, T.disfrazado + 0.15, t);
    st.setAttribute('transform', `translate(500 450) rotate(2) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a);
    g.appendChild(st.parentNode);
  } };
}
function sDescanso(g) { // 38.20 – 44.90 · aburrimiento = descanso de no adivinar
  const cam = group(g);
  const win = group(cam);
  el('rect', { x: 330, y: 420, width: 420, height: 560, fill: '#ead7b1' }, win);
  cut(win, 'M310,400 L770,400 L770,1000 L310,1000 Z M335,425 L745,425 L745,975 L335,975 Z', K.board, { sw: 4, evenodd: true });
  cut(win, 'M528,425 L552,425 L552,975 L528,975 Z M335,690 L745,690 L745,712 L335,712 Z', K.board, { sw: 3 });
  const sill = cut(group(cam), 'M250,1000 L830,1000 L830,1040 L250,1040 Z', K.deep, { sw: 3 });
  const fig = person(group(cam), K.black, { sw: 3 });
  const tbl = cut(group(cam), 'M720,1130 L960,1130 L960,1150 L720,1150 Z M820,1150 L860,1150 L860,1330 L820,1330 Z', K.deep, { sw: 3 });
  const cup = cut(group(cam), 'M790,1130 L790,1060 L870,1060 L870,1130 Z M870,1072 C905,1072 905,1112 870,1112', K.cream, { sw: 3 });
  const steam = [0, 1, 2].map((i) => el('path', { d: 'M0,0 C-14,-30 14,-50 0,-80 C-14,-110 14,-130 0,-160', fill: 'none', stroke: K.cream, 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.8 }, cam));
  const calm = thread(group(cam), 'M0,0', 6);
  const qs = [0, 1, 2].map((i) => { const c = group(cam); cut(c, 'M-70,-95 L70,-95 L70,95 L-70,95 Z', K.cream, { sw: 3, so: 0.4 }); const q = el('text', { x: 0, y: 34, 'text-anchor': 'middle', 'font-family': 'Special Elite', 'font-size': 110, fill: K.ink }, c); q.textContent = '?'; return c; });
  const st = tag(group(cam), 'DESCANSO', { size: 84, ls: 6 });
  return { g, t0: T.c6, t1: T.c7, bg: '#a77e54', light: 0.5, upd(t) {
    const lt = t - T.c6;
    const z = lerp(1.0, 1.12, lt / 6.7);
    tf(cam, 540 - 520 * z, 960 - 990 * z, z, 0);
    tf(fig, 470, 1330, 0.86);
    steam.forEach((p, i) => { const u = ((t * 0.35 + i / 3) % 1); p.setAttribute('transform', `translate(${830 + (i - 1) * 16} ${1050 - u * 60}) scale(${0.5 + u * 0.3})`); p.setAttribute('opacity', (Math.sin(u * Math.PI) * 0.8).toFixed(3)); });
    const pts = []; for (let i = 0; i <= 60; i++) { const x = -40 + i * 20; pts.push([x, 1100 + Math.sin(i * 0.28 + t * 1.1) * 22]); }
    calm.setAttribute('d', catmull(pts)); drawFrac(calm, smooth(T.c6 + 0.2, T.aburrimiento + 0.6, t));
    qs.forEach((c, i) => { const ap = smooth(T.c6 + 0.3 + i * 0.25, T.c6 + 0.6 + i * 0.25, t); const go = smooth(T.adivinar + i * 0.18, T.adivinar + 0.9 + i * 0.18, t);
      tf(c, 230 + i * 310, lerp(560, 470, ap) + go * 900, 0.9, (i - 1) * 9 + go * (i - 1) * 40); op(c, ap * (1 - go)); });
    const a = smooth(T.descanso - 0.05, T.descanso + 0.15, t);
    st.setAttribute('transform', `translate(500 450) rotate(-2) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a);
    g.appendChild(st.parentNode);
  } };
}
function sTormenta(g) { // 44.90 – 54.07 · tormenta → cielo despejado (vacío al principio)
  const cam = group(g);
  const rain = group(cam); const drops = [];
  for (let i = 0; i < 70; i++) drops.push(el('path', { d: 'M0,0 L-16,64', stroke: K.cream, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0.55 }, rain));
  const bolt = cut(group(cam), P.bolt, K.cream, { sw: 3 });
  const clouds = [];
  const cl = (cx, cy, s, seed, fill) => { const c = group(cam); const r = mulberry32(seed); let d = ''; for (let k = 0; k < 6; k++) { const x = (k - 2.5) * 70 + (r() - 0.5) * 30, y = (r() - 0.5) * 50 - (k > 0 && k < 5 ? 30 : 0), rr = 70 + r() * 40; d += `M${x - rr},${y} A${rr},${rr} 0 1,0 ${x + rr},${y} A${rr},${rr} 0 1,0 ${x - rr},${y} Z `; }
    cut(c, d, fill, { stroke: false }); clouds.push({ c, cx, cy, s }); };
  cl(260, 380, 1.4, 3, K.black); cl(820, 330, 1.5, 5, K.deep); cl(540, 520, 1.3, 8, K.black); cl(150, 640, 1.0, 11, K.deep); cl(930, 620, 1.1, 13, K.black);
  const hill = cut(group(cam), 'M-900,3400 L-900,1400 C-500,1300 -200,1290 -100,1288 C200,1190 700,1180 1180,1296 C1400,1330 1700,1380 2000,1420 L2000,3400 Z', K.deep, { sw: 5 });
  const fig = person(group(cam), K.black, { sw: 3 });
  const kite = group(cam); const kstr = el('path', { d: 'M0,0', fill: 'none', stroke: K.ink, 'stroke-width': 2.5 }, cam);
  cut(kite, P.kite, K.red, { sw: 3, so: 0.6 }); el('path', { d: 'M0,-120 L0,150 M-80,0 L80,0', stroke: K.ink, 'stroke-width': 3, opacity: 0.6 }, kite);
  const tail = el('path', { d: 'M0,150 C-30,220 30,280 0,360', fill: 'none', stroke: K.ink, 'stroke-width': 3 }, kite);
  const st = tag(group(cam), 'CALMA', { size: 90, ls: 10 });
  const st2 = tag(group(cam), 'VACÍO… AL PRINCIPIO', { size: 60, ls: 2 });
  return { g, t0: T.c7, t1: T.c8, bg: '#3d2b1e', light: 0, upd(t) {
    const lt = t - T.c7;
    const clear = smooth(T.cielo - 0.2, T.despejado + 0.8, t);
    const pull = smooth(T.vacio - 0.6, T.principio + 0.6, t);
    const z = lerp(1.12, 1.0, smooth(T.c7, T.tormenta, t)) - 0.28 * pull + 0.06 * smooth(T.tormenta - 0.3, T.tormenta, t) * (1 - clear);
    tf(cam, 540 - 540 * z, 960 - 1120 * z + 160, z, 0);
    const stormA = 1 - clear;
    drops.forEach((p, i) => { const r = hash(i + 300); const sp = 900 + r * 500; const y = ((t * sp + r * 2200) % 2200) - 200; const x = (hash(i + 700) * 1300 - 110) + y * 0.25; p.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); });
    op(rain, stormA * 0.9);
    clouds.forEach(({ c, cx, cy, s }, i) => { const dir = cx < 540 ? -1 : 1; tf(c, cx + dir * 1300 * easeOut(clear) + Math.sin(t * 0.6 + i) * 12, cy + Math.cos(t * 0.5 + i) * 8, s); });
    const fl = smooth(T.tormenta - 0.05, T.tormenta + 0.03, t) * (1 - smooth(T.tormenta + 0.25, T.tormenta + 0.7, t)) + smooth(46.0, 46.05, t) * (1 - smooth(46.2, 46.6, t)) * 0.7;
    tf(bolt, 640, 470, 1.5, -6); op(bolt, fl * stormA);
    tf(fig, 540, 1260, 0.62); op(fig, 1);
    const k = smooth(T.principio - 0.4, T.principio + 1.2, t);
    const kx = 760 + 20 * Math.sin(t * 1.3), ky = lerp(1100, 560, easeOut(k)) + 15 * Math.sin(t * 1.7);
    tf(kite, kx, ky, 0.8, 12 + 6 * Math.sin(t * 1.5)); op(kite, k > 0 ? 1 : 0);
    tail.setAttribute('d', `M0,150 C${(-30 + 20 * Math.sin(t * 3)).toFixed(1)},220 ${(30 - 20 * Math.sin(t * 3)).toFixed(1)},280 0,360`);
    kstr.setAttribute('d', `M${(540 + 60).toFixed(1)},${(1260 - 250).toFixed(1)} Q${(kx - 20).toFixed(1)},${(ky + 420).toFixed(1)} ${kx.toFixed(1)},${(ky + 120 * 0.8).toFixed(1)}`); op(kstr, k > 0 ? k : 0);
    const a = smooth(T.calma - 0.05, T.calma + 0.15, t) * (1 - smooth(T.tiempo + 0.6, T.tiempo + 0.9, t));
    st.setAttribute('transform', `translate(500 450) rotate(-3) scale(${lerp(1.35, 1, a).toFixed(3)})`); op(st, a);
    const b = smooth(T.vacio - 0.05, T.vacio + 0.15, t);
    st2.setAttribute('transform', `translate(500 450) rotate(1.5) scale(${lerp(1.35, 1, b).toFixed(3)})`); op(st2, b);
    g.appendChild(st.parentNode); g.appendChild(st2.parentNode);
    this.bgNow = clear;
  } };
}
function sCierre(g) { // 54.07 – 61.60 · llamada a la acción
  const cam = group(g);
  const heartG = group(cam); const heart = cut(heartG, P.heart, K.red, { sw: 5, so: 0.6 });
  const clicks = [0, 1, 2, 3, 4].map((i) => el('path', { d: 'M0,-170 L0,-215', stroke: K.ink, 'stroke-width': 8, 'stroke-linecap': 'round' }, heartG));
  const arrow = cut(group(cam), P.arrow, K.cream, { sw: 4 });
  const name = tag(group(cam), 'ANIMUS SPECTRUM', { size: 54, ls: 5, fill: K.cream });
  const follow = tag(group(cam), '+ SÍGUEME', { size: 56, ls: 4, fill: K.deep, color: K.cream });
  return { g, t0: T.c8, t1: T.end + 1, bg: '#9a7049', light: 0.35, upd(t) {
    const lt = t - T.c8;
    const z = lerp(1.06, 1.0, easeOut(lt / 2));
    tf(cam, 540 - 540 * z, 960 - 960 * z, z, 0.6 * Math.sin(lt * 0.6));
    const ap = back(smooth(T.c8 + 0.05, T.c8 + 0.5, t));
    const press = smooth(T.clic - 0.04, T.clic + 0.06, t) * (1 - smooth(T.clic + 0.1, T.clic + 0.35, t)) + smooth(T.meGusta - 0.04, T.meGusta + 0.06, t) * (1 - smooth(T.meGusta + 0.1, T.meGusta + 0.35, t));
    const beatS = 0.04 * Math.exp(-((t * 1.1) % 1) * 5);
    tf(heartG, lerp(540, 390, smooth(T.compartelo - 0.2, T.compartelo + 0.3, t)), 700, (1.55 + beatS - 0.22 * press) * ap, 0);
    clicks.forEach((c, i) => { const c1 = smooth(T.clic, T.clic + 0.1, t) * (1 - smooth(T.clic + 0.3, T.clic + 0.6, t)) + smooth(T.meGusta, T.meGusta + 0.1, t) * (1 - smooth(T.meGusta + 0.3, T.meGusta + 0.6, t));
      c.setAttribute('transform', `rotate(${(-60 + i * 30)}) translate(0 ${(-20 * c1).toFixed(1)})`); op(c, c1); });
    const ar = smooth(T.compartelo - 0.1, T.compartelo + 0.35, t);
    tf(arrow, lerp(560, 740, easeOut(ar)), 700, 1.0, 0); op(arrow, ar);
    const n = smooth(T.c8 + 0.6, T.c8 + 1.1, t);
    tf(name, 470, 1060, lerp(1.2, 1, n), -1.5); op(name, n);
    const f = smooth(T.sigueme - 0.05, T.sigueme + 0.18, t);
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
  if (cur.bgNow !== undefined && cur.t0 === T.c7) light = 0.85 * cur.bgNow;
  if (bg !== lastBg) { bgCol.setAttribute('fill', bg); lastBg = bg; }
  bgLight.setAttribute('opacity', light.toFixed(3));
  // borde rasgado que "hierve"
  for (let i = 0; i < cuts.length; i++) { const c = cuts[i]; const f = `url(#${c.dataset.rough === 's' ? 's' : 'r'}${(k + i) % 3})`; if (c._f !== f) { c.setAttribute('filter', f); c._f = f; } }
  // barrido de cartón en los cortes
  let wx = 2000;
  for (const c of CUTS) { if (time > c - 0.4 && time < c + 0.4) { const u = (time - (c - 0.4)) / 0.8; wx = lerp(1150, -1600, u * u * (3 - 2 * u)); } }
  wipe.setAttribute('transform', `translate(${wx.toFixed(1)} 0)`); wipe.style.display = wx > 1100 ? 'none' : '';
}
