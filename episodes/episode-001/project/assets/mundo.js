// MENTE Y MUNDO · Episodio 001 — escena 3D procedural.
// Render determinista: todo lo visible es función de t (segundos). Sin requestAnimationFrame, sin aleatoriedad sin semilla.
import * as THREE from './lib/three.module.min.js';

// ---------------------------------------------------------------- tiempos (frases reales de la narración)
export const CUE = {
  e1: 0.0, noEs: 2.39, medido: 9.77, e3: 11.22, e4: 18.58, loMidieron: 27.17, e5: 29.51, millonesima: 33.72, menos: 32.6,
  e6: 35.38, treintaOcho: 43.06, sinCorregir: 46.08, kilometros: 49.48, e7: 51.75, congelarse: 60.72,
  e8: 61.93, e9: 64.44, e10: 67.94, end: 71.724,
};
const W = 1080, H = 1920;
const C = { night: 0x0b1220, deep: 0x152b42, cyan: 0x20c8e8, gold: 0xe7a94b, ice: 0xe9eef4 };

// ---------------------------------------------------------------- utilidades deterministas
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
const lerp = (a, b, u) => a + (b - a) * u;
// latido: 1 en el golpe y decae; rate = latidos por segundo
const beat = (t, rate, phase = 0) => { const f = ((t * rate + phase) % 1 + 1) % 1; const A = 0.2; if (f < A) { const x = f / A; return x * x * (3 - 2 * x); } return Math.exp(-(f - A) * 6); }; // subida suave: sin parpadeos

let renderer, camera, glowTex, ringTex;
const scenes = {};
const labels = {};

function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowSprite(color, size, opacity = 1) {
  const m = new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size); return s;
}
function pointsMaterial(color, size, opacity) {
  return new THREE.PointsMaterial({ color, size, map: glowTex, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
}
function line(points, color, opacity = 1) {
  const g = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0)));
  return new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}
function addDust(scene, n, spread, seed, color = C.cyan, size = 0.035, opacity = 0.35) {
  const r = mulberry32(seed), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (r() - 0.5) * spread[0]; pos[i * 3 + 1] = (r() - 0.5) * spread[1] + spread[3]; pos[i * 3 + 2] = (r() - 0.5) * spread[2]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, pointsMaterial(color, size, opacity)); scene.add(p); return p;
}
function baseScene(fogDensity = 0.06) {
  const s = new THREE.Scene(); s.background = new THREE.Color(C.night); s.fog = new THREE.FogExp2(C.night, fogDensity); return s;
}

// ---------------------------------------------------------------- reloj de luz
function makeClock(color, radius = 0.12, glow = 0.7) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, radius * 0.07, 8, 64), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 }));
  g.add(ring);
  const ticks = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ticks.push([Math.cos(a) * radius * 0.82, Math.sin(a) * radius * 0.82, 0]); }
  const tg = new THREE.BufferGeometry().setFromPoints(ticks.map((p) => new THREE.Vector3(...p)));
  g.add(new THREE.Points(tg, new THREE.PointsMaterial({ color, size: radius * 0.12, transparent: true, opacity: 0.8 })));
  const handMat = new THREE.MeshBasicMaterial({ color: C.ice, transparent: true, opacity: 0.95 });
  const hand = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.06, radius * 0.75), handMat); hand.geometry.translate(0, radius * 0.37, 0.001);
  const hand2 = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.08, radius * 0.5), handMat); hand2.geometry.translate(0, radius * 0.25, 0.002);
  g.add(hand, hand2);
  const halo = glowSprite(color, radius * 7, glow); g.add(halo);
  g.userData = { hand, hand2, halo, ring, baseHalo: radius * 7, glow };
  return g;
}
function setClock(clk, t, rate, boost = 1) {
  const u = clk.userData;
  u.hand.rotation.z = -t * rate * Math.PI * 2 * 0.25;
  u.hand2.rotation.z = -t * rate * Math.PI * 2 * 0.25 / 12;
  const b = beat(t, rate);
  u.halo.scale.setScalar(u.baseHalo * (0.85 + 0.45 * b) * boost);
  u.halo.material.opacity = u.glow * (0.55 + 0.45 * b) * Math.min(1.6, boost);
}

