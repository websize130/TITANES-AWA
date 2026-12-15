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


// ---------------------------------------------------------------- terreno + agua (heightfield en textura)
// tH: r = altura (km), g = distancia al eje del canal (km, solo Gibraltar), b = máscara cuenca oeste (mapa) o perfil del puente
// de tierra (sets locales), a = máscara del océano (nivel fijo uLvA).
const TERR_COMMON = /* glsl */ `
uniform sampler2D tH; uniform vec2 uSize; uniform vec2 uCenter; uniform vec2 uTexel; uniform float uVS;
uniform float uBar, uUseW, uCarve, uCarveW, uCarveD, uHOff; uniform vec2 uCarveX;
uniform float uLvA, uLvW, uLvE, uLvFill, uFront;
vec2 toUv(vec2 xz){ return (xz-uCenter)/uSize+0.5; }
float hOf(vec4 d, vec2 xz){
  float h=d.r+uHOff+uBar*d.b*(1.0-uUseW);
  if(uCarve>0.0){ float al=smoothstep(uCarveX.x,uCarveX.y,xz.x); h-=uCarve*uCarveD*al*exp(-pow(d.g/max(uCarveW,0.01),2.0)); }
  return h;
}
float lvOf(vec4 d, vec2 xz){
  float L=mix(uLvE,uLvW,d.b*uUseW);
  float f=1.0-smoothstep(uFront-0.9,uFront,xz.x);
  L=mix(L,uLvFill,f*(1.0-d.a));
  return mix(L,uLvA,d.a);
}
`;
export const TERR_VERT = TERR_COMMON + /* glsl */ `
varying vec3 vW; varying vec2 vXZ;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.0);
  vec2 xz=wp.xz; vec4 d=texture2D(tH,toUv(xz));
  float h=hOf(d,xz), L=lvOf(d,xz);
  wp.y=max(h,L)*uVS;
  vW=wp.xyz; vXZ=xz;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
export const SKYFN = /* glsl */ `
uniform vec3 uSunDir; uniform float uSunUp;
vec3 skyCol(vec3 dir){
  float y=dir.y;
  vec3 top=vec3(0.043,0.071,0.125), hor=mix(vec3(0.082,0.169,0.259),vec3(0.36,0.30,0.25),0.35*uSunUp);
  vec3 c=mix(hor,top,smoothstep(-0.02,0.55,y));
  float s=max(dot(dir,uSunDir),0.0);
  c+=vec3(0.906,0.663,0.294)*(pow(s,6.0)*0.32+pow(s,48.0)*0.5)*uSunUp;
  c+=vec3(0.125,0.784,0.91)*0.05*smoothstep(0.35,0.0,abs(y));
  if(y<0.0) c=mix(c,vec3(0.06,0.10,0.16),smoothstep(0.0,-0.25,y));
  return c;
}`;
export const TERR_FRAG = TERR_COMMON + NOISE + SKYFN + /* glsl */ `
uniform float uTime, uFog, uDetail, uCrack, uSalt, uSaltLine, uBand, uFoamW, uDepthRef, uFlow, uCoast, uWaveF, uEdge, uShadow, uBright;
varying vec3 vW; varying vec2 vXZ;
vec2 hash2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
vec3 voro(vec2 x){ // distancia al borde de celda (grietas poligonales)
  vec2 n=floor(x), f=fract(x); vec2 mg, mr; float md=8.0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j); vec2 o=hash2(n+g); vec2 r=g+o-f; float d=dot(r,r); if(d<md){md=d;mr=r;mg=g;} }
  md=8.0;
  for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 g=mg+vec2(i,j); vec2 o=hash2(n+g); vec2 r=g+o-f; if(dot(mr-r,mr-r)>0.00001) md=min(md,dot(0.5*(mr+r),normalize(r-mr))); }
  return vec3(md, hash2(n+mg));
}
float H(vec2 xz){ return hOf(texture2D(tH,toUv(xz)),xz); }
void main(){
  vec2 xz=vXZ; vec2 uv=toUv(xz);
  vec4 d=texture2D(tH,uv); float h=hOf(d,xz), L=lvOf(d,xz);
  vec2 ex=vec2(uSize.x*uTexel.x,0.0), ez=vec2(0.0,uSize.y*uTexel.y);
  float hx=H(xz+ex)-H(xz-ex), hz=H(xz+ez)-H(xz-ez);
  vec3 n=normalize(vec3(-hx*uVS/(2.0*ex.x),1.0,-hz*uVS/(2.0*ez.y)));
  vec3 V=normalize(cameraPosition-vW); vec3 S=normalize(uSunDir);
  float dist=length(cameraPosition-vW);
  vec3 col;
  float depth=L-h;
  if(depth>0.0){
    // ---------------- agua
    vec2 wq=xz*uWaveF;
    float fl=uFlow;
    vec2 adv=vec2(uTime*0.35+uTime*fl*2.2,uTime*0.21);
    float e=0.06;
    float w0=fbm3(vec3(wq-adv,uTime*0.2)), wx=fbm3(vec3(wq+vec2(e,0.0)-adv,uTime*0.2)), wz=fbm3(vec3(wq+vec2(0.0,e)-adv,uTime*0.2));
    vec3 nw=normalize(vec3(-(wx-w0)/e*(0.10+fl*0.25),1.0,-(wz-w0)/e*(0.10+fl*0.25)));
    float fres=0.04+0.96*pow(1.0-max(dot(nw,V),0.0),5.0);
    vec3 shallow=mix(CYAN,DEEP,0.35), deepc=mix(DEEP,CYAN,0.08);
    vec3 wc=mix(shallow,deepc,smoothstep(0.0,uDepthRef,depth));
    float sunl=max(dot(n,S),0.0);
    wc*=0.55+0.6*max(S.y,0.0)*uBright;
    vec3 R=reflect(-V,nw);
    vec3 refl=skyCol(R);
    col=mix(wc,refl,fres*0.85);
    float sp=pow(max(dot(R,S),0.0),220.0)*2.4+pow(max(dot(R,S),0.0),28.0)*0.22;
    col+=mix(GOLD,ICE,0.25)*sp*uSunUp;
    // espuma de orilla y del frente de llenado
    float fn=snoise(vec3(xz*uWaveF*2.2-adv*1.5,uTime*0.5))*0.5+0.5;
    float shore=1.0-smoothstep(0.0,uFoamW,depth);
    float foam=shore*smoothstep(0.45,0.75,fn+shore*0.35);
    float front=1.0-smoothstep(uFront-0.9,uFront,xz.x); front=front*(1.0-front)*4.0*(1.0-d.a);
    foam=max(foam,front*smoothstep(0.3,0.7,fn));
    float stre=fl*smoothstep(0.55,0.85,fbm3(vec3(xz.x*uWaveF*0.6-uTime*2.4*fl,xz.y*uWaveF*3.0,uTime*0.3))*0.5+0.5);
    foam=max(foam,stre);
    col=mix(col,ICE*(0.75+0.35*max(S.y,0.15)),clamp(foam,0.0,1.0)*0.9);
  } else {
    // ---------------- terreno
    float dn=fbm3(vec3(xz*uDetail,1.3));
    vec3 alb;
    if(h>=0.0){
      alb=mix(vec3(0.30,0.36,0.44),vec3(0.52,0.57,0.64),smoothstep(0.0,2.2,h));
      alb=mix(alb,vec3(0.72,0.77,0.83),smoothstep(2.6,3.6,h+dn*0.4)*smoothstep(0.55,0.9,n.y));
      alb*=0.9+0.16*dn;
    } else {
      // fondo marino seco: sedimento con anillos de evaporitas, costra de sal con grietas y salmuera
      vec3 sed=vec3(0.36,0.41,0.48)*(0.85+0.25*dn);
      float bandv=fract(h/uBand+dn*0.25);
      sed=mix(sed,vec3(0.72,0.77,0.83),smoothstep(0.86,0.97,bandv)*0.12);
      float sl=uSaltLine+0.12*dn;
      float salt=uSalt*smoothstep(sl+0.18,sl-0.05,h);
      vec3 vo=voro(xz/uCrack);
      vec3 saltc=ICE*(0.86+0.12*vo.y);
      float crack=1.0-smoothstep(0.02,0.07,vo.x);
      saltc=mix(saltc,vec3(0.55,0.63,0.72),crack*0.85);
      float bri=smoothstep(0.004,0.0,L>-50.0?abs(h-L):1.0);
      saltc=mix(saltc,mix(CYAN,ICE,0.5),bri*0.6);
      alb=mix(sed,saltc,salt);
    }
    float sun=max(dot(n,S),0.0);
    // sombra suave por marcha en el heightfield
    float sh=1.0;
    if(uShadow>0.0 && sun>0.0){
      vec2 sd=normalize(S.xz+1e-5); float tanS=S.y/max(length(S.xz),1e-3);
      float stp=max(uSize.x*uTexel.x*3.0,0.0001);
      for(int i=1;i<=9;i++){
        float s=float(i)*float(i)*1.4*stp;
        float hr=H(xz+sd*s); float hl=h+tanS*s/uVS;
        sh=min(sh,clamp(1.0-(hr-hl)*uVS/(s*0.06),0.0,1.0));
      }
      sh=mix(1.0,sh,uShadow);
    }
    vec3 amb=mix(vec3(0.05,0.08,0.13),vec3(0.18,0.25,0.34),n.y*0.5+0.5);
    col=alb*(amb*1.15+GOLD*1.25*sun*sh*uBright+ICE*0.12*uBright);
    col+=CYAN*0.30*pow(1.0-max(dot(n,V),0.0),3.0);
    // línea de la costa antigua (nivel 0) sobre el fondo seco
    float cl=1.0-smoothstep(0.0,uCoast,abs(h));
    col=mix(col,ICE,cl*0.55*step(L,-0.002)*step(h,0.05));
  }
  // bruma
  vec3 vd=normalize(vW-cameraPosition);
  float fog=1.0-exp(-dist*uFog);
  col=mix(col,skyCol(vd),fog);
  // fundido a los bordes del dominio
  vec2 eb=min(uv,1.0-uv); float edge=smoothstep(0.0,uEdge,min(eb.x,eb.y));
  col=mix(skyCol(vd),col,edge);
  gl_FragColor=vec4(col,1.0);
}`;

export const SKY_VERT = /* glsl */ `varying vec3 vW; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
export const SKY_FRAG = SKYFN + /* glsl */ `
varying vec3 vW; uniform float uDisc;
void main(){ vec3 d=normalize(vW-cameraPosition); vec3 c=skyCol(d);
  float s=dot(d,normalize(uSunDir)); c=mix(c,vec3(1.0,0.86,0.62),smoothstep(0.9993,0.9997,s)*uDisc);
  gl_FragColor=vec4(c,1.0); }`;

