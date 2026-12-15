// MENTE Y MUNDO · Episodio 007 — «El colibrí que se apaga».
// Escena 3D procedural y determinista: todo lo visible es función de t (segundos de HyperFrames).
// Sin requestAnimationFrame y sin aleatoriedad sin semilla. Único dato externo: costas Natural Earth (dominio público).
// Unidades: primer plano en centímetros (el colibrí mide ~9 cm); fondo (Andes) en metros con la misma cámara / 100.
import * as THREE from './lib/three.module.min.js';
import { PTS_VERT, PTS_FRAG, SKY_VERT, SKY_FRAG, MOUNT_VERT, MOUNT_FRAG, BIRD_VERT, BIRD_FRAG, SOLID_VERT, SOLID_FRAG, FAN_VERT, FAN_FRAG, QUAD_VERT, BLUR_FRAG, GLOBE_VERT, GLOBE_FRAG, SPARK_VERT, SPARK_FRAG } from './glsl.js';
import { PNG as LAND_PNG } from './data/tierras.js';

// ---------------------------------------------------------------- tiempos reales de la voz (subtitles/words.json)
export const T = {
  e1: 0.0, cA: 1.55, cB: 3.0,
  e2: 4.70, pero: 4.82,
  e3: 6.0, andes: 7.12,
  e4: 7.85, m4000: 9.33, c4a: 11.0, c4b: 12.45, g40: 12.50, g3: 14.51,
  e5: 15.20, temp5: 15.62, c5: 16.8,
  e6: 18.80, tu: 18.96, hipo: 19.94, dos: 21.09, c6: 20.6,
  e7: 22.30, porque: 22.40,
  e8: 23.40, pocos: 24.12, c8: 25.0,
  e9: 26.50, c9: 28.2,
  e10: 29.85,
  e11: 31.50, c11a: 33.2, mil: 34.06, c11b: 35.7, cuarenta: 36.32,
  e12: 37.15, c12: 38.0,
  e13: 39.30, c13a: 40.5, c13b: 41.5,
  e14: 42.65, espana: 43.59, c14: 44.3, solo: 45.36, america: 45.99,
  e15: 47.20, c15: 48.5,
  e16: 50.40, sigue: 50.64, slogan: 51.33, c16a: 52.0, c16b: 53.3, vozFin: 53.41, end: 54.808,
};
const W = 1080, H = 1920;
const C = { night: 0x0b1220, deep: 0x152b42, cyan: 0x20c8e8, gold: 0xe7a94b, ice: 0xe9eef4 };

// ---------------------------------------------------------------- utilidades deterministas
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const ease = (u) => { u = clamp(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
const back = (u) => { u = clamp(u); const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const lerp = (a, b, u) => a + (b - a) * u;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function hash(i, j, s) { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s) { const i = Math.floor(x), j = Math.floor(y); const fx = x - i, fy = y - j; const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
function fbm2(x, y, s, o = 5) { let a = 0.5, t = 0, f = 1; for (let k = 0; k < o; k++) { t += a * vnoise(x * f, y * f, s + k * 17); f *= 2.03; a *= 0.5; } return t; }
function ridged(x, y, s, o = 6) { let a = 0.5, t = 0, f = 1, w = 1; for (let k = 0; k < o; k++) { let n = 1 - Math.abs(vnoise(x * f, y * f, s + k * 31)); n *= n; t += a * n * w; w = clamp(n * 1.6); f *= 2.05; a *= 0.5; } return t; }
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

let renderer, camera, bgCam, globeCam, R = {};
let fg, bg, gl3, quadScene, rtBg, blurMat;
const L = {}; // uniformes compartidos (luz, escarcha, térmica)
const B = {}; // piezas del colibrí
const P = {}; // atrezo
let skyMat, mountMat, GL = {};

// ================================================================ materiales
function birdMat(o) {
  const u = Object.assign({}, L.shared, {
    uBase: { value: new THREE.Color(o.base) }, uIrid: { value: o.irid }, uBelly: { value: o.belly || 0 }, uSpec: { value: o.spec ?? 0.5 },
    uScal: { value: o.scal ?? 9.0 }, uFeather: { value: o.feather ?? 1 }, uPuff: L.puff, uHeart: o.heart ? L.heart : { value: 0 },
  });
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: BIRD_VERT, fragmentShader: BIRD_FRAG, side: o.side || THREE.FrontSide });
}
function solidMat(o) {
  const u = Object.assign({}, L.shared, {
    uBase: { value: new THREE.Color(o.base) }, uBark: { value: o.bark || 0 }, uMetal: { value: o.metal || 0 }, uEmis: { value: o.emis || 0 },
    uPuff: { value: 0 }, uFrost: o.frost === false ? { value: 0 } : L.shared.uFrost,
  });
  if (o.noThermal) u.uThermal = { value: 0 };
  return new THREE.ShaderMaterial({ uniforms: u, vertexShader: SOLID_VERT, fragmentShader: SOLID_FRAG, side: o.side || THREE.FrontSide });
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}
let GTEX;
function glowSprite(color, size, depthTest = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GTEX, color, transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending, opacity: 0 }));
  s.scale.set(size, size, 1); return s;
}
function displace(geo, amp, freq, seed) {
  const p = geo.attributes.position; const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const d = amp * (fbm2(n.x * freq + n.z * 0.7, n.y * freq - n.z * 0.4, seed, 4) + 0.35 * fbm2(n.z * freq * 2.3, n.x * freq * 2.1, seed + 9, 3));
    v.addScaledVector(n, d); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}

