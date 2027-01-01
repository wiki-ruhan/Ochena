// Ochenaa — random stranger chat: text first, voice calls + media only with permission.
// Express serves the site + account API; Socket.IO does matching, chat, permissions,
// call signaling and media relay. Messages, calls and media are relayed live and never stored.

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server } = require('socket.io');
const db = require('./db');
const auth = require('./auth');

const PORT = process.env.PORT || 3000;
const REPORT_BAN_THRESHOLD = Number(process.env.REPORT_BAN_THRESHOLD) || 5; // distinct reporters
const BAN_MINUTES = Number(process.env.BAN_MINUTES) || 15;
const LOG_RETENTION_DAYS = Number(process.env.LOG_RETENTION_DAYS) || 90;
const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB per photo / video / voice message
const MAX_REQUESTS = 5;                   // permission (call, media, link) requests per stranger, per type

const { CAMPUSES, MBTI } = require('./public/lists');
const AVATAR_COUNT = 12;
const GENDERS = ['male', 'female', 'other'];
const PURPOSES = ['sweet', 'spicy', 'adda', 'casual', 'bored', 'vai', 'meye', 'chele', 'moja'];
const OLD_PURPOSE = { buddy: 'vai' };
const MATCH_WITH = ['anyone', 'male', 'female', 'strict-female'];
// Interests are picked from this list only (no free text)
const INTERESTS = ['movies', 'music', 'engineering', 'anime', 'books', 'travel',
  'food', 'photography', 'art', 'fitness', 'study', 'business', 'technology', 'fashion', 'poetry',
  'cars', 'history', 'singing'];
const CITIES = ['Dhaka', 'Chattogram', 'Sylhet', 'Rajshahi', 'Khulna', 'Barishal', 'Rangpur', 'Mymensingh', 'Cumilla', 'Gazipur',
  'Narayanganj', 'Bogura', 'Dinajpur', "Cox's Bazar", 'Jashore', 'Outside Bangladesh'];
const LANGS = ['english', 'bangla', 'banglish'];
// "Your personality": a preset, or a few words of their own
const MOODS = ['shy', 'exploring', 'wild', 'calm', 'introvert', 'outgoing'];
const cleanMood = m => {
  if (MOODS.includes(m)) return m;
  if (typeof m !== 'string') return null;
  const t = m.replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return t.length >= 2 ? t : null;
};
// University: one from the list, or a few words of their own
const cleanCampus = c => {
  if (typeof c !== 'string') return null;
  const t = c.replace(/[^\p{L}\p{N} .&'\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  return t.length < 2 ? null : CAMPUSES.find(x => x.toLowerCase() === t.toLowerCase()) || t;
};
const SPACES = ['liberal', 'adulting', 'voicematch', 'subject']; // separate chat pools and rooms
// Meet and letters: vulgar words are hidden before they reach anyone.
const VULGAR = ['fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'slut', 'whore', 'nude', 'nudes', 'sex', 'sexy', 'sexting',
  'horny', 'dick', 'cock', 'pussy', 'boobs', 'boob', 'tits', 'porn', 'xxx', 'choda', 'chodi', 'chudi', 'chudbo', 'chodbo', 'chodachodi',
  'magi', 'khanki', 'khankir', 'dhon', 'voda', 'bhoda', 'bokachoda', 'madarchod', 'madarchud', 'bhenchod', 'randi', 'haramjada', 'haramzada'];
const VULGAR_RE = new RegExp('\\b(' + VULGAR.join('|') + ')\\b', 'gi');
const cleanTalk = t => t.replace(VULGAR_RE, w => w[0] + '\u2022'.repeat(w.length - 1)); // dots, since * means bold in chat
const FRIEND_LABELS = ['bestfriend', 'bestie', 'liked', 'friend', 'meet'];
const cleanAge = a => { const n = Number(a); return Number.isInteger(n) && n >= 18 && n <= 99 ? n : null; };

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '10kb' }));
// Browsers must re-check the page, styles and script on every visit, so updates show at once
// ---------- your own domain ----------
// With PUBLIC_HOST=ochenaa.com set, visits to the old *.onrender.com address move to the new one.
const PUBLIC_HOST = (process.env.PUBLIC_HOST || '').trim().toLowerCase();
// With PUBLIC_HOST=www.ochenaa.com, ochenaa.com moves there too, so Google sees one site and a login works on both.
if (PUBLIC_HOST) {
  const bare = PUBLIC_HOST.startsWith('www.') ? PUBLIC_HOST.slice(4) : null;
  app.use((req, res, next) => {
    const host = String(req.headers.host || '').toLowerCase();
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (/^\/(socket\.io|api)\//.test(req.path) || req.path === '/sw.js' || req.path === '/carry.html') return next(); // pages already open keep working
    if (host !== bare && !host.endsWith('.onrender.com')) return next();
    res.set('Cache-Control', 'public, max-age=3600').redirect(301, `https://${PUBLIC_HOST}${req.originalUrl}`);
  });
}

// Bandwidth: gzip every text response (pages, scripts, styles shrink to about a quarter)
app.use(require('compression')({ threshold: 1024 }));
app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  // fonts never change; pictures and icons are kept a week; pages, scripts and styles are checked each visit (a tiny "not changed" reply when nothing changed)
  setHeaders: (res, file) => res.setHeader('Cache-Control',
    /[\/]fonts[\/]/.test(file) ? 'public, max-age=31536000, immutable'
      : /\.(png|jpe?g|webp|svg|ico|mp3|ogg|wav)$/i.test(file) ? 'public, max-age=604800'
      : 'no-cache'),
}));

// ---------- helpers ----------
function clientIp(headers, fallback) {
  return String(headers['cf-connecting-ip'] || (headers['x-forwarded-for'] || '').split(',')[0] || fallback || '').trim();
}
function rateLimiter(windowMs, max) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return key => {
    const now = Date.now();
    let h = hits.get(key);
    if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(key, h); }
    h.n++;
    return h.n <= max;
  };
}
const authLimit = rateLimiter(15 * 60 * 1000, 20);
const checkLimit = rateLimiter(60 * 1000, 60);
const letterLimit = rateLimiter(60 * 60 * 1000, 60);      // letters from one network in an hour
const wrongTries = new Map();                            // account id -> { n, until }: 10 wrong passwords lock an account for an hour

function cleanProfile(d = {}) {
  const interests = Array.isArray(d.interests)
    ? [...new Set(d.interests.filter(x => INTERESTS.includes(x)))].slice(0, 5)
    : [];
  return {
    gender: GENDERS.includes(d.gender) ? d.gender : null,
    purpose: PURPOSES.includes(d.purpose) ? d.purpose : (OLD_PURPOSE[d.purpose] || null),
    matchWith: MATCH_WITH.includes(d.matchWith) ? d.matchWith : 'anyone',
    interests,
    age: cleanAge(d.age),
    city: CITIES.includes(d.city) ? d.city : null,
    lang: LANGS.includes(d.lang) ? d.lang : null,
    mood: cleanMood(d.mood),
    mbti: MBTI.includes(d.mbti) ? d.mbti : null,
    campus: cleanCampus(d.campus),
    wantCampus: cleanCampus(d.wantCampus), // "chat with someone from BUET"
    space: SPACES.includes(d.space) ? d.space : null,
    topic: SUBJECT_IDS.includes(d.topic) ? d.topic : (d.space === 'voicematch' || d.space === 'subject' ? SUBJECT_IDS[0] : null),
    role: ROLES.includes(d.role) ? d.role : 'both',
    place: ['bd', 'city', 'campus'].includes(d.place) ? d.place : null, // who comes first: people in Bangladesh, or in the same city
    bd: d.tz === 'Asia/Dhaka',
  };
}
const validAvatar = a => Number.isInteger(a) && a >= 0 && a < AVATAR_COUNT;
const randomAvatar = () => Math.floor(Math.random() * AVATAR_COUNT);
// Founder accounts: names from FOUNDER_USERNAMES, passkey only from the FOUNDER_PASSKEY setting (never in the code).
// An account counts as a founder only if it was made with the passkey, so nobody else's account can be taken over.
const FOUNDER_NAMES = (process.env.FOUNDER_USERNAMES || 'Ruhan,Founder').split(',').map(x => x.trim()).filter(Boolean);
const founderIds = new Set();
// VIP accounts: VIP_ACCOUNTS=Name:passkey:Title, separated by commas. They get a gold ring and their title, no founder panel.
const VIPS = (process.env.VIP_ACCOUNTS || '').split(',').map(x => x.split(':').map(y => y.trim())).filter(x => x[0] && x[1])
  .map(([name, key, title]) => ({ name, key, title: (title || 'VIP').slice(0, 20) }));
const vipIds = new Map(); // account id -> title
async function setupAccount(name, key, role) {
  let user = await db.findUserByName(name);
  if (!user) user = await db.createUser({ username: name, passwordHash: await auth.hashPassword(key), avatar: randomAvatar(), role });
  const same = await auth.verifyPassword(key, user.passwordHash);
  if (!same && user.role !== role) return null; // someone else made this account: leave it alone
  if (!same) await db.setPassword(user.id, await auth.hashPassword(key)); // the passkey was changed in .env
  if (user.role !== role) await db.setRole(user.id, role);
  return user;
}
async function setupFounders() {
  const key = process.env.FOUNDER_PASSKEY;
  const todo = VIPS.map(v => ({ ...v, role: 'vip' }));
  if (key) todo.unshift(...FOUNDER_NAMES.map(name => ({ name, key, role: 'founder' })));
  else console.log('[founder] FOUNDER_PASSKEY is not set, so founder accounts are off');
  for (const x of todo) {
    try {
      const user = await setupAccount(x.name, x.key, x.role);
      if (!user) { console.log(`[${x.role}] ${x.name} already belongs to someone else; skipped`); continue; }
      if (x.role === 'founder') founderIds.add(user.id); else vipIds.set(user.id, x.title);
      console.log(`[${x.role}] ${user.username} ready`);
    } catch (e) { console.error(`[${x.role}]`, x.name, e.message); }
  }
}
const isFounder = u => !!(u && u.userId && founderIds.has(u.userId));
const vipOf = u => (u && u.userId && vipIds.get(u.userId)) || null;
function publicAccount(user) {
  return {
    id: user.id, username: user.username, avatar: user.avatar, founder: founderIds.has(user.id), vip: vipIds.get(user.id) || null, google: user.google && user.passwordHash === 'google',
    profile: { gender: user.gender, purpose: user.purpose, matchWith: user.matchWith, interests: user.interests },
  };
}
function bearer(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? auth.readToken(h.slice(7)) : null;
}

