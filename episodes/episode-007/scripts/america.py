# Máscara equirectangular de tierras (Natural Earth 1:50m, dominio público): canal R = América, canal G = resto de tierras.
# Salida: project/assets/data/tierras.js (PNG en base64).
import json, sys, io, base64
from PIL import Image, ImageDraw
W, H = 2048, 1024
img = Image.new('RGB', (W, H), (0, 0, 0)); dr = ImageDraw.Draw(img)
def px(c): return ((c[0] + 180) / 360 * W, (90 - c[1]) / 180 * H)
for f in json.load(open(sys.argv[1]))['features']:
    g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for p in polys:
        ring = p[0]; xs = [c[0] for c in ring]; ys = [c[1] for c in ring]
        cx = sum(xs) / len(xs); cy = sum(ys) / len(ys)
        amer = (-170 < cx < -25) and cy > -60 and not (cy > 59 and cx > -75)   # sin Groenlandia
        dr.polygon([px(c) for c in ring], fill=(255, 0, 0) if amer else (0, 255, 0))
b = io.BytesIO(); img.save(b, 'PNG', optimize=True)
open('/home/user/TITANES-AWA/episodes/episode-007/project/assets/data/tierras.js', 'w').write(
    '// Generado por scripts/america.py a partir de Natural Earth 1:50m (dominio público). R = América, G = resto de tierras.\nexport const PNG = "data:image/png;base64,' + base64.b64encode(b.getvalue()).decode() + '";\n')
print(len(b.getvalue()))