// ---------------------------------------------------------------- silueta humana de puntos de luz
function silhouettePolygon() {
  // lado derecho (x>0), de cuello a pie; luego se refleja. Altura 1.75 (pies en y=0)
  const R = [[0.05, 1.49], [0.17, 1.45], [0.22, 1.40], [0.245, 1.25], [0.265, 1.05], [0.28, 0.86], [0.255, 0.82], [0.232, 0.86],
    [0.215, 1.05], [0.20, 1.18], [0.175, 1.02], [0.165, 0.86], [0.155, 0.55], [0.145, 0.12], [0.165, 0.04], [0.16, 0.0],
    [0.055, 0.0], [0.06, 0.12], [0.045, 0.55], [0.0, 0.80]];
  const L = R.slice(0, -1).reverse().map(([x, y]) => [-x, y]);
  return R.concat(L);
}
function insidePoly(x, y, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > y) !== (yj > y)) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function makeHuman(seed = 7) {
  const g = new THREE.Group(); const r = mulberry32(seed);
  const poly = silhouettePolygon();
  const head = []; for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; head.push([Math.cos(a) * 0.105, 1.615 + Math.sin(a) * 0.125, 0]); }
  // contorno
  const outline = poly.concat([poly[0]]).map((p) => [p[0], p[1], 0]);
  g.add(line(outline, C.cyan, 0.55)); g.add(line(head, C.cyan, 0.55));
  // puntos en el contorno
  const pts = [];
  const edge = (a, b, n) => { for (let i = 0; i < n; i++) { const u = i / n; pts.push([lerp(a[0], b[0], u) + (r() - 0.5) * 0.006, lerp(a[1], b[1], u) + (r() - 0.5) * 0.006, (r() - 0.5) * 0.02]); } };
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; edge(a, b, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 160)); }
  for (let i = 0; i < head.length - 1; i++) edge(head[i], head[i + 1], 3);
  const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.add(new THREE.Points(ge, pointsMaterial(C.cyan, 0.022, 0.9)));
  // relleno tenue
  const fill = [];
  while (fill.length < 1400) {
    const x = (r() - 0.5) * 0.6, y = r() * 1.76;
    const inHead = (x * x) / (0.105 * 0.105) + ((y - 1.615) ** 2) / (0.125 * 0.125) < 1;
    if (inHead || insidePoly(x, y, poly)) fill.push(x, y, (r() - 0.5) * 0.12);
  }
  const gf = new THREE.BufferGeometry(); gf.setAttribute('position', new THREE.Float32BufferAttribute(fill, 3));
  g.add(new THREE.Points(gf, pointsMaterial(C.cyan, 0.012, 0.35)));
  return g;
}
function buildHuman() {
  const s = baseScene(0.05);
  const human = makeHuman(); s.add(human);
  const headClock = makeClock(C.gold, 0.11, 0.85); headClock.position.set(0.36, 1.62, 0.02); s.add(headClock);
  const footClock = makeClock(C.cyan, 0.11, 0.75); footClock.position.set(0.36, 0.1, 0.02); s.add(footClock);
  const headLink = line([[0.12, 1.62, 0], [0.24, 1.62, 0]], C.gold, 0.4); s.add(headLink);
  const footLink = line([[0.17, 0.1, 0], [0.24, 0.1, 0]], C.cyan, 0.4); s.add(footLink);
  // línea de medición (E2): de pies a cabeza a la izquierda, con marcas
  const mx = -0.42; const meas = new THREE.Group();
  const mline = line([[mx, 0.0, 0], [mx, 1.74, 0]], C.ice, 0.85); meas.add(mline);
  meas.add(line([[mx - 0.04, 0.0, 0], [mx + 0.04, 0.0, 0]], C.ice, 0.85)); meas.add(line([[mx - 0.04, 1.74, 0], [mx + 0.04, 1.74, 0]], C.ice, 0.85));
  for (let i = 1; i < 10; i++) meas.add(line([[mx - 0.015, i * 0.174, 0], [mx + 0.015, i * 0.174, 0]], C.ice, 0.4));
  s.add(meas);
  // línea de vida (E5): horizontal a la altura del pecho, delante
  const lifeN = 200, lifePts = []; for (let i = 0; i <= lifeN; i++) lifePts.push(new THREE.Vector3(lerp(-1.6, 1.6, i / lifeN), 1.12, 0.35));
  const life = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lifePts), new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.9 }));
  s.add(life);
  const spark = glowSprite(C.gold, 0.1, 1); spark.position.set(1.6, 1.12, 0.35); s.add(spark);
  const sparkCore = glowSprite(0xffffff, 0.025, 1); sparkCore.position.copy(spark.position); s.add(sparkCore);
  // suelo: rejilla tenue y luz volumétrica (cono aditivo)
  const grid = new THREE.GridHelper(8, 32, C.deep, C.deep); grid.material.transparent = true; grid.material.opacity = 0.55; s.add(grid);
  const beamGeo = new THREE.ConeGeometry(0.9, 3.6, 48, 1, true); beamGeo.translate(0, -1.8, 0);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(0, 3.6, -0.2); s.add(beam);
  const floorGlow = glowSprite(C.cyan, 1.6, 0.25); floorGlow.position.set(0, 0.01, 0); s.add(floorGlow);
  addDust(s, 500, [6, 4, 4, 1.2], 11);
  scenes.human = { scene: s, headClock, footClock, meas, mline, life, spark, sparkCore };
}
function renderHuman(t, mode) {
  const H = scenes.human; const s = H.scene;
  // ritmos: el de la cabeza un poco más rápido
  const boostHead = mode === 'e9' ? 1.35 + 0.35 * smooth(CUE.e9, CUE.e9 + 1.2, t) : 1;
  setClock(H.headClock, t, 1.32, boostHead); setClock(H.footClock, t, 1.0);
  // medición (E2 desde "medido"; visible también en E5/E9 atenuada)
  const mu = mode === 'e2' ? smooth(CUE.medido, CUE.medido + 0.9, t) : mode === 'e1' ? 0 : 0;
  H.meas.visible = mu > 0.001; H.meas.scale.y = mu;
  // línea de vida (E5)
  const lu = mode === 'e5' ? easeOut((t - (CUE.e5 + 0.4)) / 3.2) : 0;
  H.life.visible = lu > 0.001; H.life.geometry.setDrawRange(0, Math.floor(201 * lu));
  const sp = mode === 'e5' ? smooth(CUE.menos - 0.1, CUE.menos + 0.4, t) : 0;
  H.spark.visible = H.sparkCore.visible = sp > 0.001;
  H.spark.scale.setScalar(0.12 * sp * (0.8 + 0.3 * beat(t, 2.2))); H.sparkCore.scale.setScalar(0.03 * sp);
  // cámara
  let pos, look;
  if (mode === 'e1') { // acercamiento lento desde abajo
    const u = (t - CUE.e1) / (CUE.noEs - CUE.e1);
    pos = new THREE.Vector3(lerp(0.35, 0.25, u), lerp(0.25, 0.4, u), lerp(3.9, 3.45, u)); look = new THREE.Vector3(0, 1.05, 0);
  } else if (mode === 'e2') { // órbita suave
    const u = (t - CUE.noEs) / (CUE.e3 - CUE.noEs); const a = lerp(0.18, -0.32, u);
    pos = new THREE.Vector3(Math.sin(a) * 3.3, lerp(0.55, 0.95, u), Math.cos(a) * 3.3); look = new THREE.Vector3(0, 0.92, 0);
  } else if (mode === 'e5') { // travelling lateral
    const u = (t - CUE.e5) / (CUE.e6 - CUE.e5);
    pos = new THREE.Vector3(lerp(-0.45, 0.35, u), 1.0, lerp(3.9, 3.6, u)); look = new THREE.Vector3(lerp(-0.2, 0.25, u), 0.98, 0);
  } else { // e9: espejo de E1, termina en la cabeza
    const u = (t - CUE.e9) / (CUE.e10 + 0.4 - CUE.e9);
    pos = new THREE.Vector3(lerp(0.3, 0.2, u), lerp(0.35, 1.2, u), lerp(3.6, 2.3, u)); look = new THREE.Vector3(0.05, lerp(1.05, 1.45, u), 0);
  }
  camera.fov = 42; camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix();
  renderer.render(s, camera);
  // etiquetas
  setLabel('vida', mode === 'e5' ? sp : 0, H.spark.position, -330, -150);
}

