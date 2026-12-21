// Ochena Meet: a dating section with two separate tracks.
//   suvro: serious and respectful (friendship, relationship, marriage). Clean words only.
//   lal:   short-term, flirty chat and meetups between consenting adults.
// People in one track never see the other. Matches become friends (label "meet"),
// so they chat in the saved friend chat, where "Let's meet" proposals are sent.
'use strict';

const TRACKS = ['suvro', 'lal'];
const LOOKING = { suvro: ['friendship', 'relationship', 'marriage'], lal: ['chat', 'short-term', 'meet-soon'] };
const PASSIONS = ['engineering', 'medical', 'art', 'literature', 'philosophy', 'psychology', 'office', 'student'];
const RELATED = [['literature', 'philosophy'], ['psychology', 'medical'], ['engineering', 'art'], ['psychology', 'philosophy'], ['office', 'engineering']];
const INTERESTS = ['books', 'movies', 'music', 'travel', 'food', 'cooking', 'fitness', 'cricket', 'football', 'photography', 'poetry', 'tech',
  'startups', 'gaming', 'anime', 'nature', 'art', 'history', 'science', 'fashion', 'coffee', 'tea', 'theatre', 'volunteering'];
const PROMPTS = [
  'A perfect weekend for me is', 'The way to win me over is', 'I geek out on', 'My most controversial opinion is',
  'A book or film that changed me', "I'm looking for someone who", 'Two truths and a lie', 'The best conversation I had was about',
  'My simple pleasures', 'We will get along if',
];
const EDU = ['ssc', 'hsc', 'diploma', 'bachelor', 'masters', 'phd', 'other'];
const RELIGION = ['islam', 'hinduism', 'buddhism', 'christianity', 'spiritual', 'none', 'other', 'private'];
const HABIT = ['no', 'sometimes', 'yes'];
const LANGS = ['bangla', 'english', 'hindi', 'urdu', 'chinese', 'other'];
const REPORT_HIDE = 3;               // reports from different people before a profile is hidden
const TRACK_SWITCH_MS = 7 * 86400000; // one switch between Suvro and Lal a week

const str = (v, min, max) => {
  if (typeof v !== 'string') return null;
  const t = v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').replace(/[ \t]+/g, ' ').trim();
  return t.length >= min && t.length <= max ? t : null;
};
const pick = (v, list) => (list.includes(v) ? v : null);
const picks = (v, list, max) => (Array.isArray(v) ? [...new Set(v.filter(x => list.includes(x)))].slice(0, max) : []);
const int = (v, a, b) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= a && n <= b ? n : null; };

