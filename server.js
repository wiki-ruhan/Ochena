// Ochena — random stranger chat: text first, voice calls + media only with permission.
// Express serves the site + account API; Socket.IO does matching, chat, permissions,
// call signaling and media relay. Messages, calls and media are relayed live and never stored.

const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');
const db = require('./db');
const auth = require('./auth');

const PORT = process.env.PORT || 3000;
const REPORT_BAN_THRESHOLD = Number(process.env.REPORT_BAN_THRESHOLD) || 3; // distinct reporters
const BAN_MINUTES = Number(process.env.BAN_MINUTES) || 60;
const LOG_RETENTION_DAYS = Number(process.env.LOG_RETENTION_DAYS) || 90;
const MAX_MEDIA_BYTES = 10 * 1024 * 1024; // 10 MB per photo / video / voice message
const MAX_REQUESTS = 2;                   // permission requests per stranger, per type

const AVATAR_COUNT = 12;
const GENDERS = ['male', 'female', 'other'];
const PURPOSES = ['dating', 'casual', 'bored', 'buddy'];
const MATCH_WITH = ['anyone', 'male', 'female'];

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '10kb' }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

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

function cleanProfile(d = {}) {
  const interests = Array.isArray(d.interests)
    ? [...new Set(d.interests.filter(x => typeof x === 'string').map(x => x.trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 5)
    : [];
  return {
    gender: GENDERS.includes(d.gender) ? d.gender : null,
    purpose: PURPOSES.includes(d.purpose) ? d.purpose : 'casual',
    matchWith: MATCH_WITH.includes(d.matchWith) ? d.matchWith : 'anyone',
    interests,
  };
}
const validAvatar = a => Number.isInteger(a) && a >= 0 && a < AVATAR_COUNT;
const randomAvatar = () => Math.floor(Math.random() * AVATAR_COUNT);
function publicAccount(user) {
  return {
    username: user.username, avatar: user.avatar,
    profile: { gender: user.gender, purpose: user.purpose, matchWith: user.matchWith, interests: user.interests },
  };
}
function bearer(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? auth.readToken(h.slice(7)) : null;
}

// ---------- account API ----------
app.get('/api/ice', (req, res) => {
  const iceServers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  if (process.env.TURN_URL) {
    iceServers.push({
      urls: process.env.TURN_URL.split(',').map(s => s.trim()),
      username: process.env.TURN_USERNAME || '',
      credential: process.env.TURN_CREDENTIAL || '',
    });
  }
  res.json({ iceServers });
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
    res.json({ token: auth.makeToken(user.id), account: publicAccount(user) });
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
    if (!user || !(await auth.verifyPassword(password, user.passwordHash))) return res.status(401).json({ error: 'Wrong username or password' });
    res.json({ token: auth.makeToken(user.id), account: publicAccount(user) });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Something went wrong' }); }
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
const io = new Server(server, { maxHttpBufferSize: MAX_MEDIA_BYTES + 512 * 1024 });

// ---------- live state ----------
const users = new Map();   // socketId -> user
let queue = [];            // socketIds waiting for a partner
const bans = new Map();    // 'ip:x' | 'user:id' -> bannedUntil
const reports = new Map(); // target ip -> Set(reporter ips)
const onlineNames = new Set();

function bannedUntil(key) {
  const until = bans.get(key);
  if (!until) return 0;
  if (Date.now() > until) { bans.delete(key); return 0; }
  return until;
}
const isBanned = u => bannedUntil('ip:' + u.ip) || (u.userId && bannedUntil('user:' + u.userId));

function guestName() {
  for (let i = 0; i < 50; i++) {
    const n = 'Ochena' + (10000 + Math.floor(Math.random() * 90000));
    if (!onlineNames.has(n)) return n;
  }
  return 'Ochena' + Date.now().toString().slice(-7);
}

function publicProfile(u) {
  return { name: u.name, avatar: u.avatar, gender: u.gender, purpose: u.purpose, perms: u.perms };
}
function removeFromQueue(id) { queue = queue.filter(q => q !== id); }
const partnerOf = u => (u.partner ? users.get(u.partner) : null);

function resetPairState(u) {
  u.partner = null; u.call = null;
  u.req = { calls: 0, media: 0 }; u.pendingReq = { calls: false, media: false };
}
function endPair(u) {
  const p = partnerOf(u);
  resetPairState(u);
  if (p && p.partner === u.id) {
    resetPairState(p);
    p.socket.emit('partner-left');
  }
}

const accepts = (a, b) => !a.matchWith || a.matchWith === 'anyone' || b.gender === a.matchWith;

function pickPartner(u, allowLast) {
  let best = -1, bestScore = -1, common = [];
  for (let i = 0; i < queue.length; i++) {
    const o = users.get(queue[i]);
    if (!o || o.id === u.id || o.partner) continue;
    if (!accepts(u, o) || !accepts(o, u)) continue;
    if (!allowLast && (o.id === u.lastPartner || u.id === o.lastPartner)) continue;
    const c = u.interests.filter(x => o.interests.includes(x));
    const score = (u.purpose === o.purpose ? 10 : 0) + c.length;
    if (score > bestScore) { best = i; bestScore = score; common = c; } // ties: longest waiting wins
  }
  return { best, common };
}

function tryMatch(u) {
  let { best, common } = pickPartner(u, false);
  if (best === -1) ({ best, common } = pickPartner(u, true));
  if (best === -1) { queue.push(u.id); u.socket.emit('waiting'); return; }
  const o = users.get(queue[best]);
  queue.splice(best, 1);
  resetPairState(u); resetPairState(o);
  u.partner = o.id; o.partner = u.id;
  u.lastPartner = o.id; o.lastPartner = u.id;
  const samePurpose = u.purpose === o.purpose ? u.purpose : null;
  u.socket.emit('matched', { partner: publicProfile(o), common: { purpose: samePurpose, interests: common } });
  o.socket.emit('matched', { partner: publicProfile(u), common: { purpose: samePurpose, interests: common } });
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
    next();
  } catch (e) { console.error(e); next(new Error('server')); }
});

io.on('connection', socket => {
  const acct = socket.data.user;
  const u = {
    id: socket.id, socket, ip: socket.data.ip,
    userId: acct ? acct.id : null,
    name: acct ? acct.username : guestName(),
    avatar: acct ? acct.avatar : randomAvatar(),
    gender: null, purpose: 'casual', matchWith: 'anyone', interests: [],
    perms: { calls: false, media: false },
    lastPartner: null, lastFind: 0, logged: false,
    mediaWindow: { start: Date.now(), bytes: 0, count: 0 },
  };
  resetPairState(u);
  users.set(socket.id, u);
  onlineNames.add(u.name);
  socket.emit('hello', { name: u.name, avatar: u.avatar, registered: !!acct });
  socket.emit('online', users.size);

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
    u.lastFind = now;
    if (isBanned(u)) { socket.emit('banned'); socket.disconnect(true); return; }
    endPair(u);
    removeFromQueue(u.id);
    Object.assign(u, cleanProfile(data));
    if (u.userId && validAvatar(data.avatar)) u.avatar = data.avatar; // only accounts choose avatars
    u.perms = { calls: !!(data.perms && data.perms.calls), media: !!(data.perms && data.perms.media) };
    tryMatch(u);
  });

  socket.on('leave', () => { endPair(u); removeFromQueue(u.id); });

  // ----- text chat -----
  socket.on('chat', text => {
    const p = partnerOf(u);
    if (!p || typeof text !== 'string') return;
    const msg = text.trim().slice(0, 1000);
    if (msg) p.socket.emit('chat', msg);
  });
  socket.on('typing', on => { const p = partnerOf(u); if (p) p.socket.emit('typing', !!on); });

  // ----- permissions -----
  socket.on('perms', (d = {}) => {
    u.perms = { calls: !!d.calls, media: !!d.media };
    const p = partnerOf(u);
    if (p) p.socket.emit('partner-perms', u.perms);
  });
  socket.on('perm-request', (d = {}) => {
    const type = d.type;
    const p = partnerOf(u);
    if (!p || (type !== 'calls' && type !== 'media')) return;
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
  socket.on('call-invite', () => {
    const p = partnerOf(u);
    if (!p) return;
    if (!p.perms.calls) return socket.emit('call-unavailable', { reason: 'not-allowed' });
    if (u.call || p.call) return socket.emit('call-unavailable', { reason: 'busy' });
    u.call = 'outgoing'; p.call = 'incoming';
    p.socket.emit('call-incoming');
  });
  socket.on('call-cancel', () => {
    const p = partnerOf(u);
    if (u.call !== 'outgoing') return;
    u.call = null;
    if (p) { p.call = null; p.socket.emit('call-cancelled'); }
  });
  socket.on('call-accept', () => {
    const p = partnerOf(u);
    if (!p || u.call !== 'incoming') return;
    u.call = 'active'; p.call = 'active';
    p.socket.emit('call-accepted');
  });
  socket.on('call-decline', () => {
    const p = partnerOf(u);
    if (u.call !== 'incoming') return;
    u.call = null;
    if (p) { p.call = null; p.socket.emit('call-declined'); }
  });
  socket.on('call-end', () => {
    const p = partnerOf(u);
    if (!u.call) return;
    u.call = null;
    if (p) { p.call = null; p.socket.emit('call-ended'); }
  });
  socket.on('signal', data => {
    const p = partnerOf(u);
    if (!p || u.call !== 'active' || !data || typeof data !== 'object') return;
    p.socket.emit('signal', data);
  });

  // ----- photos / videos / voice messages: relayed live, never stored -----
  socket.on('media', (m, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const p = partnerOf(u);
    if (!p) return reply({ ok: false, reason: 'no-partner' });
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
    p.socket.emit('media', { kind: m.kind, mime, data, duration: Number(m.duration) || 0 });
    reply({ ok: true });
  });

  // ----- reports -----
  socket.on('report', () => {
    const p = partnerOf(u);
    if (!p) return;
    if (!reports.has(p.ip)) reports.set(p.ip, new Set());
    const set = reports.get(p.ip);
    set.add(u.ip);
    console.log(`[report] ${p.name} (${p.ip}) reported by ${u.name} (${set.size}/${REPORT_BAN_THRESHOLD})`);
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

  socket.on('disconnect', () => {
    endPair(u);
    removeFromQueue(u.id);
    users.delete(u.id);
    if (![...users.values()].some(o => o.name === u.name)) onlineNames.delete(u.name);
  });
});

setInterval(() => io.emit('online', users.size), 4000);

const purge = () => db.purgeLogs(LOG_RETENTION_DAYS).catch(e => console.error('[purge]', e.message));
setInterval(purge, 24 * 3600 * 1000).unref();

db.init().then(() => {
  purge();
  server.listen(PORT, () => console.log(`Ochena running on http://localhost:${PORT} (storage: ${db.kind})`));
}).catch(e => { console.error('Database setup failed:', e); process.exit(1); });