// ---------------------------------------------------------------- la Tierra
function buildEarth() {
  const s = baseScene(0.035);
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.9, metalness: 0.0, emissive: 0x081422, emissiveIntensity: 0.6 }));
  s.add(earth);
  // líneas de latitud/longitud muy tenues
  for (let k = -2; k <= 2; k++) { const lat = (k / 6) * Math.PI; const pts = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push([Math.cos(a) * Math.cos(lat) * 1.003, Math.sin(lat) * 1.003, Math.sin(a) * Math.cos(lat) * 1.003]); } earth.add(line(pts, C.cyan, 0.12)); }
  for (let k = 0; k < 8; k++) { const lo = (k / 8) * Math.PI; const pts = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push([Math.cos(a) * Math.cos(lo) * 1.003, Math.sin(a) * 1.003, Math.cos(a) * Math.sin(lo) * 1.003]); } earth.add(line(pts, C.cyan, 0.08)); }
  // atmósfera cian en el borde (fresnel)
  const atm = new THREE.Mesh(new THREE.SphereGeometry(1.06, 96, 64), new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(C.cyan) } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 c; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 2.2); gl_FragColor = vec4(c*f*1.4, f); }',
  }));
  s.add(atm);
  const key = new THREE.DirectionalLight(0x9fdcff, 1.6); key.position.set(-3, 2, 2); s.add(key);
  const rim = new THREE.DirectionalLight(C.cyan, 1.2); rim.position.set(3, 1, -3); s.add(rim);
  s.add(new THREE.AmbientLight(0x20304a, 0.6));
  // capas de relojes de luz (más lejos = más rápido)
  const shells = []; const radii = [1.22, 1.55, 1.95, 2.45];
  radii.forEach((R, k) => {
    const n = 70 + k * 26, pos = [];
    for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(1 - y * y), th = i * 2.399963; pos.push(Math.cos(th) * rr * R, y * R, Math.sin(th) * rr * R); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const p = new THREE.Points(g, pointsMaterial(k < 2 ? C.cyan : C.gold, 0.14, 1.0)); s.add(p);
    shells.push({ p, rate: 0.55 + k * 0.42, R });
  });
  // rejilla espacio-temporal curvada bajo la Tierra
  const gridG = new THREE.Group(); const N = 26, S = 9;
  const depth = (x, z) => -1.55 - 0.85 * Math.exp(-(x * x + z * z) / 2.2);
  for (let i = 0; i <= N; i++) {
    const a = []; const b = [];
    for (let j = 0; j <= 80; j++) { const u = -S / 2 + (j / 80) * S, v = -S / 2 + (i / N) * S; a.push([u, depth(u, v), v]); b.push([v, depth(v, u), u]); }
    gridG.add(line(a, C.cyan, 0.14)); gridG.add(line(b, C.cyan, 0.14));
  }
  s.add(gridG);
  // satélites GPS (E6): órbita alta, con reloj dorado
  const sats = [];
  for (let i = 0; i < 4; i++) {
    const sat = new THREE.Group(); sat.scale.setScalar(2.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshStandardMaterial({ color: 0x9aa8b8, roughness: 0.5, metalness: 0.4, emissive: 0x152b42, emissiveIntensity: 0.5 }));
    const panelM = new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.6, metalness: 0.2, emissive: C.cyan, emissiveIntensity: 0.25, side: THREE.DoubleSide });
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.07), panelM); p1.position.x = 0.17;
    const p2 = p1.clone(); p2.position.x = -0.17;
    const clk = glowSprite(C.gold, 0.32, 0.9);
    sat.add(body, p1, p2, clk); s.add(sat);
    const orbit = line(Array.from({ length: 129 }, (_, k) => { const a = (k / 128) * Math.PI * 2; return [Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4]; }), C.cyan, 0.2);
    const tilt = new THREE.Group(); tilt.rotation.set(0.25 - 0.12 * i, -0.6 + i * 0.4, 1.05 + 0.22 * i); tilt.add(orbit); s.add(tilt);
    sats.push({ sat, clk, tilt, phase: i * 1.6 });
  }
  addDust(s, 700, [14, 14, 14, 0], 21, C.ice, 0.03, 0.35);
  scenes.earth = { scene: s, earth, shells, gridG, sats };
}
function renderEarth(t, mode) {
  const E = scenes.earth;
  E.earth.rotation.y = t * 0.05;
  const showShells = mode === 'e3'; const showSats = mode === 'e6';
  E.shells.forEach((sh) => { sh.p.visible = showShells; const b = beat(t, sh.rate); sh.p.material.size = 0.11 + 0.13 * b; sh.p.material.opacity = 0.5 + 0.5 * b; });
  E.gridG.visible = mode === 'e3';
  E.sats.forEach((o, i) => {
    o.sat.visible = o.tilt.visible = showSats;
    const a = t * 0.18 + o.phase; const v = new THREE.Vector3(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4).applyEuler(o.tilt.rotation);
    o.sat.position.copy(v); o.sat.lookAt(0, 0, 0);
    const b = beat(t, 1.3, i * 0.25); o.clk.scale.setScalar(0.26 + 0.16 * b); o.clk.material.opacity = 0.6 + 0.4 * b;
  });
  let pos, look = new THREE.Vector3(0, 0, 0);
  if (mode === 'e3') { // la cámara se aleja hasta la Tierra
    const u = easeOut((t - CUE.e3) / 2.6); const v = (t - CUE.e3) / (CUE.e4 - CUE.e3);
    const d = lerp(1.65, 7.4, u); const a = lerp(0.9, 0.45, v);
    pos = new THREE.Vector3(Math.sin(a) * d, lerp(0.15, 1.45, u), Math.cos(a) * d); look = new THREE.Vector3(0, lerp(0.4, -0.25, u), 0);
  } else { // E6: órbita amplia con los satélites
    const u = (t - CUE.e6) / (CUE.sinCorregir - CUE.e6); const a = lerp(-0.4, 0.5, u);
    pos = new THREE.Vector3(Math.sin(a) * 9.4, lerp(2.0, 1.2, u), Math.cos(a) * 9.4);
  }
  camera.fov = 40; camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix();
  renderer.render(E.scene, camera);
  setLabel('gps', mode === 'e6' ? smooth(CUE.treintaOcho - 0.15, CUE.treintaOcho + 0.35, t) * (1 - smooth(CUE.sinCorregir - 0.3, CUE.sinCorregir - 0.05, t)) : 0, null);
}

