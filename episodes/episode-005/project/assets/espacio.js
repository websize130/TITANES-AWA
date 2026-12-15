// MENTE Y MUNDO · Episodio 005 — «El día atascado en 19,5 horas».
// Escena 3D procedural y determinista: todo lo visible es función de t (segundos de HyperFrames).
// Sin requestAnimationFrame, sin texturas externas y sin aleatoriedad sin semilla.
import * as THREE from './lib/three.module.min.js';
import { SURF_VERT, EARTH_FRAG, SHELL_VERT, SHELL_FRAG, SUN_FRAG, MOON_FRAG } from './glsl.js';

// ---------------------------------------------------------------- tiempos reales de la voz
export const T = {
  e1: 0.00, sesenta1: 1.74,
  e2: 2.77, gracias: 4.00, sol: 4.57,
  e3: 5.05, formo: 5.48, luna1: 5.91, unDia: 6.36, diez: 8.27,
  e4: 9.00, frena: 9.42, giro: 9.86, dias: 10.87, alargan: 11.52, poco: 12.29,
  e5: 13.09, dosmil: 13.93, solEmp: 15.22, empujar: 16.09, fuerza: 16.69, contrario: 17.58,
  e6: 18.30, calor: 18.46, dos: 19.23, bultos: 19.85, atm: 20.48, gravedad: 21.50, tiraba: 22.03,
  e7: 23.30, empujar2: 23.60, columpio: 24.19, justo: 24.64, tiempo: 25.09, tiron: 25.53, compenso: 26.10, freno: 26.67, luna2: 27.23,
  e8: 27.80, mil: 28.56, anos: 29.32, atascado: 30.54, diecinueve: 31.18,
  e9: 33.00, pausa: 33.44, hoy: 33.89, duraria: 34.46, sesenta2: 35.31,
  e10: 36.50, exactamente: 36.93, parece: 37.93, vozFin: 38.51, end: 40.01,
};
const W = 1080, H = 1920;
const C = { night: 0x0b1220, deep: 0x152b42, cyan: 0x20c8e8, gold: 0xe7a94b, ice: 0xe9eef4, cold: 0x8e9cb0 };

