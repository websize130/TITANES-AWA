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


// ---------------------------------------------------------------- partículas suaves
export const PTS_VERT = /* glsl */ `
uniform float uSize, uTime; attribute float aSeed; varying float vA; uniform float uRise, uSpan, uH0;
void main(){
  vec3 p=position;
  float ph=fract(aSeed+uTime*uRise/uSpan);
  p.y=uH0+ph*uSpan; vA=sin(ph*3.14159);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_PointSize=uSize*(0.6+aSeed)*(300.0/max(-mv.z,0.01));
  gl_Position=projectionMatrix*mv;
}`;
export const PTS_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uOpacity; varying float vA;
void main(){ vec2 c=gl_PointCoord-0.5; float r=length(c); if(r>0.5) discard; float a=smoothstep(0.5,0.0,r); gl_FragColor=vec4(uColor,a*a*vA*uOpacity); }`;


// ---------------------------------------------------------------- cielo andino: degradado noche/día/alba, estrellas, Vía Láctea y luna
export const SKYFN = /* glsl */ `
uniform vec3 uSunDir; uniform float uDay, uDawn;
vec3 skyCol(vec3 dir){
  float y=dir.y;
  vec3 nTop=vec3(0.030,0.052,0.098), nHor=vec3(0.082,0.150,0.235);
  vec3 dTop=mix(vec3(0.082,0.169,0.259),vec3(0.125,0.784,0.91),0.55), dHor=mix(vec3(0.125,0.784,0.91),vec3(0.914,0.933,0.957),0.65);
  vec3 top=mix(nTop,dTop,uDay), hor=mix(nHor,dHor,uDay);
  vec3 c=mix(hor,top,smoothstep(-0.02,0.5,y));
  vec3 S=normalize(uSunDir); float s=max(dot(dir,S),0.0);
  vec3 G=vec3(0.906,0.663,0.294);
  float low=1.0-smoothstep(0.0,0.30,y);
  c=mix(c,G*0.85+vec3(0.06,0.03,0.0),uDawn*low*(0.25+0.75*pow(s,1.2)));
  c+=G*(pow(s,6.0)*0.5+pow(s,60.0)*0.8)*uDawn;
  c+=vec3(1.0,0.95,0.85)*pow(s,300.0)*1.5*uDay;
  if(y<0.0) c=mix(c,hor*0.55,smoothstep(0.0,-0.2,y));
  return c;
}`;
export const SKY_VERT = /* glsl */ `varying vec3 vD; void main(){ vD=normalize(position); vec4 wp=modelMatrix*vec4(position,1.0); gl_Position=projectionMatrix*viewMatrix*wp; gl_Position.z=gl_Position.w*0.99999; }`;
export const SKY_FRAG = NOISE + SKYFN + /* glsl */ `
uniform vec3 uMoonDir; uniform float uStars, uTime, uMoon; varying vec3 vD;
float h13(vec3 p){ p=fract(p*0.1031); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
void main(){
  vec3 d=normalize(vD); vec3 c=skyCol(d);
  float above=smoothstep(-0.02,0.06,d.y);
  // estrellas en una rejilla 3D sobre la esfera
  vec3 q=d*260.0; vec3 cell=floor(q); vec3 f=fract(q)-0.5;
  float hs=h13(cell); vec3 off=vec3(h13(cell+7.1),h13(cell+3.7),h13(cell+1.3))-0.5;
  float st=step(0.955,hs)*smoothstep(0.30,0.0,length(f-off*0.5));
  float mag=pow(fract(hs*91.7),3.0);
  float tw=0.7+0.3*sin(uTime*(2.0+hs*5.0)+hs*40.0);
  // Vía Láctea: banda difusa con polvo oscuro
  vec3 gp=normalize(vec3(0.55,0.62,-0.56)); float band=exp(-pow(dot(d,gp)/0.20,2.0));
  float mw=band*(0.55+0.45*fbm(d*5.0))*(1.0-0.6*smoothstep(0.2,0.6,fbm(d*11.0+3.0))*band);
  c+=mix(vec3(0.20,0.30,0.42),ICE*0.5,0.4)*mw*0.30*uStars*above;
  float dense=1.0+2.5*band;
  c+=mix(ICE,mix(CYAN,GOLD,step(0.5,fract(hs*13.0))),0.18)*st*(0.35+1.6*mag)*tw*uStars*above*min(dense,2.4);
  // luna
  float m=dot(d,normalize(uMoonDir));
  float disc=smoothstep(0.99955,0.99975,m);
  float tex=0.82+0.18*fbm(d*900.0);
  c=mix(c,ICE*tex*1.05,disc*uMoon);
  c+=vec3(0.55,0.66,0.80)*(pow(max(m,0.0),900.0)*0.35+pow(max(m,0.0),60.0)*0.06)*uMoon;
  gl_FragColor=vec4(c,1.0);
}`;

// ---------------------------------------------------------------- montañas (malla polar en metros): roca, puna, nieve, niebla baja
export const MOUNT_VERT = /* glsl */ `varying vec3 vW, vN; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normal; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const MOUNT_FRAG = NOISE + SKYFN + /* glsl */ `
uniform vec3 uKey, uKeyCol; uniform float uAmb, uFog, uLowFog, uSnow, uFrost, uTime, uFogY; varying vec3 vW, vN;
void main(){
  vec3 n=normalize(vN); float dist=length(cameraPosition-vW);
  float dn=fbm3(vW*0.004)+0.25*fbm3(vW*0.03);
  float slope=n.y;
  vec3 rock=mix(DEEP*0.55,mix(NIGHT,ICE,0.18)*0.6,0.5+0.5*dn);
  vec3 grass=mix(GOLD*0.32,DEEP*0.6,0.45+0.3*dn);
  float gm=smoothstep(0.75,0.92,slope)*(1.0-smoothstep(200.0,700.0,vW.y+dn*150.0));
  vec3 alb=mix(rock,grass,gm);
  float sn=smoothstep(uSnow-120.0,uSnow+80.0,vW.y+dn*260.0)*smoothstep(0.42,0.7,slope+dn*0.15);
  alb=mix(alb,ICE*0.92,sn);
  float fr=uFrost*smoothstep(0.45,0.8,fbm3(vW*0.6)*0.5+0.5)*smoothstep(0.6,0.9,slope)*(1.0-smoothstep(20.0,60.0,dist));
  alb=mix(alb,ICE*0.5,fr*0.35);
  vec3 K=normalize(uKey); float dif=max(dot(n,K),0.0);
  vec3 amb=mix(vec3(0.10,0.15,0.24),vec3(0.24,0.33,0.46),n.y*0.5+0.5)*uAmb;
  vec3 c=alb*(amb+uKeyCol*dif*1.1);
  c+=ICE*sn*pow(dif,6.0)*0.12*length(uKeyCol);
  vec3 V=normalize(vW-cameraPosition);
  float f=1.0-exp(-dist*uFog);
  vec3 fogc=skyCol(normalize(vec3(V.x,max(V.y,0.02),V.z)));
  c=mix(c,fogc,f);
  // niebla baja en los valles
  float lf=uLowFog*smoothstep(uFogY+60.0,uFogY-260.0,vW.y+60.0*snoise(vec3(vW.xz*0.0016,uTime*0.03)))*smoothstep(200.0,1500.0,dist);
  c=mix(c,mix(fogc,ICE*0.55*length(uKeyCol)+fogc*0.6,0.5),lf*0.85);
  gl_FragColor=vec4(c,1.0);
}`;

// ---------------------------------------------------------------- colibrí: plumaje iridiscente, visión térmica y escarcha
export const BIRD_VERT = /* glsl */ `
varying vec3 vN, vW, vL, vLN; uniform float uPuff;
void main(){ vL=position; vLN=normal; vec3 p=position+normal*uPuff; vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
export const BIRD_FRAG = NOISE + /* glsl */ `
uniform vec3 uBase, uKey, uKeyCol; uniform float uIrid, uThermal, uTemp, uFrost, uGlow, uFeather, uRim, uAmb, uTime, uScal, uBelly, uSpec, uDawn; uniform float uHeart;
varying vec3 vN, vW, vL, vLN;
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float scal(vec2 x){ vec2 n=floor(x), f=fract(x); float md=8.0; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 r=g+h2(n+g)-f; md=min(md,dot(r,r)); } return sqrt(md); }
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  vec3 V=normalize(cameraPosition-vW); float ndv=max(dot(n,V),0.0);
  vec3 K=normalize(uKey);
  float sc=scal(vec2(atan(vL.x,vL.z)*uScal*0.5, vL.y*uScal));
  float fe=mix(1.0,0.70+0.30*smoothstep(0.1,0.8,sc),uFeather);
  float belly=uBelly*smoothstep(0.15,0.75,vLN.z)*smoothstep(4.2,2.6,vL.y);
  float a=pow(1.0-ndv,1.5);
  float shimmer=0.5+0.5*sin(dot(n,vec3(3.0,5.0,2.0))*3.0+vL.y*1.7);
  vec3 irid=mix(mix(CYAN,GOLD,0.5)*0.9,mix(CYAN,GOLD,0.18),smoothstep(0.1,0.7,a*0.7+shimmer*0.45));
  irid=mix(irid,GOLD,smoothstep(0.78,1.0,a)*0.55);
  float dif=max(dot(n,K),0.0); float wrap=max(dot(n,K)*0.6+0.4,0.0);
  vec3 H=normalize(K+V); float sp=pow(max(dot(n,H),0.0),60.0);
  vec3 base=uBase*fe;
  base=mix(base,mix(ICE,DEEP,0.42)*(0.8+0.35*step(0.62,sc))*fe,belly);
  vec3 c=base*(uAmb*mix(vec3(0.10,0.14,0.22),vec3(0.24,0.32,0.45),n.y*0.5+0.5)+uKeyCol*wrap*0.9);
  c+=irid*uIrid*(1.0-belly)*(0.18+0.95*dif)*(0.40+0.60*a)*fe*length(uKeyCol)*0.7;
  c+=mix(uKeyCol,ICE,0.3)*sp*uSpec;
  c+=CYAN*uRim*pow(1.0-ndv,3.0)*(1.0-uDawn*0.6)+GOLD*uRim*uDawn*pow(1.0-ndv,3.0)*0.8;
  // escarcha: cristales finos en las puntas de las plumas y cara superior
  float fr=snoise(vL*26.0)*0.5+0.5; float up=smoothstep(-0.2,0.8,n.y); float edge=pow(1.0-ndv,1.5);
  float fm=uFrost*smoothstep(0.62,0.9,fr*0.55+0.35*up*edge+0.3*(1.0-sc)+0.25*edge);
  c=mix(c,ICE*(0.40+0.45*wrap)*(0.55+0.45*length(uKeyCol)),fm*0.65);
  c+=ICE*0.07*uFrost*edge;
  float sk=step(0.990,fract(sin(dot(floor(vL*70.0),vec3(12.9898,78.233,37.719)))*43758.5453));
  c+=ICE*sk*uFrost*(0.55+0.45*sin(uTime*5.0+vL.x*60.0+vL.y*30.0))*0.9;
  // latido: brillo cian bajo el plumaje del pecho
  float hd=length((vL-vec3(0.0,1.9,0.75))*vec3(1.0,0.8,1.4)); c+=CYAN*uHeart*(exp(-hd*hd/0.35)*1.1+exp(-hd*hd/1.6)*0.25);
  // visión térmica: dorado (caliente) -> cian (frío)
  float core=pow(ndv,1.6); float lv=clamp((0.15+0.6*core+0.25*smoothstep(-0.2,0.6,vLN.z)*core+0.2*smoothstep(3.0,4.4,vL.y)*core)*uGlow,0.0,1.0);
  vec3 th=uTemp<0.5?mix(CYAN,ICE*0.7,uTemp*2.0):mix(ICE*0.7,GOLD,uTemp*2.0-1.0);
  vec3 tc=mix(mix(NIGHT,DEEP,0.8),th*0.8,smoothstep(0.05,0.6,lv)); tc=mix(tc,mix(th,ICE,0.45),smoothstep(0.78,1.0,lv));
  tc*=0.55+0.45*uGlow;
  c=mix(c,tc,uThermal); c+=CYAN*uHeart*uThermal*exp(-hd*hd/0.5)*0.6;
  gl_FragColor=vec4(c,1.0);
}`;

// rama, piedra, flor, báscula y moneda: superficie con relieve de ruido, escarcha y luz principal
export const SOLID_VERT = BIRD_VERT;
export const SOLID_FRAG = NOISE + /* glsl */ `
uniform vec3 uBase, uKey, uKeyCol; uniform float uFrost, uTime, uAmb, uRim, uThermal, uBark, uMetal, uDawn, uEmis;
varying vec3 vN, vW, vL, vLN;
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 V=normalize(cameraPosition-vW); vec3 K=normalize(uKey);
  float nn=fbm3(vec3(vL.x*0.9,vL.y*5.0,vL.z*5.0))*uBark+fbm3(vL*2.2)*(1.0-uBark);
  vec3 b=uBase*(0.75+0.45*nn);
  float dif=max(dot(n,K),0.0);
  vec3 c=b*(uAmb*mix(vec3(0.09,0.12,0.19),vec3(0.22,0.29,0.40),n.y*0.5+0.5)+uKeyCol*dif);
  vec3 H=normalize(K+V); c+=mix(uKeyCol,uBase,uMetal*0.6)*pow(max(dot(n,H),0.0),mix(14.0,90.0,uMetal))*mix(0.06,1.4,uMetal);
  c+=uBase*uMetal*0.25*pow(1.0-max(dot(n,V),0.0),2.0);
  c+=(CYAN*(1.0-uDawn)+GOLD*uDawn)*uRim*pow(1.0-max(dot(n,V),0.0),3.0);
  c+=uBase*uEmis;
  float fr=snoise(vL*14.0)*0.5+0.5; float fm=uFrost*smoothstep(0.5,0.85,fr*0.75+0.4*n.y);
  c=mix(c,ICE*(0.45+0.55*dif)*(0.55+0.5*length(uKeyCol)),fm*0.75);
  float sk=step(0.988,fract(sin(dot(floor(vL*60.0),vec3(12.9898,78.233,37.719)))*43758.5453));
  c+=ICE*sk*uFrost*0.7;
  c=mix(c,mix(NIGHT,DEEP,0.6)*(0.6+0.4*dif),uThermal*0.85);
  gl_FragColor=vec4(c,1.0);
}`;

// alas en vuelo: abanico translúcido (desenfoque de movimiento)
export const FAN_FRAG = /* glsl */ `
uniform float uOpacity, uTime; uniform vec3 uCol; varying vec2 vUv;
void main(){ float r=vUv.y; float a=vUv.x; float edge=smoothstep(0.0,0.18,a)*smoothstep(1.0,0.82,a);
  float streak=0.65+0.35*sin(a*40.0+uTime*60.0);
  float al=uOpacity*edge*smoothstep(1.0,0.75,r)*smoothstep(0.0,0.25,r)*streak*(0.35+0.65*pow(abs(a-0.5)*2.0,2.0));
  gl_FragColor=vec4(uCol,al); }`;
export const FAN_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

// desenfoque del fondo (profundidad de campo)
export const QUAD_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
export const BLUR_FRAG = /* glsl */ `
uniform sampler2D tSrc; uniform vec2 uRes; uniform float uBlur; varying vec2 vUv;
void main(){
  vec3 c=vec3(0.0); float w=0.0;
  for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++){ vec2 o=vec2(float(i),float(j)); float k=exp(-dot(o,o)/9.0); c+=texture2D(tSrc,vUv+o*uBlur/uRes).rgb*k; w+=k; }
  gl_FragColor=vec4(c/w,1.0);
}`;

// globo atlántico: América en cian (barrido norte→sur), resto de tierras gris azulado
export const GLOBE_VERT = /* glsl */ `varying vec3 vP, vN, vW; void main(){ vP=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const GLOBE_FRAG = NOISE + /* glsl */ `
uniform sampler2D tLand; uniform float uTime, uAmer, uSpain, uSweep; uniform vec3 uKey; varying vec3 vP, vN, vW;
void main(){
  vec3 p=normalize(vP); vec2 ll=vec2(degrees(atan(p.x,p.z)),degrees(asin(clamp(p.y,-1.0,1.0))));
  vec2 uv=vec2((ll.x+180.0)/360.0,(90.0-ll.y)/180.0); vec2 px=vec2(1.5/2048.0,1.5/1024.0);
  vec3 m=texture2D(tLand,uv).rgb;
  float e=abs(texture2D(tLand,uv+vec2(px.x,0.0)).r-texture2D(tLand,uv-vec2(px.x,0.0)).r)+abs(texture2D(tLand,uv+vec2(0.0,px.y)).r-texture2D(tLand,uv-vec2(0.0,px.y)).r);
  vec3 n=normalize(vN); vec3 V=normalize(cameraPosition-vW); float ndv=max(dot(n,V),0.0);
  float dif=0.45+0.55*max(dot(n,normalize(uKey)),0.0);
  vec3 sea=mix(NIGHT,DEEP,0.45+0.35*ndv+0.12*fbm3(p*6.0));
  vec2 g=abs(fract(ll/15.0+0.5)-0.5)*15.0; float grat=(1.0-smoothstep(0.0,0.18,min(g.x,g.y)))*0.07;
  vec3 c=sea*dif+CYAN*grat*ndv;
  vec3 other=mix(DEEP,ICE,0.30)*(0.80+0.20*fbm3(p*14.0))*dif;
  c=mix(c,other,m.g);
  float ua=uAmer*smoothstep(uSweep-5.0,uSweep+1.0,ll.y);
  vec3 lit=mix(CYAN*0.85,mix(CYAN,ICE,0.4),0.5+0.5*fbm3(vec3(p*9.0)+uTime*0.08))*(0.75+0.35*dif);
  c=mix(c,mix(other,lit,ua),m.r);
  c+=CYAN*min(e,1.0)*1.3*ua;
  float sp=smoothstep(5.0,3.2,length((ll-vec2(-3.7,40.2))*vec2(0.8,1.0)))*m.g;
  c=mix(c,mix(DEEP,ICE,0.55)*dif,sp*uSpain);
  c+=CYAN*pow(1.0-ndv,2.5)*0.55;
  gl_FragColor=vec4(c,1.0);
}`;
export const SPARK_VERT = /* glsl */ `
uniform float uTime, uSize, uSweep; attribute float aSeed, aLat; varying float vA;
void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); float ph=fract(aSeed*7.3+uTime*(0.25+aSeed*0.4)); vA=pow(sin(ph*3.14159),3.0)*smoothstep(uSweep-2.0,uSweep+2.0,aLat);
  gl_PointSize=uSize*(0.5+aSeed)*(0.6+0.8*vA); gl_Position=projectionMatrix*mv; }`;
export const SPARK_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uOpacity; varying float vA;
void main(){ vec2 c=gl_PointCoord-0.5; float r=length(c); float star=max(smoothstep(0.08,0.0,abs(c.x))*smoothstep(0.5,0.0,abs(c.y)),smoothstep(0.08,0.0,abs(c.y))*smoothstep(0.5,0.0,abs(c.x)));
  float a=max(smoothstep(0.5,0.0,r)*0.6,star)*vA*uOpacity; gl_FragColor=vec4(uColor,a); }`;
