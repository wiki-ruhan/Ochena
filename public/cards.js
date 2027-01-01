// Photo cards to share. One kind asks for a letter: your words on a sheet, half out of its envelope, your link as the address.
// The other asks for a chat: two people saying hello. The words can be picked or typed.
(() => {
  'use strict';
  const { PAPERS, PENS, toImage, stampInner, wrapText } = window.CHITHI;
  // the words on a letter card: [first line, the big line]. The first one is what everybody gets until they pick another.
  const TEXTS = [
    ['চেনা ঠিকানায়', 'অচেনা চিঠি'],
    ['শেষ বিকালের', 'পত্র দিও'],
    ['সাত-সকালে', 'পত্র দিও'],
    ['তোমার মনের কথা', 'বলে যেও'],
    ['আমাকে নিয়ে কী ভাবো', 'বলতে পারো'],
    ['সামনে না এসেও', 'পত্র দেওয়া যায়'],
    ['মনে কিছু না রেখে', 'পত্র দিও'],
    ['অজানা ঠিকানায়', 'অচেনা চিঠি'],
  ];
  const CARDS = [
    { paper: 'ochena', pen: 'ink', stamp: 'moon', back: '#16306A', env: '#E8D9AE' },
    { paper: 'krishnochura', pen: 'ink', stamp: 'doyel', back: '#1F4A40', env: '#F2DDB4' },
    { paper: 'rain', pen: 'ink', stamp: 'boat', back: '#33505F', env: '#F1E8D2' },
    { paper: 'river', pen: 'hand', stamp: 'boat', back: '#74301F', env: '#F7D9A8' },
    { paper: 'jonaki', pen: 'hand', stamp: 'moon', back: '#245A46', env: '#F0E7B8' },
    { paper: 'moon', pen: 'hand', stamp: 'moon', back: '#D9A441', env: '#F8EBCB' },
    { paper: 'kodom', pen: 'hand', stamp: 'flower', back: '#2C6347', env: '#FBE3B4' },
    { paper: 'kash', pen: 'ink', stamp: 'flower', back: '#2C5A86', env: '#FBEFD3' },
    { paper: 'alpona', pen: 'ink', stamp: 'flower', back: '#5A160E', env: '#F4D9B0' },
    { paper: 'rickshaw', pen: 'hand', stamp: 'cha', back: '#0E6F6A', env: '#F6C453' },
    { paper: 'sarso', pen: 'ink', stamp: 'doyel', back: '#8A6A0C', env: '#FFF0BE' },
    { paper: 'shapla', pen: 'ink', stamp: 'flower', back: '#8E3862', env: '#F5E6D0' },
    { paper: 'train', pen: 'hand', stamp: 'cha', back: '#4A3B82', env: '#FFD9A0' },
    { paper: 'window', pen: 'hand', stamp: 'moon', back: '#C8553A', env: '#F6DEB0' },
    { paper: 'sea', pen: 'hand', stamp: 'boat', back: '#12697C', env: '#FBE4C0' },
    { paper: 'tea', pen: 'ink', stamp: 'cha', back: '#1F5A33', env: '#F5E9C4' },
    { paper: 'kuasha', pen: 'hand', stamp: 'cha', back: '#55656F', env: '#F2D9C4' },
    { paper: 'nakshi', pen: 'type', stamp: 'heart', back: '#8C2430', env: '#F1D9A6' },
    { paper: 'kraft', pen: 'type', stamp: 'heart', back: '#5A3A1C', env: '#F2E2C2' },
    { paper: 'post', pen: 'type', stamp: 'heart', back: '#3A4C86', env: '#F7E3BC' },
  ];
  const DARK = ['ochena', 'jonaki', 'moon', 'window', 'train', 'night', 'alpona']; // light ink
  const PALE_BACK = ['moon']; // cards that lie on a light table
  const CHATS = [
    { paper: 'ochena', talk: ['কেউ আছো?', 'আছি, বলো।'] },
    { paper: 'krishnochura', talk: ['চেনো আমাকে?', 'এখনো না।'] },
    { paper: 'rain', talk: ['ওখানে বৃষ্টি?', 'জানালা খোলা রেখেছি।'] },
    { paper: 'moon', talk: ['এখনো জেগে?', 'কথা বাকি যে।'] },
    { paper: 'rickshaw', talk: ['কোথায় যাবে?', 'গল্প যেদিকে যায়।'] },
    { paper: 'kash', talk: ['কে তুমি?', 'অচেনা কেউ।'] },
    { paper: 'shapla', talk: ['একটা কথা বলি?', 'দশটা বলো।'] },
    { paper: 'jonaki', talk: ['অন্ধকারে কে?', 'একটা জোনাকি।'] },
    { paper: 'sea', talk: ['ঢেউ গুনেছ কখনো?', 'চলো, একসাথে গুনি।'] },
    { paper: 'train', talk: ['পাশের সিট খালি?', 'তোমার জন্যই।'] },
    { paper: 'kodom', talk: ['ছাতা আছে?', 'একটাই, দুজনের।'] },
  ];
  const SIZES = { story: [1080, 1920], post: [1080, 1350], wide: [1200, 630] };
  const kept = {}; // drawings and stamps, made once
  const pic = (key, inner, vb, w, h) => kept[key] || (kept[key] = toImage(inner, vb, w, h));
  const fontOf = (pen, px) => `400 ${px}px ${PENS[pen].font}`, BIG = px => `400 ${px}px "Chithi Brush","Chithi Brush Bn",cursive`, ADDR = px => `600 ${px}px Manrope,sans-serif`;
  const mixed = (hex, to, k) => { const v = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = v(hex), b = v(to); return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join()})`; };

  async function draw(g, c, link, size) {
    if (c.talk) return drawChat(g, c, link, size);
    if (c.ask) return drawAnswer(g, c, link, size);
    const [W, H] = SIZES[size], p = PAPERS[c.paper], wide = size === 'wide', own = (c.own || '').trim(), [LINE, ASK] = c.text || TEXTS[0];
    try { await Promise.all([document.fonts.load(fontOf(c.pen, 60), own || LINE), document.fonts.load(BIG(120), own || ASK), document.fonts.load(ADDR(50), link), document.fonts.load('600 50px "Cormorant Garamond"', 'Ochenaa')]); } catch { /* the phone's own font then */ }
    const art = [p.top && await pic(c.paper + 't', p.top(), '0 0 400 130', 1080, 351), p.bottom && await pic(c.paper + 'b', p.bottom(), '0 0 400 150', 1080, 405)], st = await pic('s' + c.stamp, stampInner(c.stamp), '0 0 60 72', 150, 180);
    const box = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
    const shadow = (on, y = 24, b = 60, a = .32) => { g.shadowColor = on ? `rgba(12,10,16,${a})` : 'transparent'; g.shadowBlur = on ? b : 0; g.shadowOffsetY = on ? y : 0; };
    // the table it lies on
    g.fillStyle = c.back; g.fillRect(0, 0, W, H);
    const l = g.createRadialGradient(W * .3, H * .16, 0, W * .3, H * .16, Math.max(W, H) * .95); l.addColorStop(0, 'rgba(255,240,210,.26)'); l.addColorStop(.55, 'rgba(255,240,210,0)'); l.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = l; g.fillRect(0, 0, W, H);

    const k = wide ? .56 : 1;
    const S = wide ? { x: 660, y: 46, w: 440, h: 470 } : size === 'story' ? { x: 90, y: 196, w: 900, h: 1180 } : { x: 90, y: 62, w: 900, h: 1062 };
    const E = wide ? { x: 628, y: 300, w: 504, h: 268 } : size === 'story' ? { x: 46, y: 1150, w: 988, h: 520 } : { x: 46, y: 806, w: 988, h: 480 };
    const dark = mixed(c.env, '#000000', .2), rot = -.022;
    g.save(); if (wide) { g.translate(880, 320); g.rotate(.05); g.translate(-880, -320); }
    // the open flap, behind the letter
    shadow(true, 20 * k, 50 * k, .25); g.fillStyle = dark; box(E.x, E.y, E.w, E.h, 22 * k); g.fill(); shadow(false);
    g.beginPath(); g.moveTo(E.x + 8 * k, E.y + 8); g.lineTo(E.x + E.w * .47, E.y - E.h * .5); g.quadraticCurveTo(E.x + E.w / 2, E.y - E.h * .55, E.x + E.w * .53, E.y - E.h * .5); g.lineTo(E.x + E.w - 8 * k, E.y + 8); g.closePath(); g.fillStyle = mixed(c.env, '#000000', .12); g.fill();
    // the letter
    g.save(); g.translate(S.x + S.w / 2, S.y + S.h / 2); g.rotate(rot); g.translate(-S.w / 2, -S.h / 2);
    shadow(true, 18 * k, 46 * k); g.fillStyle = p.bg; box(0, 0, S.w, S.h, 16 * k); g.fill(); shadow(false);
    g.save(); box(0, 0, S.w, S.h, 16 * k); g.clip();
    const at = S.w * .325, ab = S.w * .375;
    if (art[0]) g.drawImage(art[0], 0, 0, S.w, at); if (art[1]) g.drawImage(art[1], 0, S.h - ab, S.w, ab);
    g.restore();
    const words = (x0, top, bottom, w, max, big, ink, act, left) => {
      g.textBaseline = 'alphabetic'; g.textAlign = left ? 'left' : 'center';
      if (own) { // typed by hand: as big as fits, one to six lines
        let t, lh, q = Math.round(big * .9);
        for (; ; q -= 4) { g.font = BIG(q); lh = q * 1.3; t = wrapText(g, own, w); if ((t.length * lh <= bottom - top && t.every(z => g.measureText(z).width <= w)) || q <= 40) break; }
        const y = top + Math.max(0, (bottom - top - t.length * lh) / 2); g.fillStyle = act; t.forEach((z, i) => g.fillText(z, x0, y + q * .98 + i * lh)); return;
      }
      g.font = BIG(100); big = Math.min(big, 100 * w / g.measureText(ASK).width); g.font = fontOf(c.pen, 100);
      const px = Math.min(max, 100 * w / g.measureText(LINE).width), lh = px * 1.5, y = top + Math.max(0, (bottom - top - lh - big * 1.22) / 2);
      g.fillStyle = ink; g.font = fontOf(c.pen, px); g.fillText(LINE, x0, y + px * .98);
      g.fillStyle = act; g.font = BIG(big); g.fillText(ASK, x0, y + lh + big * .92);
    };
    if (!wide) words(S.w / 2, at * (art[0] ? 1 : .4) + 10, size === 'story' ? E.y - S.y + 20 : S.h - ab - 6, S.w - 104, size === 'story' ? 92 : 80, size === 'story' ? 196 : 158, p.ink, p.act);
    else { g.strokeStyle = p.ink; g.globalAlpha = .4; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(54, at + 34 + i * 30); g.lineTo(i === 2 ? 220 : S.w - 54, at + 34 + i * 30); g.stroke(); } g.globalAlpha = 1; }
    g.restore();
    // the front of the envelope, with the address
    const x = E.x, y = E.y, w = E.w, h = E.h, r = 22 * k;
    g.beginPath(); g.moveTo(x, y + 6 * k); g.lineTo(x + w * .47, y + h * .37); g.quadraticCurveTo(x + w / 2, y + h * .41, x + w * .53, y + h * .37); g.lineTo(x + w, y + 6 * k); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.closePath();
    shadow(true, -6 * k, 26 * k, .2); g.fillStyle = c.env; g.fill(); shadow(false);
    g.strokeStyle = mixed(c.env, '#000000', .16); g.lineWidth = 3 * k; g.beginPath(); g.moveTo(x, y + 6 * k); g.lineTo(x + w * .47, y + h * .37); g.quadraticCurveTo(x + w / 2, y + h * .41, x + w * .53, y + h * .37); g.lineTo(x + w, y + 6 * k); g.stroke();
    const sw = 112 * k, sh = sw * 1.2, sx = x + w - sw - 46 * k, sy = y + h * .33; g.drawImage(st, sx, sy, sw, sh);
    g.strokeStyle = 'rgba(60,34,24,.42)'; g.lineWidth = 3 * k; for (let i = 0; i < 4; i++) { const yy = sy + sh * (.26 + i * .17); g.beginPath(); g.moveTo(sx - 96 * k, yy); for (let q = 0; q < 4; q++) g.quadraticCurveTo(sx - (96 - q * 36 - 9) * k, yy + (q % 2 ? 8 : -8) * k, sx - (96 - q * 36 - 36) * k, yy); g.stroke(); }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(58,32,21,.78)'; g.font = `600 ${54 * k}px "Cormorant Garamond",Georgia,serif`; g.fillText('Ochenaa Chithi', x + 52 * k, y + h * .6);
    g.font = ADDR(100); const aw = w - 104 * k, ap = Math.min(56 * k, 100 * aw / g.measureText(link).width);
    g.fillStyle = '#3A2015'; g.font = ADDR(ap); g.fillText(link, x + 52 * k, y + h * .83);
    g.strokeStyle = 'rgba(58,32,21,.32)'; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(x + 52 * k, y + h * .83 + 24 * k); g.lineTo(x + w - 52 * k, y + h * .83 + 24 * k); g.stroke();
    g.restore();
    if (wide) { const light = PALE_BACK.includes(c.paper); const X = 64; words(X, 60, 570, 500, 66, 150, light ? '#1B2145' : '#FFF6E2', light ? '#8C2430' : '#FFD37A', true); }
  }
  async function drawChat(g, c, link, size) {
    const [W, H] = SIZES[size], p = PAPERS[c.paper], wide = size === 'wide', dark = DARK.includes(c.paper), HAND = px => `400 ${px}px ${PENS.hand.font}`, SER = px => `600 ${px}px "Cormorant Garamond",Georgia,serif`, SANS = px => `600 ${px}px Manrope,sans-serif`;
    try { await Promise.all([document.fonts.load(HAND(60), c.talk.join('')), document.fonts.load(BIG(120), 'Chat with me'), document.fonts.load(SER(60), 'on Ochenaa'), document.fonts.load(SANS(40), link)]); } catch { /* the phone's own font then */ }
    const top = await pic(c.paper + 't', p.top(), '0 0 400 130', 1080, 351), bot = await pic(c.paper + 'b', p.bottom(), '0 0 400 150', 1080, 405);
    g.fillStyle = p.bg; g.fillRect(0, 0, W, H);
    if (wide && c.paper === 'ochena') { g.save(); g.translate(W, 0); g.scale(-1, 1); g.drawImage(top, 0, 0, W, W * .325); g.restore(); } // the moon stays clear of the words
    else g.drawImage(top, 0, size === 'story' ? 110 : 0, W, W * .325); g.drawImage(bot, 0, H - W * .375 + (size === 'story' ? 0 : wide ? 290 : 130), W, W * .375);
    const say = (text, y, px, right, edge) => {
      g.font = HAND(px); g.textBaseline = 'middle'; g.textAlign = 'left'; const w = g.measureText(text).width + px * 1.5, h = px * 2, x = right ? edge - w : edge, r = h / 2;
      g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, right ? [r, r, 10, r] : [r, r, r, 10]); else g.rect(x, y, w, h);
      g.save(); g.shadowColor = 'rgba(12,10,16,.16)'; g.shadowBlur = px * .6; g.shadowOffsetY = px * .18; g.fillStyle = right ? p.act : dark ? 'rgba(255,255,255,.15)' : '#FFFFFF'; g.fill(); g.restore();
      g.fillStyle = right ? (dark ? '#22190A' : '#FFFFFF') : p.ink; g.fillText(text, x + px * .75, y + h * .53);
    };
    const m = size === 'story' ? { b: [90, 990], y: [540, 740], px: 74, x: 540, hy: 1100, hs: 178, sy: 1196, ss: 74, ly: 1262, lh: 112 } : wide ? { b: [590, 1136], y: [236, 358], px: 46, x: 64, hy: 340, hs: 96, sy: 396, ss: 46, ly: 430, lh: 74 } : { b: [90, 990], y: [350, 528], px: 66, x: 540, hy: 838, hs: 158, sy: 922, ss: 66, ly: 972, lh: 104 };
    say(c.talk[0], m.y[0], m.px, false, m.b[0]); say(c.talk[1], m.y[1], m.px, true, m.b[1]);
    g.textBaseline = 'alphabetic'; g.textAlign = wide ? 'left' : 'center'; g.fillStyle = p.act; g.font = BIG(m.hs); g.fillText('Chat with me', m.x, m.hy);
    g.fillStyle = p.ink; g.font = SER(m.ss); g.fillText('on Ochenaa', m.x, m.sy);
    g.font = SANS(100); const fs = Math.min(m.lh * .43, 100 * (wide ? 440 : 820) / g.measureText(link).width); g.font = SANS(fs); const lw = g.measureText(link).width + m.lh * .9, lx = wide ? m.x : m.x - lw / 2;
    g.beginPath(); if (g.roundRect) g.roundRect(lx, m.ly, lw, m.lh, m.lh / 2); else g.rect(lx, m.ly, lw, m.lh); g.fillStyle = dark ? '#F4ECD8' : p.ink; g.fill();
    g.fillStyle = dark ? '#151D3E' : '#FFFFFF'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(link, lx + m.lh * .45, m.ly + m.lh * .52);
  }
  // the letter somebody sent, and under it what you answered
  async function drawAnswer(g, c, link, size) {
    const [W, H] = SIZES[size], p = PAPERS[c.paper], tall = size === 'story', night = DARK.includes(c.paper), SER = px => `600 ${px}px "Cormorant Garamond",Georgia,serif`, SANS = px => `600 ${px}px Manrope,sans-serif`;
    const pens = [c.askPen || 'ink', c.sayPen || 'hand'];
    try { await Promise.all([document.fonts.load(fontOf(pens[0], 50), c.ask), document.fonts.load(fontOf(pens[1], 50), c.say), document.fonts.load(SER(50), 'Ochenaa'), document.fonts.load(SANS(40), link)]); } catch { /* the phone's own font then */ }
    const art = p.top && await pic(c.paper + 't', p.top(), '0 0 400 130', 1080, 351);
    g.fillStyle = c.back; g.fillRect(0, 0, W, H);
    const l = g.createRadialGradient(W * .3, H * .16, 0, W * .3, H * .16, Math.max(W, H) * .95); l.addColorStop(0, 'rgba(255,240,210,.26)'); l.addColorStop(.55, 'rgba(255,240,210,0)'); l.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = l; g.fillRect(0, 0, W, H);
    // the biggest size that fits; a very long one ends in dots
    const fit = (text, pen, w, h, max, min) => {
      for (let px = max; ; px -= 4) {
        g.font = fontOf(pen, px * PENS[pen].size); const lh = px * PENS[pen].size * Math.min(1.45, PENS[pen].lh); let t = wrapText(g, text, w); const room = Math.max(1, Math.floor(h / lh));
        if (t.length <= room || px <= min) { if (t.length > room) { t = t.slice(0, room); t[room - 1] = t[room - 1].replace(/\s*\S*$/, '') + ' …'; } return { t, lh, font: g.font, h: t.length * lh }; }
      }
    };
    const w = 880, pad = 66, top = art ? w * .325 - 40 : 50, a = fit(c.ask, pens[0], w - pad * 2, tall ? 430 : 300, tall ? 66 : 56, 34), b = fit(c.say, pens[1], w - pad * 2, tall ? 360 : 270, tall ? 72 : 60, 36);
    const ah = top + 62 + a.h + 96, bh = 62 + b.h + 104, from = tall ? 200 : 54, to = tall ? 1500 : 1168, y0 = from + Math.max(0, (to - from - (ah + bh - 44)) / 2);
    const sheet = (x, y, h, rot, fill, inside) => {
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.translate(-w / 2, -h / 2); const box = () => { g.beginPath(); if (g.roundRect) g.roundRect(0, 0, w, h, 18); else g.rect(0, 0, w, h); };
      g.save(); g.shadowColor = 'rgba(12,10,16,.32)'; g.shadowBlur = 46; g.shadowOffsetY = 18; g.fillStyle = fill; box(); g.fill(); g.restore(); g.save(); box(); g.clip(); inside(); g.restore(); g.restore();
    };
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    sheet(64, y0, ah, -.018, p.bg, () => {
      if (art) g.drawImage(art, 0, 0, w, w * .325);
      g.fillStyle = p.soft; g.font = SER(44); g.fillText('Someone wrote', pad, top + 46);
      g.fillStyle = p.ink; g.font = a.font; a.t.forEach((t, i) => g.fillText(t, pad, top + 62 + (i + .82) * a.lh));
    });
    sheet(136, y0 + ah - 44, bh, .016, p.act, () => {
      g.fillStyle = night ? '#2A1B08' : '#FFFFFF'; g.font = b.font; b.t.forEach((t, i) => g.fillText(t, pad, 52 + (i + .82) * b.lh));
      g.globalAlpha = .82; g.font = SER(46); g.textAlign = 'right'; g.fillText(c.by, w - pad, bh - 40);
    });
    g.globalAlpha = 1; const ly = tall ? 1560 : 1206, lh = tall ? 104 : 96, say = 'Ochenaa Chithi', pale = PALE_BACK.includes(c.paper);
    g.font = SANS(100); const fs = Math.min(42, 100 * 560 / g.measureText(link).width); g.font = SER(50); const n = g.measureText(say).width; g.font = SANS(fs); const lw = g.measureText(link).width + 76, x = (W - n - 30 - lw) / 2;
    g.textBaseline = 'middle'; g.fillStyle = pale ? '#1B2145' : '#FFF6E2'; g.font = SER(50); g.textAlign = 'left'; g.fillText(say, x, ly + lh / 2);
    g.beginPath(); if (g.roundRect) g.roundRect(x + n + 30, ly, lw, lh, lh / 2); else g.rect(x + n + 30, ly, lw, lh); g.fillStyle = '#FFF6E2'; g.fill(); g.fillStyle = '#2A1B08'; g.font = SANS(fs); g.fillText(link, x + n + 68, ly + lh * .52);
  }
  async function make(c, link, size) { const [w, h] = SIZES[size], v = document.createElement('canvas'); v.width = w; v.height = h; await draw(v.getContext('2d'), c, link, size); return new Promise(ok => v.toBlob(ok, 'image/png')); }
  Object.assign(window.CHITHI, { CARDS, CHATS, TEXTS, drawCard: draw, card: make, storyCard: (name, host, { card = 0, size = 'story', text = 0, own = '' } = {}) => make({ ...(CARDS[card] || CARDS[0]), text: TEXTS[text], own }, `${host}/@${name}`, size) });

  // ---------- choosing one ----------
  const $ = id => document.getElementById(id), row = $('cardRow'); if (!row) return;
  const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* fine */ } return null; };
  let who = null, kind = 'letter', size = 'story', answer = null; // answer: { id, box, ask, askPen, say, sayPen }
  let text = Math.min(TEXTS.length, Number(keep('ochena.cardText')) || 0), own = keep('ochena.cardOwn') || ''; // text === TEXTS.length: their own words
  const now = { letter: Number(keep('ochena.card6')) || 0, chat: Number(keep('ochena.cardChat6')) || 0, answer: 0 };
  const list = () => (kind === 'chat' ? CHATS : kind === 'answer' ? CARDS.map(c => ({ ...answer, paper: c.paper, back: c.back, by: '@' + who.name })) : CARDS.map(c => ({ ...c, text: TEXTS[text] || TEXTS[0], own: text === TEXTS.length ? own : '' }))), link = () => `${who.host}/@${who.name}${kind === 'chat' ? '/chat' : ''}`;
  function paint() {
    const [W, H] = SIZES[size], px = Math.round(210 * Math.min(2, window.devicePixelRatio || 1)), cards = list(); now[kind] = Math.min(cards.length - 1, Math.max(0, now[kind]));
    row.dataset.size = size; const mineOnly = kind !== 'answer'; $('cardKind').hidden = !mineOnly; $('cardTitle').hidden = mineOnly; $('cardCopy').hidden = !mineOnly; $('cardWall').hidden = mineOnly || !answer.box;
    $('cardWords').hidden = kind !== 'letter'; $('cardOwn').hidden = kind !== 'letter' || text !== TEXTS.length;
    $('cardWords').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === text)));
    $('cardKind').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.v === kind));
    $('cardSize').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === size));
    row.replaceChildren(...cards.map((c, i) => {
      const b = document.createElement('button'), v = document.createElement('canvas'); b.type = 'button'; b.className = 'card-pick' + (i === now[kind] ? ' on' : ''); b.setAttribute('aria-label', `${PAPERS[c.paper].name} card`);
      v.width = px; v.height = Math.round(px * H / W); const g = v.getContext('2d'); g.scale(px / W, px / W); draw(g, c, link(), size).catch(() => {});
      b.onclick = () => b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); b.appendChild(v); return b;
    }));
    const on = row.children[now[kind]]; row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }
  row.addEventListener('scroll', () => {
    const mid = row.scrollLeft + row.clientWidth / 2; let best = 0, d = 1e9;
    [...row.children].forEach((b, i) => { const q = Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid); if (q < d) { d = q; best = i; } });
    if (best !== now[kind] && row.children[now[kind]]) { row.children[now[kind]].classList.remove('on'); now[kind] = best; row.children[best].classList.add('on'); if (kind !== 'answer') keep(kind === 'chat' ? 'ochena.cardChat6' : 'ochena.card6', best); }
  }, { passive: true });
  const sheet = $('cardSheet');
  // the words: pick one, or type your own
  [...TEXTS.map(t => t.join(' ')), 'Write my own'].forEach((t, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
    b.onclick = () => { text = i; keep('ochena.cardText', i); paint(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); if (i === TEXTS.length) setTimeout(() => $('cardOwn').focus(), 60); };
    $('cardWords').appendChild(b);
  });
  let ownTimer = null; $('cardOwn').value = own;
  $('cardOwn').oninput = () => { own = $('cardOwn').value.slice(0, 90); keep('ochena.cardOwn', own); clearTimeout(ownTimer); ownTimer = setTimeout(paint, 260); };
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.classList.remove('open'); });
  $('cardKind').onclick = e => { const b = e.target.closest('[data-v]'); if (b && b.dataset.v !== kind) { kind = b.dataset.v; paint(); } };
  $('cardSize').onclick = e => { const b = e.target.closest('[data-v]'); if (b && b.dataset.v !== size) { size = b.dataset.v; paint(); } };
  const ready = () => (kind === 'chat' ? window.OC.chatLinkOn() : Promise.resolve()); // sharing the chat link is what switches it on
  $('cardCopy').onclick = async () => { const text = `${location.protocol}//${link()}`; try { await navigator.clipboard.writeText(text); window.OC.toast('Link copied'); } catch { window.OC.toast(text); } ready().catch(e => window.OC.toast(e.message)); };
  const share = opts => {
    if (navigator.clipboard) navigator.clipboard.writeText(`${location.protocol}//${link()}`).then(() => window.OC.toast('Link copied'), () => {});
    window.OC.sharePicture(make(list()[now[kind]], link(), size), `Ochenaa ${who.name}`, opts); ready().catch(e => window.OC.toast(e.message));
  };
  $('cardShare').onclick = () => share();
  // Facebook lets a website hand over a picture only through the phone's own share list. On a computer its story page opens and the picture is in the downloads.
  $('cardFb').onclick = () => {
    const phone = matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [new File(['a'], 'a.png', { type: 'image/png' })] });
    if (phone) return share({ hint: 'Choose Facebook, then your story' });
    window.open('https://www.facebook.com/stories/create', '_blank', 'noopener'); share({ save: true });
  };
  $('cardWall').onclick = async () => {
    const b = $('cardWall'); b.disabled = true;
    try { const r = await window.OC.request('chithi-post', { answer: answer.id, body: answer.say, paper: CARDS[now.answer].paper, pen: answer.sayPen, stamp: CARDS[now.answer].stamp, feel: answer.feel || null }); sheet.classList.remove('open'); window.OC.toast('On the wall'); window.OC.seeChithi(r.id); }
    catch (e) { window.OC.toast(e.message); }
    b.disabled = false;
  };
  const open = () => { sheet.classList.add('open'); requestAnimationFrame(paint); };
  window.OC.openCards = (name, host, k) => { who = { name, host }; kind = k || 'letter'; open(); };
  window.OC.openAnswer = (name, host, a) => { who = { name, host }; kind = 'answer'; answer = a; now.answer = Math.max(0, CARDS.findIndex(c => c.paper === a.paper)); open(); };
})();
