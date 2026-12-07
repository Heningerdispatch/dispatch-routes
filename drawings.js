// Damage and injury drawings for the crew incident report: crisp black line art on white (the crew circles on top in red).
// body (front/back), truck (crew-cab pickup: both sides, top, front, rear), trailer (flat deck: both sides, top, front, rear),
// other (the other vehicle: an SUV, same five views). Drawn here, no outside pictures.

const K = '#111', FILL = '#f2f2f2', GLASS = '#c9d1d8', TIRE = '#1b1b1b';
const ST = `fill="${FILL}" stroke="${K}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
const LN = w => `fill="none" stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const GL = `fill="${GLASS}" stroke="${K}" stroke-width="1.4" stroke-linejoin="round"`;
const LB = (x, y, t, s = 11) => `<text x="${x}" y="${y}" font-family="Arial, sans-serif" font-size="${s}" font-weight="bold" fill="#333" text-anchor="middle" letter-spacing=".5">${t}</text>`;
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#fff"/>${inner}</svg>`;
const flip = (w, g) => `<g transform="translate(${w},0) scale(-1,1)">${g}</g>`;
const at = (x, y, g, s = 1) => `<g transform="translate(${x},${y})${s !== 1 ? ` scale(${s})` : ''}">${g}</g>`;

// Side-view wheel: tire, rim with spokes, hub.
const wheel = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${TIRE}"/><circle cx="${x}" cy="${y}" r="${r * .62}" fill="#fff" stroke="${K}" stroke-width="1.2"/>`
  + `<g stroke="${K}" stroke-width="1.6" stroke-linecap="round">${[0, 72, 144, 216, 288].map(a => { const t = (a - 90) * Math.PI / 180; return `<path d="M${(x + Math.cos(t) * r * .2).toFixed(1)} ${(y + Math.sin(t) * r * .2).toFixed(1)} L${(x + Math.cos(t) * r * .55).toFixed(1)} ${(y + Math.sin(t) * r * .55).toFixed(1)}"/>`; }).join('')}</g>`
  + `<circle cx="${x}" cy="${y}" r="${r * .17}" fill="#fff" stroke="${K}" stroke-width="1.2"/>`;
const tireEnd = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5" fill="${TIRE}"/>`;
const ground = (x1, x2, y) => `<path d="M${x1} ${y} H${x2}" stroke="#999" stroke-width="1" stroke-dasharray="4 4"/>`;

/* ---------- Crew-cab pickup (front at the left in the side view), 244 × 104 ---------- */
const PU_SIDE = `<g>
  <path ${ST} d="M5 84 L5 68 Q5 57 13 54 L22 51 Q52 46 84 44 L105 23 Q108 20 113 20 L167 20 Q172 20 172 25 L173 45 L236 45 Q240 45 240 49 L240 84 Q240 88 236 88 L219 88 A23 23 0 0 0 173 88 L76 88 A23 23 0 0 0 30 88 L9 88 Q5 88 5 84 Z"/>
  <path ${GL} d="M89 43 L107 25 L136 25 L136 43 Z"/><path ${GL} d="M140 25 L166 25 Q168 25 168 27 L168 43 L140 43 Z"/>
  <path ${LN(1.3)} d="M85 46 Q82 63 85 81 L138 81 L138 24 M138 81 L171 81 L171 46 M173 50 L240 50 M175 67 L238 67 M22 51 Q20 60 22 72 L60 72"/>
  <rect x="122" y="50" width="11" height="3" rx="1.5" fill="${K}"/><rect x="155" y="50" width="11" height="3" rx="1.5" fill="${K}"/>
  <path ${ST} d="M93 38 L84 37 Q80 37 80 41 L80 46 L90 45 Z"/>
  <path fill="#fff" stroke="${K}" stroke-width="1.3" d="M6 59 L22 54 L23 63 L7 65 Z"/><rect x="234" y="51" width="6" height="15" rx="1.5" fill="#fff" stroke="${K}" stroke-width="1.3"/>
  <rect x="2" y="70" width="13" height="19" rx="3" ${ST}/><rect x="232" y="75" width="12" height="13" rx="2" ${ST}/><rect x="198" y="54" width="8" height="8" rx="1.5" fill="none" stroke="${K}" stroke-width="1.1"/>
  <rect x="78" y="82" width="93" height="4" rx="2" fill="#fff" stroke="${K}" stroke-width="1.2"/>
  <path ${LN(1.4)} d="M26 87 A27 27 0 0 1 80 87 M169 87 A27 27 0 0 1 223 87"/>
  ${wheel(53, 85, 18)}${wheel(196, 85, 18)}</g>`;
