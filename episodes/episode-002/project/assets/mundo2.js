// MENTE Y MUNDO · Episodio 002 — la ilusión del tablero y la sombra.
// Render determinista guiado por el tiempo de HyperFrames (renderAt(t)); sin rAF ni azar sin semilla.
// La iluminación del tablero se calcula en un shader propio: color en pantalla = albedo × luz,
// luz = 1 a plena luz y AMB (0,5) dentro de la sombra. Sin tone mapping, sin especular, sin niebla sobre el tablero.
import * as THREE from './lib/three.module.min.js';

const W = 1080, H = 1920;
export const CUE = {
  e1: 0, e2: 4.49, A: 4.64, B: 6.62, e3: 10.56, quitemos: 12.02, e4: 13.91, e5: 16.30, mirar: 17.06,
  e6: 21.95, laDescuenta: 31.11, e7: 32.30, reflejar: 34.07, negra: 35.51, blanca: 37.58,
  e8: 38.56, dividio: 40.65, y2015: 41.84, e9: 43.71, cuantas: 48.44, e10: 50.07, end: 53.484,
};
// colores sRGB (0–255): la casilla oscura es exactamente la mitad de la clara
const RGB = { light: [196, 204, 214], dark: [98, 102, 107], floor: [16, 26, 46], night: [11, 18, 32], deep: [21, 43, 66], prism: [30, 52, 78], cyan: [32, 200, 232], gold: [231, 169, 75], ice: [233, 238, 244] };
const v3 = (c) => new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255);
const AMB = 0.5;          // factor de luz dentro de la sombra
const PEN = 0.14;         // semiancho de la penumbra (en casillas)
// geometría de la escena (en unidades de casilla; tablero x,z ∈ [-3,3], +z hacia la cámara)
const PRISM = { x: 1.5, z: -2.0, r: 1.15, h: 3.8 };
const SH = { x: Math.cos(130 * Math.PI / 180) * 1.2, z: Math.sin(130 * Math.PI / 180) * 1.2 }; // desplazamiento de la sombra por unidad de altura
const LDIR = new THREE.Vector3(-SH.x, 1, -SH.z).normalize(); // dirección hacia la luz
export const TILE_A = [0, 2], TILE_B = [2, 3];

// ---------------------------------------------------------------- utilidades
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- sombra analítica: envolvente convexa del hexágono barrido
function hexagon() { const p = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; p.push([PRISM.x + PRISM.r * Math.cos(a), PRISM.z + PRISM.r * Math.sin(a)]); } return p; }
function hull(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
const HEX = hexagon();
const HULL = hull(HEX.concat(HEX.map(([x, z]) => [x + SH.x * PRISM.h, z + SH.z * PRISM.h])));
const EDGES = HULL.map((a, i) => { const b = HULL[(i + 1) % HULL.length]; const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez); const nx = ez / L, nz = -ex / L; return [nx, nz, a[0] * nx + a[1] * nz]; });
const HEXE = HEX.map((a, i) => { const b = HEX[(i + 1) % 6]; const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez); const nx = ez / L, nz = -ex / L; return [nx, nz, a[0] * nx + a[1] * nz]; });
const sdfE = (E, x, z) => { let d = -1e9; for (const e of E) d = Math.max(d, e[0] * x + e[1] * z - e[2]); return d; };
// clasificación de casillas (mismo criterio que el shader): L luz plena, S sombra total, P penumbra, X bajo el prisma
export const TILES = [];
for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
  const x0 = -3 + i, z0 = -3 + j; let mn = 1e9, mx = -1e9, under = false;
  for (let a = 0; a <= 10; a++) for (let b = 0; b <= 10; b++) { const x = x0 + a / 10, z = z0 + b / 10; const d = sdfE(EDGES, x, z); mn = Math.min(mn, d); mx = Math.max(mx, d); if (sdfE(HEXE, x, z) < 0) under = true; }
  const dark = (i + j) % 2 === 0;
  const c = under ? 'X' : mn > PEN ? 'L' : mx < -PEN ? 'S' : 'P';
  TILES.push({ i, j, dark, c, same: (dark && c === 'L') || (!dark && c === 'S') });
}

