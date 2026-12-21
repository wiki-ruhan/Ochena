// Ochena Meet: dating profiles, unlimited Discover, matches and "Let's meet".
// Two sides that never see each other: Suvro (serious) and Lal (short-term, 18+).
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;

  const PASSION_LABEL = { engineering: 'Engineering', medical: 'Medical', art: 'Art', literature: 'Literature', philosophy: 'Philosophy', psychology: 'Psychology', office: '9–5 office', student: 'Student doing chill' };
  const PASSION_Q = {
    engineering: ['What do you love building or fixing most?', 'One problem you would like to solve with technology?'],
    medical: ['What moment or person brought you to medicine?', 'One thing a patient taught you?'],
    art: ['What is your medium: drawing, photos, music, design…?', 'Which artist or work moved you the most?'],
    literature: ['The book you keep coming back to?', 'Which character feels like you, and why?'],
    philosophy: ['A question that keeps you up at night?', 'A thinker or idea you disagree with?'],
    psychology: ['What human behaviour makes you most curious?', 'The biggest thing you have learned about yourself?'],
    office: ['What keeps you yourself outside work?', 'What does a perfect day off look like?'],
    student: ['What are you studying, and what part do you actually enjoy?', 'The most fun thing you learned outside class?'],
  };
  const PROMPTS = ['A perfect weekend for me is', 'The way to win me over is', 'I geek out on', 'My most controversial opinion is',
    'A book or film that changed me', "I'm looking for someone who", 'Two truths and a lie', 'The best conversation I had was about',
    'My simple pleasures', 'We will get along if'];
  const INTERESTS = ['books', 'movies', 'music', 'travel', 'food', 'cooking', 'fitness', 'cricket', 'football', 'photography', 'poetry', 'tech',
    'startups', 'gaming', 'anime', 'nature', 'art', 'history', 'science', 'fashion', 'coffee', 'tea', 'theatre', 'volunteering'];
  const LOOKING = {
    suvro: { friendship: 'Friendship', relationship: 'A serious relationship', marriage: 'Marriage' },
    lal: { chat: 'Flirty chat', 'short-term': 'Something short-term', 'meet-soon': 'Meet up soon' },
  };
  const EDU = { ssc: 'SSC', hsc: 'HSC', diploma: 'Diploma', bachelor: "Bachelor's", masters: "Master's", phd: 'PhD', other: 'Other' };
  const TRACK_NAME = { suvro: 'Suvro', lal: 'Lal' };

  let me = null;              // my saved profile (with track)
  let draftTrack = null;      // the side picked on the choose screen
  let deck = [], seen = [], matches = [], tab = 'discover';
  let photos = [], passions = [], interests = [];
  let proposeTo = null, proposeKind = 'coffee';
  let newMatches = 0;

  const show = id => ['meetLocked', 'meetChoose', 'meetDiscover', 'meetMatches', 'meetForm'].forEach(x => { $(x).hidden = x !== id; });
  function setTrackChip() {
    const c = $('meetTrackChip');
    c.hidden = !me; if (!me) return;
    c.textContent = TRACK_NAME[me.track]; c.className = 'meet-chip ' + me.track;
    $('meet').dataset.track = me.track;
  }

  // ---------- open ----------
  function openMeet() {
    $('meetTabs').hidden = true; $('meetTrackChip').hidden = true;
    if (!OC.account) { show('meetLocked'); return; }
    socket.emit('meet-me', null, r => {
      if (!r || !r.ok) { show('meetLocked'); return; }
      me = r.profile;
      setTrackChip();
      if (!me) { chooseTrack(); return; }
      $('meetTabs').hidden = false;
      setTab(tab === 'profile' && me ? 'profile' : tab);
    });
  }
  OC.openMeet = openMeet;
  $('meetLogin').onclick = () => {
    OC.go('home');
    setTimeout(() => { const t = document.querySelector('[data-tab=login]'); if (t) { t.click(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, 200);
  };

  // ---------- choose a side ----------
  function chooseTrack(current) {
    show('meetChoose');
    draftTrack = current || null;
    document.querySelectorAll('.track-card').forEach(b => b.setAttribute('aria-checked', String(b.dataset.track === draftTrack)));
    $('meetAdultRow').hidden = draftTrack !== 'lal';
    $('meetChooseGo').disabled = !draftTrack;
  }
  document.querySelectorAll('.track-card').forEach(b => {
    b.onclick = () => {
      draftTrack = b.dataset.track;
      document.querySelectorAll('.track-card').forEach(x => x.setAttribute('aria-checked', String(x === b)));
      $('meetAdultRow').hidden = draftTrack !== 'lal';
      $('meetChooseGo').disabled = draftTrack === 'lal' && !$('meetAdult').checked;
      OC.buzz(10);
    };
  });
  $('meetAdult').onchange = () => { $('meetChooseGo').disabled = !$('meetAdult').checked; };
  $('meetChooseGo').onclick = () => { $('meetTabs').hidden = true; fillForm(me && me.track === draftTrack ? me : null); show('meetForm'); window.scrollTo({ top: 0 }); };

  // ---------- tabs ----------
  function setTab(t) {
    tab = t;
    $('meetTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)));
    if (t === 'discover') { show('meetDiscover'); loadDeck(); }
    else if (t === 'matches') { show('meetMatches'); loadMatches(); newMatches = 0; badge(); }
    else { draftTrack = me.track; fillForm(me); show('meetForm'); }
  }
  $('meetTabs').querySelectorAll('button').forEach(b => { b.onclick = () => setTab(b.dataset.t); });
  function badge() { const b = $('meetMatchBadge'); b.hidden = !newMatches; b.textContent = String(newMatches); }

  // ---------- discover (unlimited) ----------
  function loadDeck() {
    $('meetCardBox').innerHTML = '<div class="meet-card skeleton" aria-hidden="true"></div>';
    $('meetActs').hidden = true; $('meetEmpty').hidden = true;
    socket.emit('meet-deck', { skip: seen.slice(-200) }, r => {
      deck = (r && r.people) || [];
      if (r && r.paused) { $('meetCardBox').innerHTML = ''; empty('Your profile is paused. Turn it back on in My profile to see people.'); return; }
      renderTop();
    });
  }
  function empty(t) { $('meetEmpty').textContent = t; $('meetEmpty').hidden = false; $('meetActs').hidden = true; }
  function renderTop() {
    const box = $('meetCardBox'); box.innerHTML = '';
    const p = deck[0];
    if (!p) { empty(`You've seen everyone on ${TRACK_NAME[me.track]} who fits your settings. New people join every day; check back soon, or widen your age range.`); return; }
    $('meetEmpty').hidden = true; $('meetActs').hidden = false;
    box.appendChild(profileCard(p, true));
  }
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  // A full profile, in the usual dating-app order: photos, name, facts, about, prompts, passion answers, interests
  function profileCard(p, live) {
    const c = el('article', 'meet-card');
    const ph = el('div', 'mc-photos');
    const list = p.photos && p.photos.length ? p.photos : [null];
    let i = 0;
    const img = el('div', 'mc-photo');
    const dots = el('div', 'mc-dots');
    const paint = () => {
      img.style.backgroundImage = list[i] ? `url("${list[i]}")` : '';
      img.classList.toggle('none', !list[i]);
      img.textContent = list[i] ? '' : (p.name || '?')[0].toUpperCase();
      dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
    };
    list.forEach(() => dots.appendChild(el('i')));
    if (list.length > 1) img.onclick = e => { const r = img.getBoundingClientRect(); i = (i + (e.clientX - r.left < r.width / 3 ? list.length - 1 : 1)) % list.length; paint(); };
    img.setAttribute('role', 'img'); img.setAttribute('aria-label', `Photo of ${p.name}`);
    ph.append(img, dots);
    if (p.score != null) ph.appendChild(el('span', 'mc-score', `${p.score}% match`));
    if (p.likedYou) ph.appendChild(el('span', 'mc-liked', 'Likes you'));
    const head = el('div', 'mc-head');
    head.appendChild(el('h3', null, `${p.name}, ${p.age}`));
    const facts = [p.city, p.heightCm ? `${p.heightCm} cm` : null, p.work, p.education ? EDU[p.education] : null].filter(Boolean);
    head.appendChild(el('p', 'mc-facts', facts.join(' · ')));
    const tags = el('div', 'mc-tags');
    const look = LOOKING[me ? me.track : 'suvro'][p.lookingFor] || LOOKING.lal[p.lookingFor] || LOOKING.suvro[p.lookingFor];
    if (look) tags.appendChild(el('span', 'tag hot', look));
    (p.passions || []).forEach(x => tags.appendChild(el('span', 'tag', PASSION_LABEL[x])));
    if (p.smoking) tags.appendChild(el('span', 'tag', p.smoking === 'no' ? "Doesn't smoke" : p.smoking === 'yes' ? 'Smokes' : 'Smokes sometimes'));
    if (p.drinking) tags.appendChild(el('span', 'tag', p.drinking === 'no' ? "Doesn't drink" : p.drinking === 'yes' ? 'Drinks' : 'Drinks socially'));
    if (p.religion) tags.appendChild(el('span', 'tag', p.religion[0].toUpperCase() + p.religion.slice(1)));
    head.appendChild(tags);
    c.append(ph, head);
    if (p.common && p.common.length) c.appendChild(el('p', 'mc-common', `In common: ${p.common.slice(0, 5).join(', ')}`));
    const sec = (title, body) => { const s = el('section', 'mc-sec'); s.appendChild(el('h4', null, title)); s.appendChild(el('p', null, body)); c.appendChild(s); };
    sec('About me', p.about);
    (p.prompts || []).forEach(x => sec(x.q, x.a));
    (p.passions || []).forEach(k => { const a = (p.passionAnswers || {})[k] || []; PASSION_Q[k].forEach((q, j) => { if (a[j]) sec(q, a[j]); }); });
    if (p.interests && p.interests.length) {
      const s = el('section', 'mc-sec'); s.appendChild(el('h4', null, 'Interests'));
      const t = el('div', 'mc-tags'); p.interests.forEach(x => t.appendChild(el('span', 'tag', x))); s.appendChild(t); c.appendChild(s);
    }
    if (live) {
      const rep = el('button', 'ch-act mc-report', 'Report or hide this person'); rep.type = 'button';
      rep.onclick = () => {
        if (!confirm(`Report ${p.name}? You won't see them again.`)) return;
        socket.emit('meet-report', { id: p.id }, () => { OC.toast('Thanks. We will look into it.'); next(); });
      };
      c.appendChild(rep);
    }
    paint();
    return c;
  }
  function next() { const p = deck.shift(); if (p) seen.push(p.id); if (!deck.length) loadDeck(); else renderTop(); window.scrollTo({ top: $('meet').offsetTop, behavior: 'smooth' }); }
  function act(kind) {
    const p = deck[0]; if (!p) return;
    const card = $('meetCardBox').firstElementChild;
    if (card) card.classList.add(kind === 'like' ? 'out-right' : 'out-left');
    OC.buzz(kind === 'like' ? 20 : 8);
    socket.emit('meet-act', { id: p.id, kind }, r => {
      if (r && r.match) showMatch(r.person);
      setTimeout(next, 220);
    });
  }
  $('meetLike').onclick = () => act('like');
  $('meetPass').onclick = () => act('pass');

  // ---------- matches ----------
  function loadMatches() {
    socket.emit('meet-matches', null, r => {
      matches = (r && r.people) || [];
      const box = $('meetMatchList'); box.innerHTML = '';
      $('meetMatchEmpty').hidden = matches.length > 0;
      matches.forEach(p => {
        const row = el('div', 'match-row');
        const face = el('span', 'match-face'); if (p.photos && p.photos[0]) face.style.backgroundImage = `url("${p.photos[0]}")`; else face.textContent = p.name[0];
        const txt = el('span', 'match-text'); txt.append(el('b', null, `${p.name}, ${p.age}`), el('small', null, [p.city, p.score ? `${p.score}% match` : null].filter(Boolean).join(' · ')));
        const chat = el('button', 'btn soft sm', 'Chat'); chat.type = 'button'; chat.onclick = () => openChat(p);
        const meet = el('button', 'btn primary sm', "Let's meet"); meet.type = 'button'; meet.onclick = () => openPropose(p);
        const view = el('button', 'match-view'); view.type = 'button'; view.append(face, txt); view.setAttribute('aria-label', `View ${p.name}'s profile`);
        view.onclick = () => { const s = el('div', 'match-profile'); s.appendChild(profileCard(p, false)); row.after(s); view.onclick = () => s.remove(); };
        row.append(view, chat, meet);
        box.appendChild(row);
      });
    });
  }
  function openChat(p) { if (OC.openChatWith) OC.openChatWith(p.id); else OC.go('friends'); }
  function showMatch(p) {
    const f = $('matchFaces'); f.innerHTML = '';
    const mine = el('span', 'match-face big'); if (me.photos && me.photos[0]) mine.style.backgroundImage = `url("${me.photos[0]}")`; else mine.textContent = me.name[0];
    const theirs = el('span', 'match-face big'); if (p.photos && p.photos[0]) theirs.style.backgroundImage = `url("${p.photos[0]}")`; else theirs.textContent = p.name[0];
    f.append(mine, theirs);
    $('matchSub').textContent = `You and ${p.name} liked each other. They're in your Matches and Friends now.`;
    $('matchChat').onclick = () => { $('meetMatchSheet').classList.remove('open'); openChat(p); };
    $('meetMatchSheet').classList.add('open');
    OC.playSound('match'); OC.buzz([40, 60, 40]);
  }
  $('matchLater').onclick = () => $('meetMatchSheet').classList.remove('open');
  socket.on('meet-match', ({ person }) => {
    newMatches++; badge();
    if ($('meet').classList.contains('active') && me) showMatch(person);
    else OC.toast(`New match on Ochena Meet: ${person.name}`);
  });

  // ---------- let's meet ----------
  function openPropose(p) {
    proposeTo = p;
    $('proposeSub').textContent = `Suggest a public place and a time to ${p.name}. They'll see it in your chat.`;
    $('proposeError').textContent = '';
    const d = new Date(Date.now() + 86400000); d.setMinutes(0, 0, 0); d.setHours(17);
    $('proposeWhen').value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    $('meetProposeSheet').classList.add('open');
  }
  OC.openPropose = id => { const p = matches.find(x => x.id === id); if (p) openPropose(p); else socket.emit('meet-matches', null, r => { matches = (r && r.people) || []; const q = matches.find(x => x.id === id); if (q) openPropose(q); }); };
  $('proposeKind').querySelectorAll('button').forEach(b => {
    b.onclick = () => { proposeKind = b.dataset.v; $('proposeKind').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
  });
  $('proposeCancel').onclick = () => $('meetProposeSheet').classList.remove('open');
  $('meetProposeForm').addEventListener('submit', e => {
    e.preventDefault();
    const w = $('proposeWhen').value;
    const when = w ? new Date(w).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
    socket.emit('meet-propose', { to: proposeTo.id, kind: proposeKind, place: $('proposePlace').value, when, note: $('proposeNote').value }, r => {
      if (!r || !r.ok) { $('proposeError').textContent = (r && r.error) || 'Could not send.'; return; }
      $('meetProposeSheet').classList.remove('open');
      OC.toast(`Sent to ${proposeTo.name}`);
      openChat(proposeTo);
    });
  });

  // ---------- my profile ----------
  INTERESTS.forEach(x => { const b = el('button', 'ichip', x); b.type = 'button'; b.dataset.i = x; b.setAttribute('aria-pressed', 'false'); $('mfInterests').appendChild(b); });
  $('mfInterests').addEventListener('click', e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    const on = interests.includes(b.dataset.i);
    if (!on && interests.length >= 8) { OC.toast('Up to 8 interests'); return; }
    interests = on ? interests.filter(x => x !== b.dataset.i) : [...interests, b.dataset.i];
    b.setAttribute('aria-pressed', String(!on));
  });
  $('mfPassions').addEventListener('click', e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    const k = b.dataset.p, on = passions.includes(k);
    if (!on && passions.length >= 2) { OC.toast('Pick up to 2'); return; }
    keepAnswers();
    passions = on ? passions.filter(x => x !== k) : [...passions, k];
    renderPassionQs();
  });
  let answers = {};
  function keepAnswers() { document.querySelectorAll('#mfPassionQs textarea').forEach(t => { (answers[t.dataset.p] = answers[t.dataset.p] || [])[+t.dataset.n] = t.value; }); }
  function renderPassionQs() {
    $('mfPassions').querySelectorAll('[data-p]').forEach(b => b.setAttribute('aria-pressed', String(passions.includes(b.dataset.p))));
    const box = $('mfPassionQs'); box.innerHTML = '';
    passions.forEach(k => {
      const g = el('div', 'passion-qs'); g.appendChild(el('span', 'mini-label', PASSION_LABEL[k]));
      PASSION_Q[k].forEach((q, n) => {
        const l = el('label', 'mini-field'); l.appendChild(el('span', null, q));
        const t = el('textarea', 'field'); t.rows = 2; t.maxLength = 160; t.dataset.p = k; t.dataset.n = n; t.value = (answers[k] || [])[n] || '';
        t.placeholder = 'A sentence or two';
        l.appendChild(t); g.appendChild(l);
      });
      box.appendChild(g);
    });
  }
  function renderPrompts(list) {
    const box = $('mfPrompts'); box.innerHTML = '';
    for (let n = 0; n < 3; n++) {
      const cur = list[n] || { q: PROMPTS[n], a: '' };
      const g = el('div', 'prompt-row');
      const s = el('select', 'field'); s.setAttribute('aria-label', `Prompt ${n + 1}`);
      PROMPTS.forEach(q => { const o = el('option', null, q); o.value = q; if (q === cur.q) o.selected = true; s.appendChild(o); });
      const t = el('textarea', 'field'); t.rows = 2; t.maxLength = 200; t.value = cur.a; t.placeholder = n < 2 ? 'Your answer' : 'Your answer (optional)';
      t.setAttribute('aria-label', `Answer to prompt ${n + 1}`);
      g.append(s, t); box.appendChild(g);
    }
  }
  function renderLooking(track, val) {
    const box = $('mfLooking'); box.innerHTML = '';
    Object.entries(LOOKING[track]).forEach(([k, label]) => {
      const b = el('button', null, label); b.type = 'button'; b.dataset.v = k; b.setAttribute('aria-pressed', String(k === val));
      b.onclick = () => box.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      box.appendChild(b);
    });
  }
  function renderPhotos() {
    const box = $('meetPhotos'); box.innerHTML = '';
    for (let n = 0; n < 4; n++) {
      const slot = el('div', 'photo-slot');
      if (photos[n]) {
        slot.style.backgroundImage = `url("${photos[n]}")`;
        const x = el('button', 'photo-x'); x.type = 'button'; x.setAttribute('aria-label', 'Remove photo'); x.textContent = '×';
        x.onclick = () => { photos.splice(n, 1); renderPhotos(); };
        slot.appendChild(x);
        if (n === 0) slot.appendChild(el('span', 'photo-main', 'Main'));
      } else {
        const add = el('button', 'photo-add', '+ Add'); add.type = 'button'; add.onclick = () => $('meetPhotoInput').click();
        slot.appendChild(add);
      }
      box.appendChild(slot);
    }
  }
  // photos are shrunk on the phone before saving (about 100 KB each)
  $('meetPhotoInput').onchange = async () => {
    const f = $('meetPhotoInput').files[0]; $('meetPhotoInput').value = '';
    if (!f || photos.length >= 4) return;
    try {
      const bmp = await createImageBitmap(f);
      const scale = Math.min(1, 900 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(bmp.width * scale); cv.height = Math.round(bmp.height * scale);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      let q = 0.8, url = cv.toDataURL('image/jpeg', q);
      while (url.length > 175000 && q > 0.35) { q -= 0.1; url = cv.toDataURL('image/jpeg', q); }
      if (url.length > 175000) { OC.toast('That photo is too large'); return; }
      photos.push(url); renderPhotos();
    } catch { OC.toast("Couldn't read that photo"); }
  };
  $('mfAbout').addEventListener('input', () => { $('mfAboutCount').textContent = `${$('mfAbout').value.length} / 500`; });

  function fillForm(p) {
    const track = draftTrack || (p && p.track) || 'suvro';
    $('meetForm').dataset.track = track;
    photos = p ? [...(p.photos || [])] : [];
    passions = p ? [...p.passions] : []; answers = p ? JSON.parse(JSON.stringify(p.passionAnswers || {})) : {};
    interests = p ? [...(p.interests || [])] : [];
    $('mfName').value = p ? p.name : ((OC.account && OC.account.username) || '');
    $('mfAge').value = p ? p.age : (OC.prefs.age || '');
    $('mfGender').value = p ? p.gender : (OC.prefs.gender || '');
    $('mfInto').value = p ? p.interestedIn : '';
    $('mfCity').value = p ? p.city : (OC.prefs.city || '');
    $('mfHeight').value = p && p.heightCm ? p.heightCm : '';
    $('mfWork').value = p && p.work ? p.work : '';
    $('mfEdu').value = p && p.education ? p.education : '';
    $('mfAbout').value = p ? p.about : ''; $('mfAboutCount').textContent = `${$('mfAbout').value.length} / 500`;
    $('mfSmoke').value = p && p.smoking ? p.smoking : '';
    $('mfDrink').value = p && p.drinking ? p.drinking : '';
    $('mfReligion').value = p && p.religion && p.religion !== 'private' ? p.religion : '';
    [...$('mfLang').options].forEach(o => { o.selected = !!(p && p.languages && p.languages.includes(o.value)); });
    $('mfAgeMin').value = p ? p.ageMin : 18; $('mfAgeMax').value = p ? p.ageMax : 40;
    $('mfSameCity').checked = !!(p && p.sameCityOnly); $('mfPaused').checked = !!(p && p.paused);
    $('mfInterests').querySelectorAll('[data-i]').forEach(b => b.setAttribute('aria-pressed', String(interests.includes(b.dataset.i))));
    renderPhotos(); renderPassionQs(); renderPrompts(p ? p.prompts : []);
    renderLooking(track, p && p.track === track ? p.lookingFor : null);
    $('mfError').textContent = '';
    $('mfSave').textContent = p ? 'Save profile' : `Create my ${TRACK_NAME[track]} profile`;
    $('mfSwitch').hidden = !p; $('mfDelete').hidden = !p;
  }
  $('mfSwitch').onclick = () => { $('meetTabs').hidden = true; chooseTrack(me && me.track === 'suvro' ? 'lal' : 'suvro'); };
  $('mfDelete').onclick = () => {
    if (!confirm('Delete your Ochena Meet profile? Your matches stay in Friends until you remove them.')) return;
    socket.emit('meet-delete', null, () => { me = null; OC.toast('Meet profile deleted'); openMeet(); });
  };
  $('meetForm').addEventListener('submit', e => {
    e.preventDefault();
    keepAnswers();
    const track = $('meetForm').dataset.track;
    const looking = $('mfLooking').querySelector('[aria-pressed="true"]');
    const prompts = [...$('mfPrompts').querySelectorAll('.prompt-row')].map(r => ({ q: r.querySelector('select').value, a: r.querySelector('textarea').value.trim() })).filter(x => x.a);
    const profile = {
      name: $('mfName').value, age: $('mfAge').value, gender: $('mfGender').value, interestedIn: $('mfInto').value, city: $('mfCity').value,
      heightCm: $('mfHeight').value || null, work: $('mfWork').value, education: $('mfEdu').value || null,
      passions, passionAnswers: Object.fromEntries(passions.map(k => [k, (answers[k] || []).map(x => (x || '').trim())])),
      about: $('mfAbout').value, prompts, interests, lookingFor: looking ? looking.dataset.v : null,
      smoking: $('mfSmoke').value || null, drinking: $('mfDrink').value || null, religion: $('mfReligion').value || null,
      languages: [...$('mfLang').selectedOptions].map(o => o.value), ageMin: $('mfAgeMin').value, ageMax: $('mfAgeMax').value,
      sameCityOnly: $('mfSameCity').checked, paused: $('mfPaused').checked, photos,
    };
    $('mfError').textContent = '';
    $('mfSave').disabled = true;
    socket.timeout(20000).emit('meet-save', { track, profile, adultOk: track !== 'lal' || $('meetAdult').checked || (me && me.track === 'lal') }, (err, r) => {
      $('mfSave').disabled = false;
      if (err || !r) { $('mfError').textContent = 'Could not save. Check your connection.'; return; }
      if (!r.ok) { $('mfError').textContent = r.error || 'Could not save.'; $('mfError').scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      const first = !me || me.track !== r.profile.track;
      me = r.profile; setTrackChip();
      OC.toast(first ? `Welcome to ${TRACK_NAME[me.track]}` : 'Profile saved');
      $('meetTabs').hidden = false; seen = [];
      setTab(first ? 'discover' : 'profile');
    });
  });
})();