const PU_TOP = `<g>
  <rect x="5" y="8" width="236" height="66" rx="16" ${ST}/>
  <path ${LN(1.2)} d="M20 16 Q34 41 20 66 M44 13 Q52 41 44 69 M84 9 V73"/>
  <path ${GL} d="M86 12 L110 18 L110 64 L86 70 Z"/><rect x="110" y="16" width="56" height="50" rx="6" ${ST}/><path ${GL} d="M166 18 L172 16 L172 66 L166 64 Z"/>
  <rect x="176" y="13" width="62" height="56" rx="3" fill="#fff" stroke="${K}" stroke-width="1.4"/>${[22, 30, 38, 46, 54, 62].map(y => `<path ${LN(.9)} d="M180 ${y} H234"/>`).join('')}
  <path ${ST} d="M92 9 L98 1 L104 1 L102 9 Z"/><path ${ST} d="M92 73 L98 81 L104 81 L102 73 Z"/>
  ${[[34, 3], [177, 3], [34, 73], [177, 73]].map(([x, y]) => tireEnd(x, y, 30, 6)).join('')}</g>`;
const PU_FRONT = `<g>
  <path ${ST} d="M24 22 Q26 18 32 18 L68 18 Q74 18 76 22 L84 46 L16 46 Z"/><path ${GL} d="M28 24 L72 24 L79 44 L21 44 Z"/>
  <path ${ST} d="M10 48 Q10 44 16 44 L84 44 Q90 44 90 48 L91 86 L9 86 Z"/>
  <rect x="24" y="52" width="52" height="20" rx="2" fill="#fff" stroke="${K}" stroke-width="1.4"/>${[57, 62, 67].map(y => `<path ${LN(1)} d="M27 ${y} H73"/>`).join('')}
  <rect x="11" y="52" width="12" height="9" rx="1.5" fill="#fff" stroke="${K}" stroke-width="1.3"/><rect x="77" y="52" width="12" height="9" rx="1.5" fill="#fff" stroke="${K}" stroke-width="1.3"/>
  <rect x="7" y="74" width="86" height="12" rx="3" ${ST}/><rect x="38" y="77" width="24" height="6" rx="1" fill="#fff" stroke="${K}" stroke-width="1"/>
  <path ${ST} d="M16 38 L5 37 Q2 37 2 40 L2 47 L14 47 Z"/><path ${ST} d="M84 38 L95 37 Q98 37 98 40 L98 47 L86 47 Z"/>
  ${tireEnd(12, 86, 15, 16)}${tireEnd(73, 86, 15, 16)}</g>`;
const PU_REAR = `<g>
  <path ${ST} d="M22 22 Q24 18 30 18 L70 18 Q76 18 78 22 L80 46 L20 46 Z"/><rect x="29" y="23" width="42" height="16" rx="3" ${GL.replace('stroke-width="1.4"', 'stroke-width="1.3"')}/>
  <path ${ST} d="M10 46 L90 46 L90 80 L10 80 Z"/><path ${LN(1.2)} d="M16 50 H84 V76 H16 Z"/><rect x="44" y="53" width="12" height="5" rx="1" fill="#fff" stroke="${K}" stroke-width="1.1"/>
  <rect x="10" y="48" width="6" height="17" rx="1.5" fill="#fff" stroke="${K}" stroke-width="1.3"/><rect x="84" y="48" width="6" height="17" rx="1.5" fill="#fff" stroke="${K}" stroke-width="1.3"/>
  <rect x="8" y="78" width="84" height="10" rx="2.5" ${ST}/><rect x="45" y="88" width="10" height="5" fill="${K}"/>
  <path ${ST} d="M18 38 L7 37 Q4 37 4 40 L4 46 L16 46 Z"/><path ${ST} d="M82 38 L93 37 Q96 37 96 40 L96 46 L84 46 Z"/>
  ${tireEnd(12, 86, 15, 16)}${tireEnd(73, 86, 15, 16)}</g>`;