// ---------------------------------------------------------------- shaders
const SHADOW_GLSL = `
uniform vec3 uEdges[8]; uniform int uNE; uniform float uPen; uniform float uAmb;
uniform float uSweep; uniform float uSweepOn;
float shadowSdf(vec2 p){ float d=-1e9; for(int i=0;i<8;i++){ if(i>=uNE) break; vec3 e=uEdges[i]; d=max(d, e.x*p.x+e.y*p.y-e.z);} return d; }
float lightAt(vec2 p){
  float vis = smoothstep(-uPen, uPen, shadowSdf(p));
  vis = max(vis, uSweepOn * step(p.x, uSweep));   // el "cerebro" descuenta la sombra (E6, mitad inferior)
  return uAmb + (1.0 - uAmb) * vis;
}`;
const VERT_W = `varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
function shadowUniforms() {
  const e = []; for (let i = 0; i < 8; i++) { const x = EDGES[i] || [0, 0, 0]; e.push(new THREE.Vector3(x[0], x[1], x[2])); }
  return { uEdges: { value: e }, uNE: { value: EDGES.length }, uPen: { value: PEN }, uAmb: { value: AMB }, uSweep: { value: -10 }, uSweepOn: { value: 0 }, uFade: { value: 0 }, uNight: { value: v3(RGB.night) } };
}
let U; // uniformes compartidos
function boardMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign(U, { uLight: { value: v3(RGB.light) }, uDark: { value: v3(RGB.dark) }, uKeepA: { value: new THREE.Vector2(...TILE_A) }, uKeepB: { value: new THREE.Vector2(...TILE_B) }, uKeep: { value: 1 }, uHideAB: { value: 0 }, uCyan: { value: v3(RGB.cyan) } }),
    vertexShader: VERT_W,
    fragmentShader: `precision highp float; varying vec3 vW; ${SHADOW_GLSL}
      uniform vec3 uLight; uniform vec3 uDark; uniform vec2 uKeepA; uniform vec2 uKeepB; uniform float uKeep; uniform float uHideAB; uniform float uFade; uniform vec3 uNight; uniform vec3 uCyan;
      void main(){
        vec2 p = vW.xz; vec2 t = floor(p + 3.0);
        bool dark = mod(t.x + t.y, 2.0) < 0.5;
        vec3 col = (dark ? uDark : uLight) * lightAt(p);
        float isAB = (all(equal(t, uKeepA)) || all(equal(t, uKeepB))) ? 1.0 : 0.0;
        col = mix(col, uNight, clamp(uFade * (1.0 - isAB * uKeep) + isAB * uHideAB, 0.0, 1.0));
        col += uCyan * uSweepOn * exp(-abs(p.x - uSweep) / 0.035) * 0.9 * step(uSweep, 3.2) * step(-3.2, uSweep);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
function floorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, { uAlb: { value: v3(RGB.floor) } }),
    vertexShader: VERT_W,
    fragmentShader: `precision highp float; varying vec3 vW; ${SHADOW_GLSL}
      uniform vec3 uAlb; uniform float uFade; uniform vec3 uNight;
      void main(){ vec2 p = vW.xz; vec3 col = uAlb * lightAt(p);
        float far = smoothstep(11.0, 48.0, length(p));   // atmósfera solo lejos del tablero
        col = mix(col, uNight, max(far, uFade)); gl_FragColor = vec4(col, 1.0); }`,
  });
}
function lambertMaterial(rgb) { // mate puro: ambiente uniforme + una direccional, normalizado para que el suelo horizontal dé 1
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, { uAlb: { value: v3(rgb) }, uLd: { value: LDIR.clone() }, uK: { value: (1 - AMB) / LDIR.y } }),
    vertexShader: VERT_W,
    fragmentShader: `precision highp float; varying vec3 vW; varying vec3 vN; uniform vec3 uAlb; uniform vec3 uLd; uniform float uK; uniform float uAmb; uniform float uFade; uniform vec3 uNight;
      void main(){ float L = uAmb + uK * max(0.0, dot(normalize(vN), uLd)); vec3 col = uAlb * min(L, 1.0); gl_FragColor = vec4(mix(col, uNight, uFade), 1.0); }`,
  });
}
function flatMaterial(rgb, opacity = 1) { // color exacto en pantalla (sin gestión de color)
  return new THREE.ShaderMaterial({ uniforms: { uCol: { value: v3(rgb) }, uOp: { value: opacity } }, transparent: opacity < 1, depthTest: false, depthWrite: false,
    vertexShader: `void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uOp; void main(){ gl_FragColor = vec4(uCol, uOp); }` });
}
function glowMaterial(rgb, op) { // resplandor de fondo (solo lejos)
  return new THREE.ShaderMaterial({ uniforms: { uCol: { value: v3(rgb) }, uOp: { value: op } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uCol; uniform float uOp; void main(){ float d = length(vUv-0.5)*2.0; float a = pow(max(0.0,1.0-d),2.2)*uOp; gl_FragColor = vec4(uCol*a, a); }` });
}

// ---------------------------------------------------------------- escenas
const labels = {}; const L = labels;
let renderer, camera, scene, prismEdges, quadA, quadB, bridge, paper = {}, auxCam;
function buildBoard() {
  scene = new THREE.Scene(); scene.background = new THREE.Color().setRGB(RGB.night[0] / 255, RGB.night[1] / 255, RGB.night[2] / 255, THREE.SRGBColorSpace);
  U = shadowUniforms();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), boardMaterial()); scene.add(board);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(6, 0.22, 6).toNonIndexed(), lambertMaterial(RGB.deep)); slab.position.y = -0.112; slab.geometry.computeVertexNormals(); scene.add(slab);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), floorMaterial()); floor.position.y = -0.22; scene.add(floor);
  const pg = new THREE.CylinderGeometry(PRISM.r, PRISM.r, PRISM.h, 6, 1).toNonIndexed(); pg.computeVertexNormals();
  const prism = new THREE.Mesh(pg, lambertMaterial(RGB.prism)); prism.rotation.y = Math.PI / 6; prism.position.set(PRISM.x, PRISM.h / 2 + 0.002, PRISM.z); scene.add(prism);
  prismEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(PRISM.r * 1.002, PRISM.r * 1.002, PRISM.h, 6, 1)), new THREE.LineBasicMaterial({ color: new THREE.Color().setRGB(32 / 255, 200 / 255, 232 / 255, THREE.SRGBColorSpace), transparent: true, opacity: 0.32 }));
  prismEdges.rotation.y = Math.PI / 6; prismEdges.position.copy(prism.position); scene.add(prismEdges);
  // atmósfera: solo al fondo, muy lejos del tablero
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(160, 70), glowMaterial(RGB.deep, 0.9)); glow.position.set(0, 6, -70); scene.add(glow);
  const glow2 = new THREE.Mesh(new THREE.PlaneGeometry(90, 30), glowMaterial(RGB.cyan, 0.07)); glow2.position.set(-12, 9, -66); scene.add(glow2);
  const r = mulberry32(7), pos = [];
  for (let i = 0; i < 260; i++) pos.push((r() - 0.5) * 140, 2 + r() * 40, -40 - r() * 50);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: new THREE.Color().setRGB(0.6, 0.72, 0.82, THREE.SRGBColorSpace), size: 0.18, transparent: true, opacity: 0.35, depthWrite: false })));
  // A y B como piezas sueltas (E3–E5): color exacto = el que ya tienen en pantalla
  const sq = new THREE.PlaneGeometry(1, 1);
  quadA = new THREE.Mesh(sq, flatMaterial(RGB.dark)); quadB = new THREE.Mesh(sq, flatMaterial(RGB.dark));
  bridge = new THREE.Mesh(sq, flatMaterial(RGB.dark));
  for (const q of [quadA, quadB, bridge]) { q.renderOrder = 10; q.visible = false; scene.add(q); }
}
function buildPaper() { // E7: hoja blanca en sombra profunda y hoja negra bajo un foco
  const s = new THREE.Scene(); s.background = scene.background.clone();
  const sheet = (alb, k) => new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.8), new THREE.ShaderMaterial({ uniforms: { uCol: { value: v3(alb).multiplyScalar(k) } },
    vertexShader: `void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`, fragmentShader: `uniform vec3 uCol; void main(){ gl_FragColor = vec4(min(uCol, vec3(1.0)), 1.0); }` }));
  const whiteAlb = RGB.ice, blackAlb = [24, 27, 33], kShadow = 0.16, kSun = 2.6;
  paper.white = sheet(whiteAlb, kShadow); paper.black = sheet(blackAlb, kSun); paper.white.scale.set(0.86, 0.86, 1); paper.black.scale.set(0.86, 0.86, 1);
  paper.refl = { white: (whiteAlb[0] + whiteAlb[1] + whiteAlb[2]) / 765 * kShadow, black: (blackAlb[0] + blackAlb[1] + blackAlb[2]) / 765 * kSun };
  paper.white.position.set(-1.15, 1.3, 0); paper.black.position.set(1.15, 1.3, 0);
  // sombra profunda alrededor de la hoja blanca: un panel oscuro por encima que la tapa de la luz
  const occl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.16), flatMaterial(RGB.deep)); occl.position.set(-1.15, 2.75, 0.9); occl.rotation.z = -0.08; occl.renderOrder = 2; occl.material.depthTest = true;
  // foco sobre la hoja negra: cono de luz (resplandor de fondo, detrás de las hojas)
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), glowMaterial(RGB.ice, 0.34)); pool.position.set(1.15, 1.3, -1.2);
  const cone = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; void main(){ float w = mix(0.12, 0.5, 1.0-vUv.y); float a = smoothstep(w, w*0.35, abs(vUv.x-0.5)) * (0.05 + 0.16*(1.0-vUv.y)); vec3 c = vec3(0.91,0.93,0.96)*a; gl_FragColor = vec4(c, a); }` }));
  cone.position.set(1.15, 4.3, -1.4);
  const r = mulberry32(19), pos = []; for (let i = 0; i < 160; i++) pos.push((r() - 0.5) * 40, (r() - 0.5) * 30, -14 - r() * 20);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  s.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: 0x8fa6bf, size: 0.08, transparent: true, opacity: 0.3, depthWrite: false })));
  // pared de fondo con la misma luz: charco de foco alrededor de la hoja negra, penumbra profunda alrededor de la blanca
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShaderMaterial({ uniforms: { uNightC: { value: v3(RGB.night) }, uAlb: { value: v3(RGB.ice).multiplyScalar(0.2) }, uC: { value: new THREE.Vector2(1.15, 1.3) }, uSun: { value: kSun }, uSh: { value: kShadow } },
    vertexShader: `varying vec2 vP; void main(){ vP = (modelMatrix*vec4(position,1.0)).xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uNightC; uniform vec3 uAlb; uniform vec2 uC; uniform float uSun, uSh; varying vec2 vP; void main(){ vec2 d = (vP-uC)/vec2(1.45,1.75); float r = length(d); float k = mix(uSh, uSun, 1.0 - smoothstep(0.78, 1.05, r)); gl_FragColor = vec4(max(min(uAlb*k, vec3(1.0)), uNightC), 1.0); }` }));
  wall.position.set(0, 0, -1.6);
  s.add(wall, cone, paper.white, paper.black);
  paper.scene = s; paper.cone = cone; paper.pool = pool;
}

