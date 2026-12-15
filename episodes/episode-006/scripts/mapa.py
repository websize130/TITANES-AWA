# Mapa del Mediterráneo: costas Natural Earth 1:50m (dominio público) -> máscara de tierra -> relieve y batimetría procedurales.
# Salida: project/assets/data/mapa.js (Uint8 RGBA en base64: altura 16 bit, máscara cuenca oeste, máscara océano).
import json, base64, sys, math, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
SRC = sys.argv[1]
OUT = '/home/user/TITANES-AWA/episodes/episode-006/project/assets/data/mapa.js'
LON0, LON1, LAT0, LAT1 = -14.0, 42.0, 16.0, 50.0
K = math.cos(math.radians(38))
RES = 0.04                                   # unidades de mundo (1 u = 1° de latitud) por píxel
W = int(round((LON1-LON0)*K/RES)); H = int(round((LAT1-LAT0)/RES))
SS = 3
def px(lon, lat, s=1): return ((lon-LON0)*K/RES*s, (LAT1-lat)/RES*s)
img = Image.new('L', (W*SS, H*SS), 0); dr = ImageDraw.Draw(img)
geo = json.load(open(SRC))
for f in geo['features']:
    g = f['geometry']; polys = g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for p in polys:
        ring = p[0]
        xs=[c[0] for c in ring]; ys=[c[1] for c in ring]
        if max(xs)<LON0-1 or min(xs)>LON1+1 or max(ys)<LAT0-1 or min(ys)>LAT1+1: continue
        dr.polygon([px(c[0],c[1],SS) for c in ring], fill=255)
        for hole in p[1:]: dr.polygon([px(c[0],c[1],SS) for c in hole], fill=0)
landf = np.asarray(img.resize((W,H), Image.BILINEAR), np.float32)/255.0
land = landf > 0.5
lon = LON0 + (np.arange(W)+0.5)*RES/K; lat = LAT1 - (np.arange(H)+0.5)*RES
LON, LAT = np.meshgrid(lon, lat)
# --- cuencas
water = ~land
cut = Image.new('L',(W,H),0); dc = ImageDraw.Draw(cut)
for a,b in [((-5.6,35.6),(-5.6,36.3)), ((11.0,37.05),(12.5,37.85)), ((15.5,38.15),(15.75,38.35))]:
    dc.line([px(*a),px(*b)], fill=255, width=3)
cutm = np.asarray(cut)>0
lab,_ = nd.label(water & ~cutm)
def seed(lo,la): i=int((LAT1-la)/RES); j=int((lo-LON0)*K/RES); return lab[i,j]
LW, LE = seed(5.0,39.5), seed(20.0,34.0)
assert LW and LE and LW!=LE, (LW,LE)
basin = np.zeros((H,W),np.uint8)          # 1 océano, 2 oeste, 3 este
basin[water] = 1
basin[lab==LW] = 2; basin[lab==LE] = 3
basin[(basin==3)&(LON>27.0)&(LAT>40.3)] = 1          # Mármara y mar Negro: nivel oceánico
basin[(basin==3)&(LAT<31.5)&(LON>31.8)] = basin[(basin==3)&(LAT<31.5)&(LON>31.8)]
basin[cutm & water] = np.where(LON[cutm & water] < 0, 1, 2)   # la barrera de Gibraltar va con el océano/oeste
sic = cutm & water & (LON>10)
basin[sic] = 2
# las celdas de tierra toman la cuenca del agua más cercana
dist_w, (ii,jj) = nd.distance_transform_edt(basin==0, return_indices=True)
bfull = basin[ii,jj]
mW = nd.gaussian_filter((bfull==2).astype(np.float32), 1.2)
mA = nd.gaussian_filter((bfull==1).astype(np.float32), 1.2)
# --- relieve
rng = np.random.default_rng(20261211)
def fbm(oct=6, base=48.0):
    out = np.zeros((H,W),np.float32); amp=1.0; s=base; tot=0
    for _ in range(oct):
        n = nd.gaussian_filter(rng.standard_normal((H,W)).astype(np.float32), s); n/= n.std()+1e-6
        out += amp*n; tot+=amp; amp*=0.5; s/=2.0
    return out/tot
n1 = fbm(); n2 = fbm(5, 24.0); ridged = 1-np.abs(fbm(6, 30.0))
dl = nd.distance_transform_edt(land)*RES*111.0    # km tierra adentro
ds = nd.distance_transform_edt(~land)*RES*111.0   # km mar adentro
def ridge(pts, h, wkm):
    out = np.zeros((H,W),np.float32)
    P = [px(*p) for p in pts]
    X, Y = np.meshgrid(np.arange(W)+0.5, np.arange(H)+0.5)
    dmin = np.full((H,W), 1e9, np.float32)
    for (x0,y0),(x1,y1) in zip(P[:-1],P[1:]):
        vx,vy=x1-x0,y1-y0; L2=vx*vx+vy*vy
        t=np.clip(((X-x0)*vx+(Y-y0)*vy)/L2,0,1)
        d=np.hypot(X-(x0+t*vx),Y-(y0+t*vy))
        dmin=np.minimum(dmin,d)
    w = wkm/(RES*111.0)
    return h*np.exp(-(dmin/w)**2)