/* ---------- Flat deck trailer (coupler at the left in the side view), 250 × 104 ---------- */
const TR_SIDE = `<g>
  <path ${LN(3)} d="M10 76 L74 72"/><path ${ST} d="M2 74 Q2 70 6 70 L14 70 L14 78 L6 78 Q2 78 2 74 Z"/>
  <rect x="28" y="62" width="6" height="30" ${ST}/><rect x="24" y="92" width="14" height="4" rx="1" fill="${K}"/><path ${LN(1.4)} d="M31 62 V56 M27 56 H35"/>
  <rect x="72" y="62" width="172" height="10" ${ST}/><path ${LN(1.2)} d="M72 72 L72 78 L244 78 L244 72"/>${[92, 112, 132, 222].map(x => `<rect x="${x}" y="64" width="5" height="6" fill="none" stroke="${K}" stroke-width="1"/>`).join('')}
  <path ${ST} d="M244 62 L244 22 L252 22 L250 72 L244 72 Z"/><path ${LN(.9)} d="M246 28 H250 M246 36 H250 M246 44 H250 M246 52 H250"/>
  <path ${ST} d="M146 79 Q150 58 170 60 L185 60 Q205 58 210 79 Z"/><rect x="236" y="65" width="6" height="5" fill="#fff" stroke="${K}" stroke-width="1"/>
  ${wheel(163, 86, 14)}${wheel(193, 86, 14)}</g>`;
const TR_TOP = `<g>
  <path ${LN(3)} d="M10 41 L72 8 M10 41 L72 74"/><circle cx="8" cy="41" r="5" ${ST}/><rect x="28" y="34" width="10" height="14" rx="2" ${ST}/>
  <rect x="72" y="4" width="172" height="74" rx="2" ${ST}/>${[14, 24, 34, 44, 54, 64].map(y => `<path ${LN(.9)} d="M74 ${y} H242"/>`).join('')}
  <rect x="244" y="6" width="8" height="26" ${ST}/><rect x="244" y="50" width="8" height="26" ${ST}/>
  ${[[148, 0], [148, 78]].map(([x, y]) => `<rect x="${x}" y="${y}" width="62" height="4" rx="2" ${ST}/>`).join('')}</g>`;
const TR_FRONT = `<g>
  <rect x="6" y="62" width="88" height="10" ${ST}/><path ${ST} d="M2 60 Q2 50 10 50 L10 62 L2 62 Z M98 60 Q98 50 90 50 L90 62 L98 62 Z"/>
  <path ${LN(3)} d="M20 72 L50 82 L80 72"/><rect x="46" y="66" width="8" height="26" ${ST}/><rect x="42" y="92" width="16" height="4" rx="1" fill="${K}"/><circle cx="50" cy="82" r="4" ${ST}/>
  ${tireEnd(2, 72, 10, 22)}${tireEnd(88, 72, 10, 22)}</g>`;
const TR_REAR = `<g>
  <rect x="6" y="62" width="88" height="10" ${ST}/><path ${ST} d="M2 60 Q2 50 10 50 L10 62 L2 62 Z M98 60 Q98 50 90 50 L90 62 L98 62 Z"/>
  <rect x="12" y="22" width="26" height="40" ${ST}/><rect x="62" y="22" width="26" height="40" ${ST}/>${[30, 38, 46, 54].map(y => `<path ${LN(.9)} d="M14 ${y} H36 M64 ${y} H86"/>`).join('')}
  <rect x="7" y="64" width="6" height="6" fill="#fff" stroke="${K}" stroke-width="1"/><rect x="87" y="64" width="6" height="6" fill="#fff" stroke="${K}" stroke-width="1"/><rect x="42" y="72" width="16" height="7" fill="#fff" stroke="${K}" stroke-width="1"/>
  ${tireEnd(2, 72, 10, 22)}${tireEnd(88, 72, 10, 22)}</g>`;