// ---------------------------------------------------------------- laboratorio: relojes atómicos (E4)
function makeAtomicClock(color) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 16, 96), new THREE.MeshStandardMaterial({ color: 0x2a4766, roughness: 0.35, metalness: 0.6, emissive: color, emissiveIntensity: 0.35 }));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 16, 96), ring.material); ring2.rotation.y = Math.PI / 2;
  const core = glowSprite(color, 0.35, 1); const dot = glowSprite(0xffffff, 0.07, 1);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.06, 48), new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.6, metalness: 0.3 })); base.position.y = -0.42;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 12), base.material); post.position.y = -0.36;
  g.add(ring, ring2, core, dot, base, post); g.userData = { core, dot, ring, ring2 }; return g;
}
function buildLab() {
  const s = baseScene(0.07);
  const tableTop = -0.45;
  const low = makeAtomicClock(C.cyan); low.position.set(-0.35, 0, 0); s.add(low);
  const high = makeAtomicClock(C.cyan); high.position.set(0.35, 0.9, 0); s.add(high);
  const pedM = new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.8, emissive: 0x0d1b2b, emissiveIntensity: 0.5 });
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.5), pedM); pedestal.position.set(0.35, tableTop + 0.45 - 0.02, 0); s.add(pedestal);
  const pedEdges = new THREE.LineSegments(new THREE.EdgesGeometry(pedestal.geometry), new THREE.LineBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.35 })); pedEdges.position.copy(pedestal.position); s.add(pedEdges);
  const x = 0.82; const dim = new THREE.Group();
  dim.add(line([[x, 0, 0], [x, 0.9, 0]], C.gold, 0.95));
  dim.add(line([[x - 0.06, 0, 0], [x + 0.06, 0, 0]], C.gold, 0.95)); dim.add(line([[x - 0.06, 0.9, 0], [x + 0.06, 0.9, 0]], C.gold, 0.95));
  dim.add(line([[0.0, 0, 0], [x, 0, 0]], C.gold, 0.35)); dim.add(line([[0.7, 0.9, 0], [x, 0.9, 0]], C.gold, 0.35));
  s.add(dim);
  const floor = new THREE.GridHelper(10, 40, C.deep, C.deep); floor.position.y = tableTop; floor.material.transparent = true; floor.material.opacity = 0.6; s.add(floor);
  s.add(new THREE.AmbientLight(0x2a3a55, 0.9)); const k = new THREE.PointLight(C.cyan, 6, 6); k.position.set(-1, 2, 2); s.add(k);
  const k2 = new THREE.PointLight(C.gold, 2.5, 5); k2.position.set(1.5, 1, 1); s.add(k2);
  // nube de átomos (E4, 2022)
  const r = mulberry32(31), atoms = [];
  for (let i = 0; i < 380; i++) { const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), rr = Math.pow(r(), 0.6) * 0.045; atoms.push(Math.sin(b) * Math.cos(a) * rr, Math.cos(b) * rr * 0.6, Math.sin(b) * Math.sin(a) * rr); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(atoms, 3));
  const cloud = new THREE.Points(ag, pointsMaterial(C.cyan, 0.0035, 0.9)); cloud.position.set(-1.6, 0.7, 0.5); s.add(cloud);
  const cloudGlow = glowSprite(C.cyan, 0.16, 0.35); cloudGlow.position.copy(cloud.position); s.add(cloudGlow);
  const bar = new THREE.Group(); const bx0 = -0.05, by = -0.042;
  bar.add(line([[bx0, by, 0], [bx0 + 0.1, by, 0]], C.gold, 1)); bar.add(line([[bx0, by - 0.006, 0], [bx0, by + 0.006, 0]], C.gold, 1)); bar.add(line([[bx0 + 0.1, by - 0.006, 0], [bx0 + 0.1, by + 0.006, 0]], C.gold, 1));
  bar.position.copy(cloud.position); s.add(bar);
  addDust(s, 400, [8, 5, 6, 0.6], 41, C.cyan, 0.025, 0.3);
  scenes.lab = { scene: s, low, high, dim, cloud, bar };
}
function renderLab(t) {
  const Lb = scenes.lab;
  const bLow = beat(t, 1.0), bHigh = beat(t, 1.3); // el de arriba late más rápido
  [[Lb.low, bLow], [Lb.high, bHigh]].forEach(([c, b]) => { c.userData.core.scale.setScalar(0.28 + 0.22 * b); c.userData.core.material.opacity = 0.5 + 0.5 * b; c.userData.dot.scale.setScalar(0.05 + 0.04 * b); c.userData.ring.rotation.z = t * 0.2; });
  const z = smooth(CUE.loMidieron - 0.05, CUE.loMidieron + 0.55, t); // zoom rápido hacia la nube de átomos
  let pos, look;
  const u = (t - CUE.e4) / (CUE.loMidieron - CUE.e4);
  const p0 = new THREE.Vector3(lerp(0.6, 0.25, u), lerp(0.45, 0.7, u), lerp(7.1, 6.5, u)), l0 = new THREE.Vector3(0.12, 0.12, 0);
  const p1 = Lb.cloud.position.clone().add(new THREE.Vector3(0.04 + 0.02 * (t - CUE.loMidieron), 0.02, 0.34 - 0.02 * (t - CUE.loMidieron))), l1 = Lb.cloud.position.clone().add(new THREE.Vector3(0, -0.026, 0));
  pos = p0.clone().lerp(p1, z); look = l0.clone().lerp(l1, z);
  camera.fov = 40; camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix();
  Lb.cloud.rotation.y = t * 0.3;
  renderer.render(Lb.scene, camera);
  const a2010 = smooth(CUE.e4 + 0.05, CUE.e4 + 0.5, t) * (1 - smooth(CUE.loMidieron - 0.1, CUE.loMidieron + 0.1, t));
  setLabel('y2010', a2010, null); setLabel('cm33', a2010 * smooth(23.4, 23.9, t), new THREE.Vector3(0.82, 0.45, 0), -200, -6);
  const a2022 = smooth(CUE.loMidieron + 0.35, CUE.loMidieron + 0.8, t);
  setLabel('y2022', a2022, null); setLabel('mm1', a2022, Lb.cloud.position.clone().add(new THREE.Vector3(-0.05, -0.042, 0)), 24, 22);
}

