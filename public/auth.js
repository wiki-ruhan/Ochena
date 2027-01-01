// Password hashing (scrypt) and signed login tokens (HMAC). No extra dependencies.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

function loadSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!process.env.DATABASE_URL) { // local dev: keep a secret in ./data so logins survive restarts
    const dir = process.env.DATA_DIR || path.join(__dirname, 'data');
    const f = path.join(dir, 'secret.txt');
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'));
    return fs.readFileSync(f, 'utf8').trim();
  }
  console.warn('[auth] SESSION_SECRET is not set: users will be logged out whenever the server restarts.');
  return crypto.randomBytes(32).toString('hex');
}
const SECRET = loadSecret();
const TOKEN_DAYS = 30;

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}
async function verifyPassword(pw, stored) {
  const [alg, saltHex, hashHex] = String(stored).split('$');
  if (alg !== 'scrypt' || !saltHex || !hashHex) return false;
  const hash = await scrypt(pw, Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(hashHex, 'hex');
  return expected.length === hash.length && crypto.timingSafeEqual(expected, hash);
}

const b64 = s => Buffer.from(s).toString('base64url');
function sign(payload) {
  const body = b64(JSON.stringify(payload));
  const mac = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${mac}`;
}
function makeToken(userId) { return sign({ uid: userId, exp: Date.now() + TOKEN_DAYS * 86400000 }); }
function readToken(token) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.uid || Date.now() > p.exp) return null;
    return p;
  } catch { return null; }
}

// 3–20 letters, numbers or _ ; names like "Ochena12345" are reserved for guests
const USERNAME_RE = /^[A-Za-z0-9_]{3,20}$/;
function usernameProblem(name) {
  if (typeof name !== 'string' || !USERNAME_RE.test(name)) return 'Use 3–20 letters, numbers or _';
  if (/^ochenaa?\d*$/i.test(name)) return 'That name is reserved';
  return null;
}
function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 6) return 'Password must be at least 6 characters';
  if (pw.length > 100) return 'Password is too long';
  return null;
}

// "Continue with Google": check the signed note Google gives the browser. We keep only the account number in it (sub),
// never the email address, name or picture.
const CERTS_URL = process.env.GOOGLE_CERTS_URL || 'https://www.googleapis.com/oauth2/v3/certs';
let certs = { at: 0, keys: [] };
async function googleKey(kid) {
  const find = () => certs.keys.find(k => k.kid === kid);
  if (!find() || Date.now() - certs.at > 6 * 3600000) {
    const r = await fetch(CERTS_URL, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('Google keys: ' + r.status);
    certs = { at: Date.now(), keys: (await r.json()).keys || [] };
  }
  return find();
}
async function verifyGoogle(idToken, clientId) {
  const parts = String(idToken || '').split('.');
  if (parts.length !== 3 || !clientId) return null;
  const part = i => JSON.parse(Buffer.from(parts[i], 'base64url').toString());
  let head, body;
  try { head = part(0); body = part(1); } catch { return null; }
  if (head.alg !== 'RS256') return null;
  const jwk = await googleKey(head.kid);
  if (!jwk) return null;
  const key = crypto.createPublicKey({ key: jwk, format: 'jwk' });
  if (!crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, Buffer.from(parts[2], 'base64url'))) return null;
  const now = Date.now() / 1000;
  if (body.aud !== clientId || !['accounts.google.com', 'https://accounts.google.com'].includes(body.iss)) return null;
  if (!(body.exp > now - 60) || !(body.iat < now + 300) || !body.sub) return null;
  return { sub: String(body.sub), name: String(body.name || body.given_name || '') };
}
// a short-lived note for someone who signed in with Google but has not picked a name yet
const makeTicket = sub => sign({ uid: 'g', g: sub, exp: Date.now() + 20 * 60000 });
const readTicket = t => { const p = readToken(t); return p && p.uid === 'g' && p.g ? p.g : null; };

module.exports = { verifyGoogle, makeTicket, readTicket, hashPassword, verifyPassword, makeToken, readToken, usernameProblem, passwordProblem };
