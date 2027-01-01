// Five small games for two people. The server keeps the score, so both phones always see the same thing.
//   race:  pedal a rickshaw, left and right in turn, for 20 seconds
//   kite:  catch kites as they come up, leave the crows alone
//   river: dice, currents that carry you up and whirlpools that pull you back
//   dadu:  take pitha while Dadu sleeps, stop before he looks
//   find:  hide a chithi under one of three pots and bluff
const crypto = require('crypto');
const rnd = (a, b) => a + Math.random() * (b - a);
const FAST = process.env.PLAY_FAST ? Number(process.env.PLAY_FAST) : 1; // tests run the clock faster

const RACE_END = 150;
const RIVER = { end: 30, jump: { 4: 11, 9: 17, 15: 22, 20: 27, 13: 6, 18: 10, 24: 16, 28: 19 } };

const KINDS = {
  race: {
    ms: 20000,
    start(g) { g.s = [0, 0]; g.last = [null, null]; g.at = [0, 0]; g.every(100, () => { if (g.dirty) { g.dirty = false; g.send({ t: 'pos', s: g.s }); } }); },
    move(g, i, m) {
      const now = Date.now(), side = m.v === 1 ? 1 : 0;
      if (side === g.last[i] || now - g.at[i] < 40) return;
      g.last[i] = side; g.at[i] = now; g.s[i]++; g.dirty = true;
      if (g.s[i] >= RACE_END) g.end();
    },
  },
  kite: {
    ms: 45000,
    start(g) {
      g.s = [0, 0]; g.up = new Map(); let n = 0;
      const spawn = () => {
        const used = new Set([...g.up.values()].map(k => k.c)), free = [...Array(9).keys()].filter(c => !used.has(c));
        if (free.length > 4) {
          const r = Math.random(), k = { id: ++n, c: free[Math.floor(Math.random() * free.length)], k: r < 0.12 ? 'gold' : r < 0.36 ? 'crow' : 'kite', col: crypto.randomInt(4), ms: Math.round(rnd(1000, 1700)) };
          g.up.set(k.id, k); g.send({ t: 'up', ...k });
          g.after(k.ms + 250, () => g.up.delete(k.id));
        }
        g.after(rnd(380, 820), spawn);
      };
      spawn();
    },
    move(g, i, m) {
      const k = g.up.get(m.v);
      if (!k) return;
      g.up.delete(m.v);
      const p = k.k === 'gold' ? 3 : k.k === 'crow' ? -1 : 1;
      g.s[i] = Math.max(0, g.s[i] + p);
      g.send({ t: 'took', id: k.id, by: i, p, s: g.s });
    },
  },
  river: {
    ms: 120000,
    start(g) { g.s = [0, 0]; g.turn = crypto.randomInt(2); g.busy = false; KINDS.river.ask(g); },
    ask(g) { g.send({ t: 'turn', who: g.turn, ms: 8000 }); clearTimeout(g.wait); g.wait = g.after(8000, () => KINDS.river.roll(g)); },
    move(g, i) { if (i === g.turn && !g.busy) KINDS.river.roll(g); },
    roll(g) {
      if (g.busy) return;
      g.busy = true; clearTimeout(g.wait);
      const i = g.turn, n = crypto.randomInt(6) + 1, from = g.s[i], on = Math.min(RIVER.end, from + n), to = RIVER.jump[on] || on;
      g.s[i] = to;
      g.send({ t: 'roll', by: i, n, from, on, to, s: g.s });
      g.after(700 + n * 130 + (to !== on ? 700 : 0), () => {
        g.busy = false;
        if (to >= RIVER.end) return g.end();
        if (n !== 6) g.turn = 1 - i; // a six rolls again
        KINDS.river.ask(g);
      });
    },
  },
  dadu: {
    ms: 45000,
    start(g) {
      g.s = [0, 0]; g.hold = [false, false]; g.frozen = [0, 0]; g.ph = 'sleep';
      const go = (ph, ms, next) => { g.ph = ph; g.since = Date.now(); g.send({ t: 'ph', ph }); g.after(ms, next); };
      const sleep = () => go('sleep', rnd(1400, 4600), () => go('stir', rnd(550, 1100), () => (Math.random() < 0.25 ? sleep() : go('look', rnd(1300, 2100), sleep)))); // sometimes he only turns over
      sleep();
      g.every(250, () => {
        const now = Date.now(); let ch = false;
        for (const i of [0, 1]) {
          if (!g.hold[i] || g.frozen[i] > now) continue;
          if (g.ph === 'look') {
            if (now - g.since < 280) continue; // a little time for the network
            g.hold[i] = false; g.frozen[i] = now + 2200; g.s[i] = Math.floor(g.s[i] / 2);
            g.send({ t: 'caught', by: i, s: g.s, ms: 2200 });
          } else { g.s[i]++; ch = true; }
        }
        if (ch) g.send({ t: 'pos', s: g.s });
      });
    },
    move(g, i, m) { const on = m.v === 1; if (g.hold[i] === on || (on && g.frozen[i] > Date.now())) return; g.hold[i] = on; g.send({ t: 'hold', by: i, on }); },
  },
  find: {
    ms: 0, rounds: 6,
    start(g) { g.s = [0, 0]; g.round = 0; g.hider = crypto.randomInt(2); KINDS.find.hide(g); },
    hide(g) {
      if (g.round >= KINDS.find.rounds) return g.end();
      g.round++; g.hider = 1 - g.hider; g.at = null; g.step = 'hide';
      g.send({ t: 'hide', who: g.hider, round: g.round, of: KINDS.find.rounds, ms: 12000, s: g.s });
      clearTimeout(g.wait); g.wait = g.after(12000, () => KINDS.find.put(g, crypto.randomInt(3)));
    },
    put(g, at) {
      g.at = at; g.step = 'guess'; g.said = [0, 0];
      g.send({ t: 'guess', who: 1 - g.hider, ms: 25000 });
      g.to(g.hider, { t: 'mine', at });
      clearTimeout(g.wait); g.wait = g.after(25000, () => KINDS.find.open(g, null));
    },
    open(g, pick) {
      clearTimeout(g.wait); g.step = 'open';
      const right = pick === g.at;
      g.s[right ? 1 - g.hider : g.hider]++;
      g.send({ t: 'open', at: g.at, pick, right, who: 1 - g.hider, s: g.s });
      g.wait = g.after(2600, () => KINDS.find.hide(g));
    },
    move(g, i, m) {
      if (g.step === 'guess' && Number.isInteger(m.say) && m.say >= 0 && m.say < 6) { if (++g.said[i] <= 8) g.send({ t: 'say', by: i, n: m.say }); return; }
      if (!Number.isInteger(m.v) || m.v < 0 || m.v > 2) return;
      if (g.step === 'hide' && i === g.hider) KINDS.find.put(g, m.v);
      else if (g.step === 'guess' && i !== g.hider) KINDS.find.open(g, m.v);
    },
  },
};

