// MENTE Y MUNDO · Episodio 010 — escena 2.5D en SVG, determinista: renderAt(t) reconstruye el fotograma.
import { adult, protaBack, protaProfile, room, PAL, resetUid } from './chars.js';
const C = PAL.cyan, G = PAL.gold, I = PAL.ice, N = PAL.night;
const T = { E2: 4.66, E2b: 7.18, E3: 8.47, E4: 13.69, E5: 16.43, E6: 22.10, E7: 26.76, E8: 33.42, E9: 36.20, E9b: 41.15, E10: 43.47, E11: 47.96, E12: 51.90, E13: 55.59, END: 59.848 };
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const k = (t, a, b) => cl((t - a) / (b - a));
const eio = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const eo = (x) => 1 - Math.pow(1 - x, 3);
const L = (a, b, x) => a + (b - a) * x;
const f = (n) => (Math.round(n * 100) / 100).toString();
const blink = (t, ph) => { const u = (t + ph) % 3.7; return u < 0.16 ? Math.sin((Math.PI * u) / 0.16) : 0; };
const breath = (t) => 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 4.2);
let stage, ui, grain, CID = 0, DEFS = [];
const cam = (s, cx, cy, sx = 540, sy = 960) => `translate(${f(sx)} ${f(sy)}) scale(${f(s)}) translate(${f(-cx)} ${f(-cy)})`;

// ------------------------------------------------------------------ piezas
function mum(o) { const a = adult({ who: 'mother', ...o }); DEFS.push(a.defs); return a.svg; }
function dad(o) { const a = adult({ who: 'father', ...o }); DEFS.push(a.defs); return a.svg; }
function place(svgStr, x, y, s, extra = '') { return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(s)})" ${extra}>${svgStr}</g>`; }
// figura con luz de contorno + (opcional) contorno cian duplicado y desplazado
function lit(svgStr, x, y, s, rim, dup = 0) {
  return (dup > 0 ? place(svgStr, x, y, s, `filter="url(#dup)" opacity="${f(dup)}"`) : '') + place(svgStr, x, y, s, `filter="url(#rim${rim})"`);
}
function prota(o, x, y, s, warm = 0) {
  const p = protaBack(o); DEFS.push(p.defs);
  return (warm < 1 ? place(p.svg, x, y, s, `filter="url(#rimc)" opacity="${f(1)}"`) : '') + (warm > 0 ? place(p.svg, x, y, s, `filter="url(#rimg)" opacity="${f(warm)}"`) : '');
}
function roomW(o) { const r = room({ ...o, photoSvg: mum({ smile: 0.55, bag: false }) }); DEFS.push(r.defs); return r.svg; }
// marco de foto en pantalla (retrato de la madre)
function photo(cx, cy, sc, glow, outline = 0) {
  const id = `ph${++CID}`;
  return `<g transform="translate(${f(cx)} ${f(cy)}) scale(${f(sc)}) translate(-98 -123)">
    <rect x="-14" y="-14" width="224" height="274" fill="#0B1220" opacity=".5" filter="url(#soft)"/>
    <rect width="196" height="246" fill="#2A3D55"/><rect x="3" y="3" width="190" height="240" fill="none" stroke="#3A5272" stroke-width="2"/>
    <clipPath id="${id}"><rect x="8" y="8" width="180" height="230"/></clipPath>
    <g clip-path="url(#${id})"><rect x="8" y="8" width="180" height="230" fill="#2A4060"/>
      <g transform="translate(100 ${f(108 + 650 * 0.62)}) scale(.62)">${mum({ smile: 0.55, bag: false, outline, olw: 3.6 })}</g>
      <rect x="8" y="8" width="180" height="230" fill="${G}" opacity="${f(0.06 + 0.4 * glow)}"/></g>
    <rect x="8" y="8" width="180" height="230" fill="url(#glass)" opacity=".5"/></g>`;
}
const glowDot = (x, y, r, col, a) => a <= 0.01 ? '' : `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 3.2)}" fill="url(#rg${col === C ? 'c' : 'g'})" opacity="${f(a)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}" opacity="${f(a)}"/>`;
function grade(warm, cold) {
  return (warm > 0 ? `<rect x="-50" y="-50" width="1180" height="2020" fill="url(#warmG)" opacity="${f(warm)}" style="mix-blend-mode:soft-light"/>` : '') +
    (cold > 0 ? `<rect x="-50" y="-50" width="1180" height="2020" fill="#0B1A33" opacity="${f(cold)}" style="mix-blend-mode:multiply"/>` : '');
}

// ------------------------------------------------------------------ plano general sobre el hombro (E1, E11, E12, E13)
const OTS0 = { s: 1.05, cx: 660, cy: 900, mx: 700, my: 1275, ms: 0.92, px: 250, py: 2590, ps: 1.7 };
function ots(t, c, m, p) {
  return `<g transform="${cam(c.s, c.cx, c.cy, 540, c.sy || 960)}">${roomW({ warm: c.warm ?? 1, lamp: c.lamp ?? 1, photoGlow: c.pg || 0, phoneOn: 0 })}
    ${m.dad ? lit(dad({ smile: 0.3, blink: blink(t, 1.3), breath: breath(t + 1) }), m.dx, m.dy, m.ds, 'g', m.dup || 0) : ''}
    ${lit(mum({ smile: m.smile ?? 0.5, keys: m.keys ?? true, blink: m.frozen ? 0 : blink(t, 0), breath: m.frozen ? 0.5 : breath(t), armsOpen: m.arms || 0 }), m.x, m.y, m.s, 'g', m.dup || 0)}</g>
    ${p ? prota({ tension: p.te || 0, breath: p.frozen ? 0.5 : breath(t + 2), turn: p.turn || 0 }, p.x, p.y, p.s, p.warm || 0) : ''}`;
}

