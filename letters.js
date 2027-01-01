// Letters and people: everyone's own chithi inbox, private chithi, people you met today, blocks, days on Ochenaa, contact swap and feedback.
// Every letter needs a nickname. It is kept with the letter for its writer and is never sent to the reader.
// Nobody ever sees another person's account number, device code or IP: the app only gets short-lived ids.
const crypto = require('crypto');

const LETTER_DAYS = 30;             // private chithi are deleted after this long
const MET_MS = 24 * 3600000;        // "people you met today"
const BOX_A_DAY = 10;               // letters one person can send to the same inbox in a day
const { PAPERS, PENS, STAMPS, FEELS } = require('./public/lists');
const DAY = 86400000;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s]+/i;
const rid = n => crypto.randomBytes(n).toString('hex');
const cleanBody = (t, max) => (typeof t === 'string' ? t.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, max) : '');

// how a letter looks: paper, pen, stamp, and what it is about
const cleanLook = d => ({
  paper: PAPERS.includes(d.paper) ? d.paper : 'cream', pen: PENS.includes(d.pen) ? d.pen : 'ink',
  stamp: STAMPS.includes(d.stamp) ? d.stamp : 'heart', feel: FEELS.includes(d.feel) ? d.feel : null,
});
const cleanWord = (t, max) => cleanBody(t, 200).replace(/\s+/g, ' ').slice(0, max).trim();

