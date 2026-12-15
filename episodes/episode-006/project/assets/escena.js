// MENTE Y MUNDO · Episodio 006 — «El Mediterráneo estuvo casi seco».
// Escena 3D procedural y determinista: todo lo visible es función de t (segundos de HyperFrames).
// Sin requestAnimationFrame y sin aleatoriedad sin semilla. Único dato externo: costas Natural Earth (dominio público).
import * as THREE from './lib/three.module.min.js';
import { TERR_VERT, TERR_FRAG, SKY_VERT, SKY_FRAG, FLOW_VERT, FLOW_FRAG, FALL_VERT, FALL_FRAG, PTS_VERT, PTS_FRAG, SEC_FRAG } from './glsl.js';
import * as MAPA from './data/mapa.js';

// ---------------------------------------------------------------- tiempos reales de la voz (subtitles/words.json)
export const T = {
  e1: 0.0, casiSeco: 2.05,
  e2: 3.10, dos: 4.76,
  e3: 5.55, evap: 6.91, llega: 8.22,
  e4: 9.0, gib: 9.98, mil: 12.27,
  e5: 13.05, cinco: 13.80, paso: 15.76,
  e6: 16.6, salar: 18.52, dosKm: 19.46,
  e7: 22.0, atl: 22.59, camino: 23.62,
  e8: 24.65, hilo: 25.48, miles: 27.26,
  e9: 28.45, excavaba: 29.15, cuanto: 30.55, entraba: 32.09,
  e10: 33.2, cientos: 34.91, amazonas: 35.72,
  e11: 37.4, diez: 39.94,
  e12: 41.25, tres: 42.33, cada: 43.30,
  e13: 44.5, sicilia: 46.32, cascada: 47.48, kmMedio: 48.03,
  e14: 49.8, cuatro: 50.50,
  e15: 52.4, tierra: 55.06,
  e16: 56.1, dosSal: 58.73,
  e17: 60.3, vozFin: 62.01, end: 63.064,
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
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// mapa: x = (lon-14)·cos38°, z = -(lat-38.5); 1 unidad = 1° de latitud (~111 km)
const LL = (lon, lat, y = 0) => V3((lon - 14) * MAPA.K, y, -(lat - 38.5));

let renderer, scene, camera, SH, R = {};
const SETS = {};
let sky, sunSprite;

function halfTex(f, nx, nz) {
  const u = new Uint16Array(f.length);
  for (let k = 0; k < f.length; k++) u[k] = THREE.DataUtils.toHalfFloat(f[k]);
  const t = new THREE.DataTexture(u, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
function heightTex(nx, nz, size, center, fn) {
  const f = new Float32Array(nx * nz * 4);
  for (let j = 0; j < nz; j++) {
    const z = center[1] + ((j + 0.5) / nz - 0.5) * size[1];
    for (let i = 0; i < nx; i++) {
      const x = center[0] + ((i + 0.5) / nx - 0.5) * size[0];
      const r = fn(x, z); const k = (j * nx + i) * 4;
      f[k] = r[0]; f[k + 1] = r[1]; f[k + 2] = r[2]; f[k + 3] = r[3];
    }
  }
  return halfTex(f, nx, nz);
}
function mapTex() {
  const bin = atob(MAPA.DATA); const n = MAPA.W * MAPA.H; const f = new Float32Array(n * 4);
  for (let p = 0; p < n; p++) {
    const q = bin.charCodeAt(p * 4) * 256 + bin.charCodeAt(p * 4 + 1);
    f[p * 4] = q / 65535 * 12 - 6; f[p * 4 + 1] = 0; f[p * 4 + 2] = bin.charCodeAt(p * 4 + 2) / 255; f[p * 4 + 3] = bin.charCodeAt(p * 4 + 3) / 255;
  }
  return halfTex(f, MAPA.W, MAPA.H);
}

// ---------------------------------------------------------------- material del terreno
function terrain(tex, nx, nz, size, center, seg, o) {
  const u = {
    uTime: SH.uTime, uSunDir: SH.uSunDir, uSunUp: SH.uSunUp,
    tH: { value: tex }, uSize: { value: new THREE.Vector2(size[0], size[1]) }, uCenter: { value: new THREE.Vector2(center[0], center[1]) },
    uTexel: { value: new THREE.Vector2(1 / nx, 1 / nz) }, uVS: { value: o.vs }, uHOff: { value: o.hoff || 0 },
    uBar: { value: 0 }, uUseW: { value: o.useW || 0 }, uCarve: { value: 0 }, uCarveW: { value: 0.3 }, uCarveD: { value: o.carveD || 0 }, uCarveX: { value: new THREE.Vector2(-2, 0.5) },
    uLvA: { value: 0 }, uLvW: { value: 0 }, uLvE: { value: 0 }, uLvFill: { value: 0 }, uFront: { value: -1e4 },
    uFog: { value: o.fog }, uDetail: { value: o.detail }, uCrack: { value: o.crack }, uSalt: { value: 1 }, uSaltLine: { value: o.saltLine },
    uBand: { value: o.band }, uFoamW: { value: o.foamW }, uDepthRef: { value: o.depthRef }, uFlow: { value: 0 }, uCoast: { value: o.coast },
    uWaveF: { value: o.waveF }, uEdge: { value: o.edge || 0.03 }, uShadow: { value: o.shadow ?? 1 }, uBright: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: TERR_VERT, fragmentShader: TERR_FRAG });
  const g = new THREE.PlaneGeometry(size[0], size[1], seg[0], seg[1]); g.rotateX(-Math.PI / 2); g.translate(center[0], 0, center[1]);
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
  return m;
}

function points(n, seed, box, o) {
  const r = mulberry32(seed); const pos = new Float32Array(n * 3); const sd = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = lerp(box[0], box[1], r()); pos[i * 3 + 1] = 0; pos[i * 3 + 2] = lerp(box[2], box[3], r()); sd[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: SH.uTime, uSize: { value: o.size }, uRise: { value: o.rise }, uSpan: { value: o.span }, uH0: { value: o.h0 }, uColor: { value: new THREE.Color(o.color) }, uOpacity: { value: 0 } },
    vertexShader: PTS_VERT, fragmentShader: PTS_FRAG, transparent: true, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

// flecha plana (forma 2D), opcionalmente con flujo animado y corte en x de mundo
function arrow(len, wid, head, color, o = {}) {
  const s = new THREE.Shape(); const hw = wid / 2, hh = head;
  s.moveTo(-hw * 0.55, 0); s.lineTo(hw * 0.55, 0); s.lineTo(hw, len - hh); s.lineTo(hw * 2.1, len - hh); s.lineTo(0, len); s.lineTo(-hw * 2.1, len - hh); s.lineTo(-hw, len - hh); s.closePath();
  const g = new THREE.ShapeGeometry(s);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: SH.uTime, uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uLen: { value: len }, uCutX: { value: 1e5 }, uGrow: { value: 1 } },
    vertexShader: `varying vec2 vP; varying vec3 vW; void main(){ vP=position.xy; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity, uLen, uTime, uCutX, uGrow; varying vec2 vP; varying vec3 vW;
      void main(){ if(vW.x>uCutX) discard; float a=vP.y/uLen; if(a>uGrow) discard;
        float st=0.5+0.5*sin((a*7.0-uTime*3.0)*6.2832); vec3 c=mix(uColor,vec3(0.914,0.933,0.957),st*0.35);
        float al=uOpacity*smoothstep(0.0,0.35,a)*(0.75+0.25*st); gl_FragColor=vec4(c,al); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, depthTest: o.depthTest ?? true,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; return mesh;
}

function glowSprite(color, size) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  s.scale.set(size, size, 1); return s;
}

function litMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { uSunDir: SH.uSunDir, uSunUp: SH.uSunUp, uColor: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 vN; void main(){ vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uSunDir, uColor; uniform float uSunUp; varying vec3 vN;
      void main(){ vec3 n=normalize(vN); float d=max(dot(n,normalize(uSunDir)),0.0);
        vec3 amb=mix(vec3(0.07,0.10,0.16),vec3(0.24,0.31,0.40),n.y*0.5+0.5);
        gl_FragColor=vec4(uColor*(amb*1.2+vec3(0.906,0.663,0.294)*1.2*d*uSunUp+0.12*uSunUp),1.0); }`,
  });
}

