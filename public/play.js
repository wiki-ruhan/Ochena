// Five small games with the person you are talking to. The server keeps the score (play.js next to server.js); this file draws them.
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;
  const NS = 'viewBox="0 0 64 64" aria-hidden="true"';

  // ---------- drawings ----------
  const RICKSHAW = c => `<svg class="rk" viewBox="0 0 120 84" aria-hidden="true">
    <g class="rk-body"><path d="M14 44C14 22 30 12 50 12c3 0 5 2 5 5v27Z" fill="${c}"/><path d="M14 44c4-5 9-5 13.7 0 4-5 9.3-5 13.7 0 4-5 9-5 13.6 0" fill="none" stroke="#FFF2CF" stroke-width="3" stroke-linecap="round"/><path d="M23 33c0-8 6-13 14-14M44 18v14" stroke="#FFF2CF" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <path d="M12 48h46c2 0 3 2 2.4 4l-2 7H16Z" fill="#F4C25B"/><path d="M56 55 82 40l10 24M82 40l-4-9h9" fill="none" stroke="#DDE7FF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="76" cy="14" r="6.5" fill="#E8B48A"/><path d="M69.5 13c0-5 3-8 7-8s7 3 6.5 7c-4 1-9 1-13.5 1Z" fill="#26304A"/><path d="M73 21c-5 3-6 11-5 18h9l10 1-1-5-7-1c1-5 1-10-1-13Z" fill="#EAF0FC"/><path d="m70 39 7 9-4 9" fill="none" stroke="#3E5B96" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>
    ${[[30, 64], [92, 64]].map(([x, y]) => `<g class="wh" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="14" fill="none" stroke="#DDE7FF" stroke-width="3"/><path d="M${x} ${y - 13}v26M${x - 13} ${y}h26M${x - 9} ${y - 9}l18 18M${x + 9} ${y - 9}l-18 18" stroke="#8FA4CC" stroke-width="1.4"/></g>`).join('')}</svg>`;
  const KCOL = [['#FF6F93', '#FFD166'], ['#4FD3D0', '#F4F7FF'], ['#8E6BFF', '#FFB86B'], ['#3F8CFF', '#FF8FB1']];
  const KITE = (a, b) => `<svg ${NS}><path d="M33 42c-2 6 5 7 2 12-1.5 3-5 3-7 6" fill="none" stroke="${b}" stroke-width="2.2" stroke-linecap="round"/><path d="M32 4 53 26 32 46 11 26Z" fill="${a}"/><path d="M32 4v42L11 26Z" fill="rgba(0,0,0,.16)"/><path d="M11 26c12-9 30-9 42 0M32 4v42" fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.6"/><circle cx="32" cy="24" r="5" fill="${b}"/></svg>`;
  const CROW = `<svg ${NS}><path d="M6 24c8 0 13 3 17 9 2-8 8-15 17-16 5-.5 9 1 11 4l8 3-8 3c-1 9-7 17-18 19l-4 9-2-9c-5-1-8-4-10-8C14 34 10 30 6 24Z" fill="#1B2236" stroke="#5F7099" stroke-width="1.6" stroke-linejoin="round"/><circle cx="46" cy="22.5" r="1.8" fill="#FFD166"/></svg>`;
  const BOAT = c => `<svg viewBox="0 0 40 34" aria-hidden="true"><path d="M3 20c10 4 24 4 34-2-1 8-7 13-16 13S5 28 3 20Z" fill="#7A4A24" stroke="#F1DDB8" stroke-width="1.4"/><path d="M12 20c0-8 4-12 8-12s8 4 8 11c-5 2-11 2-16 1Z" fill="${c}" stroke="#fff" stroke-width="1.4"/></svg>`;
  const LETTER = `<svg viewBox="0 0 64 46" aria-hidden="true"><rect x="2" y="2" width="60" height="42" rx="5" fill="#F8EFD9" stroke="#C9A35A" stroke-width="2"/><path d="m3 5 29 22L61 5" fill="none" stroke="#C9A35A" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="27" r="6.5" fill="#C4344F"/><path d="M32 30c-2-1.5-3.3-2.6-3.3-4 0-1.9 2.3-2.4 3.3-.8 1-1.6 3.3-1.1 3.3.8 0 1.4-1.3 2.5-3.3 4Z" fill="#fff"/></svg>`;
  const POT = `<svg viewBox="0 0 100 92" aria-hidden="true"><path d="M30 10h40c4 0 6 3 4 6l-4 7c14 7 22 19 22 34 0 20-15 32-42 32S8 77 8 57c0-15 8-27 22-34l-4-7c-2-3 0-6 4-6Z" fill="#B3623A"/><path d="M30 23h40c14 7 22 19 22 34 0 20-15 32-42 32 24-6 32-20 28-36-3-14-12-24-26-26-8-1-16-2-22-4Z" fill="#8F4827"/><path d="M12 48c8-5 12 5 20 0s12 5 20 0 12 5 20 0 11 4 17 0M11 58h78" fill="none" stroke="#FFE3B0" stroke-width="2.6" stroke-linecap="round"/><circle cx="26" cy="70" r="2.6" fill="#FFE3B0"/><circle cx="50" cy="73" r="2.6" fill="#FFE3B0"/><circle cx="74" cy="70" r="2.6" fill="#FFE3B0"/></svg>`;
  const PITHA = `<svg viewBox="0 0 40 28" aria-hidden="true"><path d="M3 17C5 7 13 3 21 3s15 5 16 14c-4 6-11 8-18 8S6 23 3 17Z" fill="#F2D39B" stroke="#B98443" stroke-width="1.8"/><path d="M8 17c3-5 7-7 12-7s9 2 12 7M13 20c2-3 4-4 7-4s5 1 7 4" fill="none" stroke="#B98443" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  const DADU = `<svg class="dadu-art" viewBox="0 0 240 200" aria-hidden="true">
    <path d="M36 196V96c0-22 14-36 34-36h100c20 0 34 14 34 36v100Z" fill="#23365F"/><path d="M52 196V104c0-16 10-26 26-26h84c16 0 26 10 26 26v92Z" fill="#2F4A80"/>
    <path d="M70 200c0-34 18-52 50-52s50 18 50 52Z" fill="#F0F4FF"/><path d="M104 150c4 14 28 14 32 0l6 50h-44Z" fill="#DCE6FF"/>
    <g class="dd-head"><path d="M78 92c0-30 18-46 42-46s42 16 42 46c0 32-18 54-42 54S78 124 78 92Z" fill="#D9A178"/><path d="M76 92c-6-2-10 4-8 12s8 10 12 7ZM164 92c6-2 10 4 8 12s-8 10-12 7Z" fill="#CF9369"/>
      <path d="M76 84c-4-30 18-46 44-46s48 16 44 46c-6-12-10-18-14-21-20 7-44 7-60 0-5 4-10 11-14 21Z" fill="#EEF2FB"/>
      <g class="dd-shut"><path d="M92 96c5 5 12 5 17 0M131 96c5 5 12 5 17 0" fill="none" stroke="#4A2F20" stroke-width="3.4" stroke-linecap="round"/></g>
      <g class="dd-half"><path d="M91 94h19M131 96c5 5 12 5 17 0" fill="none" stroke="#4A2F20" stroke-width="3.4" stroke-linecap="round"/><circle cx="100" cy="97" r="3" fill="#4A2F20"/></g>
      <g class="dd-open"><circle cx="101" cy="95" r="10" fill="#fff"/><circle cx="139" cy="95" r="10" fill="#fff"/><circle cx="102" cy="97" r="4.6" fill="#2B1A10"/><circle cx="138" cy="97" r="4.6" fill="#2B1A10"/></g>
      <path class="dd-brow" d="M89 82c7-5 15-5 21-1M130 81c6-4 14-4 21 1" fill="none" stroke="#EEF2FB" stroke-width="5" stroke-linecap="round"/>
      <circle cx="101" cy="95" r="14" fill="none" stroke="#26304A" stroke-width="2.6"/><circle cx="139" cy="95" r="14" fill="none" stroke="#26304A" stroke-width="2.6"/><path d="M115 94c3-2 7-2 10 0" fill="none" stroke="#26304A" stroke-width="2.6"/>
      <path d="M120 98c-3 8-5 11-1 13h4" fill="none" stroke="#A96D46" stroke-width="2.6" stroke-linecap="round"/><path d="M96 120c8-9 17-7 24-2 7-5 16-7 24 2-7 4-15 4-24 1-9 3-17 3-24-1Z" fill="#EEF2FB"/><path class="dd-mouth" d="M112 130c5 3 11 3 16 0" fill="none" stroke="#7A4327" stroke-width="3" stroke-linecap="round"/></g>
    <g class="dd-z" fill="#BCD6FF" font-family="Cormorant Garamond,Georgia,serif" font-weight="700"><text x="168" y="62" font-size="26">z</text><text x="184" y="42" font-size="34">z</text><text x="204" y="20" font-size="42">z</text></g></svg>`;

  const GAMES = {
    race: { name: 'Rickshaw race', len: '20 seconds', pic: RICKSHAW('#C4344F') },
    kite: { name: 'Catch the kite', len: '45 seconds', pic: KITE(...KCOL[0]) },
    river: { name: 'River race', len: '2 minutes', pic: BOAT('#3F8CFF') },
    dadu: { name: "Don't wake Dadu", len: '45 seconds', pic: PITHA },
    find: { name: 'Where is the chithi?', len: '6 rounds', pic: LETTER },
  };
  const art = (html, cls) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const btn = (text, cls, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; b.onclick = fn; return b; };

  // ---------- asking ----------
  for (const [k, g] of Object.entries(GAMES)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pg-card'; b.dataset.k = k;
    b.innerHTML = `<span class="pg-pic">${g.pic}</span><span><b></b><small></small></span>`;
    b.querySelector('b').textContent = g.name; b.querySelector('small').textContent = g.len;
    b.onclick = () => { $('playSheet').classList.remove('open'); ask(k); };
    $('playList').appendChild(b);
  }
  let asked = null;
  function ask(kind) {
    const p = OC.partner(); if (!p || G) return;
    if (OC.dmId() && !p.online) return OC.toast(`${p.name} is offline`);
    asked = kind;
    socket.emit('play-ask', { kind });
    OC.addSys(`You asked ${p.name} to play ${GAMES[kind].name}.`);
  }
  socket.on('play-ask', ({ kind }) => {
    const p = OC.partner(); if (!p || !GAMES[kind]) return;
    OC.addCard(`${p.name} wants to play ${GAMES[kind].name}.`, 'Play', 'Not now',
      () => socket.emit('play-answer', { kind, yes: true }), () => socket.emit('play-answer', { kind, yes: false }), 'play');
    OC.blip(); OC.buzz(30);
  });
  socket.on('play-no', () => { asked = null; const p = OC.partner(); if (p) OC.addSys(`${p.name} doesn't want to play now.`); });
  socket.on('play-gone', () => OC.toast('That game is no longer waiting'));

  // ---------- the game ----------
  let G = null; // { k, me, end, s, ... }
  const mine = i => i === G.me;
  const line = t => { $('plLine').textContent = t; };
  function score(s) {
    G.s = s;
    for (const [id, v] of [['plMe', s[G.me]], ['plThem', s[1 - G.me]]]) { const el = $(id); if (el.textContent !== String(v)) { el.textContent = v; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } }
  }
  function open(m) {
    const p = OC.partner() || { name: 'Them', avatar: 0 };
    close();
    G = { k: m.k, me: m.you, s: [0, 0], ms: m.ms, them: p.name };
    OC.setFace($('plMeFace'), OC.me.avatar, OC.prefs.gender); OC.setFace($('plThemFace'), p.avatar, p.gender);
    $('plThemName').textContent = p.name; $('plMe').textContent = $('plThem').textContent = '0';
    $('plBoard').className = 'pl-board b-' + m.k; $('plBoard').innerHTML = ''; $('plCtl').innerHTML = ''; $('plClock').textContent = ''; line('');
    $('playing').dataset.k = m.k; $('playing').setAttribute('aria-label', GAMES[m.k].name); $('plQuit').hidden = false;
    $('playing').hidden = false; document.body.classList.add('in-game');
    if (document.activeElement) document.activeElement.blur();
    DRAW[m.k].start();
    // 3, 2, 1
    const c = document.createElement('div'); c.className = 'pl-count'; c.innerHTML = '<small></small><b></b>'; c.firstChild.textContent = GAMES[m.k].name; $('plBoard').appendChild(c);
    const t0 = Date.now(), step = () => { if (!G || G.on) return; const left = Math.ceil((m.in - (Date.now() - t0)) / (m.in / 3)); if (left > 0) { c.lastChild.textContent = left; G.cnt = setTimeout(step, 80); } };
    step();
    setTimeout(() => { if (!G || G.done) return; G.on = true; c.remove(); if (G.ms) { const end = Date.now() + G.ms; const tick = () => { if (!G || G.done) return; $('plClock').textContent = Math.max(0, Math.ceil((end - Date.now()) / 1000)); G.tm = setTimeout(tick, 200); }; tick(); } if (DRAW[G.k].go) DRAW[G.k].go(); }, m.in);
  }
  function close() {
    if (G) { clearTimeout(G.tm); clearTimeout(G.cnt); clearInterval(G.iv); clearTimeout(G.wt); }
    G = null; $('playing').hidden = true; document.body.classList.remove('in-game');
  }
  function finish(m) {
    if (!G || G.done) return;
    G.done = true; clearTimeout(G.tm); clearInterval(G.iv); clearTimeout(G.wt);
    score(m.s);
    const k = G.k, won = m.win === G.me, draw = m.win === -1, them = G.them;
    const left = m.left !== undefined && m.left !== null;
    if (left) { const byMe = m.left === G.me; close(); if (!byMe) OC.toast(`${them} left the game`); return; }
    OC.addSys(`${GAMES[k].name}: you ${m.s[G.me]}, ${them} ${m.s[1 - G.me]}.`, 'common');
    OC.playSound('match'); OC.buzz(won ? [40, 50, 40, 50, 90] : 40);
    line(''); $('plCtl').innerHTML = ''; $('plClock').textContent = ''; $('plQuit').hidden = true;
    const r = document.createElement('div'); r.className = 'pl-end' + (won ? ' won' : '');
    r.innerHTML = '<b></b><div></div>'; r.firstChild.textContent = draw ? "It's a draw" : won ? 'You won' : `${them} won`;
    r.lastChild.append(btn('Play again', 'btn primary', () => { close(); ask(k); }), btn('Back to the chat', 'btn soft', close));
    $('plBoard').appendChild(r);
  }
  $('plQuit').onclick = () => { socket.emit('play-quit'); close(); };
  OC.playEnd = close;
  socket.on('partner-left', close); socket.on('matched', close);
  document.addEventListener('keydown', e => {
    if (!G || $('playing').hidden) return;
    if (e.key === 'Escape') { e.stopPropagation(); $('plQuit').hidden ? close() : $('plQuit').click(); }
    if (G && G.on && !G.done && DRAW[G.k].key) DRAW[G.k].key(e);
  });
  document.addEventListener('keyup', e => { if (G && G.on && !G.done && DRAW[G.k].keyup) DRAW[G.k].keyup(e); });
  const send = v => { if (G && G.on && !G.done) socket.emit('play', { v }); };
  socket.on('play', m => {
    if (m.t === 'start') return open(m);
    if (!G || m.k !== G.k) return;
    if (m.t === 'end') return finish(m);
    if (!G.done && DRAW[G.k][m.t]) DRAW[G.k][m.t](m);
  });

  // river: 30 stones, left to right and back again from the bottom
  const JUMP = { 4: 11, 9: 17, 15: 22, 20: 27, 13: 6, 18: 10, 24: 16, 28: 19 };
  const stone = n => { if (n <= 0) return [22, 372]; const r = Math.floor((n - 1) / 5), c = (n - 1) % 5; return [34 + (r % 2 ? 4 - c : c) * 58, 332 - r * 60]; };

  const DRAW = {
    race: {
      start() {
        $('plBoard').innerHTML = [1 - G.me, G.me].map(i => `<div class="lane" data-i="${i}"><i class="fin"></i><div class="rider">${RICKSHAW(mine(i) ? '#2F6FEB' : '#C4344F')}</div></div>`).join('');
        for (const [v, t] of [[0, 'Left'], [1, 'Right']]) {
          const b = btn(t, 'pedal', null); b.dataset.v = v;
          b.addEventListener('pointerdown', e => { e.preventDefault(); DRAW.race.tap(v); });
          $('plCtl').appendChild(b);
        }
        line('Left, right, left, right');
      },
      tap(v) { if (!G || !G.on || G.done || G.last === v) return; G.last = v; send(v); OC.buzz(6); $('plCtl').querySelectorAll('.pedal').forEach(b => b.classList.toggle('next', Number(b.dataset.v) !== v)); },
      go() { line(''); $('plCtl').firstChild.classList.add('next'); },
      key(e) { if (e.repeat) return; if (e.key === 'ArrowLeft') DRAW.race.tap(0); if (e.key === 'ArrowRight') DRAW.race.tap(1); },
      pos(m) { score(m.s); $('plBoard').querySelectorAll('.lane').forEach(l => { const v = m.s[Number(l.dataset.i)]; l.style.setProperty('--x', Math.min(1, v / 150)); l.style.setProperty('--r', v * 40 + 'deg'); l.classList.add('run'); }); },
    },
    kite: {
      start() { $('plBoard').innerHTML = `<div class="sky">${'<div class="cell"></div>'.repeat(9)}</div>`; line('Tap the kites. Leave the crows.'); },
      go() { line(''); },
      up(m) {
        const cell = $('plBoard').querySelectorAll('.cell')[m.c]; if (!cell) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'kt ' + m.k; b.dataset.id = m.id; b.setAttribute('aria-label', m.k);
        b.innerHTML = m.k === 'crow' ? CROW : m.k === 'gold' ? KITE('#F4C25B', '#FFF6DC') : KITE(...KCOL[m.col]); b.style.setProperty('--life', m.ms + 'ms');
        b.addEventListener('pointerdown', e => { e.preventDefault(); if (b.disabled) return; b.disabled = true; send(m.id); });
        cell.replaceChildren(b); setTimeout(() => { if (b.isConnected && !b.classList.contains('took')) b.remove(); }, m.ms);
      },
      took(m) {
        score(m.s);
        const b = $('plBoard').querySelector(`.kt[data-id="${m.id}"]`); if (!b) return;
        b.classList.add('took', mine(m.by) ? 'by-me' : 'by-them'); b.dataset.p = (m.p > 0 ? '+' : '\u2212') + Math.abs(m.p);
        if (mine(m.by)) OC.buzz(m.p > 0 ? 12 : [40, 30, 40]);
        setTimeout(() => b.remove(), 520);
      },
    },
    river: {
      start() {
        const line1 = Object.entries(JUMP).map(([a, b]) => { const [x1, y1] = stone(+a), [x2, y2] = stone(b), up = b > a, mx = (x1 + x2) / 2 + (up ? 20 : -20), my = (y1 + y2) / 2; return `<path class="${up ? 'flow' : 'pull'}" d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}"/>`; }).join('');
        const st = [...Array(30)].map((_, i) => { const [x, y] = stone(i + 1), j = JUMP[i + 1]; return `<g class="st ${j ? (j > i + 1 ? 'up' : 'down') : ''} ${i === 29 ? 'ghat' : ''}"><circle cx="${x}" cy="${y}" r="${i === 29 ? 21 : 18}"/><text x="${x}" y="${y + 5}" text-anchor="middle">${i === 29 ? 'Ghat' : i + 1}</text></g>`; }).join('');
        $('plBoard').innerHTML = `<div class="river"><svg class="rv" viewBox="0 0 300 392" aria-hidden="true"><defs><marker id="rvA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10Z" fill="#7DD6FF"/></marker><marker id="rvB" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 10 5 0 10Z" fill="#FF8FB1"/></marker></defs>${st}${line1}</svg>${[0, 1].map(i => `<div class="boat ${mine(i) ? 'my' : 'their'}" data-i="${i}">${BOAT(mine(i) ? '#3F8CFF' : '#E2557F')}</div>`).join('')}</div>`;
        for (const i of [0, 1]) DRAW.river.put(i, 0);
        const d = btn('', 'dice', () => { if (G && G.turn === G.me && !G.rolled) { G.rolled = true; d.disabled = true; send(1); OC.buzz(15); } }); d.disabled = true; d.setAttribute('aria-label', 'Roll'); d.innerHTML = '<i></i><span>Roll</span>'; $('plCtl').appendChild(d); DRAW.river.face(1);
      },
      face(n) { const P = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n]; const f = $('plCtl').querySelector('.dice i'); if (f) f.innerHTML = [...Array(9)].map((_, i) => `<u class="${P.includes(i + 1) ? 'on' : ''}"></u>`).join(''); },
      put(i, n) { const b = $('plBoard').querySelector(`.boat[data-i="${i}"]`), [x, y] = stone(n); if (!b) return; b.style.left = ((x + (mine(i) ? -9 : 9)) / 300) * 100 + '%'; b.style.top = ((y - 4) / 392) * 100 + '%'; },
      turn(m) { G.turn = m.who; G.rolled = false; const d = $('plCtl').querySelector('.dice'); if (d) d.disabled = !mine(m.who); line(mine(m.who) ? 'Your turn' : `${G.them}'s turn`); if (mine(m.who)) OC.buzz(20); },
      roll(m) {
        const d = $('plCtl').querySelector('.dice'); if (d) { d.classList.remove('rolling'); void d.offsetWidth; d.classList.add('rolling'); }
        DRAW.river.face(m.n);
        let n = m.from; const go = () => { if (!G || G.done) return; if (n < m.on) { n++; DRAW.river.put(m.by, n); G.wt = setTimeout(go, 130); } else if (m.to !== m.on) { line(m.to > m.on ? 'A good current!' : 'A whirlpool!'); G.wt = setTimeout(() => { DRAW.river.put(m.by, m.to); score(m.s); }, 320); } else { score(m.s); if (m.n === 6 && n < 30) line(mine(m.by) ? 'A six! Roll again' : 'A six!'); } };
        setTimeout(go, 300);
      },
    },
    dadu: {
      start() {
        $('plBoard').innerHTML = `<div class="room-d" data-ph="sleep">${DADU}<div class="plate"><div class="pile me"></div><div class="pile them"></div></div></div>`;
        const b = btn('Hold to take pitha', 'hold', null);
        const on = v => { if (!G || G.held === v) return; G.held = v; b.classList.toggle('down', v); send(v ? 1 : 0); };
        b.addEventListener('pointerdown', e => { e.preventDefault(); if (b.disabled) return; try { b.setPointerCapture(e.pointerId); } catch { /* fine */ } on(true); });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => on(false));
        b.addEventListener('contextmenu', e => e.preventDefault());
        G.press = on; $('plCtl').appendChild(b); line('Let go before he looks');
      },
      go() { line(''); },
      key(e) { if (e.key === ' ' && !e.repeat) { e.preventDefault(); G.press(true); } },
      keyup(e) { if (e.key === ' ') G.press(false); },
      ph(m) { $('plBoard').firstChild.dataset.ph = m.ph; if (m.ph === 'stir') OC.buzz(15); },
      hold(m) { $('plBoard').querySelector('.pile.' + (mine(m.by) ? 'me' : 'them')).classList.toggle('taking', m.on); },
      pos(m) { score(m.s); DRAW.dadu.piles(m.s); },
      piles(s) { for (const i of [0, 1]) { const el = $('plBoard').querySelector('.pile.' + (mine(i) ? 'me' : 'them')), n = Math.min(12, Math.ceil(s[i] / 5)); while (el.childElementCount < n) el.appendChild(art(PITHA, 'pt')); while (el.childElementCount > n) el.lastChild.remove(); } },
      caught(m) {
        score(m.s); DRAW.dadu.piles(m.s);
        const el = $('plBoard').querySelector('.pile.' + (mine(m.by) ? 'me' : 'them')); el.classList.remove('taking'); el.classList.add('caught'); setTimeout(() => el.classList.remove('caught'), 900);
        line(mine(m.by) ? 'Caught! Half goes back' : `${G.them} got caught`);
        if (!mine(m.by)) return;
        OC.buzz([90, 40, 90]); const b = $('plCtl').querySelector('.hold'); b.disabled = true; b.classList.remove('down'); G.held = false;
        setTimeout(() => { b.disabled = false; }, m.ms);
      },
    },
    find: {
      start() {
        $('plBoard').innerHTML = `<div class="pots">${[0, 1, 2].map(i => `<button type="button" class="pot" data-i="${i}" aria-label="${['Left', 'Middle', 'Right'][i]} pot"><span class="ltr">${LETTER}</span>${POT}</button>`).join('')}</div><div class="says" aria-live="polite"></div>`;
        $('plBoard').querySelectorAll('.pot').forEach(b => { b.disabled = true; b.onclick = () => { if (G.can) { G.can = false; DRAW.find.able(false); b.classList.add('picked'); send(Number(b.dataset.i)); OC.buzz(15); } }; });
      },
      able(on) { G.can = on; $('plBoard').querySelectorAll('.pot').forEach(b => { b.disabled = !on; }); },
      clock(ms) { clearInterval(G.iv); const end = Date.now() + ms; const f = () => { $('plClock').textContent = Math.max(0, Math.ceil((end - Date.now()) / 1000)); }; f(); G.iv = setInterval(f, 250); },
      hide(m) {
        score(m.s); $('plBoard').querySelectorAll('.pot').forEach(b => { b.className = 'pot'; }); $('plBoard').querySelector('.says').innerHTML = ''; $('plCtl').innerHTML = '';
        DRAW.find.clock(m.ms); G.hider = m.who; DRAW.find.able(mine(m.who));
        line(mine(m.who) ? 'Hide the chithi under a pot' : `${G.them} is hiding the chithi`);
      },
      mine(m) { $('plBoard').querySelectorAll('.pot')[m.at].classList.add('has'); },
      guess(m) {
        DRAW.find.clock(m.ms); DRAW.find.able(mine(m.who));
        line(mine(m.who) ? 'Where is it? Ask, then tap a pot' : 'Bluff a little');
        const words = mine(m.who) ? DRAW.find.ASK : DRAW.find.TELL; $('plCtl').innerHTML = '';
        const row = document.createElement('div'); row.className = 'say-row';
        words.forEach((t, n) => row.appendChild(btn(t, 'say', () => socket.emit('play', { say: n })))); $('plCtl').appendChild(row);
      },
      ASK: ['Left?', 'Middle?', 'Right?', 'Look at me', 'You are lying', 'Last chance'],
      TELL: ["It's on the left", "It's in the middle", "It's on the right", 'Trust me', 'Not that one', 'Maybe'],
      say(m) { const box = $('plBoard').querySelector('.says'), s = document.createElement('span'); s.className = mine(m.by) ? 'me' : 'them'; s.textContent = (m.by === G.hider ? DRAW.find.TELL : DRAW.find.ASK)[m.n]; box.appendChild(s); while (box.childElementCount > 4) box.firstChild.remove(); },
      open(m) {
        clearInterval(G.iv); $('plClock').textContent = ''; DRAW.find.able(false); $('plCtl').innerHTML = '';
        $('plBoard').querySelectorAll('.pot').forEach((b, i) => { b.classList.remove('has'); if (i === m.at || i === m.pick) b.classList.add('lift'); b.classList.toggle('here', i === m.at); });
        score(m.s);
        const me = mine(m.who);
        line(m.pick === null ? 'Too slow' : m.right ? (me ? 'You found it' : `${G.them} found it`) : me ? 'Not there' : 'They fell for it');
        OC.buzz(m.right === me ? [30, 40, 60] : 30);
      },
    },
  };
})();
