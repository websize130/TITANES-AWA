// Ruido 3D (simplex de Ashima, dominio público/MIT) y fbm para los shaders procedurales.
export const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*snoise(p);p*=2.03;a*=0.5;}return s;}
float fbm3(vec3 p){float a=0.5,s=0.0;for(int i=0;i<3;i++){s+=a*snoise(p);p*=2.07;a*=0.5;}return s;}
vec3 rotY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
const vec3 NIGHT=vec3(0.043,0.071,0.125);
const vec3 DEEP=vec3(0.082,0.169,0.259);
const vec3 CYAN=vec3(0.125,0.784,0.910);
const vec3 GOLD=vec3(0.906,0.663,0.294);
const vec3 ICE=vec3(0.914,0.933,0.957);
`;

export const SURF_VERT = /* glsl */ `
varying vec3 vP; varying vec3 vNw; varying vec3 vWp;
void main(){
  vP = position;
  vNw = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0); vWp = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const EARTH_FRAG = NOISE + /* glsl */ `
uniform vec3 uSun; uniform float uYoung; uniform float uTime; uniform float uCloud; uniform float uLight; uniform float uCity;
varying vec3 vP; varying vec3 vNw; varying vec3 vWp;
void main(){
  vec3 p = normalize(vP);
  float n2 = fbm3(p*5.0 + 7.0);
  float n = fbm(p*1.55 + vec3(3.1,1.7,0.4)) + 0.13*n2;
  float th = mix(0.05, 0.2, uYoung);
  float land = smoothstep(th, th + 0.025, n);
  float coast = smoothstep(th - 0.09, th, n) * (1.0 - land);
  vec3 ocean = mix(NIGHT*1.05, DEEP*1.35, 0.55 + 0.45*n2);
  ocean = mix(ocean, mix(DEEP, CYAN, 0.35), coast*0.55);
  vec3 landC = mix(DEEP*1.7, mix(DEEP, ICE, 0.42), smoothstep(-0.25, 0.45, n2));
  landC = mix(landC, GOLD*0.62, smoothstep(0.25, 0.65, n2)*0.32);
  float polar = smoothstep(0.80, 0.88, abs(p.y) + 0.07*n2) * (1.0 - uYoung);
  vec3 col = mix(ocean, landC, land);
  col = mix(col, ICE*0.92, polar);
  vec3 basalt = mix(NIGHT*1.3, DEEP*0.85, land*0.7 + 0.3*n2);
  col = mix(col, basalt, uYoung*0.9);
  vec3 pc = rotY(p, uCloud);
  float cl = smoothstep(0.12, 0.6, fbm(pc*2.4 + vec3(0.0,4.0,1.0)) + 0.3*fbm3(pc*8.0));
  cl *= mix(0.85, 0.12, uYoung);
  vec3 N = normalize(vNw); vec3 V = normalize(cameraPosition - vWp);
  float ndl = dot(N, uSun);
  float day = smoothstep(-0.10, 0.30, ndl);
  vec3 H = normalize(uSun + V);
  float spec = pow(max(dot(N, H), 0.0), 70.0) * (1.0 - land) * (1.0 - cl) * day;
  vec3 lit = col * (0.2 + 1.15*max(ndl, 0.0));
  lit = mix(lit, ICE*(0.16 + 1.0*max(ndl, 0.0)), cl*0.78);
  lit += spec * mix(GOLD, ICE, 0.45) * 0.85;
  vec3 dark = col*0.07 + NIGHT*0.25 + ICE*cl*0.025;
  float city = smoothstep(0.30, 0.62, fbm3(p*26.0)) * smoothstep(0.1, 0.5, fbm3(p*6.0 + 3.0) + 0.3) * land * (1.0 - polar) * (1.0 - uYoung);
  dark += GOLD * city * 0.45 * uCity * (1.0 - cl*0.85);
  float v = smoothstep(0.42, 0.62, fbm3(p*13.0 + 2.0)) * smoothstep(-0.1, 0.25, n);
  float flick = 0.75 + 0.25*sin(uTime*5.0 + p.x*37.0 + p.z*23.0);
  vec3 lava = GOLD * v * flick * uYoung * 1.6;
  vec3 c = mix(dark, lit*uLight, day) + lava*(1.0 - 0.7*day);
  c += GOLD * 0.045 * exp(-pow(ndl/0.06, 2.0)) * (1.0 - 0.5*uYoung);
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  c += CYAN * fr * 0.6 * (0.2 + 0.8*smoothstep(-0.35, 0.45, ndl));
  gl_FragColor = vec4(c, 1.0);
}`;

