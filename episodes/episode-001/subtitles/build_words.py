import json, re, sys
E='/home/user/TITANES-AWA/episodes/episode-001'
raw=json.load(open(E+'/subtitles/transcript_whisper_raw.json'))
ww=raw if isinstance(raw,list) else raw['words']
toks=[]
for w in ww:
    t=w['text']
    if re.match(r'^Y[a-záéíóú]', t) and t not in ('Yo',):   # glued "Yestá", "Yjunto"
        mid=(w['start']+w['end'])/2; toks.append(('Y',w['start'],mid)); toks.append((t[1:],mid,w['end']))
    else: toks.append((t,w['start'],w['end']))
# official script as spoken (the narration does NOT contain "En dos mil veintidós,"), figures written as numbers
SCRIPT=("Tu cabeza es más vieja que tus pies. No es una metáfora. Si estás de pie, ahora mismo el tiempo corre más rápido en tu cabeza. "
"Y está medido. Einstein lo predijo: la gravedad frena el tiempo. Cuanto más cerca de la Tierra, más despacio avanza el reloj. "
"En 2010, dos relojes atómicos lo confirmaron: el que estaba 33_cm más alto iba más rápido. Lo midieron en 1 solo mm. "
"La diferencia es minúscula: en toda una vida, menos de una millonésima de segundo. Pero no se queda en el laboratorio. "
"Los satélites GPS sienten menos gravedad que tú, y sus relojes adelantan unas 38 millonésimas de segundo al día. "
"Sin corregirlo, en un solo día, tu móvil te situaría a kilómetros de donde estás. "
"Y junto a un agujero negro, el efecto es extremo: visto desde lejos, quien cae parece moverse cada vez más lento… hasta casi congelarse. "
"El tiempo no es igual para todos. Así que sí: tu cabeza es más vieja que tus pies. Nada es exactamente como parece.")
disp=[x.replace('_',' ') for x in SCRIPT.split()]
# whisper "33" + "centímetros" -> one display word "33 cm"
merged=[]; i=0
while i<len(toks):
    t=toks[i]
    if t[0]=='33' and i+1<len(toks) and toks[i+1][0].startswith('centímetro'):
        merged.append(('33 cm',t[1],toks[i+1][2])); i+=2; continue
    merged.append(t); i+=1
assert len(merged)==len(disp), (len(merged),len(disp))
norm=lambda s: re.sub(r'[^\wáéíóúñü]','',s.lower())
words=[]
for k,(d,(t,s,e)) in enumerate(zip(disp,merged)):
    flag='' if norm(d)==norm(t) else f'   <- whisper: {t}'
    words.append({'id':f'w{k}','text':d,'start':round(s,3),'end':round(e,3)})
    if flag: print(d,flag)
json.dump(words,open(E+'/subtitles/words.json','w'),ensure_ascii=False,indent=1)
print('palabras',len(words),'última termina en',words[-1]['end'])
