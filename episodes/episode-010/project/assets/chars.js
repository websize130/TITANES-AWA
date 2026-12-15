// MENTE Y MUNDO · Episodio 010 — personajes y decorado dibujados por código (SVG), por capas animables.
// Coordenadas locales: origen en los pies (0,0), y hacia arriba negativa; altura adulta ≈ 700 (cabeza ≈ 1/7).
export const PAL = { night: '#0B1220', deep: '#152B42', cyan: '#20C8E8', gold: '#E7A94B', ice: '#E9EEF4' };
const K = {
  skin: '#E3C49A', skinSh: '#B48E68', skinDk: '#8C6B50', lip: '#B07A5E',
  greyH: '#C8CFD8', greyHSh: '#8D98A6', greyHHi: '#E9EEF4',
  darkH: '#121B2A', darkHHi: '#2A3D55',
  card: '#A9824C', cardSh: '#7A5D37', cardHi: '#C99D5C',
  blouse: '#1D3550', blouseSh: '#13253A', trou: '#18233A', trouSh: '#101828', shoe: '#0E1522',
  hood: '#152B42', hoodSh: '#0D1B2C', hoodHi: '#22456A', shirt: '#1B3858', shirtSh: '#122741',
  bag: '#5C4630', bagSh: '#3F3021', key: '#D9DEE6', eye: '#1A1F29',
};
const f = (n) => (Math.round(n * 10) / 10).toString();
const P = (pts) => pts.map((p) => (typeof p === 'string' ? p : f(p))).join(' ');
let UID = 0;
const uid = (s) => `${s}${++UID}`;
export const resetUid = () => { UID = 0; };

// degradados reutilizables (vertical: luz arriba, sombra abajo)
function defsFor(id, a, b, dir = 'v') {
  const [x2, y2] = dir === 'v' ? [0, 1] : dir === 'h' ? [1, 0] : [1, 1];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
}

// ---------------------------------------------------------------- cara de frente / tres cuartos (turn: -1..1, 0 = frente)
// o: { turn, smile, blink, female, older }
function face(o) {
  const tn = o.turn || 0, sm = o.smile || 0, bl = o.blink || 0;
  const cx = 0, cy = -650; const hw = 35 - Math.abs(tn) * 3; // media anchura
  const sx = (x) => cx + x * (1 - Math.abs(tn) * 0.25) + tn * 15; // los rasgos se desplazan hacia el giro
  const jaw = o.female ? 0 : 3;
  // contorno de la cara (lado que gira: mejilla menos ancha)
  const L = -hw + (tn > 0 ? tn * 6 : 0), R = hw + (tn < 0 ? tn * 6 : 0);
  const faceD = `M ${P([L, cy - 8])} C ${P([L - 1, cy - 40, -18, cy - 52, cx + tn * 4, cy - 52])} C ${P([18, cy - 52, R + 1, cy - 40, R, cy - 8])} C ${P([R - 1, cy + 22 + jaw, 14 + jaw, cy + 46, sx(0), cy + 50])} C ${P([-14 - jaw, cy + 46, L + 1, cy + 22 + jaw, L, cy - 8])} Z`;
  const ex = 13.5, ey = cy - 4;
  const eyeW = (side) => 5.6 * (1 - (side * tn > 0 ? 0 : Math.abs(tn) * 0.45));
  const eye = (side) => {
    const x = sx(side * ex), w = eyeW(side), h = 2.6 * (1 - bl);
    return `<path d="M ${P([x - w, ey])} C ${P([x - w * 0.5, ey - h - 0.6, x + w * 0.5, ey - h - 0.6, x + w, ey])} C ${P([x + w * 0.5, ey + h * 0.7, x - w * 0.5, ey + h * 0.7, x - w, ey])} Z" fill="${K.eye}"/>` +
      `<path d="M ${P([x - w - 1.2, ey - 0.6])} C ${P([x - w * 0.4, ey - 4.2 - (1 - bl) * 0.4, x + w * 0.5, ey - 4.2, x + w + 1.4, ey - 0.8])}" fill="none" stroke="${K.skinDk}" stroke-width="1.1" stroke-linecap="round" opacity=".75"/>` +
      (bl < 0.5 ? `<circle cx="${f(x + w * 0.25)}" cy="${f(ey - 0.8)}" r="0.8" fill="${PAL.ice}" opacity=".7"/>` : '');
  };
  const brow = (side) => {
    const x = sx(side * ex), w = eyeW(side) + 2.5, y = ey - 10 - (o.female ? 0 : 0.5);
    return `<path d="M ${P([x - w * side * -1 - side * 0, y + 1.2])} Q ${P([x, y - 2.4, x + w * side, y + 1.6])}" fill="none" stroke="${o.browCol || K.greyHSh}" stroke-width="${o.female ? 1.6 : 2.4}" stroke-linecap="round"/>`;
  };
  const nx = sx(0) + tn * 5;
  const nose = `<path d="M ${P([nx - 1 + tn * 2, ey + 2])} C ${P([nx + tn * 3, ey + 12, nx + 4 + tn * 4, ey + 17, nx + 2 + tn * 3, ey + 21])}" fill="none" stroke="${K.skinSh}" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M ${P([nx - 5 + tn * 2, ey + 22])} C ${P([nx - 2 + tn * 2, ey + 24, nx + 2 + tn * 2, ey + 24, nx + 5 + tn * 2, ey + 21.5])}" fill="none" stroke="${K.skinDk}" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>`;
  const my = ey + 33, mw = 9.5 + sm * 1.5, mx = sx(0) + tn * 3;
  const mouth = `<path d="M ${P([mx - mw, my - sm * 1.6])} Q ${P([mx, my + 2.2 + sm * 2.6, mx + mw, my - sm * 1.6])}" fill="none" stroke="${K.lip}" stroke-width="2" stroke-linecap="round"/>` +
    `<path d="M ${P([mx - mw * 0.7, my + 3.2 + sm])} Q ${P([mx, my + 6 + sm, mx + mw * 0.7, my + 3.2 + sm])}" fill="none" stroke="${K.skinSh}" stroke-width="1" stroke-linecap="round" opacity=".55"/>`;
  const age = o.older ? `<g fill="none" stroke="${K.skinSh}" stroke-width=".9" stroke-linecap="round" opacity=".55">
      <path d="M ${P([sx(-ex) - 4, ey + 5])} q 4 2.5 8 .5"/><path d="M ${P([sx(ex) - 4, ey + 5.5])} q 4 2.5 8 .5"/>
      <path d="M ${P([sx(-10) - 2, ey + 18])} q -2 8 1 14"/><path d="M ${P([sx(10) + 2, ey + 18])} q 2 8 -1 14"/></g>` : '';
  // sombra del lado opuesto a la luz y del mentón
  const sh = `<path d="${faceD}" fill="url(#${o.gid}fs)" opacity=".85"/>`;
  return { faceD, parts: `${sh}${age}<g class="eyes">${eye(-1)}${eye(1)}</g>${brow(-1)}${brow(1)}${nose}${mouth}` };
}