export const SHELL_VERT = /* glsl */ `
uniform vec3 uAxis; uniform float uBulge; uniform float uR;
varying vec3 vNw; varying vec3 vWp; varying float vB;
void main(){
  vec3 n = normalize(position);
  float d = dot(n, uAxis);
  float b = pow(abs(d), 7.0);
  vB = b;
  vec3 pos = n * uR * (1.0 + uBulge * b);
  vNw = normalize(mat3(modelMatrix) * n);
  vec4 wp = modelMatrix * vec4(pos, 1.0); vWp = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const SHELL_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uAlpha; uniform float uFill; uniform vec3 uSun; uniform float uPow;
varying vec3 vNw; varying vec3 vWp; varying float vB;
void main(){
  vec3 N = normalize(vNw); vec3 V = normalize(cameraPosition - vWp);
  float f = pow(1.0 - abs(dot(N, V)), uPow);
  float day = 0.6 + 0.4*smoothstep(-0.4, 0.5, dot(N, uSun));
  float a = (f*uAlpha + uFill*(0.35 + vB)) * day;
  gl_FragColor = vec4(uColor * a, a);
}`;

export const SUN_FRAG = NOISE + /* glsl */ `
uniform float uTime;
varying vec3 vP; varying vec3 vNw; varying vec3 vWp;
void main(){
  vec3 p = normalize(vP);
  vec3 N = normalize(vNw); vec3 V = normalize(cameraPosition - vWp);
  float mu = max(dot(N, V), 0.0);
  float g = fbm3(p*7.0 + vec3(0.0, uTime*0.15, 0.0));
  vec3 core = vec3(1.0, 0.96, 0.86);
  vec3 c = mix(GOLD*1.05, core, pow(mu, 0.55));
  c *= 0.9 + 0.22*g;
  gl_FragColor = vec4(c, 1.0);
}`;

export const MOON_FRAG = NOISE + /* glsl */ `
uniform vec3 uSun; uniform vec4 uCr[22];
varying vec3 vP; varying vec3 vNw; varying vec3 vWp;
void main(){
  vec3 p = normalize(vP);
  float m = fbm(p*2.2 + 11.0);
  vec3 base = mix(vec3(0.50,0.54,0.60), vec3(0.74,0.77,0.82), smoothstep(-0.4, 0.4, m));
  base *= 0.9 + 0.12*fbm3(p*14.0);
  float shade = 0.0;
  for (int i = 0; i < 22; i++) {
    float d = acos(clamp(dot(p, uCr[i].xyz), -1.0, 1.0)) / uCr[i].w;
    shade += -0.22*smoothstep(1.0, 0.65, d) + 0.16*smoothstep(0.75, 1.0, d)*smoothstep(1.25, 1.0, d);
  }
  base *= 1.0 + shade;
  vec3 N = normalize(vNw); vec3 V = normalize(cameraPosition - vWp);
  float ndl = dot(N, uSun);
  vec3 c = base * (0.04 + 1.05*smoothstep(-0.05, 0.6, ndl));
  float fr = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  c += vec3(0.55,0.62,0.72) * fr * 0.25 * smoothstep(-0.2, 0.4, ndl);
  gl_FragColor = vec4(c, 1.0);
}`;