// ---------- account API ----------
// Call relay (TURN). Mobile networks in Bangladesh often block direct calls, so a relay is what makes calls connect.
// Best: METERED_API_KEY (+ METERED_DOMAIN, e.g. ochena.metered.live) gives fresh relay servers on every port.
// Else: TURN_URL / TURN_USERNAME / TURN_CREDENTIAL. Port 443 (TCP/TLS) is added so strict networks still get through.
let iceCache = { at: 0, servers: null };
if (!hasRelay()) console.warn('[calls] No relay (TURN) server set. Calls between phones on mobile data will often fail. Set METERED_API_KEY + METERED_DOMAIN, or TURN_URL / TURN_USERNAME / TURN_CREDENTIAL.');
// Own call relay (coturn on this same server): free, and uses the server's own data allowance.
// TURN_HOST = turn.ochenaa.com (DNS only, not proxied), TURN_SECRET = the coturn static-auth-secret.
function ownTurn() {
  const host = (process.env.TURN_HOST || '').trim(), secret = process.env.TURN_SECRET;
  if (!host || !secret) return null;
  const username = `${Math.floor(Date.now() / 1000) + 12 * 3600}:ochena`; // valid 12 hours
  const credential = crypto.createHmac('sha1', secret).update(username).digest('base64');
  return [
    { urls: [`stun:${host}:3478`] },
    { urls: [`turn:${host}:3478?transport=udp`, `turn:${host}:3478?transport=tcp`, `turns:${host}:5349?transport=tcp`], username, credential },
  ];
}
function hasRelay() { return !!(process.env.TURN_SECRET || process.env.TURN_URL || process.env.METERED_API_KEY); }
async function iceServers() {
  const stun = { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] };
  const own = ownTurn();
  if (own) return [...own, stun];
  const key = process.env.METERED_API_KEY, dom = process.env.METERED_DOMAIN;
  if (key && dom) {
    if (iceCache.servers && Date.now() - iceCache.at < 30 * 60000) return iceCache.servers;
    try {
      const r = await fetch(`https://${dom}/api/v1/turn/credentials?apiKey=${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(4000) });
      if (r.ok) {
        const list = await r.json();
        if (Array.isArray(list) && list.length) { iceCache = { at: Date.now(), servers: [stun, ...list] }; return iceCache.servers; }
      }
    } catch (e) { console.error('[ice]', e.message); }
  }
  const out = [stun];
  if (process.env.TURN_URL) {
    const urls = process.env.TURN_URL.split(',').map(s => s.trim()).filter(Boolean);
    const host = (urls[0] || '').replace(/^turns?:/, '').split(/[:?]/)[0];
    if (host && !urls.some(x => x.includes(':443'))) urls.push(`turn:${host}:443?transport=tcp`, `turns:${host}:443?transport=tcp`);
    out.push({ urls, username: process.env.TURN_USERNAME || '', credential: process.env.TURN_CREDENTIAL || '' });
  }
  return out;
}
app.get('/api/ice', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ iceServers: await iceServers(), hasRelay: hasRelay() });
});

app.get('/api/username-available', async (req, res) => {
  if (!checkLimit(clientIp(req.headers, req.ip))) return res.status(429).json({ error: 'Slow down' });
  const name = String(req.query.u || '');
  const problem = auth.usernameProblem(name);
  if (problem) return res.json({ available: false, reason: problem });
  const existing = await db.findUserByName(name);
  res.json({ available: !existing, reason: existing ? 'Username is already taken' : null });
});

app.post('/api/signup', async (req, res) => {
  try {
    if (!authLimit(clientIp(req.headers, req.ip))) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
    const { username, password } = req.body || {};
    const problem = auth.usernameProblem(username) || auth.passwordProblem(password);
    if (problem) return res.status(400).json({ error: problem });
    const user = await db.createUser({ username, passwordHash: await auth.hashPassword(password), avatar: randomAvatar() });
    res.json({ token: auth.makeToken(user.id), account: publicAccount(user), code: await newRecovery(user.id) });
  } catch (e) {
    if (e.code === 'taken') return res.status(409).json({ error: 'Username is already taken' });
    console.error(e); res.status(500).json({ error: 'Something went wrong' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    if (!authLimit(clientIp(req.headers, req.ip))) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || typeof password !== 'string') return res.status(400).json({ error: 'Enter username and password' });
    const user = await db.findUserByName(username);
    const w = user && wrongTries.get(user.id);
    if (w && w.n >= 10 && w.until > Date.now()) return res.status(429).json({ error: 'Too many wrong passwords. Try again in an hour.' });
    if (!user || !(await auth.verifyPassword(password, user.passwordHash))) {
      if (user) wrongTries.set(user.id, { n: (w && w.until > Date.now() ? w.n : 0) + 1, until: Date.now() + 3600000 });
      return res.status(401).json({ error: 'Wrong username or password' });
    }
    wrongTries.delete(user.id);
    res.json({ token: auth.makeToken(user.id), account: publicAccount(user) });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Something went wrong' }); }
});

// A recovery code is the only way back into an account without its password (we never ask for an email or phone)
const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function newRecovery(uid) {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const code = Array.from({ length: 16 }, () => abc[crypto.randomInt(abc.length)]).join('');
  await db.setRecovery(uid, await auth.hashPassword(code));
  return code.match(/.{4}/g).join('-');
}
async function owner(req, res) { // logged in, and the password is right
  if (!authLimit(clientIp(req.headers, req.ip))) { res.status(429).json({ error: 'Too many attempts. Try again later.' }); return null; }
  const t = bearer(req);
  const user = t && await db.getUser(t.uid);
  if (!user) { res.status(401).json({ error: 'Not logged in' }); return null; }
  const pw = (req.body || {}).password;
  if (user.passwordHash === 'google') { // signed in with Google, so there is no password: they type their name
    if (String(pw || '').trim().toLowerCase() === user.username.toLowerCase()) return user;
    res.status(401).json({ error: 'That is not your name here' }); return null;
  }
  if (typeof pw !== 'string' || !(await auth.verifyPassword(pw, user.passwordHash))) { res.status(401).json({ error: 'Wrong password' }); return null; }
  return user;
}
app.post('/api/recovery-code', async (req, res) => {
  try { const user = await owner(req, res); if (user) res.json({ code: await newRecovery(user.id) }); }
  catch (e) { console.error(e); res.status(500).json({ error: 'Something went wrong' }); }
});
app.post('/api/recover', async (req, res) => {
  try {
    if (!authLimit(clientIp(req.headers, req.ip))) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
    const { username, code, password } = req.body || {};
    const problem = auth.passwordProblem(password);
    if (problem) return res.status(400).json({ error: problem });
    const user = typeof username === 'string' ? await db.findUserByName(username) : null;
    const hash = user && await db.getRecovery(user.id);
    if (!hash || founderIds.has(user.id) || vipIds.has(user.id) || !(await auth.verifyPassword(cleanCode(code), hash))) return res.status(401).json({ error: 'That username and code do not match' });
    await db.setPassword(user.id, await auth.hashPassword(password));
    res.json({ token: auth.makeToken(user.id), account: publicAccount(user), code: await newRecovery(user.id) });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Something went wrong' }); }
});
app.post('/api/delete-account', async (req, res) => {
  try {
    const user = await owner(req, res);
    if (!user) return;
    if (founderIds.has(user.id) || vipIds.has(user.id)) return res.status(400).json({ error: 'This account is set on the server and cannot be deleted here' });
    await db.deleteUser(user.id);
    for (const s of [...(userSockets.get(user.id) || [])]) s.disconnect(true);
    res.json({ ok: true });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Something went wrong' }); }
});
// the sound of a spoken chithi (phones ask for it in pieces)
app.get('/api/chithi-audio/:id', async (req, res) => {
  try {
    const a = /^[a-f0-9]{12}$/.test(req.params.id) ? await db.getChithiAudio(req.params.id) : null;
    if (!a) return res.sendStatus(404);
    res.set({ 'Content-Type': a.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (!m || (!m[1] && !m[2])) return res.end(a.data);
    const size = a.data.length;
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end || start >= size) return res.status(416).set('Content-Range', `bytes */${size}`).end();
    res.status(206).set('Content-Range', `bytes ${start}-${end}/${size}`).end(a.data.subarray(start, end + 1));
  } catch (e) { console.error('[chithi audio]', e.message); res.sendStatus(500); }
});

// ---------- Continue with Google ----------
const GOOGLE_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
app.get('/api/config', (req, res) => res.json({ google: GOOGLE_ID || null }));
async function googleSignIn(credential) {
  const g = await auth.verifyGoogle(credential, GOOGLE_ID);
  if (!g) return null;
  const user = await db.findUserByGoogle(g.sub);
  if (user) return { token: auth.makeToken(user.id), account: publicAccount(user) };
  // new here: they choose the name in their link next
  const base = g.name.normalize('NFKD').replace(/[^A-Za-z0-9 ]/g, '').trim().replace(/\s+/g, '_').slice(0, 16).replace(/_+$/, '');
  let suggest = base.length >= 3 && !auth.usernameProblem(base) ? base : '';
  for (let i = 0; suggest && i < 5 && await db.findUserByName(suggest); i++) suggest = `${base}${crypto.randomInt(10, 999)}`;
  return { ticket: auth.makeTicket(g.sub), suggest };
}
app.post('/api/google', async (req, res) => {
  try {
    if (!authLimit(clientIp(req.headers, req.ip))) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
    const r = await googleSignIn((req.body || {}).credential);
    if (!r) return res.status(401).json({ error: 'Google sign-in did not work. Try again.' });
    res.json(r);
  } catch (e) { console.error('[google]', e.message); res.status(500).json({ error: 'Google sign-in did not work. Try again.' }); }
});
app.post('/api/google/finish', async (req, res) => {
  try {
    if (!authLimit(clientIp(req.headers, req.ip))) return res.status(429).json({ error: 'Too many attempts. Try again later.' });
    const { ticket, username } = req.body || {};
    const sub = auth.readTicket(ticket);
    if (!sub) return res.status(401).json({ error: 'That took too long. Continue with Google again.' });
    const problem = auth.usernameProblem(username);
    if (problem) return res.status(400).json({ error: problem });
    const user = await db.findUserByGoogle(sub) || await db.createUser({ username, passwordHash: 'google', avatar: randomAvatar(), googleSub: sub });
    res.json({ token: auth.makeToken(user.id), account: publicAccount(user) });
  } catch (e) {
    if (e.code === 'taken') return res.status(409).json({ error: 'That name is taken' });
    console.error('[google]', e.message); res.status(500).json({ error: 'Something went wrong' });
  }
});
// installed on an iPhone, Google cannot open a small window, so it sends people back here instead
app.post('/api/google/redirect', express.urlencoded({ extended: false, limit: '10kb' }), async (req, res) => {
  const cookie = (/(?:^|;\s*)g_csrf_token=([^;]+)/.exec(req.headers.cookie || '') || [])[1];
  let r = null;
  try { if (cookie && cookie === (req.body || {}).g_csrf_token && authLimit(clientIp(req.headers, req.ip))) r = await googleSignIn(req.body.credential); } catch (e) { console.error('[google]', e.message); }
  const data = JSON.stringify(r || { error: 1 }).replace(/</g, '\\u003c');
  res.set('Cache-Control', 'no-store').type('html').send(`<!DOCTYPE html><meta charset="utf-8"><title>Ochenaa</title><script>try{sessionStorage.setItem('ochena.google',${JSON.stringify(data).replace(/</g, '\\u003c')})}catch(e){}location.replace('/?inbox')</script>`);
});

// ---------- everyone's own chithi link: ochenaa.com/@name ----------
app.get('/api/box/:name', async (req, res) => {
  if (!checkLimit(clientIp(req.headers, req.ip))) return res.status(429).json({ error: 'Slow down' });
  const user = /^[A-Za-z0-9_]{3,20}$/.test(req.params.name) ? await db.findUserByName(req.params.name).catch(() => null) : null;
  if (!user) return res.status(404).json({ error: 'Nobody has this link' });
  res.json({ name: user.username, avatar: user.avatar, gender: user.gender, open: user.boxOpen, founder: founderIds.has(user.id), vip: vipIds.get(user.id) || null });
});
const INDEX = path.join(__dirname, 'public', 'index.html');
const CARD_PICS = ['ochena', 'krishnochura', 'rain', 'river', 'jonaki', 'moon', 'kash', 'rickshaw', 'shapla', 'window'], CHAT_PICS = ['ochena', 'krishnochura', 'rain', 'moon', 'rickshaw', 'kash'];
// ochenaa.com/@name is for letters, ochenaa.com/@name/chat asks that person to chat. Apps that preview links get one of the photo cards.
app.get(/^\/@([A-Za-z0-9_]{3,20})(\/chat)?\/?$/, async (req, res) => {
  const user = await db.findUserByName(req.params[0]).catch(() => null);
  const html = await fs.promises.readFile(INDEX, 'utf8');
  res.set('Cache-Control', 'no-cache').set('X-Robots-Tag', 'noindex').type('html'); // a person's own link does not show up in Google
  if (!user) return res.status(404).send(html);
  const chat = !!req.params[1], site = `https://${PUBLIC_HOST || req.headers.host}`.replace(/["<>&]/g, '');
  const title = chat ? `Chat with ${user.username}` : `Write an Ochenaa Chithi to ${user.username}`, url = `${site}/@${user.username}${chat ? '/chat' : ''}`;
  const pick = a => a[[...user.username.toLowerCase()].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % a.length];
  const pic = `${site}/cards/${chat ? 'chat-' + pick(CHAT_PICS) : pick(CARD_PICS)}.jpg`;
  res.send(html.replace(/<title>[^<]*<\/title>/, `<title>${title} | Ochenaa</title>`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${title}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${chat ? 'Say hi on Ochenaa. No account needed.' : 'Say what you never said. They will not see your name.'}`)
    .replace(/(<meta property="og:image" content=")[^"]*/, `$1${pic}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`).replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`));
});

app.get('/api/me', async (req, res) => {
  const t = bearer(req);
  const user = t && await db.getUser(t.uid);
  if (!user) return res.status(401).json({ error: 'Not logged in' });
  res.json({ account: publicAccount(user) });
});

app.post('/api/profile', async (req, res) => {
  try {
    const t = bearer(req);
    const user = t && await db.getUser(t.uid);
    if (!user) return res.status(401).json({ error: 'Not logged in' });
    const body = req.body || {};
    const p = cleanProfile(body);
    const avatar = validAvatar(body.avatar) ? body.avatar : user.avatar;
    const updated = await db.updateProfile(user.id, { ...p, avatar });
    res.json({ account: publicAccount(updated) });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Something went wrong' }); }
});

app.get('/healthz', (req, res) => res.send('ok'));

const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: MAX_MEDIA_BYTES + 512 * 1024, pingInterval: 25000, pingTimeout: 60000, perMessageDeflate: { threshold: 1024 } });
// When a phone puts Ochenaa in the background the connection can drop for a while.
// We keep the person's chat, room and place for up to AWAY_MS and deliver what they missed when they come back.
const AWAY_MS = Number(process.env.AWAY_MS) || 30 * 60000; // a dropped connection keeps its chat this long
const AWAY_NOTE_MS = Number(process.env.AWAY_NOTE_MS) || 20000; // switching apps for a moment is not worth telling the other person about
const awayUsers = new Map(); // resume key -> user
const byResume = new Map();  // resume key -> user, connected or not
const onlineCount = () => { let n = 0; for (const x of users.values()) if (!x.away) n++; return n; };

// ---------- live state ----------
const users = new Map();   // socketId -> user
let queue = [];            // socketIds waiting for a partner
const bans = new Map();    // 'ip:x' | 'user:id' -> bannedUntil
const reports = new Map(); // target ip -> Set(reporter ips)
const recentReports = [];  // for the founder's admin panel (memory only, last 200)
let announcement = null;   // { text, at } shown to everyone until cleared
const onlineNames = new Set();
const userSockets = new Map(); // account id -> Set(socket), for friends + saved chats
const crypto = require('crypto');
const os = require('os');
const SUBJECTS = require('./public/topics');
const SUBJECT_IDS = SUBJECTS.map(t => t.id);
const ROLES = ['share', 'listen', 'both'];
const stats = { visitors: 0, matches: 0 }; // loaded from the database on start
const STATS_SALT = process.env.STATS_SALT || process.env.SESSION_SECRET || 'ochena-local';
const pubIndex = new Map(); // public id (shown in the online list) -> user id
// how many people are on each subject right now (only subjects with someone)
function subjectCounts() {
  const n = {};
  for (const x of users.values()) if (!x.away && bySubject(x) && x.topic && (x.partner || queue.includes(x.id))) n[x.topic] = (n[x.topic] || 0) + 1;
  return n;
}
function campusCounts() {
  const n = {};
  for (const x of users.values()) if (!x.away && x.campus) n[x.campus] = (n[x.campus] || 0) + 1;
  return n;
}
function statsPayload() {
  const g = { male: 0, female: 0, unknown: 0 };
  let avail = 0, availF = 0;
  for (const x of users.values()) {
    if (x.away) continue;
    g[x.gender === 'male' || x.gender === 'female' ? x.gender : 'unknown']++;
    if (!x.partner && !x.room) { avail++; if (x.gender === 'female') availF++; }
  }
  const ended = stats.chats_ended || 0;
  return { visits: Math.max(stats.visits || 0, stats.visitors) + VISITORS_BEFORE,
    subjects: subjectCounts(), campuses: campusCounts(), online: onlineCount(), visitors: stats.visitors + VISITORS_BEFORE, matches: stats.matches + MATCHES_BEFORE, gender: g,
    girlChance: avail ? Math.round((availF / avail) * 100) : null,
    avgChatMs: ended ? Math.round((stats.chat_ms || 0) / ended) : null,
    waitSec: waitSamples.length >= 3 ? Math.max(1, Math.round(waitSamples.reduce((a, b) => a + b, 0) / waitSamples.length / 1000)) : null,
  };
}
// real totals from an older server, added to what this one has counted
const VISITORS_BEFORE = Math.max(0, parseInt(process.env.VISITORS_BEFORE, 10) || 0), MATCHES_BEFORE = Math.max(0, parseInt(process.env.MATCHES_BEFORE, 10) || 0);
const lastVisit = new Map();
setInterval(() => { const t = Date.now() - 1800000; for (const [k, v] of lastVisit) if (v < t) lastVisit.delete(k); }, 600000).unref();
const waitSamples = []; // how long the last people waited for a match (ms)
// Good vibes: after a chat each side can give a thumbs up or down; kept per account / device
const vibes = new Map(); // key -> { up, down }
const vibeUp = x => (vibes.get(keyOf(x)) || {}).up || 0;
// average time two strangers spend together
function recordChat(ms) {
  if (!(ms > 3000) || ms > 6 * 3600 * 1000) return;
  stats.chat_ms = (stats.chat_ms || 0) + ms; stats.chats_ended = (stats.chats_ended || 0) + 1;
  db.incStat('chat_ms', Math.round(ms)).catch(() => {}); db.incStat('chats_ended', 1).catch(() => {});
}
function countMatch() {
  stats.matches++;
  db.incStat('matches', 1).catch(e => console.error('[stats]', e.message));
}
// "Not for me": someone you dislike isn't matched with you (either way) for 5 minutes.
// Keyed by account id, else device, else IP, so it survives a page reload.
const DISLIKE_MS = 5 * 60 * 1000;
const dislikes = new Map(); // personKey -> Map(otherKey -> until)
const keyOf = x => (x.userId ? 'u:' + x.userId : x.devKey ? 'd:' + x.devKey : 'ip:' + x.ip);
function dislikes_(a, b) {
  const m = dislikes.get(keyOf(a));
  if (!m) return false;
  const until = m.get(keyOf(b));
  if (!until) return false;
  if (until < Date.now()) { m.delete(keyOf(b)); return false; }
  return true;
}
const avoid = (a, b) => dislikes_(a, b) || dislikes_(b, a) || people.blocked(keyOf(a), keyOf(b));
setInterval(() => {
  const now = Date.now();
  for (const [k, m] of dislikes) { for (const [o, t] of m) if (t < now) m.delete(o); if (!m.size) dislikes.delete(k); }
}, 60000).unref();
function statusOf(x) {
  if (x.partner) return 'chatting';
  if (x.room) return 'room';
  if (queue.includes(x.id)) return 'searching';
  return 'free';
}