// ---------------------------------------------------------------- utilidades de anatomía
// cápsula cónica entre dos puntos (miembro): anchos w1 en p1 y w2 en p2, extremos redondeados
function limb(p1, p2, w1, w2) {
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1], L = Math.hypot(dx, dy) || 1; const nx = -dy / L, ny = dx / L, ux = dx / L, uy = dy / L;
  const a = [p1[0] + nx * w1, p1[1] + ny * w1], b = [p2[0] + nx * w2, p2[1] + ny * w2], c = [p2[0] - nx * w2, p2[1] - ny * w2], d = [p1[0] - nx * w1, p1[1] - ny * w1];
  return `M ${P(a)} L ${P(b)} C ${P([b[0] + ux * w2 * 1.3, b[1] + uy * w2 * 1.3, c[0] + ux * w2 * 1.3, c[1] + uy * w2 * 1.3])} ${P(c)} L ${P(d)} C ${P([d[0] - ux * w1 * 1.3, d[1] - uy * w1 * 1.3, a[0] - ux * w1 * 1.3, a[1] - uy * w1 * 1.3])} ${P(a)} Z`;
}
// tubo suave a lo largo de una polilínea (brazo entero sin costuras)
function tube(pts, ws) {
  const n = pts.length; const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l, ny = dx / l; L.push([pts[i][0] + nx * ws[i], pts[i][1] + ny * ws[i]]); R.push([pts[i][0] - nx * ws[i], pts[i][1] - ny * ws[i]]);
  }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let d = `M ${P(L[0])}`; for (let i = 1; i < n - 1; i++) d += ` Q ${P([...L[i], ...mid(L[i], L[i + 1])])}`; d += ` L ${P(L[n - 1])}`;
  const e = pts[n - 1], e2 = pts[n - 2]; const ux = e[0] - e2[0], uy = e[1] - e2[1], ul = Math.hypot(ux, uy) || 1, k = ws[n - 1] * 1.2;
  d += ` C ${P([L[n - 1][0] + ux / ul * k, L[n - 1][1] + uy / ul * k, R[n - 1][0] + ux / ul * k, R[n - 1][1] + uy / ul * k])} ${P(R[n - 1])}`;
  for (let i = n - 2; i > 0; i--) d += ` Q ${P([...R[i], ...mid(R[i], R[i - 1])])}`; d += ` L ${P(R[0])} Z`;
  return d;
}
const rotAbout = (c, a) => (p) => { const dx = p[0] - c[0], dy = p[1] - c[1], co = Math.cos(a), si = Math.sin(a); return [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co]; };
const mir = (pts, s) => pts.map((p) => [p[0] * s, p[1]]);
// mano relajada (vista lateral-frontal), apuntando hacia abajo desde la muñeca
function hand(w, dir, s, col, sh) {
  const r = rotAbout(w, dir); const q = (x, y) => r([w[0] + x * s, w[1] + y]);
  return `<path d="M ${P(q(-8, 0))} C ${P([...q(-11, 14), ...q(-10, 28), ...q(-3, 36)])} C ${P([...q(2, 38), ...q(7, 33), ...q(8, 24)])} L ${P(q(11, 14))} C ${P([...q(12, 9), ...q(9, 2), ...q(7, 0)])} Z" fill="${col}"/>` +
    `<path d="M ${P(q(-6, 18))} C ${P([...q(-5, 26), ...q(-2, 32), ...q(1, 34)])}" fill="none" stroke="${sh}" stroke-width="1" opacity=".6"/>`;
}