// ================================================================ SETS
function buildMap() {
  const size = [MAPA.W * 0.04, MAPA.H * 0.04];
  const tex = mapTex();
  const m = terrain(tex, MAPA.W, MAPA.H, size, [0, -((MAPA.LAT0 + MAPA.LAT1) / 2 - 38.5)], [552, 426], { vs: 0.25, useW: 1, fog: 0.0035, detail: 3.0, crack: 0.045, saltLine: -2.15, band: 0.22, foamW: 0.05, depthRef: 1.4, coast: 0.035, waveF: 7.0, edge: 0.05 });
  const g = new THREE.Group(); g.add(m);
  // vapor (E3) sobre el mar de Alborán/Baleares
  const vap = points(1400, 31, [-9.3, -6.2, -1.2, 1.0], { size: 0.055, rise: 0.12, span: 0.9, h0: 0.0, color: C.cyan, add: true }); g.add(vap);
  // flechas E3
  const evap = arrow(0.62, 0.36, 0.28, C.ice); const rain1 = arrow(0.42, 0.11, 0.14, C.ice), rain2 = arrow(0.36, 0.1, 0.12, C.ice), river = arrow(0.36, 0.1, 0.12, C.ice);
  evap.position.copy(LL(-0.9 - 14 + 14 - 9.5, 37.4, 0.05)); // ~ lon 3.6
  rain1.rotation.z = Math.PI; rain2.rotation.z = Math.PI; river.rotation.z = Math.PI;
  const atlA = arrow(3.6, 0.55, 0.7, C.cyan); atlA.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'YXZ');
  [evap, rain1, rain2, river, atlA].forEach((a) => g.add(a));
  // derrame por Sicilia (E13)
  const spill = glowSprite(C.cyan, 2.2); spill.position.copy(LL(15.0, 36.6, 0.08)); g.add(spill);
  SETS.map = { g, m, u: m.material.uniforms, vap, evap, rain1, rain2, river, atlA, spill };
  scene.add(g);
}