// ---------------------------------------------------------------- cinta de flujo (hilo -> torrente en Gibraltar)
export const FLOW_VERT = TERR_COMMON + /* glsl */ `
uniform float uW0, uW1, uDepth; uniform float uX0, uX1;
attribute vec2 aUV; varying vec2 vUV; varying vec3 vW;
float cz(float x){ return 1.2*sin(x*0.08)+0.5*sin(x*0.21+1.0); }
void main(){
  float x=mix(uX0,uX1,aUV.x);
  float w=mix(uW0,uW1,smoothstep(0.0,0.35,aUV.x));
  float z=cz(x)+aUV.y*w;
  vec2 xz=vec2(x,z); vec4 d=texture2D(tH,toUv(xz)); float h=hOf(d,xz);
  vec4 dc=texture2D(tH,toUv(vec2(x,cz(x)))); float hc=hOf(dc,vec2(x,cz(x)));
  float prof=1.0-aUV.y*aUV.y;
  float y=max(h+0.004, hc+uDepth*prof)*uVS;
  vW=vec3(x,y,z); vUV=aUV;
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0);
}`;
export const FLOW_FRAG = NOISE + SKYFN + /* glsl */ `
uniform float uTime, uLen, uFog, uSpeed, uOpacity; varying vec2 vUV; varying vec3 vW;
void main(){
  if(vUV.x>uLen) discard;
  float a=vUV.x, u=vUV.y;
  float n=fbm3(vec3(vW.x*0.9-uTime*uSpeed, u*3.0, uTime*0.4))*0.5+0.5;
  float n2=snoise(vec3(vW.x*2.6-uTime*uSpeed*1.6, u*7.0, uTime))*0.5+0.5;
  vec3 c=mix(mix(DEEP,CYAN,0.55),CYAN*1.15,n);
  float foam=smoothstep(0.55,0.85,n2)*0.6+smoothstep(0.7,1.0,abs(u))*0.7;
  float frontd=uLen-a; foam=max(foam,1.0-smoothstep(0.0,0.03,frontd));
  c=mix(c,ICE,clamp(foam,0.0,1.0));
  vec3 V=normalize(cameraPosition-vW);
  c+=GOLD*pow(max(dot(reflect(-V,vec3(0,1,0)),normalize(uSunDir)),0.0),40.0)*0.6*uSunUp;
  float dist=length(cameraPosition-vW);
  c=mix(c,skyCol(-V),1.0-exp(-dist*uFog));
  float al=smoothstep(1.0,0.82,abs(u))*uOpacity;
  gl_FragColor=vec4(c,al);
}`;

