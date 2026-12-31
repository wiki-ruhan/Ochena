// Letters and people: private chithi, people you met today, blocks, days on Ochena, contact swap and feedback.
// Nobody ever sees another person's account number, device code or IP: the app only gets short-lived ids.
const crypto = require('crypto');

const LETTER_DAYS = 30;             // private chithi are deleted after this long
const MET_MS = 24 * 3600000;        // "people you met today"
const PAPERS = ['cream', 'rose', 'leaf', 'night'];
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s]+/i;
const rid = n => crypto.randomBytes(n).toString('hex');
const cleanBody = (t, max) => (typeof t === 'string' ? t.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max) : '');

module.exports = ({ db, users, keyOf, partnerOf, isBanned, cleanTalk, noteReport }) => {
  const met = new Map();     // person key -> [{ id, key, name, avatar, gender, at }]
  const blocks = new Map();  // owner key -> Map(blocked key -> { id, name, at })
  const days = new Map();    // person key -> { n, last }

  const blocked = (a, b) => !!((blocks.get(a) && blocks.get(a).has(b)) || (blocks.get(b) && blocks.get(b).has(a)));
  const online = key => [...users.values()].filter(x => keyOf(x) === key);
  const tell = (key, ev, data) => { for (const x of online(key)) x.socket.emit(ev, data); };

  async function load() {
    for (const b of await db.listBlocks()) {
      if (!blocks.has(b.owner)) blocks.set(b.owner, new Map());
      blocks.get(b.owner).set(b.target, { id: b.id, name: b.name, at: b.at });
    }
    for (const d of await db.listDays()) days.set(d.key, { n: d.n, last: d.last });
  }

  // how many different days someone has come to Ochena
  function countDay(u) {
    const k = keyOf(u);
    if (k.startsWith('ip:')) return;
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); // Dhaka day
    const d = days.get(k) || { n: 0, last: '' };
    if (d.last === today) return;
    d.n++; d.last = today; days.set(k, d);
    db.saveDay(k, d.n, d.last).catch(e => console.error('[days]', e.message));
  }
  const dayCount = u => (days.get(keyOf(u)) || {}).n || 0;

  // remember who met whom, for a day, in memory only
  function onPair(a, b) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const k = keyOf(x), other = keyOf(y);
      const list = (met.get(k) || []).filter(m => m.key !== other && Date.now() - m.at < MET_MS);
      list.unshift({ id: rid(6), key: other, name: y.name, avatar: y.avatar, gender: y.gender, at: Date.now() });
      met.set(k, list.slice(0, 30));
    }
  }
  setInterval(() => {
    const now = Date.now();
    for (const [k, list] of met) { const keep = list.filter(m => now - m.at < MET_MS); if (keep.length) met.set(k, keep); else met.delete(k); }
  }, 600000).unref();

  const forReader = (l, k) => ({
    id: l.id, body: l.body, paper: l.paper, at: l.at, openAt: l.openAt, reply: !!l.replyTo,
    out: l.from === k, name: l.from === k ? l.toName : l.fromName, avatar: l.from === k ? null : l.fromAvatar,
    read: !!l.readAt, waiting: l.openAt > Date.now(), looking: !l.to,
  });
  const canGet = (x, from) => !x.away && x.letters !== false && keyOf(x) !== from && !blocked(keyOf(x), from);

  // a letter to "one stranger" goes to a random person who is here, or waits for the next one
  function findStranger(from) {
    const pool = new Map();
    for (const x of users.values()) if (canGet(x, from)) pool.set(keyOf(x), x);
    const list = [...pool.values()];
    return list.length ? list[crypto.randomInt(list.length)] : null;
  }
  async function deliverWaiting(u) {
    if (u.letters === false) return;
    const k = keyOf(u);
    for (const l of await db.lettersLooking()) {
      if (l.from === k || blocked(l.from, k)) continue;
      if (!(await db.claimLetter(l.id, k, u.name))) continue;
      if (l.openAt <= Date.now()) u.socket.emit('letter-new', forReader({ ...l, to: k }, k));
      tell(l.from, 'letters-changed');
      return; // one at a time: a letter is something to sit with
    }
  }
  // letters set to arrive later
  let lastTick = Date.now();
  setInterval(async () => {
    const now = Date.now(), since = lastTick; lastTick = now;
    try { for (const l of await db.lettersOpening(since, now)) if (l.to) tell(l.to, 'letter-new', forReader(l, l.to)); } catch (e) { console.error('[letters]', e.message); }
  }, 15000).unref();

  function attach(socket, u) {
    const on = (ev, fn) => socket.on(ev, async (d, ack) => {
      if (typeof d === 'function') { ack = d; d = {}; }
      const reply = typeof ack === 'function' ? ack : () => {};
      try { await fn(d && typeof d === 'object' ? d : {}, reply); }
      catch (e) { console.error(`[${ev}]`, e.message); reply({ ok: false, error: 'That did not work. Try again.' }); }
    });

    on('letters-pref', d => { u.letters = d.on !== false; if (u.letters) return deliverWaiting(u); });
    on('letters', async (_d, reply) => {
      const k = keyOf(u);
      const list = (await db.listLetters(k)).filter(l => !(l.to === k && l.openAt > Date.now()) && !(l.to === k && blocked(l.from, k)));
      reply({ ok: true, items: list.map(l => forReader(l, k)), unread: list.filter(l => l.to === k && !l.readAt).length });
    });
    on('letter-send', async (d, reply) => {
      if (isBanned(u)) return reply({ ok: false, error: 'You cannot write right now.' });
      const from = keyOf(u), now = Date.now();
      let body = cleanBody(d.body, 2000);
      if (body.length < 3) return reply({ ok: false, error: 'Write a little more first.' });
      if (URL_RE.test(body)) return reply({ ok: false, error: 'Links are not allowed in letters.' });
      if (now - (u.lastLetter || 0) < 5000) return reply({ ok: false, error: 'One moment, then try again.' });
      const [kind, ref] = String(d.to || '').split(':');
      let to = null, toName = 'A stranger', replyTo = null;
      if (kind === 'stranger') {
        if (await db.countLetters(from, 'stranger', now - 86400000) >= 5) return reply({ ok: false, error: 'You can send 5 letters to strangers a day.' });
        body = cleanTalk(body);
        const x = findStranger(from);
        if (x) to = keyOf(x);
      } else if (kind === 'met') {
        const m = (met.get(from) || []).find(x => x.id === ref && now - x.at < MET_MS);
        if (!m) return reply({ ok: false, error: 'You can write to someone for a day after you meet.' });
        to = m.key; toName = m.name;
      } else if (kind === 'reply') {
        const l = await db.getLetter(ref);
        if (!l || l.to !== from) return reply({ ok: false, error: 'This letter is gone.' });
        to = l.from; toName = l.fromName; replyTo = l.id;
      } else return reply({ ok: false, error: 'Choose who it is for.' });
      if (await db.countLetters(from, 'all', now - 86400000) >= 40) return reply({ ok: false, error: 'That is a lot of letters for one day. Try again tomorrow.' });
      if (to && blocked(from, to)) return reply({ ok: false, error: 'This person is not taking letters.' });
      u.lastLetter = now;
      const later = Number(d.openAt);
      const l = {
        id: rid(8), from, to, fromName: d.anonymous ? 'A stranger' : u.name, fromAvatar: d.anonymous ? null : u.avatar, toName, body,
        paper: PAPERS.includes(d.paper) ? d.paper : 'cream', kind, replyTo, at: now,
        openAt: Number.isFinite(later) && later > now ? Math.min(later, now + 48 * 3600000) : now, readAt: null,
      };
      await db.addLetter(l);
      if (to && l.openAt <= now) tell(to, 'letter-new', forReader(l, to));
      reply({ ok: true, letter: forReader(l, from) });
    });
    on('letter-read', async d => { await db.readLetter(String(d.id || ''), keyOf(u)); });
    on('letter-delete', async (d, reply) => { reply({ ok: await db.deleteLetter(String(d.id || ''), keyOf(u)) }); });
    on('letter-report', async (d, reply) => {
      const l = await db.getLetter(String(d.id || ''));
      if (!l || l.to !== keyOf(u)) return reply({ ok: false });
      await block(l.from, l.fromName);
      noteReport({ name: l.fromName, by: u.name, reason: 'letter', text: l.body.slice(0, 300), key: l.from });
      await db.deleteLetter(l.id, keyOf(u));
      reply({ ok: true });
    });

    // ----- people you met today -----
    on('met', (_d, reply) => {
      const k = keyOf(u);
      reply({ ok: true, people: (met.get(k) || []).filter(m => Date.now() - m.at < MET_MS && !blocked(k, m.key)).map(m => {
        const live = online(m.key).find(x => !x.away && x.listed);
        return { id: m.id, name: m.name, avatar: m.avatar, gender: m.gender, at: m.at, pub: live ? live.pub : null };
      }) });
    });

    // ----- blocks: neither of you is matched with, asked by or written to by the other again -----
    async function block(target, name) {
      const k = keyOf(u);
      if (!target || target === k) return;
      if (!blocks.has(k)) blocks.set(k, new Map());
      if (blocks.get(k).has(target)) return;
      const b = { id: rid(6), name: String(name || 'Someone').slice(0, 20), at: Date.now() };
      blocks.get(k).set(target, b);
      await db.addBlock({ owner: k, target, ...b });
    }
    on('block', async (d, reply) => {
      const k = keyOf(u);
      if (d.met) { const m = (met.get(k) || []).find(x => x.id === d.met); if (m) await block(m.key, m.name); return reply({ ok: !!m }); }
      if (d.letter) { const l = await db.getLetter(String(d.letter)); if (l && l.to === k) await block(l.from, l.fromName); return reply({ ok: !!l }); }
      const p = partnerOf(u);
      if (!p) return reply({ ok: false });
      await block(keyOf(p), p.name);
      reply({ ok: true, name: p.name });
    });
    on('blocks', (_d, reply) => reply({ ok: true, people: [...(blocks.get(keyOf(u)) || new Map()).values()].sort((a, b) => b.at - a.at) }));
    on('unblock', async (d, reply) => {
      const m = blocks.get(keyOf(u)); if (!m) return reply({ ok: false });
      for (const [target, b] of m) if (b.id === d.id) { m.delete(target); await db.removeBlock(keyOf(u), target); return reply({ ok: true }); }
      reply({ ok: false });
    });

    // ----- swap contacts: shown only once both have written one -----
    on('swap', (d, reply) => {
      const p = partnerOf(u);
      const text = cleanBody(d.text, 80).replace(/\s+/g, ' ');
      if (!p || !text) return reply({ ok: false });
      u.swap = { with: p.id, text };
      if (p.swap && p.swap.with === u.id) {
        p.socket.emit('swapped', { text });
        socket.emit('swapped', { text: p.swap.text });
        u.swap = p.swap = null;
      } else p.socket.emit('swap-asked');
      reply({ ok: true });
    });

    on('feedback', async (d, reply) => {
      const body = cleanBody(d.text, 1000);
      if (body.length < 3) return reply({ ok: false, error: 'Write a little more first.' });
      if (Date.now() - (u.lastFeedback || 0) < 30000) return reply({ ok: false, error: 'One moment, then try again.' });
      u.lastFeedback = Date.now();
      await db.addFeedback({ id: rid(6), name: u.name, body });
      reply({ ok: true });
    });
  }

  return { attach, load, onPair, blocked, countDay, dayCount, deliverWaiting, purge: () => db.purgeLetters(LETTER_DAYS) };
};