// --- Estrecho de Gibraltar (km; x este, z sur). Puente de tierra en x≈1.5. Canal centrado en cz(x).
const gibCz = (x) => 1.2 * Math.sin(x * 0.08) + 0.5 * Math.sin(x * 0.21 + 1.0);
function gibBase(x, z) {
  const w = 6.3 + 1.1 * Math.sin(x * 0.13 + 0.5) + 1.1 * fbm2(x * 0.08, 3.1, 11, 3) + Math.max(0, x - 6) * 0.30 + Math.max(0, -x - 12) * 0.22;
  const az = Math.abs(z - 0.6 * Math.sin(x * 0.05)); const dl = az - w;
  if (dl > 0) {
    const r = 1 - Math.exp(-dl / 4.5);
    let h = 0.03 + r * (0.45 + 0.35 * fbm2(x * 0.09, z * 0.09, 3, 5)) + 0.55 * r * Math.max(0, fbm2(x * 0.05, z * 0.05, 7, 4) + 0.15);
    h += 0.45 * Math.exp(-((x - 3.5) ** 2 + (z + w + 1.2) ** 2) / 1.4);   // Peñón
    h += 0.75 * Math.exp(-((x + 1.5) ** 2 + (z - w - 2.0) ** 2) / 2.2);   // Yebel Musa
    return [Math.max(0.02, h), 0];
  }
  const t = -dl; const shelf = 1 - Math.exp(-t / 2.2);
  const base = x < 1.5 ? -0.32 - 0.028 * Math.max(0, -x) : -0.32 - 0.056 * (x - 1.5);
  let h = base * shelf - 0.02 + 0.035 * fbm2(x * 0.3, z * 0.3, 5, 4);
  h = Math.max(Math.min(h, -0.015), -2.3);
  const crest = 0.10 + 0.03 * fbm2(z * 0.4, 1.7, 9, 3);
  const b = Math.max(0, crest - h) * Math.exp(-(((x - 1.5) / 2.4) ** 2)) * smooth(0, 1.2, t + 0.6);
  return [h, b];
}
function buildGib() {
  const size = [72, 48], center = [5, 0], nx = 512, nz = 342;
  const tex = heightTex(nx, nz, size, center, (x, z) => {
    const [h, b] = gibBase(x, z);
    return [h, Math.abs(z - gibCz(x)), b, 1 - smooth(0.6, 2.4, x)];
  });
  const m = terrain(tex, nx, nz, size, center, [420, 280], { vs: 2.6, fog: 0.012, detail: 0.35, crack: 0.35, saltLine: -1.55, band: 0.08, foamW: 0.035, depthRef: 0.45, coast: 0.012, waveF: 0.9, carveD: 0.55 });
  m.material.uniforms.uCarveX.value.set(-3.0, 0.2);
  const g = new THREE.Group(); g.add(m);
  // cinta de flujo
  const nA = 420, nB = 26; const uv = new Float32Array(nA * nB * 2); const pos = new Float32Array(nA * nB * 3); const idx = [];
  for (let i = 0; i < nA; i++) for (let j = 0; j < nB; j++) { const k = i * nB + j; uv[k * 2] = i / (nA - 1); uv[k * 2 + 1] = j / (nB - 1) * 2 - 1; }
  for (let i = 0; i < nA - 1; i++) for (let j = 0; j < nB - 1; j++) { const a = i * nB + j; idx.push(a, a + 1, a + nB, a + 1, a + nB + 1, a + nB); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('aUV', new THREE.BufferAttribute(uv, 2)); fg.setIndex(idx);
  const fu = Object.assign({}, m.material.uniforms, { uW0: { value: 0.1 }, uW1: { value: 0.1 }, uDepth: { value: 0.01 }, uX0: { value: 0.6 }, uX1: { value: 40.0 }, uLen: { value: 0 }, uSpeed: { value: 1.2 }, uOpacity: { value: 1 } });
  const flow = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: fu, vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  flow.frustumCulled = false; flow.renderOrder = 3; g.add(flow);
  // flecha del Atlántico
  const atl = arrow(13, 1.0, 1.8, C.cyan); atl.rotation.set(-Math.PI / 2, 0, -Math.PI / 2, 'YXZ'); atl.position.set(-12, 0.06, 0.2); g.add(atl);
  // luces de ciudades (presente)
  const r = mulberry32(77); const n = 170; const cp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = lerp(-12, 30, r()); const side = r() < 0.5 ? -1 : 1;
    let z = side * 6; for (let k = 0; k < 40; k++) { const [h] = gibBase(x, z); if (h > 0.02) break; z += side * 0.35; }
    z += side * r() * 1.6; const [h] = gibBase(x, z); cp.set([x, Math.max(h, 0.02) * 2.6 + 0.05, z], i * 3);
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  const city = new THREE.Points(cg, new THREE.PointsMaterial({ color: C.gold, size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  city.frustumCulled = false; g.add(city);
  const spray = points(1400, 91, [2, 36, -5, 5], { size: 0.16, rise: 0.5, span: 1.4, h0: -2.0, color: C.ice, add: true }); g.add(spray);
  SETS.gib = { g, m, u: m.material.uniforms, flow, fu, atl, city, spray };
  scene.add(g);
}

// --- Fondo de la cuenca seca (E6): costra de sal a -2 km, lagos de salmuera, ladera hasta la costa antigua (z<0 = norte)
function saltH(x, z) {
  let h = 0.006 * fbm2(x * 0.4, z * 0.4, 41, 4);
  const lk = fbm2(x * 0.09 + 3.0, z * 0.09, 21, 4); h -= 0.03 * smooth(0.12, 0.38, lk);
  const rise = smooth(-12, -32, z + 3.0 * fbm2(x * 0.08, 5.0, 23, 3));
  h += 2.05 * rise * (1 + 0.08 * fbm2(x * 0.15, z * 0.15, 29, 4));
  h += 0.5 * smooth(-30, -40, z);
  return h;
}
function buildSalt() {
  const size = [56, 56], center = [0, -16], nx = 448, nz = 448;
  const tex = heightTex(nx, nz, size, center, (x, z) => [saltH(x, z), 0, 0, 0]);
  const m = terrain(tex, nx, nz, size, center, [420, 420], { vs: 3.0, hoff: -2.0, fog: 0.006, detail: 0.5, crack: 0.028, saltLine: -1.86, band: 0.06, foamW: 0.004, depthRef: 0.03, coast: 0.01, waveF: 3.0, edge: 0.02 });
  const g = new THREE.Group(); g.add(m);
  const dust = points(700, 13, [-3, 3, -4, 1.5], { size: 0.006, rise: 0.02, span: 0.08, h0: -6.0, color: C.gold, add: true }); g.add(dust);
  SETS.salt = { g, m, u: m.material.uniforms, dust };
  scene.add(g);
}

// --- Ladera de la cuenca (E11–E12): 1 unidad = 10 m; alturas en km relativas a -1,95 km
function slopeH(x, z) { return -z * 0.0006 + 0.0007 * fbm2(x * 0.25, z * 0.25, 51, 4) + 0.0016 * Math.max(0, fbm2(x * 0.06, z * 0.06, 53, 3)); }
function buildSlope() {
  const size = [120, 120], center = [0, -10], nx = 384, nz = 384;
  const tex = heightTex(nx, nz, size, center, (x, z) => [slopeH(x, z), 0, 0, 0]);
  const m = terrain(tex, nx, nz, size, center, [360, 360], { vs: 100, hoff: -1.95, fog: 0.006, detail: 0.35, crack: 0.9, saltLine: -1.9505, band: 0.0012, foamW: 0.0005, depthRef: 0.008, coast: 0.0003, waveF: 0.7, edge: 0.03, shadow: 0.6 });
  const g = new THREE.Group(); g.add(m);
  // edificio de 3 pisos (low-poly) en z=0
  const hb = -1.95 + slopeH(0, 0);
  const b = new THREE.Group();
  const wall = litMat(0xc9d3de), dark = litMat(0x152b42), trim = litMat(0x8d9aab);
  for (let f = 0; f < 3; f++) {
    const fl = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.31, 1.4), wall); fl.position.y = 0.155 + f * 0.33; b.add(fl);
    const sl = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.025, 1.48), trim); sl.position.y = 0.33 * (f + 1) - 0.01; b.add(sl);
    for (let k = 0; k < 4; k++) { const wn = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.02), dark); wn.position.set(-0.72 + k * 0.48, 0.17 + f * 0.33, 0.71); b.add(wn); }
    for (let k = 0; k < 3; k++) { const wn = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.26), dark); wn.position.set(1.01, 0.17 + f * 0.33, -0.45 + k * 0.45); b.add(wn); }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.06, 1.52), trim); roof.position.y = 1.0; b.add(roof);
  b.position.set(0, hb * 100 - 0.02, 0); g.add(b);
  // regla de nivel junto al edificio (marcas cada metro, doradas cada 5 m)
  const gauge = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 0.05), litMat(C.ice)); pole.position.y = 0.85; gauge.add(pole);
  for (let k = 0; k <= 16; k++) {
    const big = k % 5 === 0; const tk = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.32 : 0.16, 0.018, 0.03), new THREE.MeshBasicMaterial({ color: big ? C.gold : C.cyan }));
    tk.position.set(big ? 0.16 : 0.08, k * 0.1, 0); gauge.add(tk);
  }
  const gx = 1.7, gz = 1.3; gauge.position.set(gx, (-1.95 + slopeH(gx, gz)) * 100 - 0.02, gz); g.add(gauge);
  SETS.slope = { g, m, u: m.material.uniforms, b, gauge, hb, g0: (-1.95 + slopeH(gx, gz)) };
  scene.add(g);
}