// ---------------------------------------------------------------- cámara
const BASE = { el: 1.05, dist: 23, look: new THREE.Vector3(0, 0.5, 1.1), fov: 38 };
function setBoardCam(cam, az, dist, aspect = W / H, offsetPx = 70, look = BASE.look) {
  cam.fov = BASE.fov; cam.aspect = aspect;
  cam.position.set(look.x + Math.sin(az) * Math.cos(BASE.el) * dist, look.y + Math.sin(BASE.el) * dist, look.z + Math.cos(az) * Math.cos(BASE.el) * dist);
  cam.lookAt(look);
  if (offsetPx) cam.setViewOffset(W, H, offsetPx, 0, W, H); else cam.clearViewOffset();
  cam.updateProjectionMatrix();
}
function camAt(t) { // devuelve [az, dist]
  if (t < CUE.e2) return [0, lerp(BASE.dist * 1.03, BASE.dist, ease(t / CUE.e2))];
  if (t < CUE.e5 + 1.0) return [0, BASE.dist];
  if (t < CUE.e6) { const u = smooth(CUE.e5 + 1.0, CUE.e6 + 0.4, t); return [lerp(0, 0.20, u), BASE.dist * lerp(1, 0.98, u)]; }
  return [0, BASE.dist];
}

// ---------------------------------------------------------------- etiquetas HTML proyectadas
const tmpV = new THREE.Vector3();
function project(x, y, z, cam) { tmpV.set(x, y, z).project(cam); return [(tmpV.x * 0.5 + 0.5) * W, (-tmpV.y * 0.5 + 0.5) * H]; }
function tileBox(i, j, cam) { const xs = [], ys = []; for (const [dx, dz] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const p = project(-3 + i + dx, 0, -3 + j + dz, cam); xs.push(p[0]); ys.push(p[1]); } return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), c: project(-2.5 + i, 0, -2.5 + j, cam) }; }
function quadBox(q, cam) { const xs = [], ys = []; for (const [dx, dy] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) { tmpV.set(dx, dy, 0).applyMatrix4(q.matrixWorld).project(cam); xs.push((tmpV.x * 0.5 + 0.5) * W); ys.push((-tmpV.y * 0.5 + 0.5) * H); } return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), c: [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2] }; }
function placeTag(el, x, y, a, pulse) {
  el.style.opacity = clamp(a).toFixed(3);
  el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  el.querySelector('.ring').style.transform = `scale(${(1 + 0.55 * pulse).toFixed(3)})`;
  el.querySelector('.ring').style.boxShadow = `0 0 ${(18 * pulse).toFixed(1)}px rgba(32,200,232,${(0.8 * pulse).toFixed(2)})`;
}
const pulseAt = (t, t0) => (t >= t0 ? Math.exp(-(t - t0) * 3.2) * smooth(t0, t0 + 0.08, t) : 0) + (t >= t0 + 0.5 ? 0.6 * Math.exp(-(t - t0 - 0.5) * 3.2) : 0);

