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
  if (/^ochena\d*$/i.test(name)) return 'That name is reserved';
  return null;
}
function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 6) return 'Password must be at least 6 characters';
  if (pw.length > 100) return 'Password is too long';
  return null;
}

module.exports = { hashPassword, verifyPassword, makeToken, readToken, usernameProblem, passwordProblem };