// ---------------------------------------------------------------- madre / padre (de frente o 3/4)
// o: { who: 'mother'|'father', turn, smile, blink, armsOpen (0..1), keys, bag, breath (0..1) }
export function adult(o) {
  const M = o.who !== 'father'; const g = uid('a'); const tn = o.turn || 0; const ao = o.armsOpen || 0; const br = o.breath || 0;
  const fc = face({ turn: tn, smile: o.smile, blink: o.blink, female: M, older: true, gid: g, browCol: M ? K.greyHSh : '#7E8996' });
  const top = M ? K.card : K.shirt, topSh = M ? K.cardSh : K.shirtSh, topHi = M ? K.cardHi : '#2A5079';
  // medidas (cabeza = 100; altura 700)
  const shX = M ? 70 : 84, shY = -560 - br * 2, waX = M ? 50 : 62, waY = -440, hiX = M ? 64 : 64, hiY = -372, hem = M ? -318 : -372;
  const narrow = 1 - Math.abs(tn) * 0.12; const X = (x) => x * narrow + tn * (x > 0 ? -6 : 6) * 0;
  const defs = `<linearGradient id="${g}fs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8C6B50" stop-opacity="0"/><stop offset="1" stop-color="#8C6B50" stop-opacity=".5"/></linearGradient>` +
    `<linearGradient id="${g}sk" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#EBCFA8"/><stop offset=".6" stop-color="#E0BF95"/><stop offset="1" stop-color="#B99572"/></linearGradient>` +
    `<linearGradient id="${g}side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${PAL.night}" stop-opacity="0"/><stop offset=".55" stop-color="${PAL.night}" stop-opacity="0"/><stop offset="1" stop-color="${PAL.night}" stop-opacity=".5"/></linearGradient>` +
    defsFor(g + 'top', topHi, topSh) + defsFor(g + 'tr', '#1C2942', K.trouSh) + defsFor(g + 'hair', M ? K.greyHHi : '#D3D9E0', K.greyHSh);
  // piernas: cápsulas cadera→rodilla→tobillo (pantalón recto), ligero contrapposto
  const trou = `<path d="M ${-hiX} ${hiY} C ${-hiX + 2} -300 -46 -220 -44 -190 C -42 -120 -36 -60 -34 -28 L -10 -28 C -9 -80 -8 -150 -6 -200 C -4 -260 -2 -310 0 -328 C 2 -310 4 -260 6 -200 C 8 -150 9 -80 10 -28 L 34 -28 C 36 -60 42 -120 44 -190 C 46 -220 ${hiX - 2} -300 ${hiX} ${hiY} Z" fill="url(#${g}tr)"/>` +
    `<path d="M -26 -330 C -26 -260 -24 -200 -22 -120" stroke="${PAL.night}" stroke-width="1.2" fill="none" opacity=".35"/><path d="M 30 -330 C 30 -260 27 -200 24 -120" stroke="${PAL.night}" stroke-width="1.2" fill="none" opacity=".35"/>`;
  const shoe = (x, s) => `<path d="M ${P([x - 17 * s, -30])} C ${P([x - 20 * s, -12, x - 22 * s, -2, x - 12 * s, 0])} L ${P([x + 16 * s, 0])} C ${P([x + 24 * s, -2, x + 20 * s, -14, x + 16 * s, -30])} Z" fill="${K.shoe}"/>`;
  const feet = shoe(-22, 1) + shoe(22, 1);
  // torso: trapecio inclinado → hombro → costado → cintura → cadera/bajo
  const torsoD = `M -15 -588 C -40 -584 ${-shX + 10} ${shY - 14} ${-shX} ${shY} C ${-shX - 4} ${shY + 20} ${-shX + 4} -525 ${-shX + 6} -512 C ${-shX + 10} -480 ${-waX - 2} -460 ${-waX} ${waY} C ${-waX} -415 ${-hiX + 2} -395 ${-hiX} ${hiY} L ${-hiX - (M ? 4 : 0)} ${hem} C -30 ${hem + 6} 30 ${hem + 6} ${hiX + (M ? 4 : 0)} ${hem} L ${hiX} ${hiY} C ${hiX - 2} -395 ${waX} -415 ${waX} ${waY} C ${waX + 2} -460 ${shX - 10} -480 ${shX - 6} -512 C ${shX - 4} -525 ${shX + 4} ${shY + 20} ${shX} ${shY} C ${shX - 10} ${shY - 14} 40 -584 15 -588 Z`;
  let torso = `<path d="${torsoD}" fill="url(#${g}top)"/>`;
  if (M) {
    torso += `<path d="M -15 -588 L 0 -512 L 15 -588 Z" fill="${K.blouse}"/>` +
      `<path d="M -15 -588 C -8 -540 -4 -470 -8 ${hem + 4} M 15 -588 C 8 -540 4 -470 8 ${hem + 4}" fill="none" stroke="${K.cardSh}" stroke-width="3.5"/>` +
      `<g stroke="${K.cardSh}" stroke-width="1" opacity=".28">${[-44, -32, 32, 44].map((x) => `<path d="M ${x} -540 C ${x * 0.94} -470 ${x * 0.92} -420 ${x * 1.1} ${hem + 6}"/>`).join('')}</g>` +
      `<path d="M ${P([-hiX - 4, hem + 14])} C -20 ${hem + 22} 20 ${hem + 22} ${P([hiX + 4, hem + 14])} L ${P([hiX + 4, hem])} C 20 ${hem + 6} -20 ${hem + 6} ${P([-hiX - 4, hem])} Z" fill="${K.cardSh}" opacity=".55"/>`;
  } else {
    torso += `<path d="M -16 -590 L -2 -560 L -24 -568 Z M 16 -590 L 2 -560 L 24 -568 Z" fill="${K.shirtSh}"/>` +
      `<line x1="0" y1="-560" x2="0" y2="${hiY}" stroke="${K.shirtSh}" stroke-width="1.6"/>${[0, 1, 2, 3].map((i) => `<circle cx="2" cy="${-540 + i * 42}" r="1.8" fill="${PAL.ice}" opacity=".45"/>`).join('')}` +
      `<path d="M ${-hiX} ${hiY - 6} C -20 ${hiY - 2} 20 ${hiY - 2} ${hiX} ${hiY - 6} L ${hiX} ${hiY + 6} C 20 ${hiY + 10} -20 ${hiY + 10} ${-hiX} ${hiY + 6} Z" fill="#141C2C"/><rect x="-7" y="${hiY - 5}" width="14" height="10" rx="2" fill="none" stroke="#8D98A6" stroke-width="1.5"/>` +
      `<path d="M -40 -540 C -38 -500 -30 -470 -32 -440 M 44 -520 C 40 -490 36 -470 36 -450" stroke="${K.shirtSh}" stroke-width="1.2" fill="none" opacity=".6"/>`;
  }
  torso += `<path d="${torsoD}" fill="url(#${g}side)"/>`;
  // brazos: cápsulas hombro→codo→muñeca, abrir = rotar desde el hombro
  const arm = (s) => {
    const sh = [s * (shX - 12), shY + 14]; const a = ao * s * -0.8; const r = rotAbout(sh, a);
    const el = r([s * (shX + 6), -432]); const fa = ao * s * 0.3; const r2 = rotAbout(el, fa);
    const wr = r2(r([s * (shX - 2 + (M && s > 0 ? -6 : 0)), -318]));
    const ad = tube([sh, el, wr], [17, 13, 10]);
    const sleeve = `<path d="${ad}" fill="url(#${g}top)"/><path d="${ad}" fill="${topSh}" opacity="${s > 0 ? 0.4 : 0.12}"/>` +
      `<path d="M ${P([el[0] - s * 10, el[1] - 4])} q ${s * 8} 6 ${s * 16} 2" stroke="${topSh}" stroke-width="1.4" fill="none" opacity=".7"/>`;
    const ang = Math.atan2(wr[1] - el[1], wr[0] - el[0]) - Math.PI / 2;
    const hd = hand([wr[0], wr[1] - 4], ang, s, K.skin, K.skinSh);
    const keys = (o.keys && s > 0) ? `<g transform="translate(${f(wr[0] + 2)} ${f(wr[1] + 30)})"><circle r="5" fill="none" stroke="${K.key}" stroke-width="1.6"/><path d="M 2 4 l 4 16 l 3 -1 l -1 -4 l 3 -1 l -1 -3 l -3 1 l -2 -9 Z" fill="${K.key}"/><path d="M -3 4 l -6 13 l 3 1 l 5 -12 Z" fill="${PAL.gold}" opacity=".9"/></g>` : '';
    return `<g class="arm${s < 0 ? 'L' : 'R'}">${sleeve}${hd}${keys}</g>`;
  };
  const bag = o.bag !== false && M ? `<path d="M -34 -578 C -48 -500 -70 -420 -86 -360" fill="none" stroke="${K.bagSh}" stroke-width="4.5"/>` +
    `<path d="M -112 -366 C -116 -318 -62 -310 -58 -364 C -70 -378 -100 -378 -112 -366 Z" fill="${K.bag}"/><path d="M -108 -352 C -94 -346 -76 -346 -62 -352" stroke="${K.bagSh}" stroke-width="1.5" fill="none"/>` : '';
  const neck = `<path d="M ${M ? -12 : -15} -614 L ${M ? -14 : -18} -584 C -6 -578 6 -578 ${M ? 14 : 18} -584 L ${M ? 12 : 15} -614 Z" fill="${K.skinSh}"/>` +
    `<path d="M ${M ? -12 : -15} -606 C -4 -596 4 -596 ${M ? 12 : 15} -606" stroke="${K.skinDk}" stroke-width="5" opacity=".35" fill="none"/>`;
  const ears = `<ellipse cx="${f(-34 + Math.max(0, tn) * 8)}" cy="-648" rx="5" ry="10" fill="${K.skinSh}"/><ellipse cx="${f(34 + Math.min(0, tn) * 8)}" cy="-648" rx="5" ry="10" fill="${K.skinSh}"/>`;
  let hairBack = '', hairFront = '';
  if (M) {
    hairBack = tn > 0.2 ? `<ellipse cx="${f(-38 + tn * 4)}" cy="-676" rx="17" ry="15" fill="url(#${g}hair)"/><path d="M ${f(-50 + tn * 4)} -680 q 12 -8 24 2" stroke="${K.greyHSh}" fill="none" stroke-width="1"/>` : '';
    hairFront = `<path d="M -39 -642 C -44 -690 -22 -712 ${f(tn * 6)} -712 C 24 -712 44 -690 39 -642 C 36 -660 30 -680 ${f(10 + tn * 6)} -688 C ${f(-4 + tn * 6)} -682 -24 -680 -32 -666 C -36 -658 -37 -650 -39 -642 Z" fill="url(#${g}hair)"/>` +
      `<g fill="none" stroke="${K.greyHSh}" stroke-width=".9" opacity=".55"><path d="M ${f(6 + tn * 6)} -706 C 20 -702 30 -690 35 -670"/><path d="M ${f(2 + tn * 6)} -706 C -16 -702 -28 -690 -34 -672"/><path d="M 10 -698 C 22 -694 28 -686 32 -674"/></g>`;
  } else {
    hairFront = `<path d="M -38 -648 C -42 -690 -24 -708 0 -708 C 24 -708 42 -690 38 -648 C 36 -666 30 -680 18 -686 C 10 -682 4 -690 0 -690 C -4 -690 -10 -682 -18 -686 C -30 -680 -36 -666 -38 -648 Z" fill="url(#${g}hair)"/>` +
      `<path d="M -38 -648 L -36 -628 L -33 -650 Z M 38 -648 L 36 -628 L 33 -650 Z" fill="${K.greyHSh}"/>`;
  }
  const ol = o.outline ? `<path d="${fc.faceD}" pathLength="1" stroke-dasharray="${f(o.outline)} 1.01" fill="none" stroke="${PAL.cyan}" stroke-width="${o.olw || 2.2}" stroke-linecap="round" filter="url(#glowc)"/>` : '';
  const head = `<g class="head">${hairBack}${ears}<path d="${fc.faceD}" fill="url(#${g}sk)"/>${fc.parts}${hairFront}${ol}</g>`;
  const body = `<g class="body">${trou}${feet}${torso}${bag}${arm(-1)}${arm(1)}${neck}</g>`;
  return { defs, svg: `<g class="adult">${body}${head}</g>` };
}