// ---------------------------------------------------------------- cortina de la cascada (escarpe de Malta)
export const FALL_VERT = /* glsl */ `attribute vec2 aUV; varying vec2 vUV; varying vec3 vW; void main(){ vUV=aUV; vec4 wp=modelMatrix*vec4(position,1.0); vW=wp.xyz; gl_Position=projectionMatrix*viewMatrix*wp; }`;
export const FALL_FRAG = NOISE + SKYFN + /* glsl */ `
uniform float uTime, uFog, uOpacity; varying vec2 vUV; varying vec3 vW;
void main(){
  float u=vUV.x, v=vUV.y; // v: 0 arriba, 1 abajo
  float s=fbm3(vec3(u*95.0, v*1.4-uTime*1.1, uTime*0.3))*0.5+0.5;
  float s2=snoise(vec3(u*260.0, v*3.0-uTime*3.0, 1.0))*0.5+0.5;
  vec3 c=mix(mix(DEEP,CYAN,0.6),ICE,smoothstep(0.35,0.8,s)*0.8+v*0.35);
  c=mix(c,ICE,smoothstep(0.6,0.95,s2)*0.6);
  c*=0.75+0.35*smoothstep(0.0,0.4,v);
  c+=GOLD*0.12*(1.0-v)*uSunUp;
  float al=(0.6+0.4*s)*smoothstep(0.0,0.06,u)*smoothstep(1.0,0.94,u)*uOpacity;
  float dist=length(cameraPosition-vW);
  c=mix(c,skyCol(normalize(vW-cameraPosition)),1.0-exp(-dist*uFog));
  gl_FragColor=vec4(c,al);
}`;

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