// ---------------------------------------------------------------- render por tiempo
export function renderAt(t) {
  for (const k of ['secA', 'secB', 'halfTop', 'halfBot', 'cuantas', 'paperUI', 'dress']) if (L[k]) L[k].style.opacity = '0';
  L.dip.style.opacity = dipAt(t).toFixed(3);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  if (t < CUE.e6) return renderBoardSeq(t);
  if (t < CUE.e7) return renderSplit(t);
  if (t < CUE.e8) return renderPaper(t);
  if (t < CUE.e9) return renderDress(t);
  return renderChallenge(t);
}
function setCommon(fade, keep, hideAB, sweepOn, sweep) {
  U.uFade.value = fade; U.uSweepOn.value = sweepOn; U.uSweep.value = sweep;
  scene.traverse((o) => { const m = o.material; if (m && m.uniforms) { if (m.uniforms.uFade) m.uniforms.uFade.value = fade; if (m.uniforms.uSweepOn) { m.uniforms.uSweepOn.value = sweepOn; m.uniforms.uSweep.value = sweep; } if (m.uniforms.uKeep) { m.uniforms.uKeep.value = keep; m.uniforms.uHideAB.value = hideAB; } } });
  prismEdges.material.opacity = 0.32 * (1 - fade);
}
// destino de las piezas sueltas: una junto a otra, mirando a cámara
function quadPose(q, tile, t, side, gapU) {
  const [i, j] = tile;
  const fromPos = new THREE.Vector3(-2.5 + i, 0.003, -2.5 + j), fromQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const d = 11.5, size = 1.05;
  const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
  const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize(), up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  const center = camera.position.clone().addScaledVector(fwd, d).addScaledVector(up, 0.25);
  const toPos = center.clone().addScaledVector(right, side * (size / 2 + gapU / 2));
  const toQ = camera.quaternion.clone();
  const u = ease(clamp(t));
  q.position.lerpVectors(fromPos, toPos, u); q.quaternion.copy(fromQ).slerp(toQ, u); q.scale.setScalar(lerp(1, size, u));
}
function renderBoardSeq(t) {
  const [az, dist] = camAt(t); setBoardCam(camera, az, dist);
  // E3: todo se desvanece salvo A y B; E5: vuelve
  const fade = smooth(CUE.quitemos, CUE.quitemos + 0.75, t) * (1 - smooth(CUE.e5 + 0.35, CUE.e5 + 1.1, t));
  const slideOut = smooth(CUE.quitemos + 0.8, CUE.e4 - 0.05, t), slideBack = smooth(CUE.e5, CUE.e5 + 0.8, t);
  const sl = slideOut * (1 - slideBack);
  const loose = sl > 0.0005;
  setCommon(fade, 1, loose ? 1 : 0, 0, -10);
  const gap = lerp(0.5, 0.18, smooth(CUE.e4, CUE.e4 + 0.45, t)) ;
  quadA.visible = quadB.visible = loose;
  if (loose) { quadPose(quadA, TILE_A, sl, -1, gap); quadPose(quadB, TILE_B, sl, 1, gap); }
  // E4: franja del mismo color que las une
  const br = smooth(CUE.e4 + 0.35, CUE.e4 + 0.9, t) * (1 - smooth(CUE.e5 - 0.05, CUE.e5 + 0.2, t));
  bridge.visible = loose && br > 0.001;
  if (bridge.visible) { bridge.position.lerpVectors(quadA.position, quadB.position, 0.5); bridge.quaternion.copy(quadA.quaternion); bridge.scale.set(quadA.scale.x * (gap + 0.06) * br + 0.0001, quadA.scale.x * 0.34, 1); }
  scene.updateMatrixWorld(true);
  renderer.render(scene, camera);
  // etiquetas A / B (al lado de la casilla, nunca encima)
  const a = 1;
  const bA = loose ? quadBox(quadA, camera) : tileBox(...TILE_A, camera), bB = loose ? quadBox(quadB, camera) : tileBox(...TILE_B, camera);
  if (loose && slideOut > 0.6) {
    placeTag(L.secA, bA.c[0] - 44, bA.y1 + 26, a, 0); placeTag(L.secB, bB.c[0] - 44, bB.y1 + 26, a, 0);
  } else {
    const eA = project(-3 + TILE_A[0], 0, -2.5 + TILE_A[1], camera), eB = project(-2 + TILE_B[0], 0, -2.5 + TILE_B[1], camera);
    placeTag(L.secA, eA[0] - 98, eA[1] - 38, a, pulseAt(t, CUE.A)); placeTag(L.secB, eB[0] + 12, eB[1] - 38, a, pulseAt(t, CUE.B));
  }
}
function renderSplit(t) { // E6: arriba la luz tal como llega; abajo, lo que interpreta el cerebro
  const halves = [[0, 'top'], [1, 'bot']];
  renderer.setScissorTest(true);
  renderer.setViewport(0, 0, W, H); renderer.setScissor(0, 0, W, H); renderer.setClearColor(scene.background); renderer.clear();
  const sweep = lerp(-3.6, 3.6, ease(smooth(CUE.laDescuenta, CUE.laDescuenta + 0.95, t)));
  const hh = 560, tops = [300, 300 + hh + 24];
  quadA.visible = quadB.visible = bridge.visible = false;
  for (const [k] of halves) {
    const y = H - tops[k] - hh; // coordenadas GL desde abajo
    renderer.setViewport(0, y, W, hh); renderer.setScissor(0, y, W, hh);
    auxCam.fov = 30; auxCam.aspect = W / hh; const az = lerp(-0.08, 0.08, (t - CUE.e6) / (CUE.e7 - CUE.e6));
    const look = new THREE.Vector3(0.35, 0.6, 0.1), dist = 15.5, el = 0.78;
    auxCam.position.set(look.x + Math.sin(az) * Math.cos(el) * dist, look.y + Math.sin(el) * dist, look.z + Math.cos(az) * Math.cos(el) * dist); auxCam.lookAt(look);
    auxCam.setViewOffset(W, hh, 60, 0, W, hh); auxCam.updateProjectionMatrix();
    setCommon(0, 1, 0, k === 1 ? 1 : 0, k === 1 ? sweep : -10);
    renderer.render(scene, auxCam);
  }
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  L.halfTop.style.opacity = '1'; L.halfBot.style.opacity = '1';
  L.halfBot.querySelector('b').style.opacity = smooth(CUE.laDescuenta + 0.5, CUE.laDescuenta + 1.0, t).toFixed(3);
}
function renderPaper(t) {
  const u = (t - CUE.e7) / (CUE.e8 - CUE.e7);
  auxCam.fov = 40; auxCam.aspect = W / H; auxCam.position.set(lerp(0.25, -0.1, u), lerp(0.2, 0.0, u), lerp(12.2, 11.7, u)); auxCam.lookAt(0, 0, 0); auxCam.setViewOffset(W, H, 70, 0, W, H); auxCam.updateProjectionMatrix();
  paper.white.rotation.set(0.05 * Math.sin(t * 0.7), -0.10 + 0.05 * Math.sin(t * 0.5), 0.03 * Math.sin(t * 0.6)); paper.white.position.y = 1.3 + 0.06 * Math.sin(t * 0.9);
  paper.black.rotation.set(0.05 * Math.sin(t * 0.6 + 1), 0.10 + 0.05 * Math.sin(t * 0.45 + 2), 0.03 * Math.sin(t * 0.5 + 1)); paper.black.position.y = 1.3 + 0.06 * Math.sin(t * 0.8 + 1.5);
  renderer.render(paper.scene, auxCam);
  const P = L.paperUI; P.style.opacity = '1';
  const wb = smooth(CUE.reflejar, CUE.reflejar + 0.6, t), bb = smooth(CUE.negra, CUE.negra + 0.6, t);
  const max = 300, kw = paper.refl.white / paper.refl.black;
  P.querySelector('#barW i').style.width = (max * kw * wb).toFixed(1) + 'px';
  P.querySelector('#barB i').style.width = (max * bb).toFixed(1) + 'px';
  P.querySelector('#barW').style.opacity = smooth(CUE.reflejar - 0.3, CUE.reflejar, t).toFixed(3);
  P.querySelector('#barB').style.opacity = smooth(CUE.negra - 0.3, CUE.negra, t).toFixed(3);
  P.querySelector('#verla').style.opacity = smooth(CUE.blanca - 1.05, CUE.blanca - 0.65, t).toFixed(3);
}
function renderDress(t) {
  renderer.setClearColor(scene.background); renderer.clear(); // fondo azul noche liso
  const D = L.dress; D.style.opacity = '1';
  const draw = smooth(CUE.e8 + 0.05, CUE.e8 + 1.3, t), fill = smooth(CUE.e8 + 0.7, CUE.e8 + 1.5, t);
  const split = ease(smooth(CUE.dividio - 0.05, CUE.dividio + 0.7, t));
  D.querySelectorAll('.trazo').forEach((p) => { p.style.strokeDashoffset = (2400 * (1 - draw)).toFixed(1); });
  D.querySelectorAll('.relleno').forEach((p) => { p.style.opacity = fill.toFixed(3); });
  D.querySelector('#mitadIzq').setAttribute('transform', `translate(${(-34 * split).toFixed(1)} 0)`);
  D.querySelector('#mitadDer').setAttribute('transform', `translate(${(34 * split).toFixed(1)} 0)`);
  D.querySelector('#corte').style.opacity = (smooth(CUE.dividio - 0.1, CUE.dividio + 0.2, t)).toFixed(3);
  D.querySelector('#y2015').style.opacity = smooth(CUE.y2015 - 0.05, CUE.y2015 + 0.35, t).toFixed(3);
  D.querySelector('#y2015').style.transform = `translateY(${(16 * (1 - smooth(CUE.y2015 - 0.05, CUE.y2015 + 0.35, t))).toFixed(1)}px)`;
  D.querySelector('#svgVestido').style.transform = `scale(${lerp(0.97, 1.02, (t - CUE.e8) / (CUE.e9 - CUE.e8)).toFixed(4)})`;
}
function renderChallenge(t) { // E9: tablero completo, sin etiquetas, cámara quieta
  setBoardCam(camera, 0, BASE.dist);
  quadA.visible = quadB.visible = bridge.visible = false;
  setCommon(0, 1, 0, 0, -10);
  renderer.render(scene, camera);
  const c = smooth(CUE.cuantas - 0.05, CUE.cuantas + 0.35, t);
  L.cuantas.style.opacity = c.toFixed(3); L.cuantas.style.transform = `translateY(${(14 * (1 - c)).toFixed(1)}px)`;
}
const CUTS = [CUE.e6, CUE.e7, CUE.e8, CUE.e9];
function dipAt(t) {
  let d = 0; for (const c of CUTS) d = Math.max(d, 1 - Math.abs(t - c) / 0.25);
  d = clamp(d);
  d = Math.max(d, smooth(CUE.e10, CUE.e10 + 0.55, t)); // fundido al logotipo
  return d;
}

