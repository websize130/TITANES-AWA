// MENTE Y MUNDO · Episodio 004 — "Por qué no ves moverse tus ojos".
// Three.js determinista: renderAt(t) solo depende de t (sin rAF, sin azar sin semilla). Todo procedural.
import * as THREE from './lib/three.module.min.js';

const W = 1080, H = 1920;
export const CUE = {
  e1: 0, espejo: 2.42, casualidad: 3.95,
  e2: 5.12, izq: 5.81, der: 6.92, mueven: 7.85, pero: 9.04, ves: 9.89,
  e3: 10.86, raro: 11.25, camara: 12.39, frontal: 12.85, movil: 13.30, tambien: 14.01,
  e4: 15.38, saltan: 16.47, girar: 17.45, n700: 18.04, segundo: 19.08,
  e5: 20.32, fraccion: 21.11, bloquea: 22.75, sino: 24.16, verias: 25.30, borroso: 26.16,
  e6: 27.46, tres: 28.26, mas: 30.20, cienmil: 30.62, dia: 31.69, corte: 33.01, antes: 33.78, mueva: 35.02,
  e7: 36.03, porque: 37.36, huecos: 38.62, cerebro: 40.16, tapa: 40.81, estirando: 41.13, despues: 42.58,
  poreso: 43.51, golpe: 44.75, reloj: 45.22, primer: 46.84, demas: 48.98,
  e8: 50.26, muestra: 51.38, imagen: 51.84, retraso: 53.07, cuando: 54.52, pantalla: 55.97, ya: 57.20, ver: 57.90,
  e9: 58.69, espejo2: 61.15, camara2: 62.10, reloj2: 63.15,
  e10: 64.01, end: 67.548,
};

// ---------------------------------------------------------------- utilidades
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const ease = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
const win = (t, a, b, f = 0.25) => smooth(a, a + f, t) * (1 - smooth(b - f, b, t));
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (h) => new THREE.Color(h); // usamos los valores tal cual (espacio de pantalla)
const C = { night: hex(0x0b1220), deep: hex(0x152b42), cyan: hex(0x20c8e8), gold: hex(0xe7a94b), ice: hex(0xe9eef4) };
const v3c = (c) => new THREE.Vector3(c.r, c.g, c.b);
// three convierte los hex a lineal al crear Color; recuperamos sRGB para trabajar en espacio de pantalla
for (const k in C) C[k] = new THREE.Color().setRGB(...C[k].clone().convertLinearToSRGB().toArray());

const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float vnp(vec2 p, float N){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float i0=mod(i.x,N), i1=mod(i.x+1.0,N);
  return mix(mix(h21(vec2(i0,i.y)),h21(vec2(i1,i.y)),f.x), mix(h21(vec2(i0,i.y+1.0)),h21(vec2(i1,i.y+1.0)),f.x), f.y); }
float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<4;i++){ s+=a*vn(p); p*=2.03; a*=0.5; } return s; }
`;
const PAL = `
const vec3 NIGHT = vec3(${C.night.r.toFixed(4)}, ${C.night.g.toFixed(4)}, ${C.night.b.toFixed(4)});
const vec3 DEEP = vec3(${C.deep.r.toFixed(4)}, ${C.deep.g.toFixed(4)}, ${C.deep.b.toFixed(4)});
const vec3 CYAN = vec3(${C.cyan.r.toFixed(4)}, ${C.cyan.g.toFixed(4)}, ${C.cyan.b.toFixed(4)});
const vec3 GOLD = vec3(${C.gold.r.toFixed(4)}, ${C.gold.g.toFixed(4)}, ${C.gold.b.toFixed(4)});
const vec3 ICE = vec3(${C.ice.r.toFixed(4)}, ${C.ice.g.toFixed(4)}, ${C.ice.b.toFixed(4)});
`;
const KEY = new THREE.Vector3(-0.45, 0.62, 0.65).normalize();

// ---------------------------------------------------------------- materiales
const VS_STD = `varying vec3 vWN; varying vec3 vWP; varying vec3 vON; varying vec2 vUv;
void main(){ vUv=uv; vON=normal; vWN=normalize(mat3(modelMatrix)*normal); vec4 wp=modelMatrix*vec4(position,1.0); vWP=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`;

function litMaterial(col, o = {}) { // material mate con luz principal suave + contorno cian + brillo especular opcional
  return new THREE.ShaderMaterial({
    uniforms: { uCol: { value: v3c(col) }, uKey: { value: KEY }, uRim: { value: o.rim ?? 0.55 }, uSpec: { value: o.spec ?? 0.15 }, uEmi: { value: o.emi ?? 0 }, uOp: { value: 1 } },
    transparent: !!o.transparent, depthWrite: !o.transparent,
    vertexShader: VS_STD,
    fragmentShader: PAL + `uniform vec3 uCol; uniform vec3 uKey; uniform float uRim, uSpec, uEmi, uOp; varying vec3 vWN; varying vec3 vWP;
    void main(){ vec3 N=normalize(vWN); vec3 V=normalize(cameraPosition-vWP);
      float d = max(0.0,(dot(N,uKey)+0.35)/1.35); float rim = pow(1.0-max(0.0,dot(N,V)),2.5);
      float sp = pow(max(0.0,dot(reflect(-uKey,N),V)),40.0);
      vec3 c = uCol*(0.28+0.85*d) + CYAN*rim*uRim + ICE*sp*uSpec + uCol*uEmi;
      gl_FragColor=vec4(c,uOp); }` });
}
function glowMaterial(col, o = {}) { // plano aditivo de resplandor suave
  return new THREE.ShaderMaterial({ uniforms: { uCol: { value: v3c(col) }, uA: { value: o.a ?? 0.5 }, uSoft: { value: o.soft ?? 1.0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uA, uSoft; varying vec2 vUv; void main(){ float d=length(vUv-0.5)*2.0; float a=pow(clamp(1.0-d,0.0,1.0),1.6*uSoft)*uA; gl_FragColor=vec4(uCol*a,1.0); }` });
}

