// How a chithi looks: the papers (each with its own drawing), pens, stamps, seals, and the picture you can save.
// Everything here is drawn in code, so a letter weighs almost nothing and is sharp on every screen.
(() => {
  'use strict';
  // the same "random" every time, so a paper always looks the same
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const n1 = v => Math.round(v * 10) / 10;
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
  const P = (d, a = '') => `<path d="${d}" ${a}/>`;
  const C = (x, y, r, a = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" ${a}/>`;
  const at = (x, y, rot, s, inner) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(rot)}) scale(${n1(s * 10) / 10})">${inner}</g>`;
  const stars = (seed, n, h, col) => { const r = rng(seed); return many(n, () => C(r() * 400, r() * h, .5 + r() * 1.1, `fill="${col}" opacity="${n1(.3 + r() * .7)}"`)); };
  const wave = (y, a, l, x0 = -10, x1 = 410) => { let d = `M${x0} ${y}`; for (let x = x0; x < x1; x += l) d += `q${l / 4} ${-a} ${l / 2} 0t${l / 2} 0`; return d; };

  // ---------- pieces ----------
  const petal5 = (c1, c2) => many(5, i => `<path transform="rotate(${i * 72})" d="M0 0C-5 -4 -6 -11 0 -13C6 -11 5 -4 0 0Z" fill="${i ? c1 : c2}"/>`) + C(0, 0, 1.8, 'fill="#F6C667"') + many(5, i => `<path transform="rotate(${i * 72 + 36})" d="M0 0V-8" stroke="#F6C667" stroke-width=".8"/>`);
  const feather = (len, col) => P(`M0 0Q${len * .5} ${len * .12} ${len} 0`, `stroke="${col}" stroke-width="1" fill="none"`) + many(Math.floor(len / 5), i => { const x = 4 + i * 5, w = 6 * Math.sin(Math.PI * (i + 1) / (len / 5 + 1)) + 2; return `<ellipse cx="${n1(x)}" cy="${n1(-w / 2 + 1)}" rx="1.5" ry="${n1(w / 2)}" fill="${col}"/><ellipse cx="${n1(x)}" cy="${n1(w / 2 + 2)}" rx="1.5" ry="${n1(w / 2)}" fill="${col}"/>`; });
  const lily = (c1, c2) => [-62, 62, -38, 38, -14, 14].map((r, i) => `<path transform="rotate(${r})" d="M0 0C-6 -8 -6 -22 0 -30C6 -22 6 -8 0 0Z" fill="${i % 2 ? c1 : c2}"/>`).join('') + `<path d="M0 0C-5 -7 -5 -19 0 -26C5 -19 5 -7 0 0Z" fill="#fff"/>` + `<ellipse cy="-4" rx="5" ry="3.4" fill="#F2BE4A"/>`;
  const pad = (w, c) => `<path d="M0 0L${w * .5} ${-w * .1}A${w} ${w * .3} 0 1 1 ${w * .42} ${w * .1}Z" fill="${c}"/>`;
  const rose = (c, dark, hi) => C(0, 0, 21, `fill="${dark}"`) + many(6, i => `<path transform="rotate(${i * 60})" d="M0 -4C-14 -8 -15 -22 0 -25C15 -22 14 -8 0 -4Z" fill="${c}" stroke="${dark}" stroke-width="1.6"/>`) + C(0, 0, 11, `fill="${hi}" stroke="${dark}" stroke-width="1.6"`) + P('M-6 1C-5 -7 6 -7 6 0C6 6 -3 6 -3 1C-3 -2 2 -3 2 0', `fill="none" stroke="${dark}" stroke-width="1.8" stroke-linecap="round"`);
  const bigLeaf = (c, dark) => P('M0 0C8 -16 28 -20 42 -8C30 6 12 10 0 0Z', `fill="${c}" stroke="${dark}" stroke-width="1.6"`) + P('M2 -1C14 -6 26 -9 38 -8', `stroke="${dark}" stroke-width="1.4" fill="none"`);
  const bird = s => P(`M${-s} 0Q${-s * .5} ${-s * .7} 0 0Q${s * .5} ${-s * .7} ${s} 0`, 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"');
  const houses = (seed, lit) => {
    const r = rng(seed); let x = -8, out = '', k = 0;
    while (x < 408) {
      const w = 46 + r() * 34, h = 54 + r() * 62, y = 150 - h; out += `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h + 4)}" fill="${k % 2 ? '#2B3156' : '#333A66'}"/>`;
      if (r() > .5) out += P(`M${n1(x + w * .7)} ${n1(y)}v-12m-5 4h10`, 'stroke="#333A66" stroke-width="1.6" fill="none"');
      const cols = Math.floor((w - 10) / 13), rows = Math.floor((h - 10) / 16);
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const id = `${k}:${i}:${j}`, c = lit[id]; out += `<rect x="${n1(x + 8 + j * 13)}" y="${n1(y + 9 + i * 16)}" width="7" height="9" rx="1" fill="${c || '#1E2340'}"/>` + (c ? C(x + 11.5 + j * 13, y + 13 + i * 16, 15, `fill="${c}" opacity=".2"`) : ''); }
      x += w + 3; k++;
    }
    return out;
  };

  // ---------- papers: bg, ink, soft ink, accent, a drawing above the words and one below ----------
  const PAPERS = {
    ochena: {
      name: 'Ochenaa Night', bg: '#0A1430', ink: '#EAF0FC', soft: '#93A5CF', act: '#8FBCFF',
      top: () => stars(41, 70, 128, '#DCE8FF') + C(74, 62, 58, 'fill="#8FBCFF" opacity=".07"') + P('M92 24A42 42 0 1 0 106 92A35 35 0 0 1 92 24Z', 'fill="#E9D9A8"') + P('M150 40C210 26 270 34 330 22', 'stroke="#5B7FC9" stroke-width="1.3" stroke-dasharray="2 7" stroke-linecap="round" fill="none"') + at(344, 22, -10, 1.1, P('M0 0L26 -10L14 12L10 4Z', 'fill="#DCE8FF"') + P('M26 -10L10 4', 'stroke="#5B7FC9" stroke-width="1.2"')),
      bottom: () => P('M-4 96C60 70 120 92 180 84C250 74 320 92 404 70V154H-4Z', 'fill="#0E1D47"') + P('M-4 122C90 104 190 124 404 104V154H-4Z', 'fill="#142861"') + [[112, 0, '#8FBCFF'], [286, 1, '#F4B8CF']].map(([x, k, c]) => at(x, 104, 0, 1, `<g transform="scale(${k ? -1 : 1} 1)">` + P('M-16 30C-18 8 -10 -2 2 -2C14 -2 20 10 20 30Z', `fill="${c}"`) + C(2, -14, 11, `fill="${c}"`) + P('M-10.5 -13A12.6 12.6 0 0 1 14.5 -13C9 -20 -3 -20 -10.5 -13Z', 'fill="#060B18"') + '</g>')).join('') + P('M138 92C170 62 232 62 262 92', 'stroke="#E9D9A8" stroke-width="1.5" stroke-dasharray="3 6" stroke-linecap="round" fill="none"') + C(200, 70, 4, 'fill="#E9D9A8"'),
    },
    cream: { name: 'Cream', bg: '#F5EEDC', ink: '#2B2418', soft: '#6C5F49', act: '#7A4A1C' },
    rose: { name: 'Rose', bg: '#F7E1E4', ink: '#3B1A24', soft: '#7E5561', act: '#9A3355' },
    leaf: { name: 'Leaf', bg: '#E0EBD8', ink: '#1C3222', soft: '#4F6A55', act: '#2B6145' },
    night: { name: 'Night', bg: '#1C2744', ink: '#F1EBDC', soft: '#AEB6D0', act: '#F0C274' },
    moon: {
      name: 'Moon', bg: '#151D3E', ink: '#F4ECD8', soft: '#A9B1D2', act: '#F2C879',
      top: () => stars(7, 46, 126, '#F4ECD8') + C(330, 54, 44, 'fill="#F2D9A0" opacity=".1"') + P('M345 28A29 29 0 1 0 356 74A24 24 0 0 1 345 28Z', 'fill="#F2D9A0"') + P('M36 92h58M58 99h66M250 104h46', 'stroke="#4B5690" stroke-width="5" stroke-linecap="round" opacity=".55"'),
      bottom: () => P('M-4 74C40 40 78 62 112 72C150 44 176 62 206 76H-4Z', 'fill="#1D2752"') + P('M404 74C360 48 322 58 288 72C262 60 236 66 206 76H404Z', 'fill="#1A234A"') + '<rect x="-2" y="74" width="404" height="80" fill="#101735"/>'
        + many(9, i => { const w = 62 - Math.abs(i - 2) * 6 + (i % 2) * 12; return `<rect x="${n1(330 - w / 2)}" y="${82 + i * 7}" width="${n1(w)}" height="2.4" rx="1.2" fill="#F2D9A0" opacity="${n1(.75 - i * .06)}"/>`; })
        + many(7, i => P(wave(90 + i * 9, 1.6, 46, -10 - i * 9), 'stroke="#33407A" stroke-width="1" fill="none" opacity=".7"')),
    },
    krishnochura: {
      name: 'Krishnochura', bg: '#FBF0DF', ink: '#3A1D15', soft: '#85614F', act: '#C23A1E',
      top: () => P('M404 6C352 18 300 22 246 48C222 60 204 62 190 60', 'stroke="#6B4A35" stroke-width="4" fill="none" stroke-linecap="round"') + P('M330 20C318 44 300 60 284 72', 'stroke="#6B4A35" stroke-width="2.4" fill="none"')
        + at(262, 42, 158, .9, feather(62, '#5E8A4A')) + at(300, 28, 128, .9, feather(70, '#6F9A55')) + at(366, 14, 112, .9, feather(66, '#5E8A4A')) + at(214, 58, 176, .8, feather(56, '#6F9A55')) + at(390, 10, 84, .8, feather(60, '#6F9A55'))
        + [[250, 50, 1.3, 10], [272, 66, 1.1, 50], [290, 46, 1.4, 20], [316, 60, 1.2, 70], [334, 34, 1.5, 0], [358, 50, 1.3, 33], [378, 30, 1.4, 60], [232, 66, .9, 15], [300, 82, .9, 24], [392, 58, 1, 8]].map(([x, y, s, r], i) => at(x, y, r, s, petal5(i % 3 ? '#E2452B' : '#EE6A2C', '#F7B23C'))).join(''),
      bottom: () => { const r = rng(21); return P('M-4 138C90 122 220 130 404 120V154H-4Z', 'fill="#F3DFC2"') + many(26, i => { const x = r() * 400, y = 96 + r() * 50, c = ['#E2452B', '#EE6A2C', '#F7B23C'][i % 3]; return at(x, y, r() * 360, .8 + r() * .5, `<path d="M0 0C-5 -4 -6 -11 0 -13C6 -11 5 -4 0 0Z" fill="${c}"/>`); }) + at(52, 124, 14, 1.3, petal5('#E2452B', '#F7B23C')) + at(338, 118, 40, 1.1, petal5('#EE6A2C', '#F7B23C')); },
    },
    rain: {
      name: 'Rain', bg: '#DAE4EA', ink: '#1B2C37', soft: '#567080', act: '#2F6F8F',
      top: () => { const r = rng(5); return '<rect x="-2" y="-2" width="404" height="34" fill="#7C98A6"/>' + many(28, i => `<rect x="${i * 15 - 4}" y="-2" width="7.5" height="34" fill="#93AEBB"/>`) + P(`M-4 32${many(28, () => 'q3.75 7 7.5 0t7.5 0')}`, 'fill="#7C98A6" stroke="#5E7C8B" stroke-width="1.4"') + many(54, () => { const x = r() * 400, y = 46 + r() * 84, l = 8 + r() * 14; return P(`M${n1(x)} ${n1(y)}l${n1(-l * .18)} ${n1(l)}`, `stroke="#6E93A6" stroke-width="1.3" stroke-linecap="round" opacity="${n1(.25 + r() * .5)}"`); }); },
      bottom: () => '<rect x="-2" y="106" width="404" height="48" fill="#BFD0D9"/>' + [[70, 128, 34], [188, 138, 24], [318, 124, 40], [256, 144, 16], [20, 146, 18]].map(([x, y, w]) => many(3, i => `<ellipse cx="${x}" cy="${y}" rx="${n1(w * (1 - i * .32))}" ry="${n1(w * .2 * (1 - i * .32))}" fill="none" stroke="#8FABB8" stroke-width="1.3"/>`)).join('')
        + at(290, 112, -3, 1, P('M-34 0L34 0L22 18H-22Z', 'fill="#FFFFFF" stroke="#8FABB8" stroke-width="1.4" stroke-linejoin="round"') + P('M-16 0L0 -26L16 0Z', 'fill="#F4F8FA" stroke="#8FABB8" stroke-width="1.4" stroke-linejoin="round"') + P('M0 -26V18M-34 0L-22 18M34 0L22 18', 'stroke="#B8CBD4" stroke-width="1"')),
    },
    nakshi: {
      name: 'Nakshi', bg: '#FFF7E8', ink: '#3A1E1E', soft: '#8A6658', act: '#B3272D',
      top: () => stitch(), bottom: () => `<g transform="translate(0 150) scale(1 -1)">${stitch()}</g>`,
    },
    river: {
      name: 'River', bg: '#FCE2C4', ink: '#43251A', soft: '#8B6048', act: '#C4532B',
      top: () => C(86, 76, 46, 'fill="#F0804E"') + C(86, 76, 53, 'fill="#F0804E" opacity=".16"') + P('M150 40h120M176 50h150M24 100h74', 'stroke="#F7C196" stroke-width="7" stroke-linecap="round"') + `<g color="#8B4A32">${at(212, 78, -6, 1, bird(11))}${at(238, 92, 4, 1, bird(8))}${at(254, 74, 0, 1, bird(7))}</g>`,
      bottom: () => P('M-4 66C50 56 90 62 130 66C200 58 300 54 404 64V80H-4Z', 'fill="#B9724E"') + '<rect x="-2" y="74" width="404" height="80" fill="#EE9A66"/>' + many(8, i => P(wave(84 + i * 9, 2.4, 52, -20 - i * 11), `stroke="${i % 2 ? '#F9C795' : '#D9774A'}" stroke-width="1.6" fill="none"`))
        + at(262, 100, 0, 1, P('M-58 -4C-36 12 36 12 60 -10C50 22 -44 24 -58 -4Z', 'fill="#4A2619"') + P('M-4 4V-74', 'stroke="#4A2619" stroke-width="2.6"') + P('M-2 -72C34 -58 40 -26 30 -2L-2 -6Z', 'fill="#FFF1DA"') + P('M0 -52C18 -46 30 -40 36 -34M0 -28C14 -24 26 -22 35 -20', 'stroke="#E7B98D" stroke-width="1.4" fill="none"') + P('M-44 -2C-44 -14 -26 -14 -26 0', 'fill="#7A3E28"') + C(-50, -14, 4.4, 'fill="#4A2619"') + P('M-50 -9l-3 13M-50 -6l16 -6M-40 -26L-58 20', 'stroke="#4A2619" stroke-width="2" fill="none"')),
    },
    shapla: {
      name: 'Shapla', bg: '#DFEFE8', ink: '#12332B', soft: '#4F7669', act: '#B6447B',
      top: () => many(5, i => `<ellipse cx="318" cy="46" rx="${22 + i * 20}" ry="${8 + i * 7}" fill="none" stroke="#A9CFC0" stroke-width="1.4"/>`) + at(318, 42, -24, 1, '<path d="M0 0C-16 -14 -34 -14 -36 -6C-34 2 -14 4 0 0ZM0 0C16 -14 34 -14 36 -6C34 2 14 4 0 0Z" fill="#7FB9D0" opacity=".85"/><path d="M0 2C-14 0 -28 6 -28 12C-22 16 -8 10 0 2ZM0 2C14 0 28 6 28 12C22 16 8 10 0 2Z" fill="#9CCBDD" opacity=".85"/><rect x="-1.7" y="-6" width="3.4" height="36" rx="1.7" fill="#1F5A6B"/>' + C(0, -8, 3.6, 'fill="#1F5A6B"')) + P('M30 60h56M44 70h70', 'stroke="#BADACD" stroke-width="4" stroke-linecap="round"'),
      bottom: () => '<rect x="-2" y="92" width="404" height="62" fill="#B5D9CB"/>' + many(5, i => P(wave(102 + i * 11, 1.8, 64, -14 - i * 17), 'stroke="#8FC2B0" stroke-width="1.3" fill="none"')) + at(70, 122, 0, 1, pad(46, '#3E8A6B')) + at(178, 136, 0, 1, pad(34, '#559F7D')) + at(300, 120, 0, 1, pad(56, '#3E8A6B')) + at(378, 140, 0, 1, pad(32, '#559F7D')) + at(20, 142, 0, 1, pad(28, '#559F7D')) + at(96, 116, -4, 1.3, lily('#F3B6D0', '#E88FB6')) + at(318, 112, 5, 1.6, lily('#F3B6D0', '#E88FB6')) + at(214, 130, 0, .8, lily('#FBE2EC', '#F3B6D0')),
    },
    kash: {
      name: 'Kash', bg: '#DCEAF6', ink: '#1E3145', soft: '#5A748D', act: '#35689A',
      top: () => [[90, 50, 1], [250, 34, .8], [348, 70, 1.1]].map(([x, y, s]) => at(x, y, 0, s, P('M-46 14C-58 14 -58 -4 -42 -4C-40 -22 -12 -26 -6 -12C8 -24 30 -14 28 0C46 -2 48 14 36 14Z', 'fill="#FFFFFF"'))).join('') + `<g color="#4C6C8C">${at(176, 84, -4, 1, bird(10))}${at(200, 74, 6, 1, bird(7))}${at(154, 70, 0, 1, bird(6))}</g>`,
      bottom: () => { const r = rng(33); return P('M-4 134C80 118 250 126 404 116V154H-4Z', 'fill="#9DBF8C"') + many(30, i => { const x = 6 + i * 13.6 + r() * 8, h = 52 + r() * 62, lean = 14 + r() * 18, y = 150; const tx = x + lean, ty = y - h; return P(`M${n1(x)} ${y}Q${n1(x + 2)} ${n1(y - h * .6)} ${n1(tx)} ${n1(ty)}`, 'stroke="#7FA070" stroke-width="1.4" fill="none"') + at(tx, ty, 32 + r() * 18, .9 + r() * .3, '<path d="M0 8C-7 0 -6 -18 2 -32C9 -18 9 0 0 8Z" fill="#FFFDF4"/><path d="M0 6C-1 -6 0 -18 2 -28M0 2L-4 -8M1 -6L6 -14M0 -2L5 -8M1 -12L-3 -18" stroke="#E4DCC2" stroke-width="1" fill="none"/>'); }); },
    },
    rickshaw: {
      name: 'Rickshaw', bg: '#FFF0C4', ink: '#45102F', soft: '#8E4B63', act: '#C2185B',
      top: () => '<rect x="-2" y="-2" width="404" height="24" fill="#C2185B"/>' + many(21, i => C(i * 20, 10, 3.4, `fill="${i % 2 ? '#FFD54A' : '#FFFFFF'}"`)) + many(11, i => P(`M${i * 40 - 20} 22h40v10a20 22 0 0 1-40 0Z`, `fill="${['#0E8F8A', '#F2A71B', '#E4457C'][i % 3]}" stroke="#45102F" stroke-width="1.8"`) + C(i * 40, 36, 5.5, 'fill="#FFF7DE" stroke="#45102F" stroke-width="1.6"') + P(`M${i * 40} 54v7`, 'stroke="#45102F" stroke-width="1.6"') + C(i * 40, 64, 3.2, 'fill="#FFD54A" stroke="#45102F" stroke-width="1.4"')),
      bottom: () => '<rect x="-2" y="130" width="404" height="24" fill="#0E8F8A"/>' + many(27, i => P(`M${i * 15 - 4} 154l7.5 -16l7.5 16Z`, 'fill="#FFD54A"')) + P('M-4 130H404', 'stroke="#45102F" stroke-width="2"')
        + [[200, 96, 1.5], [122, 108, 1.1], [278, 108, 1.1]].map(([x, y, s], i) => at(x - 8, y + 6, 200, s * .95, bigLeaf('#1FA07A', '#45102F')) + at(x + 8, y + 6, -14, s * .95, bigLeaf('#1FA07A', '#45102F')) + at(x, y, i * 20, s, rose(i ? '#F2A71B' : '#E4457C', '#45102F', i ? '#FFE08A' : '#FFB1CC'))).join('')
        + [[56, 116], [344, 116]].map(([x, y], i) => at(x, y, i ? -20 : 200, 1.1, bigLeaf('#0E8F8A', '#45102F')) + C(x, y, 8, 'fill="#E4457C" stroke="#45102F" stroke-width="1.8"') + C(x, y, 3, 'fill="#FFE08A"')).join(''),
    },
    window: {
      name: 'Two windows', bg: '#222849', ink: '#F5EBD3', soft: '#A7AECF', act: '#F4B860',
      top: () => stars(12, 34, 120, '#F5EBD3') + P('M-4 30Q100 58 210 34T404 44M-4 40Q100 70 210 44T404 56', 'stroke="#454D7E" stroke-width="1.4" fill="none"') + at(122, 50, 0, 1, P('M0 0C-7 -1 -10 -8 -4 -12C0 -14 4 -12 5 -8L12 -4C8 0 4 1 0 0Z', 'fill="#5A639A"')) + at(136, 50, 0, 1, P('M0 0C7 -1 10 -8 4 -12C0 -14 -4 -12 -5 -8L-12 -4C-8 0 -4 1 0 0Z', 'fill="#5A639A"')),
      bottom: () => houses(4, { '1:2:1': '#F4B860', '4:1:2': '#8EB6F2' }),
    },
    post: {
      name: 'Air mail', bg: '#FAF7F0', ink: '#22262E', soft: '#6B717C', act: '#C23B3B',
      top: () => mail() + '<g fill="none" stroke="#6B717C" stroke-width="1.6" opacity=".55">' + C(330, 66, 25) + C(330, 66, 17) + many(4, i => P(`M252 ${52 + i * 9}q9 -5 18 0t18 0t18 0`)) + '</g>',
      bottom: () => `<g transform="translate(0 150) scale(1 -1)">${mail()}</g>`,
    },
    jonaki: {
      name: 'Fireflies', bg: '#0F2A22', ink: '#F1F5DF', soft: '#9DBBA6', act: '#E9E36B',
      top: () => { const r = rng(52); return stars(8, 24, 70, '#DDEBD3') + P('M-4 -4H404V22C360 40 330 14 290 28C250 44 220 18 176 30C130 44 100 16 58 32C34 40 10 30 -4 24Z', 'fill="#0A1F19"') + many(11, () => { const x = 20 + r() * 360, y = 44 + r() * 76; return C(x, y, 11, 'fill="#E9E36B" opacity=".13"') + C(x, y, 5, 'fill="#E9E36B" opacity=".26"') + C(x, y, 1.9, 'fill="#FBF8B0"'); }); },
      bottom: () => { const r = rng(61); return P('M-4 104C80 84 170 110 260 94C320 84 370 92 404 88V154H-4Z', 'fill="#0B211A"') + many(46, () => { const x = r() * 400, h = 26 + r() * 50, l = -12 + r() * 24; return P(`M${n1(x)} 154Q${n1(x + l * .2)} ${n1(154 - h * .6)} ${n1(x + l)} ${n1(154 - h)}`, `stroke="${r() > .5 ? '#1F5A43' : '#174736'}" stroke-width="${n1(1.6 + r() * 1.8)}" stroke-linecap="round" fill="none"`); }) + many(9, () => { const x = 16 + r() * 368, y = 34 + r() * 74; return C(x, y, 12, 'fill="#E9E36B" opacity=".13"') + C(x, y, 5, 'fill="#E9E36B" opacity=".28"') + C(x, y, 2, 'fill="#FBF8B0"'); }); },
    },
    sarso: {
      name: 'Mustard field', bg: '#FFF7D6', ink: '#3A3208', soft: '#85783B', act: '#A66A00',
      top: () => C(322, 58, 30, 'fill="#FFC93C"') + C(322, 58, 42, 'fill="#FFC93C" opacity=".22"') + P('M30 46h74M52 56h92M210 92h64', 'stroke="#F1E3A4" stroke-width="6" stroke-linecap="round"') + `<g color="#9A8A3A">${at(150, 82, -4, 1, bird(10))}${at(174, 72, 4, 1, bird(7))}</g>`,
      bottom: () => { const r = rng(71); return P('M-4 92C90 78 210 90 404 76V154H-4Z', 'fill="#EFD24A"') + P('M-4 108C120 96 240 108 404 96V154H-4Z', 'fill="#B9BE3C"') + many(44, () => { const x = r() * 400, y = 78 + r() * 54, q = .7 + r() * .7; return P(`M${n1(x)} 154L${n1(x)} ${n1(y)}`, 'stroke="#7C9431" stroke-width="1.5"') + at(x, y, r() * 90, q, many(4, i => `<ellipse transform="rotate(${i * 90})" cy="-5" rx="3.4" ry="5" fill="${i % 2 ? '#FFD32E' : '#FFE069'}"/>`) + C(0, 0, 1.7, 'fill="#B77B00"')); }); },
    },
    sea: {
      name: 'Sea', bg: '#FDF1DC', ink: '#123A4A', soft: '#5E8490', act: '#12788F',
      top: () => '<rect x="-2" y="-2" width="404" height="46" fill="#3FA9B8"/>' + many(4, i => P(wave(10 + i * 10, 2.4, 50, -10 - i * 13), 'stroke="#8ED6DC" stroke-width="1.5" fill="none"')) + P(`M-4 44${many(9, () => 'q12 16 24 3t24 0')}V-4H-4Z`, 'fill="#3FA9B8" opacity=".55"') + P(`M-4 50${many(9, () => 'q12 16 24 3t24 0')}`, 'stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"'),
      bottom: () => P('M-4 92C100 74 260 96 404 80V154H-4Z', 'fill="#F3DDB3"') + at(86, 112, -14, 1.2, P('M0 16C-22 12 -24 -10 0 -20C24 -10 22 12 0 16Z', 'fill="#F7B6A2"') + P('M0 15V-18M0 15L-12 -12M0 15L12 -12M0 15L-19 -2M0 15L19 -2', 'stroke="#D9826C" stroke-width="1.6" stroke-linecap="round"') + P('M-6 15h12v5h-12Z', 'fill="#E89781"')) + at(300, 110, 18, 1.1, many(5, i => `<path transform="rotate(${i * 72})" d="M-7 -4L0 -25L7 -4Z" fill="#E8785A" stroke="#E8785A" stroke-width="5" stroke-linejoin="round"/>`) + many(5, i => `<g transform="rotate(${i * 72})">${C(0, -9, 1.3, 'fill="#FFD9C8"')}${C(0, -16, 1.1, 'fill="#FFD9C8"')}</g>`)) + [[170, 126], [214, 108], [352, 134], [30, 136], [248, 134]].map(([x, y]) => C(x, y, 2.4, 'fill="#DDBE86"')).join('') + P('M150 138c16 -6 30 4 46 -2', 'stroke="#DDBE86" stroke-width="2" fill="none" stroke-linecap="round"'),
    },
    tea: {
      name: 'Tea garden', bg: '#EAF4DC', ink: '#173620', soft: '#56785C', act: '#2C7A3F',
      top: () => P('M-4 88C60 44 120 62 168 40C230 14 300 66 404 30V-4H-4Z', 'fill="#D3E8CB"') + C(70, 40, 20, 'fill="#FBE29A"') + P('M210 92h80M230 102h46', 'stroke="#D3E8CB" stroke-width="5" stroke-linecap="round"'),
      bottom: () => P('M-4 62C80 24 160 60 230 44C300 28 350 50 404 36V154H-4Z', 'fill="#8CC07F"') + P('M-4 96C110 50 220 100 404 70V154H-4Z', 'fill="#5FA462"') + many(5, i => P(`M-4 ${104 + i * 11}C110 ${62 + i * 13} 220 ${108 + i * 10} 404 ${80 + i * 13}`, 'stroke="#3C8248" stroke-width="5" stroke-dasharray="1 9" stroke-linecap="round" fill="none"')) + at(300, 78, 0, 1, P('M-7 26L-5 2H7L9 26Z', 'fill="#C23A4B"') + C(1, -5, 6, 'fill="#8A5636"') + P('M-6 -6C-5 -16 8 -16 8 -5C4 -9 -2 -9 -6 -6Z', 'fill="#F6C453"') + P('M8 4L20 12M20 8a9 9 0 0 1 2 14a10 10 0 0 1 -14 -2Z', 'stroke="#8A5636" stroke-width="2.4" fill="#C98F4E"')) + at(96, 60, 0, 1, P('M0 30V4', 'stroke="#54442A" stroke-width="3"') + C(0, -6, 15, 'fill="#3C8248"') + C(-10, 2, 9, 'fill="#3C8248"') + C(11, 1, 10, 'fill="#3C8248"')),
    },
    kuasha: {
      name: 'Winter fog', bg: '#E8ECEF', ink: '#2B333B', soft: '#6F7C88', act: '#A4532E',
      top: () => C(292, 64, 26, 'fill="#F2A98A"') + C(292, 64, 38, 'fill="#F2A98A" opacity=".2"') + P('M-4 40H210M60 54H404M-4 76H170M214 84H404M90 100H330', 'stroke="#F7F9FA" stroke-width="9" stroke-linecap="round" opacity=".85"'),
      bottom: () => P('M-4 96C100 84 240 98 404 86V154H-4Z', 'fill="#C9D2D8"') + [[84, 1.1, '#6C7C86'], [318, .84, '#93A2AB']].map(([x, k, c]) => at(x, 120, 0, k, P('M-5 30C-3 0 -6 -30 -2 -58L5 -58C4 -30 6 0 8 30Z', `fill="${c}"`) + [-86, -58, -28, 0, 28, 58, 86].map(a => `<path transform="translate(1 -58) rotate(${a})" d="M0 0C-5 -14 -4 -30 0 -42C4 -30 5 -14 0 0Z" fill="${c}"/>`).join(''))).join('') + at(97, 76, 0, 1, P('M-7 -4h14l-2 4c6 3 7 14 -5 14s-11 -11 -5 -14Z', 'fill="#B3623A"') + P('M-6 -4L-12 -12M6 -4L2 -12', 'stroke="#7A4327" stroke-width="1.4"')) + P('M-4 120H404M-4 138H404', 'stroke="#F1F4F6" stroke-width="10" opacity=".7"'),
    },
    alpona: {
      name: 'Alpona', bg: '#B23A2A', ink: '#FFF4E4', soft: '#F2C3AE', act: '#FFE08A',
      top: () => alpo(), bottom: () => `<g transform="translate(0 150) scale(1 -1)">${alpo()}</g>`,
    },
    kodom: {
      name: 'Kodom', bg: '#E3F0E4', ink: '#1F3A2B', soft: '#5D7D69', act: '#C0691A',
      top: () => P('M-4 8C60 14 130 10 204 30', 'stroke="#5B4A30" stroke-width="3.6" fill="none" stroke-linecap="round"') + [[40, 14, 64], [88, 14, 118], [150, 20, 40], [196, 30, 20]].map(([x, y, a], i) => at(x, y, a, 1.25, bigLeaf(i % 2 ? '#3E8A55' : '#57A269', '#2B6A40'))).join('') + [[72, 58, 20], [130, 70, 24], [188, 74, 17]].map(([x, y, q]) => P(`M${x} ${y - q}V14`, 'stroke="#5B8A4A" stroke-width="2"') + kodomBall(x, y, q)).join(''),
      bottom: () => { const r = rng(92); return many(40, () => { const x = r() * 400, y = r() * 96, l = 8 + r() * 12; return P(`M${n1(x)} ${n1(y)}l${n1(-l * .2)} ${n1(l)}`, 'stroke="#9DBFAE" stroke-width="1.3" stroke-linecap="round" opacity=".7"'); }) + '<rect x="-2" y="116" width="404" height="40" fill="#BBDCC6"/>' + [[90, 132, 30], [262, 136, 38]].map(([x, y, w]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${n1(w * .22)}" fill="none" stroke="#8DBFA2" stroke-width="1.4"/><ellipse cx="${x}" cy="${y}" rx="${n1(w * .55)}" ry="${n1(w * .12)}" fill="none" stroke="#8DBFA2" stroke-width="1.4"/>`).join('') + at(322, 112, 158, 1.5, bigLeaf('#57A269', '#2B6A40')) + kodomBall(334, 100, 22) + kodomBall(40, 118, 16); },
    },
    train: {
      name: 'Night train', bg: '#1B1730', ink: '#F7ECD8', soft: '#AFA3C9', act: '#FFB45E',
      top: () => stars(77, 40, 110, '#F7ECD8') + C(66, 44, 18, 'fill="#F3E3BF"') + C(66, 44, 28, 'fill="#F3E3BF" opacity=".12"') + P('M120 74C170 58 240 62 300 48C340 40 370 40 404 32', 'stroke="#3A3260" stroke-width="12" stroke-linecap="round" fill="none" opacity=".7"'),
      bottom: () => P('M-4 84C70 66 150 88 240 72C310 60 360 74 404 64V154H-4Z', 'fill="#130F24"') + many(4, i => { const x = -18 + i * 112; return `<rect x="${x}" y="82" width="106" height="42" rx="7" fill="${i % 2 ? '#2F5D4F' : '#2A5347'}"/><rect x="${x}" y="110" width="106" height="4" fill="#F4C25B"/>` + many(5, j => `<rect x="${x + 9 + j * 19}" y="90" width="13" height="14" rx="2" fill="${i === 2 && j === 2 ? '#8FBCFF' : (i * 5 + j) % 4 === 1 ? '#1B3630' : '#FFD58A'}"/>`) + C(x + 22, 127, 6, 'fill="#0B0917" stroke="#7B7199" stroke-width="1.6"') + C(x + 84, 127, 6, 'fill="#0B0917" stroke="#7B7199" stroke-width="1.6"'); }) + P('M-4 135H404', 'stroke="#7B7199" stroke-width="2.4"') + many(26, i => `<rect x="${i * 16 - 4}" y="137" width="9" height="5" fill="#4A4068"/>`),
    },
    kraft: {
      name: 'Old page', bg: '#D9B98C', ink: '#33200F', soft: '#7A5A36', act: '#7A2E12',
      top: () => { const r = rng(13); return many(60, () => C(r() * 400, r() * 130, .6 + r() * 1.1, 'fill="#8F6B3E" opacity=".28"')) + `<g fill="none" stroke="#7A4A22" opacity=".5">${C(318, 58, 38, 'stroke-width="6" opacity=".5"')}${C(318, 58, 42, 'stroke-width="1.4"')}${C(320, 57, 33, 'stroke-width="1"')}</g>` + C(266, 96, 3, 'fill="#7A4A22" opacity=".45"') + C(256, 88, 1.7, 'fill="#7A4A22" opacity=".45"') + P('M24 34h120M24 34v0', 'stroke="#A98553" stroke-width="2"') + at(44, 62, -8, 1, P('M0 0h46v30H0Z', 'fill="#E9D3A9" stroke="#A98553" stroke-width="1.4"') + P('M0 0L23 17L46 0', 'fill="none" stroke="#A98553" stroke-width="1.4"')); },
      bottom: () => { const r = rng(17); return many(60, () => C(r() * 400, r() * 150, .6 + r() * 1.1, 'fill="#8F6B3E" opacity=".28"')) + P('M-4 126L40 132L86 124L130 134L190 126L240 135L300 125L352 133L404 126V154H-4Z', 'fill="#C29F6D"') + at(308, 104, -24, 1, P('M0 0C20 -34 54 -40 76 -38C66 -14 40 4 6 6Z', 'fill="#F4E6C8" stroke="#7A5A36" stroke-width="1.4"') + P('M-26 18L70 -36M18 -8L34 -28M30 -14L50 -33', 'stroke="#7A5A36" stroke-width="1.4" fill="none"')) + P('M180 124c18 -10 40 6 62 -4s30 -2 42 0', 'stroke="#33200F" stroke-width="1.8" fill="none" stroke-linecap="round"'); },
    },
  };
  function mail() { return many(19, i => P(`M${i * 24 - 20} 0h12l-8 11h-12Z`, `fill="${i % 2 ? '#2F5FA8' : '#D24545'}"`)); }
  function kodomBall(x, y, q) { return C(x, y, q, 'fill="#F0A42C"') + many(30, i => { const a = i * 12 * Math.PI / 180; return P(`M${n1(x + Math.cos(a) * q * .8)} ${n1(y + Math.sin(a) * q * .8)}L${n1(x + Math.cos(a) * q * 1.26)} ${n1(y + Math.sin(a) * q * 1.26)}`, 'stroke="#FFF6DC" stroke-width="1.8" stroke-linecap="round"'); }) + many(18, i => { const a = i * 2.4, d = q * .72 * Math.sqrt(i / 18); return C(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.4, 'fill="#FFD37A"'); }); }
  function alpo() { // rice paste on a red floor
    const W = 'stroke="#FFF4E4" fill="none" stroke-linecap="round"';
    const flower = (x, y, q) => at(x, y, 0, q, many(8, i => `<path transform="rotate(${i * 45})" d="M0 -6C-9 -14 -7 -27 0 -33C7 -27 9 -14 0 -6Z" ${i % 2 ? 'fill="#FFF4E4"' : W + ' stroke-width="2.2"'}/>`) + C(0, 0, 4.4, 'fill="#FFE08A"'));
    return P(`M-4 8H404M-4 15${many(18, () => 'q11.5 10 23 0')}`, W + ' stroke-width="2.4"') + many(18, i => C(7.5 + i * 23, 27, 2, 'fill="#FFF4E4"')) + flower(200, 72, 1.15) + [84, 316].map(x => flower(x, 66, .74)).join('')
      + [1, -1].map(k => at(200, 74, 0, 1, `<g transform="scale(${k} 1)">` + P('M44 4C60 -18 84 -12 82 2C80 12 66 10 68 2M46 12C66 32 84 22 96 12', W + ' stroke-width="2.4"') + P('M144 -14C160 -30 182 -20 176 -8C172 0 162 -4 166 -10M144 2C160 20 184 14 200 0', W + ' stroke-width="2.2"') + '</g>')).join('');
  }
  function stitch() {
    const s = (d, c, w = 2.2, dash = '5 3.4') => P(d, `fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round"`);
    const R = '#C0313A', B = '#2C4A8C', G = '#2F7D57', Y = '#DB9A2B';
    return s('M8 8H392', R) + s('M8 14H392', B, 1.8) + s(`M12 32${many(16, () => 'l11.75 -11l11.75 11')}`, G) + s('M8 40H392', B, 1.8) + s('M8 46H392', R)
      + [60, 340].map(x => `<g transform="translate(${x} 84)">` + many(8, i => `<g transform="rotate(${i * 45})">${s('M0 -5C-8 -12 -7 -22 0 -27C7 -22 8 -12 0 -5', i % 2 ? R : B, 1.9, '4 2.8')}</g>`) + C(0, 0, 4, `fill="${Y}"`) + '</g>').join('')
      + `<g transform="translate(200 78)">${[-70, 70, -46, 46, -22, 22].map(r => `<g transform="rotate(${r})">${s('M0 16C-10 4 -9 -18 0 -28C9 -18 10 4 0 16', R, 2, '4.4 3')}</g>`).join('')}${s('M0 16C-9 4 -8 -18 0 -30C8 -18 9 4 0 16', Y, 2, '4.4 3')}${s('M-44 22C-26 34 26 34 44 22', G, 2.2)}</g>`
      + [122, 278].map((x, i) => `<g transform="translate(${x} 86) scale(${i ? -1 : 1} 1)">${s('M-20 6C-12 -10 6 -10 14 -2L24 -6L18 4C14 14 -8 16 -20 6ZM-20 6L-32 -2M-20 6L-32 12', G, 1.9, '4 2.8')}${C(10, 0, 1.6, `fill="${R}"`)}</g>`).join('');
  }
  const svg = (inner, vb, cls) => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;

  // ---------- pens ----------
  const PENS = {
    ink: { name: 'Fountain', font: '"Chithi Ink","Chithi Ink Bn",Georgia,serif', size: 1, lh: 1.55, file: '400 20px "Chithi Ink"' },
    hand: { name: 'Hand', font: '"Chithi Hand","Chithi Hand Bn",cursive', size: 1.14, lh: 1.36, file: '600 20px "Chithi Hand"' },
    brush: { name: 'Brush', font: '"Chithi Brush","Chithi Brush Bn",cursive', size: 1.04, lh: 1.5, file: '400 20px "Chithi Brush"' },
    type: { name: 'Typed', font: '"Chithi Type","Chithi Type Bn",monospace', size: .92, lh: 1.65, file: '400 20px "Chithi Type"' },
  };

  // ---------- stamps (60 by 72, with torn edges) ----------
  const STAMP_ART = {
    heart: ['#E4577E', P('M30 52C12 40 12 24 21 21C26 19 29 23 30 27C31 23 34 19 39 21C48 24 48 40 30 52Z', 'fill="#fff"')],
    doyel: ['#3C7F6B', P('M14 40C18 26 30 22 38 26C40 18 48 18 50 24L56 26L50 29C49 40 38 48 26 46L10 54Z', 'fill="#14231F"') + P('M22 42C26 36 34 36 40 39C36 46 28 47 22 42Z', 'fill="#fff"') + C(46, 24, 1.5, 'fill="#fff"') + P('M8 54H54', 'stroke="#D8F0E4" stroke-width="2.4"')],
    cha: ['#C4762B', P('M16 32H42V42C42 52 36 56 29 56C22 56 16 52 16 42Z', 'fill="#FFF6E6"') + P('M42 35C50 34 50 46 41 46', 'fill="none" stroke="#FFF6E6" stroke-width="3"') + P('M19 37H39V42C39 50 35 53 29 53C23 53 19 50 19 42Z', 'fill="#8C3F16"') + P('M24 27C20 22 27 20 24 14M33 27C29 22 36 20 33 14', 'fill="none" stroke="#FFF6E6" stroke-width="2.2" stroke-linecap="round"')],
    moon: ['#2A3670', P('M38 18A19 19 0 1 0 47 48A15 15 0 0 1 38 18Z', 'fill="#F5D890"') + C(44, 28, 1.4, 'fill="#fff"') + C(18, 20, 1.2, 'fill="#fff"') + C(50, 38, 1, 'fill="#fff"') + C(15, 52, 1.2, 'fill="#fff"')],
    boat: ['#3F86B5', P('M10 44C20 52 40 52 50 42C48 56 14 58 10 44Z', 'fill="#fff"') + P('M29 46V16', 'stroke="#fff" stroke-width="2"') + P('M31 17C44 24 46 34 42 42L31 42Z', 'fill="#FFE2B0"') + P('M6 60q6 -4 12 0t12 0t12 0t12 0', 'stroke="#CBE6F5" stroke-width="2" fill="none"')],
    flower: ['#7C5AA6', at(30, 36, 0, 1.25, petal5('#FFFFFF', '#FFE2F0'))],
  };
  const teeth = (() => { let d = 'M3 3'; for (let i = 0; i < 9; i++) d += `a3 3 0 0 0 6 0`; d += 'V3'; for (let i = 0; i < 11; i++) d += 'a3 3 0 0 0 0 6'; for (let i = 0; i < 9; i++) d += 'a3 3 0 0 0 -6 0'; for (let i = 0; i < 11; i++) d += 'a3 3 0 0 0 0 -6'; return d + 'Z'; })();
  const stampInner = id => { const [bg, art] = STAMP_ART[id] || STAMP_ART.heart; return P(teeth, 'fill="#FFFDF7"') + `<rect x="8" y="8" width="44" height="56" fill="${bg}"/>${art}`; };
  const stamp = id => svg(stampInner(id), '0 0 60 72', 'stamp');

  // ---------- what a letter is about: a word and the mark on its wax seal ----------
  const FEELS = {
    love: { name: 'Love', wax: '#B3273D', mark: P('M12 19C3 13 3 6 7.4 4.6C10 3.8 11.6 5.6 12 7.6C12.4 5.6 14 3.8 16.6 4.6C21 6 21 13 12 19Z') },
    crush: { name: 'Crush', wax: '#D4537F', mark: P('M12 2.6L14.3 9.1L21 9.4L15.7 13.5L17.6 20L12 16.1L6.4 20L8.3 13.5L3 9.4L9.7 9.1Z') },
    miss: { name: 'I miss you', wax: '#35568F', mark: P('M14.5 3.5A8.6 8.6 0 1 0 20.5 15.4A7 7 0 0 1 14.5 3.5Z') },
    sorry: { name: 'Sorry', wax: '#6A5B8C', mark: P('M12 3C15.6 8.2 18 11.4 18 14.6A6 6 0 0 1 6 14.6C6 11.4 8.4 8.2 12 3Z') },
    thanks: { name: 'Thank you', wax: '#2F7A57', mark: P('M12 21C12 13 6.4 11.4 4 11.4C4 16.6 7.4 20 12 21ZM12 21C12 11 16.4 6.4 20 4.6C21.4 12 18 19 12 21Z') },
    secret: { name: 'A secret', wax: '#8A5A22', mark: P('M12 3A5 5 0 0 0 9.8 12.5L8.2 20H15.8L14.2 12.5A5 5 0 0 0 12 3Z') },
  };
  const seal = feel => { const f = FEELS[feel] || { wax: '#8F2436', mark: FEELS.love.mark }; return `<span class="seal" style="--wax:${f.wax}"><svg viewBox="0 0 24 24" aria-hidden="true">${f.mark}</svg></span>`; };

  // ---------- putting a letter on its paper ----------
  const get = id => PAPERS[id] || PAPERS.cream;
  function dress(el, { paper, pen }) {
    const p = get(paper), n = PENS[pen] || PENS.ink;
    el.dataset.paper = PAPERS[paper] ? paper : 'cream'; el.dataset.pen = PENS[pen] ? pen : 'ink';
    for (const [k, v] of [['--p-bg', p.bg], ['--p-ink', p.ink], ['--p-soft', p.soft], ['--p-act', p.act], ['--p-line', `color-mix(in srgb, ${p.ink} 18%, transparent)`], ['--p-font', n.font], ['--p-size', n.size], ['--p-lh', n.lh]]) el.style.setProperty(k, v);
    el.classList.toggle('has-art', !!p.top);
  }
  const artTop = id => { const p = get(id); return p.top ? svg(p._t || (p._t = p.top()), '0 0 400 130', 'pa pa-top') : ''; };
  const artBottom = id => { const p = get(id); return p.bottom ? svg(p._b || (p._b = p.bottom()), '0 0 400 150', 'pa pa-bot') : ''; };
  const thumb = id => { const p = get(id); return `<svg viewBox="0 0 400 480" aria-hidden="true"><rect width="400" height="480" fill="${p.bg}"/>${p.top ? p._t || (p._t = p.top()) : ''}<g stroke="${p.ink}" stroke-width="9" stroke-linecap="round" opacity=".5"><path d="M70 190H320M70 226H290M70 262H240"/></g>${p.bottom ? `<g transform="translate(0 330)">${p._b || (p._b = p.bottom())}</g>` : ''}</svg>`; };

  // a whole letter as an element: picture, "Dear ...", the words, a stamp
  function letterEl(l, { clamp } = {}) {
    const el = document.createElement('div'); el.className = 'chithi-paper';
    dress(el, l);
    el.innerHTML = artTop(l.paper) + (l.stamp ? `<span class="cp-stamp">${stamp(l.stamp)}</span>` : '');
    const body = document.createElement('div'); body.className = 'cp-body' + (clamp ? ' clamp' : '');
    if (l.dear) { const d = document.createElement('p'); d.className = 'cp-dear'; d.textContent = `Dear ${l.dear},`; body.appendChild(d); }
    const p = document.createElement('p'); p.className = 'cp-text'; p.textContent = l.body; body.appendChild(p);
    el.appendChild(body);
    el.insertAdjacentHTML('beforeend', artBottom(l.paper));
    return el;
  }

  // ---------- the picture to save or share (1080 wide) ----------
  const toImage = (inner, vb, w, h) => new Promise((ok, no) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = no;
    i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}">${inner}</svg>`);
  });
  function wrapText(g, text, width) {
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/(?<=\s)/)) {
        if (g.measureText(line + word.trimEnd()).width <= width) { line += word; continue; }
        if (line) out.push(line.trimEnd());
        line = word;
        while (g.measureText(line).width > width) { // one very long word
          const parts = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('bn').segment(line)].map(x => x.segment) : [...line];
          let cut = ''; while (parts.length && g.measureText(cut + parts[0]).width <= width) cut += parts.shift();
          if (!cut) break; out.push(cut); line = parts.join('');
        }
      }
      out.push(line.trimEnd());
    }
    return out;
  }
  async function picture(l, { link } = {}) {
    const p = get(l.paper), n = PENS[l.pen] || PENS.ink, W = 1080, M = 110, S = W / 400;
    const size = Math.round((l.body.length < 120 ? 62 : l.body.length < 320 ? 50 : 42) * n.size), font = `${l.pen === 'hand' ? 600 : 400} ${size}px ${n.font}`;
    try { await document.fonts.load(font, l.body + ' Dear'); await document.fonts.load('600 40px "Cormorant Garamond"', 'Ochenaa'); } catch { /* the phone's own font then */ }
    const m = document.createElement('canvas').getContext('2d'); m.font = font;
    const lines = wrapText(m, (l.dear ? `Dear ${l.dear},\n` : '') + l.body, W - M * 2), lh = size * n.lh;
    const top = p.top ? 130 * S : 150, bot = p.bottom ? 150 * S : 120;
    const clear = l.stamp ? (p.top ? 175 : 115) : 40; // words start below the stamp
    const H = Math.max(1350, Math.round(top + lines.length * lh + 170 + clear + bot));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = p.bg; g.fillRect(0, 0, W, H);
    if (p.top) g.drawImage(await toImage(p._t || (p._t = p.top()), '0 0 400 130', 1080, 351), 0, 0);
    if (p.bottom) g.drawImage(await toImage(p._b || (p._b = p.bottom()), '0 0 400 150', 1080, 405), 0, H - 405);
    const free = H - top - bot - 130, y0 = top + Math.max(clear, (free - lines.length * lh) / 2);
    g.fillStyle = p.ink; g.font = font; g.textBaseline = 'alphabetic';
    lines.forEach((t, i) => g.fillText(t, M, y0 + size + i * lh));
    if (l.stamp) g.drawImage(await toImage(stampInner(l.stamp), '0 0 60 72', 150, 180), W - 150 - 64, top - (p.top ? 30 : 90));
    g.textAlign = 'center'; g.fillStyle = p.soft; g.font = '600 40px "Cormorant Garamond",Georgia,serif';
    g.fillText(link || 'ochenaa.com', W / 2, H - bot - 30);
    return new Promise(ok => c.toBlob(ok, 'image/png'));
  }
  window.CHITHI = { PAPERS, PENS, FEELS, STAMPS: STAMP_ART, dress, artTop, artBottom, thumb, stamp, seal, letterEl, picture, toImage, stampInner, wrapText };
})();