// ---------------------------------------------------------------- mapa urbano (E6, segunda parte)
function buildCity() {
  const s = baseScene(0.02); const r = mulberry32(51); const N = 22, step = 0.6, half = (N * step) / 2;
  const streets = new THREE.Group();
  for (let i = 0; i <= N; i++) { const v = -half + i * step; const op = i % 5 === 0 ? 0.55 : 0.22; streets.add(line([[-half, 0, v], [half, 0, v]], C.cyan, op)); streets.add(line([[v, 0, -half], [v, 0, half]], C.cyan, op)); }
  s.add(streets);
  const blockM = new THREE.MeshStandardMaterial({ color: C.deep, roughness: 0.9, emissive: 0x0d1b2b, emissiveIntensity: 0.6 });
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (r() < 0.25) continue; const h = 0.04 + r() * 0.22; const b = new THREE.Mesh(new THREE.BoxGeometry(step * 0.72, h, step * 0.72), blockM); b.position.set(-half + (i + 0.5) * step, h / 2, -half + (j + 0.5) * step); s.add(b); }
  s.add(new THREE.AmbientLight(0x3a5070, 1.2)); const d = new THREE.DirectionalLight(0x9fdcff, 0.8); d.position.set(2, 5, 1); s.add(d);
  // posición real (anillo blanco hielo) y punto de ubicación (dorado) que se desliza
  const real = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.2, 64), new THREE.MeshBasicMaterial({ color: C.ice, transparent: true, opacity: 0.95, side: THREE.DoubleSide })); real.rotation.x = -Math.PI / 2; real.position.y = 0.32; s.add(real);
  const realDot = glowSprite(C.ice, 0.35, 0.8); realDot.position.y = 0.33; s.add(realDot);
  const pin = new THREE.Group(); const pinGlow = glowSprite(C.gold, 0.9, 1); const pinCore = glowSprite(0xffffff, 0.16, 1); pin.add(pinGlow, pinCore); pin.position.y = 0.35; s.add(pin);
  const trailN = 100; const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: trailN + 1 }, (_, k) => new THREE.Vector3(k / trailN * 4.3, 0.34, -k / trailN * 2.6))), new THREE.LineDashedMaterial({ color: C.gold, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.9 }));
  trail.computeLineDistances(); s.add(trail);
  scenes.city = { scene: s, pin, pinGlow, trail, real };
}
function renderCity(t) {
  const Ci = scenes.city; const u = easeOut((t - (CUE.sinCorregir + 0.4)) / 3.6);
  Ci.pin.position.set(4.3 * u, 0.35, -2.6 * u); Ci.trail.geometry.setDrawRange(0, Math.floor(101 * u));
  Ci.pinGlow.scale.setScalar(0.8 + 0.25 * beat(t, 1.6)); Ci.real.scale.setScalar(1 + 0.25 * beat(t, 1.1));
  const v = (t - CUE.sinCorregir) / (CUE.e7 - CUE.sinCorregir);
  camera.fov = 45; camera.position.set(lerp(0.6, 1.9, v), lerp(7.5, 10.5, v), lerp(4.2, 3.2, v)); camera.lookAt(lerp(0.4, 1.9, v), 0, lerp(-0.2, -1.2, v)); camera.updateProjectionMatrix();
  renderer.render(Ci.scene, camera);
  setLabel('km', smooth(CUE.kilometros - 0.1, CUE.kilometros + 0.4, t), Ci.pin.position, 40, -110);
}