// ------------------------------------------------------------------ cabeza translúcida (E4, E5, E6, E10)
const HEAD = 'M 400 1150 C 300 1120 215 1040 200 930 C 185 800 240 690 360 655 C 470 625 620 625 710 665 C 790 700 830 760 835 820 C 838 845 845 860 860 880 C 875 905 895 935 905 960 C 910 972 900 980 880 982 C 885 995 885 1005 878 1012 C 888 1020 884 1032 874 1036 C 878 1050 872 1072 860 1085 C 845 1105 815 1112 790 1110 C 740 1108 700 1100 670 1120 L 680 1180 L 420 1180 C 415 1170 410 1160 400 1150 Z';
const CY = [360, 990], GD = [565, 955], EYE = [818, 872], EAR = [470, 935];
const qb = (a, c, b, u) => [(1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * c[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * c[1] + u * u * b[1]];
const VIS_C = [600, 860];
function faceIcon(x, y, sc, col, a) {
  if (a <= 0.01) return '';
  return `<g transform="translate(${f(x)} ${f(y)}) scale(${f(sc)})" opacity="${f(a)}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" filter="url(#glowc)">
    <path d="M -30 -6 C -30 -40 -14 -52 0 -52 C 14 -52 30 -40 30 -6 C 30 22 16 44 0 46 C -16 44 -30 22 -30 -6 Z"/><path d="M -31 -14 C -28 -44 -10 -56 4 -54 C 22 -52 32 -38 31 -16 C 24 -30 10 -36 -6 -34 C -18 -32 -26 -24 -31 -14"/>
    <circle cx="0" cy="-62" r="11"/><path d="M -16 -4 L -7 -4 M 7 -4 L 16 -4 M 0 2 L -2 16 L 3 17 M -9 27 Q 0 32 9 27"/></g>`;
}
function palm(x, y, drops, col) {
  const sh = `<rect x="-52" y="-150" width="26" height="105" rx="13"/><rect x="-22" y="-172" width="26" height="127" rx="13"/><rect x="8" y="-166" width="26" height="121" rx="13"/><rect x="38" y="-140" width="24" height="95" rx="12"/>
    <rect x="-80" y="-40" width="26" height="86" rx="13" transform="rotate(-38 -67 3)"/><path d="M -58 -60 L 62 -60 C 66 10 60 60 30 82 L -30 82 C -60 60 -64 10 -58 -60 Z"/>`;
  let d = '';
  const P = [[-20, 0], [18, -18], [6, 34], [-38, 26], [34, 22], [-4, -30]];
  P.forEach((p, i) => { const a = cl(drops * 6 - i); if (a > 0) d += `<path transform="translate(${p[0]} ${p[1]}) scale(${f(0.6 + 0.4 * a)})" d="M 0 -9 C 4 -3 6 1 6 4 A 6 6 0 0 1 -6 4 C -6 1 -4 -3 0 -9 Z" fill="${G}" opacity="${f(a * 0.95)}" filter="url(#glowg)"/>`; });
  return `<g transform="translate(${x} ${y}) scale(.95)"><g stroke="${col}" stroke-width="7" fill="${col}">${sh}</g><g fill="#0F1C2E">${sh}</g>
    <path d="M -30 10 C -10 24 20 24 40 8 M -40 40 C -20 48 10 50 30 40" stroke="${col}" stroke-width="2" fill="none" opacity=".45"/>${d}</g>`;
}
function chart(x0, y0, w, h, jump, u) {
  // línea de conductancia de la piel: plana, con salto (dorado) si jump>0
  let pts = []; for (let i = 0; i <= 60; i++) { const x = i / 60; let y = 0.12 * Math.sin(i * 1.7) * 0.15; if (x > 0.5) y += jump * Math.min(1, (x - 0.5) * 7) * Math.exp(-(x - 0.5) * 2.2) * 0.85; pts.push([x0 + x * w, y0 + h - 18 - y * (h - 30)]); }
  const n = Math.max(2, Math.round(u * 60));
  const d = 'M ' + pts.slice(0, n + 1).map((p) => `${f(p[0])} ${f(p[1])}`).join(' L ');
  return `<g><rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="14" fill="#0F1C2E" opacity=".75" stroke="#20324A" stroke-width="2"/>
    <path d="M ${x0 + 16} ${y0 + h - 18} H ${x0 + w - 16}" stroke="${I}" stroke-opacity=".18" stroke-width="2"/>
    <path d="${d}" fill="none" stroke="${jump > 0.05 ? G : I}" stroke-opacity="${jump > 0.05 ? 1 : 0.7}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" ${jump > 0.05 ? 'filter="url(#glowg)"' : ''}/></g>`;
}
function head(t, st) {
  const bob = Math.sin(t * 0.9) * 4;
  let s = `<rect x="-50" y="-50" width="1180" height="2020" fill="url(#bgBrain)"/>`;
  s += `<g transform="translate(540 ${f(900 + bob)}) scale(${f(st.zoom || 1)}) translate(-540 -900)">`;
  s += `<path d="${HEAD}" fill="url(#headFill)" stroke="${C}" stroke-opacity=".55" stroke-width="2.5"/>`;
  s += `<path d="M 300 760 C 380 690 560 680 680 740 C 760 780 790 860 760 940 C 730 1010 640 1040 540 1040 C 420 1040 300 1010 270 920 C 255 860 265 800 300 760 Z" fill="none" stroke="${C}" stroke-opacity=".12" stroke-width="2"/>`;
  s += `<path d="M 380 780 C 440 760 520 770 560 800 M 320 860 C 380 840 460 850 500 880 M 600 820 C 650 830 700 860 720 900" fill="none" stroke="${C}" stroke-opacity=".08" stroke-width="2"/>`;
  s += `<path d="M 806 868 C 812 862 822 862 830 868" stroke="${C}" stroke-opacity=".7" stroke-width="2.5" fill="none"/>`;
  s += `<path d="M 470 905 C 490 905 500 925 494 945 C 490 960 478 962 470 958" stroke="${C}" stroke-opacity=".35" stroke-width="2.5" fill="none"/>`;
  // vía visual ojo → reconocimiento
  if (st.vis > 0) s += `<path d="M ${EYE[0]} ${EYE[1]} Q ${VIS_C[0]} ${VIS_C[1]} ${CY[0]} ${CY[1]}" pathLength="1" stroke-dasharray="${f(st.vis)} 1.01" stroke="${C}" stroke-opacity=".35" stroke-width="3" fill="none"/>`;
  // haz cian → dorado (se puede romper a mitad)
  if (st.beam > 0) {
    const brk = st.brk || 0; const a = 1 - brk;
    const len = st.brk != null ? Math.min(st.beam, 0.5) : st.beam;
    s += `<path d="M ${CY[0]} ${CY[1]} Q 460 925 ${GD[0]} ${GD[1]}" pathLength="1" stroke-dasharray="${f(len)} 1.01" stroke="${st.brk != null ? C : G}" stroke-width="5" fill="none" opacity="${f(a)}" filter="url(#glow${st.brk != null ? 'c' : 'g'})" stroke-linecap="round"/>`;
    if (st.brk != null && st.beam >= 0.5) { const p = qb(CY, [460, 925], GD, 0.5); for (let i = 0; i < 5; i++) { const d = brk * 26; s += `<circle cx="${f(p[0] + Math.cos(i * 1.3) * d)}" cy="${f(p[1] + Math.sin(i * 1.9) * d)}" r="${f(3 * (1 - brk))}" fill="${C}" opacity="${f(0.8 * (1 - brk))}"/>`; } }
  }
  s += glowDot(GD[0], GD[1], 15, G, 0.18 + 0.82 * st.gd) + (st.gd < 0.2 ? `<circle cx="${GD[0]}" cy="${GD[1]}" r="15" fill="none" stroke="${G}" stroke-opacity=".45" stroke-width="2"/>` : '');
  s += glowDot(CY[0], CY[1], 15, C, 0.22 + 0.78 * st.cy) + (st.cy < 0.2 ? `<circle cx="${CY[0]}" cy="${CY[1]}" r="15" fill="none" stroke="${C}" stroke-opacity=".5" stroke-width="2"/>` : '');
  // onda dorada hacia la mano
  if (st.wave > 0) s += `<path d="M ${GD[0]} ${GD[1]} C 560 1100 420 1190 250 1230" pathLength="1" stroke-dasharray="0.08 0.04" stroke-dashoffset="${f(-st.wave * 0.6)}" stroke="${G}" stroke-width="4" fill="none" opacity="${f(Math.min(1, st.wave * 3) * (1 - k(st.wave, 0.85, 1)))}" filter="url(#glowg)"/>`;
  // ondas de sonido hacia la oreja
  if (st.snd > 0) for (let i = 0; i < 3; i++) { const u = cl(st.snd * 1.4 - i * 0.2); if (u <= 0 || u >= 1) continue; const x = L(70, EAR[0] - 20, u); const r = 26 + i * 4; s += `<path d="M ${f(x)} ${f(EAR[1] - r)} A ${r} ${r} 0 0 1 ${f(x)} ${f(EAR[1] + r)}" stroke="${G}" stroke-width="5" fill="none" stroke-linecap="round" opacity="${f(Math.sin(Math.PI * u))}" filter="url(#glowg)"/>`; }
  if (st.earBeam > 0) s += `<path d="M ${EAR[0]} ${EAR[1]} Q 520 950 ${GD[0]} ${GD[1]}" pathLength="1" stroke-dasharray="${f(st.earBeam)} 1.01" stroke="${G}" stroke-width="5" fill="none" filter="url(#glowg)" stroke-linecap="round"/>`;
  // dibujo de la cara de la madre: entra por el ojo y viaja al reconocimiento
  if (st.face != null && st.face >= 0) {
    const u = st.face; let x, y, sc;
    if (u < 0.45) { const v = eo(u / 0.45); x = L(1010, EYE[0] + 20, v); y = L(860, EYE[1], v); sc = L(1.4, 0.8, v); } else { const v = eio((u - 0.45) / 0.55); const p = qb(EYE, VIS_C, CY, v); x = p[0]; y = p[1]; sc = L(0.8, 0.45, v); }
    s += faceIcon(x, y, sc, u < 0.45 ? I : C, 1 - k(u, 0.94, 1));
  }
  s += `</g>`;
  if (st.hand) s += palm(250, 1365, st.drops || 0, '#3A5A80') + chart(560, 1262, 330, 190, st.jump || 0, st.chartU ?? 1);
  return s;
}

// ------------------------------------------------------------------ primer plano de la madre (E2, E7)
function mumMid(t, o) {
  const bgc = cam(1.9, 712, 880);
  let s = `<g transform="${bgc}" filter="url(#blur8)">${roomW({ warm: o.warm, lamp: 0.8, photoGlow: 0, phoneOn: 0 })}</g>`;
  s += `<rect x="-50" y="-50" width="1180" height="2020" fill="${N}" opacity=".25"/>`;
  s += photo(o.phx, o.phy, o.phs, o.phg || 0, o.pol || 0);
  const m = mum({ smile: 0.62, keys: o.keys, blink: blink(t, 0.4), breath: breath(t), outline: o.ol || 0, olw: 1.4 });
  s += lit(m, o.mx, o.my, o.ms, 'g', o.dup || 0);
  if (o.lock > 0) { const a = Math.sin(Math.PI * o.lock); s += `<circle cx="${f(o.mx + 6 * o.ms)}" cy="${f(o.my - 650 * o.ms)}" r="${f(80 * o.ms + 40 * o.lock)}" fill="none" stroke="${C}" stroke-width="3" opacity="${f(a * 0.8)}" filter="url(#glowc)"/>`; }
  if (o.pov) s += `<g filter="url(#blur8)" opacity=".95"><path d="M -40 1920 L -40 1500 C 40 1460 150 1470 230 1560 C 280 1620 300 1760 310 1920 Z" fill="#0D1B2C"/><path d="M 230 1560 C 280 1620 300 1760 310 1920" stroke="${C}" stroke-width="4" fill="none" opacity=".7"/></g>`;
  return s;
}

// ------------------------------------------------------------------ primer plano del teléfono (E8)
function phoneClose(t) {
  const u = k(t, T.E8, T.E8 + 0.5); const z = L(0.78, 1.12, eo(u)) + 0.12 * k(t, T.E8 + 0.5, T.E9);
  const call = k(t, 35.2, 35.5);
  const vibOn = ((t - T.E8) % 0.9) < 0.55; const jx = vibOn ? 3.2 * Math.sin(t * 95) : 0, jr = vibOn ? 0.6 * Math.sin(t * 77) : 0;
  let s = `<rect x="-50" y="-50" width="1180" height="2020" fill="#0E1828"/>`;
  s += `<g transform="translate(540 1100) scale(${f(z)}) translate(-540 -1100)">`;
  s += `<g filter="url(#blur8)"><rect x="-200" y="200" width="1480" height="760" fill="#13233A"/><circle cx="880" cy="560" r="90" fill="${G}" opacity=".16"/><rect x="120" y="380" width="130" height="170" fill="#2A3D55" opacity=".8"/></g>`;
  s += `<path d="M -300 960 L 1380 960 L 1700 2100 L -620 2100 Z" fill="url(#wood)"/><path d="M -300 960 L 1380 960" stroke="#3A5272" stroke-width="5"/>`;
  s += `<ellipse cx="540" cy="1160" rx="${f(330 + 40 * call)}" ry="${f(170 + 20 * call)}" fill="url(#rgc)" opacity="${f(0.55 + 0.3 * call)}"/>`;
  // anillos de llamada sobre la mesa
  for (let i = 0; i < 3; i++) { const v = ((t - T.E8) * 0.9 + i / 3) % 1; s += `<ellipse cx="540" cy="1160" rx="${f(180 + v * 360)}" ry="${f(90 + v * 180)}" fill="none" stroke="${C}" stroke-width="3" opacity="${f((1 - v) * (0.35 + 0.4 * call))}"/>`; }
  s += `<g transform="translate(${f(540 + jx)} 1160) rotate(${f(-14 + jr)}) scale(1 .6)">
    <rect x="-140" y="-265" width="280" height="530" rx="38" fill="#05090F" transform="translate(10 26)" opacity=".6" filter="url(#soft)"/>
    <rect x="-140" y="-265" width="280" height="530" rx="38" fill="#121D2E" stroke="#2E4566" stroke-width="4"/>
    <rect x="-124" y="-249" width="248" height="498" rx="28" fill="url(#screenG)"/>
    <circle cx="0" cy="-40" r="${f(62 + 6 * Math.sin(t * 9))}" fill="none" stroke="${I}" stroke-opacity=".35" stroke-width="3"/>
    <circle cx="0" cy="-40" r="50" fill="${I}" fill-opacity=".14"/>
    <path transform="translate(0 -40) rotate(${f(vibOn ? 8 * Math.sin(t * 40) : 0)})" d="M -22 -18 C -18 -26 -10 -26 -6 -20 L 0 -10 C 2 -6 1 -2 -2 0 L -6 3 C -2 11 4 17 12 21 L 15 17 C 17 14 21 13 25 15 L 34 21 C 40 25 40 33 32 37 C 18 44 -4 34 -18 18 C -30 4 -32 -8 -22 -18 Z" fill="${I}"/>
    <rect x="-70" y="80" width="140" height="14" rx="7" fill="${I}" opacity=".35"/><rect x="-46" y="106" width="92" height="10" rx="5" fill="${I}" opacity=".2"/>
    <circle cx="-62" cy="190" r="26" fill="#E05A5A" opacity=".0"/><circle cx="62" cy="190" r="26" fill="${C}" opacity=".9"/></g>`;
  if (vibOn) for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) s += `<path d="M ${540 + sd * (215 + i * 26)} ${1110 + sd * 30} q ${sd * 10} 30 0 60" stroke="${I}" stroke-opacity="${f(0.5 - i * 0.2)}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  s += `</g>`;
  return s;
}

// ------------------------------------------------------------------ perfil con teléfono (E9b)
function phoneProfile(t) {
  const w = eio(k(t, 41.5, 42.7)); const z = L(1, 1.06, k(t, T.E9b, T.E10));
  const p = protaProfile({ eyesClosed: true, phone: true }); DEFS.push(p.defs);
  let s = `<rect x="-50" y="-50" width="1180" height="2020" fill="url(#bgCold)"/>`;
  s += `<rect x="-50" y="-50" width="1180" height="2020" fill="url(#bgWarm)" opacity="${f(w)}"/>`;
  s += `<g transform="translate(540 1000) scale(${f(z)}) translate(-540 -1000)">`;
  const ph = [500 - 10 * 2.6, 2606 - 640 * 2.6];
  for (let i = 0; i < 4; i++) { const v = ((t - T.E9b) * 0.75 + i / 4) % 1; const r = 60 + v * 380; if (t < T.E9b + 0.15) break;
    s += `<path d="M ${f(ph[0] - r * 0.7)} ${f(ph[1] - r * 0.7)} A ${f(r)} ${f(r)} 0 0 0 ${f(ph[0] - r * 0.7)} ${f(ph[1] + r * 0.7)}" stroke="${G}" stroke-width="5" fill="none" opacity="${f((1 - v) * 0.8)}" filter="url(#glowg)" stroke-linecap="round"/>`; }
  s += place(p.svg, 500, 2606, 2.6, `filter="url(#rimc)" opacity="${f(1 - w * 0.6)}"`);
  if (w > 0) s += place(p.svg, 500, 2606, 2.6, `filter="url(#rimg)" opacity="${f(w)}"`);
  s += `<rect x="-50" y="-50" width="1180" height="2020" fill="url(#warmWrap)" opacity="${f(w * 0.9)}" style="mix-blend-mode:soft-light"/>`;
  s += `</g>`;
  return s;
}

// ------------------------------------------------------------------ interfaz (HTML): logo, gancho, etiquetas, CTA
const SHD = 'text-shadow:0 4px 22px rgba(11,18,32,.95),0 1px 3px rgba(11,18,32,1)';
const ic = (type, col, size) => `<svg width="${size}" height="${size}" viewBox="0 0 40 40" style="flex:none;filter:drop-shadow(0 3px 10px rgba(11,18,32,.95))"><path d="${type === 'ok' ? 'M8 21 L17 30 L33 11' : 'M11 11 L29 29 M29 11 L11 29'}" stroke="${col}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const pop = (t, t0, d = 0.28) => { const u = k(t, t0, t0 + d); return { a: eo(u), s: L(0.86, 1, eo(u)) + 0.06 * Math.sin(Math.PI * u) }; };
function lab(t, t0, top, html, extra = '', out = 99) {
  if (t < t0 || t > out) return ''; const p = pop(t, t0); const fo = 1 - k(t, out - 0.2, out);
  return `<div style="position:absolute;left:60px;width:820px;top:${top}px;display:flex;justify-content:center;align-items:center;gap:22px;opacity:${f(p.a * fo)};transform:scale(${f(p.s)});transform-origin:50% 50%;${extra}">${html}</div>`;
}
const SG = (size, col, extra = '') => `font-family:'Space Grotesk';font-weight:700;font-size:${size}px;color:${col};letter-spacing:.04em;white-space:nowrap;line-height:1.02;${SHD};${extra}`;
function uiAt(t) {
  let h = `<div style="position:absolute;left:60px;top:262px;${SG(30, I, 'letter-spacing:.16em;opacity:.7;text-shadow:0 2px 10px rgba(11,18,32,.9)')}">MENTE Y MUNDO</div>`;
  // E1: gancho grande, visible desde el primer fotograma
  if (t < T.E2) {
    const hit = Math.exp(-Math.max(0, t - 3.9) * 5) * (t >= 3.9 ? 1 : 0); const pre = t < 0.05 ? 1 : 1;
    h += `<div style="position:absolute;left:60px;top:318px;width:820px;text-align:center;opacity:${pre}"><div style="${SG(128, I)}">NO ES</div>
      <div style="${SG(196, G, `text-shadow:0 0 ${f(40 + 60 * hit)}px rgba(231,169,75,${f(0.45 + 0.4 * hit)}),0 4px 22px rgba(11,18,32,.95);transform:scale(${f(1 + 0.08 * hit)});margin-top:-6px`)}">ELLA</div></div>`;
  }
  // E3
  h += lab(t, 11.08, 1190, `<span style="${SG(84, G, 'text-shadow:0 0 36px rgba(231,169,75,.45),0 4px 20px rgba(11,18,32,.95)')}">DELIRIO DE<br>CAPGRAS</span>`, 'text-align:center', T.E4);
  h += lab(t, 12.24, 1385, `<span style="${SG(48, I, 'letter-spacing:.12em')}">MUY POCO FRECUENTE</span>`, '', T.E4);
  // E4
  h += lab(t, 15.2, 1250, `<span style="${SG(76, C, 'text-shadow:0 0 30px rgba(32,200,232,.45),0 4px 20px rgba(11,18,32,.95)')}">LA RECONOZCO</span>${ic('ok', C, 76)}`, '', T.E5);
  // E5
  h += lab(t, 16.6, 1180, `<span style="${SG(40, I, 'letter-spacing:.18em')}">NORMALMENTE</span>`, '', T.E6);
  // E6
  h += lab(t, 23.2, 1170, `<span style="${SG(46, C)}">LA RECONOZCO</span>${ic('ok', C, 46)}`, 'justify-content:flex-start;width:440px', T.E7);
  h += lab(t, 25.65, 1170, `<span style="${SG(46, G, 'opacity:.4')}">LA SIENTO</span><span style="opacity:.4;display:flex">${ic('no', G, 46)}</span>`, 'left:520px;width:360px;justify-content:flex-start', T.E7);
  // E9
  h += lab(t, 41.7, 1200, `<span style="${SG(58, G, 'text-shadow:0 0 30px rgba(231,169,75,.45),0 4px 20px rgba(11,18,32,.95);text-align:center')}">POR TELÉFONO:<br><span style="font-size:92px">SÍ SON ELLOS</span></span>`, '', T.E10);
  // E10
  h += lab(t, 44.6, 1225, `<span style="${SG(96, G, 'text-shadow:0 0 30px rgba(231,169,75,.45),0 4px 20px rgba(11,18,32,.95)')}">VOZ</span>${ic('ok', G, 88)}`, 'justify-content:flex-start;left:110px;width:360px', T.E11);
  h += lab(t, 46.2, 1225, `<span style="${SG(96, G, 'opacity:.45')}">CARA</span><span style="opacity:.45;display:flex">${ic('no', G, 88)}</span>`, 'justify-content:flex-start;left:500px;width:400px', T.E11);
  // E12: compartir
  if (t >= 52.3 && t < T.E13 + 0.3) {
    const p = pop(t, 52.3); const pul = 1 + 0.05 * Math.sin((t - 52.3) * 5.5); const fo = 1 - k(t, T.E13, T.E13 + 0.3);
    h += `<div style="position:absolute;left:60px;top:1215px;width:820px;display:flex;align-items:center;justify-content:center;gap:28px;opacity:${f(p.a * fo)};transform:scale(${f(p.s)})">
      <div style="position:relative;width:140px;height:140px;transform:scale(${f(pul)})"><div style="position:absolute;inset:${f(-14 * ((t * 0.9) % 1))}px;border-radius:50%;border:3px solid rgba(32,200,232,${f(0.6 * (1 - ((t * 0.9) % 1)))})"></div>
      <svg viewBox="0 0 100 100" width="140" height="140"><circle cx="50" cy="50" r="46" fill="rgba(11,18,32,.6)" stroke="${C}" stroke-width="4"/><path d="M28 70 C 30 48, 44 38, 64 38" fill="none" stroke="${C}" stroke-width="8" stroke-linecap="round"/><path d="M58 24 L78 38 L58 52 Z" fill="${C}"/></svg></div>
      <span style="${SG(76, C, 'text-shadow:0 0 26px rgba(32,200,232,.45),0 4px 18px rgba(11,18,32,.95)')}">COMPÁRTELO</span></div>`;
  }
  // E13: síguenos + lema
  if (t >= 55.76) {
    const p = pop(t, 55.76, 0.32); const pul = 1 + 0.035 * Math.sin((t - 55.76) * 4.4);
    h += `<div style="position:absolute;left:60px;top:1150px;width:820px;text-align:center;opacity:${f(p.a)};transform:scale(${f(p.s * pul)});${SG(118, G, 'text-shadow:0 0 40px rgba(231,169,75,.45),0 4px 22px rgba(11,18,32,.95)')}">SÍGUENOS</div>`;
    const q = pop(t, 56.72, 0.4); const gx = L(-60, 160, k(t, 57.0, 58.6));
    h += `<div style="position:absolute;left:60px;top:1296px;width:820px;text-align:center;opacity:${f(q.a)};transform:scale(${f(q.s)});filter:drop-shadow(0 4px 16px rgba(11,18,32,.95)) drop-shadow(0 0 18px rgba(32,200,232,.25))">
      <span style="font-family:'Space Grotesk';font-weight:700;font-size:56px;line-height:1.08;letter-spacing:.04em;background:linear-gradient(100deg,#E9EEF4 0%,#E9EEF4 ${f(gx - 12)}%,#8FEAFB ${f(gx)}%,#E9EEF4 ${f(gx + 12)}%,#E9EEF4 100%);-webkit-background-clip:text;background-clip:text;color:transparent">NADA ES EXACTAMENTE<br>COMO PARECE</span></div>`;
  }
  return h;
}

// ------------------------------------------------------------------ fotograma
function sceneAt(t) {
  // E1 · plano sobre el hombro, la madre entra; empuje lento
  if (t < T.E2) {
    const u = eio(k(t, 0, T.E2)); const j = eo(k(t, 2.2, 2.6)) * 0.04;
    return ots(t, { s: L(1.05, 1.16, u) + j, cx: L(660, 668, u), cy: L(900, 905, u) }, { x: 700, y: L(1275, 1318, eio(k(t, 0.4, 3.4))), s: L(0.92, 0.98, eio(k(t, 0.4, 3.4))), smile: 0.5 }, { x: 250, y: 2590, s: L(1.7, 1.78, u) }) + grade(0, 0);
  }
  // E2 · plano medio de la madre + foto; trazo cian que encaja
  if (t < T.E2b) {
    const u = k(t, T.E2, T.E2b); const ph = eo(k(t, 5.2, 6.0));
    return mumMid(t, { warm: 1, mx: 640, my: 2190, ms: L(2.1, 2.2, u), keys: true, phx: L(150, 255, ph), phy: L(1080, 990, ph), phs: L(0.8, 1.5, ph), phg: 0.2, ol: eio(k(t, 6.0, 6.9)), pol: eio(k(t, 6.0, 6.9)), lock: k(t, 6.9, 7.18) });
  }
  // E2b · corte al protagonista de espaldas: hombros tensos, su luz se enfría
  if (t < T.E3) {
    const u = k(t, T.E2b, T.E3); const te = eo(k(t, T.E2b, T.E2b + 0.6));
    return `<g filter="url(#blur3)">${ots(t, { s: 0.95, cx: 700, cy: 960, warm: 1 - 0.3 * u }, { x: 700, y: 1290, s: 0.95, smile: 0.5 }, null)}</g>` +
      prota({ tension: te, breath: 0.5 }, 300, L(2956, 2930, u), L(2.6, 2.66, u)) + grade(0, 0.15 + 0.3 * te);
  }
  // E3 · congelado, tinte azul noche, alejamiento rápido
  if (t < T.E4) {
    const u = eo(k(t, T.E3, T.E3 + 0.65)); const d = k(t, T.E3 + 0.65, T.E4);
    const s = L(0.95, 0.74, u) + 0.03 * d;
    const sc = ots(t, { s, cx: L(700, 690, u), cy: L(960, 1000, u) }, { x: 700, y: 1290, s: 0.95, smile: 0.5, frozen: true }, null) +
      prota({ tension: 1, breath: 0.5 }, L(300, 250, u), L(2956, 2471, u) - 20 * d, L(2.6, 1.45, u) + 0.04 * d);
    const fl = Math.max(0, 1 - (t - T.E3) / 0.18);
    return `<g filter="url(#night)">${sc}</g><rect x="-50" y="-50" width="1180" height="2020" fill="${I}" opacity="${f(0.22 * fl)}"/>`;
  }
  // E4 · reconocimiento
  if (t < T.E5) {
    const fu = k(t, 13.85, 15.2);
    return head(t, { zoom: L(1.0, 1.04, k(t, T.E4, T.E5)), face: fu, vis: Math.min(1, fu * 1.6), cy: eo(k(t, 15.1, 15.45)), gd: 0, beam: 0 });
  }
  // E5 · normalmente: haz → dorado → mano y gráfica
  if (t < T.E6) {
    return head(t, { zoom: L(1.04, 0.98, k(t, T.E5, T.E6)), vis: 1, cy: 1, beam: eio(k(t, 16.6, 17.6)), gd: eo(k(t, 17.5, 17.9)), wave: k(t, 18.0, 20.2), hand: true, drops: k(t, 19.7, 20.6), jump: eo(k(t, 20.3, 20.9)), chartU: 0.35 + 0.65 * k(t, 19.8, 21.0) });
  }
  // E6 · con Capgras: el haz se rompe
  if (t < T.E7) {
    const fu = k(t, 22.15, 23.2);
    return head(t, { zoom: L(0.98, 1.03, k(t, T.E6, T.E7)), face: fu, vis: Math.min(1, fu * 1.6), cy: eo(k(t, 23.1, 23.4)), beam: k(t, 23.6, 24.4) * 1, brk: k(t, 24.6, 25.4), gd: 0, hand: true, drops: 0, jump: 0, chartU: 0.35 + 0.65 * k(t, 24.0, 25.8) });
  }
  // E7 · punto de vista: encaja pero no se siente; contorno duplicado en «impostora»
  if (t < T.E8) {
    const close = t >= 30.6; const drain = 0.6 * eio(k(t, 28.87, 30.4));
    const ms = close ? L(2.7, 2.8, k(t, 30.6, T.E8)) : L(2.05, 2.15, k(t, T.E7, 30.6));
    const mx = close ? 560 : 640, my = close ? 820 + 650 * ms - 60 : 2190;
    const sc = mumMid(t, { warm: 1 - drain, mx, my, ms, keys: !close, phx: close ? -400 : 255, phy: 990, phs: 1.5, phg: 0.2 * (1 - drain), ol: close ? 1 : eio(k(t, 26.9, 27.9)), pol: eio(k(t, 26.9, 27.9)), lock: close ? 0 : k(t, 27.9, 28.3), dup: eo(k(t, 32.02, 32.4)), pov: true });
    return `<g filter="url(#desat${Math.round(drain * 10)})">${sc}</g>` + grade(0, 0.25 * drain);
  }
  // E8 · relanzamiento: vibra el teléfono
  if (t < T.E9) {
    const fl = Math.max(0, 1 - (t - T.E8) / 0.35);
    return phoneClose(t) + `<rect x="-50" y="-50" width="1180" height="2020" fill="url(#flashC)" opacity="${f(fl)}" style="mix-blend-mode:screen"/>`;
  }
  // E9 · padres en la puerta (contorno duplicado) → al teléfono, la luz cálida le envuelve
  if (t < T.E9b) {
    const dup = eo(k(t, 38.32, 38.7)); const two = t >= 39.5;
    const c = two ? { s: L(1.5, 1.58, k(t, 39.5, T.E9b)), cx: 728, cy: 830 } : { s: L(1.0, 1.08, k(t, T.E9, 39.5)), cx: 690, cy: 930 };
    return ots(t, c, { x: 650, y: 1290, s: 0.92, smile: 0.55, keys: false, dup, dad: true, dx: 800, dy: 1295, ds: 0.96 }, two ? null : { x: 230, y: 2590, s: 1.6, te: 0.8 }) + grade(0, 0.1);
  }
  if (t < T.E10) return phoneProfile(t);
  // E10 · voz sí, cara no
  if (t < T.E11) {
    const fu = k(t, 45.4, 46.15);
    return head(t, { zoom: L(1.0, 1.05, k(t, T.E10, T.E11)), snd: k(t, 43.5, 44.5), earBeam: eio(k(t, 44.3, 44.85)), gd: eo(k(t, 44.8, 45.0)) * (1 - eo(k(t, 46.15, 46.5))), face: fu > 0 ? fu : -1, vis: fu > 0 ? Math.min(1, fu * 1.6) : 0, cy: eo(k(t, 46.1, 46.35)), beam: 0 });
  }
  // E11 · quietud: abre los brazos; la luz cálida sobre él se apaga; empuje lentísimo hacia la nuca
  if (t < T.E12) {
    const u = k(t, T.E11, T.E12); const z = L(1.0, 1.1, eio(u));
    const sc = ots(t, OTS0, { x: 700, y: 1275, s: 0.92, smile: L(0.5, 0.75, eio(k(t, 48.2, 49.4))), keys: false, arms: eio(k(t, 48.3, 49.8)) * 0.85 }, { x: 250, y: 2590, s: 1.7, warm: 1 - eio(k(t, 48.6, 51.4)) });
    return `<g transform="translate(250 1475) scale(${f(z)}) translate(-250 -1475)">${sc}</g>`;
  }
  // E12 · la foto se ilumina; la cámara se acerca
  if (t < T.E13) {
    const u = eio(k(t, T.E12, 52.8)); const v = k(t, 52.8, T.E13);
    const s = L(1.05, 2.3, u) + 0.18 * v; const cx = L(660, 240, u), cy = L(900, 675 + 100 / s, u);
    const arms = 0.85 * (1 - eio(k(t, T.E12, 53.5)));
    return ots(t, { s, cx, cy, pg: eo(k(t, 52.2, 52.9)) }, { x: 700, y: 1275, s: 0.92, smile: 0.7, keys: false, arms }, { x: L(250, -200, u), y: L(2590, 3300, u), s: 1.7 });
  }
  // E13 · vuelta al encuadre exacto del primer fotograma
  const u = eio(k(t, T.E13, 56.5));
  const s0 = 2.3 + 0.18; const s = L(s0, OTS0.s, u);
  return ots(t, { s, cx: L(240, OTS0.cx, u), cy: L(675 + 100 / s0, OTS0.cy, u), pg: 1 - u }, { x: 700, y: 1275, s: 0.92, smile: 0.5, keys: true }, { x: L(-200, 250, u), y: L(3300, 2590, u), s: 1.7 });
}


function staticDefs() {
  const rim = (id, col, dx) => `<filter id="${id}" x="-30%" y="-15%" width="160%" height="130%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="d"/><feOffset dx="${dx}" dy="-1" in="d" result="o"/><feComposite in="o" in2="SourceAlpha" operator="out" result="e"/><feGaussianBlur in="e" stdDeviation=".6" result="eb"/><feFlood flood-color="${col}"/><feComposite in2="eb" operator="in" result="r"/><feGaussianBlur in="r" stdDeviation="4" result="rg"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="rg"/><feMergeNode in="r"/></feMerge></filter>`;
  const glow = (id, sd) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur in="SourceGraphic" stdDeviation="${sd}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  let d = rim('rimc', C, -2.6) + rim('rimg', G, 2.6) + glow('glowc', 5) + glow('glowg', 6);
  d += `<filter id="dup" x="-30%" y="-20%" width="160%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feComposite in="d" in2="SourceAlpha" operator="out" result="ring"/><feFlood flood-color="${C}"/><feComposite in2="ring" operator="in" result="r"/><feOffset dx="13" dy="-8" in="r" result="ro"/><feGaussianBlur in="ro" stdDeviation="4" result="rb"/><feMerge><feMergeNode in="rb"/><feMergeNode in="rb"/><feMergeNode in="ro"/></feMerge></filter>`;
  d += `<filter id="blur8" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="8"/></filter><filter id="blur3"><feGaussianBlur stdDeviation="3"/></filter><filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter>`;
  d += `<filter id="night" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".06 .14 .04 0 .03  .1 .26 .08 0 .06  .16 .42 .16 0 .12  0 0 0 1 0"/></filter>`;
  for (let i = 0; i <= 10; i++) { const a = i / 10; const m = (id, x) => L(id, x, a); // identidad → frío desaturado
    d += `<filter id="desat${i}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${f(m(1, .2))} ${f(m(0, .45))} ${f(m(0, .08))} 0 0  ${f(m(0, .2))} ${f(m(1, .5))} ${f(m(0, .1))} 0 0  ${f(m(0, .2))} ${f(m(0, .48))} ${f(m(1, .2))} 0 ${f(m(0, .03))}  0 0 0 1 0"/></filter>`; }
  d += `<radialGradient id="rgc"><stop offset="0" stop-color="${C}" stop-opacity=".55"/><stop offset="1" stop-color="${C}" stop-opacity="0"/></radialGradient><radialGradient id="rgg"><stop offset="0" stop-color="${G}" stop-opacity=".6"/><stop offset="1" stop-color="${G}" stop-opacity="0"/></radialGradient>`;
  d += `<radialGradient id="warmG" cx=".6" cy=".4" r=".8"><stop offset="0" stop-color="${G}"/><stop offset="1" stop-color="${G}" stop-opacity="0"/></radialGradient>`;
  d += `<radialGradient id="bgBrain" cx=".5" cy=".47" r=".7"><stop offset="0" stop-color="#16304C"/><stop offset=".6" stop-color="#0F1E33"/><stop offset="1" stop-color="${N}"/></radialGradient>`;
  d += `<linearGradient id="headFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C}" stop-opacity=".1"/><stop offset="1" stop-color="${C}" stop-opacity=".03"/></linearGradient>`;
  d += `<radialGradient id="bgCold" cx=".45" cy=".45" r=".8"><stop offset="0" stop-color="#16304C"/><stop offset="1" stop-color="${N}"/></radialGradient><radialGradient id="bgWarm" cx=".35" cy=".45" r=".7"><stop offset="0" stop-color="#5A3E1E"/><stop offset=".55" stop-color="#2A2420"/><stop offset="1" stop-color="${N}" stop-opacity="0"/></radialGradient>`;
  d += `<radialGradient id="warmWrap" cx=".42" cy=".48" r=".55"><stop offset="0" stop-color="${G}"/><stop offset="1" stop-color="${G}" stop-opacity="0"/></radialGradient>`;
  d += `<radialGradient id="flashC" cx=".5" cy=".55" r=".7"><stop offset="0" stop-color="${C}" stop-opacity=".75"/><stop offset="1" stop-color="${C}" stop-opacity=".05"/></radialGradient>`;
  d += `<linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22344C"/><stop offset="1" stop-color="#0D1626"/></linearGradient><linearGradient id="screenG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A8FB0"/><stop offset="1" stop-color="#0E4A66"/></linearGradient>`;
  d += `<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  return d;
}
export async function build(svgEl, refs) {
  stage = svgEl; ui = refs.ui; grain = refs.grain; refs.defs.innerHTML = `<defs>${staticDefs()}</defs>`;
  // grano fino generado por código (PRNG con semilla)
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'); const im = g.createImageData(512, 512);
  let sd = 1234567; for (let i = 0; i < im.data.length; i += 4) { sd = (sd * 1103515245 + 12345) & 0x7fffffff; const v = sd >> 23; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); grain.style.backgroundImage = `url(${c.toDataURL()})`;
}
export function renderAt(t) {
  t = Math.max(0, Math.min(T.END - 0.001, t)); resetUid(); CID = 0; DEFS = [];
  const body = sceneAt(t);
  stage.innerHTML = `<defs>${DEFS.join('')}</defs>${body}`;
  ui.innerHTML = uiAt(t);
  const fr = Math.floor(t * 30); grain.style.backgroundPosition = `${(fr * 137) % 512}px ${(fr * 251) % 512}px`;
}