// ================================================================ colibrí procedural
function buildBird() {
  const root = new THREE.Group();
  const body = new THREE.Group(); body.position.set(0, 0.85, 0); root.add(body);
  const mBody = birdMat({ base: 0x101a1c, irid: 1.0, belly: 0.85, scal: 11, spec: 0.7, heart: true });
  const mHead = birdMat({ base: 0x0f181a, irid: 1.25, belly: 0.0, scal: 16, spec: 0.8 });
  const mWing = birdMat({ base: 0x0c1116, irid: 0.25, scal: 4, spec: 0.4, feather: 0.6 });
  const mTail = birdMat({ base: 0x1d2228, irid: 1.4, scal: 4, spec: 0.8 });
  const mBill = solidMat({ base: 0x0d1117, metal: 0.3, frost: false });
  const mFoot = solidMat({ base: 0x1b1f26, frost: false });
  const mEye = solidMat({ base: 0x05070b, metal: 1.0, frost: false });
  // cuerpo: perfil de revolución (pecho redondeado, vientre más claro hacia +z)
  const prof = [[0.0, -0.1], [0.22, 0.0], [0.42, 0.45], [0.6, 1.1], [0.76, 1.8], [0.84, 2.45], [0.8, 2.95], [0.66, 3.4], [0.52, 3.75], [0.46, 4.0]].map(([r, y]) => new THREE.Vector2(r, y));
  const bg = new THREE.LatheGeometry(prof, 40); bg.scale(0.88, 1, 1.05);
  const bodyM = new THREE.Mesh(bg, mBody); body.add(bodyM);
  // cola: abanico corto y metálico
  const tg = new THREE.SphereGeometry(1, 24, 12); tg.scale(0.42, 1.25, 0.07); tg.translate(0, -1.2, 0);
  const tail = new THREE.Mesh(tg, mTail); tail.position.set(0, 0.05, -0.45); tail.rotation.x = 0.30; body.add(tail);
  // alas plegadas: hoja larga y apuntada, cruzan sobre la cola
  const wg = new THREE.SphereGeometry(1, 28, 14); { const p = wg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 0.38 + 0.62 * Math.pow((y + 1) / 2, 0.7); p.setZ(i, p.getZ(i) * k); p.setX(i, p.getX(i) * (0.5 + 0.5 * k)); } }
  wg.scale(0.09, 1.75, 0.42); wg.translate(0, -1.68, 0); wg.computeVertexNormals();
  const wingL = new THREE.Mesh(wg, mWing), wingR = new THREE.Mesh(wg, mWing);
  wingL.position.set(-0.5, 3.0, -0.42); wingR.position.set(0.5, 3.0, -0.42);
  wingL.rotation.set(0.36, 0.25, 0.02); wingR.rotation.set(0.36, -0.25, -0.02); body.add(wingL, wingR);
  // alas en vuelo: abanicos translúcidos (desenfoque de movimiento)
  const fanG = (() => {
    const nA = 36, nR = 8, r0 = 0.3, r1 = 3.4, a0 = -1.15, a1 = 1.15; const pos = [], uv = [], idx = [];
    for (let i = 0; i <= nA; i++) for (let j = 0; j <= nR; j++) { const a = lerp(a0, a1, i / nA), r = lerp(r0, r1, j / nR); pos.push(r * Math.cos(a), 0, r * Math.sin(a)); uv.push(i / nA, j / nR); }
    for (let i = 0; i < nA; i++) for (let j = 0; j < nR; j++) { const a = i * (nR + 1) + j; idx.push(a, a + 1, a + nR + 1, a + 1, a + nR + 2, a + nR + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  })();
  const fanMat = new THREE.ShaderMaterial({ uniforms: { uOpacity: { value: 0 }, uTime: L.shared.uTime, uCol: { value: new THREE.Color(0x8fa6b8) } }, vertexShader: FAN_VERT, fragmentShader: FAN_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const fanL = new THREE.Mesh(fanG, fanMat), fanR = new THREE.Mesh(fanG, fanMat);
  fanR.position.set(0.6, 2.8, -0.2); fanL.position.set(-0.6, 2.8, -0.2); fanL.scale.x = -1; body.add(fanL, fanR);
  // cabeza: esfera, pico largo y fino, ojos pequeños (cerrados en letargo)
  const head = new THREE.Group(); head.position.set(0, 3.62, 0.12); body.add(head);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.62, 36, 24), mHead); hm.position.set(0, 0.4, 0.02); hm.scale.set(1.02, 0.98, 1.12); head.add(hm);
  const billG = new THREE.CylinderGeometry(0.02, 0.075, 2.6, 12, 6); billG.rotateX(Math.PI / 2); billG.translate(0, 0, 1.3);
  const bill = new THREE.Mesh(billG, mBill); bill.position.set(0, 0.3, 0.55); head.add(bill);
  const billTip = new THREE.Object3D(); billTip.position.set(0, 0, 2.6); bill.add(billTip);
  const eyes = [], lids = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), mEye); e.position.set(sx * 0.47, 0.48, 0.33); head.add(e); eyes.push(e);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 10), mHead); l.position.copy(e.position); l.scale.set(0.9, 0.42, 1.0); head.add(l); lids.push(l);
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), solidMat({ base: 0xe9eef4, frost: false })); sp.position.set(sx * 0.5, 0.5, 0.12); sp.scale.set(0.6, 1, 1.4); head.add(sp);
    const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 6), mEye); ln.rotation.x = Math.PI / 2; ln.position.set(sx * 0.53, 0.48, 0.33); head.add(ln); lids.push(ln);
  }
  // patas diminutas que abrazan la rama
  const feet = new THREE.Group(); root.add(feet);
  for (const sx of [-0.32, 0.32]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.75, 8), mFoot); leg.position.set(sx, 0.4, 0.05); feet.add(leg);
    const cl = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 6, 14, Math.PI * 0.8), mFoot); cl.rotation.set(0, Math.PI / 2, Math.PI * 0.75); cl.position.set(sx, -0.38, 0.05); feet.add(cl);
  }
  // latido: brillo cian dentro del pecho
  const heart = glowSprite(C.cyan, 2.2, false); heart.position.set(0, 1.9, 0.6); heart.renderOrder = 10; body.add(heart);
  fg.add(root);
  Object.assign(B, { root, body, head, bill, billTip, eyes, lids, wingL, wingR, fanL, fanR, fanMat, feet, heart, tail });
}
// pose: a = despierto (0 letargo, 1 alerta), f = vuelo (0 posado, 1 cernido)
function pose(a, f, t, wingBeat = 1) {
  const lean = lerp(lerp(-0.12, 0.10, a), 0.78, f);
  B.body.rotation.x = lean;
  B.head.rotation.x = lerp(lerp(-1.06, -0.28, a), -0.86, f);
  B.head.rotation.y = 0.0;
  L.puff.value = 0.11 * (1 - a) * (1 - f);
  const open = a > 0.5 && f >= 0 ? 1 : 0;
  B.eyes.forEach((e) => { e.visible = open === 1; }); B.lids.forEach((l) => { l.visible = open === 0; });
  B.wingL.visible = B.wingR.visible = f < 0.6;
  const fo = smooth(0.15, 0.6, f) * wingBeat; B.fanMat.uniforms.uOpacity.value = 0.8 * fo;
  B.fanL.visible = B.fanR.visible = fo > 0.01;
  B.fanL.rotation.x = B.fanR.rotation.x = -lean + 0.05 * Math.sin(t * 7.0); B.fanR.rotation.z = 0.55; B.fanL.rotation.z = 0.55;
  B.feet.scale.setScalar(lerp(1, 0.55, f)); B.feet.position.y = lerp(0, 0.5, f);
}