// ---------------------------------------------------------------- agujero negro (E7)
function buildBH() {
  const s = baseScene(0.012);
  const r = mulberry32(61), st = [];
  for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, b = Math.acos(2 * r() - 1), R = 40 + r() * 20; st.push(Math.sin(b) * Math.cos(a) * R, Math.cos(b) * R, Math.sin(b) * Math.sin(a) * R); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(st, 3));
  s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: C.ice, size: 0.12, transparent: true, opacity: 0.55, fog: false })));
  const horizon = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshBasicMaterial({ color: 0x03060c })); s.add(horizon);
  const diskMat = (inner, outer, alpha) => new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, cg: { value: new THREE.Color(C.gold) }, cc: { value: new THREE.Color(C.cyan) }, rin: { value: inner }, rout: { value: outer }, a: { value: alpha } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float t; uniform vec3 cg; uniform vec3 cc; uniform float rin; uniform float rout; uniform float a; varying vec2 vP;
      float h(float n){ return fract(sin(n)*43758.5453); }
      void main(){ float r = length(vP); float u = clamp((r - rin)/(rout - rin), 0.0, 1.0); float ang = atan(vP.y, vP.x);
        float sw = ang + t*1.6/(r*r) ; float streak = 0.55 + 0.45*sin(sw*7.0 + r*9.0) * sin(sw*3.0 - r*4.0);
        vec3 col = mix(cg*1.25, cc, smoothstep(0.15, 0.95, u));
        float fade = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.55, 1.0, u));
        gl_FragColor = vec4(col*streak*fade*a, fade*a); }`,
  });
  const disk = new THREE.Mesh(new THREE.RingGeometry(1.45, 4.6, 160, 4), diskMat(1.45, 4.6, 1.0)); disk.rotation.x = -Math.PI / 2 + 0.12; s.add(disk);
  // arco de luz desviada sobre/bajo el horizonte (aspecto de lente gravitatoria)
  const halo = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.9, 160, 2), diskMat(1.08, 1.9, 0.55)); s.add(halo);
  const photon = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.012, 8, 160), new THREE.MeshBasicMaterial({ color: C.gold, transparent: true, opacity: 0.9 })); s.add(photon);
  const glow = glowSprite(C.gold, 6.5, 0.18); s.add(glow);
  // objeto que cae: se ralentiza, enrojece y se apaga sin cruzar el horizonte
  const faller = glowSprite(C.ice, 0.7, 1); const fallerCore = glowSprite(0xffffff, 0.16, 1); s.add(faller, fallerCore);
  const trailPts = 140; const trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: trailPts }, () => new THREE.Vector3())), new THREE.LineBasicMaterial({ color: C.ice, transparent: true, opacity: 0.35, depthTest: false }));
  s.add(trail); faller.material.depthTest = false; fallerCore.material.depthTest = false;
  scenes.bh = { scene: s, disk, halo, photon, faller, fallerCore, trail, trailPts };
}
function fallerPos(t) {
  const t0 = CUE.e7 + 1.2; const dt = Math.max(0, t - t0);
  const r = 1.18 + (6.2 - 1.18) * Math.exp(-dt * 0.42); const ang = 1.9 - 1.7 * (1 - Math.exp(-dt * 0.42));
  return new THREE.Vector3(Math.cos(ang) * r, 0.42 + 0.16 * (r - 1.18), Math.sin(ang) * r);
}
function renderBH(t) {
  const B = scenes.bh;
  B.disk.material.uniforms.t.value = t; B.halo.material.uniforms.t.value = t * 0.7;
  const u = (t - CUE.e7) / (CUE.e8 - CUE.e7); const a = lerp(-0.25, 0.55, u); const d = lerp(10.5, 8.2, u);
  camera.fov = 38; camera.position.set(Math.sin(a) * d, lerp(1.05, 0.7, u), Math.cos(a) * d); camera.lookAt(0, 0.05, 0); camera.updateProjectionMatrix();
  B.halo.lookAt(camera.position); B.photon.lookAt(camera.position);
  const p = fallerPos(t); B.faller.position.copy(p); B.fallerCore.position.copy(p);
  const dim = smooth(CUE.e7 + 4.5, CUE.congelarse + 0.3, t); // enrojece y se apaga
  const col = new THREE.Color(C.ice).lerp(new THREE.Color(0xc0502a), smooth(CUE.e7 + 3.0, CUE.congelarse - 0.6, t));
  B.faller.material.color.copy(col); B.faller.material.opacity = 1 - 0.92 * dim; B.fallerCore.material.opacity = 1 - dim;
  B.faller.scale.setScalar(0.7 * (1 - 0.55 * dim)); B.fallerCore.scale.setScalar(0.16 * (1 - 0.7 * dim));
  const tp = B.trail.geometry.attributes.position;
  for (let i = 0; i < B.trailPts; i++) { const q = fallerPos(Math.max(CUE.e7 + 1.2, t - i * 0.04)); tp.setXYZ(i, q.x, q.y, q.z); }
  tp.needsUpdate = true; B.trail.material.color.copy(col); B.trail.material.opacity = 0.35 * (1 - dim) * smooth(CUE.e7 + 1.2, CUE.e7 + 2.0, t);
  renderer.render(B.scene, camera);
}

// ---------------------------------------------------------------- muchos relojes (E8)
function buildMany() {
  const s = baseScene(0.045); const r = mulberry32(71); const clocks = [];
  const ground = new THREE.GridHelper(40, 80, C.deep, C.deep); ground.material.transparent = true; ground.material.opacity = 0.5; s.add(ground);
  for (let i = 0; i < 46; i++) {
    const x = (r() - 0.5) * 16, z = -r() * 14 + 2, y = 0.3 + Math.pow(r(), 1.6) * 6;
    const gold = y > 3.2; const c = makeClock(gold ? C.gold : C.cyan, 0.13 + r() * 0.07, 0.65); c.position.set(x, y, z); s.add(c);
    const stem = line([[x, 0, z], [x, y - 0.18, z]], C.cyan, 0.14); s.add(stem);
    clocks.push({ c, rate: 0.7 + y * 0.12 + r() * 0.05 });
  }
  addDust(s, 600, [20, 9, 18, 3], 81, C.cyan, 0.04, 0.3);
  scenes.many = { scene: s, clocks };
}
function renderMany(t) {
  const M = scenes.many; M.clocks.forEach((o) => { setClock(o.c, t, o.rate); o.c.lookAt(camera.position); });
  const u = (t - CUE.e8) / (CUE.e9 - CUE.e8);
  camera.fov = 50; camera.position.set(lerp(-2.2, 1.6, u), lerp(2.2, 2.9, u), lerp(9.5, 8.6, u)); camera.lookAt(lerp(-0.6, 0.6, u), 2.4, -3); camera.updateProjectionMatrix();
  M.clocks.forEach((o) => o.c.lookAt(camera.position));
  renderer.render(M.scene, camera);
}

// ---------------------------------------------------------------- etiquetas HTML ancladas
function setLabel(id, alpha, anchor, dx = 0, dy = 0) {
  const el = labels[id]; if (!el) return;
  el.style.opacity = String(clamp(alpha));
  if (anchor) {
    const v = anchor.clone().project(camera); let x = (v.x * 0.5 + 0.5) * W + dx, y = (-v.y * 0.5 + 0.5) * H + dy;
    // zona segura: 250 px arriba, 420 abajo, 140 a la derecha
    x = clamp(x, 140, W - 160 - el.offsetWidth); y = clamp(y, 280, 1150 - el.offsetHeight);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
}

// ---------------------------------------------------------------- fundidos entre escenas
const CUTS = [CUE.e3, CUE.e4, CUE.e5, CUE.e6, CUE.sinCorregir, CUE.e7, CUE.e8, CUE.e9];
function dipAt(t) { let d = 0; for (const c of CUTS) d = Math.max(d, 1 - Math.abs(t - c) / 0.22); return clamp(d) * 0.92; }

export function renderAt(t) {
  let mode;
  if (t < CUE.noEs) mode = 'e1'; else if (t < CUE.e3) mode = 'e2'; else if (t < CUE.e4) mode = 'e3'; else if (t < CUE.e5) mode = 'e4';
  else if (t < CUE.e6) mode = 'e5'; else if (t < CUE.sinCorregir) mode = 'e6'; else if (t < CUE.e7) mode = 'city'; else if (t < CUE.e8) mode = 'e7';
  else if (t < CUE.e9) mode = 'e8'; else mode = 'e9';
  for (const k in labels) if (k !== 'dip') labels[k].style.opacity = '0';
  if (mode === 'e1' || mode === 'e2' || mode === 'e5' || mode === 'e9') renderHuman(t, mode);
  else if (mode === 'e3' || mode === 'e6') renderEarth(t, mode);
  else if (mode === 'e4') renderLab(t);
  else if (mode === 'city') renderCity(t);
  else if (mode === 'e7') renderBH(t);
  else renderMany(t);
  // E10: fundido hacia el fondo para el logotipo
  const out = smooth(CUE.e10 - 0.05, CUE.e10 + 0.7, t) * 0.97;
  labels.dip.style.opacity = String(Math.max(dipAt(t), out));
}

export async function build(canvas, labelEls) {
  Object.assign(labels, labelEls);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  camera = new THREE.PerspectiveCamera(42, W / H, 0.01, 200);
  glowTex = makeGlowTexture();
  buildHuman(); buildEarth(); buildLab(); buildCity(); buildBH(); buildMany();
  for (const k in scenes) { await renderer.compileAsync(scenes[k].scene, camera); }
  // primer render de cada escena dentro del setup (el primero siempre es el más lento)
  [0.5, 14, 20, 40, 48, 55, 63].forEach((t) => renderAt(t));
  const px = new Uint8Array(4); const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  renderAt(0);
}