/* ---------- SUV, the other vehicle (front at the left), 232 × 104 ---------- */
const SUV_SIDE = `<g>
  <path ${ST} d="M6 82 L6 70 Q6 60 14 57 Q40 50 70 47 L96 27 Q102 23 110 23 L176 23 Q186 23 192 30 L214 52 Q224 56 226 66 L226 82 Q226 88 220 88 L206 88 A22 22 0 0 0 162 88 L72 88 A22 22 0 0 0 28 88 L12 88 Q6 88 6 82 Z"/>
  <path ${GL} d="M78 46 L100 29 Q103 27 107 27 L134 27 L134 46 Z"/><path ${GL} d="M138 27 L170 27 L170 46 L138 46 Z"/><path ${GL} d="M174 27 L180 27 Q186 27 190 32 L202 46 L174 46 Z"/>
  <path ${LN(1.3)} d="M76 49 Q74 66 76 82 L136 82 L136 27 M136 82 L176 82 Q180 66 176 49 M14 66 H60 M176 62 H222"/>
  <rect x="118" y="52" width="11" height="3" rx="1.5" fill="${K}"/><rect x="157" y="52" width="11" height="3" rx="1.5" fill="${K}"/>
  <path ${ST} d="M86 41 L78 40 Q74 40 74 44 L74 49 L83 48 Z"/><path fill="#fff" stroke="${K}" stroke-width="1.3" d="M7 62 L26 56 L26 63 L8 67 Z"/><path fill="#fff" stroke="${K}" stroke-width="1.3" d="M216 56 L226 62 L226 70 L218 68 Z"/>
  <rect x="3" y="72" width="12" height="16" rx="3" ${ST}/><rect x="218" y="74" width="11" height="14" rx="3" ${ST}/>
  <path ${LN(1.4)} d="M24 87 A26 26 0 0 1 76 87 M158 87 A26 26 0 0 1 210 87"/>
  ${wheel(50, 86, 17)}${wheel(184, 86, 17)}</g>`;
const SUV_TOP = `<g>
  <path ${ST} d="M6 26 Q6 8 26 8 L214 8 Q228 8 228 22 L228 60 Q228 74 214 74 L26 74 Q6 74 6 56 Z"/>
  <path ${LN(1.2)} d="M22 16 Q34 41 22 66 M70 9 V73"/><path ${GL} d="M72 12 L102 18 L102 64 L72 70 Z"/><rect x="102" y="16" width="86" height="50" rx="7" ${ST}/>
  <path ${LN(.9)} d="M110 20 H180 M110 62 H180"/><path ${GL} d="M188 18 L212 22 L212 60 L188 64 Z"/>
  <path ${ST} d="M80 9 L86 1 L92 1 L90 9 Z"/><path ${ST} d="M80 73 L86 81 L92 81 L90 73 Z"/>
  ${[[34, 3], [170, 3], [34, 73], [170, 73]].map(([x, y]) => tireEnd(x, y, 30, 6)).join('')}</g>`;
const SUV_FRONT = `<g>
  <path ${ST} d="M22 26 Q24 20 32 20 L68 20 Q76 20 78 26 L86 48 L14 48 Z"/><path ${GL} d="M27 27 L73 27 L80 46 L20 46 Z"/>
  <path ${ST} d="M8 52 Q8 46 16 46 L84 46 Q92 46 92 52 L92 86 L8 86 Z"/>
  <path fill="#fff" stroke="${K}" stroke-width="1.3" d="M11 54 L28 56 L27 63 L11 61 Z M89 54 L72 56 L73 63 L89 61 Z"/>
  <rect x="32" y="57" width="36" height="12" rx="4" fill="#fff" stroke="${K}" stroke-width="1.3"/>${[61, 65].map(y => `<path ${LN(.9)} d="M35 ${y} H65"/>`).join('')}
  <rect x="8" y="72" width="84" height="14" rx="4" ${ST}/><rect x="38" y="75" width="24" height="7" rx="1" fill="#fff" stroke="${K}" stroke-width="1"/>
  <path ${ST} d="M16 40 L5 39 Q2 39 2 42 L2 48 L14 48 Z"/><path ${ST} d="M84 40 L95 39 Q98 39 98 42 L98 48 L86 48 Z"/>
  ${tireEnd(12, 86, 15, 16)}${tireEnd(73, 86, 15, 16)}</g>`;
const SUV_REAR = `<g>
  <path ${ST} d="M20 26 Q22 20 30 20 L70 20 Q78 20 80 26 L86 50 L14 50 Z"/><path ${GL} d="M25 27 L75 27 L80 46 L20 46 Z"/>
  <path ${ST} d="M8 54 Q8 48 16 48 L84 48 Q92 48 92 54 L92 86 L8 86 Z"/><path ${LN(1.2)} d="M18 50 V72 H82 V50"/>
  <path fill="#fff" stroke="${K}" stroke-width="1.3" d="M9 54 L24 55 L24 62 L9 63 Z M91 54 L76 55 L76 62 L91 63 Z"/><rect x="40" y="62" width="20" height="6" rx="1" fill="#fff" stroke="${K}" stroke-width="1"/>
  <rect x="8" y="74" width="84" height="12" rx="4" ${ST}/>
  ${tireEnd(12, 86, 15, 16)}${tireEnd(73, 86, 15, 16)}</g>`;