module.exports = function setupMeet({ db, emitToUser, cleanTalk }) {
  const reportsOn = new Map(); // userId -> Set(reporter ids)

  // Check and tidy a profile. Returns { profile } or { error }.
  function cleanProfile(d, track) {
    const e = m => ({ error: m });
    const name = str(d.name, 2, 24); if (!name) return e('Add your first name (2 to 24 letters).');
    const age = int(d.age, 18, 80); if (!age) return e('Ochena Meet is for adults 18 and over.');
    const gender = pick(d.gender, ['male', 'female', 'other']); if (!gender) return e('Choose your gender.');
    const interestedIn = pick(d.interestedIn, ['men', 'women', 'everyone']); if (!interestedIn) return e('Choose who you want to meet.');
    const city = str(d.city, 2, 30); if (!city) return e('Add your city.');
    const passions = picks(d.passions, PASSIONS, 2); if (!passions.length) return e('Pick what your passion or profession aligns with.');
    const passionAnswers = {};
    for (const p of passions) {
      const a = Array.isArray(d.passionAnswers && d.passionAnswers[p]) ? d.passionAnswers[p] : [];
      const a1 = str(a[0], 15, 160), a2 = str(a[1], 15, 160);
      if (!a1 || !a2) return e('Answer both questions about your passion, in a sentence or two each.');
      passionAnswers[p] = [a1, a2];
    }
    const about = str(d.about, 40, 500); if (!about) return e('Write a few lines about yourself (at least 40 characters).');
    const prompts = (Array.isArray(d.prompts) ? d.prompts : []).map(x => ({ q: pick(x && x.q, PROMPTS), a: str(x && x.a, 5, 200) }))
      .filter(x => x.q && x.a).slice(0, 3);
    if (prompts.length < 2) return e('Answer at least 2 prompts.');
    const lookingFor = pick(d.lookingFor, LOOKING[track]); if (!lookingFor) return e('Choose what you are looking for.');
    let ageMin = int(d.ageMin, 18, 80) || 18, ageMax = int(d.ageMax, 18, 80) || 80;
    if (ageMin > ageMax) [ageMin, ageMax] = [ageMax, ageMin];
    const photos = (Array.isArray(d.photos) ? d.photos : []).filter(x => typeof x === 'string' && /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x) && x.length <= 180000).slice(0, 4);
    const profile = {
      name, age, gender, interestedIn, city, passions, passionAnswers, about, prompts, lookingFor, ageMin, ageMax, photos,
      heightCm: int(d.heightCm, 120, 230), work: str(d.work, 2, 40), education: pick(d.education, EDU),
      religion: pick(d.religion, RELIGION), smoking: pick(d.smoking, HABIT), drinking: pick(d.drinking, HABIT),
      languages: picks(d.languages, LANGS, 4), interests: picks(d.interests, INTERESTS, 8),
      sameCityOnly: !!d.sameCityOnly, paused: !!d.paused,
    };
    if (track === 'suvro') {
      const texts = [about, ...prompts.map(x => x.a), ...Object.values(passionAnswers).flat(), name, profile.work || ''];
      if (texts.some(t => cleanTalk(t) !== t)) return e('The Suvro zone is for clean words only. Please rephrase.');
    }
    return { profile };
  }

  const wants = (a, b) => a.interestedIn === 'everyone' || (a.interestedIn === 'men' && b.gender === 'male') || (a.interestedIn === 'women' && b.gender === 'female');
  const fits = (a, b) => wants(a, b) && wants(b, a) && b.age >= a.ageMin && b.age <= a.ageMax && a.age >= b.ageMin && a.age <= b.ageMax
    && (!a.sameCityOnly || a.city.toLowerCase() === b.city.toLowerCase()) && (!b.sameCityOnly || a.city.toLowerCase() === b.city.toLowerCase());

  // How well two people fit, 0 to 99
  function score(a, b) {
    let s = 0;
    const same = a.passions.filter(p => b.passions.includes(p)).length;
    const related = a.passions.some(p => b.passions.some(q => RELATED.some(([x, y]) => (x === p && y === q) || (y === p && x === q))));
    s += Math.min(25, same * 20 + (related ? 10 : 0));
    s += Math.min(20, a.interests.filter(i => b.interests.includes(i)).length * 5);
    if (a.lookingFor === b.lookingFor) s += 15;
    if (a.city.toLowerCase() === b.city.toLowerCase()) s += 12;
    s += Math.max(0, 10 - Math.abs(a.age - b.age) * 1.5);
    if (a.smoking && a.smoking === b.smoking) s += 3;
    if (a.drinking && a.drinking === b.drinking) s += 3;
    if (a.religion && b.religion && !['private', 'other'].includes(a.religion) && a.religion === b.religion) s += 5;
    if (a.education && a.education === b.education) s += 2;
    if (a.languages.some(l => b.languages.includes(l))) s += 3;
    if (b.photos.length) s += 2;
    if (Date.now() - (b.updatedAt || 0) < 3 * 86400000) s += 2;
    return Math.max(1, Math.min(99, Math.round(s)));
  }
  const PASSION_LABEL = { engineering: 'Engineering', medical: 'Medical', art: 'Art', literature: 'Literature', philosophy: 'Philosophy', psychology: 'Psychology', office: '9–5 office', student: 'Student doing chill' };
  const card = (p, me, full) => ({
    id: p.userId, name: p.name, age: p.age, gender: p.gender, city: p.city, heightCm: p.heightCm, work: p.work, education: p.education,
    passions: p.passions, passionAnswers: p.passionAnswers, about: p.about, prompts: p.prompts, lookingFor: p.lookingFor,
    religion: p.religion === 'private' ? null : p.religion, smoking: p.smoking, drinking: p.drinking, languages: p.languages, interests: p.interests,
    photos: full ? p.photos : p.photos.slice(0, 4), score: me ? score(me, p) : null,
    common: me ? p.passions.filter(x => me.passions.includes(x)).map(x => PASSION_LABEL[x]).concat(p.interests.filter(x => me.interests.includes(x))) : [],
  });

  async function matchesOf(uid) {
    const mine = (await db.meetActionsFrom(uid)).filter(x => x.kind === 'like').map(x => x.to);
    const theirs = new Set(await db.meetLikesTo(uid));
    return mine.filter(id => theirs.has(id));
  }

  function attach(socket, u) {
    const ack = (fn, v) => { if (typeof fn === 'function') fn(v); };
    const needAccount = fn => { if (!u.userId) { ack(fn, { ok: false, reason: 'account' }); return true; } return false; };

    socket.on('meet-me', async (_d, fn) => {
      if (needAccount(fn)) return;
      try { ack(fn, { ok: true, profile: await db.getMeetProfile(u.userId) }); } catch (e) { console.error('[meet]', e.message); ack(fn, { ok: false }); }
    });

    socket.on('meet-save', async (d = {}, fn) => {
      if (needAccount(fn)) return;
      try {
        const track = pick(d.track, TRACKS);
        if (!track) return ack(fn, { ok: false, error: 'Choose Suvro or Lal.' });
        if (track === 'lal' && !d.adultOk) return ack(fn, { ok: false, error: 'Lal is for adults 18+ only. Confirm to continue.' });
        const old = await db.getMeetProfile(u.userId);
        if (old && old.track !== track && Date.now() - (old.switchedAt || 0) < TRACK_SWITCH_MS) return ack(fn, { ok: false, error: 'You can switch between Suvro and Lal once a week.' });
        const r = cleanProfile(d.profile || {}, track);
        if (r.error) return ack(fn, { ok: false, error: r.error });
        r.profile.switchedAt = old && old.track !== track ? Date.now() : (old && old.switchedAt) || 0;
        r.profile.hidden = old ? !!old.hidden : false;
        await db.saveMeetProfile(u.userId, track, r.profile);
        ack(fn, { ok: true, profile: { ...r.profile, track } });
      } catch (e) { console.error('[meet]', e.message); ack(fn, { ok: false, error: 'Could not save. Try again.' }); }
    });

    socket.on('meet-delete', async (_d, fn) => {
      if (needAccount(fn)) return;
      await db.deleteMeetProfile(u.userId).catch(() => {});
      ack(fn, { ok: true });
    });

    // Unlimited discovery: everyone who fits, best first, 20 at a time
    socket.on('meet-deck', async (d = {}, fn) => {
      if (needAccount(fn)) return;
      try {
        const me = await db.getMeetProfile(u.userId);
        if (!me) return ack(fn, { ok: false, reason: 'no-profile' });
        if (me.paused) return ack(fn, { ok: true, people: [], paused: true });
        const acted = new Set((await db.meetActionsFrom(u.userId)).map(x => x.to));
        const skip = new Set((Array.isArray(d.skip) ? d.skip : []).map(Number));
        const likedMe = new Set(await db.meetLikesTo(u.userId));
        const all = await db.listMeetProfiles(me.track);
        const people = all
          .filter(p => p.userId !== u.userId && !acted.has(p.userId) && !skip.has(p.userId) && !p.hidden && !p.paused && fits(me, p))
          .map(p => ({ ...card(p, me), likedYou: likedMe.has(p.userId) }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 20);
        ack(fn, { ok: true, people, track: me.track });
      } catch (e) { console.error('[meet]', e.message); ack(fn, { ok: false }); }
    });

    socket.on('meet-act', async (d = {}, fn) => {
      if (needAccount(fn)) return;
      try {
        const to = Number(d.id), kind = pick(d.kind, ['like', 'pass']);
        if (!to || !kind || to === u.userId) return ack(fn, { ok: false });
        const me = await db.getMeetProfile(u.userId), them = await db.getMeetProfile(to);
        if (!me || !them || me.track !== them.track) return ack(fn, { ok: false });
        await db.setMeetAction(u.userId, to, kind);
        if (kind === 'like' && (await db.meetLikesTo(u.userId)).includes(to)) {
          await db.addFriend(u.userId, to);
          await db.setFriendLabel(u.userId, to, 'meet').catch(() => {});
          await db.setFriendLabel(to, u.userId, 'meet').catch(() => {});
          const meCard = card({ ...me, userId: u.userId }, them), themCard = card({ ...them, userId: to }, me);
          emitToUser(to, 'meet-match', { person: meCard });
          emitToUser(to, 'friend-added', { friend: { id: u.userId, username: u.name, avatar: u.avatar, gender: me.gender, online: true, label: 'meet' } });
          emitToUser(u.userId, 'friend-added', { friend: { id: to, username: them.name, avatar: 0, gender: them.gender, online: false, label: 'meet' } });
          return ack(fn, { ok: true, match: true, person: themCard });
        }
        ack(fn, { ok: true, match: false });
      } catch (e) { console.error('[meet]', e.message); ack(fn, { ok: false }); }
    });

    socket.on('meet-matches', async (_d, fn) => {
      if (needAccount(fn)) return;
      try {
        const me = await db.getMeetProfile(u.userId);
        const ids = await matchesOf(u.userId);
        const out = [];
        for (const id of ids) {
          if (!(await db.areFriends(u.userId, id))) continue; // unmatched
          const p = await db.getMeetProfile(id);
          if (p) out.push(card({ ...p, userId: id }, me));
        }
        ack(fn, { ok: true, people: out });
      } catch (e) { console.error('[meet]', e.message); ack(fn, { ok: false, people: [] }); }
    });

    socket.on('meet-report', async (d = {}, fn) => {
      if (needAccount(fn)) return;
      const to = Number(d.id);
      if (!to || to === u.userId) return ack(fn, { ok: false });
      await db.setMeetAction(u.userId, to, 'pass').catch(() => {});
      if (!reportsOn.has(to)) reportsOn.set(to, new Set());
      const set = reportsOn.get(to); set.add(u.userId);
      if (set.size >= REPORT_HIDE) {
        const p = await db.getMeetProfile(to);
        if (p) { const { track, updatedAt, ...rest } = p; await db.saveMeetProfile(to, track, { ...rest, hidden: true }); }
      }
      ack(fn, { ok: true });
    });

    // "Let's meet": a proposal sent into the saved chat as a card
    socket.on('meet-propose', async (d = {}, fn) => {
      if (needAccount(fn)) return;
      try {
        const to = Number(d.to);
        if (!to || !(await db.areFriends(u.userId, to)) || !(await matchesOf(u.userId)).includes(to)) return ack(fn, { ok: false, error: 'You can only propose to a match.' });
        const place = str(d.place, 3, 80), when = str(d.when, 3, 40), note = str(d.note || '', 0, 200) || '';
        if (!place || !when) return ack(fn, { ok: false, error: 'Add a public place and a time.' });
        const kind = pick(d.kind, ['coffee', 'walk', 'food', 'event', 'call']) || 'coffee';
        const body = '[[meet]]' + JSON.stringify({ kind, place, when, note });
        const msg = await db.saveDm({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), from: u.userId, to, body });
        emitToUser(to, 'dm', { msg });
        emitToUser(u.userId, 'dm', { msg });
        ack(fn, { ok: true, msg });
      } catch (e) { console.error('[meet]', e.message); ack(fn, { ok: false, error: 'Could not send. Try again.' }); }
    });
  }

  return { attach, PROMPTS };
};