// ---------------------------------------------------------------- protagonista de espaldas (sudadera azul profundo, pelo corto oscuro)
// o: { tension (0..1 hombros subidos), turn (−1..1 giro leve de cabeza), breath }
export function protaBack(o = {}) {
  const g = uid('p'); const te = o.tension || 0; const tn = o.turn || 0; const br = o.breath || 0;
  const shY = -556 - te * 12 - br * 2; const shX = 92 - te * 4;
  const defs = defsFor(g + 'hd', K.hoodHi, K.hoodSh) + defsFor(g + 'hr', K.darkHHi, K.darkH) + defsFor(g + 'nk', K.skinSh, K.skinDk) +
    `<linearGradient id="${g}fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PAL.night}" stop-opacity="0"/><stop offset="1" stop-color="${PAL.night}" stop-opacity=".7"/></linearGradient>`;
  const torsoD = `M -18 -590 C -40 -584 ${-shX + 20} ${shY - 8} ${-shX} ${shY + 4} C ${-shX - 10} ${shY + 40} ${-shX - 6} -470 ${-shX + 6} -420 C ${-shX + 8} -380 ${-shX + 4} -330 ${-shX + 10} -280 L ${shX - 10} -280 C ${shX - 4} -330 ${shX - 8} -380 ${shX - 6} -420 C ${shX + 6} -470 ${shX + 10} ${shY + 40} ${shX} ${shY + 4} C ${shX - 20} ${shY - 8} 40 -584 18 -590 Z`;
  const arms = [-1, 1].map((s) => `<path d="${tube([[s * (shX - 14), shY + 18], [s * (shX + 2), -430], [s * (shX - 6), -300]], [20, 16, 13])}" fill="url(#${g}hd)"/>` +
    `<path d="M ${s * (shX - 16)} ${shY + 40} C ${s * (shX - 18)} -480 ${s * (shX - 14)} -420 ${s * (shX - 18)} -300" stroke="${K.hoodSh}" stroke-width="3" fill="none" opacity=".8"/>`).join('');
  const hood = `<path d="M -46 -588 C -60 -560 -48 -506 0 -496 C 48 -506 60 -560 46 -588 C 30 -598 -30 -598 -46 -588 Z" fill="${K.hoodSh}"/>` +
    `<path d="M -40 -584 C -50 -556 -38 -514 0 -506 C 38 -514 50 -556 40 -584" fill="none" stroke="${K.hoodHi}" stroke-width="2" opacity=".55"/>` +
    `<path d="M 0 -496 L 0 -290" stroke="${K.hoodSh}" stroke-width="1.6" opacity=".45"/><path d="M -60 -380 C -30 -372 30 -372 60 -380" stroke="${K.hoodSh}" stroke-width="1.4" fill="none" opacity=".4"/>`;
  const hx = tn * 6;
  const neck = `<path d="M ${-15 + hx} -616 L -17 -590 C -6 -586 6 -586 17 -590 L ${15 + hx} -616 Z" fill="url(#${g}nk)"/>`;
  const head = `<g class="head" transform="translate(${f(hx)} 0) rotate(${f(tn * 4)} 0 -620)"><ellipse cx="-35" cy="-648" rx="6" ry="12" fill="${K.skinSh}"/><ellipse cx="35" cy="-648" rx="6" ry="12" fill="${K.skinSh}"/>` +
    `<path d="M -36 -650 C -39 -696 -22 -712 0 -712 C 22 -712 39 -696 36 -650 C 35 -630 28 -618 20 -614 C 10 -609 -10 -609 -20 -614 C -28 -618 -35 -630 -36 -650 Z" fill="url(#${g}hr)"/>` +
    `<path d="M -19 -613 C -8 -617 8 -617 19 -613" stroke="${K.skinSh}" stroke-width="2.4" fill="none" opacity=".55"/>` +
    `<g fill="none" stroke="${K.darkHHi}" stroke-width="1.2" opacity=".6"><path d="M -10 -704 C -22 -690 -28 -670 -30 -648"/><path d="M 4 -706 C 14 -694 20 -676 22 -654"/><path d="M -2 -700 C -4 -684 -6 -664 -6 -640"/></g></g>`;
  return { defs, svg: `<g class="prota"><g class="body">${arms}<path d="${torsoD}" fill="url(#${g}hd)"/>${hood}<path d="M ${-shX + 10} -300 L ${shX - 10} -300 L ${shX - 10} -280 L ${-shX + 10} -280 Z" fill="${K.hoodSh}"/></g>${neck}${head}</g>` };
}

