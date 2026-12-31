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
  const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL) || 10 });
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
        create table if not exists friends (
          user_a int not null, user_b int not null,
          created_at timestamptz not null default now(),
          primary key (user_a, user_b)
        );
        create table if not exists meet_profiles (user_id int primary key, track text not null, data jsonb not null, updated_at timestamptz not null default now());
        create table if not exists meet_actions (from_id int not null, to_id int not null, kind text not null, created_at timestamptz not null default now(), primary key (from_id, to_id));
        create table if not exists friend_labels (owner int not null, friend int not null, label text not null, primary key (owner, friend));
        create table if not exists chithi (id text primary key, name text not null, body text not null, contact text, mood text, author text not null, reports int not null default 0, created_at timestamptz not null default now());
        alter table chithi add column if not exists extra jsonb not null default '{}'::jsonb;
        create table if not exists vibes (key text primary key, up int not null default 0, down int not null default 0);
        create table if not exists site_stats (key text primary key, value bigint not null default 0);
        create table if not exists visitors (id text primary key, first_seen timestamptz not null default now());
        create table if not exists dm_messages (
          id text primary key,
          from_id int not null, to_id int not null,
          body text not null,
          created_at timestamptz not null default now()
        );
        create index if not exists dm_pair_idx on dm_messages (least(from_id, to_id), greatest(from_id, to_id), created_at);
      `);
    },
    async addFriend(a, b) {
      const [x, y] = a < b ? [a, b] : [b, a];
      await pool.query('insert into friends (user_a, user_b) values ($1,$2) on conflict do nothing', [x, y]);
    },
    async removeFriend(a, b) {
      const [x, y] = a < b ? [a, b] : [b, a];
      await pool.query('delete from friends where user_a=$1 and user_b=$2', [x, y]);
      await pool.query('delete from dm_messages where (from_id=$1 and to_id=$2) or (from_id=$2 and to_id=$1)', [a, b]);
      await pool.query('delete from friend_labels where (owner=$1 and friend=$2) or (owner=$2 and friend=$1)', [a, b]);
    },
    async areFriends(a, b) {
      const [x, y] = a < b ? [a, b] : [b, a];
      const r = await pool.query('select 1 from friends where user_a=$1 and user_b=$2', [x, y]);
      return r.rowCount > 0;
    },
    async listFriends(uid) {
      const r = await pool.query(`
        select u.id, u.username, u.avatar, u.gender,
          (select label from friend_labels l where l.owner=$1 and l.friend=u.id) as label,
          (select max(created_at) from dm_messages m where (m.from_id=u.id and m.to_id=$1) or (m.from_id=$1 and m.to_id=u.id)) as last_at,
          (select body from dm_messages m where (m.from_id=u.id and m.to_id=$1) or (m.from_id=$1 and m.to_id=u.id) order by created_at desc limit 1) as last_body
        from friends f join users u on u.id = case when f.user_a=$1 then f.user_b else f.user_a end
        where f.user_a=$1 or f.user_b=$1
        order by last_at desc nulls last, u.username`, [uid]);
      return r.rows.map(x => ({ id: x.id, username: x.username, avatar: x.avatar, gender: x.gender, label: x.label || 'friend', lastAt: x.last_at, lastBody: x.last_body }));
    },
    async setFriendLabel(owner, friend, label) {
      await pool.query(`insert into friend_labels (owner, friend, label) values ($1,$2,$3)
        on conflict (owner, friend) do update set label = excluded.label`, [owner, friend, label]);
    },
    async saveDm(m) {
      const r = await pool.query('insert into dm_messages (id, from_id, to_id, body) values ($1,$2,$3,$4) returning created_at', [m.id, m.from, m.to, m.body]);
      return { ...m, at: r.rows[0].created_at };
    },
    async listDm(a, b, before, limit) {
      const r = await pool.query(`select id, from_id, to_id, body, created_at from dm_messages
        where ((from_id=$1 and to_id=$2) or (from_id=$2 and to_id=$1)) and ($3::timestamptz is null or created_at < $3)
        order by created_at desc limit $4`, [a, b, before || null, limit]);
      return r.rows.reverse().map(x => ({ id: x.id, from: x.from_id, to: x.to_id, body: x.body, at: x.created_at }));
    },
    async deleteDm(id, fromId) {
      const r = await pool.query('delete from dm_messages where id=$1 and from_id=$2 returning to_id', [id, fromId]);
      return r.rowCount ? r.rows[0].to_id : null;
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
    // Counters: unique devices (stored only as a one-way hash) and stranger matches
    async getStats() {
      const r = await pool.query('select key, value from site_stats');
      const o = { visitors: 0, matches: 0 };
      for (const x of r.rows) o[x.key] = Number(x.value);
      return o;
    },
    async addVisitor(hash) {
      const r = await pool.query('insert into visitors (id) values ($1) on conflict do nothing', [hash]);
      if (r.rowCount === 1) await this.incStat('visitors', 1);
      return r.rowCount === 1;
    },
    // Good vibes: thumbs up/down people give each other after a chat
    async listVibes() { const r = await pool.query('select key, up, down from vibes'); return r.rows; },
    async saveVibe(key, up, down) {
      await pool.query('insert into vibes (key, up, down) values ($1,$2,$3) on conflict (key) do update set up=excluded.up, down=excluded.down', [key, up, down]);
    },
    async incStat(key, n) {
      await pool.query(`insert into site_stats (key, value) values ($1, $2)
        on conflict (key) do update set value = site_stats.value + excluded.value`, [key, n]);
    },
    async logConnection(row) {
      await pool.query(
        'insert into connection_logs (user_id, display_name, ip, user_agent, device) values ($1,$2,$3,$4,$5)',
        [row.userId, row.displayName, row.ip, row.userAgent, JSON.stringify(row.device || {})]);
    },
    async purgeLogs(days) {
      await pool.query(`delete from connection_logs where created_at < now() - ($1 || ' days')::interval`, [String(days)]);
    },
    // Chithi: open letters that disappear after 72 hours
    async addChithi(c) {
      await pool.query('insert into chithi (id, name, body, contact, mood, author) values ($1,$2,$3,$4,$5,$6)', [c.id, c.name, c.body, c.contact, c.mood, c.author]);
    },
    async listChithi(hours) {
      const r = await pool.query(`select id, name, body, contact, mood, author, reports, created_at, extra from chithi
        where created_at > now() - ($1 || ' hours')::interval and reports < 3 order by created_at desc limit 300`, [String(hours)]);
      return r.rows.map(x => ({ id: x.id, name: x.name, body: x.body, contact: x.contact, mood: x.mood, author: x.author, at: new Date(x.created_at).getTime(), extra: x.extra || {} }));
    },
    // reactions and replies live in one small JSON value per chithi
    async getChithiExtra(id) {
      const r = await pool.query('select extra from chithi where id=$1 and reports < 3', [id]);
      return r.rows[0] ? (r.rows[0].extra || {}) : null;
    },
    async setChithiExtra(id, extra) { await pool.query('update chithi set extra=$2 where id=$1', [id, extra]); },
    async deleteChithi(id, author) {
      const r = await pool.query('delete from chithi where id=$1 and author=$2', [id, author]);
      return r.rowCount === 1;
    },
    async reportChithi(id) {
      const r = await pool.query('update chithi set reports = reports + 1 where id=$1 returning reports', [id]);
      return r.rows[0] ? r.rows[0].reports : 0;
    },
    // Ochena Meet: dating profiles, likes and passes
    async getMeetProfile(uid) {
      const r = await pool.query('select data, track, updated_at from meet_profiles where user_id=$1', [uid]);
      return r.rows[0] ? { ...r.rows[0].data, track: r.rows[0].track, updatedAt: new Date(r.rows[0].updated_at).getTime() } : null;
    },
    async saveMeetProfile(uid, track, data) {
      await pool.query(`insert into meet_profiles (user_id, track, data, updated_at) values ($1,$2,$3,now())
        on conflict (user_id) do update set track=excluded.track, data=excluded.data, updated_at=now()`, [uid, track, data]);
    },
    async deleteMeetProfile(uid) { await pool.query('delete from meet_profiles where user_id=$1', [uid]); },
    async listMeetProfiles(track) {
      const r = await pool.query('select user_id, data, updated_at from meet_profiles where track=$1 order by updated_at desc limit 2000', [track]);
      return r.rows.map(x => ({ ...x.data, userId: x.user_id, track, updatedAt: new Date(x.updated_at).getTime() }));
    },
    async setMeetAction(from, to, kind) {
      await pool.query(`insert into meet_actions (from_id, to_id, kind) values ($1,$2,$3)
        on conflict (from_id, to_id) do update set kind=excluded.kind, created_at=now()`, [from, to, kind]);
    },
    async meetActionsFrom(uid) {
      const r = await pool.query('select to_id, kind from meet_actions where from_id=$1', [uid]);
      return r.rows.map(x => ({ to: x.to_id, kind: x.kind }));
    },
    async meetLikesTo(uid) {
      const r = await pool.query("select from_id from meet_actions where to_id=$1 and kind='like'", [uid]);
      return r.rows.map(x => x.from_id);
    },
    async purgeChithi(hours) {
      await pool.query(`delete from chithi where created_at < now() - ($1 || ' hours')::interval`, [String(hours)]);
    },
  };
}

// ---------------- JSON files (local dev) ----------------
function fileStore(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const usersFile = path.join(dir, 'users.json');
  const logFile = path.join(dir, 'connections.jsonl');
  const socialFile = path.join(dir, 'social.json');
  let users = [];
  let nextId = 1;
  let social = { friends: [], dms: [], labels: {} };
  const statsFile = path.join(dir, 'stats.json');
  let stats = { visitors: [], matches: 0, chat_ms: 0, chats_ended: 0 };
  const chithiFile = path.join(dir, 'chithi.json');
  const vibesFile = path.join(dir, 'vibes.json');
  let vibesObj = {};
  try { if (fs.existsSync(vibesFile)) vibesObj = JSON.parse(fs.readFileSync(vibesFile, 'utf8')) || {}; } catch { vibesObj = {}; }
  let chithis = [];
  const write = (f, data) => { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data, null, 1)); fs.renameSync(tmp, f); };
  function save() { write(usersFile, users); }
  function saveSocial() { write(socialFile, social); }
  const pairKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const inPair = (m, a, b) => (m.from === a && m.to === b) || (m.from === b && m.to === a);
  return {
    kind: 'file',
    async init() {
      if (fs.existsSync(usersFile)) users = JSON.parse(fs.readFileSync(usersFile, 'utf8'));
      nextId = users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
      if (fs.existsSync(socialFile)) social = { labels: {}, ...JSON.parse(fs.readFileSync(socialFile, 'utf8')) };
      if (fs.existsSync(chithiFile)) chithis = JSON.parse(fs.readFileSync(chithiFile, 'utf8'));
      if (fs.existsSync(statsFile)) stats = { visitors: [], matches: 0, ...JSON.parse(fs.readFileSync(statsFile, 'utf8')) };
    },
    async getStats() { return { visitors: stats.visitors.length, matches: stats.matches, chat_ms: stats.chat_ms || 0, chats_ended: stats.chats_ended || 0 }; },
    async addVisitor(hash) {
      if (stats.visitors.includes(hash)) return false;
      stats.visitors.push(hash); write(statsFile, stats); return true;
    },
    async incStat(key, n) { if (['matches', 'chat_ms', 'chats_ended'].includes(key)) { stats[key] = (stats[key] || 0) + n; write(statsFile, stats); } },
    async addFriend(a, b) { const k = pairKey(a, b); if (!social.friends.includes(k)) { social.friends.push(k); saveSocial(); } },
    async removeFriend(a, b) {
      const k = pairKey(a, b);
      social.friends = social.friends.filter(x => x !== k);
      social.dms = social.dms.filter(m => !inPair(m, a, b));
      delete social.labels[`${a}>${b}`]; delete social.labels[`${b}>${a}`];
      saveSocial();
    },
    async areFriends(a, b) { return social.friends.includes(pairKey(a, b)); },
    async listFriends(uid) {
      const out = [];
      for (const k of social.friends) {
        const [x, y] = k.split(':').map(Number);
        if (x !== uid && y !== uid) continue;
        const other = users.find(u => u.id === (x === uid ? y : x));
        if (!other) continue;
        const msgs = social.dms.filter(m => inPair(m, uid, other.id));
        const last = msgs[msgs.length - 1];
        out.push({ id: other.id, username: other.username, avatar: other.avatar, gender: other.gender || null, label: social.labels[`${uid}>${other.id}`] || 'friend', lastAt: last ? last.at : null, lastBody: last ? last.body : null });
      }
      return out.sort((p, q) => String(q.lastAt || '').localeCompare(String(p.lastAt || '')) || p.username.localeCompare(q.username));
    },
    async setFriendLabel(owner, friend, label) { social.labels[`${owner}>${friend}`] = label; saveSocial(); },
    async saveDm(m) { const row = { ...m, at: new Date().toISOString() }; social.dms.push(row); saveSocial(); return row; },
    async listDm(a, b, before, limit) {
      const msgs = social.dms.filter(m => inPair(m, a, b) && (!before || m.at < new Date(before).toISOString()));
      return msgs.slice(-limit);
    },
    async deleteDm(id, fromId) {
      const m = social.dms.find(x => x.id === id && x.from === fromId);
      if (!m) return null;
      social.dms = social.dms.filter(x => x !== m); saveSocial();
      return m.to;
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
    async addChithi(c) { chithis.unshift({ ...c, reports: 0, at: Date.now() }); write(chithiFile, chithis); },
    async listChithi(hours) {
      const cut = Date.now() - hours * 3600000;
      return chithis.filter(c => c.at > cut && c.reports < 3).slice(0, 300).map(({ reports, ...c }) => c);
    },
    async deleteChithi(id, author) {
      const n = chithis.length; chithis = chithis.filter(c => !(c.id === id && c.author === author));
      write(chithiFile, chithis); return chithis.length < n;
    },
    async getChithiExtra(id) { const c = chithis.find(x => x.id === id && x.reports < 3); return c ? (c.extra || {}) : null; },
    async setChithiExtra(id, extra) { const c = chithis.find(x => x.id === id); if (c) { c.extra = extra; write(chithiFile, chithis); } },
    async listVibes() { return Object.entries(vibesObj).map(([key, v]) => ({ key, up: v.up, down: v.down })); },
    async saveVibe(key, up, down) { vibesObj[key] = { up, down }; write(vibesFile, vibesObj); },
    async reportChithi(id) { const c = chithis.find(x => x.id === id); if (!c) return 0; c.reports++; write(chithiFile, chithis); return c.reports; },
    async getMeetProfile(uid) { const p = (social.meet || {})[uid]; return p ? { ...p } : null; },
    async saveMeetProfile(uid, track, data) { social.meet = social.meet || {}; social.meet[uid] = { ...data, track, updatedAt: Date.now() }; saveSocial(); },
    async deleteMeetProfile(uid) { if (social.meet) { delete social.meet[uid]; saveSocial(); } },
    async listMeetProfiles(track) { return Object.entries(social.meet || {}).filter(([, p]) => p.track === track).map(([id, p]) => ({ ...p, userId: Number(id) })); },
    async setMeetAction(from, to, kind) { social.meetActs = social.meetActs || {}; social.meetActs[`${from}>${to}`] = kind; saveSocial(); },
    async meetActionsFrom(uid) { return Object.entries(social.meetActs || {}).filter(([k]) => k.startsWith(uid + '>')).map(([k, kind]) => ({ to: Number(k.split('>')[1]), kind })); },
    async meetLikesTo(uid) { return Object.entries(social.meetActs || {}).filter(([k, kind]) => kind === 'like' && k.endsWith('>' + uid)).map(([k]) => Number(k.split('>')[0])); },
    async purgeChithi(hours) { const cut = Date.now() - hours * 3600000; chithis = chithis.filter(c => c.at > cut); write(chithiFile, chithis); },
  };
}

module.exports = process.env.DATABASE_URL
  ? pgStore(process.env.DATABASE_URL)
  : fileStore(process.env.DATA_DIR || path.join(__dirname, 'data'));