// --- Escarpe de Malta (E13–E14): plataforma oeste a -0,25 km, caída de 1,5 km hacia la cuenca este; Sicilia al norte
const maltaEdge = (z) => 1.1 * Math.sin(z * 0.12) + 0.7 * fbm2(z * 0.1, 2.0, 61, 3);
function maltaH(x, z) {
  const e = maltaEdge(z); const s = smooth(e, e + 1.1, x);
  let h = lerp(-0.25 + 0.02 * fbm2(x * 0.3, z * 0.3, 63, 3), -1.75 - 0.004 * Math.max(0, x - e) + 0.012 * fbm2(x * 0.2, z * 0.2, 65, 4), s);
  h += 0.10 * s * (1 - s) * 4 * fbm2(x * 1.2, z * 0.6, 67, 4);
  const coast = -17 + 2.5 * fbm2(x * 0.07, 1.0, 69, 3);
  const dl = coast - z;
  if (dl > 0) { const r = 1 - Math.exp(-dl / 3.0); h = Math.max(h, 0.03 + r * (0.5 + 0.4 * fbm2(x * 0.1, z * 0.1, 71, 5))); }
  h += 3.1 * Math.exp(-((x + 9) ** 2 + (z + 27) ** 2) / 22.0) * (dl > -2 ? 1 : 0);
  return [h, 1 - smooth(e - 0.7, e - 0.15, x)];
}
function buildMalta() {
  const size = [64, 64], center = [0, -2], nx = 512, nz = 512;
  const tex = heightTex(nx, nz, size, center, (x, z) => { const [h, a] = maltaH(x, z); return [h, 0, 0, a]; });
  const m = terrain(tex, nx, nz, size, center, [480, 480], { vs: 1.6, fog: 0.012, detail: 0.4, crack: 0.3, saltLine: -1.6, band: 0.09, foamW: 0.05, depthRef: 0.25, coast: 0.01, waveF: 1.1, edge: 0.02 });
  const g = new THREE.Group(); g.add(m);
  // cortina de agua
  const nZ = 120, nV = 40; const z0 = -4.0, z1 = 14.0; const pos = new Float32Array(nZ * nV * 3), uv = new Float32Array(nZ * nV * 2); const idx = [];
  for (let i = 0; i < nZ; i++) {
    const z = lerp(z0, z1, i / (nZ - 1)); const e = maltaEdge(z);
    for (let j = 0; j < nV; j++) {
      const v = j / (nV - 1); const k = i * nV + j;
      pos.set([e - 0.05 + 1.25 * Math.pow(v, 0.62), lerp(0.0, -1.74, Math.pow(v, 1.2)) * 1.6, z], k * 3); uv.set([i / (nZ - 1), v], k * 2);
    }
  }
  for (let i = 0; i < nZ - 1; i++) for (let j = 0; j < nV - 1; j++) { const a = i * nV + j; idx.push(a, a + 1, a + nV, a + 1, a + nV + 1, a + nV); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); fg.setAttribute('aUV', new THREE.BufferAttribute(uv, 2)); fg.setIndex(idx);
  const fall = new THREE.Mesh(fg, new THREE.ShaderMaterial({ uniforms: { uTime: SH.uTime, uSunDir: SH.uSunDir, uSunUp: SH.uSunUp, uFog: { value: 0.012 }, uOpacity: { value: 1 } }, vertexShader: FALL_VERT, fragmentShader: FALL_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  fall.frustumCulled = false; fall.renderOrder = 4; g.add(fall);
  const mist = points(2000, 17, [1.0, 4.5, -4, 14], { size: 0.5, rise: 0.25, span: 1.8, h0: -2.85, color: C.ice, add: false }); g.add(mist);
  SETS.malta = { g, m, u: m.material.uniforms, fall, mist };
  scene.add(g);
}

// --- Corte geológico (E16): mar en calma arriba, bloque con capa gruesa de sal
function buildSection() {
  const g = new THREE.Group();
  const f = new Float32Array(4 * 4 * 4); for (let k = 0; k < 16; k++) { f[k * 4] = -1.0; f[k * 4 + 3] = 1; }
  const top = terrain(halfTex(f, 4, 4), 4, 4, [24, 12], [0, 0], [120, 60], { vs: 1.0, fog: 0.01, detail: 1, crack: 1, saltLine: -9, band: 1, foamW: 0.001, depthRef: 1.2, coast: 0.001, waveF: 1.6, edge: 0.0, shadow: 0 });
  top.material.uniforms.uEdge.value = 0.0001; g.add(top);
  const mk = (face) => new THREE.ShaderMaterial({ uniforms: { uTime: SH.uTime, uSunDir: SH.uSunDir, uSunUp: SH.uSunUp, uFog: { value: 0.01 }, uFace: { value: face } }, vertexShader: SKY_VERT, fragmentShader: SEC_FRAG });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(24, 6, 1, 1), mk(0)); front.position.set(0, -3, 6); g.add(front);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(12, 6, 1, 1), mk(1)); side.rotation.y = Math.PI / 2; side.position.set(12, -3, 0); g.add(side);
  SETS.section = { g, top, u: top.material.uniforms };
  scene.add(g);
}

// ================================================================ cámara
function camKeys(keys, t) { // keys: [t, [px,py,pz], [tx,ty,tz], fov]; Catmull-Rom entre claves
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[Math.min(keys.length - 1, i + 1)], k3 = keys[Math.min(keys.length - 1, i + 2)];
  const u = clamp((t - k1[0]) / Math.max(1e-6, k2[0] - k1[0]));
  const cr = (a, b, c, d) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3); };
  const P = [0, 1, 2].map((q) => cr(k0[1][q], k1[1][q], k2[1][q], k3[1][q]));
  const Q = [0, 1, 2].map((q) => cr(k0[2][q], k1[2][q], k2[2][q], k3[2][q]));
  return { pos: V3(...P), tgt: V3(...Q), fov: lerp(k1[3], k2[3], u * u * (3 - 2 * u)) };
}
function setCam(c, offY = 0) {
  camera.position.copy(c.pos); camera.lookAt(c.tgt); camera.fov = c.fov;
  camera.setViewOffset(W, H, 0, offY, W, H); camera.updateProjectionMatrix();
}
function project(v) { const p = v.clone().project(camera); return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z]; }

// plano maestro del mapa (fotograma 0 = último fotograma)
const HOME = [[-3.2, 58.0, 16.5], [-3.2, -0.5, 1.0], 50];

// ================================================================ build
export async function build(canvas, refs) {
  R = refs;
  THREE.ColorManagement.enabled = false;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(C.night, 1);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(40, W / H, 0.01, 2000);
  SH = { uTime: { value: 0 }, uSunDir: { value: V3(-0.8, 0.35, 0.45).normalize() }, uSunUp: { value: 1 } };
  sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: { uSunDir: SH.uSunDir, uSunUp: SH.uSunUp, uDisc: { value: 1 } }, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false }));
  sky.frustumCulled = false; scene.add(sky);
  buildMap(); buildGib(); buildSalt(); buildSlope(); buildMalta(); buildSection();
}