function emitToUser(uid, ev, data) { for (const s of userSockets.get(uid) || []) s.emit(ev, data); }
async function notifyFriends(uid, online) {
  try {
    const list = await db.listFriends(uid);
    for (const f of list) emitToUser(f.id, 'friend-status', { id: uid, online });
  } catch (e) { console.error('[friends]', e.message); }
}

// ----- voice rooms (up to 8 people, audio goes person-to-person) -----
const ROOM_MAX = 8;
const ROOM_TOPICS = ['adda', 'music', 'study', 'language', 'games', 'casual'];
const rooms = new Map();
function peerCard(room, sid) {
  const x = users.get(sid), m = room.members.get(sid);
  return { sid, name: x.name, avatar: x.avatar, gender: x.gender, founder: isFounder(x), vip: vipOf(x), muted: m.muted, host: room.hostSid === sid, stage: !!m.stage, hand: !!m.hand };
}
// names of rooms that have closed (never who hosted them)
const roomHistory = [];
function rememberRoom(r) {
  if (r.private || !r.peak) return;
  roomHistory.unshift({ title: r.title, topic: r.topic, kind: r.kind, spicy: !!r.spicy, space: r.space || null, peak: r.peak, openedAt: r.createdAt, closedAt: Date.now() });
  roomHistory.length = Math.min(roomHistory.length, 20);
}
function roomPeers(room, except) { return [...room.members.keys()].filter(s => s !== except && users.has(s)).map(s => peerCard(room, s)); }
function roomPublic(room) {
  const host = users.get(room.hostSid);
  return { id: room.id, title: room.title, topic: room.topic, kind: room.kind, spicy: !!room.spicy, space: room.space || null, private: room.private, count: room.members.size, max: roomMax(room), host: host ? host.name : '', hostSid: room.hostSid };
}
const roomMax = r => (r.kind === 'video' ? 4 : ROOM_MAX);
function roomList() { return [...rooms.values()].filter(r => r.members.size > 0 && !r.private).sort((a, b) => b.members.size - a.members.size || b.createdAt - a.createdAt).map(roomPublic); }
function roomEmit(room, ev, data, except) { for (const sid of room.members.keys()) if (sid !== except) users.get(sid)?.socket.emit(ev, data); }
let roomsTimer = null;
function broadcastRooms() {
  if (roomsTimer) return;
  roomsTimer = setTimeout(() => { roomsTimer = null; io.emit('rooms-updated', { rooms: roomList(), history: roomHistory }); }, 400);
}
function leaveRoom(u) {
  const room = rooms.get(u.room);
  u.room = null;
  if (!room) return;
  room.members.delete(u.id);
  roomEmit(room, 'room-peer-left', { sid: u.id });
  if (!room.members.size) { rememberRoom(room); rooms.delete(room.id); }
  else if (room.hostSid === u.id) {
    room.hostSid = room.members.keys().next().value;
    room.members.get(room.hostSid).stage = true; room.members.get(room.hostSid).hand = false;
    roomEmit(room, 'room-host', { sid: room.hostSid });
    roomEmit(room, 'room-peer-state', { sid: room.hostSid, stage: true, hand: false });
  }
  broadcastRooms();
}
// empty rooms that were created but never joined are cleaned up
setInterval(() => { const now = Date.now(); for (const r of rooms.values()) if (!r.members.size && now - r.createdAt > 60000) rooms.delete(r.id); }, 30000).unref();

function bannedUntil(key) {
  const until = bans.get(key);
  if (!until) return 0;
  if (Date.now() > until) { bans.delete(key); return 0; }
  return until;
}
const isBanned = u => bannedUntil('ip:' + u.ip) || (u.devKey && bannedUntil('d:' + u.devKey)) || (u.userId && bannedUntil('user:' + u.userId));

// Guests choose their own display name. 2–20 letters, numbers, spaces, _ . -
function cleanGuestName(n) {
  if (typeof n !== 'string') return null;
  const v = n.replace(/\s+/g, ' ').trim();
  if (v.length < 2 || v.length > 20 || !/^[A-Za-z0-9 _.\-]+$/.test(v)) return null;
  if (/^ochenaa?\d*$/i.test(v.replace(/\s/g, ''))) return null;
  return v;
}
async function guestNameProblem(n) {
  const v = cleanGuestName(n);
  if (!v) return { error: 'Use 2–20 letters, numbers or spaces' };
  if (await db.findUserByName(v)) return { error: 'That name belongs to a registered account' };
  return { name: v };
}

function guestName() {
  for (let i = 0; i < 50; i++) {
    const n = 'Guest ' + (1000 + Math.floor(Math.random() * 9000));
    if (!onlineNames.has(n)) return n;
  }
  return 'Guest ' + Date.now().toString().slice(-6);
}

const bySubject = u => u.space === 'voicematch' || u.space === 'subject';
function publicProfile(u) {
  return { name: u.name, avatar: u.avatar, gender: u.gender, purpose: u.purpose, perms: u.perms, registered: !!u.userId, founder: isFounder(u), vip: vipOf(u), mbti: u.mbti || null, campus: u.campus || null, topic: bySubject(u) ? u.topic : null, role: bySubject(u) ? u.role : null, days: people.dayCount(u),
    age: u.age || null, city: u.city || null, lang: u.lang || null, mood: u.mood || null, interests: u.interests, vibes: vibeUp(u) };
}
const PERM_TYPES = ['calls', 'video', 'media', 'links'];
const cleanPerms = d => ({ calls: !!(d && d.calls), video: !!(d && d.video), media: !!(d && d.media), links: !!(d && d.links) });
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s]+/i;
function removeFromQueue(id) { queue = queue.filter(q => q !== id); }
const partnerOf = u => (u.partner ? users.get(u.partner) : null);

// Right after a chat nobody is shown in the online list for five minutes
const REST_MS = process.env.REST_MS ? Number(process.env.REST_MS) : 5 * 60 * 1000;
const resting = x => !x.partner && (x.restUntil || 0) > Date.now();

// ----- friends: the same chat, calls and games as with a stranger, between two accounts -----
const OPEN_PERMS = { calls: true, video: true, media: true, links: true }; // friends never have to ask
// while a friend's chat is open everything live goes to every phone that friend is signed in on
function friendPeer(u) {
  const to = u.dm;
  return { friend: true, userId: to, perms: OPEN_PERMS, online: userSockets.has(to), socket: { emit: (ev, data) => emitToUser(to, 'fr', { from: u.userId, ev, data }) } };
}
const peerOf = u => partnerOf(u) || (u.dm && u.userId ? friendPeer(u) : null);
// a call between friends: everyone who rings is remembered by the caller, and the first to answer gets the call
const callPeer = u => partnerOf(u) || (u.fc && users.get(u.fc)) || null;
function dropFriendCall(u) {
  if (u.rings) {
    for (const id of u.rings) { const x = users.get(id); if (x && x.fc === u.id) { x.fc = null; x.call = null; x.socket.emit('call-cancelled'); } }
    u.rings = null; u.call = null;
  }
  if (!u.fc) return;
  const p = users.get(u.fc);
  u.fc = null; u.call = null;
  if (!p) return;
  if (p.rings) { // this phone was ringing
    p.rings = p.rings.filter(i => i !== u.id);
    if (!p.rings.length) { p.rings = null; p.call = null; p.socket.emit('call-declined'); }
  } else if (p.fc === u.id) { p.fc = null; p.call = null; p.socket.emit('call-ended'); }
}

function resetPairState(u) {
  u.swap = null; u.more = false; u.talk = null;
  u.partner = null; u.call = null; u.callVideo = false; u.callAsks = 0;
  u.req = { calls: 0, video: 0, media: 0, links: 0, friend: 0 };
  u.pendingReq = { calls: false, video: false, media: false, links: false, friend: false };
  u.heart = false;
}
function endPair(u) {
  const p = partnerOf(u);
  if (p && u.pairedAt) recordChat(Date.now() - u.pairedAt);
  if (p) { u.restUntil = p.restUntil = Date.now() + REST_MS; play.leave(u); }
  u.pairedAt = null; if (p) p.pairedAt = null;
  resetPairState(u);
  if (p && p.partner === u.id) {
    resetPairState(p);
    p.socket.emit('partner-left');
  }
}

// Gender is a preference, not a filter: we wait a few seconds for someone who fits,
// then anyone can be matched. Purposes (Adda, Casual...) also mix freely; a shared one just ranks higher.
const PREF_WAIT_MS = 6000;
const genderOk = (a, b) => !a.matchWith || a.matchWith === 'anyone' || b.gender === (a.matchWith === 'strict-female' ? 'female' : a.matchWith);
const sameCampus = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const placeOk = (a, b) => (a.place === 'bd' ? b.bd : a.place === 'city' ? !!a.city && a.city === b.city : a.place === 'campus' ? sameCampus(a.campus, b.campus) : true);
// Talking by subject: the same subject first, then anyone after a short wait
const SUBJECT_WAIT_MS = Number(process.env.SUBJECT_WAIT_MS) || 12000;
const waited = (a, now) => a.findAt && now - a.findAt >= SUBJECT_WAIT_MS;
const subjectOk = (a, b, now) => !bySubject(a) || a.topic === b.topic || waited(a, now) || waited(b, now);
const samePool = (a, b, now) => (a.space || null) === (b.space || null)
  || (a.space === 'subject' && !b.space && waited(a, now)) || (b.space === 'subject' && !a.space && waited(b, now)); // text by subject joins the everyday pool after a while
const patient = (a, now) => now - (a.findAt || 0) >= PREF_WAIT_MS;
// "Strictly female" never falls back to anyone
const strictMiss = (a, b) => a.matchWith === 'strict-female' && b.gender !== 'female';
// "someone from BUET": only them for a while, then anyone
const CAMPUS_WAIT_MS = Number(process.env.CAMPUS_WAIT_MS) || 25000;
const campusMiss = (a, b, now) => !!a.wantCampus && !sameCampus(a.wantCampus, b.campus) && now - (a.findAt || 0) < CAMPUS_WAIT_MS;
function canPair(u, o, now) {
  if (avoid(u, o)) return false;
  if (!samePool(u, o, now) || !subjectOk(u, o, now)) return false;
  if (strictMiss(u, o) || strictMiss(o, u)) return false;
  if (campusMiss(u, o, now) || campusMiss(o, u, now)) return false;
  return ((genderOk(u, o) && placeOk(u, o)) || patient(u, now)) && ((genderOk(o, u) && placeOk(o, u)) || patient(o, now));
}
function pairScore(u, o, common) {
  const roles = `${u.role}+${o.role}`;
  return (u.purpose && u.purpose === o.purpose ? 10 : 0) + common.length
    + (bySubject(u) && u.topic === o.topic ? 40 : 0)
    + (bySubject(u) ? (roles === 'share+listen' || roles === 'listen+share' ? 15 : roles === 'listen+listen' ? 0 : 5) : 0)
    + (u.place && placeOk(u, o) ? 8 : 0) + (o.place && placeOk(o, u) ? 8 : 0)
    + (sameCampus(u.wantCampus, o.campus) ? 30 : 0) + (sameCampus(o.wantCampus, u.campus) ? 30 : 0)
    + (sameCampus(u.campus, o.campus) ? 3 : 0)
    + (u.matchWith && u.matchWith !== 'anyone' && genderOk(u, o) ? 20 : 0)
    + (o.matchWith && o.matchWith !== 'anyone' && genderOk(o, u) ? 20 : 0)
    + (u.lang && u.lang === o.lang ? 6 : 0) + (u.city && u.city === o.city ? 2 : 0);
}

function pickPartner(u, allowLast) {
  let best = -1, bestScore = -Infinity, common = [];
  const now = Date.now();
  for (let i = 0; i < queue.length; i++) {
    const o = users.get(queue[i]);
    if (!o || o.id === u.id || o.partner) continue;
    if (!canPair(u, o, now)) continue;
    if (!allowLast && (o.id === u.lastPartner || u.id === o.lastPartner)) continue;
    const c = u.interests.filter(x => o.interests.includes(x));
    const score = pairScore(u, o, c);
    if (score > bestScore) { best = i; bestScore = score; common = c; } // ties: longest waiting wins
  }
  return { best, common };
}

function tryMatch(u) {
  let { best, common } = pickPartner(u, false);
  if (best === -1) ({ best, common } = pickPartner(u, true));
  if (best === -1) { queue.push(u.id); if (!u.findAt) u.findAt = Date.now(); u.socket.emit('waiting'); return; }
  const o = users.get(queue[best]);
  queue.splice(best, 1);
  pairUp(u, o, common);
}