// ---------------------------------------------------------------- protagonista de perfil (mira a la derecha), opcional teléfono en la oreja
export function protaProfile(o = {}) {
  const g = uid('q'); const closed = o.eyesClosed ? 1 : 0;
  const defs = defsFor(g + 'hd', K.hoodHi, K.hoodSh) + defsFor(g + 'hr', K.darkHHi, K.darkH) + defsFor(g + 'sk', K.skinSh, K.skin, 'h') +
    `<linearGradient id="${g}fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${PAL.night}" stop-opacity="0"/><stop offset="1" stop-color="${PAL.night}" stop-opacity=".7"/></linearGradient>`;
  const torso = `<path d="M -16 -592 C -40 -586 -56 -566 -58 -540 C -62 -490 -62 -400 -56 -280 L 50 -280 C 54 -360 56 -440 48 -500 C 44 -540 36 -570 22 -590 Z" fill="url(#${g}hd)"/>` +
    `<path d="M -22 -594 C -50 -588 -64 -560 -60 -520 C -40 -522 -26 -540 -18 -560 Z" fill="${K.hoodSh}"/>`;
  const arm = o.phone ? `<path d="${tube([[-14, -548], [10, -440], [-6, -598]], [21, 16, 12])}" fill="url(#${g}hd)"/>` :
    `<path d="${tube([[-6, -548], [4, -428], [22, -310]], [21, 16, 12])}" fill="url(#${g}hd)"/>${hand([22, -306], -0.15, 1, K.skin, K.skinSh)}`;
  const neck = `<path d="M -10 -616 L -14 -588 L 20 -590 L 16 -612 Z" fill="${K.skinSh}"/>`;
  const prof = `M -32 -652 C -34 -694 -12 -712 8 -710 C 26 -708 36 -694 37 -676 C 38 -668 38 -662 40 -656 L 46 -641 C 47 -638 45 -636 41 -635 C 42 -631 41 -627 40 -624 C 43 -622 42 -619 39 -617 C 40 -612 38 -605 30 -601 C 20 -598 10 -603 4 -607 C -14 -612 -28 -628 -32 -652 Z`;
  const eye = closed ? `<path d="M 22 -658 C 25 -655 29 -655 31 -657" stroke="${K.eye}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` :
    `<path d="M 23 -659 C 26 -662 30 -661 31 -658 C 28 -656 25 -656 23 -659 Z" fill="${K.eye}"/>`;
  const feat = `${eye}<path d="M 19 -668 Q 26 -672 33 -669" stroke="${K.darkH}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
    `<path d="M 33 -625 L 39 -624" stroke="${K.lip}" stroke-width="1.6" stroke-linecap="round"/><path d="M 10 -640 C 16 -636 20 -632 22 -624" stroke="${K.skinSh}" stroke-width="1" fill="none" opacity=".6"/>` +
    `<ellipse cx="-6" cy="-646" rx="6" ry="11" fill="${K.skinSh}"/><path d="M -7 -652 c 3 2 3 8 0 10" stroke="${K.skinDk}" stroke-width="1" fill="none"/>`;
  const hair = `<path d="M -34 -648 C -38 -696 -14 -716 8 -714 C 26 -712 38 -700 37 -682 C 28 -690 16 -690 8 -688 C 4 -680 2 -668 -2 -662 C -10 -664 -16 -660 -20 -650 C -22 -636 -24 -624 -26 -616 C -32 -626 -34 -636 -34 -648 Z" fill="url(#${g}hr)"/>` +
    `<path d="M 6 -688 C 4 -678 3 -668 2 -660" stroke="${K.darkH}" stroke-width="4" stroke-linecap="round"/>`;
  const phone = o.phone ? `<path d="M -20 -672 L -6 -676 L 2 -612 L -12 -608 Z" fill="${PAL.night}" stroke="#2A3D55" stroke-width="1.5"/><path d="M -18 -596 C -24 -606 -22 -622 -16 -632 L -4 -636 C 0 -634 0 -630 -4 -628 L -10 -626 C -4 -624 -2 -620 -6 -618 L -10 -617 C -5 -614 -4 -610 -8 -608 C -6 -604 -8 -598 -12 -594 Z" fill="${K.skin}"/><path d="M -10 -626 L -15 -625 M -10 -617 L -15 -616 M -8 -608 L -13 -607" stroke="${K.skinSh}" stroke-width="1" fill="none"/>` : '';
  return { defs, svg: `<g class="prota"><g class="body">${torso}${o.phone ? '' : arm}</g>${neck}<g class="head"><path d="${prof}" fill="url(#${g}sk)"/>${feat}${hair}</g>${o.phone ? arm + phone : ''}</g>` };
}

// ---------------------------------------------------------------- salón de noche con puerta al pasillo (lienzo 1080×1920)
// o: { door (0..1 apertura), warm (0..1 luz del pasillo), lamp (0..1), photoGlow (0..1), phoneOn (0..1) }
export function room(o = {}) {
  const g = uid('r'); const dw = o.warm ?? 1, lp = o.lamp ?? 1, pg = o.photoGlow ?? 0, ph = o.phoneOn ?? 0, dr = o.door ?? 1;
  const defs = `<linearGradient id="${g}wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E1A2C"/><stop offset="1" stop-color="#152B42"/></linearGradient>
  <linearGradient id="${g}floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101C2E"/><stop offset="1" stop-color="#0B1220"/></linearGradient>
  <linearGradient id="${g}hall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2C27A"/><stop offset=".55" stop-color="#E7A94B"/><stop offset="1" stop-color="#9C6A2C"/></linearGradient>
  <radialGradient id="${g}spill" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#E7A94B" stop-opacity=".55"/><stop offset="1" stop-color="#E7A94B" stop-opacity="0"/></radialGradient>
  <radialGradient id="${g}lamp" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#E7A94B" stop-opacity=".45"/><stop offset="1" stop-color="#E7A94B" stop-opacity="0"/></radialGradient>
  <radialGradient id="${g}cy" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#20C8E8" stop-opacity=".6"/><stop offset="1" stop-color="#20C8E8" stop-opacity="0"/></radialGradient>`;
  const doorX = 560, doorY = 520, doorW = 300, doorH = 760; const floorY = 1280;
  const svg = `<g class="room">
  <rect x="-900" y="-400" width="2880" height="${floorY + 400}" fill="url(#${g}wall)"/>
  <g stroke="#1A3250" stroke-width="2" opacity=".5">${[120, 260, 400].map((x) => `<line x1="${x}" y1="0" x2="${x}" y2="${floorY}"/>`).join('')}</g>
  <rect x="-900" y="${floorY}" width="2880" height="1400" fill="url(#${g}floor)"/>
  <line x1="-900" y1="${floorY}" x2="1980" y2="${floorY}" stroke="#20324A" stroke-width="6"/>
  <g class="hall"><rect x="${doorX}" y="${doorY}" width="${doorW}" height="${doorH}" fill="url(#${g}hall)" opacity="${f(0.35 + 0.65 * dw)}"/>
    <path d="M ${doorX + 30} ${doorY + doorH} L ${doorX + 120} ${doorY + 300} L ${doorX + 180} ${doorY + 300} L ${doorX + doorW - 30} ${doorY + doorH} Z" fill="#F6D49A" opacity="${f(0.18 * dw)}"/>
    <rect x="${doorX + 120}" y="${doorY + 150}" width="60" height="150" fill="#C98E3E" opacity=".5"/></g>
  <path d="M ${doorX} ${doorY} L ${doorX - 150 * dr} ${doorY - 26 * dr} L ${doorX - 150 * dr} ${doorY + doorH + 30 * dr} L ${doorX} ${doorY + doorH} Z" fill="#1C3352"/>
  <circle cx="${f(doorX - 130 * dr)}" cy="${doorY + 400}" r="6" fill="#E7A94B" opacity=".8"/>
  <rect x="${doorX - 22}" y="${doorY - 22}" width="${doorW + 44}" height="${doorH + 22}" fill="none" stroke="#1E3A5C" stroke-width="22"/>
  <path d="M ${doorX} ${floorY} L ${doorX - 260} ${floorY + 640} L ${doorX + doorW + 260} ${floorY + 640} L ${doorX + doorW} ${floorY} Z" fill="url(#${g}spill)" opacity="${f(dw)}"/>
  <g class="photo" transform="translate(150 560)"><rect x="-8" y="-8" width="196" height="246" fill="#2A3D55"/><rect width="180" height="230" fill="#1B2D45"/>
        <clipPath id="${g}pc"><rect width="180" height="230"/></clipPath><g clip-path="url(#${g}pc)"><rect width="180" height="230" fill="#2A4060"/><g transform="translate(92 ${f(100 + 650 * 0.62)}) scale(.62)">${o.photoSvg || ''}</g><rect width="180" height="230" fill="#E7A94B" opacity="${f(0.08 + 0.35 * pg)}"/></g></g>
  <ellipse cx="960" cy="760" rx="260" ry="260" fill="url(#${g}lamp)" opacity="${f(lp)}"/>
  <g class="lamp"><line x1="960" y1="790" x2="960" y2="${floorY + 60}" stroke="#2A3D55" stroke-width="7"/><ellipse cx="960" cy="${floorY + 62}" rx="46" ry="10" fill="#1E3048"/>
    <path d="M 912 790 L 928 720 L 992 720 L 1008 790 Z" fill="#E9D3A8" opacity="${f(0.4 + 0.6 * lp)}"/></g>
  <g class="sofa"><path d="M -60 1150 C -60 1110 -40 1100 0 1100 L 430 1100 C 470 1100 480 1120 480 1150 L 480 1300 L -60 1300 Z" fill="#1A2F4A"/>
    <path d="M -60 1200 L 500 1200 C 520 1200 530 1215 530 1235 L 530 1340 L -60 1340 Z" fill="#203A5A"/><rect x="-60" y="1340" width="590" height="22" fill="#0E1828"/></g>
  <g class="table"><path d="M 600 1430 L 940 1430 L 980 1468 L 560 1468 Z" fill="#2A3A50"/><rect x="580" y="1468" width="380" height="12" fill="#18263A"/>
    <line x1="600" y1="1480" x2="596" y2="1560" stroke="#18263A" stroke-width="8"/><line x1="940" y1="1480" x2="944" y2="1560" stroke="#18263A" stroke-width="8"/>
    <g class="phone" transform="translate(760 1446) rotate(-8)"><rect x="-34" y="-12" width="68" height="24" rx="5" fill="#0B1220" stroke="#2A3D55" stroke-width="2"/>
      <rect x="-30" y="-9" width="60" height="18" rx="3" fill="#20C8E8" opacity="${f(ph * 0.9)}"/></g>
    <ellipse cx="760" cy="1446" rx="90" ry="40" fill="url(#${g}cy)" opacity="${f(ph)}"/></g>
  </g>`;
  return { defs, svg };
}
