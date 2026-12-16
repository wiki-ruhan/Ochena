// Storage for accounts + connection logs.
// Uses Postgres when DATABASE_URL is set (e.g. Neon), otherwise JSON files in ./data (local dev).
// Chat messages, calls and media are never stored anywhere.

const fs = require('fs');
const path = require('path');

function rowToUser(r) {
  if (!r) return null;
  return {
    id: r.id,
    username: r.username,
    passwordHash: r.password_hash ?? r.passwordHash,
    avatar: r.avatar,
    gender: r.gender || null,
    purpose: r.purpose || null,
    matchWith: r.match_with ?? r.matchWith ?? null,
    interests: Array.isArray(r.interests) ? r.interests : [],
    createdAt: r.created_at ?? r.createdAt,
  };
}

// ---------------- Postgres ----------------
function pgStore(url) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: url, max: 5 });
  return {
    kind: 'postgres',
    async init() {
      await pool.query(`
        create table if not exists users (
          id serial primary key,
          username text not null,
          username_lower text not null unique,
          password_hash text not null,
          avatar int not null default 0,
          gender text, purpose text, match_with text,
          interests jsonb not null default '[]',
          created_at timestamptz not null default now()
        );
        create table if not exists connection_logs (
          id bigserial primary key,
          user_id int,
          display_name text,
          ip text,
          user_agent text,
          device jsonb,
          created_at timestamptz not null default now()
        );
        create index if not exists connection_logs_created_idx on connection_logs (created_at);
      `);
    },
    async findUserByName(name) {
      const r = await pool.query('select * from users where username_lower = $1', [name.toLowerCase()]);
      return rowToUser(r.rows[0]);
    },
    async getUser(id) {
      const r = await pool.query('select * from users where id = $1', [id]);
      return rowToUser(r.rows[0]);
    },
    async createUser({ username, passwordHash, avatar }) {
      try {
        const r = await pool.query(
          'insert into users (username, username_lower, password_hash, avatar) values ($1,$2,$3,$4) returning *',
          [username, username.toLowerCase(), passwordHash, avatar]);
        return rowToUser(r.rows[0]);
      } catch (e) {
        if (e.code === '23505') { const err = new Error('taken'); err.code = 'taken'; throw err; }
        throw e;
      }
    },
    async updateProfile(id, p) {
      const r = await pool.query(
        `update users set avatar=$2, gender=$3, purpose=$4, match_with=$5, interests=$6 where id=$1 returning *`,
        [id, p.avatar, p.gender, p.purpose, p.matchWith, JSON.stringify(p.interests)]);
      return rowToUser(r.rows[0]);
    },
    async logConnection(row) {
      await pool.query(
        'insert into connection_logs (user_id, display_name, ip, user_agent, device) values ($1,$2,$3,$4,$5)',
        [row.userId, row.displayName, row.ip, row.userAgent, JSON.stringify(row.device || {})]);
    },
    async purgeLogs(days) {
      await pool.query(`delete from connection_logs where created_at < now() - ($1 || ' days')::interval`, [String(days)]);
    },
  };
}

// ---------------- JSON files (local dev) ----------------
function fileStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const usersFile = path.join(dir, 'users.json');
  const logFile = path.join(dir, 'connections.jsonl');
  let users = [];
  let nextId = 1;
  function save() {
    const tmp = usersFile + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(users, null, 1));
    fs.renameSync(tmp, usersFile);
  }
  return {
    kind: 'file',
    async init() {
      if (fs.existsSync(usersFile)) users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
      nextId = users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    },
    async findUserByName(name) {
      return rowToUser(users.find(u => u.username.toLowerCase() === name.toLowerCase()));
    },
    async getUser(id) { return rowToUser(users.find(u => u.id === id)); },
    async createUser({ username, passwordHash, avatar }) {
      if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
        const err = new Error('taken'); err.code = 'taken'; throw err;
      }
      const u = { id: nextId++, username, passwordHash, avatar, gender: null, purpose: null, matchWith: null, interests: [], createdAt: new Date().toISOString() };
      users.push(u); save();
      return rowToUser(u);
    },
    async updateProfile(id, p) {
      const u = users.find(x => x.id === id);
      if (!u) return null;
      Object.assign(u, { avatar: p.avatar, gender: p.gender, purpose: p.purpose, matchWith: p.matchWith, interests: p.interests });
      save();
      return rowToUser(u);
    },
    async logConnection(row) {
      fs.appendFileSync(logFile, JSON.stringify({ ...row, createdAt: new Date().toISOString() }) + '\n');
    },
    async purgeLogs(days) {
      if (!fs.existsSync(logFile)) return;
      const cutoff = Date.now() - days * 86400000;
      const keep = fs.readFileSync(logFile, 'utf8').split('\n').filter(l => {
        if (!l) return false;
        try { return Date.parse(JSON.parse(l).createdAt) >= cutoff; } catch { return false; }
      });
      fs.writeFileSync(logFile, keep.length ? keep.join('\n') + '\n' : '');
    },
  };
}

module.exports = process.env.DATABASE_URL
  ? pgStore(process.env.DATABASE_URL)
  : fileStore(process.env.DATA_DIR || path.join(__dirname, 'data'));