// People waiting with a gender preference get matched with anyone once they've waited long enough
setInterval(() => {
  const now = Date.now();
  for (const id of [...queue]) {
    const u = users.get(id);
    if (!u || u.partner || !queue.includes(id) || !patient(u, now)) continue;
    let { best, common } = pickPartner(u, false);
    if (best === -1) ({ best, common } = pickPartner(u, true));
    if (best === -1) continue;
    const o = users.get(queue[best]);
    removeFromQueue(u.id); removeFromQueue(o.id);
    pairUp(u, o, common);
  }
}, 1500).unref();

function pairUp(u, o, common, direct, support) {
  for (const x of [u, o]) { dropFriendCall(x); play.leave(x); x.dm = null; }
  resetPairState(u); resetPairState(o);
  // the subject of whoever waited longer is the one they talk about
  const lead = bySubject(u) && bySubject(o) ? ((o.findAt || Infinity) < (u.findAt || Infinity) ? o : u) : bySubject(u) ? u : bySubject(o) ? o : null;
  if (lead) u.talk = o.talk = { topic: lead.topic, prompt: crypto.randomInt(1000) };
  people.onPair(u, o);
  u.pairedAt = o.pairedAt = Date.now();
  for (const x of [u, o]) { if (x.findAt) { waitSamples.push(u.pairedAt - x.findAt); x.findAt = 0; } }
  if (waitSamples.length > 40) waitSamples.splice(0, waitSamples.length - 40);
  countMatch();
  u.partner = o.id; o.partner = u.id;
  u.lastPartner = o.id; o.lastPartner = u.id;
  const samePurpose = u.purpose && u.purpose === o.purpose ? u.purpose : null;
  const send = friend => {
    if (u.partner !== o.id) return; // they moved on while we checked
    // support: u asked for help, o answered
    u.socket.emit('matched', { partner: { ...publicProfile(o), friend }, common: { purpose: samePurpose, interests: common }, direct: !!direct, support: support ? { level: support, role: 'asked' } : null, space: u.space || null, talk: u.talk, caller: true });
    o.socket.emit('matched', { partner: { ...publicProfile(u), friend }, common: { purpose: samePurpose, interests: common }, direct: !!direct, support: support ? { level: support, role: 'helper' } : null, space: o.space || null, talk: o.talk });
  };
  if (u.userId && o.userId) db.areFriends(u.userId, o.userId).then(send, () => send(false));
  else send(false);
}

function cleanDevice(d) {
  if (!d || typeof d !== 'object') return {};
  const pick = (o, keys) => Object.fromEntries(keys.filter(k => o && o[k] !== undefined && o[k] !== null)
    .map(k => [k, typeof o[k] === 'string' ? o[k].slice(0, 120) : o[k]]));
  return {
    ...pick(d, ['platform', 'language', 'timezone', 'screen', 'pixelRatio', 'touch', 'deviceMemory', 'cores', 'mobile', 'model', 'browser']),
    network: pick(d.network, ['type', 'effectiveType', 'downlink', 'rtt', 'saveData']),
  };
}

// ---------- sockets ----------
io.use(async (socket, next) => {
  try {
    const ip = clientIp(socket.handshake.headers, socket.handshake.address);
    let user = null;
    const tok = auth.readToken(socket.handshake.auth && socket.handshake.auth.token);
    if (tok) user = await db.getUser(tok.uid);
    if (bannedUntil('ip:' + ip) || (user && bannedUntil('user:' + user.id))) return next(new Error('banned'));
    socket.data.ip = ip;
    socket.data.user = user;
    socket.data.guestName = null;
    if (!user && socket.handshake.auth && socket.handshake.auth.name) {
      const r = await guestNameProblem(socket.handshake.auth.name);
      if (r.name) socket.data.guestName = r.name;
    }
    // is this page coming back while its old connection still looks open? Same page: take its place.
    // A reloaded page (or a copied tab): ask the old one first, and only replace it if nobody answers.
    const a = socket.handshake.auth || {}, live = cleanResume(a.resume) && byResume.get(a.resume);
    if (live && !live.away && users.get(live.id) === live) {
      const alive = live.boot && live.boot === a.boot ? false : await new Promise(ok => live.socket.timeout(1200).emit('still-there', e => ok(!e)));
      if (!alive) socket.data.takeOver = live.id;
    }
    next();
  } catch (e) { console.error(e); next(new Error('server')); }
});

function awaySocket(u, real) {
  return { id: 'away', data: real.data, away: true, emit: (...a) => { if (u.buffer.length < 300) u.buffer.push(a); }, disconnect() {}, join() {}, leave() {} };
}
const cleanResume = k => (typeof k === 'string' && /^[a-z0-9]{24,48}$/i.test(k) ? k : null);

io.on('connection', socket => {
  const acct = socket.data.user;
  const resumeKey = cleanResume(socket.handshake.auth && socket.handshake.auth.resume);
  // the same page is back. Its old connection may not have been noticed as dead yet, so it is replaced straight away.
  const boot = cleanResume(socket.handshake.auth && socket.handshake.auth.boot);
  const back = resumeKey && (awayUsers.get(resumeKey) || (socket.data.takeOver && users.get(socket.data.takeOver)));
  if (back && (back.userId || null) === (acct ? acct.id : null)) {
    awayUsers.delete(resumeKey);
    clearTimeout(back.awayTimer); clearTimeout(back.awayNote);
    const old = back.away ? null : back.socket;
    back.socket = socket; back.away = false; back.boot = boot;
    if (old && old !== socket) { if (back.userId && userSockets.get(back.userId)) userSockets.get(back.userId).delete(old); try { old.disconnect(old.conn !== socket.conn); } catch { /* already gone */ } }
    if (back.userId) {
      if (!userSockets.has(back.userId)) userSockets.set(back.userId, new Set());
      userSockets.get(back.userId).add(socket);
    }
    socket.emit('hello', { name: back.name, avatar: back.avatar, registered: !!acct, named: true });
    socket.emit('online', onlineCount());
    socket.emit('stats', statsPayload());
    socket.emit('you-pub', back.pub);
    const missed = back.buffer.splice(0);
    socket.emit('resumed', { chatting: !!back.partner, partner: back.partner && users.get(back.partner) ? publicProfile(users.get(back.partner)) : null, space: back.space || null, talk: back.talk || null, since: back.pairedAt || null, room: back.room || null, missed: missed.length });
    for (const a of missed) socket.emit(...a);
    const p = partnerOf(back);
    if (p && back.noted) p.socket.emit('partner-back');
    back.noted = false;
    attach(socket, back);
    return;
  }
  const u = {
    id: 'u' + crypto.randomBytes(8).toString('hex'), socket, ip: socket.data.ip, resume: resumeKey, boot, buffer: [], away: false,
    userId: acct ? acct.id : null,
    name: acct ? acct.username : (socket.data.guestName || guestName()),
    avatar: acct ? acct.avatar : randomAvatar(),
    gender: null, purpose: null, matchWith: 'anyone', interests: [], age: null, city: null, lang: null, mood: null, mbti: null, campus: null, findAt: 0,
    perms: { calls: false, video: false, media: false, links: false }, room: null,
    lastPartner: null, lastFind: 0, logged: false,
    mediaWindow: { start: Date.now(), bytes: 0, count: 0 },
  };
  u.dmWindow = { start: Date.now(), count: 0 };
  u.pub = crypto.randomBytes(6).toString('hex');
  u.listed = false;          // shown in "Online now" only after the person's app says so (they can turn it off)
  u.outInvite = null;        // { to: pub, timer }
  u.inviteWindow = { start: Date.now(), count: 0 };
  pubIndex.set(u.pub, u.id);
  const dev = socket.handshake.auth && socket.handshake.auth.device;
  if (typeof dev === 'string' && /^[a-z0-9]{16,40}$/i.test(dev)) {
    const hash = crypto.createHash('sha256').update(STATS_SALT + ':' + dev).digest('hex').slice(0, 32);
    u.devKey = hash;
    db.addVisitor(hash).then(isNew => { if (isNew) stats.visitors++; }, e => console.error('[stats]', e.message));
    // a visit: this phone opened Ochenaa, and had not in the last half hour
    const nowV = Date.now();
    if (nowV - (lastVisit.get(hash) || 0) > 1800000) {
      if (!stats.visits) { stats.visits = stats.visitors; if (stats.visits) db.incStat('visits', stats.visits).catch(() => {}); } // the first time: every known visitor came at least once
      stats.visits++; db.incStat('visits', 1).catch(() => {});
    }
    lastVisit.set(hash, nowV);
  }
  resetPairState(u);
  users.set(u.id, u);
  if (resumeKey) byResume.set(resumeKey, u);
  if (u.userId) {
    const first = !userSockets.has(u.userId);
    if (first) userSockets.set(u.userId, new Set());
    userSockets.get(u.userId).add(socket);
    if (first) notifyFriends(u.userId, true);
  }
  onlineNames.add(u.name);
  socket.emit('hello', { name: u.name, avatar: u.avatar, registered: !!acct, named: !!(acct || socket.data.guestName) });
  if (announcement) socket.emit('announce', announcement);
  socket.emit('online', onlineCount());
  socket.emit('stats', statsPayload());
  socket.emit('you-pub', u.pub);
  attach(socket, u);
  socket.emit('session-new');
  if (u.userId && u.devKey) db.adoptGuest('d:' + u.devKey, 'u:' + u.userId).then(n => { if (n) u.socket.emit('letters-changed'); }).catch(e => console.error('[letters]', e.message));
  people.countDay(u);
  // the app says right after connecting whether this person takes letters from strangers
  setTimeout(() => { if (users.has(u.id) && !u.away) people.deliverWaiting(u).catch(() => {}); }, 2500);
});

const SOS_LEVELS = ['lonely', 'depressed', 'urgent'];
const sosOpen = new Map(); // id -> { uid, level, at, timer }
function closeSos(id, why) {
  const s = id && sosOpen.get(id);
  if (!s) return;
  clearTimeout(s.timer);
  sosOpen.delete(id);
  const r = users.get(s.uid);
  if (r && r.sosId === id) { r.sosId = null; if (why === 'expired') r.socket.emit('sos-expired'); }
  io.emit('sos-closed', { id, why });
}
// Chithi: open letters kept for 72 hours
const CHITHI_HOURS = Number(process.env.CHITHI_HOURS) || 7 * 24; // a chithi stays up for 7 days
const CHITHI_TYPES = ['letter', 'friends', 'confession', 'advice', 'thanks'];
const chithiReports = new Map(); // id -> Set(reporter keys)
const CHITHI_REACTS = ['love', 'haha', 'hug', 'fire'];
// what everyone may see of a chithi's reactions and replies (no account keys)
function chithiSocial(extra, k) {
  const r = (extra && extra.reacts) || {};
  const reacts = {}, mineR = [];
  for (const kind of CHITHI_REACTS) { const list = Array.isArray(r[kind]) ? r[kind] : []; reacts[kind] = list.length; if (k && list.includes(k)) mineR.push(kind); }
  const replies = (Array.isArray(extra && extra.replies) ? extra.replies : []).map(x => ({ id: x.id, name: x.name, body: x.body, at: x.at, founder: !!x.founder, mine: !!k && x.author === k }));
  const e = extra || {};
  return { reacts, myReacts: mineR, replies, paper: e.paper || 'cream', pen: e.pen || 'ink', stamp: e.stamp || null, feel: e.feel || null, dear: e.dear || '', campus: e.campus || null, voice: e.voice || 0, ask: e.ask || null };
}
const cleanLine = (t, max) => (typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '');

function finishLeaving(u) {
  if (u.sosId) closeSos(u.sosId, 'cancelled');
  // the full goodbye: used when someone closes Ochenaa, or stays away too long
  for (const x of users.values()) if (x.outInvite && pubIndex.get(x.outInvite.to) === u.id) { clearTimeout(x.outInvite.timer); x.outInvite = null; x.socket.emit('direct-expired', { to: u.pub, name: u.name }); }
  if (u.outInvite) { clearTimeout(u.outInvite.timer); const t = users.get(pubIndex.get(u.outInvite.to)); if (t) t.socket.emit('direct-cancelled', { from: u.pub }); u.outInvite = null; }
  pubIndex.delete(u.pub);
  dropFriendCall(u); play.leave(u);
  endPair(u);
  removeFromQueue(u.id);
  if (u.room) leaveRoom(u);
  if (u.userId && !userSockets.has(u.userId)) notifyFriends(u.userId, false);
  users.delete(u.id);
  if (u.resume && byResume.get(u.resume) === u) byResume.delete(u.resume);
  if (![...users.values()].some(o => o.name === u.name)) onlineNames.delete(u.name);
}