// ================================================================ capas HTML
const show = (el, o, tf) => { if (!el) return; el.style.opacity = o.toFixed(3); el.style.visibility = o > 0.002 ? 'visible' : 'hidden'; if (tf !== undefined) el.style.transform = tf; };
const fmt = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const LABELS = [
  // t0, t1, pre, main, sub
  [T.dos, T.e3 - 0.05, '', '< 2 AÑOS', ''],
  [T.mil, T.e5 - 0.05, 'SE SECARÍA EN', '≈ 1.000 AÑOS', ''],
  [T.cinco, T.e6 - 0.05, 'HACE', '5,5 MILLONES', 'DE AÑOS'],
  [T.dosKm, T.e7 - 0.05, 'BAJO EL NIVEL DEL MAR', '−2 KM', 'más hondo que el Gran Cañón'],
  [T.miles, T.e9 - 0.05, '', 'MILES DE AÑOS', ''],
  [T.cientos, T.e11 - 0.05, '', 'CIENTOS DE AMAZONAS', 'a la vez por Gibraltar'],
  [T.diez, T.e12 - 0.05, 'EL MAR SUBÍA', '+10 M AL DÍA', ''],
  [T.tres, T.e13 - 0.05, '+10 M AL DÍA', '= 3 PISOS', 'cada día'],
  [T.kmMedio, T.e14 - 0.05, 'CASCADA DE', '1,5 KM', 'de caída'],
  [T.cuatro, T.e15 - 0.05, 'MÁS ALTA QUE', '> 4 TORRES EIFFEL', 'apiladas'],
  [T.dosSal, T.e17 - 0.05, '', 'HASTA 2 KM DE SAL', 'bajo el fondo actual'],
];
const GOLD_HITS = [T.casiSeco, T.dos, T.mil, T.cinco, T.dosKm, T.miles, T.cientos, T.diez, T.tres, T.kmMedio, T.cuatro, T.dosSal];
const HITS = GOLD_HITS.concat([T.e7, T.e10, T.e13, T.tierra]);
let labIdx = -1;
function updLabel(t) {
  let k = -1; for (let i = 0; i < LABELS.length; i++) if (t >= LABELS[i][0] && t < LABELS[i][1]) k = i;
  if (k !== labIdx) {
    labIdx = k;
    if (k >= 0) {
      const L = LABELS[k]; R.labPre.textContent = L[2]; R.labMain.textContent = L[3]; R.labSub.textContent = L[4];
      const n = L[3].length; R.labMain.style.fontSize = Math.min(140, Math.floor(860 / (n * 0.6))) + 'px';
      R.labPre.style.display = L[2] ? 'block' : 'none'; R.labSub.style.display = L[4] ? 'block' : 'none';
    }
  }
  if (k < 0) { show(R.lab, 0); return; }
  const L = LABELS[k]; const a = (t - L[0]) / 0.22; const out = smooth(L[1] - 0.14, L[1], t);
  const s = lerp(0.78, 1, back(a)); show(R.lab, clamp(a * 1.6) * (1 - out), `scale(${s.toFixed(4)})`);
}

// ================================================================ renderAt
let lastSet = '';
function useSet(name) { if (name === lastSet) return; lastSet = name; for (const k in SETS) SETS[k].g.visible = k === name; }

