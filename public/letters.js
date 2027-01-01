// Chithi: everyone's own inbox and link, writing a letter on its paper, opening one, what you sent, and people you met today.
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;
  const { PAPERS, PENS, FEELS, STAMPS } = CHITHI;
  const HOST = location.host.replace(/^www\./, '');
  const copy = async text => { try { await navigator.clipboard.writeText(text); OC.toast('Copied'); } catch { OC.toast(text); } };
  const day = t => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 86400000); return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

  // ---------- parts of the page ----------
  let tab = 'inbox';
  function showTab(t) {
    tab = t;
    $('chTabs').querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)));
    document.querySelectorAll('#chithi [data-ch]').forEach(x => { x.hidden = x.dataset.ch !== t; });
    if (t === 'inbox') { paintBox(); loadLetters(); }
    if (t === 'sent') loadLetters();
    if (t === 'met') loadMet();
  }
  OC.chithiTab = showTab;
  $('chTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) showTab(b.dataset.t); };

  // =====================================================================
  // Envelopes
  // =====================================================================
  function envelope(l, open) {
    const p = PAPERS[l.paper] || PAPERS.cream, d = el('span', 'env' + (open ? ' opened' : ''));
    d.style.setProperty('--e', p.bg); d.style.setProperty('--ei', p.ink); d.style.setProperty('--ea', p.act);
    d.innerHTML = `<i class="env-back"></i><i class="env-sheet"></i><i class="env-front"></i><i class="env-flap"></i>${l.stamp ? `<span class="env-stamp">${CHITHI.stamp(l.stamp)}</span>` : ''}${CHITHI.seal(l.feel)}`;
    return d;
  }
  $('joinArt').append(...[['rickshaw', 'love', 'heart'], ['moon', 'miss', 'moon'], ['krishnochura', 'crush', 'doyel']].map(([paper, feel, stamp]) => envelope({ paper, feel, stamp })));

  // =====================================================================
  // My inbox
  // =====================================================================
  let box = null, letters = [], unread = 0, more = null;
  const mine = () => `${location.protocol}//${HOST}/@${box.name}`;
  function badge() { document.querySelectorAll('[data-letters]').forEach(b => { b.hidden = !unread; b.textContent = unread > 9 ? '9+' : String(unread); }); }
  async function paintBox() {
    const acc = OC.account;
    $('boxJoin').hidden = !!acc; $('boxMine').hidden = !acc;
    if (!acc) { box = null; google(); return; }
    OC.setFace($('boxFace'), acc.avatar, OC.prefs.gender, acc.founder || acc.vip);
    $('boxName').textContent = acc.username; $('boxUrl').textContent = `${HOST}/@${acc.username}`;
    box = box && box.name === acc.username ? box : { name: acc.username, open: true, clean: true, total: 0 };
    try { box = await OC.request('box', {}); } catch { return; }
    $('boxOpen').checked = box.open; $('boxClean').checked = box.clean; paintChat();
    $('boxTotal').textContent = box.total ? `${box.total} ${box.total === 1 ? 'letter' : 'letters'}` : '';
  }
  $('boxOpen').onchange = e => OC.request('box', { open: e.target.checked }).then(r => { box = r; OC.toast(r.open ? 'Your inbox is open' : 'Your inbox is closed'); }, () => { e.target.checked = !e.target.checked; });
  $('boxClean').onchange = e => OC.request('box', { clean: e.target.checked }).then(r => { box = r; }, () => { e.target.checked = !e.target.checked; });
  const chatUrl = () => `${HOST}/@${box.name}/chat`;
  function paintChat() { $('boxChat').checked = !!box.chat; $('chatLink').hidden = !box.chat; $('chatUrl').textContent = chatUrl(); }
  const setChat = on => OC.request('box', { chat: on }).then(r => { box = r; paintChat(); return r; });
  OC.chatLinkOn = () => (box && box.chat ? Promise.resolve() : setChat(true));
  $('boxChat').onchange = e => setChat(e.target.checked).catch(() => { e.target.checked = !e.target.checked; });
  $('chatLink').onclick = () => copy(`${location.protocol}//${chatUrl()}`);
  // on the home page: your link, or the way to get one
  function paintHomeLink() {
    const a = OC.account, u = $('homeLinkUrl'); u.textContent = `ochenaa.com/@${a ? a.username : ''}`; if (!a) { const b = document.createElement('b'); b.textContent = 'you'; u.appendChild(b); }
    $('homeLinkDo').textContent = a ? 'Share' : 'Get my link';
  }
  $('homeLink').onclick = () => { if (OC.account) { box = box && box.name === OC.account.username ? box : { name: OC.account.username, open: true, clean: true, total: 0 }; OC.openCards(OC.account.username, HOST); } else { OC.go('chithi'); showTab('inbox'); } };
  paintHomeLink(); OC.onAccount = paintHomeLink;
  $('boxLink').onclick = () => copy(mine());
  $('boxShare').onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: `Write an Ochenaa Chithi to ${box.name}`, text: 'Write me an Ochenaa Chithi. I will never know it was you.', url: mine() }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    copy(mine());
  };
  $('boxStory').onclick = () => OC.openCards(box.name, HOST);

  function loadLetters() {
    socket.emit('letters', {}, r => {
      if (!r || !r.ok) return;
      letters = r.items; unread = r.unread; more = r.more; badge(); paintLetters();
    });
  }
  $('inboxMore').onclick = () => socket.emit('letters', { before: more }, r => { if (!r || !r.ok) return; const have = new Set(letters.map(l => l.id)); letters.push(...r.items.filter(l => !have.has(l.id))); more = r.more; paintLetters(); });
  function tile(l) {
    const b = el('button', 'env-tile' + (l.read ? '' : ' new')); b.type = 'button'; b.dataset.id = l.id;
    const t = el('span', 'env-cap'), n = el('b', '', l.name), s = el('small', '', [l.feel ? FEELS[l.feel].name : '', day(l.openAt)].filter(Boolean).join(', '));
    t.append(n, s); b.append(envelope(l, l.read), t);
    if (l.loved) { const h = el('span', 'env-loved'); h.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${FEELS.love.mark}</svg>`; b.append(h); }
    b.setAttribute('aria-label', `${l.read ? 'Letter' : 'New letter'} from ${l.name}`);
    b.onclick = () => read(l);
    return b;
  }
  function sentRow(l) {
    const b = el('button', 'sent-row'); b.type = 'button';
    const th = el('span', 'sent-thumb'); th.innerHTML = CHITHI.thumb(l.paper);
    const m = el('span', 'sent-mid'), to = el('b', '', `To ${l.name || 'a stranger'}`), p = el('span', 'l-peek', l.body);
    const s = el('small', '', l.waiting ? `Arrives ${new Date(l.openAt).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : l.looking ? 'Finding a reader' : l.loved ? 'They loved it' : l.read ? 'Read' : 'Delivered');
    m.append(to, p, s); b.append(th, m); b.onclick = () => read(l);
    return b;
  }
  function paintLetters() {
    const inb = letters.filter(l => !l.out), out = letters.filter(l => l.out);
    $('inboxList').replaceChildren(...inb.map(tile));
    $('inboxEmpty').hidden = inb.length > 0 || !OC.account; $('inboxMore').hidden = !more;
    $('letterList').replaceChildren(...out.map(sentRow)); $('letterEmpty').hidden = out.length > 0;
  }
  socket.on('letter-new', l => {
    OC.toast(l.reply ? `${l.name} wrote back` : 'A new Ochenaa Chithi'); OC.playSound('match'); OC.buzz([40, 60, 40]);
    if (OC.prefs.notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { new Notification('An Ochenaa Chithi arrived', { body: l.feel ? FEELS[l.feel].name : 'Open Ochenaa to read it', icon: '/logo-192.png', tag: 'ochena-letter' }); } catch { /* not supported */ } }
    loadLetters(); if (OC.account && tab === 'inbox') paintBox();
  });
  socket.on('letters-changed', loadLetters);
  socket.on('session-new', () => setTimeout(() => { loadLetters(); if ($('chithi').classList.contains('active') && tab === 'inbox') paintBox(); }, 300));

  // =====================================================================
  // Reading: the seal breaks, the flap opens, the letter comes out
  // =====================================================================
  const HEART = `<svg viewBox="0 0 24 24" aria-hidden="true">${FEELS.love.mark}</svg>`;
  let openTimer = null;
  function read(l) {
    const first = !l.out && !l.read, stage = $('rdStage');
    const paper = CHITHI.letterEl(l);
    if (l.hint) { const h = el('p', 'cp-hint'); h.append(el('small', '', 'Hint'), ` ${l.hint}`); paper.querySelector('.cp-body').appendChild(h); }
    const acts = $('rdActs'); acts.replaceChildren();
    const act = (cls, html, label, fn) => { const b = el('button', cls); b.type = 'button'; b.innerHTML = html; if (label) b.append(label); b.onclick = () => fn(b); acts.append(b); return b; };
    if (!l.out) {
      const h = act('rd-heart', HEART, '', b => { l.loved = !l.loved; b.setAttribute('aria-pressed', String(l.loved)); if (l.loved) { b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); OC.buzz(15); } socket.emit('letter-love', { id: l.id, on: l.loved }); });
      h.setAttribute('aria-label', 'Love this letter'); h.setAttribute('aria-pressed', String(!!l.loved));
      act('btn primary', '', 'Write back', () => { close(); compose({ kind: 'reply:' + l.id, name: l.name }); });
    } else if (l.nick) acts.append(el('span', 'rd-nick', `You wrote as ${l.nick}`));
    const pair = l.out ? [letters.find(x => x.id === l.re), l] : [l, letters.find(x => x.out && x.re === l.id)];
    if (pair[0] && pair[1] && !pair[0].out && pair[0].box && OC.account) act('btn soft', '', 'Share answer', () => { close(); shareAnswer(pair[0], pair[1]); });
    else act('btn soft', '', 'Save', () => OC.sharePicture(CHITHI.picture(l, { link: l.box && !l.out && OC.account ? `${HOST}/@${OC.account.username}` : '' }), 'Ochenaa chithi'));
    const gone = () => { letters = letters.filter(x => x !== l); paintLetters(); close(); };
    act('round sm ghost', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/></svg>', '', () => OC.actions('This chithi', [
      { label: 'Delete', danger: true, run: () => socket.emit('letter-delete', { id: l.id }, gone) },
      ...(l.out ? [] : [
        { label: 'Block the writer', danger: true, run: () => socket.emit('block', { letter: l.id }, r => { if (r && r.ok) { OC.toast('Blocked'); close(); loadLetters(); } }) },
        { label: 'Report and block', danger: true, run: () => socket.emit('letter-report', { id: l.id }, r => { if (r && r.ok) { OC.toast('Reported and blocked'); close(); loadLetters(); } }) },
      ]),
    ])).setAttribute('aria-label', 'More');

    clearTimeout(openTimer);
    const rd = $('reader'); rd.classList.add('open'); stage.scrollTop = 0;
    const show = () => { stage.replaceChildren(paper); rd.classList.add('ready'); };
    rd.classList.remove('ready');
    if (first && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const e = envelope(l), big = el('div', 'rd-env'); big.append(e); stage.replaceChildren(big);
      setTimeout(() => e.classList.add('opened'), 380); OC.buzz(10);
      openTimer = setTimeout(show, 1250);
    } else show();
    if (first) {
      l.read = true; unread = Math.max(0, unread - 1); badge();
      socket.emit('letter-read', { id: l.id });
      setTimeout(paintLetters, 400);
    }
  }
  // the letter and your answer on one card, for a story or for the wall
  const shareAnswer = (q, a) => OC.openAnswer(OC.account.username, HOST, { id: q.id, box: q.box, feel: q.feel, paper: q.paper, ask: q.body, askPen: q.pen, say: a.body, sayPen: a.pen });
  const close = () => { clearTimeout(openTimer); $('reader').classList.remove('open', 'ready'); };
  $('rdClose').onclick = close;
  OC.pullable($('reader'), $('rdStage'));

  // =====================================================================
  // People you met today
  // =====================================================================
  function loadMet() {
    socket.emit('met', {}, r => {
      const list = (r && r.people) || [];
      $('metEmpty').hidden = list.length > 0;
      $('metList').replaceChildren(...list.map(m => {
        const row = el('div', 'met-row'), f = el('span', 'face sm'); OC.setFace(f, m.avatar, m.gender);
        const n = el('span', 'met-name'); n.append(el('b', '', m.name), el('small', '', m.pub ? 'Online' : ''));
        const w = el('button', 'btn primary sm', 'Write'); w.type = 'button'; w.onclick = () => compose({ kind: 'met:' + m.id, name: m.name });
        row.append(f, n);
        if (m.pub) { const c = el('button', 'btn soft sm', 'Chat'); c.type = 'button'; c.onclick = () => OC.askToChat({ pub: m.pub, avatar: m.avatar, gender: m.gender, status: 'free' }); row.append(c); }
        row.append(w);
        return row;
      }));
    });
  }
  // from the chat menu: the newest person on the list is the one you are talking to
  OC.writeToPartner = p => socket.emit('met', {}, r => { const m = r && r.people && r.people.find(x => x.name === p.name); if (m) compose({ kind: 'met:' + m.id, name: m.name }); else OC.toast('Try again in a moment'); });

  // =====================================================================
  // The writing desk
  // =====================================================================
  const desk = $('chithiSheet'), P = OC.prefs;
  const look = { paper: P.chPaper || 'ochena', pen: P.chPen || 'ink', stamp: P.chStamp || 'heart', feel: 'love' };
  let to = 'box', person = null, locked = false, clip = null; // clip: { blob, secs, url }

  function choices(id, key, list, draw) {
    $(id).replaceChildren(...list.map(([v, name]) => {
      const b = el('button', 'tool-' + key); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = v; b.setAttribute('aria-label', name);
      b.innerHTML = draw(v); if (key === 'pen' || key === 'feel') b.append(name);
      b.onclick = () => { look[key] = v; if (key !== 'feel') { P['ch' + key[0].toUpperCase() + key.slice(1)] = v; OC.savePrefs(); } paint(); };
      return b;
    }));
  }
  choices('chPaper', 'paper', Object.entries(PAPERS).sort((a, b) => !!b[1].top - !!a[1].top).map(([k, p]) => [k, p.name]), v => CHITHI.thumb(v));
  choices('chPen', 'pen', Object.entries(PENS).map(([k, p]) => [k, p.name]), () => '');
  choices('chStamp', 'stamp', Object.keys(STAMPS).map(k => [k, k]), v => CHITHI.stamp(v));
  choices('chFeel', 'feel', Object.entries(FEELS).map(([k, f]) => [k, f.name]), v => CHITHI.seal(v));
  $('chPen').querySelectorAll('button').forEach(b => { b.style.fontFamily = PENS[b.dataset.v].font; });
  $('deskTabs').onclick = e => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    $('deskTabs').querySelectorAll('[data-t]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
    document.querySelectorAll('.tool-row').forEach(x => { x.hidden = x.dataset.tool !== b.dataset.t; });
  };

  function paint() {
    const open = to === 'everyone', box2 = to === 'box';
    $('chTo').hidden = locked || (!!person && person.kind.startsWith('reply'));
    $('chTo').querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === to)));
    $('chToPerson').hidden = !person; if (person) $('chToPerson').textContent = person.name;
    $('chForBox').hidden = !box2 || locked;
    $('deskTitle').textContent = locked ? `To ${$('chFor').value}` : to === 'person' ? `To ${person.name}` : open ? 'To everyone' : to === 'stranger' ? 'To one stranger' : 'Write a chithi';
    CHITHI.dress($('chPaperBox'), look);
    if ($('cpTop').dataset.p !== look.paper) { $('cpTop').dataset.p = look.paper; $('cpTop').innerHTML = CHITHI.artTop(look.paper); $('cpBottom').innerHTML = CHITHI.artBottom(look.paper); }
    $('cpStamp').innerHTML = CHITHI.stamp(look.stamp);
    for (const k of ['paper', 'pen', 'stamp', 'feel']) $('ch' + k[0].toUpperCase() + k.slice(1)).querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === look[k])));
    $('chDearBox').hidden = $('chOpenOnly').hidden = $('chRec').hidden = !open;
    $('chSignBox').hidden = !open || !OC.vip();
    $('chHintBox').hidden = open || (!!person && person.kind.startsWith('reply')) || to === 'stranger';
    $('chWhenBox').hidden = !(to === 'stranger' || to === 'person');
    $('chithiForm').querySelector('.nick-field').hidden = !!person && to === 'person' && person.kind.startsWith('reply');
    $('chVoice').hidden = !open || !clip;
    $('chBody').maxLength = open ? 1000 : 2000;
    $('chKeep').textContent = open ? 'On the wall for 7 days.' : box2 ? 'It stays in their inbox until they delete it.' : 'Deleted after 30 days.';
    grow();
  }
  function grow() { const t = $('chBody'); t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight, 150) + 'px'; }
  $('chBody').addEventListener('input', grow);
  function compose(p, opts = {}) {
    person = p || null; locked = !!opts.locked; to = p ? 'person' : opts.to || to;
    if (to === 'person' && !person) to = 'box';
    $('chError').textContent = ''; $('chNick').value = P.chNick || '';
    desk.classList.add('open'); document.body.classList.add('desk-up');
    desk.querySelector('.desk-body').scrollTop = 0;
    paint(); requestAnimationFrame(() => { $('deskTabs').querySelector('[aria-selected="true"]').click(); grow(); });
    if (!opts.still) setTimeout(() => (to === 'box' && !locked && !$('chFor').value ? $('chFor') : $('chBody')).focus({ preventScroll: true }), 420);
  }
  $('chithiWrite').onclick = () => compose(null, { to: tab === 'wall' ? 'everyone' : 'box' });
  $('chHomeWrite').onclick = () => compose(null, { to: 'everyone' });
  $('chTo').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { stopRec(false); to = b.dataset.v; paint(); } };
  // a whole pasted link works too
  $('chFor').addEventListener('input', () => { const m = /@([A-Za-z0-9_]{3,20})/.exec($('chFor').value); if (m) $('chFor').value = m[1]; });
  const shut = () => { stopRec(false); desk.classList.remove('open'); document.body.classList.remove('desk-up'); if (locked) { locked = false; $('chFor').value = ''; } };
  $('chCancel').onclick = shut;
  OC.pullable(desk, $('chithiForm'));

  // speaking a chithi (the wall only)
  let rec = null, stream = null, tick = null, startedAt = 0, keep = false;
  function setClip(c) {
    if (clip) URL.revokeObjectURL(clip.url);
    clip = c; const v = $('chVoice'); v.replaceChildren();
    if (c) { const x = el('button', 'link-btn', 'Remove'); x.type = 'button'; const bar = OC.voiceBar(c.url, c.secs); x.onclick = () => { bar.stop(); setClip(null); }; v.append(bar, x); }
    v.hidden = !c;
  }
  function stopRec(save) { keep = save; if (rec && rec.state !== 'inactive') rec.stop(); }
  $('chRec').onclick = async () => {
    if (rec) return stopRec(true);
    if (OC.inCall()) return OC.toast('End your call first');
    if (!window.MediaRecorder || !navigator.mediaDevices) return OC.toast('This browser cannot record');
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { return OC.toast('Allow the microphone to speak a chithi'); }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t));
    const chunks = [];
    rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const secs = Math.max(1, Math.round((Date.now() - startedAt) / 1000)), mime = rec.mimeType || type || 'audio/webm';
      clearInterval(tick); stream.getTracks().forEach(t => t.stop()); rec = stream = null;
      $('chRec').classList.remove('on'); $('chRecTime').textContent = 'Speak it';
      if (keep && chunks.length) { const blob = new Blob(chunks, { type: mime }); setClip({ blob, secs, url: URL.createObjectURL(blob) }); }
    };
    setClip(null); startedAt = Date.now(); rec.start(250);
    $('chRec').classList.add('on'); $('chRecTime').textContent = 'Stop 0:00';
    tick = setInterval(() => { const s = Math.floor((Date.now() - startedAt) / 1000); $('chRecTime').textContent = `Stop ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (s >= 60) stopRec(true); }, 250);
  };

  function openAt() { // on the writer's clock: this evening, or tomorrow morning
    const d = new Date();
    if ($('chWhen').value === 'night') { d.setHours(21, 0, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); return d.getTime(); }
    if ($('chWhen').value === 'morning') { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d.getTime(); }
    return null;
  }
  let sending = false;
  $('chithiForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    const body = $('chBody').value.trim(), open = to === 'everyone', nick = $('chNick').value.trim(), contact = $('chContact').value.trim();
    const fail = (t, field) => { $('chError').textContent = t; $('chError').scrollIntoView({ block: 'center', behavior: 'smooth' }); if (field) field.focus({ preventScroll: true }); };
    $('chError').textContent = '';
    if (rec) return fail('Stop the recording first.');
    if (to === 'box' && !/^[A-Za-z0-9_]{3,20}$/.test($('chFor').value.trim())) return fail('Write the name in their link.', $('chFor'));
    if (body.length < 3 && !(open && clip)) return fail('Write a little more first.', $('chBody'));
    const replying = to === 'person' && person.kind.startsWith('reply');
    if (!replying && nick.length < 2) return fail('Add a nickname.', $('chNick'));
    if (open && /(\+?88)?01[3-9]\d{8}/.test((contact + body).replace(/[\s-]/g, '')) && !confirm('That looks like a phone number. Anyone can see it. Post anyway?')) return;
    sending = true; $('chSend').disabled = true;
    const sent = { ...look, body };
    try {
      if (open) await OC.request('chithi-post', { ...look, body, contact, nick, dear: $('chDear').value.trim(), campus: $('chCampus').value, type: look.feel === 'secret' ? 'confession' : look.feel === 'thanks' ? 'thanks' : 'letter', signed: $('chSign').checked, ...(clip ? { audio: await clip.blob.arrayBuffer(), mime: clip.blob.type, secs: clip.secs } : {}) });
      else await OC.request('letter-send', { ...look, to: to === 'box' ? 'box:' + $('chFor').value.trim() : to === 'stranger' ? 'stranger' : person.kind, body, nick, hint: $('chHintBox').hidden ? '' : $('chHint').value.trim(), openAt: to === 'box' ? null : openAt() });
      if (nick) { P.chNick = nick; OC.savePrefs(); }
      for (const id of ['chBody', 'chContact', 'chHint', 'chDear', 'chFor']) $(id).value = '';
      $('chWhen').value = 'now'; setClip(null);
      const asked = replying && OC.account && letters.find(x => x.id === person.kind.slice(6)); // answered a letter from your own link: it can be shared
      shut(); fly(sent, open, asked && asked.box ? () => shareAnswer(asked, sent) : null);
      if (open) OC.chithiPosted(); else loadLetters();
    } catch (err) { fail(err.message, err.field === 'nick' ? $('chNick') : null); }
    sending = false; $('chSend').disabled = false;
  });

  // the letter is folded, sealed and gone
  let flyTimer = null;
  function fly(l, open, answered) {
    const s = $('sentScene'), e = envelope(l, true); $('ssEnv').replaceChildren(e);
    $('ssTitle').textContent = open ? 'On the wall' : 'Sent'; $('ssMine').hidden = !!OC.account; $('ssShare').hidden = !answered; $('ssShare').onclick = () => { endFly(); answered(); }; s.classList.add('open');
    setTimeout(() => e.classList.remove('opened'), 420); setTimeout(() => { e.classList.add('stamped'); OC.buzz(18); }, 1000);
    clearTimeout(flyTimer); if (OC.account && !answered) flyTimer = setTimeout(endFly, 2300);
  }
  const endFly = () => { clearTimeout(flyTimer); $('sentScene').classList.remove('open'); };
  $('ssDone').onclick = endFly;
  $('sentScene').addEventListener('click', e => { if (e.target.id === 'sentScene') endFly(); });
  $('ssMine').onclick = () => { endFly(); OC.go('chithi'); showTab('inbox'); };

  // =====================================================================
  // Signing in: Google, or a username
  // =====================================================================
  const signedIn = r => { OC.signIn(r); OC.toast(`Hi ${r.account.username}`); setTimeout(() => { if ($('chithi').classList.contains('active')) showTab('inbox'); else paintBox(); }, 400); };
  $('boxCreate').onclick = () => OC.ask({ title: 'Your link', go: 'Get my link', fields: [{ name: 'username', label: 'Name in your link', max: 20 }, { name: 'password', label: 'Password, at least 6 characters', type: 'password', auto: 'new-password' }], run: async v => signedIn(await OC.api('/api/signup', v)) });
  $('boxLogin').onclick = () => OC.ask({ title: 'Log in', go: 'Log in', fields: [{ name: 'username', label: 'Username', max: 20, auto: 'username' }, { name: 'password', label: 'Password', type: 'password', auto: 'current-password' }], run: async v => signedIn(await OC.api('/api/login', v)) });
  function afterGoogle(r) {
    if (r.token) return signedIn(r);
    OC.ask({ title: 'Choose the name in your link', go: 'Get my link', fields: [{ name: 'username', label: 'Name', max: 20, value: r.suggest }], run: async v => signedIn(await OC.api('/api/google/finish', { ticket: r.ticket, username: v.username })) });
  }
  let googleId, googleReady = null;
  async function google() {
    if (googleId === undefined) { try { googleId = (await OC.api('/api/config')).google; } catch { return; } }
    $('googleSlot').hidden = !googleId; $('boxCreate').classList.toggle('primary', !googleId); $('boxCreate').classList.toggle('soft', !!googleId);
    $('boxCreate').textContent = googleId ? 'Use a username instead' : 'Get my link';
    if (!googleId || googleReady) return;
    googleReady = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
    try { await googleReady; } catch { googleReady = null; $('googleSlot').hidden = true; return; }
    const app = navigator.standalone === true; // installed on an iPhone: small windows do not work there
    window.google.accounts.id.initialize({ client_id: googleId, ...(app ? { ux_mode: 'redirect', login_uri: location.origin + '/api/google/redirect' } : { callback: async g => { try { afterGoogle(await OC.api('/api/google', { credential: g.credential })); } catch (e) { OC.toast(e.message); } } }) });
    window.google.accounts.id.renderButton($('googleSlot'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: Math.min(340, $('googleSlot').clientWidth || 300) });
  }
  // back from Google on an installed iPhone app
  if (new URLSearchParams(location.search).has('inbox')) {
    history.replaceState(null, '', '/');
    let r = null; try { r = JSON.parse(sessionStorage.getItem('ochena.google') || 'null'); sessionStorage.removeItem('ochena.google'); } catch { /* nothing waiting */ }
    setTimeout(() => { OC.go('chithi'); showTab('inbox'); if (r && !r.error) afterGoogle(r); else if (r) OC.toast('Google sign-in did not work. Try again.'); }, 60);
  }

  // =====================================================================
  // ochenaa.com/@name/chat: asking someone to chat
  // =====================================================================
  const talkTo = /^\/@([A-Za-z0-9_]{3,20})\/chat\/?$/.exec(location.pathname);
  if (talkTo) {
    history.replaceState(null, '', '/');
    const sheet = $('chatWith'); let now = null, timer = null, was = null;
    const shut = () => { sheet.classList.remove('open'); clearInterval(timer); };
    const look = async first => {
      let r; try { r = await OC.request('chat-peek', { name: talkTo[1] }); } catch (e) { if (first) { shut(); OC.toast(e.message); } return; }
      if (r.mine) { shut(); OC.go('chithi'); return showTab('inbox'); }
      now = r; OC.setFace($('cwFace'), r.avatar, r.gender, r.star); $('cwName').textContent = `Chat with ${r.name}`;
      $('cwState').textContent = !r.chat ? 'Not taking chats right now' : r.here ? (r.busy ? 'In a chat right now' : 'Online now') : 'Not here right now'; $('cwState').dataset.on = r.here ? 1 : 0;
      $('cwAsk').hidden = !r.here; $('cwWrite').hidden = !r.letters; $('cwWrite').classList.toggle('primary', !r.here); $('cwWrite').classList.toggle('soft', r.here);
      if (was === false && r.here) OC.hello(r.name); // they came while this page was open
      was = r.here; if (first) sheet.classList.add('open');
    };
    look(true); timer = setInterval(() => { if (sheet.classList.contains('open') && !document.hidden) look(); }, 12000);
    sheet.addEventListener('click', e => { if (e.target === sheet) shut(); });
    $('cwAsk').onclick = () => { shut(); OC.askToChat({ pub: now.pub, name: now.name, avatar: now.avatar, gender: now.gender, status: now.busy ? 'chatting' : 'free' }); };
    $('cwWrite').onclick = () => { shut(); $('chFor').value = now.name; compose(null, { locked: true, to: 'box', still: true }); };
  }

  // =====================================================================
  // ochenaa.com/@name: writing to someone
  // =====================================================================
  const at = /^\/@([A-Za-z0-9_]{3,20})\/?$/.exec(location.pathname);
  if (at) {
    history.replaceState(null, '', '/');
    OC.api('/api/box/' + at[1]).then(b => {
      if (OC.account && OC.account.username === b.name) { OC.go('chithi'); return showTab('inbox'); }
      if (!b.open) return OC.toast(`${b.name} is not taking letters right now`);
      $('chFor').value = b.name; compose(null, { locked: true, to: 'box', still: true });
    }).catch(e => OC.toast(e.message));
  }

  const load = OC.loadChithi;
  OC.loadChithi = () => { load(); showTab(tab); };
  paint();
})();