// letters, people you met, blocks, days
const noteReport = r => { recentReports.unshift({ at: Date.now(), ip: '', userId: null, count: 1, ...r }); if (recentReports.length > 200) recentReports.length = 200; };
const { cleanLook, cleanWord } = require('./letters');
const people = require('./letters')({ db, users, keyOf, partnerOf, isBanned, cleanTalk, noteReport, ipLimit: ip => letterLimit(ip) });
const play = require('./play')({ users, partnerOf, emitToUser: (...a) => emitToUser(...a) });
setInterval(() => db.purgeVanish(24).catch(e => console.error('[dm]', e.message)), 15 * 60000).unref(); // disappearing messages nobody opened
const meet = require('./meet')({ db, emitToUser: (...a) => emitToUser(...a), cleanTalk });
function attach(socket, u) {
  meet.attach(socket, u); // Ochenaa Meet (dating)
  people.attach(socket, u); // letters, people you met, blocks
  // talking by subject: another question for both; more than five minutes if both want it
  socket.on('prompt', () => {
    const p = partnerOf(u);
    if (!p || !u.talk || Date.now() - (u.lastPrompt || 0) < 700) return;
    u.lastPrompt = Date.now();
    u.talk.prompt++;
    for (const x of [u, p]) x.socket.emit('prompt', { n: u.talk.prompt });
  });
  socket.on('talk-more', () => {
    const p = partnerOf(u);
    if (!p || u.more) return;
    u.more = true;
    if (!p.more) return p.socket.emit('talk-more-asked');
    for (const x of [u, p]) x.socket.emit('talk-unlimited');
  });
  // ----- "Feeling down": ask everyone online for someone to talk to -----
  socket.on('sos', (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const level = SOS_LEVELS.includes(d.level) ? d.level : 'lonely';
    const now = Date.now();
    if (isBanned(u)) { socket.emit('banned'); socket.disconnect(true); return; }
    if (u.room) leaveRoom(u);
    if (now - (u.lastSos || 0) < 120000 && !u.sosId) return reply({ ok: false, error: 'You asked a moment ago. Please wait a little before asking again.' });
    if (u.sosId) closeSos(u.sosId, 'cancelled');
    u.lastSos = now;
    Object.assign(u, cleanProfile({ ...(d.prefs || {}), space: null }));
    if (d.prefs && validAvatar(d.prefs.avatar)) u.avatar = d.prefs.avatar;
    u.perms = cleanPerms(d.prefs && d.prefs.perms);
    endPair(u); removeFromQueue(u.id);
    const id = crypto.randomBytes(6).toString('hex');
    u.sosId = id;
    sosOpen.set(id, { uid: u.id, level, at: now, timer: setTimeout(() => closeSos(id, 'expired'), 10 * 60000) });
    let reached = 0;
    for (const x of users.values()) if (x !== u && !x.away) { x.socket.emit('sos-alert', { id, level, at: now }); reached++; }
    console.log(`[sos] ${level} alert sent to ${reached} people`);
    reply({ ok: true, id, reached });
  });
  socket.on('sos-cancel', () => { if (u.sosId) closeSos(u.sosId, 'cancelled'); });
  socket.on('sos-answer', (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const s = sosOpen.get(d.id);
    if (!s) return reply({ ok: false, error: 'Someone is already talking with them. Thank you for caring.' });
    const r = users.get(s.uid);
    if (!r || r.away || r === u) { closeSos(d.id, 'gone'); return reply({ ok: false, error: 'They are no longer online.' }); }
    if (isBanned(u)) return reply({ ok: false, error: 'You can\'t answer right now.' });
    if (u.room) leaveRoom(u);
    if (avoid(u, r)) return reply({ ok: false, error: 'Someone else will answer them.' });
    closeSos(d.id, 'answered');
    Object.assign(u, cleanProfile({ ...(d.prefs || {}), space: null }));
    if (d.prefs && validAvatar(d.prefs.avatar)) u.avatar = d.prefs.avatar;
    u.perms = cleanPerms(d.prefs && d.prefs.perms);
    if (u.partner) endPair(u);
    removeFromQueue(u.id); removeFromQueue(r.id);
    u.lastPartner = r.id; r.lastPartner = u.id;
    pairUp(r, u, [], true, s.level);
    reply({ ok: true });
  });
  socket.on('sos-open', (_d, ack) => {
    if (typeof ack !== 'function') return;
    ack({ alerts: [...sosOpen.entries()].filter(([, v]) => v.uid !== u.id).map(([id, v]) => ({ id, level: v.level, at: v.at })) });
  });

  // ----- Chithi -----
  const myKey = () => keyOf(u);
  socket.on('chithi-list', async (_d, ack) => {
    if (typeof ack !== 'function') return;
    try {
      const k = myKey();
      const items = (await db.listChithi(CHITHI_HOURS)).map(({ author, extra, ...c }) => ({ ...c, ...chithiSocial(extra, k), founder: author.startsWith('founder:'), vip: (extra && extra.vip) || null, ...(author.replace(/^founder:/, '') === k ? { mine: true, nick: (extra && extra.nick) || '' } : { mine: false }), expiresAt: c.at + CHITHI_HOURS * 3600000 }));
      ack({ ok: true, items });
    } catch (e) { console.error('[chithi]', e.message); ack({ ok: false, items: [] }); }
  });
  socket.on('chithi-post', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const body = typeof d.body === 'string' ? d.body.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 1000) : '';
    // a spoken chithi: up to 60 seconds, kept as long as the letter
    const audio = Buffer.isBuffer(d.audio) && d.audio.length > 200 ? d.audio : null;
    const mime = String(d.mime || '').split(';')[0];
    if (audio && (audio.length > 900 * 1024 || !/^audio\/(webm|mp4|ogg|mpeg|aac)$/.test(mime))) return reply({ ok: false, error: 'That recording is too long.' });
    if (body.length < 3 && !audio) return reply({ ok: false, error: 'Write a little more first.' });
    // answering a letter from your own link in the open. The letter comes from our own copy, never from the phone, and its nickname stays out.
    let ask = null;
    if (d.answer) {
      const l = await db.getLetter(String(d.answer)).catch(() => null);
      if (!l || l.to !== keyOf(u) || l.kind !== 'box') return reply({ ok: false, error: 'Only a letter from your own link can go on the wall.' });
      ask = cleanTalk(l.body).slice(0, 600);
    }
    const nick = ask ? cleanWord(u.name, 20) || 'Answer' : cleanWord(d.nick, 20);
    if (nick.length < 2) return reply({ ok: false, error: 'Add a nickname.', field: 'nick' });
    if (URL_RE.test(String(d.dear || ''))) return reply({ ok: false, error: 'Links are not allowed here.' });
    if (isBanned(u)) return reply({ ok: false, error: 'You cannot post right now.' });
    const now = Date.now();
    if (now - (u.lastChithi || 0) < 60000) return reply({ ok: false, error: 'Please wait a minute before posting another chithi.' });
    try {
      const k = myKey();
      const mineToday = (await db.listChithi(24)).filter(c => c.author.replace(/^founder:/, '') === k).length;
      if (mineToday >= 3 && !isFounder(u) && !vipOf(u)) return reply({ ok: false, error: 'You can post 3 chithi a day.' });
      // the nickname stays with the letter for its writer; readers never get it. Only the founder and VIPs can sign.
      const signed = !!d.signed && (isFounder(u) || !!vipOf(u));
      const name = signed ? u.name : 'Anonymous';
      const c = { id: crypto.randomBytes(6).toString('hex'), name, body, contact: cleanLine(d.contact, 80) || null,
        mood: CHITHI_TYPES.includes(d.type) ? d.type : 'letter', author: (isFounder(u) && signed ? 'founder:' : '') + k };
      // "Dear ___" on an open letter is one word, so nobody's full name ends up on the wall
      c.extra = { ...cleanLook(d), nick, dear: cleanWord(d.dear, 40).split(' ')[0].slice(0, 16), campus: cleanCampus(d.campus) };
      if (ask) c.extra.ask = ask;
      if (signed && vipOf(u)) c.extra.vip = vipOf(u);
      if (audio) { c.extra.voice = Math.min(60, Math.max(1, Math.round(Number(d.secs) || 1))); await db.addChithiAudio(c.id, mime, audio); }
      await db.addChithi(c);
      u.lastChithi = now;
      const pub = { id: c.id, name: c.name, body: c.body, contact: c.contact, mood: c.mood, founder: isFounder(u) && signed, vip: c.extra.vip || null, at: now, expiresAt: now + CHITHI_HOURS * 3600000, ...chithiSocial(c.extra, null) };
      for (const x of users.values()) if (!x.away) x.socket.emit('chithi-new', { ...pub, mine: keyOf(x) === k });
      reply({ ok: true, id: c.id });
    } catch (e) { console.error('[chithi]', e.message); reply({ ok: false, error: 'Could not post. Try again.' }); }
  });
  socket.on('chithi-delete', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      const ok = (await db.deleteChithi(String(d.id || ''), myKey())) || (await db.deleteChithi(String(d.id || ''), 'founder:' + myKey()))
        || (isFounder(u) && await db.deleteChithiAny(String(d.id || ''))); // the founder can take down any chithi
      if (ok) io.emit('chithi-gone', { id: d.id });
      reply({ ok });
    } catch { reply({ ok: false }); }
  });
  // react to a chithi (tap again to take it back)
  socket.on('chithi-react', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const id = String(d.id || ''), kind = String(d.kind || '');
    if (!CHITHI_REACTS.includes(kind)) return reply({ ok: false });
    try {
      const extra = await db.getChithiExtra(id);
      if (!extra) return reply({ ok: false });
      const k = myKey();
      extra.reacts = extra.reacts || {};
      const list = Array.isArray(extra.reacts[kind]) ? extra.reacts[kind] : [];
      extra.reacts[kind] = list.includes(k) ? list.filter(x => x !== k) : [...list, k].slice(-5000);
      await db.setChithiExtra(id, extra);
      const soc = chithiSocial(extra, null);
      io.emit('chithi-social', { id, reacts: soc.reacts });
      reply({ ok: true, myReacts: chithiSocial(extra, k).myReacts, reacts: soc.reacts });
    } catch (e) { console.error('[chithi react]', e.message); reply({ ok: false }); }
  });
  // reply under a chithi
  socket.on('chithi-reply', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const id = String(d.id || '');
    let body = typeof d.body === 'string' ? d.body.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 300) : '';
    if (body.length < 1) return reply({ ok: false, error: 'Write something first.' });
    const now = Date.now();
    if (now - (u.lastChithiReply || 0) < 4000) return reply({ ok: false, error: 'Slow down a little.' });
    try {
      const extra = await db.getChithiExtra(id);
      if (!extra) return reply({ ok: false, error: 'This chithi is gone.' });
      extra.replies = Array.isArray(extra.replies) ? extra.replies : [];
      if (extra.replies.length >= 100) return reply({ ok: false, error: 'This chithi has enough replies.' });
      const r = { id: crypto.randomBytes(5).toString('hex'), name: d.anonymous ? 'Anonymous' : (u.name || 'Anonymous'), body, at: now, founder: isFounder(u) && !d.anonymous, author: myKey() };
      extra.replies.push(r);
      await db.setChithiExtra(id, extra);
      u.lastChithiReply = now;
      const { author, ...pubR } = r;
      for (const x of users.values()) if (!x.away) x.socket.emit('chithi-replied', { id, reply: { ...pubR, mine: keyOf(x) === author } });
      reply({ ok: true });
    } catch (e) { console.error('[chithi reply]', e.message); reply({ ok: false, error: 'Could not send. Try again.' }); }
  });
  socket.on('chithi-report', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const id = String(d.id || '');
    if (!chithiReports.has(id)) chithiReports.set(id, new Set());
    const set = chithiReports.get(id);
    if (set.has(myKey())) return reply({ ok: true, already: true });
    set.add(myKey());
    try {
      const n = await db.reportChithi(id);
      if (n >= 3) io.emit('chithi-gone', { id });
      reply({ ok: true });
    } catch { reply({ ok: false }); }
  });

  // ----- "Online now" list + tap to connect -----
  socket.on('presence', (d = {}) => {
    u.listed = !!d.listed;
    if (d.gender === 'male' || d.gender === 'female' || d.gender === null) u.gender = d.gender;
    if (PURPOSES.includes(d.purpose)) u.purpose = d.purpose;
    if (validAvatar(d.avatar) && !u.userId) u.avatar = d.avatar;
    if ('mood' in d) u.mood = cleanMood(d.mood);
    if ('city' in d) u.city = CITIES.includes(d.city) ? d.city : null;
    if ('age' in d) u.age = cleanAge(d.age);
    if ('mbti' in d) u.mbti = MBTI.includes(d.mbti) ? d.mbti : null;
    if ('campus' in d) u.campus = cleanCampus(d.campus);
  });
  socket.on('who', (d, ack) => {
    if (typeof ack !== 'function') return;
    const wantPeople = !(d && d.counts);
    const counts = { free: 0, searching: 0, chatting: 0, room: 0 };
    const people = [];
    const once = new Set(u.userId ? [u.userId] : []); // an account on two phones is one person
    for (const x of users.values()) {
      if (x.away) continue;
      const st = statusOf(x);
      counts[st]++;
      if (!wantPeople || x === u || !x.listed || resting(x) || people.length >= 60 || avoid(u, x)) continue;
      if (x.userId) { if (once.has(x.userId)) continue; once.add(x.userId); }
      people.push({ pub: x.pub, name: x.name, avatar: x.avatar, gender: x.gender, founder: isFounder(x), vip: vipOf(x), purpose: x.purpose, status: st, mood: x.mood || null, city: x.city || null, age: x.age || null, mbti: x.mbti || null, campus: x.campus || null });
    }
    const order = { free: 0, searching: 1, chatting: 2, room: 3 };
    people.sort((a, b) => (b.founder - a.founder) || (!!b.vip - !!a.vip) || order[a.status] - order[b.status] || a.name.localeCompare(b.name));
    if (!wantPeople) return ack({ counts, ...statsPayload() });
    // same list as last time? send a short "same" instead of the whole list
    const ver = crypto.createHash('sha1').update(JSON.stringify(people)).digest('base64').slice(0, 12);
    if (d && d.ver === ver) return ack({ same: true, ver, counts, ...statsPayload() });
    ack({ people, ver, counts, ...statsPayload() });
  });
  const available = x => x && !x.partner && !x.room && !x.away;
  const reachable = x => x && !x.room && !x.away; // chatting people can still get a request and switch
  const clearOut = (x, notify) => {
    if (!x.outInvite) return;
    clearTimeout(x.outInvite.timer);
    const t = users.get(pubIndex.get(x.outInvite.to));
    if (t && notify) t.socket.emit('direct-cancelled', { from: x.pub });
    x.outInvite = null;
  };
  // someone opened a person's chat link: are they here?
  socket.on('chat-peek', async (d, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {}, name = String((d && d.name) || '');
    if (!/^[A-Za-z0-9_]{3,20}$/.test(name) || !checkLimit('peek:' + u.ip)) return reply({ ok: false });
    const o = await db.findUserByName(name).catch(() => null);
    if (!o) return reply({ ok: false, error: 'Nobody has this link' });
    const face = { ok: true, name: o.username, avatar: o.avatar, gender: o.gender, star: founderIds.has(o.id) || vipIds.has(o.id), chat: o.chatOpen, letters: o.boxOpen };
    if (!o.chatOpen || o.id === u.userId) return reply({ ...face, here: false, mine: o.id === u.userId });
    const on = [...users.values()].filter(x => x.userId === o.id && reachable(x) && !avoid(u, x)).sort((a, b) => !!a.partner - !!b.partner)[0];
    u.viaLink = on ? o.id : null;
    reply({ ...face, here: !!on, busy: !!(on && on.partner), pub: on ? on.pub : null });
  });
  socket.on('direct-request', (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const t = users.get(pubIndex.get(d.to));
    const now = Date.now();
    if (now - u.inviteWindow.start > 60000) u.inviteWindow = { start: now, count: 0 };
    if (u.inviteWindow.count >= 10) return reply({ ok: false, error: 'Too many requests. Wait a minute and try again.' });
    const byLink = !!t && !!t.userId && u.viaLink === t.userId;
    if (!t || t === u || ((!t.listed || resting(t)) && !byLink)) return reply({ ok: false, error: 'That person is no longer online.' });
    if (!reachable(t) || avoid(u, t)) return reply({ ok: false, error: `${t.name} is busy right now.` });
    if (u.partner) return reply({ ok: false, error: 'Finish your chat first.' });
    if (isBanned(u)) return reply({ ok: false, error: 'You cannot send requests right now.' });
    u.asked = u.asked || new Map();
    const n = u.asked.get(t.pub) || 0;
    if (n >= 5) return reply({ ok: false, error: `You've asked ${t.name} 5 times already.` });
    u.asked.set(t.pub, n + 1);
    u.inviteWindow.count++;
    clearOut(u, true);
    Object.assign(u, cleanProfile(d.prefs || {}));
    u.perms = cleanPerms(d.prefs && d.prefs.perms);
    u.outInvite = { to: t.pub, timer: setTimeout(() => {
      if (!u.outInvite || u.outInvite.to !== t.pub) return;
      u.outInvite = null;
      socket.emit('direct-expired', { to: t.pub, name: t.name });
      t.socket.emit('direct-cancelled', { from: u.pub });
    }, 25000) };
    t.socket.emit('direct-invite', { from: u.pub, name: u.name, avatar: u.avatar, gender: u.gender, purpose: u.purpose, expiresIn: 25000, busy: !!t.partner, link: byLink });
    reply({ ok: true, name: t.name });
  });
  socket.on('direct-cancel', () => {
    clearOut(u, true);
    const t = u.nextFor && users.get(pubIndex.get(u.nextFor));
    if (t && t.nextUp === u.pub) t.nextUp = null;
    u.nextFor = null;
  });
  socket.on('direct-answer', (d = {}) => {
    const f = users.get(pubIndex.get(d.from));
    if (!f || !f.outInvite || f.outInvite.to !== u.pub) return socket.emit('direct-gone');
    clearOut(f, false);
    const mode = d.mode || (d.yes ? 'now' : 'no');
    if (mode === 'no') { f.socket.emit('direct-declined', { name: u.name }); return; }
    if (mode === 'next') {
      // "Talk next": connect them as soon as this person's current chat ends
      if (u.nextUp && u.nextUp !== f.pub) { const old = users.get(pubIndex.get(u.nextUp)); if (old) { old.nextFor = null; old.socket.emit('direct-declined', { name: u.name, busy: true }); } }
      u.nextUp = f.pub; f.nextFor = u.pub;
      f.socket.emit('direct-next', { name: u.name });
      return;
    }
    if (!available(f) || !reachable(u)) { socket.emit('direct-gone'); f.socket.emit('direct-declined', { name: u.name, busy: true }); return; }
    if (u.partner) endPair(u); // "Switch now" from an ongoing chat
    Object.assign(u, cleanProfile(d.prefs || {}));
    u.perms = cleanPerms(d.prefs && d.prefs.perms);
    removeFromQueue(u.id); removeFromQueue(f.id);
    u.lastPartner = f.id; f.lastPartner = u.id;
    const common = f.interests.filter(x => u.interests.includes(x));
    pairUp(f, u, common, true);
  });

  // Connection log (IP, device, network) for safety and abuse prevention — see /privacy
  const logIt = device => {
    if (u.logged) return;
    u.logged = true;
    db.logConnection({
      userId: u.userId, displayName: u.name, ip: u.ip,
      userAgent: String(socket.handshake.headers['user-agent'] || '').slice(0, 400),
      device: cleanDevice(device),
    }).catch(e => console.error('[log]', e.message));
  };
  socket.on('device', logIt);
  setTimeout(() => logIt(null), 5000);

  socket.on('find', (data = {}) => {
    const now = Date.now();
    if (now - u.lastFind < 600) return; // spam guard on Next
    const fp = partnerOf(u);
    if (fp && isFounder(fp) && !isFounder(u) && !data.leaving) { socket.emit('no-skip', { name: fp.name }); return; }
    u.lastFind = now;
    if (isBanned(u)) { socket.emit('banned'); socket.disconnect(true); return; }
    dropFriendCall(u); play.leave(u); u.dm = null;
    endPair(u);
    removeFromQueue(u.id);
    Object.assign(u, cleanProfile(data));
    if (validAvatar(data.avatar)) u.avatar = data.avatar; // everyone can choose an avatar
    u.perms = cleanPerms(data.perms);
    if (u.space === 'voicematch') u.perms = { ...u.perms, calls: true, video: false }; // voice talk: a call starts by itself
    if (u.room) leaveRoom(u);
    u.findAt = Date.now();
    if (u.sosId) closeSos(u.sosId, 'cancelled');
    // someone this person promised to "talk next" goes first
    if (u.nextUp) {
      const f = users.get(pubIndex.get(u.nextUp));
      u.nextUp = null;
      if (f && f !== u && f.nextFor === u.pub && available(f) && !avoid(u, f)) {
        f.nextFor = null;
        removeFromQueue(f.id);
        u.lastPartner = f.id; f.lastPartner = u.id;
        pairUp(f, u, f.interests.filter(x => u.interests.includes(x)), true);
        return;
      }
      if (f && f.nextFor === u.pub) f.nextFor = null;
    }
    tryMatch(u);
  });

  socket.on('dislike', () => {
    const p = partnerOf(u);
    if (!p) return;
    if (isFounder(p)) { socket.emit('no-skip', { name: p.name }); return; }
    const k = keyOf(u);
    if (!dislikes.has(k)) dislikes.set(k, new Map());
    dislikes.get(k).set(keyOf(p), Date.now() + DISLIKE_MS);
    if (p.nextFor === u.pub) p.nextFor = null;
    if (u.nextUp === p.pub) u.nextUp = null;
    socket.emit('disliked', { name: p.name, minutes: 5 });
  });

  // Snooze: don't match me with this person again for 10 minutes
  socket.on('snooze', () => {
    const p = partnerOf(u);
    if (!p) return;
    if (isFounder(p)) { socket.emit('no-skip', { name: p.name }); return; }
    const k = keyOf(u);
    if (!dislikes.has(k)) dislikes.set(k, new Map());
    const until = Date.now() + 10 * 60000;
    dislikes.get(k).set(keyOf(p), Math.max(until, dislikes.get(k).get(keyOf(p)) || 0));
    if (p.nextFor === u.pub) p.nextFor = null;
    if (u.nextUp === p.pub) u.nextUp = null;
    socket.emit('snoozed', { name: p.name, minutes: 10 });
  });

  socket.on('leave', () => { endPair(u); removeFromQueue(u.id); });

  socket.on('set-name', async (name, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (u.userId) return reply({ ok: true, name: u.name });
    const r = await guestNameProblem(name);
    if (r.error) return reply({ ok: false, error: r.error });
    if (r.name !== u.name) {
      if (![...users.values()].some(o => o !== u && o.name === u.name)) onlineNames.delete(u.name);
      u.name = r.name; onlineNames.add(u.name);
    }
    reply({ ok: true, name: u.name });
  });

  // ----- text chat -----
  const cleanId = id => (typeof id === 'string' && /^[a-z0-9]{6,32}$/i.test(id) ? id : null);
  socket.on('chat', (m = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const p = partnerOf(u);
    if (!p || !m || typeof m.text !== 'string') return reply({ ok: false, reason: 'no-partner' });
    const msg = m.text.trim().slice(0, 1000);
    const id = cleanId(m.id);
    if (!msg || !id) return reply({ ok: false, reason: 'bad' });
    if (URL_RE.test(msg) && !p.perms.links) return reply({ ok: false, reason: 'links-off' });
    let replyTo = null;
    if (m.reply && cleanId(m.reply.id) && typeof m.reply.text === 'string') {
      replyTo = { id: m.reply.id, text: m.reply.text.slice(0, 140), mine: !!m.reply.mine };
    }
    p.socket.emit('chat', { id, text: msg, reply: replyTo });
    reply({ ok: true });
  });
  // reactions and "seen" receipts (passed through live, never stored)
  const REACTIONS = ['heart', 'haha', 'fire', 'like', 'angry'];
  socket.on('react', (m = {}) => {
    const p = partnerOf(u);
    const id = cleanId(m && m.id);
    if (p && id && (m.r === null || REACTIONS.includes(m.r))) p.socket.emit('react', { id, r: m.r });
  });
  // ----- stickers, edits, vanish mode, polls, nudges (all live, nothing stored) -----
  const STICKERS = ['hi', 'hello', 'lol', 'thanks', 'wow', 'love', 'sorry', 'ok', 'night', 'bye', 'yes', 'hmm', 'like'];
  socket.on('sticker', (m = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const p = partnerOf(u);
    const id = cleanId(m && m.id);
    if (!p || !id || !STICKERS.includes(m.s)) return reply({ ok: false });
    p.socket.emit('sticker', { id, s: m.s });
    reply({ ok: true });
  });
  socket.on('edit', (m = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const p = partnerOf(u);
    const id = cleanId(m && m.id);
    if (!p || !id || typeof m.text !== 'string') return reply({ ok: false });
    const text = m.text.trim().slice(0, 1000);
    if (!text) return reply({ ok: false });
    if (URL_RE.test(text) && !p.perms.links) return reply({ ok: false, reason: 'links-off' });
    p.socket.emit('edited', { id, text });
    reply({ ok: true });
  });
  socket.on('vanish', (m = {}) => {
    const p = partnerOf(u);
    if (p) p.socket.emit('vanish', { on: !!(m && m.on) });
  });
  socket.on('poll', (m = {}) => {
    const p = peerOf(u);
    const id = cleanId(m && m.id);
    if (!p || !id || typeof m.q !== 'string' || !Array.isArray(m.options)) return;
    const options = m.options.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim().slice(0, 60)).slice(0, 4);
    const q = m.q.trim().slice(0, 140);
    if (!q || options.length < 2) return;
    p.socket.emit('poll', { id, q, options });
  });
  socket.on('vote', (m = {}) => {
    const p = peerOf(u);
    const id = cleanId(m && m.id);
    const i = Number(m && m.i);
    if (p && id && Number.isInteger(i) && i >= -1 && i < 4) p.socket.emit('vote', { id, i });
  });
  socket.on('nudge', () => {
    const p = peerOf(u);
    const now = Date.now();
    if (!p || now - (u.lastNudge || 0) < 8000) return;
    u.lastNudge = now;
    p.socket.emit('nudge');
  });
  socket.on('seen', (m = {}) => {
    const p = partnerOf(u);
    const id = cleanId(m && m.id);
    if (p && id) p.socket.emit('seen', { id });
  });
  // Change your name, age, city, mood or language in the middle of a chat
  socket.on('profile-update', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const changes = [];
    if (typeof d.name === 'string' && d.name.trim() && d.name.trim() !== u.name) {
      if (u.userId) return reply({ ok: false, error: 'Account names can\'t be changed. Guests can change their name anytime.' });
      const r = await guestNameProblem(d.name);
      if (r.error) return reply({ ok: false, error: r.error });
      if (![...users.values()].some(o => o !== u && o.name === u.name)) onlineNames.delete(u.name);
      changes.push(`changed their name from ${u.name} to ${r.name}`);
      u.name = r.name; onlineNames.add(u.name);
    }
    const c = cleanProfile({ ...u, ...d, interests: u.interests });
    if ('age' in d && c.age !== u.age) { changes.push(c.age ? `is ${c.age}` : 'removed their age'); u.age = c.age; }
    if ('city' in d && c.city !== u.city) { changes.push(c.city ? `is from ${c.city}` : 'removed their city'); u.city = c.city; }
    if ('mood' in d && c.mood !== u.mood) { u.mood = c.mood; if (c.mood) changes.push('updated their personality'); }
    if ('mbti' in d && c.mbti !== u.mbti) { u.mbti = c.mbti; if (c.mbti) changes.push(`is ${c.mbti}`); }
    if ('campus' in d && c.campus !== u.campus) { u.campus = c.campus; if (c.campus) changes.push(`is from ${c.campus}`); }
    if ('lang' in d && c.lang !== u.lang) { u.lang = c.lang; if (c.lang) changes.push('updated their chat language'); }
    if ('gender' in d && c.gender !== u.gender) { u.gender = c.gender; }
    const p = partnerOf(u);
    if (p && changes.length) p.socket.emit('partner-updated', { profile: publicProfile(u), changes });
    reply({ ok: true, name: u.name, profile: publicProfile(u) });
  });
  socket.on('friend-label', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const fid = Number(d.id);
    if (!u.userId || !Number.isInteger(fid) || !FRIEND_LABELS.includes(d.label)) return reply({ ok: false });
    try {
      if (!(await db.areFriends(u.userId, fid))) return reply({ ok: false });
      await db.setFriendLabel(u.userId, fid, d.label);
      reply({ ok: true });
    } catch (e) { console.error('[label]', e.message); reply({ ok: false }); }
  });
  socket.on('unsend', (m = {}) => {
    const p = partnerOf(u);
    const id = cleanId(m && m.id);
    if (p && id) p.socket.emit('unsent', { id });
  });
  socket.on('media-opened', (m = {}) => {
    const p = peerOf(u);
    const id = cleanId(m && m.id);
    if (p && id) p.socket.emit('media-opened', { id });
  });
  socket.on('typing', on => { const p = peerOf(u); if (p) p.socket.emit('typing', !!on); });
  socket.on('draft', t => {
    const p = peerOf(u);
    if (!p || typeof t !== 'string') return;
    const now = Date.now();
    if (now - (u.lastDraft || 0) < 60) return; // at most ~16 a second
    u.lastDraft = now;
    p.socket.emit('draft', t.slice(0, 500));
  });

  // ----- permissions -----
  socket.on('perms', (d = {}) => {
    u.perms = cleanPerms(d);
    const p = partnerOf(u);
    if (p) p.socket.emit('partner-perms', u.perms);
  });
  socket.on('perm-request', (d = {}) => {
    const type = d.type;
    const p = partnerOf(u);
    if (!p || !PERM_TYPES.includes(type)) return;
    if (p.perms[type]) return socket.emit('request-result', { type, ok: false, reason: 'already', left: MAX_REQUESTS - u.req[type] });
    if (u.req[type] >= MAX_REQUESTS) return socket.emit('request-result', { type, ok: false, reason: 'limit', left: 0 });
    u.req[type]++;
    p.pendingReq[type] = true;
    p.socket.emit('perm-request', { type });
    socket.emit('request-result', { type, ok: true, left: MAX_REQUESTS - u.req[type] });
  });
  socket.on('perm-answer', (d = {}) => {
    const type = d.type;
    const p = partnerOf(u);
    if (!p || !u.pendingReq[type]) return;
    u.pendingReq[type] = false;
    if (d.allow) {
      u.perms[type] = true;
      p.socket.emit('partner-perms', u.perms);
      p.socket.emit('perm-granted', { type });
    } else {
      p.socket.emit('perm-declined', { type });
    }
  });

  // ----- voice calls (ring -> accept -> WebRTC) -----
  socket.on('call-invite', (d = {}) => {
    const p = partnerOf(u), video = !!(d && d.video);
    if (!p) return callFriend(video);
    if (u.call || p.call) {
      // both tapped call at once: answer theirs instead
      if (u.call === 'incoming' && p.call === 'outgoing') return socket.emit('call-incoming', { video: !!p.callVideo });
      // the caller's app shows no call, so whatever is left from an earlier call between these two is dead
      if (p.call) p.socket.emit('call-ended');
      u.call = p.call = null;
    }
    // Calls not switched on by them? It still rings, as a request: they answer or decline. Twice per chat at most.
    const allowed = video ? p.perms.video : p.perms.calls;
    if (!allowed) {
      if ((u.callAsks || 0) >= 2) return socket.emit('call-unavailable', { reason: 'limit', video });
      u.callAsks = (u.callAsks || 0) + 1;
    }
    u.call = 'outgoing'; p.call = 'incoming'; u.callVideo = p.callVideo = video;
    p.socket.emit('call-incoming', { video, ask: !allowed });
  });
  function callFriend(video) {
    if (!u.userId || !u.dm) return;
    const theirs = [...users.values()].filter(x => x.userId === u.dm && !x.away);
    const back = theirs.find(x => x.rings && x.rings.includes(u.id)); // both tapped call at once
    if (back) return socket.emit('call-incoming', { video: !!back.callVideo, friend: friendCard(back) });
    dropFriendCall(u);
    if (!theirs.length) return socket.emit('call-unavailable', { reason: 'offline', video });
    const free = theirs.filter(x => !x.partner && !x.room && !x.call);
    if (!free.length) return socket.emit('call-unavailable', { reason: 'busy', video });
    u.call = 'outgoing'; u.callVideo = video; u.rings = free.map(x => x.id);
    for (const x of free) { x.fc = u.id; x.call = 'incoming'; x.callVideo = video; x.socket.emit('call-incoming', { video, friend: friendCard(u) }); }
  }
  socket.on('call-cancel', () => {
    if (u.call !== 'outgoing') return;
    if (u.rings) return dropFriendCall(u);
    const p = callPeer(u);
    u.call = null;
    if (p) { p.call = null; p.socket.emit('call-cancelled'); }
  });
  socket.on('call-accept', () => {
    const p = callPeer(u);
    if (!p || u.call !== 'incoming') return;
    if (p.rings) { // a friend: this phone takes it, the others stop ringing
      const others = p.rings.filter(i => i !== u.id);
      p.rings = null; p.fc = u.id;
      for (const id of others) { const x = users.get(id); if (x && x.fc === p.id) { x.fc = null; x.call = null; x.socket.emit('call-cancelled'); } }
      removeFromQueue(u.id);
      u.dm = p.userId;
    }
    u.call = 'active'; p.call = 'active';
    // answering is a yes for this chat
    if (u.partner && !(u.callVideo ? u.perms.video : u.perms.calls)) {
      u.perms = { ...u.perms, calls: true, video: u.perms.video || !!u.callVideo };
      p.socket.emit('partner-perms', u.perms);
    }
    p.socket.emit('call-accepted');
  });
  socket.on('call-decline', () => {
    if (u.call !== 'incoming') return;
    const p = callPeer(u);
    if (p && p.rings) { // no on one phone is no on all of them
      for (const id of p.rings) { const x = users.get(id); if (x && x.fc === p.id) { x.fc = null; x.call = null; if (x !== u) x.socket.emit('call-cancelled'); } }
      p.rings = null; p.call = null; p.socket.emit('call-declined');
      return;
    }
    u.call = null; u.fc = null;
    if (p) { p.call = null; p.socket.emit('call-declined'); }
  });
  socket.on('call-end', () => {
    if (!u.call) return;
    if (u.fc || u.rings) return dropFriendCall(u);
    const p = callPeer(u);
    u.call = null;
    if (p) { p.call = null; p.socket.emit('call-ended'); }
  });
  socket.on('signal', data => {
    const p = callPeer(u);
    if (!p || u.call !== 'active' || !data || typeof data !== 'object') return;
    p.socket.emit('signal', data);
  });

  // ----- photos / videos / voice messages: relayed live, never stored -----
  socket.on('media', (m, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const p = peerOf(u);
    if (!p) return reply({ ok: false, reason: 'no-partner' });
    if (p.friend && !p.online) return reply({ ok: false, reason: 'offline' }); // photos are never kept, so there is nowhere to leave one
    if (!p.perms.media) return reply({ ok: false, reason: 'not-allowed' });
    if (!m || !['image', 'video', 'voice'].includes(m.kind)) return reply({ ok: false, reason: 'bad' });
    const data = m.data;
    if (!Buffer.isBuffer(data) || data.length === 0) return reply({ ok: false, reason: 'bad' });
    if (data.length > MAX_MEDIA_BYTES) return reply({ ok: false, reason: 'too-big' });
    const mime = String(m.mime || '').slice(0, 80);
    const prefix = m.kind === 'voice' ? 'audio/' : m.kind + '/';
    if (!mime.startsWith(prefix)) return reply({ ok: false, reason: 'bad' });
    const w = u.mediaWindow, now = Date.now();
    if (now - w.start > 60000) { w.start = now; w.bytes = 0; w.count = 0; }
    if (w.count >= 15 || w.bytes + data.length > 40 * 1024 * 1024) return reply({ ok: false, reason: 'slow-down' });
    w.count++; w.bytes += data.length;
    const id = cleanId(m.id);
    if (!id) return reply({ ok: false, reason: 'bad' });
    p.socket.emit('media', { id, kind: m.kind, mime, data, duration: Number(m.duration) || 0, once: m.kind === 'image' && !!m.once });
    reply({ ok: true });
  });

  // ----- games (Truth or Dare, Would You Rather): relayed between the pair -----
  socket.on('game', (g = {}) => {
    const p = peerOf(u);
    if (!p || !g || typeof g !== 'object') return;
    if (!['tod', 'wyr', 'ice', 'ttl', 'ttt'].includes(g.game)) return;
    if (!['invite', 'accept', 'decline', 'move', 'pick', 'next', 'end'].includes(g.type)) return;
    const clean = { game: g.game, type: g.type };
    for (const k of ['choice', 'prompt', 'a', 'b', 'pick', 'round']) {
      if (g[k] !== undefined) clean[k] = typeof g[k] === 'string' ? g[k].slice(0, 300) : Number(g[k]) || 0;
    }
    p.socket.emit('game', clean);
  });

  // ----- hearts: both send one -> friends (needs accounts) -----
  socket.on('heart', async () => {
    const p = partnerOf(u);
    if (!p || u.heart) return;
    u.heart = true;
    p.socket.emit('heart-received');
    if (!p.heart) return socket.emit('heart-result', { ok: true, waiting: true });
    if (!u.userId || !p.userId) {
      socket.emit('heart-result', { ok: false, reason: 'guest' });
      p.socket.emit('heart-result', { ok: false, reason: 'guest' });
      return;
    }
    await db.addFriend(u.userId, p.userId);
    const card = x => ({ id: x.userId, username: x.name, avatar: x.avatar, gender: x.gender, online: true });
    emitToUser(p.userId, 'friend-added', { friend: card(u), viaHeart: true });
    emitToUser(u.userId, 'friend-added', { friend: card(p), viaHeart: true });
  });

  // ----- friends: both people need accounts -----
  socket.on('friend-request', async () => {
    const p = partnerOf(u);
    if (!p) return;
    if (!u.userId) return socket.emit('friend-result', { ok: false, reason: 'you-guest' });
    if (!p.userId) return socket.emit('friend-result', { ok: false, reason: 'they-guest' });
    if (await db.areFriends(u.userId, p.userId)) return socket.emit('friend-result', { ok: false, reason: 'already' });
    if (u.req.friend >= MAX_REQUESTS) return socket.emit('friend-result', { ok: false, reason: 'limit' });
    u.req.friend++;
    p.pendingReq.friend = true;
    p.socket.emit('friend-request');
    socket.emit('friend-result', { ok: true, left: MAX_REQUESTS - u.req.friend });
  });
  socket.on('friend-answer', async (d = {}) => {
    const p = partnerOf(u);
    if (!p || !u.pendingReq.friend || !u.userId || !p.userId) return;
    u.pendingReq.friend = false;
    if (!d.allow) return p.socket.emit('friend-declined');
    await db.addFriend(u.userId, p.userId);
    const card = x => ({ id: x.userId, username: x.name, avatar: x.avatar, gender: x.gender, online: true });
    emitToUser(p.userId, 'friend-added', { friend: card(u) });
    emitToUser(u.userId, 'friend-added', { friend: card(p) });
  });
  const friendCard = x => ({ id: x.userId, username: x.name, avatar: x.avatar, gender: x.gender, online: true });
  socket.on('friends-list', async (_d, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!u.userId) return reply({ ok: false, friends: [] });
    const list = await db.listFriends(u.userId);
    reply({ ok: true, friends: list.map(f => ({ ...f, online: userSockets.has(f.id) })) });
  });
  socket.on('friend-remove', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const other = Number(d.id);
    if (!u.userId || !other) return reply({ ok: false });
    await db.removeFriend(u.userId, other);
    for (const x of users.values()) if ((x.userId === u.userId && x.dm === other) || (x.userId === other && x.dm === u.userId)) { dropFriendCall(x); play.leave(x); x.dm = null; }
    emitToUser(u.userId, 'friend-removed', { id: other });
    emitToUser(other, 'friend-removed', { id: u.userId });
    reply({ ok: true });
  });

  // ----- friend chats: permanent (text is saved until it is deleted) or disappearing -----
  const isMine = async id => !!u.userId && Number.isInteger(id) && id > 0 && id !== u.userId && await db.areFriends(u.userId, id);
  const others = () => [...(userSockets.get(u.userId) || [])].filter(x => x !== socket); // this person's other phones
  // open a friend's chat: until it is closed, everything live goes to them
  socket.on('dm-open', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const id = Number(d.id);
    try {
      if (!(await isMine(id))) return reply({ ok: false });
      const f = await db.getUser(id);
      if (!f) return reply({ ok: false });
      if (u.partner) endPair(u);
      removeFromQueue(u.id);
      if (u.room) leaveRoom(u);
      if (u.dm !== id) play.leave(u);
      u.dm = id;
      reply({ ok: true, friend: { id, username: f.username, avatar: f.avatar, gender: f.gender, founder: founderIds.has(id), vip: vipIds.get(id) || null, online: userSockets.has(id) },
        mode: await db.friendMode(u.userId, id) || 'keep', messages: await db.listDm(u.userId, id, null, 50) });
    } catch (e) { console.error('[dm]', e.message); reply({ ok: false }); }
  });
  socket.on('dm-close', () => { u.dm = null; play.leave(u); });
  socket.on('dm-history', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const other = Number(d.with);
    if (!(await isMine(other))) return reply({ ok: false, messages: [] });
    reply({ ok: true, messages: await db.listDm(u.userId, other, d.before || null, 50) });
  });
  socket.on('dm-send', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const to = Number(d.to), id = cleanId(d.id);
    const body = STICKERS.includes(d.s) ? '[[sticker]]' + d.s : typeof d.text === 'string' ? d.text.trim().slice(0, 2000) : '';
    if (!u.userId || !to || !id || !body) return reply({ ok: false, reason: 'bad' });
    const w = u.dmWindow, now = Date.now();
    if (now - w.start > 60000) { w.start = now; w.count = 0; }
    if (++w.count > 60) return reply({ ok: false, reason: 'slow-down' });
    try {
      if (!(await isMine(to))) return reply({ ok: false, reason: 'not-friends' });
      const extra = {};
      if (d.reply && cleanId(d.reply.id) && typeof d.reply.text === 'string') extra.reply = { id: d.reply.id, text: d.reply.text.slice(0, 140), mine: !!d.reply.mine };
      if (await db.friendMode(u.userId, to) === 'fade') extra.vanish = true;
      const msg = await db.saveDm({ id, from: u.userId, to, body, extra });
      emitToUser(to, 'dm', { msg });
      for (const s2 of others()) s2.emit('dm', { msg });
      reply({ ok: true, msg });
    } catch (e) { console.error('[dm]', e.message); reply({ ok: false, reason: 'server' }); }
  });
  socket.on('dm-edit', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const id = cleanId(d.id), to = Number(d.to), text = typeof d.text === 'string' ? d.text.trim().slice(0, 2000) : '';
    if (!id || !text || !(await isMine(to)) || !(await db.editDm(id, u.userId, text))) return reply({ ok: false });
    emitToUser(to, 'fr', { from: u.userId, ev: 'edited', data: { id, text } });
    reply({ ok: true });
  });
  socket.on('dm-react', async (d = {}) => {
    const id = cleanId(d.id), to = Number(d.to);
    if (!id || !(d.r === null || REACTIONS.includes(d.r)) || !(await isMine(to))) return;
    emitToUser(to, 'fr', { from: u.userId, ev: 'react', data: { id, r: d.r } });
    db.reactDm(id, u.userId, to, u.userId, d.r || '').catch(e => console.error('[dm]', e.message));
  });
  // they have read up to this message. Disappearing ones leave the server now, and the screens a minute later.
  socket.on('dm-seen', async (d = {}) => {
    const id = cleanId(d.id), to = Number(d.to);
    if (!id || !(await isMine(to))) return;
    emitToUser(to, 'fr', { from: u.userId, ev: 'seen', data: { id } });
    db.dropVanished(to, u.userId).catch(e => console.error('[dm]', e.message));
  });
  socket.on('dm-mode', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const id = Number(d.id), mode = d.mode === 'fade' ? 'fade' : 'keep';
    if (!(await isMine(id))) return reply({ ok: false });
    await db.setFriendMode(u.userId, id, mode);
    emitToUser(id, 'dm-mode', { with: u.userId, mode, by: u.name });
    for (const s2 of others()) s2.emit('dm-mode', { with: id, mode, by: null });
    reply({ ok: true, mode });
  });
  // delete the whole chat: only here, or for both people
  socket.on('dm-clear', async (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const id = Number(d.id);
    if (!(await isMine(id))) return reply({ ok: false });
    if (d.both) { await db.clearDm(u.userId, id); emitToUser(id, 'dm-cleared', { with: u.userId, by: u.name }); }
    else await db.clearDmFor(u.userId, id);
    for (const s2 of others()) s2.emit('dm-cleared', { with: id, by: null });
    reply({ ok: true });
  });
  // a friend took a screenshot, as far as a web page can notice
  socket.on('dm-shot', () => { const now = Date.now(); if (!u.dm || !u.userId || now - (u.lastShot || 0) < 5000) return; u.lastShot = now; friendPeer(u).socket.emit('shot', {}); });
  socket.on('dm-unsend', async (d = {}) => {
    const id = cleanId(d.id);
    if (!u.userId || !id) return;
    const to = await db.deleteDm(id, u.userId);
    if (to === null) { const t = Number(d.to); if (t && await isMine(t)) emitToUser(t, 'dm-deleted', { id, with: u.userId }); return; } // a photo, or one that has already faded
    emitToUser(to, 'dm-deleted', { id, with: u.userId });
    emitToUser(u.userId, 'dm-deleted', { id, with: to });
  });
  play.attach(socket, u);

  // ----- voice rooms -----
  socket.on('rooms-list', (_d, ack) => { if (typeof ack === 'function') ack({ rooms: roomList(), history: roomHistory }); });
  socket.on('room-create', (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const title = typeof d.title === 'string' ? d.title.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    if (title.length < 3) return reply({ ok: false, error: 'Give the room a name (3–40 characters)' });
    const topic = ROOM_TOPICS.includes(d.topic) ? d.topic : 'adda';
    const kind = d.kind === 'video' ? 'video' : 'voice';
    const priv = !!d.private;
    const space = SPACES.includes(d.space) ? d.space : (d.spicy ? 'liberal' : null);
    const spicy = space === 'liberal'; // Liberal++: adults-only spicy rooms (voice)
    if ([...rooms.values()].some(r => r.hostSid === u.id)) return reply({ ok: false, error: 'You already host a room' });
    if (rooms.size >= 200) return reply({ ok: false, error: 'Too many rooms right now. Try again soon.' });
    let id; do { id = Math.random().toString(36).slice(2, 10); } while (rooms.has(id));
    rooms.set(id, { id, title, topic, kind: space ? 'voice' : kind, spicy, space, private: priv, hostSid: u.id, members: new Map(), createdAt: Date.now() });
    reply({ ok: true, id });
  });
  socket.on('room-join', (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = rooms.get(String(d.id || ''));
    if (!room) return reply({ ok: false, error: 'This room has closed' });
    if (u.room === room.id) return reply({ ok: true, room: roomPublic(room), peers: roomPeers(room, u.id), you: u.id });
    if (room.members.size >= roomMax(room)) return reply({ ok: false, error: 'This room is full' });
    if (room.kicked && room.kicked.has(u.ip)) return reply({ ok: false, error: 'The host removed you from this room' });
    dropFriendCall(u); play.leave(u); u.dm = null;
    endPair(u); removeFromQueue(u.id);
    if (u.room) leaveRoom(u);
    u.room = room.id;
    // the host is on stage; everyone else listens until the host invites them up
    const host = room.hostSid === u.id;
    room.members.set(u.id, { muted: !host, joinedAt: Date.now(), stage: host, hand: false });
    room.peak = Math.max(room.peak || 0, room.members.size);
    for (const sid of room.members.keys()) {
      if (sid !== u.id) users.get(sid)?.socket.emit('room-peer-joined', { peer: peerCard(room, u.id) });
    }
    reply({ ok: true, room: roomPublic(room), peers: roomPeers(room, u.id), you: u.id });
    broadcastRooms();
  });
  socket.on('room-signal', (d = {}) => {
    const room = u.room && rooms.get(u.room);
    if (!room || !room.members.has(d.to) || !d.data || typeof d.data !== 'object') return;
    users.get(d.to)?.socket.emit('room-signal', { from: u.id, data: d.data });
  });
  socket.on('room-state', (d = {}) => {
    const room = u.room && rooms.get(u.room);
    if (!room) return;
    const m = room.members.get(u.id);
    m.muted = m.stage ? !!d.muted : true; // listeners stay muted
    roomEmit(room, 'room-peer-state', { sid: u.id, muted: m.muted }, u.id);
  });
  // listeners raise a hand to join the waiting list
  socket.on('room-hand', (d = {}) => {
    const room = u.room && rooms.get(u.room);
    if (!room) return;
    const m = room.members.get(u.id);
    if (m.stage) return;
    m.hand = !!d.up;
    if (m.hand) m.handAt = Date.now();
    roomEmit(room, 'room-peer-state', { sid: u.id, hand: m.hand });
  });
  // the host invites someone to the stage or moves them back; anyone can step down themselves
  socket.on('room-stage', (d = {}) => {
    const room = u.room && rooms.get(u.room);
    if (!room) return;
    const sid = typeof d.sid === 'string' ? d.sid : u.id;
    const m = room.members.get(sid);
    if (!m || sid === room.hostSid) return;
    const on = !!d.on;
    if (room.hostSid !== u.id && !(sid === u.id && !on)) return;
    m.stage = on; m.hand = false;
    if (!on) m.muted = true;
    roomEmit(room, 'room-peer-state', { sid, stage: on, hand: false, muted: m.muted, by: u.id === sid ? null : u.name });
  });
  socket.on('room-chat', (d = {}) => {
    const room = u.room && rooms.get(u.room);
    const text = typeof d.text === 'string' ? d.text.trim().slice(0, 500) : '';
    if (!room || !text) return;
    if (URL_RE.test(text)) return socket.emit('room-notice', { text: 'Links are not allowed in voice rooms.' });
    roomEmit(room, 'room-chat', { sid: u.id, name: u.name, text }, u.id);
  });
  // one song for the room: a YouTube video, opened only by people who tap Listen; half the room can skip it
  const songOut = room => (room.song ? { ...room.song, skips: room.skips.size, need: Math.ceil(room.members.size / 2) } : null);
  socket.on('room-song', (d = {}, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const room = u.room && rooms.get(u.room);
    if (!room) return reply({ ok: false });
    if (d.get) return reply({ ok: true, song: songOut(room) });
    if (d.skip) {
      if (!room.song) return reply({ ok: false });
      room.skips.add(u.id);
      if (room.hostSid === u.id || room.song.sid === u.id || room.skips.size >= Math.ceil(room.members.size / 2)) room.song = null;
      roomEmit(room, 'room-song', { song: songOut(room) });
      return reply({ ok: true });
    }
    const m = String(d.url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/)|music\.youtube\.com\/watch\?(?:[^#]*&)?v=)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/);
    if (!m) return reply({ ok: false, error: 'Paste a YouTube link.' });
    if (room.song && room.hostSid !== u.id && Date.now() - room.song.at < 60000) return reply({ ok: false, error: 'Someone just picked a song.' });
    room.song = { id: m[1], by: u.name, sid: u.id, at: Date.now() }; room.skips = new Set();
    roomEmit(room, 'room-song', { song: songOut(room) });
    reply({ ok: true });
  });
  socket.on('room-kick', (d = {}) => {
    const room = u.room && rooms.get(u.room);
    if (!room || room.hostSid !== u.id || d.sid === u.id) return;
    const t = users.get(d.sid);
    if (!t || t.room !== room.id) return;
    (room.kicked = room.kicked || new Set()).add(t.ip);
    t.socket.emit('room-kicked');
    leaveRoom(t);
  });
  socket.on('room-leave', () => { if (u.room) leaveRoom(u); });

  // ----- good vibes: rate the person you just talked to, once -----
  socket.on('vibe', (d = {}) => {
    const p = u.lastPartner ? users.get(u.lastPartner) : null;
    if (!p || p === u) return;
    const k = keyOf(p);
    u.rated = u.rated || new Set();
    if (u.rated.has(k)) return;
    u.rated.add(k);
    const v = vibes.get(k) || { up: 0, down: 0 };
    if (d.up) v.up++; else v.down++;
    vibes.set(k, v);
    db.saveVibe(k, v.up, v.down).catch(() => {});
  });

  // ----- reports -----
  const REPORT_REASONS = ['spam', 'abuse', 'sexual', 'underage', 'danger', 'other'];
  socket.on('report', (d = {}) => {
    const p = partnerOf(u);
    if (!p) return;
    const reason = d && REPORT_REASONS.includes(d.reason) ? d.reason : 'other';
    if (!reports.has(p.ip)) reports.set(p.ip, new Set());
    const set = reports.get(p.ip);
    set.add(u.ip);
    console.log(`[report] ${p.name} (${p.ip}) reported by ${u.name} (${set.size}/${REPORT_BAN_THRESHOLD})`);
    recentReports.unshift({ at: Date.now(), name: p.name, ip: p.ip, userId: p.userId || null, by: u.name, count: set.size, reason, key: 'ip:' + p.ip });
    if (recentReports.length > 200) recentReports.length = 200;
    endPair(u);
    if (set.size >= REPORT_BAN_THRESHOLD) {
      const until = Date.now() + BAN_MINUTES * 60000;
      bans.set('ip:' + p.ip, until);
      if (p.userId) bans.set('user:' + p.userId, until);
      reports.delete(p.ip);
      for (const other of users.values()) {
        if (other.ip === p.ip || (p.userId && other.userId === p.userId)) { other.socket.emit('banned'); other.socket.disconnect(true); }
      }
    }
  });

  // ----- founder admin panel -----
  const adminOnly = fn => (d, ack) => { const reply = typeof ack === 'function' ? ack : () => {}; if (!isFounder(u)) return reply({ ok: false, error: 'Founders only' }); fn(d || {}, reply); };
  const maskIp = ip => String(ip || '').replace(/(\d+)\.(\d+)$/, 'x.x');
  socket.on('admin-stats', adminOnly(async (_d, reply) => {
    const feedback = await db.listFeedback().catch(() => []);
    const list = [...users.values()];
    const banList = [...bans.entries()].filter(([, t]) => t > Date.now()).map(([key, until]) => ({ key, until, label: key.startsWith('ip:') ? 'IP ' + maskIp(key.slice(3)) : key.startsWith('d:') ? 'Device ' + key.slice(2, 8) : 'Account #' + key.slice(5) }));
    reply({
      ok: true,
      online: list.length, searching: queue.length, chatting: list.filter(x => x.partner).length,
      inRooms: list.filter(x => x.room).length, inCalls: list.filter(x => x.call === 'active').length / 2,
      rooms: rooms.size, uptimeMin: Math.round(process.uptime() / 60),
      memMB: Math.round(process.memoryUsage().rss / 1048576), load: os.loadavg().map(n => +n.toFixed(2)), cpus: os.cpus().length,
      totalMemMB: Math.round(os.totalmem() / 1048576), freeMemMB: Math.round(os.freemem() / 1048576),
      relay: process.env.TURN_SECRET ? 'own' : (process.env.METERED_API_KEY ? 'metered' : (process.env.TURN_URL ? 'turn' : 'none')),
      feedback, announcement, reports: recentReports.slice(0, 50).map(r => ({ ...r, ip: r.ip ? maskIp(r.ip) : '' })), bans: banList,
    });
  }));
  socket.on('admin-ban', adminOnly((d, reply) => {
    const minutes = Math.min(Math.max(Number(d.minutes) || 60, 5), 60 * 24 * 30);
    // letters come from an account (u:) or a device (d:)
    if (/^u:\d+$/.test(d.key)) d = { ...d, key: 'user:' + d.key.slice(2) };
    const key = String(d.key || '');
    if (!/^(ip|user|d):/.test(key)) return reply({ ok: false });
    bans.set(key, Date.now() + minutes * 60000);
    for (const o of users.values()) if ((key === 'ip:' + o.ip) || key === 'd:' + o.devKey || (o.userId && key === 'user:' + o.userId)) { o.socket.emit('banned'); o.socket.disconnect(true); }
    console.log(`[admin] ${u.name} banned ${key} for ${minutes} min`);
    reply({ ok: true });
  }));
  socket.on('admin-feedback-done', adminOnly(async (d, reply) => { await db.deleteFeedback(String(d.id || '')).catch(() => {}); reply({ ok: true }); }));
  socket.on('admin-unban', adminOnly((d, reply) => { bans.delete(String(d.key || '')); reply({ ok: true }); }));
  socket.on('admin-announce', adminOnly((d, reply) => {
    const text = typeof d.text === 'string' ? d.text.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    announcement = text ? { text, at: Date.now() } : null;
    io.emit('announce', announcement);
    console.log(`[admin] announcement: ${text || '(cleared)'}`);
    reply({ ok: true });
  }));

  socket.on('ping-me', (_d, ack) => { if (typeof ack === 'function') ack(); }); // "is my connection still alive?"
  socket.on('leaving', () => { u.leaving = true; }); // the tab is closing: don't hold their place
  socket.on('disconnect', reason => {
    if (u.socket !== socket) return; // an older connection of someone who already came back
    if (u.userId) {
      const set = userSockets.get(u.userId);
      if (set) { set.delete(socket); if (!set.size) userSockets.delete(u.userId); }
    }
    const meantToLeave = u.leaving || reason === 'client namespace disconnect' || reason === 'server namespace disconnect';
    if (u.resume && !meantToLeave && !isBanned(u)) {
      // keep their place; the chat partner is told they may be back in a moment
      u.away = true; u.awayAt = Date.now();
      u.socket = awaySocket(u, socket);
      removeFromQueue(u.id);
      awayUsers.set(u.resume, u);
      u.awayNote = setTimeout(() => { const p = partnerOf(u); if (u.away && p) { u.noted = true; p.socket.emit('partner-away'); } }, AWAY_NOTE_MS);
      u.awayTimer = setTimeout(() => { awayUsers.delete(u.resume); finishLeaving(u); }, AWAY_MS);
      return;
    }
    finishLeaving(u);
  });
}

setInterval(() => { io.emit('online', onlineCount()); io.emit('stats', statsPayload()); }, 15000);

const purge = () => {
  db.purgeLogs(LOG_RETENTION_DAYS).catch(e => console.error('[purge]', e.message));
  people.purge().catch(e => console.error('[purge letters]', e.message));
  db.purgeChithi(CHITHI_HOURS).catch(e => console.error('[purge chithi]', e.message));
};
setInterval(purge, 24 * 3600 * 1000).unref();

db.init().then(async () => {
  Object.assign(stats, await db.getStats());
  try { for (const v of (await db.listVibes()) || []) vibes.set(v.key, { up: v.up, down: v.down }); } catch (e) { console.error('[vibes]', e.message); }
  await people.load();
  await setupFounders();
  purge();
  server.listen(PORT, () => console.log(`Ochenaa running on http://localhost:${PORT} (storage: ${db.kind})`));
}).catch(e => { console.error('Database setup failed:', e); process.exit(1); });