// ---------------------------------------------------------------- el ojo
const EYE_FS = PAL + NOISE + `
uniform vec3 uKey; uniform float uPupil, uBlur, uLogo, uIrisGlow, uLid; uniform mat4 uMaskInv; uniform vec2 uHole; uniform vec2 uHoleC;
varying vec3 vWN; varying vec3 vWP; varying vec3 vON;
vec3 irisCol(float r, float phi){
  float u = phi/6.28318+0.5;
  float fib = vnp(vec2(u*150.0, r*2.5), 150.0)*0.55 + vnp(vec2(u*300.0, r*5.0+3.1), 300.0)*0.30 + vnp(vec2(u*60.0, r*1.5+7.0), 60.0)*0.15;
  float crypt = smoothstep(0.66, 0.86, vnp(vec2(u*24.0, r*4.0+1.7), 24.0));
  float t = smoothstep(0.30, 0.66, r);
  vec3 c = mix(GOLD*1.08, CYAN*0.95, t);
  c *= 0.38 + 1.05*fib;
  c = mix(c, DEEP*0.7, crypt*0.55*(1.0-smoothstep(0.85,0.95,r)));
  float coll = exp(-pow((r-0.40)/0.045, 2.0)); c += GOLD*coll*0.45*(0.6+0.4*fib);
  c = mix(c, NIGHT*0.9, smoothstep(0.80, 1.0, r));
  return c;
}
vec3 surf(vec3 n){ // n: normal en espacio del ojo (z = mirada)
  float a = acos(clamp(n.z,-1.0,1.0)); float phi = atan(n.y, n.x);
  float r = a/0.60;
  vec3 scl = mix(ICE*0.80, DEEP*1.6 + ICE*0.25, 0.65*smoothstep(0.8,2.5,a)) ; // esclerótica
  scl = mix(scl, ICE*0.70 + CYAN*0.04, smoothstep(1.0, 1.25, r) * (1.0 - smoothstep(1.25, 2.0, r)) * 0.6); // sombra perilímbica
  float vein = smoothstep(0.62, 0.70, vn(vec2(phi*5.0, a*9.0))) * smoothstep(1.4, 2.4, r) * 0.10;
  scl -= vec3(0.0, 0.05, 0.05)*vein*3.0;
  vec3 c = scl;
  if (r < 1.06) {
    vec3 ic = irisCol(r, phi);
    float pup = uPupil;
    ic = mix(ic, NIGHT*0.55, smoothstep(pup+0.02, pup-0.015, r)); // pupila profunda
    ic += GOLD*0.25*exp(-pow((r-pup-0.03)/0.02,2.0)); // anillo del borde pupilar
    c = mix(ic, scl, smoothstep(0.985, 1.06, r));
  }
  return c;
}
void main(){
  vec3 n = normalize(vON);
  vec3 col;
  if (uBlur > 0.001) { col = vec3(0.0); for (int k=0;k<8;k++){ float s = uBlur*(float(k)/7.0); vec3 m = vec3(n.x*cos(s)+n.z*sin(s), n.y, -n.x*sin(s)+n.z*cos(s)); col += surf(normalize(m)); } col /= 8.0; }
  else col = surf(n);
  // el iris se convierte en un disco de luz para el logotipo
  float a = acos(clamp(n.z,-1.0,1.0)); float r = a/0.60;
  col = mix(col, mix(NIGHT*0.9, DEEP*0.85, smoothstep(0.95,0.0,r)), uLogo*smoothstep(1.06, 0.98, r));
  col += CYAN*uIrisGlow*(0.9*exp(-pow((r-0.985)/0.035,2.0)) + 0.10*smoothstep(1.0,0.2,r));
  vec3 N = normalize(vWN); vec3 V = normalize(cameraPosition - vWP);
  float d = max(0.0,(dot(N,uKey)+0.45)/1.45);
  float rim = pow(1.0-max(0.0,dot(N,V)),3.0);
  vec3 lit = col*(0.34+0.80*d) + CYAN*rim*0.35;
  // sombra del párpado sobre el globo
  if (uLid > 0.5) { vec4 mp = uMaskInv*vec4(vWP,1.0); vec2 p = (mp.xy - uHoleC)/uHole;
    float x = clamp(p.x,-1.0,1.0); float yU = pow(1.0-x*x,0.85)*(1.0+0.08*x); float yL = -0.78*pow(1.0-x*x,1.1);
    float dd = min(yU - p.y, p.y - yL); float sh = smoothstep(0.0, 0.45, dd); float shU = smoothstep(0.0, 0.7, yU - p.y);
    lit *= mix(0.35, 1.0, sh) * mix(0.6, 1.0, shU); }
  gl_FragColor = vec4(lit, 1.0);
}`;
const CORNEA_FS = PAL + `uniform vec3 uKey; uniform float uOp; varying vec3 vWN; varying vec3 vWP; varying vec3 vON;
void main(){ vec3 N=normalize(vWN); vec3 V=normalize(cameraPosition-vWP); vec3 R=reflect(-V,N);
  float fr = pow(1.0-max(0.0,dot(N,V)),3.0);
  vec3 L1 = normalize(vec3(-0.42, 0.55, 0.72)); vec3 L2 = normalize(vec3(0.55, 0.25, 0.80));
  vec3 ax = normalize(cross(vec3(0,1,0), L1)); vec3 ay = cross(L1, ax);
  vec2 q = vec2(dot(R,ax), dot(R,ay)); vec2 bq = abs(q) - vec2(0.062, 0.082) + 0.018; float box = length(max(bq,0.0)) + min(max(bq.x,bq.y),0.0) - 0.018;
  float mull = clamp(smoothstep(0.006,0.002,abs(q.x)) + smoothstep(0.006,0.002,abs(q.y+0.012)), 0.0, 1.0);
  float win = smoothstep(0.006, -0.003, box) * step(0.0, dot(R,L1)) * (1.0 - 0.85*mull);
  float h1 = 0.0; // reflejo nítido de ventana
  float h2 = smoothstep(0.9985, 0.9993, dot(R,L2));
  float sheen = smoothstep(0.80, 1.0, dot(R,L1))*0.10; // brillo húmedo
  vec3 c = ICE*(max(h1,win*0.9) + h2*0.7 + sheen) + CYAN*fr*0.28;
  float a = clamp(max(max(h1,win*0.9), h2*0.7) + sheen + fr*0.35, 0.0, 1.0);
  gl_FragColor = vec4(c, a*uOp); }`;

function makeEye() {
  const g = new THREE.Group(); const ball = new THREE.Group(); g.add(ball);
  const u = { uKey: { value: KEY }, uPupil: { value: 0.36 }, uBlur: { value: 0 }, uLogo: { value: 0 }, uIrisGlow: { value: 0 }, uLid: { value: 0 }, uMaskInv: { value: new THREE.Matrix4() }, uHole: { value: new THREE.Vector2(1, 1) }, uHoleC: { value: new THREE.Vector2() } };
  const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS_STD, fragmentShader: EYE_FS }));
  eye.rotation.x = 0; ball.add(eye);
  // la geometría de la esfera tiene el polo en +Y: giramos la normal "de mirada" a +Z rotando la malla
  eye.geometry.rotateX(Math.PI / 2); eye.geometry.rotateZ(0); // ahora el polo está en +Z… y vON (normal) sigue a la geometría
  const corneaG = new THREE.SphereGeometry(1.012, 96, 48, 0, Math.PI * 2, 0, 0.74); corneaG.rotateX(Math.PI / 2); corneaG.scale(1, 1, 1.07);
  const cornea = new THREE.Mesh(corneaG, new THREE.ShaderMaterial({ uniforms: { uKey: { value: KEY }, uOp: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: VS_STD, fragmentShader: CORNEA_FS }));
  cornea.position.z = 0.0; cornea.renderOrder = 5; ball.add(cornea);
  return { g, ball, u, eye, cornea };
}
// la geometría rotada deja la normal de mirada en +Z: vON = normal del vértice (ya rotada)

// máscara con dos aberturas de párpado (rostro estilizado azul profundo)
const MASK_FS = PAL + NOISE + `uniform vec2 uHole; uniform vec2 uC[2]; uniform vec3 uKey; uniform float uOp; varying vec2 vUv; varying vec3 vP;
float holeD(vec2 p){ vec2 q=p/uHole; float x=clamp(q.x,-1.0,1.0); float yU=pow(1.0-x*x,0.85)*(1.0+0.08*q.x); float yL=-0.78*pow(1.0-x*x,1.1);
  float d=min(yU-q.y, q.y-yL); if(abs(q.x)>1.0) d=-(abs(q.x)-1.0)*1.5; return d*uHole.y; }
void main(){ vec2 p=vP.xy; float d0=holeD(p-uC[0]), d1=holeD(p-uC[1]); float d=max(d0,d1); vec2 c = d0>d1?uC[0]:uC[1]; vec2 q=p-c;
  if (d > 0.0) discard;
  float o = -d; // distancia hacia fuera del borde del párpado
  float bulge = exp(-dot(q*vec2(0.55,1.0), q*vec2(0.55,1.0))*0.9);
  float n = fbm(p*7.0)*0.5 + fbm(p*23.0)*0.5;
  vec3 base = DEEP*(0.55 + 0.35*bulge + 0.12*n);
  float lightTop = clamp(0.5 + 0.5*(q.y*0.6 - q.x*0.25), 0.0, 1.0);
  base *= 0.75 + 0.5*lightTop;
  float margin = exp(-o/0.045); // borde húmedo del párpado
  base = mix(base, ICE*0.42, margin*0.55*step(0.0, q.y)) + CYAN*margin*0.35*(1.0-step(0.0,q.y)) ;
  float crease = exp(-pow((o-0.30)/0.025,2.0))*step(0.0,q.y)*smoothstep(1.3,0.2,abs(q.x)); base -= DEEP*crease*0.35; base += CYAN*crease*0.05;
  float ao = 1.0 - 0.45*exp(-o/0.12);
  base *= ao;
  gl_FragColor = vec4(base, uOp); }`;