// Five views on one sheet: both sides on top, then top view, front and rear.
const sheet = (side, sideW, top, front, rear, what) => svg(520, 252,
  at(6, 4, side) + at(514 - sideW, 4, flip(sideW, side)) + ground(4, 516, 108)
  + LB(6 + sideW / 2, 122, 'DRIVER SIDE') + LB(514 - sideW / 2, 122, 'PASSENGER SIDE')
  + at(6, 138, top) + LB(6 + sideW / 2, 234, 'TOP  ·  driver side ↓') + at(282, 132, front) + LB(332, 246, 'FRONT') + at(406, 132, rear) + LB(456, 246, 'REAR')
  + `<path d="M4 128 H516" stroke="#ccc" stroke-width="1"/>` + (what ? LB(260, 246, what, 9) : ''));

/* ---------- Person, front and back ---------- */
const smooth = pts => { const n = pts.length, P = i => pts[(i + n) % n]; let d = `M${P(0)[0]} ${P(0)[1]}`;
  for (let i = 0; i < n; i++) { const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), f = v => v.toFixed(1);
    d += ` C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`; }
  return d + 'Z'; };
// Right half of the outline (x from the centre line, y down from the top of the head), mirrored for the left half.
const HALF = [[0, 2], [10, 3.5], [16.5, 9], [18.5, 19], [18, 28], [19.5, 30], [19.5, 36], [17.5, 41], [14, 50], [9.5, 56], [9.5, 64], [16, 69], [29, 72], [39, 76], [44.5, 85],
  [46, 100], [46.5, 118], [48.5, 136], [51, 152], [53.5, 168], [56, 182], [58.5, 190], [61, 197], [61.5, 206], [59, 213], [55, 214], [52.5, 207], [51.5, 199], [49, 190], [46, 180],
  [42.5, 164], [39.5, 148], [36.5, 132], [33, 112], [31, 99], [29.5, 116], [28, 134], [28.5, 150], [31.5, 166], [32.5, 184], [31.5, 206], [28.5, 230], [26, 252], [26.5, 268], [24.5, 288],
  [21.5, 304], [20.5, 312], [24, 320], [22, 325], [12, 326], [7.5, 323], [7, 312], [8, 296], [9.5, 274], [9, 254], [7.5, 232], [5, 208], [2.5, 196], [0, 192]];
const OUT = smooth([...HALF.slice(0, -1), ...HALF.slice(1).reverse().map(([x, y]) => [-x, y])]);
const person = back => `<path d="${OUT}" ${ST.replace('1.6', '1.8')}/>`
  + `<g ${LN(1.1)}>${back
    ? '<path d="M-18 94 Q-12 112 -4 120 M18 94 Q12 112 4 120"/><path d="M0 76 V168" stroke-dasharray="3 4"/><path d="M0 172 V196 M-30 196 Q-15 206 -2 198 M30 196 Q15 206 2 198"/><path d="M-17 262 q4 5 0 10 M17 262 q-4 5 0 10"/>'
    : '<path d="M-28 76 Q-14 82 -3 80 M28 76 Q14 82 3 80"/><path d="M-22 108 Q-11 118 0 110 Q11 118 22 108"/><circle cx="0" cy="160" r="1.4" fill="#111"/><path d="M-24 188 Q-12 198 0 192 Q12 198 24 188"/><path d="M-19 260 q5 -6 10 0 M9 260 q5 -6 10 0"/>'}`
  + '<path d="M55.5 206 v5 M58.5 204 v5 M-55.5 206 v5 M-58.5 204 v5"/></g>';

export const SVG = {
  body: svg(360, 352, [90, 270].map((x, i) => at(x, 4, person(i))
    + LB(x, 346, i ? 'BACK' : 'FRONT', 13)).join('') + LB(20, 170, 'R', 13) + LB(160, 170, 'L', 13) + LB(200, 170, 'L', 13) + LB(340, 170, 'R', 13)),
  truck: sheet(PU_SIDE, 244, PU_TOP, PU_FRONT, PU_REAR, ''),
  trailer: sheet(at(0, 8, TR_SIDE, 0.92), 234, TR_TOP, TR_FRONT, TR_REAR, ''),
  other: sheet(SUV_SIDE, 232, SUV_TOP, SUV_FRONT, SUV_REAR, ''),
};