export function renderAt(t) {
  t = clamp(t, 0, T.end);
  SH.uTime.value = t;
  SH.uSunUp.value = 1; sky.material.uniforms.uDisc.value = 1;
  const M = SETS.map, G = SETS.gib, S = SETS.salt, SL = SETS.slope, MT = SETS.malta, SC = SETS.section;
  let cam, offY = 0;
  // valores por defecto de capas
  const ov = { hook: 0, como: 0, cnt: 0, loop: 0, amz: 0, lvl: 0, gauge: 0, eif: 0, hum: 0, brk: 0, slogan: 0, evl: 0, esc: 1 };

  const drainW = -2.55, drainE = -3.65;
  if (t < T.e3 || t >= T.e15 && t < T.e16 || t >= T.e17 || (t >= T.e13 && t < T.sicilia) || (t >= T.e3 && t < T.e4)) {
    useSet('map');
    const u = M.u; SH.uSunDir.value.set(-0.8, 0.33, 0.45).normalize();
    u.uFront.value = -1e4; u.uFlow.value = 0; u.uLvA.value = 0; u.uLvFill.value = 0;
    M.vap.material.uniforms.uOpacity.value = 0; [M.evap, M.rain1, M.rain2, M.river, M.atlA].forEach((a) => { a.material.uniforms.uOpacity.value = 0; a.visible = false; });
    M.spill.material.opacity = 0;
    if (t < T.e2) { // E1: se vacía
      const d = ease(clamp(t / 2.85));
      u.uLvW.value = lerp(0, drainW, d); u.uLvE.value = lerp(0, drainE, d);
      cam = camKeys([[0, HOME[0], HOME[1], HOME[2]], [3.1, [-3.0, 49.0, 15.0], [-3.0, -0.6, 1.0], 50]], t);
      ov.hook = 1;
    } else if (t < T.e3) { // E2: vuelve a entrar por el oeste
      u.uLvW.value = drainW; u.uLvE.value = drainE;
      const f = ease((t - T.e2) / (T.e3 - T.e2 - 0.15));
      u.uFront.value = lerp(-16.5, 20, f);
      cam = camKeys([[T.e2, [-7.0, 38.0, 14.0], [-6.0, -0.8, 1.4], 50], [T.e3, [-1.0, 46.0, 15.5], [-1.0, -0.8, 1.2], 50]], t);
      ov.como = smooth(T.dos + 0.35, T.dos + 0.6, t);
    } else if (t < T.e4) { // E3: cerca de la superficie, evaporación
      u.uLvW.value = 0; u.uLvE.value = 0; u.uFlow.value = 0;
      const k = (t - T.e3) / (T.e4 - T.e3);
      cam = camKeys([[T.e3, [-5.6, 0.20, 0.35], [-9.5, 0.42, -0.4], 50], [7.4, [-6.1, 0.30, 0.25], [-9.8, 0.48, -0.5], 50], [8.1, [-9.0, 3.2, 7.0], [-14.2, -0.4, 2.0], 46], [T.e4, [-10.0, 4.4, 8.4], [-15.2, -0.4, 2.2], 44]], t);
      M.vap.material.uniforms.uOpacity.value = 0.55 * smooth(T.e3, T.e3 + 0.4, t) * (1 - smooth(8.2, 8.8, t));
      const ea = smooth(T.evap - 0.3, T.evap + 0.2, t) * (1 - smooth(8.3, 8.8, t));
      M.evap.visible = true; M.evap.material.uniforms.uOpacity.value = 0.95 * ea; M.evap.position.copy(LL(3.6, 38.55, 0.02)); M.evap.scale.setScalar(lerp(0.5, 1, easeOut((t - T.evap + 0.3) / 0.5)));
      M.evap.lookAt(camera.position.x, M.evap.position.y, camera.position.z);
      const ra = smooth(7.6, 7.9, t) * (1 - smooth(8.3, 8.8, t));
      [[M.rain1, LL(2.2, 39.9, 0.62)], [M.rain2, LL(4.6, 40.3, 0.62)], [M.river, LL(0.6, 39.3, 0.55)]].forEach(([a, p]) => { a.visible = true; a.material.uniforms.uOpacity.value = 0.9 * ra; a.position.copy(p); a.lookAt(camera.position.x, p.y, camera.position.z); a.rotateZ(Math.PI); });
      M.atlA.visible = true; M.atlA.position.copy(LL(-9.0, 36.0, 0.03)); M.atlA.material.uniforms.uOpacity.value = smooth(7.9, 8.3, t); M.atlA.material.uniforms.uGrow.value = easeOut((t - 7.9) / 0.8);
      ov.evl = ea; void k;
    } else if (t >= T.e13 && t < T.sicilia) { // E13a: oeste lleno, derrama hacia el este por Sicilia
      u.uLvW.value = 0; u.uLvE.value = drainE;
      cam = camKeys([[T.e13, [6.0, 13.0, 15.0], [0.5, -0.6, 2.0], 42], [T.sicilia, [1.6, 3.2, 5.4], [1.0, -0.6, 2.2], 44]], t);
      M.spill.material.opacity = 0.65 + 0.25 * Math.sin(t * 9.0); M.spill.scale.setScalar(1.6 + 0.3 * Math.sin(t * 5.0));
    } else if (t < T.e16) { // E15: el este se llena
      u.uLvW.value = 0; u.uLvE.value = lerp(drainE, 0, ease((t - T.e15 - 0.2) / 3.2));
      cam = camKeys([[T.e15, [3.5, 6.0, 8.5], [1.5, -0.6, 2.0], 44], [54.2, [2.0, 20.0, 18.0], [2.0, -0.5, 1.0], 42], [T.e16, [-2.0, 50.0, 17.0], [-2.0, -0.5, 1.0], 50]], t);
    } else { // E17: Mediterráneo actual, encuadre del fotograma 0
      u.uLvW.value = 0; u.uLvE.value = 0;
      cam = camKeys([[T.e17, [-2.6, 44.0, 14.0], [-2.8, -0.6, 1.0], 50], [62.3, HOME[0], HOME[1], 50], [T.end, HOME[0], HOME[1], 50]], t);
      ov.slogan = smooth(T.e17 + 0.1, T.e17 + 0.45, t) * (1 - smooth(T.end - 0.62, T.end - 0.38, t));
      ov.hook = smooth(T.end - 0.36, T.end - 0.08, t);
    }
  } else if (t < T.e6 || (t >= T.e7 && t < T.e11)) {
    useSet('gib');
    const u = G.u; SH.uSunDir.value.set(-0.45, 0.45, 0.6).normalize(); u.uBright.value = 1.35;
    u.uLvA.value = 0; u.uFront.value = -1e4; u.uFlow.value = 0; u.uCarve.value = 0; u.uCarveW.value = 0.3;
    G.fu.uLen.value = 0; G.atl.material.uniforms.uOpacity.value = 0; G.city.material.opacity = 0; G.spray.material.uniforms.uOpacity.value = 0;
    if (t < T.e5) { // E4: presente; barrera que se levanta
      const bar = ease((t - 10.1) / 1.1); u.uBar.value = bar;
      u.uLvE.value = lerp(0, -0.55, ease((t - 11.3) / 1.7));
      G.atl.material.uniforms.uOpacity.value = smooth(T.e4, T.e4 + 0.3, t) * (1 - smooth(11.6, 12.4, t)); G.atl.material.uniforms.uGrow.value = 1;
      G.atl.material.uniforms.uCutX.value = lerp(14, 0.6, smooth(10.25, 10.6, t));
      G.city.material.opacity = 0.9;
      cam = camKeys([[T.e4, [-30.0, 17.0, 3.0], [3.0, -1.0, 0.0], 50], [11.0, [-27.0, 19.0, 2.0], [4.0, -1.2, 0.0], 50], [T.e5, [-25.0, 21.0, 1.0], [5.0, -1.4, 0.0], 50]], t);
      ov.lvl = smooth(T.e4 + 0.2, T.e4 + 0.5, t);
    } else if (t < T.e6) { // E5: el pasado; puente de tierra, sin ciudades
      u.uBar.value = 1; u.uLvE.value = lerp(-1.4, -2.25, ease((t - T.e5) / 2.0));
      G.city.material.opacity = 0.9 * (1 - smooth(T.e5, T.e5 + 0.5, t));
      cam = camKeys([[T.e5, [-24.0, 22.0, -1.0], [6.0, -2.0, 0.0], 50], [T.e6, [-14.0, 20.0, -6.0], [12.0, -4.0, 0.0], 50]], t);
    } else { // E7–E10: el Atlántico encuentra camino
      u.uBar.value = 1; u.uLvE.value = -2.25;
      if (t < T.e8) { // E7: hilo que desborda
        const k = ease((t - T.e7 - 0.15) / 2.2);
        G.fu.uW0.value = 0.22; G.fu.uW1.value = 0.18; G.fu.uDepth.value = 0.03; G.fu.uLen.value = lerp(0.0, 0.07, k); G.fu.uSpeed.value = 1.0;
        u.uCarve.value = 0.20; u.uCarveW.value = 0.28;
        cam = camKeys([[T.e7, [-9.0, 2.6, 9.5], [0.5, -0.4, 0.0], 46], [22.35, [-3.6, 1.3, 3.6], [1.2, 0.0, 0.0], 42], [T.e8, [-2.0, 0.9, 2.5], [2.4, -0.1, 0.2], 40]], t);
      } else if (t < T.e9) { // E8: baja por la pendiente; contador
        const k = (t - T.e8) / (T.e9 - T.e8);
        G.fu.uW0.value = 0.22; G.fu.uW1.value = 0.2; G.fu.uDepth.value = 0.03; G.fu.uLen.value = lerp(0.07, 0.66, ease(k)); G.fu.uSpeed.value = 1.2;
        u.uCarve.value = 0.25; u.uCarveW.value = 0.3;
        cam = camKeys([[T.e8, [0.8, 2.2, 4.0], [4.5, -0.6, 0.0], 44], [26.6, [4.5, 2.6, 5.5], [11.0, -2.0, 0.0], 44], [T.e9, [9.0, 3.0, 7.0], [17.0, -3.0, 0.0], 44]], t);
        ov.cnt = smooth(T.e8 + 0.2, T.e8 + 0.4, t);
      } else if (t < T.e10) { // E9: retroalimentación; el cauce se ahonda y ensancha
        const k = ease((t - T.e9) / (T.e10 - T.e9));
        G.fu.uLen.value = 1.0; G.fu.uW0.value = lerp(0.14, 1.1, k); G.fu.uW1.value = lerp(0.14, 1.4, k); G.fu.uDepth.value = lerp(0.015, 0.05, k); G.fu.uSpeed.value = lerp(1.3, 2.2, k);
        u.uCarve.value = lerp(0.3, 0.85, k); u.uCarveW.value = lerp(0.35, 1.7, k);
        cam = camKeys([[T.e9, [-4.0, 7.5, 11.0], [3.0, -1.0, 0.0], 44], [30.8, [-2.0, 9.5, 13.0], [6.0, -1.4, 0.0], 44], [T.e10, [-1.0, 11.5, 15.0], [8.0, -1.6, 0.0], 44]], t);
        ov.loop = smooth(T.e9 + 0.3, T.e9 + 0.6, t);
      } else { // E10: torrente colosal (no cascada: pendiente suave)
        const k = ease((t - T.e10) / 1.4);
        G.fu.uLen.value = 1.0; G.fu.uW0.value = lerp(1.1, 3.6, k); G.fu.uW1.value = lerp(1.4, 4.6, k); G.fu.uDepth.value = lerp(0.05, 0.14, k); G.fu.uSpeed.value = 3.2;
        u.uCarve.value = 1.0; u.uCarveW.value = lerp(1.7, 4.2, k);
        G.spray.material.uniforms.uOpacity.value = 0.35 * smooth(T.e10, T.e10 + 0.5, t); G.spray.material.uniforms.uH0.value = -0.6;
        cam = camKeys([[T.e10, [-2.5, 6.5, 13.0], [5.0, -1.0, 0.0], 50], [33.8, [0.5, 3.4, 10.5], [9.0, -1.6, 0.0], 48], [35.6, [3.0, 2.8, 9.5], [13.0, -2.6, 0.2], 46], [T.e11, [6.0, 3.0, 9.5], [17.0, -3.4, 0.4], 46]], t);
        ov.amz = smooth(T.e10 + 0.6, T.e10 + 0.9, t);
      }
    }
  } else if (t < T.e7) { // E6: dentro de la cuenca seca
    useSet('salt');
    SH.uSunDir.value.set(0.55, 0.42, 0.75).normalize();
    S.u.uLvE.value = -2.012; S.u.uLvA.value = 0;
    S.dust.material.uniforms.uOpacity.value = 0.5;
    cam = camKeys([[T.e6, [0.0, 2.0, 9.0], [0.0, -6.6, -6.0], 46], [18.2, [0.2, -4.4, 2.8], [0.0, -4.2, -20.0], 44], [19.6, [0.12, -5.93, 1.2], [0.0, -4.6, -24.0], 42], [T.e7, [0.4, -5.94, 0.6], [-1.5, -4.8, -24.0], 42]], t);
    ov.gauge = smooth(T.e6, T.e6 + 0.3, t);
    ov.hum = smooth(18.9, 19.3, t);
  } else if (t < T.e13) { // E11–E12: el mar sube por la ladera; edificio de 3 pisos
    useSet('slope');
    const hb = SL.hb; let lv;
    if (t < T.e12) {
      lv = lerp(hb - 0.0035, hb - 0.0002, ease((t - T.e11) / (T.e12 - T.e11)));
      SH.uSunDir.value.set(-0.6, 0.35, -0.7).normalize();
      cam = camKeys([[T.e11, [9.0, -191.0, 22.0], [0.0, -194.6, -4.0], 44], [39.3, [7.0, -192.6, 15.0], [0.5, -194.8, -2.0], 42], [T.e12, [5.4, -193.6, 9.0], [0.6, -194.8, -1.0], 42]], t);
    } else {
      const k = clamp((t - T.e12) / (T.e13 - T.e12 - 0.2));
      lv = lerp(hb - 0.0002, hb + 0.0102, ease(k));
      const a = lerp(-0.15, Math.PI + 0.15, k); // el sol cruza el cielo una vez
      SH.uSunDir.value.set(Math.cos(a), Math.max(0.03, Math.sin(a) * 0.75), -0.55).normalize();
      SH.uSunUp.value = 0.35 + 0.65 * smooth(0.0, 0.25, Math.sin(clamp(k * 1.06, 0, 1) * Math.PI));
      cam = camKeys([[T.e12, [5.4, -193.6, 9.0], [0.6, -194.6, -1.0], 42], [T.e13, [6.6, -192.2, 11.5], [0.2, -194.0, -2.0], 46]], t);
    }
    SL.u.uLvE.value = lv; SL.u.uLvA.value = 0; SL.u.uBright.value = 0.6 + 0.4 * SH.uSunUp.value;
  } else if (t < T.e15) { // E13b–E14: escarpe de Malta
    useSet('malta'); offY = 190;
    SH.uSunDir.value.set(-0.75, 0.30, 0.45).normalize();
    MT.u.uLvA.value = 0; MT.u.uLvE.value = -1.715; MT.u.uFlow.value = 0.9;
    MT.mist.material.uniforms.uOpacity.value = 0.28;
    if (t < T.e14) cam = camKeys([[T.sicilia, [4.0, 9.0, 16.0], [-1.0, -1.0, 3.0], 48], [T.cascada, [14.0, 3.6, 17.0], [0.0, -1.5, 4.0], 48], [T.e14, [15.0, 2.6, 15.5], [0.4, -1.5, 4.5], 48]], t);
    else cam = camKeys([[T.e14, [13.0, 1.6, 13.0], [0.6, -1.5, 5.0], 48], [T.e15, [14.0, 2.2, 14.5], [0.6, -1.4, 5.0], 48]], t);
    ov.eif = t >= T.e14 ? smooth(T.e14, T.e14 + 0.3, t) : 0;
    ov.hum = t >= T.e14 ? smooth(T.e14 + 0.2, T.e14 + 0.5, t) : 0;
  } else { // E16: corte geológico
    useSet('section');
    SH.uSunDir.value.set(-0.55, 0.32, -0.6).normalize();
    SC.u.uLvA.value = 0;
    cam = camKeys([[T.e16, [-3.0, 5.0, 12.0], [1.0, -0.2, 2.0], 44], [57.3, [0.5, 0.7, 8.6], [1.5, -0.6, 4.0], 46], [58.2, [2.0, -2.2, 17.0], [2.0, -2.0, 4.0], 46], [T.e17, [-1.0, -1.6, 20.5], [2.0, -2.2, 4.0], 44]], t);
    ov.brk = smooth(T.dosSal - 0.1, T.dosSal + 0.2, t);
  }

  // golpes en cada cifra: zoom-punch de cámara + destello dorado; en relanzamientos solo el zoom
  let hk = 0, hg = 0;
  for (const h of HITS) { const d = t - h; if (d >= -0.01 && d < 1.2) { const k = Math.exp(-Math.max(0, d) * 6.5); hk = Math.max(hk, k); } }
  for (const h of GOLD_HITS) { const d = t - h; if (d >= -0.01 && d < 1.2) hg = Math.max(hg, Math.exp(-Math.max(0, d) * 7.5)); }
  cam.fov *= 1 - 0.07 * hk;
  // micro-movimiento de cámara (nada quieto)
  const wob = 0.004 * cam.pos.distanceTo(cam.tgt);
  cam.pos.x += Math.sin(t * 0.9) * wob; cam.pos.y += Math.sin(t * 0.7 + 1.0) * wob * 0.6;
  setCam(cam, offY);
  sky.position.copy(camera.position);
  renderer.render(scene, camera);

  // ---------------------------------------------------------------- capas HTML
  show(R.hook, ov.hook); show(R.como, ov.como, `scale(${lerp(0.7, 1, back((t - T.dos - 0.35) / 0.25)).toFixed(3)})`);
  updLabel(t);
  // relanzamientos: destello cian breve
  let fl = 0; for (const tr of [T.e7, T.e10, T.e13]) fl = Math.max(fl, (1 - smooth(tr, tr + 0.38, t)) * smooth(tr - 0.04, tr, t));
  fl = Math.max(fl, 0.45 * (1 - smooth(T.e17, T.e17 + 0.5, t)) * smooth(T.e17 - 0.04, T.e17, t));
  fl = Math.max(fl, 0.55 * (1 - smooth(57.25, 57.6, t)) * smooth(57.0, 57.25, t));
  show(R.flash, fl);
  show(R.hit, 0.55 * hg);
  // nivel (E4)
  show(R.lvl, ov.lvl);
  if (ov.lvl > 0) { const f = lerp(1, 0.38, ease((t - 11.3) / 1.7)); R.lvlFill.style.transform = `scaleY(${f.toFixed(4)})`; R.lvlTxt.style.opacity = smooth(11.3, 11.6, t).toFixed(3); }
  // regla de profundidad (E6)
  show(R.gauge, ov.gauge);
  if (ov.gauge > 0) { const d = ease((t - T.e6 - 0.2) / (T.dosKm - T.e6 - 0.2)); R.gMark.style.transform = `translateY(${(d * 380).toFixed(1)}px)`; R.gBot.style.color = t >= T.dosKm ? '#E7A94B' : '#E9EEF4'; }
  // contador de años (E8)
  show(R.cnt, ov.cnt);
  if (ov.cnt > 0) { const y = 4800 * Math.pow(clamp((t - T.e8 - 0.2) / (T.e9 - T.e8 - 0.3)), 1.4); R.cntV.textContent = '+ ' + fmt(Math.floor(y / 10) * 10) + ' AÑOS'; }
  // bucle de retroalimentación (E9)
  show(R.loop, ov.loop); if (ov.loop > 0) R.loopIc.style.transform = `rotate(${(t * 140).toFixed(1)}deg)`;
  // Amazonas (E10)
  show(R.amz, ov.amz);
  if (ov.amz > 0) { const n = Math.floor(lerp(1, 300, Math.pow(clamp((t - T.cientos + 0.4) / 1.2), 1.6))); R.amzLines.setAttribute('data-n', n); for (let i = 0; i < R.amzEls.length; i++) R.amzEls[i].style.opacity = i < n ? '1' : '0'; R.amzN.textContent = n === 1 ? '1 AMAZONAS' : '× ' + n; }
  // etiquetas de flechas (E3)
  show(R.evl, ov.evl);
  if (ov.evl > 0) { const p = project(M.evap.position.clone().add(V3(0, 0.5 * M.evap.scale.y, 0))); R.evl.style.left = (p[0] + 40).toFixed(1) + 'px'; R.evl.style.top = (p[1] - 20).toFixed(1) + 'px'; }
  // Eiffel (E14) y humano
  show(R.eif, ov.eif);
  if (lastSet === 'malta' && (ov.eif > 0 || ov.hum > 0)) {
    const z0 = 7.0, e = maltaEdge(z0); const F = V3(e + 1.6, -1.745 * 1.6, z0);
    const p0 = project(F), p1 = project(F.clone().add(V3(0, 1.32 * 1.6, 0))), pt = project(V3(e - 0.05, 0, z0));
    const hpx = p0[1] - p1[1];
    R.eif.style.left = (p0[0] - hpx * 0.09).toFixed(1) + 'px'; R.eif.style.top = p1[1].toFixed(1) + 'px'; R.eif.style.height = hpx.toFixed(1) + 'px'; R.eif.style.width = (hpx * 0.18).toFixed(1) + 'px';
    R.eifTop.style.top = (pt[1] - p1[1]).toFixed(1) + 'px';
    R.hum.style.left = (p0[0] + hpx * 0.14).toFixed(1) + 'px'; R.hum.style.top = (p0[1] - 22).toFixed(1) + 'px';
  }
  if (lastSet === 'salt' && ov.hum > 0) { const P = V3(0.05, -6.0, -3.2); const p0 = project(P); R.hum.style.left = (p0[0] - 6).toFixed(1) + 'px'; R.hum.style.top = (p0[1] - 22).toFixed(1) + 'px'; }
  show(R.hum, ov.hum);
  // corte (E16): corchete de la sal
  show(R.brk, ov.brk);
  if (ov.brk > 0) {
    const x = 2.31; const sb = -1.15 + 0.12 * Math.sin(x * 0.35) + 0.06 * Math.sin(x * 1.1 + 1.0); const sd = sb - 0.30 - 0.03 * Math.sin(x * 2.0); const sl = sd - 1.55 - 0.45;
    const a = project(V3(x, sd, 6.02)), b = project(V3(x, sl, 6.02));
    R.brk.style.left = (a[0] - 60).toFixed(1) + 'px'; R.brk.style.top = a[1].toFixed(1) + 'px'; R.brk.style.height = Math.max(4, b[1] - a[1]).toFixed(1) + 'px';
  }
  show(R.slogan, ov.slogan, `scale(${lerp(0.94, 1, easeOut((t - T.e17) / 0.6)).toFixed(4)})`);
  show(R.esc, lastSet === 'section' ? 0 : 1);
}