const make = ({ db, users, keyOf, partnerOf, isBanned, cleanTalk, noteReport, ipLimit }) => {
  const met = new Map();     // person key -> [{ id, key, name, avatar, gender, at }]
  const blocks = new Map();  // owner key -> Map(blocked key -> { id, name, at })
  const days = new Map();    // person key -> { n, last }

  const has = (a, b) => { const m = blocks.get(a), x = m && m.get(b); return !!x && (!x.until || x.until > Date.now()); }; // a block can be for a day
  const blocked = (a, b) => has(a, b) || has(b, a);
  const online = key => [...users.values()].filter(x => keyOf(x) === key);
  const tell = (key, ev, data) => { for (const x of online(key)) x.socket.emit(ev, data); };

  async function load() {
    for (const b of await db.listBlocks()) {
      if (!blocks.has(b.owner)) blocks.set(b.owner, new Map());
      blocks.get(b.owner).set(b.target, { id: b.id, name: b.name, at: b.at, until: b.until || null });
    }
    for (const d of await db.listDays()) days.set(d.key, { n: d.n, last: d.last });
  }

  // how many different days someone has come to Ochenaa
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

  const forReader = (l, k) => {
    const x = l.extra || {}, out = l.from === k;
    return {
      id: l.id, body: l.body, paper: l.paper, pen: x.pen || 'ink', stamp: x.stamp || null, feel: x.feel || null, hint: x.hint || '', loved: !!x.loved,
      at: l.at, openAt: l.openAt, reply: !!l.replyTo, box: l.kind === 'box', out, name: out ? l.toName : l.fromName,
      ...(out ? { nick: x.nick || '', re: l.replyTo || null } : {}), // only the writer gets their nickname back, and which letter this answers
      read: !!l.readAt, waiting: l.openAt > Date.now(), looking: !l.to,
    };
  };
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
    const unread = async k => (await db.unreadLetters(k)).filter(f => !blocked(f, k)).length;
    on('letters', async (d, reply) => {
      const k = keyOf(u), rows = await db.listLetters(k, Number(d.before) || null);
      const list = rows.filter(l => !(l.to === k && l.openAt > Date.now()) && !(l.to === k && blocked(l.from, k)));
      reply({ ok: true, items: list.map(l => forReader(l, k)), unread: await unread(k), more: rows.length === 200 ? rows[rows.length - 1].at : null });
    });
    on('letter-send', async (d, reply) => {
      if (isBanned(u)) return reply({ ok: false, error: 'You cannot write right now.' });
      const from = keyOf(u), now = Date.now();
      let body = cleanBody(d.body, 2000);
      const nick = cleanWord(d.nick, 20), hint = cleanWord(d.hint, 60);
      const [kind, ref] = String(d.to || '').split(':');
      if (body.length < 3) return reply({ ok: false, error: 'Write a little more first.' });
      if (URL_RE.test(body + ' ' + hint)) return reply({ ok: false, error: 'Links are not allowed in letters.' });
      if (kind !== 'reply' && nick.length < 2) return reply({ ok: false, error: 'Add a nickname.', field: 'nick' });
      if (now - (u.lastLetter || 0) < 5000) return reply({ ok: false, error: 'One moment, then try again.' });
      if (!ipLimit(u.ip)) return reply({ ok: false, error: 'A lot of letters came from this network. Try again in an hour.' });
      let to = null, toName = 'A stranger', fromName = 'A stranger', replyTo = null;
      if (kind === 'box') {
        const owner = /^[A-Za-z0-9_]{3,20}$/.test(ref || '') ? await db.findUserByName(ref) : null;
        if (!owner) return reply({ ok: false, error: 'Nobody has this link.' });
        to = 'u:' + owner.id; toName = owner.username; fromName = 'Someone';
        if (to === from) return reply({ ok: false, error: 'This is your own link. Share it with someone.' });
        if (!owner.boxOpen || blocked(from, to)) return reply({ ok: false, error: `${toName} is not taking letters right now.` });
        if (await db.countLetters(from, 'box', now - DAY, to) >= BOX_A_DAY) return reply({ ok: false, error: `That is enough letters to ${toName} for one day.` });
        if (owner.boxClean) body = cleanTalk(body);
      } else if (kind === 'stranger') {
        if (await db.countLetters(from, 'stranger', now - DAY) >= 5) return reply({ ok: false, error: 'You can send 5 letters to strangers a day.' });
        body = cleanTalk(body);
        const x = findStranger(from);
        if (x) to = keyOf(x);
      } else if (kind === 'met') {
        const m = (met.get(from) || []).find(x => x.id === ref && now - x.at < MET_MS);
        if (!m) return reply({ ok: false, error: 'You can write to someone for a day after you meet.' });
        to = m.key; toName = m.name; fromName = 'Someone you met';
      } else if (kind === 'reply') {
        const l = await db.getLetter(ref);
        if (!l || l.to !== from) return reply({ ok: false, error: 'This letter is gone.' });
        to = l.from; toName = l.fromName; fromName = l.toName; replyTo = l.id; // each side keeps the name the other already knows
      } else return reply({ ok: false, error: 'Choose who it is for.' });
      if (await db.countLetters(from, 'all', now - DAY) >= 40) return reply({ ok: false, error: 'That is a lot of letters for one day. Try again tomorrow.' });
      if (to && blocked(from, to)) return reply({ ok: false, error: 'This person is not taking letters.' });
      u.lastLetter = now;
      const later = Number(d.openAt), { paper, ...look } = cleanLook(d);
      const l = {
        id: rid(8), from, to, fromName, fromAvatar: null, toName, body, paper, kind, replyTo, at: now, extra: { ...look, nick, hint },
        openAt: Number.isFinite(later) && later > now ? Math.min(later, now + 48 * 3600000) : now, readAt: null,
      };
      await db.addLetter(l);
      if (to && l.openAt <= now) tell(to, 'letter-new', forReader(l, to));
      reply({ ok: true, letter: forReader(l, from) });
    });
    // the reader can give a letter a heart; its writer sees it
    on('letter-love', async (d, reply) => {
      const l = await db.getLetter(String(d.id || ''));
      if (!l || l.to !== keyOf(u)) return reply({ ok: false });
      await db.setLetterExtra(l.id, { ...(l.extra || {}), loved: !!d.on });
      tell(l.from, 'letters-changed');
      reply({ ok: true });
    });
    // your own inbox: open or closed, rude words hidden or not
    on('box', async (d, reply) => {
      if (!u.userId) return reply({ ok: false, error: 'Sign in first.' });
      let me = await db.getUser(u.userId);
      if (!me) return reply({ ok: false });
      if ('open' in d || 'clean' in d || 'chat' in d) me = await db.setBox(u.userId, { open: 'open' in d ? !!d.open : me.boxOpen, clean: 'clean' in d ? !!d.clean : me.boxClean, chat: 'chat' in d ? !!d.chat : me.chatOpen });
      reply({ ok: true, name: me.username, open: me.boxOpen, clean: me.boxClean, chat: me.chatOpen, total: await db.countBox(keyOf(u)) });
    });
    on('letter-read', async d => { await db.readLetter(String(d.id || ''), keyOf(u)); });
    on('letter-delete', async (d, reply) => { reply({ ok: await db.deleteLetter(String(d.id || ''), keyOf(u)) }); });
    on('letter-report', async (d, reply) => {
      const l = await db.getLetter(String(d.id || ''));
      if (!l || l.to !== keyOf(u)) return reply({ ok: false });
      await block(l.from, l.fromName);
      noteReport({ name: (l.extra && l.extra.nick) || l.fromName, by: u.name, reason: 'letter', text: l.body.slice(0, 300), key: l.from });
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

    // ----- blocks, for a day or for good: neither of you is matched with, asked by or written to by the other -----
    async function block(target, name, today) {
      const k = keyOf(u);
      if (!target || target === k) return;
      if (!blocks.has(k)) blocks.set(k, new Map());
      const old = blocks.get(k).get(target);
      if (old && (!old.until || today)) { if (!old.until || old.until > Date.now()) return; }
      const b = { id: old ? old.id : rid(6), name: String(name || 'Someone').slice(0, 20), at: Date.now(), until: today ? Date.now() + DAY : null };
      blocks.get(k).set(target, b);
      await db.addBlock({ owner: k, target, ...b });
    }
    on('block', async (d, reply) => {
      const k = keyOf(u);
      if (d.met) { const m = (met.get(k) || []).find(x => x.id === d.met); if (m) await block(m.key, m.name); return reply({ ok: !!m }); }
      if (d.letter) { const l = await db.getLetter(String(d.letter)); if (l && l.to === k) await block(l.from, l.fromName); return reply({ ok: !!l }); }
      const p = partnerOf(u);
      if (!p) return reply({ ok: false });
      await block(keyOf(p), p.name, !!d.today);
      reply({ ok: true, name: p.name });
    });
    on('blocks', (_d, reply) => reply({ ok: true, people: [...(blocks.get(keyOf(u)) || new Map()).values()].filter(b => !b.until || b.until > Date.now()).sort((a, b) => b.at - a.at) }));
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
module.exports = make;
module.exports.cleanLook = cleanLook;
module.exports.cleanWord = cleanWord;