// ---------------------------------------------------------------- utilidades
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const ease = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
const back = (u) => { u = clamp(u); const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const lerp = (a, b, u) => a + (b - a) * u;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const vlerp = (a, b, u) => V3(lerp(a.x, b.x, u), lerp(a.y, b.y, u), lerp(a.z, b.z, u));
const win = (t, a, b) => t >= a && t < b;

let renderer, scene, camera, glowTex;
let earth, earthMat, atmo, atmoHalo, tide, sun, sunGlow, sunGlow2, sunCore, moon, moonMat, stars, dust, debris, arrowSun, arrowMoon, force;
let R = {}; // capas HTML/SVG
let curT = 0;

function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.12, 'rgba(255,255,255,0.72)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.2)'); grd.addColorStop(0.7, 'rgba(255,255,255,0.04)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}
function glowSprite(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}

// ---------------------------------------------------------------- cuerpos
function buildEarth() {
  earthMat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: V3(1, 0, 0) }, uYoung: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0 }, uLight: { value: 1 }, uCity: { value: 1 } },
    vertexShader: SURF_VERT, fragmentShader: EARTH_FRAG,
  });
  earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 110), earthMat);
  earth.rotation.z = 0.41 * 0.35; // inclinación sutil
  scene.add(earth);
  const shell = (r, color, alpha, fill, pow, side) => new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({
    uniforms: { uAxis: { value: V3(1, 0, 0) }, uBulge: { value: 0 }, uR: { value: r }, uColor: { value: new THREE.Color(color) }, uAlpha: { value: alpha }, uFill: { value: fill }, uSun: { value: V3(1, 0, 0) }, uPow: { value: pow } },
    vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side,
  }));
  atmo = shell(1.022, C.cyan, 0.9, 0.0, 2.6, THREE.FrontSide); scene.add(atmo);
  atmoHalo = shell(1.07, C.cyan, 0.55, 0.0, 5.0, THREE.BackSide); scene.add(atmoHalo);
  tide = shell(1.012, 0x3fb6e0, 1.0, 0.0, 1.3, THREE.FrontSide); scene.add(tide);
}
function buildSun() {
  sun = new THREE.Group();
  sunCore = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: SURF_VERT, fragmentShader: SUN_FRAG }));
  sun.add(sunCore);
  sunGlow = glowSprite(C.gold, 7.5, 0.85); sun.add(sunGlow);
  sunGlow2 = glowSprite(0xfff1d6, 3.2, 0.9); sun.add(sunGlow2);
  scene.add(sun);
}
function buildMoon() {
  const r = mulberry32(55); const cr = [];
  for (let i = 0; i < 22; i++) { const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z); cr.push(new THREE.Vector4(Math.cos(a) * s, z, Math.sin(a) * s, 0.06 + 0.22 * Math.pow(r(), 2))); }
  moonMat = new THREE.ShaderMaterial({ uniforms: { uSun: { value: V3(1, 0, 0) }, uCr: { value: cr } }, vertexShader: SURF_VERT, fragmentShader: MOON_FRAG });
  moon = new THREE.Mesh(new THREE.SphereGeometry(0.27, 96, 64), moonMat); scene.add(moon);
}
function buildStars() {
  const r = mulberry32(2025); const n = 2600; const pos = new Float32Array(n * 3); const col = new Float32Array(n * 3);
  const pal = [new THREE.Color(C.ice), new THREE.Color(C.ice), new THREE.Color(C.ice), new THREE.Color(0x9fdff0), new THREE.Color(0xf0d2a0)];
  for (let i = 0; i < n; i++) {
    const z = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - z * z), d = 90 + r() * 30;
    pos.set([Math.cos(a) * s * d, z * d, Math.sin(a) * s * d], i * 3);
    const c = pal[Math.floor(r() * pal.length)]; const b = 0.25 + 0.75 * Math.pow(r(), 3);
    col.set([c.r * b, c.g * b, c.b * b], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.75, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  scene.add(stars);
  // polvo de primer plano: pocas motas desenfocadas (bokeh)
  const n2 = 46, p2 = new Float32Array(n2 * 3); const r2 = mulberry32(77);
  for (let i = 0; i < n2; i++) p2.set([(r2() - 0.5) * 9, (r2() - 0.5) * 14, 2 + r2() * 5], i * 3);
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(p2, 3));
  dust = new THREE.Points(g2, new THREE.PointsMaterial({ color: C.cyan, size: 0.22, map: glowTex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);
}
function buildDebris() { // anillo de escombros que forma la Luna (E3)
  const r = mulberry32(9); const n = 1800; const a0 = new Float32Array(n * 4); const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a0.set([r() * Math.PI * 2, 2.0 + (r() - 0.5) * 0.9, (r() - 0.5) * 0.18, r()], i * 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  debris = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8c39c, size: 0.05, map: glowTex, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  debris.userData.a0 = a0; scene.add(debris);
}
// flecha curva alrededor del ecuador (plano XZ local), crece con setDrawRange
function makeArc(color, radius, a0, a1, glow) {
  const g = new THREE.Group(); const N = 120;
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: N + 1 }, (_, i) => { const a = lerp(a0, a1, i / N); return V3(Math.cos(a) * radius, 0, -Math.sin(a) * radius); }));
  const tubeGeo = new THREE.TubeGeometry(curve, N, 0.028, 10, false);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, depthWrite: false });
  const tube = new THREE.Mesh(tubeGeo, mat); g.add(tube);
  const glowGeo = new THREE.TubeGeometry(curve, N, 0.075, 10, false);
  const gm = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: glow, blending: THREE.AdditiveBlending, depthWrite: false });
  const tubeGlow = new THREE.Mesh(glowGeo, gm); g.add(tubeGlow);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.24, 24), mat); g.add(head);
  g.userData = { tube, tubeGlow, head, curve, N, mat, gm, glow };
  return g;
}
function setArc(arc, u, op) {
  const d = arc.userData; u = clamp(u);
  const segs = Math.max(1, Math.floor(d.N * u));
  d.tube.geometry.setDrawRange(0, segs * 10 * 6); d.tubeGlow.geometry.setDrawRange(0, segs * 10 * 6);
  const p = d.curve.getPointAt(clamp(u, 0.001, 1)), tg = d.curve.getTangentAt(clamp(u, 0.001, 0.999));
  d.head.position.copy(p).addScaledVector(tg, 0.08);
  d.head.quaternion.setFromUnitVectors(V3(0, 1, 0), tg);
  d.mat.opacity = op; d.gm.opacity = d.glow * op; arc.visible = op > 0.002 && u > 0.01;
}
function buildForce() { // líneas de fuerza Sol → bultos (E6)
  force = new THREE.Group();
  const mk = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); return new THREE.Line(g, new THREE.LineBasicMaterial({ color: C.gold, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); };
  const n = 44; const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: C.gold, size: 0.16, map: glowTex, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
  force.userData = { l1: mk(), l2: mk(), pts, n };
  force.add(force.userData.l1, force.userData.l2, pts); scene.add(force);
}
function setLine(l, a, b) { const p = l.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; }

// ---------------------------------------------------------------- giro de la Tierra (integrado: siempre continuo)
function spinRate(t) {
  if (t < T.e3) return 0.16;
  if (t < T.e4) return 3.2;
  if (t < T.e5) return lerp(3.2, 0.55, smooth(T.frena, T.poco + 0.4, t));
  if (t < T.e8) return 0.42;
  if (t < T.e10) return 0.6;
  return 0.16;
}
function spinAngle(t) { let a = 0; const dt = 1 / 120; for (let x = 0; x < t; x += dt) a += spinRate(x) * Math.min(dt, t - x); return a; }

// ---------------------------------------------------------------- golpes (sincronizados con los impactos de la música)
const HITS = () => [[0, 0.6], [T.sesenta1, 1], [T.sol, 0.7], [T.diez, 0.8], [T.dosmil, 1], [T.tiron, 0.5], [T.diecinueve, 0.9], [T.sesenta2, 1.1]];
function hitAt(t) { let k = 0; for (const [h, g] of HITS()) { const x = t - h; if (x >= 0 && x < 0.9) k = Math.max(k, g * Math.exp(-x * 7)); } return k; }
// ---------------------------------------------------------------- cámara
function shot(pos, look, fov, offY) {
  camera.fov = fov * (1 - 0.045 * hitAt(curT)); camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look);
  camera.setViewOffset(W, H, 0, offY, W, H); camera.updateProjectionMatrix();
}
function project(v) { const p = v.clone().project(camera); return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z]; }