// ================================================================ atrezo
function tube(pts, r, mat, seg = 64, rs = 10, gn = 0) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), seg, r, rs, false);
  if (gn > 0) { // nudos y corteza: desplazamiento por ruido a lo largo del tubo
    const p = g.attributes.position, n = g.attributes.normal; const v = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); nn.fromBufferAttribute(n, i); const seg_i = Math.floor(i / (rs + 1));
      const d = r * gn * (0.55 * fbm2(v.x * 0.35, v.z * 0.35 + v.y * 0.2, 3, 4) + 0.25 * fbm2(v.x * 2.2 + nn.y, v.y * 2.2 + nn.z, 5, 3)) - r * 0.25 * (seg_i / seg);
      v.addScaledVector(nn, d); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
  }
  return new THREE.Mesh(g, mat);
}
function buildProps() {
  const bark = solidMat({ base: 0x2e3236, bark: 1 });
  const g = new THREE.Group(); fg.add(g);
  g.add(tube([[-30, -3.6, -4], [-14, -1.2, -1.5], [0, -0.45, 0], [11, -0.9, 1.2], [26, -3.2, 2.5]], 0.45, bark, 140, 14, 0.5));
  g.add(tube([[-30, -3.6, -4], [-42, -40, -10], [-46, -110, -14], [-44, -175, -16]], 1.6, bark, 50, 12));
  g.add(tube([[11, -1.0, 1.2], [16, 3, 4], [19, 7.5, 5]], 0.2, bark, 30, 8));
  g.add(tube([[18, -2.4, 2.1], [24, -6, 8], [30, -8, 12]], 0.22, bark, 30, 8));
  // hojitas de queñua (Polylepis): pequeñas y coriáceas
  const leafM = solidMat({ base: 0x23403e });
  const lg = new THREE.SphereGeometry(1, 10, 6); lg.scale(0.35, 0.08, 0.9);
  const r = mulberry32(7);
  for (const [cx, cy, cz] of [[30, -8, 12], [-26, -2.8, -3.5]]) for (let i = 0; i < 6; i++) {
    const l = new THREE.Mesh(lg, leafM); l.position.set(cx + (r() - 0.5) * 3, cy + (r() - 0.5) * 2.5, cz + (r() - 0.5) * 3);
    l.rotation.set(r() * 3, r() * 6, r() * 3); g.add(l);
  }
  P.branch = g;
  // piedrecita del mismo tamaño que el ave (E12)
  const pg = displace(new THREE.IcosahedronGeometry(1.05, 4), 0.16, 1.6, 21); pg.scale(1.2, 0.88, 1.0);
  P.pebble = new THREE.Mesh(pg, solidMat({ base: 0x4a5563 })); P.pebble.position.set(4.3, 0.78, 0.1); fg.add(P.pebble);
  // flores tubulares (E7)
  const fl = new THREE.Group(); fg.add(fl);
  const petal = solidMat({ base: 0xe7a94b, emis: 0.12, side: THREE.DoubleSide, noThermal: true });
  const stemM = solidMat({ base: 0x2b4a44, bark: 0.3 });
  fl.add(tube([[12, -26, -5], [10, -10, -2.5], [9, 0, -1], [8.5, 4.4, -0.6]], 0.22, stemM, 40, 8));
  const fprof = [[0.2, 0], [0.24, 1.2], [0.3, 2.3], [0.42, 3.1], [0.68, 3.6], [0.95, 3.85], [1.02, 3.95]].map(([a, b]) => new THREE.Vector2(a, b));
  const fgeo = new THREE.LatheGeometry(fprof, 28); fgeo.scale(0.62, 0.62, 0.62);
  const flowers = [];
  for (const [x, y, z, rz, ry] of [[8.5, 4.4, -0.6, 1.95, 0.1], [9.6, 0.6, -1.4, 2.25, -0.5], [8.8, -3.6, 0.2, 1.75, 0.6], [10.4, -7.0, -2.0, 2.4, 0.2]]) {
    const f = new THREE.Mesh(fgeo, petal); f.position.set(x, y, z); f.rotation.set(0, ry, rz); fl.add(f); flowers.push(f);
  }
  const lg2 = new THREE.SphereGeometry(1, 12, 8); lg2.scale(0.6, 0.06, 2.0);
  for (const [x, y, z, a] of [[10.5, -5, -2, 0.6], [11, -12, -3, -0.5], [9.3, -1, -1.2, 2.4], [11.5, -17, -4, 1.4]]) { const l = new THREE.Mesh(lg2, stemM); l.position.set(x, y, z); l.rotation.set(0.5, a, 0.3); fl.add(l); }
  P.flowerSet = fl; P.flower = flowers[0];
  // balanza diminuta y elegante (E8): ave en un platillo, moneda genérica en el otro
  const metal = solidMat({ base: 0xb9c3cf, metal: 0.85, frost: false, noThermal: true });
  const goldM = solidMat({ base: 0xe7a94b, metal: 1.0, frost: false, noThermal: true });
  const bal = new THREE.Group(); fg.add(bal);
  const slabG = displace(new THREE.IcosahedronGeometry(1, 4), 0.08, 2.0, 5); slabG.scale(16, 2.2, 10);
  const slab = new THREE.Mesh(slabG, solidMat({ base: 0x56606c, frost: false })); slab.position.set(0, -2.1, 0); bal.add(slab);
  const baseG = new THREE.LatheGeometry([[0, 0], [3.2, 0], [3.4, 0.25], [3.0, 0.55], [1.0, 0.75], [0.5, 1.2], [0, 1.25]].map(([a, b]) => new THREE.Vector2(a, b)), 48);
  bal.add(new THREE.Mesh(baseG, metal));
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 11.2, 20), metal); col.position.y = 6.6; bal.add(col);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), goldM); fin.position.y = 12.7; bal.add(fin);
  const beam = new THREE.Group(); beam.position.y = 12.1; bal.add(beam);
  const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 17, 12), metal); bm.rotation.z = Math.PI / 2; beam.add(bm);
  for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), goldM); k.position.x = sx * 8.5; beam.add(k); }
  const pans = [];
  const panG = new THREE.LatheGeometry([[0, 0], [2.4, 0.08], [3.1, 0.5], [3.2, 0.62]].map(([a, b]) => new THREE.Vector2(a, b)), 48);
  for (const sx of [-1, 1]) {
    const pg2 = new THREE.Group(); bal.add(pg2);
    const pan = new THREE.Mesh(panG, metal); pg2.add(pan);
    for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + 0.5; const top = V3(0, 7.2, 0), bot = V3(Math.cos(a) * 3.0, 0.6, Math.sin(a) * 3.0); const d = top.clone().sub(bot); const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, d.length(), 5), metal); rod.position.copy(bot.clone().add(top).multiplyScalar(0.5)); rod.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); pg2.add(rod); }
    pans.push(pg2);
  }
  const perch = tube([[-1.8, 0.2, 0], [-0.8, 1.0, 0.1], [0.8, 1.0, -0.1], [1.8, 0.2, 0]], 0.16, bark, 20, 8); pans[0].add(perch);
  const coin = new THREE.Group(); coin.position.set(0.3, 0.32, 0.2); coin.rotation.set(0.06, 0.4, 0.04); pans[1].add(coin);
  coin.add(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.2, 48), goldM));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.045, 8, 48), goldM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.1; coin.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 8, 32), goldM); ring2.rotation.x = Math.PI / 2; ring2.position.y = 0.1; coin.add(ring2);
  P.balance = { g: bal, beam, pans, perch };
  // partículas de cristales de hielo / polen
  P.dust = points(700, 11, [-40, 40, -35, 30], { size: 0.32, rise: -0.6, span: 34, h0: -12, color: C.ice });
  fg.add(P.dust);
}
function points(n, seed, box, o) {
  const r = mulberry32(seed); const pos = new Float32Array(n * 3); const sd = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = lerp(box[0], box[1], r()); pos[i * 3 + 1] = 0; pos[i * 3 + 2] = lerp(box[2], box[3], r()); sd[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: L.shared.uTime, uSize: { value: o.size }, uRise: { value: o.rise }, uSpan: { value: o.span }, uH0: { value: o.h0 }, uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: 0 } },
    vertexShader: PTS_VERT, fragmentShader: PTS_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

