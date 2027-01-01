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
    google: !!(r.google_sub ?? r.googleSub),
    role: r.role || null,
    boxOpen: (r.box_open ?? r.boxOpen) !== false,
    boxClean: (r.box_clean ?? r.boxClean) !== false,
    chatOpen: !!(r.chat_open ?? r.chatOpen), // their chat link works only after they switch it on
  };
}

function rowToLetter(x) {
  const t = v => (v ? new Date(v).getTime() : null);
  return { id: x.id, from: x.from_key, to: x.to_key, fromName: x.from_name, fromAvatar: x.from_avatar, toName: x.to_name, body: x.body, paper: x.paper, kind: x.kind, replyTo: x.reply_to, at: t(x.created_at), openAt: t(x.open_at), readAt: t(x.read_at), extra: x.extra || {} };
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
        alter table users add column if not exists recovery_hash text;
        alter table users add column if not exists google_sub text;
        create unique index if not exists users_google_idx on users (google_sub);
        alter table users add column if not exists role text;
        alter table users add column if not exists box_open boolean not null default true;
        alter table users add column if not exists box_clean boolean not null default true;
        alter table users add column if not exists chat_open boolean not null default false;
        create table if not exists chithi_audio (id text primary key, mime text not null, data bytea not null, created_at timestamptz not null default now());
        create table if not exists letters (id text primary key, from_key text not null, to_key text, from_name text, from_avatar int, to_name text,
          body text not null, paper text, kind text, reply_to text, hidden_from boolean not null default false, hidden_to boolean not null default false,
          created_at timestamptz not null default now(), open_at timestamptz not null default now(), read_at timestamptz);
        alter table letters add column if not exists extra jsonb not null default '{}'::jsonb;
        create index if not exists letters_to_idx on letters (to_key, open_at);
        create index if not exists letters_from_idx on letters (from_key, created_at);
        create table if not exists blocks (owner text not null, target text not null, id text not null, name text, created_at timestamptz not null default now(), primary key (owner, target));
        alter table blocks add column if not exists until_at timestamptz;
        create table if not exists days_seen (key text primary key, n int not null default 0, last text);
        create table if not exists feedback (id text primary key, name text, body text not null, created_at timestamptz not null default now());
        create table if not exists vibes (key text primary key, up int not null default 0, down int not null default 0);
        create table if not exists site_stats (key text primary key, value bigint not null default 0);
        create table if not exists visitors (id text primary key, first_seen timestamptz not null default now());
        create table if not exists dm_messages (
          id text primary key,
          from_id int not null, to_id int not null,
          body text not null,
          created_at timestamptz not null default now()
        );
        alter table dm_messages add column if not exists extra jsonb not null default '{}'::jsonb;
        alter table friends add column if not exists mode text not null default 'keep';
        create table if not exists dm_cleared (owner int not null, friend int not null, at timestamptz not null default now(), primary key (owner, friend));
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
      await pool.query('delete from dm_cleared where (owner=$1 and friend=$2) or (owner=$2 and friend=$1)', [a, b]);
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
          l.created_at as last_at, l.from_id as last_from, case when l.extra ? 'vanish' then '' else l.body end as last_body, f.mode
        from friends f join users u on u.id = case when f.user_a=$1 then f.user_b else f.user_a end
        left join dm_cleared c on c.owner=$1 and c.friend=u.id
        left join lateral (select body, created_at, extra, from_id from dm_messages m where ((m.from_id=u.id and m.to_id=$1) or (m.from_id=$1 and m.to_id=u.id)) and (c.at is null or m.created_at > c.at) order by created_at desc limit 1) l on true
        where f.user_a=$1 or f.user_b=$1
        order by last_at desc nulls last, u.username`, [uid]);
      return r.rows.map(x => ({ id: x.id, username: x.username, avatar: x.avatar, gender: x.gender, label: x.label || 'friend', lastAt: x.last_at, lastBody: x.last_body, lastFrom: x.last_from, mode: x.mode }));
    },
    async setFriendLabel(owner, friend, label) {
      await pool.query(`insert into friend_labels (owner, friend, label) values ($1,$2,$3)
        on conflict (owner, friend) do update set label = excluded.label`, [owner, friend, label]);
    },
    async saveDm(m) {
      const r = await pool.query('insert into dm_messages (id, from_id, to_id, body, extra) values ($1,$2,$3,$4,$5) returning created_at', [m.id, m.from, m.to, m.body, JSON.stringify(m.extra || {})]);
      return { ...m, at: r.rows[0].created_at };
    },
    async listDm(a, b, before, limit) {
      const r = await pool.query(`select id, from_id, to_id, body, created_at, extra from dm_messages
        where ((from_id=$1 and to_id=$2) or (from_id=$2 and to_id=$1)) and ($3::timestamptz is null or created_at < $3)
          and created_at > coalesce((select at from dm_cleared where owner=$1 and friend=$2), 'epoch')
        order by created_at desc limit $4`, [a, b, before || null, limit]); // a is the person reading
      return r.rows.reverse().map(x => ({ id: x.id, from: x.from_id, to: x.to_id, body: x.body, at: x.created_at, extra: x.extra || {} }));
    },
    async editDm(id, fromId, body) {
      const r = await pool.query(`update dm_messages set body=$3, extra = extra || '{"edited":true}'::jsonb where id=$1 and from_id=$2`, [id, fromId, body]);
      return r.rowCount > 0;
    },
    async reactDm(id, a, b, uid, what) { // kept with the message, one each
      await pool.query(`update dm_messages set extra = jsonb_set(extra, '{r}', coalesce(extra->'r','{}'::jsonb) || jsonb_build_object($4::text, $5::text))
        where id=$1 and ((from_id=$2 and to_id=$3) or (from_id=$3 and to_id=$2))`, [id, a, b, String(uid), what]);
    },
    async clearDm(a, b) { await pool.query('delete from dm_messages where (from_id=$1 and to_id=$2) or (from_id=$2 and to_id=$1)', [a, b]); },
    async clearDmFor(owner, friend) { await pool.query('insert into dm_cleared (owner, friend) values ($1,$2) on conflict (owner, friend) do update set at=now()', [owner, friend]); },
    async dropVanished(from, to) { await pool.query(`delete from dm_messages where from_id=$1 and to_id=$2 and extra ? 'vanish'`, [from, to]); },
    async purgeVanish(hours) { await pool.query(`delete from dm_messages where extra ? 'vanish' and created_at < now() - make_interval(hours => $1)`, [hours]); },
    async friendMode(a, b) {
      const [x, y] = a < b ? [a, b] : [b, a];
      const r = await pool.query('select mode from friends where user_a=$1 and user_b=$2', [x, y]);
      return r.rows[0] ? r.rows[0].mode : null;
    },
    async setFriendMode(a, b, mode) { const [x, y] = a < b ? [a, b] : [b, a]; await pool.query('update friends set mode=$3 where user_a=$1 and user_b=$2', [x, y, mode]); },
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
    async findUserByGoogle(sub) { const r = await pool.query('select * from users where google_sub = $1', [sub]); return rowToUser(r.rows[0]); },
    async setRole(id, role) { await pool.query('update users set role=$2 where id=$1', [id, role]); },
    async setBox(id, b) { const r = await pool.query('update users set box_open=$2, box_clean=$3, chat_open=$4 where id=$1 returning *', [id, b.open, b.clean, b.chat]); return rowToUser(r.rows[0]); },
    async countBox(k) { const r = await pool.query("select count(*)::int as n from letters where to_key=$1 and kind='box'", [k]); return r.rows[0].n; },
    async createUser({ username, passwordHash, avatar, googleSub, role }) {
      try {
        const r = await pool.query(
          'insert into users (username, username_lower, password_hash, avatar, google_sub, role) values ($1,$2,$3,$4,$5,$6) returning *',
          [username, username.toLowerCase(), passwordHash, avatar, googleSub || null, role || null]);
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
      await pool.query('insert into chithi (id, name, body, contact, mood, author, extra) values ($1,$2,$3,$4,$5,$6,$7)', [c.id, c.name, c.body, c.contact, c.mood, c.author, c.extra || {}]);
    },
    async addChithiAudio(id, mime, data) { await pool.query('insert into chithi_audio (id, mime, data) values ($1,$2,$3)', [id, mime, data]); },
    async getChithiAudio(id) { const r = await pool.query('select mime, data from chithi_audio where id=$1', [id]); return r.rows[0] || null; },
    async deleteChithiAny(id) { await pool.query('delete from chithi_audio where id=$1', [id]); return (await pool.query('delete from chithi where id=$1', [id])).rowCount === 1; },
    // private letters
    async addLetter(l) {
      await pool.query(`insert into letters (id, from_key, to_key, from_name, from_avatar, to_name, body, paper, kind, reply_to, created_at, open_at, extra)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`, [l.id, l.from, l.to, l.fromName, l.fromAvatar, l.toName, l.body, l.paper, l.kind, l.replyTo, new Date(l.at), new Date(l.openAt), l.extra || {}]);
    },
    async listLetters(k, before) {
      const r = await pool.query(`select * from letters where ((to_key=$1 and not hidden_to) or (from_key=$1 and not hidden_from))
        and ($2::timestamptz is null or created_at < $2) order by created_at desc limit 200`, [k, before ? new Date(before) : null]);
      return r.rows.map(rowToLetter);
    },
    async getLetter(id) { const r = await pool.query('select * from letters where id=$1', [id]); return r.rows[0] ? rowToLetter(r.rows[0]) : null; },
    // someone wrote or got letters as a guest on this phone, then signed in: those letters are theirs now
    async adoptGuest(from, to) {
      const a = await pool.query('update letters set from_key=$2 where from_key=$1 and to_key is distinct from $2', [from, to]);
      const b = await pool.query('update letters set to_key=$2 where to_key=$1 and from_key <> $2', [from, to]);
      await pool.query('update chithi set author=$2 where author=$1', [from, to]);
      return a.rowCount + b.rowCount;
    },
    async setLetterExtra(id, extra) { await pool.query('update letters set extra=$2 where id=$1', [id, extra]); },
    async unreadLetters(k) { const r = await pool.query('select id, from_key from letters where to_key=$1 and not hidden_to and read_at is null and open_at <= now() limit 500', [k]); return r.rows.map(x => x.from_key); },
    async readLetter(id, k) { await pool.query('update letters set read_at=now() where id=$1 and to_key=$2 and read_at is null', [id, k]); },
    async deleteLetter(id, k) {
      const r = await pool.query('update letters set hidden_from = hidden_from or from_key=$2, hidden_to = hidden_to or to_key=$2 where id=$1 and (from_key=$2 or to_key=$2)', [id, k]);
      await pool.query('delete from letters where id=$1 and hidden_from and (hidden_to or to_key is null)', [id]);
      return r.rowCount === 1;
    },
    async lettersLooking() { const r = await pool.query('select * from letters where to_key is null and not hidden_from order by created_at limit 50'); return r.rows.map(rowToLetter); },
    async claimLetter(id, k, name) { return (await pool.query('update letters set to_key=$2 where id=$1 and to_key is null', [id, k])).rowCount === 1; },
    async lettersOpening(a, b) { const r = await pool.query('select * from letters where open_at > $1 and open_at <= $2 and open_at > created_at', [new Date(a), new Date(b)]); return r.rows.map(rowToLetter); },
    async countLetters(k, kind, since, to) { const r = await pool.query("select count(*)::int as n from letters where from_key=$1 and created_at > $2 and ($3 = 'all' or kind=$3) and ($4::text is null or to_key=$4)", [k, new Date(since), kind, to || null]); return r.rows[0].n; },
    // letters in someone's own inbox (kind 'box') stay until they delete them; the rest go after a while
    async purgeLetters(d) { await pool.query("delete from letters where (kind <> 'box' or hidden_to) and created_at < now() - ($1 || ' days')::interval", [String(d)]); await pool.query('delete from blocks where until_at < now()'); },
    async listBlocks() { const r = await pool.query('select * from blocks'); return r.rows.map(x => ({ owner: x.owner, target: x.target, id: x.id, name: x.name, at: new Date(x.created_at).getTime(), until: x.until_at ? new Date(x.until_at).getTime() : null })); },
    async addBlock(b) { await pool.query('insert into blocks (owner, target, id, name, until_at) values ($1,$2,$3,$4,$5) on conflict (owner, target) do update set until_at=excluded.until_at, name=excluded.name', [b.owner, b.target, b.id, b.name, b.until ? new Date(b.until) : null]); },
    async removeBlock(owner, target) { await pool.query('delete from blocks where owner=$1 and target=$2', [owner, target]); },
    async listDays() { return (await pool.query('select key, n, last from days_seen')).rows; },
    async saveDay(key, n, last) { await pool.query('insert into days_seen (key, n, last) values ($1,$2,$3) on conflict (key) do update set n=excluded.n, last=excluded.last', [key, n, last]); },
    async addFeedback(f) { await pool.query('insert into feedback (id, name, body) values ($1,$2,$3)', [f.id, f.name, f.body]); },
    async listFeedback() { const r = await pool.query('select id, name, body, created_at from feedback order by created_at desc limit 50'); return r.rows.map(x => ({ id: x.id, name: x.name, body: x.body, at: new Date(x.created_at).getTime() })); },
    async deleteFeedback(id) { await pool.query('delete from feedback where id=$1', [id]); },
    // account recovery and deletion
    async setRecovery(id, hash) { await pool.query('update users set recovery_hash=$2 where id=$1', [id, hash]); },
    async getRecovery(id) { const r = await pool.query('select recovery_hash from users where id=$1', [id]); return r.rows[0] ? r.rows[0].recovery_hash : null; },
    async setPassword(id, hash) { await pool.query('update users set password_hash=$2 where id=$1', [id, hash]); },
    async deleteUser(id) {
      const k = 'u:' + id;
      for (const q of ['delete from friends where user_a=$1 or user_b=$1', 'delete from dm_messages where from_id=$1 or to_id=$1', 'delete from friend_labels where owner=$1 or friend=$1', 'delete from dm_cleared where owner=$1 or friend=$1',
        'delete from meet_actions where from_id=$1 or to_id=$1', 'delete from meet_profiles where user_id=$1']) await pool.query(q, [id]);
      await pool.query('delete from chithi_audio where id in (select id from chithi where author=$1 or author=$2)', [k, 'founder:' + k]);
      await pool.query('delete from chithi where author=$1 or author=$2', [k, 'founder:' + k]);
      for (const q of ['delete from letters where from_key=$1 or to_key=$1', 'delete from blocks where owner=$1', 'delete from days_seen where key=$1', 'delete from vibes where key=$1']) await pool.query(q, [k]);
      await pool.query('delete from users where id=$1', [id]);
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
      if (r.rowCount) await pool.query('delete from chithi_audio where id=$1', [id]);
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
      await pool.query(`delete from chithi_audio where created_at < now() - ($1 || ' hours')::interval`, [String(hours)]);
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
  let social = { friends: [], dms: [], labels: {}, modes: {}, cleared: {} };
  const statsFile = path.join(dir, 'stats.json');
  let stats = { visitors: [], matches: 0, chat_ms: 0, chats_ended: 0 };
  const chithiFile = path.join(dir, 'chithi.json');
  const vibesFile = path.join(dir, 'vibes.json');
  let vibesObj = {};
  try { if (fs.existsSync(vibesFile)) vibesObj = JSON.parse(fs.readFileSync(vibesFile, 'utf8')) || {}; } catch { vibesObj = {}; }
  let chithis = [];
  const plusFile = path.join(dir, 'letters.json');
  let plus = { letters: [], blocks: [], days: {}, feedback: [], audio: {} };
  try { if (fs.existsSync(plusFile)) plus = { ...plus, ...JSON.parse(fs.readFileSync(plusFile, 'utf8')) }; } catch { /* start fresh */ }
  const savePlus = () => write(plusFile, plus);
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
      if (fs.existsSync(socialFile)) social = { labels: {}, modes: {}, cleared: {}, ...JSON.parse(fs.readFileSync(socialFile, 'utf8')) };
      if (fs.existsSync(chithiFile)) chithis = JSON.parse(fs.readFileSync(chithiFile, 'utf8'));
      if (fs.existsSync(statsFile)) stats = { visitors: [], matches: 0, ...JSON.parse(fs.readFileSync(statsFile, 'utf8')) };
    },
    async getStats() { return { visitors: stats.visitors.length, matches: stats.matches, chat_ms: stats.chat_ms || 0, chats_ended: stats.chats_ended || 0, visits: stats.visits || 0 }; },
    async addVisitor(hash) {
      if (stats.visitors.includes(hash)) return false;
      stats.visitors.push(hash); write(statsFile, stats); return true;
    },
    async incStat(key, n) { if (['matches', 'chat_ms', 'chats_ended', 'visits'].includes(key)) { stats[key] = (stats[key] || 0) + n; write(statsFile, stats); } },
    async addFriend(a, b) { const k = pairKey(a, b); if (!social.friends.includes(k)) { social.friends.push(k); saveSocial(); } },
    async removeFriend(a, b) {
      const k = pairKey(a, b);
      social.friends = social.friends.filter(x => x !== k);
      social.dms = social.dms.filter(m => !inPair(m, a, b));
      for (const k2 of [`${a}>${b}`, `${b}>${a}`]) { delete social.labels[k2]; delete social.cleared[k2]; }
      delete social.modes[k];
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
        const since = social.cleared[`${uid}>${other.id}`] || '', msgs = social.dms.filter(m => inPair(m, uid, other.id) && m.at > since);
        const last = msgs[msgs.length - 1];
        out.push({ id: other.id, username: other.username, avatar: other.avatar, gender: other.gender || null, label: social.labels[`${uid}>${other.id}`] || 'friend', lastAt: last ? last.at : null, lastBody: last ? (last.extra && last.extra.vanish ? '' : last.body) : null, lastFrom: last ? last.from : null, mode: social.modes[k] || 'keep' });
      }
      return out.sort((p, q) => String(q.lastAt || '').localeCompare(String(p.lastAt || '')) || p.username.localeCompare(q.username));
    },
    async setFriendLabel(owner, friend, label) { social.labels[`${owner}>${friend}`] = label; saveSocial(); },
    async saveDm(m) { const row = { ...m, at: new Date().toISOString() }; social.dms.push(row); saveSocial(); return row; },
    async listDm(a, b, before, limit) {
      const since = social.cleared[`${a}>${b}`] || '';
      const msgs = social.dms.filter(m => inPair(m, a, b) && m.at > since && (!before || m.at < new Date(before).toISOString()));
      return msgs.slice(-limit).map(m => ({ extra: {}, ...m }));
    },
    async editDm(id, fromId, body) { const m = social.dms.find(x => x.id === id && x.from === fromId); if (!m) return false; m.body = body; m.extra = { ...m.extra, edited: true }; saveSocial(); return true; },
    async reactDm(id, a, b, uid, what) { const m = social.dms.find(x => x.id === id && inPair(x, a, b)); if (!m) return; m.extra = { ...m.extra, r: { ...(m.extra && m.extra.r), [uid]: what } }; saveSocial(); },
    async clearDm(a, b) { social.dms = social.dms.filter(m => !inPair(m, a, b)); saveSocial(); },
    async clearDmFor(owner, friend) { social.cleared[`${owner}>${friend}`] = new Date().toISOString(); saveSocial(); },
    async dropVanished(from, to) { const n = social.dms.length; social.dms = social.dms.filter(m => !(m.from === from && m.to === to && m.extra && m.extra.vanish)); if (social.dms.length !== n) saveSocial(); },
    async purgeVanish(hours) { const t = new Date(Date.now() - hours * 3600e3).toISOString(); social.dms = social.dms.filter(m => !(m.extra && m.extra.vanish && m.at < t)); saveSocial(); },
    async friendMode(a, b) { const k = pairKey(a, b); return social.friends.includes(k) ? social.modes[k] || 'keep' : null; },
    async setFriendMode(a, b, mode) { social.modes[pairKey(a, b)] = mode; saveSocial(); },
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
    async findUserByGoogle(sub) { return rowToUser(users.find(u => u.googleSub === sub)); },
    async setRole(id, role) { const u = users.find(x => x.id === id); if (u) { u.role = role; save(); } },
    async setBox(id, b) { const u = users.find(x => x.id === id); if (!u) return null; u.boxOpen = b.open; u.boxClean = b.clean; u.chatOpen = b.chat; save(); return rowToUser(u); },
    async countBox(k) { return plus.letters.filter(l => l.to === k && l.kind === 'box').length; },
    async createUser({ username, passwordHash, avatar, googleSub, role }) {
      if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
        const err = new Error('taken'); err.code = 'taken'; throw err;
      }
      const u = { id: nextId++, username, passwordHash, avatar, googleSub: googleSub || null, role: role || null, gender: null, purpose: null, matchWith: null, interests: [], createdAt: new Date().toISOString() };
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
    async addChithiAudio(id, mime, data) { plus.audio[id] = { mime, b64: data.toString('base64') }; savePlus(); },
    async getChithiAudio(id) { const a = plus.audio[id]; return a ? { mime: a.mime, data: Buffer.from(a.b64, 'base64') } : null; },
    async deleteChithiAny(id) { const n = chithis.length; chithis = chithis.filter(c => c.id !== id); write(chithiFile, chithis); delete plus.audio[id]; savePlus(); return chithis.length < n; },
    async addLetter(l) { plus.letters.unshift({ ...l }); savePlus(); },
    async listLetters(k, before) { return plus.letters.filter(l => ((l.to === k && !l.hiddenTo) || (l.from === k && !l.hiddenFrom)) && (!before || l.at < before)).slice(0, 200); },
    async adoptGuest(from, to) {
      let n = 0;
      for (const l of plus.letters) { if (l.from === from && l.to !== to) { l.from = to; n++; } else if (l.to === from && l.from !== to) { l.to = to; n++; } }
      for (const c of chithis) if (c.author === from) c.author = to;
      if (n) savePlus(); write(chithiFile, chithis); return n;
    },
    async setLetterExtra(id, extra) { const l = plus.letters.find(x => x.id === id); if (l) { l.extra = extra; savePlus(); } },
    async unreadLetters(k) { return plus.letters.filter(l => l.to === k && !l.hiddenTo && !l.readAt && l.openAt <= Date.now()).map(l => l.from); },
    async getLetter(id) { return plus.letters.find(l => l.id === id) || null; },
    async readLetter(id, k) { const l = plus.letters.find(x => x.id === id && x.to === k); if (l && !l.readAt) { l.readAt = Date.now(); savePlus(); } },
    async deleteLetter(id, k) { const l = plus.letters.find(x => x.id === id && (x.to === k || x.from === k)); if (!l) return false; if (l.to === k) l.hiddenTo = true; if (l.from === k) l.hiddenFrom = true; plus.letters = plus.letters.filter(x => !(x.hiddenFrom && (x.hiddenTo || !x.to))); savePlus(); return true; },
    async lettersLooking() { return plus.letters.filter(l => !l.to && !l.hiddenFrom).reverse(); },
    async claimLetter(id, k) { const l = plus.letters.find(x => x.id === id && !x.to); if (!l) return false; l.to = k; savePlus(); return true; },
    async lettersOpening(a, b) { return plus.letters.filter(l => l.openAt > a && l.openAt <= b && l.openAt > l.at); },
    async countLetters(k, kind, since, to) { return plus.letters.filter(l => l.from === k && l.at > since && (kind === 'all' || l.kind === kind) && (!to || l.to === to)).length; },
    async purgeLetters(d) { const cut = Date.now() - d * 86400000; plus.letters = plus.letters.filter(l => l.at > cut || (l.kind === 'box' && !l.hiddenTo)); plus.blocks = plus.blocks.filter(b => !b.until || b.until > Date.now()); savePlus(); },
    async listBlocks() { return plus.blocks; },
    async addBlock(b) { plus.blocks = plus.blocks.filter(x => !(x.owner === b.owner && x.target === b.target)); plus.blocks.push(b); savePlus(); },
    async removeBlock(owner, target) { plus.blocks = plus.blocks.filter(b => !(b.owner === owner && b.target === target)); savePlus(); },
    async listDays() { return Object.entries(plus.days).map(([key, d]) => ({ key, ...d })); },
    async saveDay(key, n, last) { plus.days[key] = { n, last }; savePlus(); },
    async addFeedback(f) { plus.feedback.unshift({ ...f, at: Date.now() }); savePlus(); },
    async listFeedback() { return plus.feedback.slice(0, 50); },
    async deleteFeedback(id) { plus.feedback = plus.feedback.filter(f => f.id !== id); savePlus(); },
    async setRecovery(id, hash) { const u = users.find(x => x.id === id); if (u) { u.recoveryHash = hash; save(); } },
    async getRecovery(id) { const u = users.find(x => x.id === id); return u ? u.recoveryHash || null : null; },
    async setPassword(id, hash) { const u = users.find(x => x.id === id); if (u) { u.passwordHash = hash; save(); } },
    async deleteUser(id) {
      const k = 'u:' + id;
      users = users.filter(x => x.id !== id); save();
      social.friends = social.friends.filter(p => !p.split(':').map(Number).includes(id));
      social.dms = social.dms.filter(m => m.from !== id && m.to !== id);
      for (const l of Object.keys(social.labels)) if (l.split('>').map(Number).includes(id)) delete social.labels[l];
      if (social.meet) delete social.meet[id];
      for (const a of Object.keys(social.meetActs || {})) if (a.split('>').map(Number).includes(id)) delete social.meetActs[a];
      saveSocial();
      chithis = chithis.filter(c => c.author.replace(/^founder:/, '') !== k); write(chithiFile, chithis);
      plus.letters = plus.letters.filter(l => l.from !== k && l.to !== k); plus.blocks = plus.blocks.filter(b => b.owner !== k); delete plus.days[k]; savePlus();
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