module.exports = ({ users, partnerOf, emitToUser }) => {
  const games = new Map(); // user id -> game
  function begin(a, b, kind) {
    const K = KINDS[kind], ids = [a.id, b.id], timers = new Set();
    const to = (i, m) => { const x = users.get(ids[i]); if (x) x.socket.emit('play', { ...m, k: kind }); };
    const g = {
      kind, ids, to, over: false, on: false,
      send: m => { to(0, m); to(1, m); },
      after: (ms, fn) => { const t = setTimeout(() => { timers.delete(t); if (!g.over) fn(); }, ms / FAST); timers.add(t); return t; },
      every: (ms, fn) => { const t = setInterval(() => { if (!g.over) fn(); }, ms); timers.add(t); },
      end: why => {
        if (g.over) return;
        g.over = true;
        for (const t of timers) { clearTimeout(t); clearInterval(t); }
        for (const id of ids) if (games.get(id) === g) games.delete(id);
        const s = g.s || [0, 0];
        g.send({ t: 'end', s, win: why === undefined ? (s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1) : -1, left: why });
      },
    };
    for (const id of ids) games.set(id, g);
    for (const i of [0, 1]) to(i, { t: 'start', you: i, in: 2600 / FAST, ms: K.ms / FAST });
    g.after(2600, () => { g.on = true; K.start(g); if (K.ms) g.after(K.ms, () => g.end()); });
  }
  const leave = u => { const g = games.get(u.id); if (g) g.end(g.ids.indexOf(u.id)); u.playAsk = null; };
  function attach(socket, u) {
    socket.on('play-ask', (d = {}) => {
      if (!KINDS[d.kind] || games.has(u.id) || Date.now() - (u.lastPlay || 0) < 1000) return;
      u.lastPlay = Date.now(); u.playAsk = d.kind;
      const p = partnerOf(u);
      if (p) p.socket.emit('play-ask', { kind: d.kind });
      else if (u.dm && u.userId) emitToUser(u.dm, 'fr', { from: u.userId, ev: 'play-ask', data: { kind: d.kind } });
    });
    socket.on('play-answer', (d = {}) => {
      // who asked: the stranger, or this friend on whichever phone they asked from
      const f = partnerOf(u) || [...users.values()].find(x => u.dm && x.userId === u.dm && x.dm === u.userId && x.playAsk === d.kind && !x.away);
      if (!f || f.playAsk !== d.kind || games.has(u.id) || games.has(f.id)) return socket.emit('play-gone');
      f.playAsk = null;
      if (!d.yes) return f.socket.emit('play-no', {});
      u.playAsk = null;
      begin(f, u, d.kind);
    });
    socket.on('play', (m = {}) => { const g = games.get(u.id); if (g && g.on && !g.over && m && typeof m === 'object') KINDS[g.kind].move(g, g.ids.indexOf(u.id), m); });
    socket.on('play-quit', () => { const g = games.get(u.id); if (g) g.end(g.ids.indexOf(u.id)); });
  }
  return { attach, leave };
};
