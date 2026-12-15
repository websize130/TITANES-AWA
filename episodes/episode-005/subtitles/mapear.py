# Traslada los tiempos alineados sobre el audio original a la voz editada (mapa_tiempos.json).
import json
E = '/home/user/TITANES-AWA/episodes/episode-005'
M = json.load(open(E + '/audio/mapa_tiempos.json')); S = M['segments']; K = M['tempo']
def remap(t):
    for i, (a, b, s) in enumerate(S):
        if t <= b:
            if t >= a: return s + (t - a) / K
            # dentro de la pausa anterior: interpolar entre el final del tramo previo y este inicio
            if i == 0: return max(0.0, s - (a - t) / K)
            pa, pb, ps = S[i - 1]; pe = ps + (pb - pa) / K
            return pe + (t - pb) / (a - pb) * (s - pe)
    a, b, s = S[-1]; return s + (b - a) / K + (t - b) / K
if __name__ == '__main__':
    W = json.load(open(E + '/subtitles/words_original.json'))
    for w in W: w['start'] = round(remap(w['start']), 3); w['end'] = round(remap(w['end']), 3)
    json.dump(W, open(E + '/subtitles/words.json', 'w'), ensure_ascii=False, indent=1)
    print(' '.join(f"{w['text']}@{w['start']:.2f}" for w in W))
    print('duración voz', round(M['duration'], 3))