// ---------------------------------------------------------------- capas HTML
function show(el, o, x, y, s = 1, extra = '') {
  if (!el) return; el.style.opacity = o.toFixed(3); el.style.visibility = o > 0.002 ? 'visible' : 'hidden';
  if (x !== undefined) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${s.toFixed(4)}) ${extra}`;
}
const fmtH = (h) => (Math.round(h * 10) / 10).toFixed(Number.isInteger(Math.round(h * 10) / 10) ? 0 : 1).replace('.', ',');

export async function build(canvas, refs) {
  R = refs;
  THREE.ColorManagement.enabled = false;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(C.night, 1);
  scene = new THREE.Scene(); scene.background = new THREE.Color(C.night);
  camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 400);
  glowTex = makeGlowTexture();
  buildStars(); buildEarth(); buildSun(); buildMoon(); buildDebris(); buildForce();
  arrowMoon = makeArc(C.cold, 1.42, 1.15, -0.15, 0.18); scene.add(arrowMoon);
  arrowSun = makeArc(C.gold, 1.42, Math.PI - 0.95 + 0.0, Math.PI + 0.35, 0.35); scene.add(arrowSun);
  buildSwing(); buildClocks(); buildTimeline(); buildBalance();
}

// ---------------------------------------------------------------- SVG: columpio, relojes, línea de tiempo, balanza
const NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; }
const SW = { px: 470, py: 470, L: 640 };
function buildSwing() {
  const s = R.swing; if (!s) return;
  svgEl('line', { x1: 250, y1: 470, x2: 690, y2: 470, stroke: '#E9EEF4', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.9 }, s);
  for (const x of [250, 690]) svgEl('line', { x1: x, y1: 470, x2: x + (x < 470 ? -60 : 60), y2: 1230, stroke: '#E9EEF4', 'stroke-width': 2, opacity: 0.28 }, s);
  R.swArc = svgEl('path', { d: '', fill: 'none', stroke: '#20C8E8', 'stroke-width': 2, 'stroke-dasharray': '4 12', opacity: 0.6 }, s);
  R.swRig = svgEl('g', {}, s);
  svgEl('line', { x1: -70, y1: 0, x2: -70, y2: SW.L, stroke: '#E9EEF4', 'stroke-width': 2.4 }, R.swRig);
  svgEl('line', { x1: 70, y1: 0, x2: 70, y2: SW.L, stroke: '#E9EEF4', 'stroke-width': 2.4 }, R.swRig);
  svgEl('rect', { x: -96, y: SW.L - 4, width: 192, height: 12, rx: 6, fill: '#E9EEF4' }, R.swRig);
  svgEl('circle', { cx: 0, cy: 0, r: 7, fill: '#E9EEF4' }, R.swRig);
  R.swPush = svgEl('g', { opacity: 0 }, s);
  svgEl('circle', { cx: 0, cy: 0, r: 46, fill: 'none', stroke: '#E7A94B', 'stroke-width': 4 }, R.swPush);
  svgEl('path', { d: 'M -150 0 L -62 0 M -84 -18 L -60 0 L -84 18', fill: 'none', stroke: '#E7A94B', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, R.swPush);
  R.swTrail = svgEl('g', {}, s);
  for (let i = 0; i < 4; i++) svgEl('rect', { x: -96, y: -6, width: 192, height: 12, rx: 6, fill: '#20C8E8', opacity: 0 }, R.swTrail);
}
const PUSHES = [T.empujar2, T.justo];
const SW_W = (2 * Math.PI) / (T.justo - T.empujar2);
function swingAmp(t) { let a = 11; for (const p of PUSHES) a += 11 * smooth(p - 0.05, p + 0.25, t); return a; }
function swingAngle(t) { return swingAmp(t) * Math.cos(SW_W * (t - T.empujar2)); }
function renderSwing(t, op) {
  if (!R.swing) return; show(R.swing, op);
  if (op <= 0.002) return;
  const ang = swingAngle(t), A = swingAmp(t);
  R.swRig.setAttribute('transform', `translate(${SW.px} ${SW.py}) rotate(${-ang.toFixed(2)})`);
  const r = SW.L, a0 = (-A - 2) * Math.PI / 180, a1 = (A + 2) * Math.PI / 180;
  const P = (a) => `${(SW.px + Math.sin(a) * r).toFixed(1)} ${(SW.py + Math.cos(a) * r).toFixed(1)}`;
  R.swArc.setAttribute('d', `M ${P(a0)} A ${r} ${r} 0 0 0 ${P(a1)}`);
  // estela: posiciones anteriores
  [...R.swTrail.children].forEach((el, i) => {
    const tt = t - (i + 1) * 0.045; const aa = swingAngle(tt) * Math.PI / 180;
    el.setAttribute('transform', `translate(${(SW.px + Math.sin(-aa) * r).toFixed(1)} ${(SW.py + Math.cos(aa) * r).toFixed(1)}) rotate(${(swingAngle(tt)).toFixed(1) * -1})`);
    el.setAttribute('opacity', (0.22 - i * 0.05).toFixed(2));
  });
  // empujón dorado justo en el punto más alto
  let pu = 0; for (const p of PUSHES) pu = Math.max(pu, smooth(p - 0.18, p - 0.02, t) * (1 - smooth(p + 0.1, p + 0.4, t)));
  const ar = -A * Math.PI / 180; // punto alto (lado izquierdo de la pantalla al empujar hacia la derecha)
  const sx = SW.px + Math.sin(-ar) * r, sy = SW.py + Math.cos(ar) * r;
  R.swPush.setAttribute('transform', `translate(${(sx + 40).toFixed(1)} ${sy.toFixed(1)}) scale(${(0.8 + 0.3 * pu).toFixed(3)})`);
  R.swPush.setAttribute('opacity', pu.toFixed(3));
}

function buildClocks() {
  const s = R.clocks; if (!s) return;
  const dial = (cx, cy, rad, color, ghost) => {
    const g = svgEl('g', { transform: `translate(${cx} ${cy})` }, s);
    svgEl('circle', { cx: 0, cy: 0, r: rad, fill: ghost ? 'rgba(231,169,75,0.04)' : 'rgba(233,238,244,0.04)', stroke: color, 'stroke-width': 3, opacity: ghost ? 0.55 : 0.95, 'stroke-dasharray': ghost ? '10 8' : 'none' }, g);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, big = i % 6 === 0; const r1 = rad - (big ? 26 : 14); svgEl('line', { x1: Math.sin(a) * r1, y1: -Math.cos(a) * r1, x2: Math.sin(a) * (rad - 4), y2: -Math.cos(a) * (rad - 4), stroke: color, 'stroke-width': big ? 4 : 2, opacity: 0.8 }, g); }
    const arc = svgEl('path', { d: '', fill: 'none', stroke: color, 'stroke-width': ghost ? 9 : 7, 'stroke-linecap': 'round', opacity: 0.95 }, g);
    const hand = svgEl('line', { x1: 0, y1: 0, x2: 0, y2: -(rad - 36), stroke: ghost ? '#E7A94B' : '#E9EEF4', 'stroke-width': 5, 'stroke-linecap': 'round' }, g);
    svgEl('circle', { cx: 0, cy: 0, r: 9, fill: ghost ? '#E7A94B' : '#E9EEF4' }, g);
    return { g, arc, hand, rad };
  };
  R.ck1 = dial(250, 760, 150, '#E9EEF4', false);
  R.ck2 = dial(660, 760, 150, '#E7A94B', true);
}
function spiralPath(rad, hours, grow) { // espiral: una vuelta = 24 h; cada vuelta extra se abre hacia fuera
  const n = Math.max(2, Math.floor(hours * 4)); let d = '';
  for (let i = 0; i <= n; i++) { const h = (hours * i) / n; const a = (h / 24) * Math.PI * 2; const r = rad + 18 + grow * (h / 24); d += `${i ? 'L' : 'M'}${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)} `; }
  return d;
}
function renderClocks(t, op) {
  if (!R.clocks) return; show(R.clocks, op); if (op <= 0.002) return;
  const u1 = smooth(T.e9 + 0.1, T.pausa + 0.5, t);
  const h1 = 24 * u1; R.ck1.arc.setAttribute('d', spiralPath(R.ck1.rad, h1, 0));
  R.ck1.hand.setAttribute('transform', `rotate(${(h1 / 24) * 360})`);
  const u2 = ease((t - T.hoy) / (T.sesenta2 - T.hoy));
  const h2 = t < T.hoy ? h1 : lerp(24, 60, u2);
  R.ck2.arc.setAttribute('d', spiralPath(R.ck2.rad, h2, 26));
  R.ck2.hand.setAttribute('transform', `rotate(${(h2 / 24) * 360})`);
  R.ck2.g.setAttribute('transform', `translate(660 760) scale(${(1 + 0.05 * Math.sin(Math.PI * clamp(u2))).toFixed(3)})`);
  const v2 = t >= T.sesenta2 - 0.02 ? '+60 h' : `${Math.round(h2)} h`;
  if (R.ck2val) R.ck2val.textContent = v2;
  if (R.ck1val) R.ck1val.textContent = `${Math.round(h1)} h`;
}

function buildTimeline() {
  const s = R.tline; if (!s) return;
  svgEl('line', { x1: 110, y1: 1130, x2: 870, y2: 1130, stroke: '#E9EEF4', 'stroke-width': 2, opacity: 0.35 }, s);
  R.tlFill = svgEl('line', { x1: 110, y1: 1130, x2: 110, y2: 1130, stroke: '#20C8E8', 'stroke-width': 5, 'stroke-linecap': 'round' }, s);
  for (let i = 0; i <= 14; i++) { const x = lerp(110, 870, i / 14); svgEl('line', { x1: x, y1: 1118, x2: x, y2: 1142, stroke: '#E9EEF4', 'stroke-width': i % 7 === 0 ? 3 : 1.5, opacity: i % 7 === 0 ? 0.8 : 0.4 }, s); }
  R.tlBracket = svgEl('path', { d: 'M 110 1080 L 110 1066 L 653 1066 L 653 1080', fill: 'none', stroke: '#E7A94B', 'stroke-width': 3, opacity: 0 }, s);
  R.tlDot = svgEl('circle', { cx: 110, cy: 1130, r: 13, fill: '#E7A94B' }, s);
  R.tlHalo = svgEl('circle', { cx: 110, cy: 1130, r: 34, fill: 'rgba(231,169,75,0.22)' }, s);
}
function renderTimeline(t, op) {
  if (!R.tline) return; show(R.tline, op); if (op <= 0.002) { show(R.tlBr, 0); show(R.tlEnd, 0); } show(R.tlNow, op, 0, 0); show(R.tlStart, op * 0.7, 0, 0); if (op <= 0.002) return;
  const u = ease((t - T.mil) / (T.diecinueve + 1.3 - T.mil));
  const x = lerp(110, 870, u);
  R.tlFill.setAttribute('x2', x.toFixed(1)); R.tlDot.setAttribute('cx', x.toFixed(1)); R.tlHalo.setAttribute('cx', x.toFixed(1));
  R.tlHalo.setAttribute('r', (30 + 8 * Math.sin(t * 9)).toFixed(1));
  const br = smooth(T.mil - 0.05, T.mil + 0.25, t);
  R.tlBracket.setAttribute('opacity', br.toFixed(3));
  const my = Math.round(lerp(2000, 600, u) / 10) * 10;
  if (R.tlNow) R.tlNow.textContent = `hace ${my >= 1000 ? Math.floor(my / 1000) + '.' + String(my % 1000).padStart(3, '0') : my} millones de años`;
  show(R.tlBr, br * op, 0, 0);
  show(R.tlEnd, 0);
}
function buildBalance() {
  const s = R.balance; if (!s) return;
  svgEl('path', { d: 'M 470 452 L 448 500 L 492 500 Z', fill: 'none', stroke: '#E9EEF4', 'stroke-width': 3, 'stroke-linejoin': 'round', opacity: 0.85 }, s);
  R.beam = svgEl('g', {}, s);
  svgEl('line', { x1: -250, y1: 0, x2: 250, y2: 0, stroke: '#E9EEF4', 'stroke-width': 3.5, 'stroke-linecap': 'round' }, R.beam);
  svgEl('circle', { cx: -250, cy: 0, r: 16, fill: '#E7A94B' }, R.beam);
  svgEl('circle', { cx: 250, cy: 0, r: 16, fill: '#8E9CB0' }, R.beam);
}
function balanceTilt(t) { const x = t - T.tiron; return 14 * Math.exp(-x * 1.15) * Math.cos(x * 4.2) * smooth(T.tiron, T.tiron + 0.15, t); }
function renderBalance(t, op) {
  if (!R.balance) return; show(R.balance, op); if (op <= 0.002) return;
  R.beam.setAttribute('transform', `translate(470 452) rotate(${balanceTilt(t).toFixed(2)})`);
}

// ---------------------------------------------------------------- render principal
export function renderAt(t) {
  t = clamp(t, 0, T.end); curT = t;
  const ang = spinAngle(t);
  earth.rotation.y = ang;
  earthMat.uniforms.uTime.value = t; earthMat.uniforms.uCloud.value = ang * 0.08 + t * 0.01;
  sunCore.material.uniforms.uTime.value = t;
  // valores por defecto de cada fotograma
  let young = 0, light = 1, city = 1, bulge = 0, bulgeAxis = V3(1, 0, 0), tideB = 0, tideAxis = V3(1, 0, 0), atmoA = 0.9;
  let sunPos = V3(-14, 4, -6), sunR = 2.0, sunVis = true, moonPos = V3(30, 0, 0), moonVis = false, moonS = 1;
  let earthVis = true, earthS = 1, starsOp = 1;
  let arcM = [0, 0], arcS = [0, 0], forceOp = 0, debrisOp = 0;
  let cam;

  // ---------- E1 + E2: la Tierra en el espacio y el Sol que aparece detrás
  if (t < T.e3) {
    sunPos = V3(-13, 6.5, 5.0); sunR = 2.1;
    const u2 = ease((t - T.e2) / (T.e3 - T.e2 + 0.25));
    const th = lerp(0.18, 1.95, u2) - 0.06 * smooth(0, T.e2, t);
    const d = lerp(lerp(11.6, 11.0, smooth(0, T.e2, t)), 13.4, u2);
    const y = lerp(0.6, -2.6, u2);
    const pos = V3(Math.sin(th) * d, y, Math.cos(th) * d);
    const look = vlerp(V3(0, 0, 0), V3(-1.2, 1.6, 0.0), u2);
    cam = [pos, look, 30, lerp(-20, 230, u2)];
    light = 1 + 0.25 * smooth(T.gracias, T.sol + 0.3, t);
  }
  // ---------- E3 + E4: Tierra joven, Luna cercana, marea y frenado
  else if (t < T.e5) {
    young = t < T.e4 ? 1 : lerp(1, 0.55, smooth(T.dias, T.poco + 0.5, t));
    sunPos = V3(-16, 5, 9); sunVis = false; city = 0;
    const form = smooth(T.e3 + 0.1, T.luna1 + 0.35, t);
    const md = t < T.e4 ? 2.35 : lerp(2.35, 3.7, ease((t - T.dias) / (T.poco + 0.6 - T.dias)));
    const ma = 0.62 - (t - T.e3) * 0.035;
    moonPos = V3(Math.cos(ma) * md, 0.12 * md, -Math.sin(ma) * md); moonVis = form > 0.01; moonS = lerp(0.2, 1, back(form));
    debrisOp = (1 - smooth(T.luna1 - 0.1, T.luna1 + 0.5, t)) * smooth(T.e3 - 0.1, T.e3 + 0.15, t);
    const mDir = moonPos.clone().normalize();
    const lead = 0.22; // la marea se adelanta a la Luna por el giro
    tideAxis = V3(Math.cos(ma + lead), 0.12, -Math.sin(ma + lead)).normalize();
    tideB = 0.36 * smooth(T.frena - 0.2, T.giro + 0.2, t);
    if (t < T.e4) {
      const u = (t - T.e3) / (T.e4 - T.e3);
      const k = smooth(T.diez - 0.6, T.diez + 0.3, t);
      cam = [V3(lerp(2.4, 1.9, u), lerp(1.5, 1.2, u), lerp(13.6, 12.8, u) - 0.3 * k), V3(lerp(0.6, 0.55, u), lerp(0.3, 0.2, u), lerp(-0.5, -0.4, u)), 30, 170];
    } else {
      const u = ease((t - T.e4) / (T.e5 - T.e4));
      cam = [V3(lerp(1.9, 2.6, u), lerp(4.8, 6.2, u), lerp(13.6, 16.4, u)), V3(lerp(0.65, 1.15, u), 0.0, lerp(-0.4, -0.8, u)), 30, 190];
    }
    void mDir;
  }
  // ---------- E5 + E6 + E7b: el Sol empuja, bultos atmosféricos, equilibrio
  else if (t < T.e8) {
    sunPos = V3(-9.5, 1.0, -5.0); sunR = 1.55;
    if (t >= T.e6 && t < T.e7) { sunPos = V3(-2.3, 3.3, -1.0); sunR = 0.5; }
    const sDir = sunPos.clone().normalize();
    moonPos = V3(3.3, 0.15, 1.3); moonVis = true; moonS = 0.95;
    if (t < T.e6) { // E5
      const u = ease((t - T.e5) / (T.e6 - T.e5));
      light = lerp(0.7, 1.35, smooth(T.solEmp - 0.2, T.empujar, t));
      cam = [V3(lerp(0.4, 0.9, u), lerp(9.6, 9.0, u), lerp(7.8, 7.2, u)), V3(0, 0, -0.2), 32, lerp(20, 30, u)];
      arcM = [smooth(T.e5 + 0.2, T.e5 + 1.2, t), 1];
      arcS = [easeOut((t - T.empujar) / 1.1), smooth(T.empujar - 0.1, T.empujar + 0.1, t)];
    } else if (t < T.e7) { // E6
      const u = ease((t - T.e6) / (T.e7 - T.e6));
      const tug = 0.12 * smooth(T.gravedad, T.tiraba + 0.6, t) + 0.03 * Math.sin((t - T.tiraba) * 5) * smooth(T.tiraba, T.tiraba + 0.3, t);
      bulgeAxis = V3(Math.cos(Math.PI - 0.22 - tug), Math.sin(Math.PI - 0.22 - tug), 0.12).normalize();
      bulge = 0.5 * back(smooth(T.dos - 0.1, T.bultos + 0.3, t));
      atmoA = 1.1;
      forceOp = smooth(T.gravedad - 0.1, T.gravedad + 0.3, t);
      light = 1.25;
      cam = [V3(lerp(0.5, 0.2, u), lerp(0.6, 1.0, u), lerp(10.0, 13.5, u)), V3(lerp(0.05, -0.45, u), lerp(0.2, 1.2, u), 0), 32, lerp(170, 180, u)];
      moonVis = false;
    } else { // E7b: vuelta a la Tierra, flechas equilibradas
      const u = ease((t - T.tiron) / (T.e8 - T.tiron));
      light = 1.2;
      cam = [V3(lerp(0.9, 0.5, u), lerp(9.4, 9.8, u), lerp(7.4, 7.8, u)), V3(0, 0, -0.2), 32, -10];
      const b = balanceTilt(t) / 14;
      arcS = [clamp(0.75 + 0.25 * (1 + b)), 1]; arcM = [clamp(0.75 + 0.25 * (1 - b)), 1]; // oscilan y quedan iguales
    }
  }
  // ---------- E8: el día atascado — Tierra arriba, línea de tiempo abajo
  else if (t < T.e9) {
    sunPos = V3(-14, 3, -4); sunVis = false; light = 1.1;
    const u = (t - T.e8) / (T.e9 - T.e8);
    cam = [V3(lerp(1.2, 0.6, u), lerp(1.4, 1.0, u), lerp(14.6, 13.8, u)), V3(0, -0.8, 0), 30, 0];
    const fr = smooth(T.diecinueve - 0.05, T.diecinueve + 0.3, t);
    void fr;
  }
  // ---------- E9: los dos relojes (espacio profundo)
  else if (t < T.e10) {
    earthVis = false; sunVis = false; moonVis = false;
    const u = (t - T.e9) / (T.e10 - T.e9);
    cam = [V3(0, 0, lerp(12, 11.2, u)), V3(0, 0, 0), 30, 0];
    starsOp = 1;
  }
  // ---------- E10: vuelta al primer plano (bucle)
  else {
    sunPos = V3(-13, 6.5, 5.0); sunVis = false;
    const u = ease((t - T.e10) / (T.vozFin + 0.4 - T.e10));
    const th = lerp(-0.35, 0.18, u), d = lerp(6.5, 11.6, u);
    cam = [V3(Math.sin(th) * d, lerp(1.6, 0.6, u), Math.cos(th) * d), V3(0, 0, 0), 30, -20];
    const hold = (t - T.vozFin) / (T.end - T.vozFin);
    if (t > T.vozFin) { const d2 = lerp(11.6, 11.75, clamp(hold)); cam[0] = V3(Math.sin(0.18) * d2, 0.6, Math.cos(0.18) * d2); }
  }

  if (t > T.e7 + 0.3 && t < T.tiron - 0.3) { earthVis = false; moonVis = false; sunVis = false; arcM = [0, 0]; arcS = [0, 0]; }
  // ---------- aplicar
  shot(cam[0], cam[1], cam[2], cam[3]);
  const sDir = sunPos.clone().normalize();
  earthMat.uniforms.uSun.value.copy(sDir); earthMat.uniforms.uYoung.value = young; earthMat.uniforms.uLight.value = light; earthMat.uniforms.uCity.value = city;
  earth.visible = atmo.visible = atmoHalo.visible = earthVis; earth.scale.setScalar(earthS);
  for (const s of [atmo, atmoHalo]) { const U = s.material.uniforms; U.uSun.value.copy(sDir); U.uAxis.value.copy(bulgeAxis); U.uBulge.value = bulge; }
  atmo.material.uniforms.uAlpha.value = atmoA; atmo.material.uniforms.uFill.value = bulge > 0.01 ? 0.14 * clamp(bulge / 0.3) : 0;
  atmoHalo.material.uniforms.uR.value = 1.07 + 0.0 * bulge;
  tide.visible = earthVis && tideB > 0.005; tide.material.uniforms.uAxis.value.copy(tideAxis); tide.material.uniforms.uBulge.value = tideB; tide.material.uniforms.uSun.value.copy(sDir);
  tide.material.uniforms.uFill.value = 0.42 * clamp(tideB / 0.36);
  sun.visible = sunVis; sun.position.copy(sunPos); sunCore.scale.setScalar(sunR); sunGlow.scale.setScalar(sunR * 6.2 * (0.97 + 0.03 * Math.sin(t * 2.1))); sunGlow2.scale.setScalar(sunR * 2.6);
  moon.visible = moonVis; moon.position.copy(moonPos); moon.scale.setScalar(moonS); moonMat.uniforms.uSun.value.copy(sDir);
  stars.material.opacity = starsOp; stars.rotation.y = t * 0.004;
  dust.position.set(Math.sin(t * 0.21) * 0.3, t * 0.025 - 0.5, 0); dust.lookAt(camera.position); dust.position.add(camera.position.clone().multiplyScalar(0));
  // escombros → Luna
  debris.visible = debrisOp > 0.005;
  if (debris.visible) {
    const a0 = debris.userData.a0, P = debris.geometry.attributes.position; const k = ease(smooth(T.e3 - 0.2, T.luna1 + 0.25, t));
    for (let i = 0; i < a0.length / 4; i++) {
      const a = a0[i * 4] + t * 0.9 / Math.pow(a0[i * 4 + 1], 1.5), rr = a0[i * 4 + 1];
      const ring = V3(Math.cos(a) * rr, a0[i * 4 + 2] + 0.12 * rr, -Math.sin(a) * rr);
      const tgt = moonPos.clone().add(V3((a0[i * 4 + 3] - 0.5) * 0.3, (a0[(i * 4 + 7) % a0.length] - 0.5) * 0.3, (a0[i * 4 + 2]) * 1.2));
      const kk = clamp(k * 1.25 - a0[i * 4 + 3] * 0.25);
      const p = vlerp(ring, tgt, ease(kk));
      P.setXYZ(i, p.x, p.y, p.z);
    }
    P.needsUpdate = true; debris.material.opacity = 0.85 * debrisOp;
  }
  // flechas (ecuador): gris = freno de la Luna, dorada = empuje del Sol
  setArc(arrowMoon, arcM[0], arcM[1]); setArc(arrowSun, arcS[0], arcS[1]);
  arrowMoon.rotation.y = Math.atan2(-moonPos.z, moonPos.x) - 0.5; arrowSun.rotation.y = Math.atan2(-sunPos.z, sunPos.x) - Math.PI - 0.0;
  // líneas de fuerza
  force.visible = forceOp > 0.005;
  if (force.visible) {
    const U = force.userData; const r = 1.022 * (1 + bulge);
    const b1 = bulgeAxis.clone().multiplyScalar(r * 1.02), b2 = bulgeAxis.clone().multiplyScalar(-r * 1.02);
    const s0 = sunPos.clone().addScaledVector(sDir, -sunR * 1.05);
    const g1 = (x) => vlerp(s0, b1, x), g2 = (x) => vlerp(s0, b2, x);
    const dr = easeOut((t - T.gravedad) / 0.6);
    setLine(U.l1, s0, g1(dr)); setLine(U.l2, s0, g2(dr));
    U.l1.material.opacity = 0.75 * forceOp; U.l2.material.opacity = 0.5 * forceOp;
    const P = U.pts.geometry.attributes.position;
    for (let i = 0; i < U.n; i++) { const f = ((i / U.n) + t * 0.55) % 1; const x = 1 - f; const p1 = g1(x * dr), p2 = g2(x * dr); P.setXYZ(i, p1.x, p1.y, p1.z); P.setXYZ(i + U.n, p2.x, p2.y, p2.z); }
    P.needsUpdate = true; U.pts.material.opacity = 0.9 * forceOp;
  }
  renderer.render(scene, camera);

  // ---------------------------------------------------------------- capas 2D
  const sp = project(sunPos), mp = project(moonPos), ep = project(V3(0, 0, 0));
  // gancho E1
  const hk = t < T.e2 + 0.25 ? 1 - smooth(T.e2 - 0.05, T.e2 + 0.25, t) : 0;
  show(R.hook, hk, 0, -30 * smooth(T.e2 - 0.05, T.e2 + 0.25, t));
  const pop = smooth(T.sesenta1 - 0.12, T.sesenta1 + 0.05, t) * (1 - smooth(T.sesenta1 + 0.05, T.sesenta1 + 0.45, t));
  if (R.hook60) R.hook60.style.transform = `scale(${(1 + 0.1 * pop).toFixed(3)})`;
  if (R.hook60) R.hook60.style.textShadow = `0 0 ${(26 + 40 * pop).toFixed(0)}px rgba(231,169,75,${(0.45 + 0.4 * pop).toFixed(2)}), 0 4px 18px rgba(11,18,32,.9)`;
  // «?» dorado junto al Sol
  const qa = t < T.e3 ? back(smooth(T.sol - 0.05, T.sol + 0.35, t)) * (1 - smooth(T.e3 - 0.15, T.e3, t)) : 0;
  show(R.q, clamp(qa), clamp(sp[0] + 170, 80, 840), clamp(sp[1] - 40, 300, 1200), 0.7 + 0.3 * clamp(qa));
  // contador del día
  let cOp = 0, cTxt = '';
  if (win(t, T.unDia, T.e5)) {
    cOp = smooth(T.unDia, T.unDia + 0.3, t) * (1 - smooth(T.e5 - 0.2, T.e5, t));
    if (t < T.diez - 0.02) cTxt = '— h';
    else if (t < T.dias) cTxt = '< 10 h';
    else { const h = lerp(10, 19, ease((t - T.dias) / (T.poco + 0.6 - T.dias))); cTxt = `${Math.floor(h)} h`; }
  } else if (win(t, T.e8, T.e9)) {
    cOp = smooth(T.e8, T.e8 + 0.3, t) * (1 - smooth(T.e9 - 0.2, T.e9, t));
    cTxt = t < T.diecinueve - 0.02 ? '— h' : '19,5 h';
  }
  const cPop = t < T.e5 ? smooth(T.diez - 0.08, T.diez + 0.05, t) * (1 - smooth(T.diez + 0.1, T.diez + 0.5, t)) : smooth(T.diecinueve - 0.08, T.diecinueve + 0.05, t) * (1 - smooth(T.diecinueve + 0.1, T.diecinueve + 0.6, t));
  show(R.counter, cOp, 0, 0);
  if (R.cval) { R.cval.textContent = cTxt; R.cval.style.transform = `scale(${(1 + 0.14 * cPop).toFixed(3)})`; }
  const frozen = smooth(T.diecinueve, T.diecinueve + 0.35, t) * (t < T.e9 ? 1 : 0);
  show(R.frost, frozen, 0, 0);
  if (R.counter) R.counter.classList.toggle('frio', frozen > 0.5);
  // «hace 2.000 millones de años»
  const era = smooth(T.dosmil - 0.05, T.dosmil + 0.25, t) * (1 - smooth(T.e6 - 0.2, T.e6, t));
  show(R.era, era, 0, 10 * (1 - easeOut((t - T.dosmil) / 0.4)));
  // etiquetas de las flechas
  const lm = t >= T.e5 && t < T.e6 ? smooth(T.e5 + 0.6, T.e5 + 1.2, t) * (1 - smooth(T.e6 - 0.2, T.e6, t)) : (t >= T.tiron && t < T.e8 ? smooth(T.tiron + 0.2, T.tiron + 0.6, t) * (1 - smooth(T.e8 - 0.2, T.e8, t)) : 0);
  const ls = t >= T.e5 && t < T.e6 ? smooth(T.empujar, T.empujar + 0.35, t) * (1 - smooth(T.e6 - 0.2, T.e6, t)) : (t >= T.tiron && t < T.e8 ? lm : 0);
  const am = project(V3(Math.cos(arrowMoon.rotation.y + 0.5) * 1.6, 0, -Math.sin(arrowMoon.rotation.y + 0.5) * 1.6));
  const as = project(V3(Math.cos(arrowSun.rotation.y + Math.PI) * 1.6, 0, -Math.sin(arrowSun.rotation.y + Math.PI) * 1.6));
  show(R.lMoon, lm, clamp(am[0] - 90, 70, 560), clamp(am[1] + 40, 300, 1230));
  show(R.lSun, ls, clamp(as[0] - 120, 70, 600), clamp(as[1] - 160, 300, 1230));
  // escala exagerada
  const esc = (t >= T.e4 && t < T.e5) ? smooth(T.frena, T.frena + 0.3, t) * (1 - smooth(T.e5 - 0.2, T.e5, t)) : (t >= T.e6 && t < T.e7 ? smooth(T.dos, T.dos + 0.3, t) * (1 - smooth(T.e7 - 0.2, T.e7, t)) : 0);
  show(R.escala, esc, 0, 0);
  // columpio, balanza, línea de tiempo, relojes
  const swOp = t >= T.e7 && t < T.tiron ? smooth(T.e7, T.e7 + 0.25, t) * (1 - smooth(T.tiron - 0.25, T.tiron, t)) : 0;
  show(R.swBg, swOp * 0.88);
  renderSwing(t, swOp);
  renderBalance(t, t >= T.tiron && t < T.e8 ? smooth(T.tiron, T.tiron + 0.3, t) * (1 - smooth(T.e8 - 0.2, T.e8, t)) : 0);
  const tlOp = t >= T.e8 && t < T.e9 ? smooth(T.e8 + 0.1, T.e8 + 0.5, t) * (1 - smooth(T.e9 - 0.2, T.e9, t)) : 0;
  renderTimeline(t, tlOp);
  const ckOp = t >= T.e9 && t < T.e10 ? smooth(T.e9, T.e9 + 0.3, t) * (1 - smooth(T.e10 - 0.25, T.e10, t)) : 0;
  renderClocks(t, ckOp);
  show(R.ckLab, ckOp, 0, 0);
  const b60 = t >= T.e9 && t < T.e10 ? back(smooth(T.sesenta2 - 0.08, T.sesenta2 + 0.3, t)) * (1 - smooth(T.e10 - 0.25, T.e10, t)) : 0;
  show(R.big60, clamp(b60), 0, 0, 0.85 + 0.15 * clamp(b60));
  show(R.hit, 0.22 * hitAt(t), 0, 0);
  // logotipo final
  const lg = smooth(T.exactamente + 0.2, T.exactamente + 1.0, t);
  show(R.logo, lg, 0, 18 * (1 - easeOut((t - T.exactamente - 0.2) / 0.9)));
  const fl = smooth(T.exactamente + 0.45, T.exactamente + 0.8, t) * (1 - smooth(T.exactamente + 0.9, T.exactamente + 2.2, t));
  show(R.flash, fl * 0.9, 0, 0);
  if (R.logoLine) R.logoLine.style.transform = `scaleX(${easeOut((t - T.exactamente - 0.5) / 0.8).toFixed(3)})`;
  void ep; void mp;
}