// ---------------------------------------------------------------- bloque del corte geológico (E16)
export const SEC_FRAG = NOISE + SKYFN + /* glsl */ `
uniform float uTime, uFog; varying vec3 vW; uniform float uFace;
float sb(float x){ return -1.15+0.12*sin(x*0.35)+0.06*sin(x*1.1+1.0); }
float sedB(float x){ return sb(x)-0.30-0.03*sin(x*2.0); }
float saltB(float x){ return sedB(x)-1.55-0.45*pow(0.5+0.5*sin(x*0.42+0.6),2.0); }
void main(){
  float x=uFace>0.5?vW.z*1.6+20.0:vW.x, y=vW.y;
  float n=fbm3(vec3(vW.x*0.8,vW.y*2.0,vW.z*0.8));
  vec3 c;
  if(y>sb(x)){ c=mix(mix(DEEP,CYAN,0.35),mix(DEEP,NIGHT,0.5),smoothstep(0.0,sb(x),y)); c+=CYAN*0.08*(n*0.5+0.5); }
  else if(y>sedB(x)){ c=vec3(0.38,0.43,0.50)*(0.85+0.3*n); c=mix(c,vec3(0.55,0.60,0.66),step(0.5,fract((y-sb(x))*14.0))*0.25); }
  else if(y>saltB(x)){ float v=fract((y-sedB(x))*3.2+n*0.4); c=ICE*(0.88+0.1*n); c=mix(c,vec3(0.70,0.78,0.86),smoothstep(0.85,1.0,v)*0.4); }
  else { c=mix(vec3(0.17,0.21,0.28),vec3(0.25,0.30,0.37),step(0.5,fract(y*3.0+n*0.6)))*(0.85+0.25*n); }
  float edgeTop=smoothstep(0.0,-0.02,y-0.0);
  c*=0.82+0.18*uFace;
  float dist=length(cameraPosition-vW);
  c=mix(c,skyCol(normalize(vW-cameraPosition)),1.0-exp(-dist*uFog));
  gl_FragColor=vec4(c,1.0);
}`;