R = np.zeros((H,W),np.float32)
for pts,h,w in [
    ([(-1.8,43.0),(0,42.7),(2.6,42.5)],2.6,45),
    ([(-7.5,43.0),(-4,43.1),(-2.5,43.0)],1.6,40),
    ([(-5.6,36.7),(-3,37.1),(-1.0,38.0)],2.4,45),
    ([(-6.0,40.4),(-3.5,40.6),(-1.5,41.3)],1.4,60),
    ([(6.3,43.9),(7.0,45.3),(8.5,46.3),(10.5,46.5),(12.5,46.8),(14.5,46.9),(16.0,47.6)],3.6,70),
    ([(8.5,44.4),(11,44.0),(13,42.6),(15,41.1),(16.0,39.6),(15.9,38.4)],1.9,40),
    ([(14.6,45.5),(17,43.8),(19.5,42.3),(20.9,40.2),(21.8,38.8)],2.2,55),
    ([(22.0,41.6),(25.0,42.6),(27.5,42.7)],1.9,45),
    ([(29.0,37.0),(31.0,36.8),(33,36.9),(36.0,37.6),(39,38.3)],2.6,60),
    ([(-9.5,30.6),(-6,31.6),(-3,32.9),(1,34.0),(4,35.4),(8,35.3)],3.0,70),
    ([(-5.5,35.2),(-3.8,35.0)],1.8,25),
    ([(35.8,33.5),(36.3,34.6)],2.4,20),
    ([(8.8,42.0),(9.1,42.5)],2.0,25), ([(9.2,39.5),(9.4,40.6)],1.3,30),
    ([(24.0,35.3),(25.8,35.15)],1.9,18), ([(32.8,34.9),(33.4,34.95)],1.6,15),
    ([(2.5,45.0),(3.3,45.6)],1.4,60), ([(14.2,37.75),(15.0,37.8)],1.0,30)]:
    R += ridge(pts,h,w)
etna = 3.2*np.exp(-((LON-15.0)**2*K*K+(LAT-37.75)**2)/(0.13**2))
inland = 1-np.exp(-dl/60.0)
plateau = 0.35 + 0.55*np.clip((dl-80)/400,0,1)
hland = 0.04 + inland*(plateau + R*(0.75+0.45*ridged) + 0.35*n1) + etna
hland = np.maximum(hland, 0.02)
# --- batimetría
floor = np.where(bfull==1, 4.6, np.where(bfull==2, 2.75, 3.1)).astype(np.float32)
floor += 0.35*n2
ion = np.exp(-(((LON-18.5)/4.0)**2+((LAT-36.0)/2.2)**2)); floor += 1.0*ion          # fosa jónica
adr = (LAT>42.0)&(LON>12)&(LON<20); floor = np.where(adr, np.minimum(floor, 0.15+ (42.0-LAT).clip(-3,0)*-0.0+0.9*np.clip((43.3-LAT)/1.6,0,1)), floor)
aeg = np.exp(-(((LON-25.0)/2.0)**2+((LAT-38.6)/1.6)**2)); floor = floor*(1-0.6*aeg)
Ls = np.where(bfull==1, 70.0, 45.0)
hsea = -(0.08 + floor*(1-np.exp(-ds/Ls)) + 0.06*n1*np.clip(ds/30,0,1))
sill = np.exp(-(((LON-11.6)/1.0)**2+((LAT-37.0)/0.9)**2)); hsea = np.maximum(hsea, -0.45-3*(1-sill)) if False else np.where(sill>0.5, np.maximum(hsea,-0.42), hsea)
gib = np.exp(-(((LON+5.6)/0.6)**2+((LAT-35.95)/0.3)**2)); hsea = np.where(gib>0.4, np.maximum(hsea,-0.30), hsea)
h = np.where(land, hland, hsea).astype(np.float32)
h = nd.gaussian_filter(h, 0.7)
h = np.where(land, np.maximum(h, 0.015), np.minimum(h, -0.03))
print('W,H',W,H,'h',h.min(),h.max(),'W floor',np.percentile(h[basin==2],5),'E floor',np.percentile(h[basin==3],5))
q = np.clip((h+6.0)/12.0*65535,0,65535).astype(np.uint16)
buf = np.zeros((H,W,4),np.uint8)
buf[...,0]=q>>8; buf[...,1]=q&255; buf[...,2]=np.clip(mW*255,0,255); buf[...,3]=np.clip(mA*255,0,255)
b64 = base64.b64encode(buf.tobytes()).decode()
open(OUT,'w').write(f'// Generado por scripts/mapa.py: costas Natural Earth 1:50m (dominio público), relieve y batimetría procedurales.\nexport const W={W}, H={H}, LON0={LON0}, LON1={LON1}, LAT0={LAT0}, LAT1={LAT1}, K={K:.6f};\nexport const DATA="{b64}";\n')
# vista previa
v = np.zeros((H,W,3),np.uint8)
v[...,0] = np.where(land, 90+40*np.clip(h/3,0,1), 20); v[...,1] = np.where(land, 100+40*np.clip(h/3,0,1), 40+60*(1+h/5)); v[...,2]=np.where(land,120, 80+80*(basin==2)+40*(basin==3))
Image.fromarray(v).save('/tmp/claude-0/s/956601367530/scratchpad/mapa_preview.png')