// ---------------------------------------------------------------- QA: puntos de medida en pantalla
export function qaPoints(t) {
  renderAt(t);
  const loose = quadA.visible;
  const cam = camera;
  const a = loose ? quadBox(quadA, cam).c : project(-2.5 + TILE_A[0], 0, -2.5 + TILE_A[1], cam);
  const b = loose ? quadBox(quadB, cam).c : project(-2.5 + TILE_B[0], 0, -2.5 + TILE_B[1], cam);
  return { A: a, B: b };
}
export function qaTiles() { setBoardCam(camera, 0, BASE.dist); return TILES.map((T) => ({ ...T, c: project(-2.5 + T.i, 0, -2.5 + T.j, camera), occluded: occluded(T) })); }
function occluded(T) { // ¿el prisma tapa alguna parte de la casilla desde la cámara del reto?
  const rc = new THREE.Raycaster(); const prism = scene.children.find((o) => o.geometry && o.geometry.type === 'CylinderGeometry');
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) {
    const p = new THREE.Vector3(-3 + T.i + a / 4, 0, -3 + T.j + b / 4); const dir = p.clone().sub(camera.position); const dist = dir.length(); dir.normalize();
    rc.set(camera.position, dir); const hit = rc.intersectObject(prism, false)[0]; if (hit && hit.distance < dist - 1e-3) return true;
  }
  return false;
}

export async function build(canvas, labelEls) {
  Object.assign(labels, labelEls);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  camera = new THREE.PerspectiveCamera(BASE.fov, W / H, 0.05, 300); auxCam = new THREE.PerspectiveCamera(40, W / H, 0.05, 300);
  buildBoard(); buildPaper();
  await renderer.compileAsync(scene, camera); await renderer.compileAsync(paper.scene, auxCam);
  [0.5, 13.0, 15, 25, 33, 40, 46].forEach((t) => renderAt(t));
  const px = new Uint8Array(4); const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  renderAt(0);
  window.__mm2 = { TILES, HULL, count: TILES.filter((x) => x.same).length };
}