// fondo: degradado azul noche con niebla
function bgPlane(scene, z = -40, size = 200, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uHaze: { value: o.haze ?? 1 }, uTint: { value: v3c(o.tint || C.deep) } }, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: PAL + NOISE + `uniform float uT, uHaze; uniform vec3 uTint; varying vec2 vUv; void main(){ vec2 p=(vUv-0.5)*2.0;
      float fog = fbm(vUv*3.0 + vec2(uT*0.02, -uT*0.012))*0.6 + fbm(vUv*7.0 - vec2(uT*0.015,0.0))*0.4;
      float c = exp(-dot(p,p)*3.5);
      vec3 col = NIGHT + uTint*0.55*c*uHaze + CYAN*0.05*fog*c*uHaze + DEEP*0.25*fog*uHaze;
      gl_FragColor=vec4(col,1.0); }` }));
  m.position.z = z; m.renderOrder = -10; scene.add(m); return m;
}
// motas desenfocadas (profundidad de campo) — posiciones con semilla
function bokeh(scene, seed, n, spread, zr, o = {}) {
  const r = mulberry32(seed); const items = [];
  const g = new THREE.Group(); scene.add(g);
  for (let i = 0; i < n; i++) {
    const col = [C.cyan, C.ice, C.gold, C.cyan][Math.floor(r() * 4)];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uCol: { value: v3c(col) }, uA: { value: (o.a ?? 0.16) * (0.4 + 0.6 * r()) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec2 vUv; void main(){ float d=length(vUv-0.5)*2.0; float a=(smoothstep(1.0,0.82,d)*0.75 + smoothstep(0.95,0.7,d)*0.25)*uA; gl_FragColor=vec4(uCol*a,1.0); }` }));
    const s = (o.size ?? 0.6) * (0.4 + r() * 1.2);
    m.scale.setScalar(s); m.position.set((r() - 0.5) * spread[0], (r() - 0.5) * spread[1], lerp(zr[0], zr[1], r()));
    items.push({ m, p: m.position.clone(), ph: r() * 6.28, sp: 0.2 + r() * 0.5 }); g.add(m);
  }
  return { g, items, update(t) { for (const it of items) { it.m.position.set(it.p.x + Math.sin(t * it.sp + it.ph) * 0.3, it.p.y + Math.cos(t * it.sp * 0.8 + it.ph) * 0.25, it.p.z); } } };
}
// haces de luz volumétricos suaves
function shafts(scene, seed, n, o = {}) {
  const r = mulberry32(seed); const arr = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w ?? 2.2, o.h ?? 26), new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uA: { value: (o.a ?? 0.06) * (0.6 + r() * 0.6) }, uS: { value: r() * 10 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: PAL + NOISE + `uniform float uT, uA, uS; varying vec2 vUv; void main(){ float x=abs(vUv.x-0.5)*2.0; float a=smoothstep(1.0,0.0,x)*smoothstep(0.0,0.35,vUv.y)*smoothstep(1.0,0.6,vUv.y);
        a *= 0.6+0.4*fbm(vec2(vUv.x*3.0+uS, vUv.y*2.0-uT*0.05)); gl_FragColor=vec4(mix(CYAN,ICE,0.35)*a*uA,1.0); }` }));
    m.position.set((r() - 0.5) * (o.spread ?? 14), 2, (o.z ?? -8) - r() * 4); m.rotation.z = -0.35 + (r() - 0.5) * 0.2; scene.add(m); arr.push(m);
  }
  return { update(t) { for (const m of arr) m.material.uniforms.uT.value = t; } };
}

// ---------------------------------------------------------------- escenas
let renderer, camera, rt, rtPhone, post, postScene, postCam;
const S = {}; // escenas
let L = {}; // capas HTML
const R = mulberry32(4041);

function buildFace() { // E1, E2, E9, E10 y pantalla del móvil: dos ojos en un espejo
  const s = new THREE.Scene(); s.background = C.night.clone();
  const bg = bgPlane(s, -30, 160);
  const bk = bokeh(s, 11, 46, [26, 40], [-22, -6], { a: 0.14, size: 1.1 });
  const sh = shafts(s, 5, 5, { z: -10, a: 0.05 });
  const face = new THREE.Group(); s.add(face);
  const holeC = [new THREE.Vector2(-1.3, 0), new THREE.Vector2(1.3, 0)], hole = new THREE.Vector2(0.86, 0.52);
  const mask = new THREE.Mesh(new THREE.PlaneGeometry(5.84, 3.64, 1, 1), new THREE.ShaderMaterial({ uniforms: { uHole: { value: hole }, uC: { value: holeC }, uKey: { value: KEY }, uOp: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`, fragmentShader: MASK_FS }));
  mask.position.z = 0.42; face.add(mask);
  const eyes = holeC.map((c) => { const e = makeEye(); e.g.position.set(c.x, c.y + 0.02, -0.18); e.g.scale.setScalar(0.88); face.add(e.g); e.u.uLid.value = 1; e.u.uHole.value = hole; e.u.uHoleC.value = c; return e; });
  // marco de espejo de luz cian
  const frame = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.0), new THREE.ShaderMaterial({ uniforms: { uA: { value: 1 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: PAL + `uniform float uA, uT; varying vec2 vP; float sdR(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r; }
      void main(){ float d = sdR(vP, vec2(2.92,1.82), 0.28); float line = exp(-pow(d/0.018,2.0)); float glow = exp(-abs(d)/0.16)*0.35 + exp(-abs(d)/0.6)*0.10;
        float run = 0.75 + 0.25*sin(atan(vP.y,vP.x)*2.0 - uT*1.3);
        vec3 c = (ICE*line*0.9 + CYAN*(line*0.6+glow)*run)*uA; gl_FragColor=vec4(c,1.0); }` }));
  frame.position.z = 0.5; face.add(frame);
  // cristal: reflejo diagonal muy sutil
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(5.84, 3.64), new THREE.ShaderMaterial({ uniforms: { uA: { value: 1 }, uX: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: PAL + `uniform float uA, uX; varying vec2 vP; void main(){ float s = vP.x*0.8 + vP.y - uX; float a = exp(-pow(s/0.5,2.0))*0.05 + exp(-pow((s-0.9)/0.12,2.0))*0.03; gl_FragColor=vec4(ICE*a*uA,1.0); }` }));
  glass.position.z = 1.3; face.add(glass);
  S.face = { s, bg, bk, sh, face, mask, eyes, frame, glass, hole, holeC };
}
function buildSolo() { // E4, E6, E8: un ojo aislado de visualización científica
  const s = new THREE.Scene(); s.background = C.night.clone();
  const bg = bgPlane(s, -30, 160, { haze: 1.2 });
  const bk = bokeh(s, 23, 50, [30, 44], [-24, -5], { a: 0.15, size: 1.2 });
  const sh = shafts(s, 9, 4, { z: -12, a: 0.05 });
  const e = makeEye(); s.add(e.g);
  // estela de movimiento: arco luminoso que sigue al iris
  const trail = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.16, 128, 1, 0, 1), new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: PAL + `uniform float uA; varying vec2 vUv; void main(){ float a = pow(vUv.x,1.6)*uA; gl_FragColor=vec4(mix(CYAN,GOLD,vUv.x)*a,1.0); }` }));
  trail.rotation.x = Math.PI / 2; s.add(trail);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), glowMaterial(C.cyan, { a: 0.10 })); halo.position.z = -1.5; s.add(halo);
  S.solo = { s, bg, bk, sh, e, trail, halo };
}
function buildPhone() { // E3: móvil estilizado con la cámara frontal
  const s = new THREE.Scene(); s.background = C.night.clone();
  const bg = bgPlane(s, -30, 160);
  const bk = bokeh(s, 31, 40, [28, 40], [-20, -5], { a: 0.14, size: 1.1 });
  const sh = shafts(s, 13, 4, { z: -10, a: 0.05 });
  const g = new THREE.Group(); s.add(g);
  const w = 2.3, h = 4.8, r = 0.36;
  const shape = new THREE.Shape(); shape.moveTo(-w / 2 + r, -h / 2); shape.lineTo(w / 2 - r, -h / 2); shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); shape.lineTo(w / 2, h / 2 - r); shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); shape.lineTo(-w / 2 + r, h / 2); shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); shape.lineTo(-w / 2, -h / 2 + r); shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 6, curveSegments: 24 }), litMaterial(C.deep, { rim: 0.9, spec: 0.5 }));
  body.position.z = -0.16; g.add(body);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, h - 0.16), new THREE.ShaderMaterial({ uniforms: { uTex: { value: null }, uA: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: PAL + `uniform sampler2D uTex; uniform float uA; varying vec2 vUv; float sdR(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.0))+min(max(q.x,q.y),0.0)-r; }
      void main(){ vec2 p=(vUv-0.5)*vec2(${(w - 0.16).toFixed(2)}, ${(h - 0.16).toFixed(2)}); float d=sdR(p, vec2(${((w - 0.16) / 2).toFixed(3)}, ${((h - 0.16) / 2).toFixed(3)}), 0.28);
        if (d>0.0) discard; vec3 c = texture2D(uTex, vUv).rgb; float notch = sdR(p-vec2(0.0, ${((h - 0.16) / 2 - 0.16).toFixed(3)}), vec2(0.30,0.07), 0.07);
        c = mix(NIGHT*0.6, c, smoothstep(0.0, 0.01, notch)); c += CYAN*0.10*smoothstep(0.03,0.0,abs(d)); gl_FragColor=vec4(c,1.0); }` }));
  screen.position.z = 0.07; g.add(screen);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 32), litMaterial(C.cyan, { emi: 0.6, rim: 0 })); lens.position.set(0, h / 2 - 0.24, 0.075); g.add(lens);
  S.phone = { s, bg, bk, sh, g, screen };
}
function buildLand() { // E5: paisaje abstracto de luces en primera persona
  const s = new THREE.Scene(); s.background = C.night.clone();
  const r = mulberry32(77); const N = 900;
  const geo = new THREE.InstancedBufferGeometry(); const base = new THREE.PlaneGeometry(1, 1);
  geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
  const off = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const ang = (r() - 0.5) * Math.PI * 1.6, dist = 8 + Math.pow(r(), 0.7) * 90;
    let y = -1.6 + r() * 0.2; if (r() < 0.28) y += Math.pow(r(), 2) * 9; // torres de luz
    off.set([Math.sin(ang) * dist, y, -Math.cos(ang) * dist], i * 3);
    const c = [C.cyan, C.ice, C.gold, C.cyan, C.ice][Math.floor(r() * 5)]; col.set([c.r, c.g, c.b], i * 3);
    sz[i] = (0.12 + r() * 0.35) * (1 + dist * 0.012);
  }
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3)); geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3)); geo.setAttribute('aSz', new THREE.InstancedBufferAttribute(sz, 1)); geo.instanceCount = N;
  const mat = new THREE.ShaderMaterial({ uniforms: { uStreak: { value: 0 }, uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aOff; attribute vec3 aCol; attribute float aSz; uniform float uStreak; varying vec2 vUv; varying vec3 vCol; varying float vS;
      void main(){ vUv=uv; vCol=aCol; vec4 mv = modelViewMatrix*vec4(aOff,1.0); float st = 1.0 + uStreak*(6.0 + 30.0/max(1.0,-mv.z*0.15)); vS = st;
        mv.xy += position.xy*vec2(aSz*st, aSz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float uA; varying vec2 vUv; varying vec3 vCol; varying float vS; void main(){ vec2 p=(vUv-0.5)*2.0; float d=length(p); float a=smoothstep(1.0,0.0,d); a=a*a*0.9/sqrt(vS); gl_FragColor=vec4(vCol*a*uA,1.0); }` });
  const pts = new THREE.Mesh(geo, mat); pts.frustumCulled = false; s.add(pts);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShaderMaterial({ uniforms: {}, vertexShader: `varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }`,
    fragmentShader: PAL + NOISE + `varying vec3 vP; void main(){ float d=length(vP.xz); vec2 g=abs(fract(vP.xz*0.25)-0.5); float grid=exp(-min(g.x,g.y)/0.02)*0.10*exp(-d*0.03);
      vec3 c = NIGHT*0.9 + DEEP*0.35*exp(-d*0.02) + CYAN*grid; c = mix(c, DEEP*0.8+NIGHT*0.4, smoothstep(20.0, 120.0, d)); gl_FragColor=vec4(c,1.0); }` }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.8; s.add(ground);
  const sky = bgPlane(s, -150, 900, { haze: 1.3, tint: C.deep }); sky.position.y = 20;
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(400, 30), glowMaterial(C.cyan, { a: 0.12, soft: 0.6 })); horizon.position.set(0, 0, -120); s.add(horizon);
  S.land = { s, mat, sky };
}
function buildStrip() { // E7: tira de fotogramas vertical con huecos oscuros
  const s = new THREE.Scene(); s.background = C.night.clone();
  const bg = bgPlane(s, -30, 160, { haze: 0.9 });
  const bk = bokeh(s, 41, 40, [40, 50], [-20, -6], { a: 0.12, size: 1.0 });
  const sh = shafts(s, 23, 4, { z: -12, a: 0.05 });
  const g = new THREE.Group(); s.add(g);
  const fw = 1.6, fh = 1.0, gap = 0.55, n = 9, bw = 2.25;
  const len = n * (fh + gap) + 3;
  const band = new THREE.Mesh(new THREE.PlaneGeometry(bw, len), new THREE.ShaderMaterial({ uniforms: {},
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: PAL + NOISE + `varying vec2 vP; void main(){ vec3 c = NIGHT*0.92 + DEEP*0.12*fbm(vP*vec2(3.0,0.6)); float x=abs(vP.x);
      vec2 q=vec2(x-0.98, mod(vP.y,0.30)-0.15); vec2 bq=abs(q)-vec2(0.055,0.075)+0.02; float hole = smoothstep(0.004,-0.004,length(max(bq,0.0))+min(max(bq.x,bq.y),0.0)-0.02);
      c = mix(c, NIGHT*0.35, hole); c += CYAN*0.10*exp(-abs(x-0.86)/0.006) + ICE*0.05*exp(-abs(x-1.12)/0.006);
      gl_FragColor=vec4(c,1.0); }` }));
  band.position.set(0, -(n - 1) * (fh + gap) / 2, -0.02); g.add(band);
  const frames = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: { uI: { value: i }, uSt: { value: 0 }, uEdge: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: PAL + NOISE + `uniform float uI, uSt, uEdge; varying vec2 vUv; void main(){ vec2 uv = vUv; uv.y = uv.y*(1.0-uSt); // el contenido se estira hacia arriba (hacia atrás)
        float x = uv.x*1.6 + uI*0.42; vec3 c = mix(DEEP*1.25, DEEP*0.7+CYAN*0.10, smoothstep(0.35,1.0,uv.y));
        float hz = 0.40 + 0.04*sin(x*2.3); c += CYAN*0.35*exp(-abs(uv.y-hz)/0.025) + GOLD*0.10*exp(-abs(uv.y-hz)/0.12);
        float tw = vn(vec2(floor(x*7.0),uI)); float tower = step(0.45, tw)*step(uv.y, hz+0.24*vn(vec2(floor(x*7.0),2.0+uI)))*step(hz-0.01, uv.y);
        c = mix(c, NIGHT*1.1, tower*0.85); 
        for (int k=0;k<12;k++){ float fk=float(k); vec2 lp = vec2(fract(h21(vec2(fk,3.0+uI*0.1)) - uI*0.06)*1.6, hz - 0.03 - h21(vec2(fk,7.0))*0.3); float dd = length(vec2(uv.x*1.6, uv.y)-lp); vec3 lc = mod(fk,3.0)<1.0?GOLD:(mod(fk,3.0)<2.0?CYAN:ICE); c += lc*exp(-dd/0.02)*0.7; }
        c = mix(c, DEEP*0.6, smoothstep(hz, 0.0, uv.y)*0.5); c += ICE*0.03*fbm(uv*vec2(40.0,20.0));
        float e = smoothstep(0.025,0.0,1.0-vUv.y)*uEdge; c += CYAN*e*1.1; float b = max(max(smoothstep(0.012,0.0,vUv.x), smoothstep(0.988,1.0,vUv.x)), max(smoothstep(0.015,0.0,vUv.y), smoothstep(0.985,1.0,vUv.y)));
        c = mix(c, ICE*0.55, b*0.5);
        gl_FragColor=vec4(c,1.0); }` }));
    m.userData.y = -i * (fh + gap); m.position.set(0, m.userData.y, 0); m.scale.set(fw, fh, 1); g.add(m); frames.push(m);
  }
  S.strip = { s, bg, bk, sh, g, frames, fw, fh, gap };
}
function buildClock() { // E7: reloj de agujas 3D (dos: percibido y real)
  const s = new THREE.Scene(); s.background = C.night.clone();
  const bg = bgPlane(s, -30, 160, { haze: 1.1 });
  const bk = bokeh(s, 51, 44, [30, 44], [-22, -6], { a: 0.13, size: 1.1 });
  const sh = shafts(s, 17, 4, { z: -12, a: 0.05 });
  const mk = (y) => {
    const g = new THREE.Group(); g.position.y = y; s.add(g);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1, 128), new THREE.ShaderMaterial({ uniforms: {}, vertexShader: `varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: PAL + NOISE + `varying vec2 vP; void main(){ float r=length(vP); vec3 c = mix(DEEP*1.15, NIGHT*1.1, smoothstep(0.0,1.0,r)); c += CYAN*0.06*exp(-abs(r-0.78)/0.01); c *= 0.9+0.1*fbm(vP*12.0); gl_FragColor=vec4(c,1.0); }` }));
    g.add(face);
    const bez = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.055, 32, 160), litMaterial(C.gold, { rim: 0.4, spec: 0.9 })); g.add(bez);
    for (let i = 0; i < 60; i++) { const big = i % 5 === 0; const t = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.035 : 0.016, big ? 0.13 : 0.06, 0.02), litMaterial(big ? C.ice : C.ice, { rim: 0, spec: 0.2, emi: big ? 0.3 : 0.0 })); const a = i / 60 * Math.PI * 2; t.position.set(Math.sin(a) * (big ? 0.86 : 0.89), Math.cos(a) * (big ? 0.86 : 0.89), 0.02); t.rotation.z = -a; g.add(t); }
    const hand = (len, wid, col, z) => { const p = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.03), litMaterial(col, { rim: 0.2, spec: 0.6, emi: 0.15 })); m.position.y = len / 2 - 0.08; p.add(m); p.position.z = z; g.add(p); return p; };
    const hh = hand(0.5, 0.06, C.ice, 0.05), mh = hand(0.74, 0.04, C.ice, 0.07), sec = hand(0.86, 0.018, C.gold, 0.09);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 32), litMaterial(C.gold, { spec: 0.8 })); cap.rotation.x = Math.PI / 2; cap.position.z = 0.11; g.add(cap);
    hh.rotation.z = -2.1; mh.rotation.z = -0.9;
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.93, 0.98, 128, 1, 0, 0.01), new THREE.ShaderMaterial({ uniforms: { uCol: { value: v3c(C.gold) }, uA: { value: 0.9 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`, fragmentShader: `uniform vec3 uCol; uniform float uA; void main(){ gl_FragColor=vec4(uCol*uA,1.0); }` }));
    arc.position.z = 0.03; g.add(arc);
    return { g, sec, arc };
  };
  S.clock = { s, bg, bk, sh, top: mk(1.32), bot: mk(-1.32) };
}

// ---------------------------------------------------------------- posproceso: viñeta, grano, barrido
function buildPost() {
  rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
  rtPhone = new THREE.WebGLRenderTarget(512, 1080, { samples: 4 });
  postScene = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uTex: { value: rt.texture }, uF: { value: 0 }, uBlur: { value: new THREE.Vector2() }, uFade: { value: 0 }, uFlash: { value: 0 }, uVig: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
    fragmentShader: PAL + `uniform sampler2D uTex; uniform float uF, uFade, uFlash, uVig; uniform vec2 uBlur; varying vec2 vUv;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 c;
        if (dot(uBlur,uBlur) > 1e-7) { c=vec3(0.0); for(int k=0;k<12;k++){ float s=float(k)/11.0-0.5; c += texture2D(uTex, vUv + uBlur*s).rgb; } c/=12.0; }
        else c = texture2D(uTex, vUv).rgb;
        vec2 p = (vUv-0.5)*vec2(1.0, 1.78); float v = smoothstep(1.25, 0.35, length(p)); c *= mix(1.0, 0.55+0.45*v, uVig);
        c += CYAN*uFlash*0.25*smoothstep(1.2,0.0,length(p));
        c = mix(c, NIGHT, uFade);
        float g = hh(floor(vUv*vec2(1080.0,1920.0)) + vec2(uF*17.0, uF*31.0)) - 0.5; c += g*0.035;
        c = max(c, NIGHT*0.92*0.0 + vec3(0.0));
        gl_FragColor = vec4(c,1.0); }` }));
  postScene.add(post);
}

// ---------------------------------------------------------------- cámara
function look(cam, pos, target, fov = 32, roll = 0) {
  cam.fov = fov; cam.aspect = W / H; cam.position.copy(pos); cam.up.set(Math.sin(roll), Math.cos(roll), 0); cam.lookAt(target); cam.updateProjectionMatrix();
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- lógica de escenas
function setGaze(e, yaw, pitch) { e.ball.rotation.set(-pitch, yaw, 0); }
function setMaskMatrices() { const F = S.face; F.face.updateMatrixWorld(true); const inv = F.mask.matrixWorld.clone().invert(); for (const e of F.eyes) e.u.uMaskInv.value.copy(inv); }
function atmos(o, t) { if (o.bg) o.bg.material.uniforms.uT.value = t; if (o.bk) o.bk.update(t); if (o.sh) o.sh.update(t); }

// mirada que salta: posiciones discretas, sin fotogramas intermedios
function jumpGaze(t) {
  const seq = [[CUE.e2, 0], [CUE.izq, -0.42], [CUE.der, 0.42], [CUE.mueven, -0.42], [CUE.mueven + 0.55, 0.42], [CUE.pero + 0.3, -0.3], [CUE.ves - 0.1, 0.3], [CUE.ves + 0.5, 0]];
  let y = 0; for (const [a, v] of seq) if (t >= a) y = v; return y;
}
function faceShot(t) { // E1/E2/E9/E10
  const F = S.face; atmos(F, t);
  F.frame.material.uniforms.uT.value = t; F.glass.material.uniforms.uX.value = -4 + ((t * 0.6) % 9);
  let pos, tgt, fov = 30, roll = 0;
  const closeR = (k) => ({ pos: V(1.3 + 0.02 * Math.sin(t * 0.7), 0.05, lerp(5.6, 4.8, k)), tgt: V(1.3, 0.02, 0) });
  let gyaw = 0.0, gpitch = 0.0;
  if (t < CUE.e2) {
    // primer plano del ojo → se abre al espejo → acercamiento lento hacia el iris
    const out = ease(smooth(0.15, 1.6, t)), push = ease(smooth(2.0, CUE.e2, t));
    const c = closeR(0);
    const wide = { pos: V(0.0 + 0.25 * Math.sin(t * 0.4), 0.1, 20.5), tgt: V(0, 0.0, 0) };
    const mid = { pos: V(1.0, 0.05, 8.0), tgt: V(1.2, 0.0, 0) };
    pos = c.pos.clone().lerp(wide.pos, out); tgt = c.tgt.clone().lerp(wide.tgt, out);
    pos.lerp(mid.pos, push); tgt.lerp(mid.tgt, push);
    roll = 0.02 * Math.sin(t * 0.5);
    gyaw = 0; gpitch = 0.02 * Math.sin(t * 1.3);
  } else if (t < CUE.e3) {
    // E2: los ojos saltan; tres encuadres distintos
    const k = t < CUE.mueven ? 0 : t < CUE.pero ? 1 : 2;
    const u = t < CUE.mueven ? (t - CUE.e2) / 2.7 : t < CUE.pero ? (t - CUE.mueven) / 1.2 : (t - CUE.pero) / 1.8;
    if (k === 0) { pos = V(lerp(-0.6, 0.6, u), 0.25, lerp(17.5, 16.0, u)); tgt = V(0, 0, 0); }
    else if (k === 1) { pos = V(lerp(-1.0, -0.5, u), 0.0, lerp(9.0, 8.4, u)); tgt = V(-1.3, 0, 0); roll = -0.03; }
    else { pos = V(lerp(2.6, 1.6, u), 0.6, lerp(12.0, 11.0, u)); tgt = V(0.3, 0, 0); roll = 0.02; }
    pos.y -= 0.4; tgt.y -= 0.4;
    gyaw = jumpGaze(t);
  } else if (t >= CUE.e9 && t < CUE.e10) {
    const u = (t - CUE.e9) / (CUE.e10 - CUE.e9);
    const k = t < CUE.espejo2 ? 0 : t < CUE.reloj2 ? 1 : 2;
    if (k === 0) { pos = V(lerp(-2.5, -1.2, u * 2.3), 0.9, lerp(15.5, 14.5, u)); tgt = V(0, 0.2, 0); }
    else if (k === 1) { pos = V(lerp(1.8, 2.6, (t - CUE.espejo2) / 2), -0.4, lerp(13.0, 12.4, (t - CUE.espejo2) / 2)); tgt = V(0.3, 0.1, 0); roll = 0.03; }
    else { pos = V(lerp(-0.4, 0.2, (t - CUE.reloj2) / 0.9), 0.1, lerp(11.5, 10.8, (t - CUE.reloj2) / 0.9)); tgt = V(0, 0, 0); }
    pos = tgt.clone().add(pos.clone().sub(tgt).multiplyScalar(1.3)); pos.y -= 2.75; tgt.y -= 2.75; // los ojos quedan altos; los iconos van debajo
    gyaw = 0.18 * Math.sin(t * 0.9); gpitch = -0.08;
  } else { // E10: primer plano final = primer fotograma
    const toClose = ease(smooth(CUE.e10, CUE.e10 + 0.9, t));
    const from = { pos: V(0.6, 0.1, 9.5), tgt: V(0.9, 0, 0) };
    const c = closeR(0);
    pos = from.pos.clone().lerp(c.pos, toClose); tgt = from.tgt.clone().lerp(c.tgt, toClose);
    gyaw = 0; gpitch = 0;
  }
  F.eyes.forEach((e) => { setGaze(e, gyaw, gpitch); e.u.uLogo.value = 0; e.u.uIrisGlow.value = 0; e.u.uPupil.value = 0.36; });
  F.frame.material.uniforms.uA.value = 1;
  look(camera, pos, tgt, fov, roll);
  setMaskMatrices();
  return F.s;
}
function phoneShot(t) { // E3
  const P = S.phone, F = S.face; atmos(P, t); atmos(F, t);
  // pantalla: los mismos ojos con desplazamiento fluido (lo que capta la cámara frontal)
  const g = 0.42 * Math.sin((t - CUE.e3) * 2.4);
  F.eyes.forEach((e) => { setGaze(e, g, 0.02); e.u.uLogo.value = 0; e.u.uIrisGlow.value = 0; });
  F.frame.material.uniforms.uA.value = 0.0;
  const pc = new THREE.PerspectiveCamera(30, 512 / 1080, 0.05, 300); pc.position.set(0, 0.1, 16.0); pc.lookAt(0, 0, 0); pc.updateProjectionMatrix();
  setMaskMatrices();
  renderer.setRenderTarget(rtPhone); renderer.render(F.s, pc); renderer.setRenderTarget(null);
  P.screen.material.uniforms.uTex.value = rtPhone.texture;
  const appear = easeOut(smooth(CUE.e3, CUE.e3 + 0.9, t));
  P.g.rotation.set(lerp(0.5, -0.06, appear) + 0.03 * Math.sin(t * 0.8), lerp(-0.9, 0.22, appear) + lerp(0, -0.30, smooth(CUE.camara, CUE.movil + 0.6, t)), lerp(0.2, 0.0, appear));
  P.g.position.set(0, lerp(-2.0, 0.6, appear), 0);
  // tres encuadres: aparición, órbita, acercamiento a la pantalla
  const k1 = smooth(CUE.camara - 0.3, CUE.camara + 0.6, t), k2 = ease(smooth(CUE.tambien - 0.2, CUE.tambien + 1.1, t));
  const pos = V(lerp(1.0, -1.4, k1), lerp(0.2, 0.8, k1), lerp(13.2, 11.8, k1)).lerp(V(-0.3, 0.6, 9.0), k2);
  const tgt = V(0, -0.15, 0).lerp(V(0, 0.15, 0), k2); pos.y -= lerp(0.0, 0.0, k2);
  look(camera, pos, tgt, 32, 0.02 * Math.sin(t * 0.6));
  F.frame.material.uniforms.uA.value = 1;
  return P.s;
}
function soloShot(t, mode) { // E4 / E6 / E8
  const O = S.solo; atmos(O, t);
  const e = O.e; e.u.uLogo.value = 0; e.u.uIrisGlow.value = 0;
  let yaw = 0, pitch = 0, blur = 0, pos, tgt, roll = 0, trailA = 0;
  if (mode === 'e4') {
    const lt = t - CUE.e4;
    // salto (16.47), giro rapidísimo (17.45), 700°/s (18.04), órbita (19.08)
    const sacc = smooth(CUE.saltan - 0.02, CUE.saltan + 0.06, t);
    const spin = t >= CUE.girar ? (t - CUE.girar) : 0;
    yaw = lerp(-0.35, 0.35, sacc) + (t >= CUE.girar ? 0.55 * Math.sin(spin * 9.0) : 0);
    const vel = t >= CUE.girar ? Math.abs(Math.cos(spin * 9.0)) * 0.55 * 9.0 : (smooth(CUE.saltan - 0.02, CUE.saltan + 0.06, t) * (1 - smooth(CUE.saltan + 0.06, CUE.saltan + 0.12, t))) * 6.0;
    blur = clamp(vel * 0.035, 0, 0.35) * Math.sign(Math.cos(spin * 9.0) || 1);
    trailA = clamp(vel / 5, 0, 1) * 0.9;
    const k = t < CUE.saltan ? 0 : t < CUE.girar ? 1 : t < CUE.segundo ? 2 : 3;
    if (k === 0) { pos = V(lerp(3.6, 2.8, lt / 1.1), 0.6, lerp(4.8, 4.2, lt / 1.1)); tgt = V(0, 0, 0); }
    else if (k === 1) { const u = (t - CUE.saltan) / 1.0; pos = V(lerp(-1.2, -0.6, u), 0.3, 5.0); tgt = V(0, 0, 0); roll = -0.05; }
    else if (k === 2) { const u = (t - CUE.girar) / 1.6; pos = V(lerp(0.4, 0.0, u), lerp(2.4, 2.0, u), lerp(4.6, 4.4, u)); tgt = V(0, -0.2, 0); }
    else { const u = (t - CUE.segundo) / 1.24; const a = lerp(0.6, 1.2, u); pos = V(Math.sin(a) * 4.6, 0.8, Math.cos(a) * 4.6); tgt = V(0, 0, 0); }
    { const f = 1.6; pos = tgt.clone().add(pos.clone().sub(tgt).multiplyScalar(f)); }
    pos.y -= 0.85; tgt.y -= 0.85; // el ojo queda arriba; la cifra debajo
    O.trail.rotation.set(Math.PI / 2, 0, 0); O.trail.material.uniforms.uA.value = trailA;
    O.trail.rotation.z = -yaw - 0.5;
  } else if (mode === 'e6') {
    // tres saltos por segundo mientras se cuenta
    const lt = t - CUE.e6; const step = Math.floor(lt * 3); const ph = lt * 3 - step;
    const targets = [-0.35, 0.3, -0.1, 0.38, -0.3, 0.15, 0.32, -0.36];
    const a0 = targets[step % 8], a1 = targets[(step + 1) % 8];
    yaw = lerp(a0, a1, smooth(0.0, 0.18, ph)); pitch = 0.08 * Math.sin(step * 1.7);
    blur = 0;
    const k = t < CUE.mas ? 0 : t < CUE.corte ? 1 : 2;
    if (k === 0) { const u = (t - CUE.e6) / 2.7; pos = V(lerp(-1.5, -0.8, u), 0.2, lerp(8.6, 8.0, u)); tgt = V(0, 0, 0); }
    else if (k === 1) { const u = (t - CUE.mas) / 2.8; pos = V(lerp(1.4, 2.2, u), -0.6, lerp(8.5, 8.0, u)); tgt = V(0, 0, 0); roll = 0.03; }
    else { const u = (t - CUE.corte) / 3.0; pos = V(lerp(-0.3, 0.3, u), 0.4, lerp(9.0, 8.3, u)); tgt = V(0, 0, 0); }
    { const f = 1.5; pos = tgt.clone().add(pos.clone().sub(tgt).multiplyScalar(f)); }
    pos.y -= 2.05; tgt.y -= 2.05; // ojo arriba, gráficos debajo
    O.trail.material.uniforms.uA.value = 0;
  } else { // e8: ojo pequeño, arriba, como "fuente" del esquema
    const u = (t - CUE.e8) / (CUE.e9 - CUE.e8);
    yaw = 0.25 * Math.sin(t * 1.1); pitch = -0.05;
    const a = lerp(-0.5, 0.5, u);
    pos = V(Math.sin(a) * 13.5, -2.25, Math.cos(a) * 13.5); tgt = V(0, -2.35, 0);
    O.trail.material.uniforms.uA.value = 0;
  }
  setGaze(e, yaw, pitch); e.u.uBlur.value = blur;
  look(camera, pos, tgt, 34, roll);
  return O.s;
}
function landShot(t) { // E5
  const Ld = S.land; Ld.sky.material.uniforms.uT.value = t;
  // panorámica: calma → corte limpio (bloquea) → calma → barrido borroso (verías / borroso)
  let yaw = 0.08 * Math.sin((t - CUE.e5) * 0.35) + (t - CUE.e5) * 0.03;
  let streak = 0;
  const sw = smooth(CUE.verias - 0.1, CUE.borroso + 0.45, t); // barrido largo
  yaw += lerp(0, 1.4, ease(sw));
  const vel = Math.max(0, Math.sin(Math.PI * clamp(sw))) ;
  streak = vel * 1.4;
  const pre = smooth(CUE.bloquea - 0.35, CUE.bloquea + 0.25, t) * (1 - smooth(CUE.bloquea + 0.25, CUE.bloquea + 0.5, t));
  yaw += lerp(0, 0.7, ease(smooth(CUE.bloquea - 0.35, CUE.bloquea + 0.5, t))) - 0.7 * smooth(CUE.sino - 0.4, CUE.sino, t);
  Ld.mat.uniforms.uStreak.value = streak;
  const fwd = (t - CUE.e5) * 0.5;
  look(camera, V(0, 0.5, 6 - fwd), V(Math.sin(yaw) * 10, -0.9, 6 - fwd - Math.cos(yaw) * 10), 40, 0);
  return { s: Ld.s, blurX: vel * 0.035 + pre * 0.0 };
}
function stripShot(t) { // E7a: los huecos y cómo el cerebro los tapa
  const St = S.strip; atmos(St, t);
  St.frames.forEach((m, i) => { // el fotograma de después de cada hueco se estira hacia atrás (arriba) hasta taparlo
    const s = i === 0 ? 0 : easeOut(smooth(CUE.tapa + (i - 1) * 0.14, CUE.tapa + 0.55 + (i - 1) * 0.14, t));
    const h = St.fh + St.gap * s; m.scale.set(St.fw, h, 1); m.position.y = m.userData.y + St.gap * s / 2;
    m.material.uniforms.uSt.value = 0; m.material.uniforms.uEdge.value = s > 0.01 && s < 0.99 ? 1 : 0;
  });
  const k = t < CUE.porque - 0.2 ? 0 : t < CUE.tapa - 0.3 ? 1 : 2;
  let pos, tgt, roll = 0, cy;
  if (k === 0) { const u = (t - CUE.e7) / 1.15; cy = lerp(0.2, -0.6, u); pos = V(-1.6, cy + 0.9, 7.2); roll = 0.10; }
  else if (k === 1) { const u = (t - CUE.porque + 0.2) / 3.25; cy = lerp(-1.6, -4.4, ease(u)); pos = V(1.5, cy + 0.6, 8.6); roll = -0.05; }
  else { const u = (t - CUE.tapa + 0.3) / 3.1; cy = lerp(-5.6, -8.6, u); pos = V(lerp(-0.8, 0.4, u), cy + 0.3, 9.0); roll = 0.03; }
  tgt = V(0, cy, 0);
  St.g.rotation.set(-0.12, 0.28, 0.0); St.g.position.set(0, 0, 0);
  pos.y -= 0.62; tgt.y -= 0.62; // la tira por encima de los subtítulos
  look(camera, pos, tgt, 34, roll);
  return St.s;
}
function clockShot(t) { // E7b
  const Ck = S.clock; atmos(Ck, t);
  const T0 = CUE.primer;
  const regular = (x) => (x < T0 ? 0 : Math.floor((x - T0) + 1e-6) + smooth(0, 0.06, (x - T0) % 1) * 0 ); // ticks regulares
  const tickR = (x) => { if (x < T0) return 0; const n = Math.floor(x - T0); const f = (x - T0) - n; return n + smooth(0.0, 0.07, f) * 0 + (f < 0.07 ? 0 : 0); };
  const ticksReal = (x) => (x < T0 ? 0 : Math.floor(x - T0 + 1));
  const ticksPerc = (x) => (x < T0 ? 0 : x < T0 + 1.75 ? 1 : 1 + Math.floor(x - T0 - 1.75 + 1));
  const ang = (n, x, start) => { // salto con pequeño rebote
    return n;
  };
  const real = t < T0 ? 0 : ticksReal(t) - 1, perc = t < T0 ? 0 : ticksPerc(t) - 1;
  Ck.bot.sec.rotation.z = -(real) * Math.PI / 30 - 0.0; Ck.top.sec.rotation.z = -(perc) * Math.PI / 30;
  // arco dorado: duración del primer segundo (alargado arriba)
  const arcTop = clamp((t - T0) / 1.75) * Math.PI / 30 * 0.98, arcBot = clamp((t - T0) / 1.0) * Math.PI / 30 * 0.98;
  Ck.top.arc.geometry.dispose(); Ck.top.arc.geometry = new THREE.RingGeometry(0.93, 0.99, 64, 1, Math.PI / 2 - arcTop, Math.max(0.001, arcTop));
  Ck.bot.arc.geometry.dispose(); Ck.bot.arc.geometry = new THREE.RingGeometry(0.93, 0.99, 64, 1, Math.PI / 2 - arcBot, Math.max(0.001, arcBot));
  Ck.top.arc.material.uniforms.uA.value = t < T0 + 1.75 ? 0.9 : 0.35; Ck.bot.arc.material.uniforms.uA.value = t < T0 + 1.0 ? 0.9 : 0.35;
  const lt = t - CUE.golpe;
  const settle = easeOut(smooth(CUE.golpe - 0.1, CUE.reloj + 0.2, t));
  const k = t < CUE.primer ? 0 : 1;
  let pos, tgt;
  if (k === 0) { pos = V(lerp(-9, 1.15, settle), lerp(2.0, 0.0, settle), lerp(9.0, 16.35, settle)); tgt = V(lerp(-3, 0, settle), 0.0, 0); }
  else { const u = (t - CUE.primer) / 3.4; const a = lerp(0.07, -0.07, u); pos = V(Math.sin(a) * 16.4, 0.0, Math.cos(a) * 16.4 - u * 0.6); tgt = V(0, 0.0, 0); }
  pos.x += 1.08; tgt.x += 1.08; pos.y -= 1.0; tgt.y -= 1.0;
  look(camera, pos, tgt, 34, 0);
  return Ck.s;
}

// ---------------------------------------------------------------- capas HTML
const op = (el, a) => { if (!el) return; el.style.opacity = clamp(a).toFixed(3); el.style.visibility = a <= 0.002 ? 'hidden' : 'visible'; };
const tr = (el, s) => { if (el) el.style.transform = s; };
function overlays(t) {
  // etiqueta E2
  op(L.lblVes, win(t, CUE.e2 + 0.3, CUE.e3 - 0.05, 0.2));
  // «?» dorado: grande en E3 → a la esquina, late hasta E8; se convierte en ✓
  const qIn = smooth(CUE.raro - 0.05, CUE.raro + 0.25, t), qCorner = ease(smooth(CUE.frontal + 0.2, CUE.movil + 0.5, t));
  const toCheck = smooth(CUE.ya - 0.05, CUE.ya + 0.25, t);
  const beat = 1 + 0.08 * Math.pow(Math.max(0, Math.sin((t - CUE.raro) * Math.PI * 1.4)), 6);
  const qx = lerp(540, 845, qCorner), qy = lerp(700, 350, qCorner), qs = lerp(1.5, 0.6, qCorner) * (qCorner > 0.99 ? beat : 1) * lerp(0.6, 1, easeOut(qIn));
  op(L.q, qIn * (1 - toCheck) * (t < CUE.e9 ? 1 : 0)); tr(L.q, `translate(${qx.toFixed(1)}px, ${qy.toFixed(1)}px) translate(-50%,-50%) scale(${qs.toFixed(3)})`);
  const ck = toCheck * (1 - smooth(CUE.e9 - 0.3, CUE.e9, t));
  op(L.check, ck); tr(L.check, `translate(${qx.toFixed(1)}px, ${qy.toFixed(1)}px) translate(-50%,-50%) scale(${(0.62 * lerp(1.4, 1, easeOut(toCheck))).toFixed(3)})`);
  // E4: 700°/s
  const n7 = smooth(CUE.n700 - 0.04, CUE.n700 + 0.12, t) * (1 - smooth(CUE.e5 - 0.25, CUE.e5, t));
  op(L.n700, n7); tr(L.n700, `scale(${lerp(1.25, 1, easeOut(smooth(CUE.n700 - 0.04, CUE.n700 + 0.3, t))).toFixed(3)})`);
  // E5: corte limpio y etiquetas
  const cut = t >= CUE.bloquea && t < CUE.sino + 0.35 ? 1 : 0;
  op(L.cut, cut);
  const lineW = cut ? easeOut(smooth(CUE.bloquea, CUE.bloquea + 0.35, t)) : 0; tr(L.cutLine, `scaleX(${lineW.toFixed(3)})`);
  op(L.lblCerebro, cut * smooth(CUE.bloquea + 0.15, CUE.bloquea + 0.4, t));
  op(L.lblVerias, win(t, CUE.verias - 0.1, CUE.e6 - 0.05, 0.2));
  // E6: contadores y líneas de tiempo
  const c3 = win(t, CUE.tres - 0.05, CUE.corte - 0.1, 0.15);
  op(L.cnt3, c3); tr(L.cnt3, `scale(${lerp(1.2, 1, easeOut(smooth(CUE.tres - 0.05, CUE.tres + 0.25, t))).toFixed(3)})`);
  const pulse3 = (t - CUE.tres) * 3; L.dots3.forEach((d, i) => { const on = t >= CUE.tres && Math.floor(pulse3) % 3 === i; d.style.background = on ? '#E7A94B' : 'rgba(233,238,244,.18)'; });
  const c100 = win(t, CUE.cienmil - 0.05, CUE.corte - 0.1, 0.15);
  op(L.cnt100, c100);
  const cnt = Math.round(100000 * easeOut(smooth(CUE.cienmil, CUE.dia + 0.2, t)));
  L.num100.textContent = cnt.toLocaleString('es-ES').replace(/\s/g, '.') + (cnt >= 100000 ? '+' : '');
  const tl6 = smooth(CUE.corte - 0.05, CUE.corte + 0.25, t) * (1 - smooth(CUE.e7 - 0.25, CUE.e7, t));
  op(L.tl6, tl6);
  { // el corte de la visión empieza un instante antes que el movimiento
    const p = clamp((t - CUE.corte - 0.2) / 1.6); const X0 = 60, X1 = 740; const xNow = X0 + (X1 - X0) * p;
    const cutStart = X0 + (X1 - X0) * 0.42, moveStart = X0 + (X1 - X0) * 0.52, end = X0 + (X1 - X0) * 0.70;
    L.tlEye.setAttribute('d', pathEye(X0, Math.min(xNow, X1), moveStart, end));
    L.tlVis.setAttribute('d', pathVis(X0, Math.min(xNow, X1), cutStart, end));
    const br = smooth(CUE.antes - 0.05, CUE.antes + 0.3, t);
    op(L.brk, br); L.brk.setAttribute('transform', `translate(${cutStart.toFixed(1)} 0)`); L.brkW.setAttribute('width', (moveStart - cutStart).toFixed(1));
  }
  // E7: etiquetas del reloj
  const ck7 = smooth(CUE.reloj - 0.1, CUE.reloj + 0.2, t) * (1 - smooth(CUE.e8 - 0.25, CUE.e8, t));
  op(L.lblPerc, ck7); op(L.lblReal, ck7);
  op(L.lblHueco, win(t, CUE.huecos - 0.05, CUE.tapa + 0.2, 0.2));
  op(L.lblTapa, win(t, CUE.tapa - 0.05, CUE.poreso - 0.1, 0.2));
  // E8: esquema ojo → sensor → procesado → pantalla
  const s8 = t >= CUE.e8 - 0.05 && t < CUE.e9 ? 1 : 0;
  op(L.schema, s8 * smooth(CUE.e8 - 0.05, CUE.e8 + 0.3, t) * (1 - smooth(CUE.e9 - 0.3, CUE.e9, t)));
  const nodes = [CUE.e8 + 0.1, CUE.muestra, CUE.imagen + 0.15, CUE.retraso - 0.25];
  L.nodes.forEach((n, i) => { const a = smooth(nodes[i] - 0.05, nodes[i] + 0.25, t); n.style.opacity = a.toFixed(3); n.setAttribute('transform', n.dataset.base + ` scale(${lerp(0.7, 1, easeOut(a)).toFixed(3)})`); });
  L.links.forEach((l, i) => { const a = smooth(nodes[i + 1] - 0.3, nodes[i + 1], t); l.style.strokeDashoffset = (l._len * (1 - a)).toFixed(1); });
  const pulseU = ((t - CUE.retraso) / 1.1) % 1; L.pulse.style.opacity = (t > CUE.retraso && t < CUE.e9 - 0.3 ? 1 : 0).toFixed(0);
  if (L.pathAll) { const pt = L.pathAll.getPointAtLength(L.pathAll._len * clamp(pulseU < 0 ? 0 : pulseU)); L.pulse.setAttribute('cx', pt.x.toFixed(1)); L.pulse.setAttribute('cy', pt.y.toFixed(1)); }
  const dl = smooth(CUE.retraso - 0.05, CUE.retraso + 0.25, t); L.delay.style.opacity = dl.toFixed(3); L.delayHand.setAttribute('transform', `rotate(${((t - CUE.retraso) * 160).toFixed(1)})`);
  const tl8 = smooth(CUE.cuando - 0.05, CUE.cuando + 0.25, t); op(L.tl8, tl8 * (1 - smooth(CUE.e9 - 0.3, CUE.e9, t)));
  { const p = clamp((t - CUE.cuando - 0.1) / 3.2); const X0 = 60, X1 = 740, xNow = X0 + (X1 - X0) * p;
    const cutA = X0 + 0.10 * (X1 - X0), cutB = X0 + 0.55 * (X1 - X0), imgA = X0 + 0.62 * (X1 - X0);
    L.bCut.setAttribute('x', cutA.toFixed(1)); L.bCut.setAttribute('width', Math.max(0, Math.min(xNow, cutB) - cutA).toFixed(1));
    L.bImg.setAttribute('x', imgA.toFixed(1)); L.bImg.setAttribute('width', Math.max(0, Math.min(xNow, X1) - imgA).toFixed(1));
    L.tlHead.setAttribute('transform', `translate(${xNow.toFixed(1)} 0)`); }
  // E9: tres iconos
  op(L.prueba, win(t, CUE.e9 - 0.05, CUE.e10 - 0.05, 0.2));
  [CUE.espejo2, CUE.camara2, CUE.reloj2].forEach((c, i) => { const a = smooth(c - 0.05, c + 0.2, t) * (1 - smooth(CUE.e10 - 0.25, CUE.e10, t)); op(L.ic[i], a); tr(L.ic[i], `translateY(${(20 * (1 - easeOut(a))).toFixed(1)}px) scale(${lerp(0.8, 1, easeOut(a)).toFixed(3)})`); L.ic[i].querySelectorAll('path,rect,circle,line').forEach((p) => { if (!p._len) p._len = p.getTotalLength ? p.getTotalLength() : 100; p.style.strokeDasharray = p._len; p.style.strokeDashoffset = (p._len * (1 - smooth(c - 0.05, c + 0.45, t))).toFixed(1); }); });
  // E10: logotipo desde el iris
  const lg = smooth(CUE.e10 + 0.55, CUE.e10 + 1.0, t) * (1 - smooth(CUE.end - 0.5, CUE.end - 0.2, t));
  op(L.logo, lg); tr(L.logo, `scale(${lerp(0.9, 1, easeOut(smooth(CUE.e10 + 0.55, CUE.e10 + 1.4, t))).toFixed(3)})`);
  op(L.slogan, smooth(CUE.e10 + 0.75, CUE.e10 + 1.2, t) * (1 - smooth(CUE.end - 0.5, CUE.end - 0.2, t)));
}
function pathEye(x0, xn, ms, me) { // línea "movimiento del ojo": plana, salto entre ms y me
  const y0 = 0, y1 = -46; let d = `M${x0},${y0}`; const pts = [[ms, y0], [lerp(ms, me, 0.35), y1 * 0.8], [me, y1], [740, y1]];
  for (const [x, y] of pts) { if (xn <= x) { const px = pts.indexOf(pts.find((p) => p[0] === x)); d += ` L${xn},${y}`; return d; } d += ` L${x},${y}`; }
  return d;
}
function pathVis(x0, xn, cs, ce) { // línea "visión": se corta entre cs y ce
  let d = `M${x0},0`; if (xn <= cs) return d + ` L${xn},0`; d += ` L${cs},0`; if (xn <= ce) return d; return d + ` M${ce},0 L${xn},0`;
}

// ---------------------------------------------------------------- render por tiempo
export function renderAt(t) {
  t = clamp(t, 0, CUE.end - 1e-4);
  let scene, blur = new THREE.Vector2(), fade = 0, flash = 0;
  if (t < CUE.e3) scene = faceShot(t);
  else if (t < CUE.e4) scene = phoneShot(t);
  else if (t < CUE.e5) scene = soloShot(t, 'e4');
  else if (t < CUE.e6) { const r = landShot(t); scene = r.s; blur.set(r.blurX, 0); }
  else if (t < CUE.e7) scene = soloShot(t, 'e6');
  else if (t < CUE.golpe + 0.08) scene = stripShot(t);
  else if (t < CUE.e8) scene = clockShot(t);
  else if (t < CUE.e9) scene = soloShot(t, 'e8');
  else scene = faceShot(t);
  // barrido de cámara hacia el reloj
  const wp = smooth(CUE.golpe - 0.35, CUE.golpe + 0.08, t) * (1 - smooth(CUE.golpe + 0.08, CUE.golpe + 0.45, t));
  if (wp > 0) blur.set(wp * 0.09, 0);
  // transiciones limpias: breve inmersión en azul noche en los cortes de escena
  for (const c of [CUE.e3, CUE.e4, CUE.e5, CUE.e6, CUE.e7, CUE.e8, CUE.e9]) { const d = Math.abs(t - c); if (d < 0.16) fade = Math.max(fade, 1 - d / 0.16); }
  fade *= 0.85;
  // E10: el iris se convierte en luz y en el logotipo; al final vuelve el ojo como en el primer fotograma
  if (t >= CUE.e10) {
    const lg = smooth(CUE.e10 + 0.4, CUE.e10 + 0.9, t) * (1 - smooth(CUE.end - 0.5, CUE.end - 0.15, t));
    S.face.eyes.forEach((e) => { e.u.uLogo.value = lg; e.u.uIrisGlow.value = lg * 0.8; });
    flash = Math.exp(-Math.abs(t - (CUE.e10 + 0.85)) * 5) * 0.9 * smooth(CUE.e10 + 0.4, CUE.e10 + 0.85, t);
    S.face.mask.material.uniforms.uOp.value = 1;
  }
  renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
  const u = post.material.uniforms; u.uF.value = Math.floor(t * 30); u.uBlur.value.copy(blur); u.uFade.value = fade; u.uFlash.value = flash;
  renderer.render(postScene, postCam);
  overlays(t);
}

export async function build(canvas, layers) {
  L = layers;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  camera = new THREE.PerspectiveCamera(32, W / H, 0.05, 600);
  buildFace(); buildSolo(); buildPhone(); buildLand(); buildStrip(); buildClock(); buildPost();
  for (const k of ['face', 'solo', 'phone', 'land', 'strip', 'clock']) await renderer.compileAsync(S[k].s, camera);
  L.links.forEach((l) => { l._len = l.getTotalLength(); l.style.strokeDasharray = l._len; });
  if (L.pathAll) L.pathAll._len = L.pathAll.getTotalLength();
  [0.1, 6, 12, 16, 22, 28, 38, 46, 52, 60, 65].forEach((x) => renderAt(x));
  renderAt(0);
}