// ================================================================ Andes (fondo, metros)
function terrH(x, z) {
  const r = Math.hypot(x, z);
  let h = -1.75 + 0.35 * fbm2(x * 0.12, z * 0.12, 3, 3) + 1.4 * smooth(4, 40, r) * fbm2(x * 0.02, z * 0.02, 4, 3);
  h -= 800 * smooth(5, 320, r) * (0.75 + 0.25 * fbm2(x * 0.0006, z * 0.0006, 8, 2));
  h += smooth(400, 3000, r) * 650 * (fbm2(x * 0.0009, z * 0.0009, 9, 4) + 0.45);
  const m = ridged(x * 0.00016, z * 0.00016, 13, 6);
  h += smooth(1500, 7000, r) * (300 + 3600 * m * m);
  return h;
}
function buildMountains() {
  const NR = 230, NA = 640, r0 = 0.6, r1 = 90000; const pos = [], idx = [];
  pos.push(0, terrH(0, 0), 0);
  for (let i = 0; i < NR; i++) { const r = r0 * Math.pow(r1 / r0, i / (NR - 1)); for (let j = 0; j < NA; j++) { const a = j / NA * Math.PI * 2; const x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, terrH(x, z), z); } }
  for (let j = 0; j < NA; j++) idx.push(0, 1 + (j + 1) % NA, 1 + j);
  for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NA; j++) { const a = 1 + i * NA + j, b = 1 + i * NA + (j + 1) % NA, c = a + NA, d = b + NA; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const u = Object.assign({}, L.bgU, { uKey: L.bgKey, uKeyCol: L.bgKeyCol, uAmb: L.bgAmb, uFog: { value: 0.000032 }, uLowFog: { value: 0.9 }, uSnow: { value: 850 }, uFrost: L.shared.uFrost, uTime: L.shared.uTime, uFogY: { value: -500 } });
  mountMat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: MOUNT_VERT, fragmentShader: dimmed(MOUNT_FRAG) });
  const m = new THREE.Mesh(g, mountMat); m.frustumCulled = false; bg.add(m);
}
function dimmed(src) { return src.replace('void main(){', 'uniform float uBgDim, uBgMono;\nvoid main(){').replace(/gl_FragColor=vec4\(c,1\.0\);\s*\}`?$/, 'c=mix(c,DEEP*dot(c,vec3(0.3,0.5,0.2))*2.4,uBgMono)*uBgDim; gl_FragColor=vec4(c,1.0); }'); }

// ================================================================ globo (E14)
async function buildGlobe() {
  gl3 = new THREE.Scene();
  const img = new Image(); img.src = LAND_PNG; await img.decode();
  const tex = new THREE.Texture(img); tex.flipY = false; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const u = { tLand: { value: tex }, uTime: L.shared.uTime, uAmer: { value: 0 }, uSpain: { value: 0 }, uSweep: { value: 90 }, uKey: { value: V3(-0.4, 0.5, 0.8).normalize() } };
  const globe = new THREE.Group(); gl3.add(globe);
  const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), new THREE.ShaderMaterial({ uniforms: u, vertexShader: GLOBE_VERT, fragmentShader: GLOBE_FRAG }));
  globe.add(sph);
  // chispas de colibrí sobre América (muestreo determinista de la máscara)
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
  const data = cx.getImageData(0, 0, img.width, img.height).data;
  const rnd = mulberry32(99); const pos = [], sd = [], lat = [];
  for (let k = 0; k < 40000 && sd.length < 420; k++) {
    const lo = lerp(-168, -34, rnd()), la = lerp(-55, 70, rnd());
    const px = Math.floor((lo + 180) / 360 * img.width), py = Math.floor((90 - la) / 180 * img.height);
    if (data[(py * img.width + px) * 4] > 200) { const L0 = lo * Math.PI / 180, F = la * Math.PI / 180; pos.push(Math.sin(L0) * Math.cos(F) * 1.004, Math.sin(F) * 1.004, Math.cos(L0) * Math.cos(F) * 1.004); sd.push(rnd()); lat.push(la); }
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('aSeed', new THREE.Float32BufferAttribute(sd, 1)); pg.setAttribute('aLat', new THREE.Float32BufferAttribute(lat, 1));
  const spark = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { uTime: L.shared.uTime, uSize: { value: 16 }, uSweep: u.uSweep, uColor: { value: new THREE.Color(C.ice) }, uOpacity: { value: 0 } }, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spark.frustumCulled = false; globe.add(spark);
  // estrellas de fondo
  const r = mulberry32(5); const sp = [], ss = [];
  for (let i = 0; i < 1600; i++) { const a = r() * Math.PI * 2, z = r() * 2 - 1, q = Math.sqrt(1 - z * z); sp.push(q * Math.cos(a) * 60, z * 60, q * Math.sin(a) * 60 - 20); ss.push(r()); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('aSeed', new THREE.Float32BufferAttribute(ss, 1)); sg.setAttribute('aLat', new THREE.Float32BufferAttribute(ss.map(() => 0), 1));
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: { uTime: L.shared.uTime, uSize: { value: 5 }, uSweep: { value: -90 }, uColor: { value: new THREE.Color(C.ice) }, uOpacity: { value: 0.55 } }, vertexShader: SPARK_VERT, fragmentShader: SPARK_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  stars.frustumCulled = false; gl3.add(stars);
  const halo = glowSprite(C.cyan, 3.1); halo.material.opacity = 0.35; halo.renderOrder = -1; halo.material.depthTest = false; gl3.add(halo);
  globeCam = new THREE.PerspectiveCamera(30, W / H, 0.01, 200);
  GL = { globe, u, spark, halo };
}

// ================================================================ cámara
function camKeys(keys, t) { // keys: [t, [px,py,pz], [tx,ty,tz], fov]; Catmull-Rom entre claves
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[Math.min(keys.length - 1, i + 1)], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const u = clamp((t - k1[0]) / Math.max(1e-6, k2[0] - k1[0]));
  const cr = (a, b, c, d) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3); };
  const P0 = [0, 1, 2].map((q) => cr(k0[1][q], k1[1][q], k2[1][q], k3[1][q]));
  const Q = [0, 1, 2].map((q) => cr(k0[2][q], k1[2][q], k2[2][q], k3[2][q]));
  return { pos: V3(...P0), tgt: V3(...Q), fov: lerp(k1[3], k2[3], u * u * (3 - 2 * u)) };
}
const orbit = (t, t0, t1, a0, a1, rad, y, tgt, fov) => { const a = lerp(a0, a1, ease((t - t0) / (t1 - t0))); return { pos: V3(tgt[0] + Math.sin(a) * rad, y, tgt[2] + Math.cos(a) * rad), tgt: V3(...tgt), fov }; };
function setCam(cam, c, offY = 0) { cam.position.copy(c.pos); cam.lookAt(c.tgt); cam.fov = c.fov; cam.setViewOffset(W, H, 0, offY, W, H); cam.updateProjectionMatrix(); }
function project(v, cam = camera) { const p = v.clone().project(cam); return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z]; }
// plano maestro (fotograma 0 = último fotograma)
const HOME0 = [[32, 9.5, 31], [0, 3.5, 0], 30], HOME1 = [[29, 10.2, 34], [0, 3.5, 0], 30];

// ================================================================ build
export async function build(canvas, refs) {
  R = refs;
  THREE.ColorManagement.enabled = false;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(C.night, 1);
  GTEX = glowTex();
  fg = new THREE.Scene(); bg = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, W / H, 0.3, 8000);
  bgCam = new THREE.PerspectiveCamera(30, W / H, 0.4, 200000);
  L.shared = {
    uTime: { value: 0 }, uKey: { value: V3(-0.7, 0.6, 0.1).normalize() }, uKeyCol: { value: new THREE.Color(0.42, 0.52, 0.66) }, uAmb: { value: 1 }, uRim: { value: 0.6 },
    uDawn: { value: 0 }, uFrost: { value: 1 }, uThermal: { value: 0 }, uTemp: { value: 1 }, uGlow: { value: 1 },
  };
  L.puff = { value: 0.1 }; L.heart = { value: 0 };
  L.bgU = { uSunDir: { value: V3(0.8, 0.06, -0.6).normalize() }, uDay: { value: 0 }, uDawn: { value: 0 }, uBgDim: { value: 1 }, uBgMono: { value: 0 } };
  L.bgKey = { value: V3(-0.5, 0.55, -0.6).normalize() }; L.bgKeyCol = { value: new THREE.Color(0.30, 0.37, 0.48) }; L.bgAmb = { value: 0.9 };
  skyMat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, L.bgU, { uMoonDir: { value: V3(-0.42, 0.40, -0.81).normalize() }, uStars: { value: 1 }, uTime: L.shared.uTime, uMoon: { value: 1 } }), vertexShader: SKY_VERT, fragmentShader: dimmed(SKY_FRAG), side: THREE.BackSide, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100000, 64, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; bg.add(sky); L.sky = sky;
  buildMountains(); buildBird(); buildProps(); await buildGlobe();
  rtBg = new THREE.WebGLRenderTarget(W / 2, H / 2, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
  blurMat = new THREE.ShaderMaterial({ uniforms: { tSrc: { value: rtBg.texture }, uRes: { value: new THREE.Vector2(W / 2, H / 2) }, uBlur: { value: 0 } }, vertexShader: QUAD_VERT, fragmentShader: BLUR_FRAG, depthTest: false, depthWrite: false });
  quadScene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat); q.frustumCulled = false; quadScene.add(q);
}

// ================================================================ capas HTML
const show = (el, o, tf) => { if (!el) return; el.style.opacity = o.toFixed(3); el.style.visibility = o > 0.002 ? 'visible' : 'hidden'; if (tf !== undefined) el.style.transform = tf; };
const LABELS = [
  // t0, t1, pre, main, sub
  [T.m4000, T.c4b - 0.05, 'A CASI', '≈ 4.000 M', 'de altitud'],
  [T.g40, T.g3, 'TEMPERATURA CORPORAL', '40 °C', ''],
  [T.g3, T.e5 + 0.3, 'TEMPERATURA CORPORAL', '40 °C → 3 °C', ''],
  [T.dos, T.e7 - 0.05, '', '−2 °C = HIPOTERMIA', ''],
  [T.pocos, T.e9 - 0.05, 'PESA', 'POCOS GRAMOS', 'como una moneda'],
  [T.mil, T.cuarenta, 'EL CORAZÓN', '+1.000', 'latidos por minuto'],
  [T.cuarenta, T.e12 - 0.05, 'EL CORAZÓN', '< 40', 'latidos por minuto'],
  [T.solo, T.e15 - 0.05, '', 'SOLO EN AMÉRICA', ''],
];
const GOLD_HITS = [T.m4000, T.g40, T.g3, T.temp5, T.dos, T.pocos, T.mil, T.cuarenta, T.solo, T.sigue];
const HITS = GOLD_HITS.concat([T.porque, T.e13, T.america]);
let labIdx = -1;
function updLabel(t) {
  let k = -1; for (let i = 0; i < LABELS.length; i++) if (t >= LABELS[i][0] && t < LABELS[i][1]) k = i;
  if (k !== labIdx) {
    labIdx = k;
    if (k >= 0) {
      const Lb = LABELS[k]; R.labPre.textContent = Lb[2]; R.labMain.textContent = Lb[3]; R.labSub.textContent = Lb[4];
      const n = Lb[3].length; R.labMain.style.fontSize = Math.min(150, Math.floor(880 / (n * 0.62))) + 'px';
      R.labPre.style.display = Lb[2] ? 'block' : 'none'; R.labSub.style.display = Lb[4] ? 'block' : 'none';
    }
  }
  if (k < 0) { show(R.lab, 0); return; }
  const Lb = LABELS[k]; const a = (t - Lb[0]) / 0.22; const out = smooth(Lb[1] - 0.14, Lb[1], t);
  const s = lerp(0.78, 1, back(a)); show(R.lab, clamp(a * 1.6) * (1 - out), `scale(${s.toFixed(4)})`);
}
// termómetros: valor en °C -> altura y color (dorado caliente, cian frío)
function setTherm(el, fill, val, temp, label, cold) {
  const f = clamp(temp / 44); fill.style.transform = `scaleY(${f.toFixed(4)})`;
  const k = cold === undefined ? smooth(5, 38, temp) : 1 - cold; const A = k < 0.5 ? [32, 200, 232] : [233, 238, 244], Bc = k < 0.5 ? [233, 238, 244] : [231, 169, 75], kk = k < 0.5 ? k * 2 : k * 2 - 1;
  const c = `rgb(${Math.round(lerp(A[0], Bc[0], kk))},${Math.round(lerp(A[1], Bc[1], kk))},${Math.round(lerp(A[2], Bc[2], kk))})`;
  fill.style.background = c; val.textContent = label; val.style.color = c; el.style.setProperty('--tc', c);
}
// pulso: tabla de fase (integral de la frecuencia cardiaca) para un trazo continuo entre fotogramas
const PH = { t0: 30.5, dt: 1 / 600, n: 7800, v: null };
const rate = (t) => { const fast = 1000 / 60, slow = 38 / 60; if (t < T.mil + 0.85) return fast; const k = smooth(T.mil + 0.85, T.cuarenta + 0.2, t); return Math.exp(lerp(Math.log(fast), Math.log(slow), k)); };
function phaseAt(t) {
  if (!PH.v) { PH.v = new Float64Array(PH.n); let p = 0; for (let i = 0; i < PH.n; i++) { PH.v[i] = p; p += rate(PH.t0 + i * PH.dt) * PH.dt; } }
  const x = clamp((t - PH.t0) / PH.dt, 0, PH.n - 1.001); const i = Math.floor(x); return lerp(PH.v[i], PH.v[i + 1], x - i);
}
const beat = (ph) => { const f = ph - Math.floor(ph); return Math.exp(-Math.pow((f - 0.30) / 0.022, 2)) - 0.35 * Math.exp(-Math.pow((f - 0.36) / 0.03, 2)) + 0.12 * Math.exp(-Math.pow((f - 0.62) / 0.06, 2)); };
function pulsePath(t) {
  const N = 300, win = 2.2, w = 940, mid = 100, amp = 80; let d = '';
  for (let i = 0; i <= N; i++) { const x = i / N * w; const tau = t - (1 - i / N) * win; const y = mid - amp * beat(phaseAt(tau)); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
  return d;
}

// ================================================================ luz por escena
const LIGHT = {
  night: { key: [-0.55, 0.62, 0.55], col: [0.62, 0.72, 0.9], amb: 1.15, rim: 0.85, sun: [0.8, -0.3, -0.6], day: 0, dawn: 0, stars: 1, moon: 1, bgKey: [-0.5, 0.55, -0.6], bgCol: [0.30, 0.37, 0.50], bgAmb: 0.85 },
  day: { key: [0.5, 0.78, 0.45], col: [1.05, 1.0, 0.92], amb: 2.3, rim: 0.18, sun: [0.35, 0.82, -0.45], day: 1, dawn: 0, stars: 0, moon: 0, bgKey: [0.35, 0.82, -0.45], bgCol: [1.0, 0.97, 0.9], bgAmb: 2.4 },
  dawn: { key: [0.86, 0.22, -0.3], col: [1.3, 0.88, 0.46], amb: 0.85, rim: 0.7, sun: [0.75, 0.05, -0.66], day: 0.18, dawn: 1, stars: 0.12, moon: 0, bgKey: [0.75, 0.10, -0.66], bgCol: [1.1, 0.78, 0.42], bgAmb: 0.9 },
  dusk: { key: [-0.8, 0.2, -0.2], col: [1.15, 0.74, 0.38], amb: 0.75, rim: 0.6, sun: [-0.7, 0.03, -0.7], day: 0.1, dawn: 0.85, stars: 0.25, moon: 0, bgKey: [-0.7, 0.08, -0.7], bgCol: [0.95, 0.62, 0.34], bgAmb: 0.8 },
};
function applyLight(a, b, k) {
  const A = LIGHT[a], Bq = LIGHT[b]; const m = (x, y) => x.map((v, i) => lerp(v, y[i], k));
  const s = L.shared; s.uKey.value.set(...m(A.key, Bq.key)).normalize(); s.uKeyCol.value.setRGB(...m(A.col, Bq.col));
  s.uAmb.value = lerp(A.amb, Bq.amb, k); s.uRim.value = lerp(A.rim, Bq.rim, k); s.uDawn.value = lerp(A.dawn, Bq.dawn, k);
  L.bgU.uSunDir.value.set(...m(A.sun, Bq.sun)).normalize(); L.bgU.uDay.value = lerp(A.day, Bq.day, k); L.bgU.uDawn.value = lerp(A.dawn, Bq.dawn, k);
  skyMat.uniforms.uStars.value = lerp(A.stars, Bq.stars, k); skyMat.uniforms.uMoon.value = lerp(A.moon, Bq.moon, k);
  L.bgKey.value.set(...m(A.bgKey, Bq.bgKey)).normalize(); L.bgKeyCol.value.setRGB(...m(A.bgCol, Bq.bgCol)); L.bgAmb.value = lerp(A.bgAmb, Bq.bgAmb, k);
}

// ================================================================ renderAt
function placeBirdTip(target) { B.root.updateMatrixWorld(true); const tip = new THREE.Vector3(); B.billTip.getWorldPosition(tip); B.root.position.add(target.clone().sub(tip)); }

export function renderAt(t) {
  t = clamp(t, 0, T.end);
  const s = L.shared; s.uTime.value = t;
  let cam, offY = 0, blur = 3.0, set = 'bird';
  // estado por defecto
  let frost = 1, thermal = 0, temp = 1, glow = 1, awake = 0, fly = 0, heart = 0, dust = 0.5, dustCol = C.ice;
  let showBranch = true, showPebble = false, showFlower = false, showBal = false;
  B.root.position.set(0, 0, 0); B.root.rotation.set(0, 0, 0);
  const ov = { hook: 0, thB: 0, thH: 0, hum: 0, rec: 0, thud: 0, porque: 0, drop: 0, pulse: 0, share: 0, sigue: 0, slogan: 0, dot: 0, esp: 0 };
  let thBval = 40, thHval = 37, thBpos = 0;
  applyLight('night', 'night', 0);

  if (t < T.e2) { // E1: el pájaro escarchado e inmóvil; la cámara se mueve
    if (t < T.cA) cam = camKeys([[0, ...HOME0], [T.cA, ...HOME1]], t);
    else if (t < T.cB) cam = camKeys([[T.cA, [-30, 2.0, 11], [0, 4.0, 0], 27], [T.cB, [-28, 2.6, 15], [0, 4.0, 0], 27]], t);
    else cam = camKeys([[T.cB, [-6.5, 9.5, 11.5], [0, 5.4, 0.6], 30], [T.e2, [-5.2, 9.0, 12.5], [0, 5.4, 0.6], 30]], t);
    ov.hook = 1; if (t < T.cA) offY = 60;
  } else if (t < T.e3) { // E2: detalle del pecho; leve movimiento y latido cian
    cam = camKeys([[T.e2, [9.5, 5.0, 14.5], [0, 3.0, 0.5], 32], [T.e3, [8.0, 4.6, 13.0], [0, 2.9, 0.5], 32]], t); offY = 90;
    const ph = (t - T.pero) * 1.1; heart = t > T.pero ? 0.25 + 0.75 * Math.exp(-Math.pow(((ph % 1) + 1) % 1 / 0.12, 2)) : 0;
    L.breath = 0.02 * Math.sin((t - T.e2) * 5.0);
  } else if (t < T.e4) { // E3: retroceso rápido; los Andes bajo las estrellas
    const k = easeOut((t - T.e3) / 1.6);
    cam = { pos: V3(lerp(5, 380, k), lerp(4.5, 300, k), lerp(16, 2600, k)), tgt: V3(0, lerp(3.8, 900, k), lerp(0, -9000, k)), fov: lerp(30, 52, k) };
    blur = lerp(3.0, 0, smooth(T.e3, T.e3 + 0.7, t));
    ov.dot = smooth(T.e3 + 0.9, T.e3 + 1.2, t);
  } else if (t < T.e5) { // E4: visión térmica; de 40 °C a 3 °C
    offY = 190;
    thermal = smooth(T.e4, T.e4 + 0.45, t); temp = 1 - ease((t - T.g40) / (T.g3 - T.g40 + 0.15));
    if (t < T.m4000) cam = camKeys([[T.e4, [-15, 5.2, 40], [0, 3.6, 0], 30], [T.m4000, [-12, 5.6, 41], [0, 3.6, 0], 30]], t);
    else if (t < T.c4a) { cam = camKeys([[T.m4000, [70, 26, 120], [0, 12, 0], 34], [T.c4a, [60, 30, 128], [0, 14, 0], 34]], t); blur = 1.2; }
    else if (t < T.c4b) cam = camKeys([[T.c4a, [14, 4.6, 34], [0, 3.4, 0.3], 30], [T.c4b, [11, 5.0, 33], [0, 3.4, 0.3], 30]], t);
    else { cam = camKeys([[T.c4b, [-1, 5, 50], [-1.6, 3.6, 0], 30], [T.e5, [-3, 5.6, 47], [-1.6, 3.6, 0], 30]], t); }
    ov.thud = thermal; ov.thB = smooth(T.c4b - 0.2, T.c4b + 0.1, t);
    thBval = t < T.g40 ? 40 : lerp(40, 3, ease((t - T.g40) / (T.g3 - T.g40 + 0.15)));
  } else if (t < T.e6) { // E5: récord
    offY = 190;
    thermal = 1; temp = 0;
    if (t < T.c5) cam = camKeys([[T.e5, [16, 22, 26], [0, 3.4, 0], 30], [T.c5, [13, 23, 29], [0, 3.4, 0], 30]], t);
    else cam = camKeys([[T.c5, [-24, 3.2, 40], [-1.0, 3.4, 0], 29], [T.e6, [-19, 3.8, 42], [-1.0, 3.4, 0], 29]], t);
    ov.thud = 1; ov.thB = 1; thBval = 3; ov.rec = smooth(T.temp5, T.temp5 + 0.2, t);
  } else if (t < T.e7) { // E6: comparación con un humano
    offY = 230;
    thermal = 1; temp = 0;
    if (t < T.c6) cam = camKeys([[T.e6, [-12, 4.6, 48], [-1.7, 3.6, 0], 30], [T.c6, [-10, 5.0, 46], [-1.7, 3.6, 0], 30]], t);
    else cam = camKeys([[T.c6, [10, 6.0, 47], [-1.6, 3.6, 0], 30], [T.e7, [8, 6.6, 46], [-1.6, 3.6, 0], 30]], t);
    ov.thud = 0; ov.hum = smooth(T.tu, T.tu + 0.3, t); ov.thH = ov.hum; ov.thB = 1; thBpos = 1;
    thHval = lerp(37, 35, ease((t - T.hipo) / (T.dos - T.hipo + 0.1)));
    thBval = lerp(40, 3, ease((t - T.tu - 0.3) / 1.6));
  } else if (t < T.e8) { // E7: relanzamiento; giro rápido a pleno día; cernido en una flor
    applyLight('night', 'day', smooth(T.e7, T.e7 + 0.35, t));
    frost = 0; awake = 1; fly = 1; showBranch = false; showFlower = true; dust = 0.35; dustCol = C.gold;
    const a = lerp(-2.4, 0.35, easeOut((t - T.e7) / 0.65)) + 0.12 * (t - T.e7);
    cam = { pos: V3(4 + Math.sin(a) * 30, 4.5 + 2 * Math.sin(a * 0.5), Math.cos(a) * 30), tgt: V3(3.5, 3.0, -0.5), fov: 32 }; offY = 180;
    ov.porque = smooth(T.porque, T.porque + 0.15, t) * (1 - smooth(T.e8 - 0.12, T.e8, t));
  } else if (t < T.e9) { // E8: balanza diminuta; ave frente a una moneda
    applyLight('day', 'day', 0); frost = 0; awake = 1; showBranch = false; showBal = true; dust = 0.3; dustCol = C.gold;
    if (t < T.c8) cam = camKeys([[T.e8, [4, 14, 100], [0, 2.5, 0], 30], [T.c8, [9, 16, 94], [0, 2.5, 0], 30]], t);
    else { cam = camKeys([[T.c8, [26, 7, 52], [3.5, 0.5, 0], 30], [T.e9, [22, 8, 55], [3.5, 0.5, 0], 30]], t); offY = -80; }
  } else if (t < T.e10) { // E9: cae la noche; la reserva de energía se vacía
    const k = smooth(T.e9 + 0.2, T.e10, t);
    if (k < 0.5) applyLight('day', 'dusk', k * 2); else applyLight('dusk', 'night', k * 2 - 1);
    frost = 0; awake = 1 - smooth(T.c9 + 0.8, T.e10, t);
    if (t < T.c9) cam = camKeys([[T.e9, [12, 3.6, 30], [1, 3.9, 0], 30], [T.c9, [15, 4.4, 28], [1, 3.9, 0], 30]], t);
    else cam = camKeys([[T.c9, [-9, 6.5, 25], [0.5, 3.9, 0], 30], [T.e10, [-7, 6.0, 26.5], [0.5, 3.9, 0], 30]], t);
    ov.drop = smooth(T.e9 + 0.25, T.e9 + 0.5, t);
  } else if (t < T.e11) { // E10: se apaga; el brillo baja como una luz que se atenúa
    thermal = smooth(T.e10, T.e10 + 0.3, t); glow = lerp(1, 0.5, ease((t - T.e10 - 0.2) / 0.7)); temp = 1 - ease((t - T.e10 - 0.75) / 0.7);
    frost = 0.45 * smooth(T.e10 + 0.4, T.e11, t);
    cam = camKeys([[T.e10, [0.5, 4.6, 27], [0, 3.8, 0], 30], [T.e11, [0.2, 4.3, 22], [0, 3.8, 0], 30]], t);
    ov.thud = thermal;
  } else if (t < T.e12) { // E11: el corazón pasa de +1.000 a <40 latidos por minuto
    thermal = 1; temp = 0; glow = 0.6; frost = lerp(0.45, 0.85, (t - T.e11) / (T.e12 - T.e11));
    const ph = phaseAt(t); heart = clamp(0.35 + 0.9 * beat(ph));
    if (t < T.c11a) cam = camKeys([[T.e11, [-20, 5.4, 52], [0, 3.4, 0], 30], [T.c11a, [-17, 5.8, 54], [0, 3.4, 0], 30]], t);
    else if (t < T.c11b) cam = camKeys([[T.c11a, [16, 5.0, 52], [0, 3.4, 0.5], 30], [T.c11b, [13, 5.4, 51], [0, 3.4, 0.5], 30]], t);
    else cam = camKeys([[T.c11b, [0.5, 7, 58], [0, 3.4, 0], 30], [T.e12, [-1.5, 6.4, 55], [0, 3.4, 0], 30]], t);
    offY = 220; ov.thud = 0; ov.pulse = smooth(T.e11 + 0.1, T.e11 + 0.4, t) * (1 - smooth(T.e12 - 0.15, T.e12, t));
  } else if (t < T.e13) { // E12: inmóvil, como una piedra
    showPebble = true;
    if (t < T.c12) cam = orbit(t, T.e12, T.c12 + 0.6, 0.85, 0.45, 42, 6.0, [2.2, 3.2, 0], 30);
    else cam = orbit(t, T.c12 - 0.4, T.e13, -0.15, -0.6, 40, 10.0, [2.2, 3.0, 0], 30);
    offY = 130;
  } else if (t < T.e14) { // E13: amanecer; la escarcha se funde, vuelve el dorado y despega
    applyLight('night', 'dawn', smooth(T.e13, T.e13 + 0.9, t));
    frost = 1 - smooth(T.c13a - 0.2, T.c13b, t);
    thermal = smooth(T.c13a, T.c13a + 0.25, t) * (1 - smooth(T.c13b + 0.15, T.c13b + 0.45, t)); temp = smooth(T.c13a + 0.1, T.c13b - 0.1, t);
    awake = smooth(T.c13a + 0.3, T.c13b - 0.2, t);
    const fk = smooth(T.c13b - 0.1, T.c13b + 0.25, t); fly = fk;
    const up = ease((t - T.c13b - 0.15) / 1.0);
    B.root.position.set(lerp(0, 9, up), lerp(0, 9, up), lerp(0, 4, up));
    if (t < T.c13a) cam = camKeys([[T.e13, [-22, 3.0, 31], [1, 4.6, 0], 31], [T.c13a, [-19, 3.4, 30], [1, 4.6, 0], 31]], t);
    else if (t < T.c13b) cam = camKeys([[T.c13a, [7, 6.8, 14], [0, 4.0, 0.3], 30], [T.c13b, [6, 6.4, 13], [0, 4.0, 0.3], 30]], t);
    else cam = camKeys([[T.c13b, [-12, 5.5, 33], [1, 5.0, 0], 31], [T.e14, [-11, 10, 35], [5, 9.5, 2], 31]], t);
    dust = 0.5; dustCol = C.gold;
  } else if (t < T.e15) { // E14: mapa; solo en América
    set = 'globe';
  } else if (t < T.e16) { // E15: vuela hacia la cámara y se posa al atardecer
    applyLight('dusk', 'dusk', 0); frost = 0; awake = 1;
    const k = ease((t - T.e15) / (T.c15 - T.e15));
    fly = 1 - smooth(T.c15 - 0.2, T.c15 + 0.15, t);
    if (t < T.c15) { B.root.position.set(lerp(-26, 0, k), lerp(16, 0, k) + 0.6 * Math.sin(t * 9), lerp(-60, 0, k)); B.root.rotation.y = lerp(0.9, 0, k); }
    cam = t < T.c15 ? camKeys([[T.e15, [3, 5.5, 34], [-6, 6, -10], 32], [T.c15, [4, 5, 30], [0, 4, 0], 31]], t)
      : camKeys([[T.c15, [24, 5.6, 25], [0.6, 3.6, 0], 30], [T.e16, [25, 6.2, 23], [0.6, 3.6, 0], 30]], t);
    offY = 230;
    ov.share = smooth(T.e15 + 0.13, T.e15 + 0.35, t);
    dust = 0.4; dustCol = C.gold;
  } else { // E16: vuelve la noche; se escarcha en el encuadre del inicio
    applyLight('dusk', 'night', smooth(T.e16, T.e16 + 1.1, t));
    frost = smooth(T.e16 + 0.4, T.c16b, t); awake = 1 - smooth(T.e16 + 0.2, T.c16a, t);
    offY = 200;
    if (t < T.c16a) cam = camKeys([[T.e16, [-22, 7, 46], [0, 3.4, 0], 30], [T.c16a, [-18, 7.6, 48], [0, 3.4, 0], 30]], t);
    else if (t < T.c16b) cam = camKeys([[T.c16a, [-46, 3.2, 20], [0, 3.6, 0], 27], [T.c16b, [-43, 3.8, 25], [0, 3.6, 0], 27]], t);
    else { cam = camKeys([[T.c16b, [35.5, 8.8, 27.5], [0, 3.5, 0], 30], [T.end, ...HOME0]], t); offY = 60; }
    ov.sigue = smooth(T.sigue, T.sigue + 0.15, t) * (1 - smooth(T.slogan - 0.12, T.slogan + 0.05, t));
    ov.slogan = smooth(T.slogan + 0.02, T.slogan + 0.3, t) * (1 - smooth(T.end - 0.62, T.end - 0.38, t));
    ov.hook = smooth(T.end - 0.36, T.end - 0.08, t);
  }

  // golpes en cada cifra: zoom-punch de cámara + destello dorado
  let hk = 0, hg = 0;
  for (const h of HITS) { const d = t - h; if (d >= -0.01 && d < 1.2) hk = Math.max(hk, Math.exp(-Math.max(0, d) * 6.5)); }
  for (const h of GOLD_HITS) { const d = t - h; if (d >= -0.01 && d < 1.2) hg = Math.max(hg, Math.exp(-Math.max(0, d) * 7.5)); }

  if (set === 'globe') renderGlobe(t, hk);
  else {
    // estado de materiales y pose
    s.uFrost.value = frost; s.uThermal.value = thermal; s.uTemp.value = temp; s.uGlow.value = glow;
    pose(awake, fly, t);
    if (t >= T.e2 && t < T.e3) { B.body.scale.set(1 + L.breath, 1 - L.breath * 0.5, 1 + L.breath); } else B.body.scale.set(1, 1, 1);
    P.branch.visible = showBranch; P.pebble.visible = showPebble; P.flowerSet.visible = showFlower; P.balance.g.visible = showBal;
    if (showFlower) { // cernido: punta del pico en la boca de la flor
      B.root.rotation.y = 1.35; P.flower.updateMatrixWorld(true);
      const mouth = V3(0, 3.6 * 0.62, 0).applyMatrix4(P.flower.matrixWorld);
      B.root.position.set(0, 0, 0); placeBirdTip(mouth);
      B.root.position.y += 0.25 * Math.sin(t * 6.0); B.root.position.x += 0.1 * Math.sin(t * 4.3);
    }
    if (showBal) { // balanza en equilibrio que se asienta
      const bb = P.balance; const ang = 0.06 * Math.exp(-(t - T.e8) * 1.6) * Math.cos((t - T.e8) * 6.0);
      bb.beam.rotation.z = ang; bb.g.position.set(0, -6.5, -1);
      for (let i = 0; i < 2; i++) { const sx = i === 0 ? -1 : 1; bb.pans[i].position.set(sx * 8.5 * Math.cos(ang), 12.1 + sx * 8.5 * Math.sin(ang) - 7.2, 0); }
      bb.g.updateMatrixWorld(true); const pp = V3(0, 1.05, 0).applyMatrix4(bb.pans[0].matrixWorld);
      B.root.position.copy(pp); B.root.scale.setScalar(1);
    }
    const hp = B.heart.material; hp.opacity = 0.55 * heart; B.heart.visible = heart > 0.01; L.heart.value = heart;
    P.dust.material.uniforms.uOpacity.value = dust * (1 - 0.6 * thermal); P.dust.material.uniforms.uColor.value.set(dustCol);
    cam.fov *= 1 - 0.07 * hk;
    const wob = 0.004 * cam.pos.distanceTo(cam.tgt) * (1 - smooth(T.end - 1.2, T.end, t)); cam.pos.x += Math.sin(t * 0.9) * wob; cam.pos.y += Math.sin(t * 0.7 + 1.0) * wob * 0.6;
    setCam(camera, cam, offY);
    bgCam.position.copy(camera.position).multiplyScalar(0.01); bgCam.quaternion.copy(camera.quaternion); bgCam.fov = camera.fov;
    bgCam.setViewOffset(W, H, 0, offY, W, H); bgCam.updateProjectionMatrix();
    L.bgU.uBgDim.value = 1 - 0.55 * thermal; L.bgU.uBgMono.value = 0.85 * thermal;
    L.sky.position.copy(bgCam.position);
    renderer.autoClear = true;
    if (blur > 0.3) { renderer.setRenderTarget(rtBg); renderer.render(bg, bgCam); renderer.setRenderTarget(null); blurMat.uniforms.uBlur.value = blur; renderer.render(quadScene, bgCam); }
    else { renderer.setRenderTarget(null); renderer.render(bg, bgCam); }
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(fg, camera); renderer.autoClear = true;
  }

  // ---------------------------------------------------------------- capas HTML
  show(R.hook, ov.hook);
  updLabel(t);
  let fl = 0; for (const tr of [T.porque, T.e13]) fl = Math.max(fl, (1 - smooth(tr, tr + 0.38, t)) * smooth(tr - 0.04, tr, t));
  fl = Math.max(fl, 0.45 * (1 - smooth(T.slogan, T.slogan + 0.5, t)) * smooth(T.slogan - 0.04, T.slogan, t));
  show(R.flash, fl); show(R.hit, 0.5 * hg);
  show(R.thud, ov.thud);
  if (ov.thud > 0) { R.thScan.style.transform = `translateY(${(((t * 0.45) % 1) * 560).toFixed(1)}px)`; R.thTxt.textContent = 'VISIÓN TÉRMICA'; }
  show(R.thB, ov.thB); if (ov.thB > 0) { setTherm(R.thB, R.thBf, R.thBv, thBval, Math.round(thBval) + ' °C'); R.thB.style.left = (thBpos ? 380 : 64) + 'px'; }
  show(R.thH, ov.thH); if (ov.thH > 0) setTherm(R.thH, R.thHf, R.thHv, thHval, Math.round(thHval) + ' °C', clamp((37 - thHval) / 2));
  show(R.hum, ov.hum); if (ov.hum > 0) R.hum.style.setProperty('--hc', t >= T.dos - 0.2 ? '#20C8E8' : '#E9EEF4');
  show(R.rec, ov.rec, `scale(${lerp(0.8, 1, back((t - T.temp5) / 0.3)).toFixed(4)})`);
  if (ov.rec > 0) { const sp = (t - T.temp5) % 1.6; R.recStar.style.opacity = (0.35 + 0.65 * Math.exp(-sp * 3)).toFixed(3); R.recStar.style.transform = `rotate(${(t * 40).toFixed(1)}deg) scale(${(0.8 + 0.4 * Math.exp(-sp * 3)).toFixed(3)})`; }
  show(R.porque, ov.porque, `scale(${lerp(0.7, 1, back((t - T.porque) / 0.25)).toFixed(3)})`);
  show(R.drop, ov.drop);
  if (ov.drop > 0) { const f = 1 - ease((t - 27.0) / 2.2); R.dropFill.setAttribute('y', (40 + 236 * (1 - f)).toFixed(1)); R.dropOut.setAttribute('stroke', f < 0.08 ? (Math.sin(t * 14) > 0 ? '#20C8E8' : '#E9EEF4') : '#E7A94B'); R.dropPct.textContent = Math.round(f * 100) + ' %'; }
  show(R.pulse, ov.pulse); if (ov.pulse > 0) R.pulseP.setAttribute('d', pulsePath(t));
  show(R.share, ov.share);
  if (ov.share > 0) { const ph = ((t - T.e15) % 1.1) / 1.1; R.shareRing.style.transform = `scale(${(1 + ph * 0.7).toFixed(3)})`; R.shareRing.style.opacity = (0.8 * (1 - ph)).toFixed(3); R.shareIc.style.transform = `scale(${(1 + 0.06 * Math.exp(-ph * 6)).toFixed(3)})`; }
  show(R.sigue, ov.sigue, `scale(${(lerp(0.8, 1, back((t - T.sigue) / 0.25)) * (1 + 0.04 * Math.sin((t - T.sigue) * 9))).toFixed(4)})`);
  show(R.slogan, ov.slogan, `scale(${lerp(0.94, 1, easeOut((t - T.slogan) / 0.6)).toFixed(4)})`);
  show(R.dot, ov.dot);
  if (ov.dot > 0) { const p = project(V3(0, 4, 0)); R.dot.style.left = (p[0] - 34).toFixed(1) + 'px'; R.dot.style.top = (p[1] - 34).toFixed(1) + 'px'; R.dot.style.transform = `scale(${(1 + 0.15 * Math.sin(t * 8)).toFixed(3)})`; }
  show(R.esp, set === 'globe' ? GL.esp : 0);
  if (set === 'globe' && GL.esp > 0) { R.esp.style.left = (GL.espP[0] - 30).toFixed(1) + 'px'; R.esp.style.top = (GL.espP[1] - 30).toFixed(1) + 'px'; }
}

// ---------------------------------------------------------------- E14: globo
function renderGlobe(t, hk) {
  const u = GL.u;
  // giro: de España (lon −4, lat 40) al Atlántico occidental con América completa
  const k = ease((t - T.c14 + 0.2) / 1.3);
  const lon = lerp(-4, -66, k), lat = lerp(38, 8, k);
  GL.globe.rotation.set(lat * Math.PI / 180, -lon * Math.PI / 180, 0, 'XYZ');
  const dist = lerp(lerp(2.25, 2.05, smooth(T.e14, T.c14, t)), 11.0, k);
  globeCam.position.set(0, -0.1, dist); globeCam.lookAt(0, -0.1, 0); globeCam.fov = 30 * (1 - 0.06 * hk);
  globeCam.setViewOffset(W, H, 0, lerp(0, 60, k), W, H); globeCam.updateProjectionMatrix();
  u.uSpain.value = smooth(T.espana - 0.1, T.espana + 0.2, t) * (1 - smooth(T.c14 + 0.3, T.c14 + 0.9, t));
  u.uAmer.value = smooth(T.c14 + 0.6, T.c14 + 1.0, t);
  u.uSweep.value = lerp(85, -62, smooth(T.c14 + 0.7, T.america + 0.2, t));
  GL.spark.material.uniforms.uOpacity.value = smooth(T.c14 + 0.8, T.c14 + 1.3, t);
  GL.halo.scale.setScalar(2.45); GL.halo.position.set(0, 0, -0.2);
  GL.globe.updateMatrixWorld(true);
  const F = 40.2 * Math.PI / 180, L0 = -3.7 * Math.PI / 180; const sp = V3(Math.sin(L0) * Math.cos(F), Math.sin(F), Math.cos(L0) * Math.cos(F)).applyMatrix4(GL.globe.matrixWorld);
  GL.espP = project(sp, globeCam); GL.esp = u.uSpain.value * (sp.z > 0.2 ? 1 : 0);
  renderer.setRenderTarget(null); renderer.autoClear = true; renderer.render(gl3, globeCam);
}
