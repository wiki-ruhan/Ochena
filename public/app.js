(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const OC = window.OC = window.OC || {}; // shared with rooms.js and friends.js
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  // 12 geometric avatar marks (no emoji)
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (IOS) document.documentElement.classList.add('ios');
  const AVATARS = ["<path d=\"M5 4l4 4h6l4-4v9a7 7 0 0 1-14 0z\"/><circle class=\"e\" cx=\"9.5\" cy=\"12\" r=\"1.2\"/><circle class=\"e\" cx=\"14.5\" cy=\"12\" r=\"1.2\"/><path class=\"e\" d=\"M11 15h2l-1 1.2z\"/>", "<ellipse cx=\"12\" cy=\"13\" rx=\"6.5\" ry=\"6.5\"/><path d=\"M4 6c2-2 4-1 4 1v5H5C3.5 12 3 8 4 6zM20 6c-2-2-4-1-4 1v5h3c1.5 0 2-4 1-6z\"/><circle class=\"e\" cx=\"9.5\" cy=\"12\" r=\"1.2\"/><circle class=\"e\" cx=\"14.5\" cy=\"12\" r=\"1.2\"/><ellipse class=\"e\" cx=\"12\" cy=\"15.5\" rx=\"1.6\" ry=\"1.1\"/>", "<path d=\"M3 4l6 5h6l6-5-2 9-7 7-7-7z\"/><circle class=\"e\" cx=\"9\" cy=\"12\" r=\"1.1\"/><circle class=\"e\" cx=\"15\" cy=\"12\" r=\"1.1\"/><circle class=\"e\" cx=\"12\" cy=\"17\" r=\"1\"/>", "<circle cx=\"6.5\" cy=\"6.5\" r=\"3\"/><circle cx=\"17.5\" cy=\"6.5\" r=\"3\"/><circle cx=\"12\" cy=\"13\" r=\"7.5\"/><circle class=\"e\" cx=\"9.3\" cy=\"11.5\" r=\"1.1\"/><circle class=\"e\" cx=\"14.7\" cy=\"11.5\" r=\"1.1\"/><ellipse class=\"e\" cx=\"12\" cy=\"15.2\" rx=\"1.7\" ry=\"1.2\"/>", "<ellipse cx=\"9\" cy=\"6\" rx=\"1.8\" ry=\"5\"/><ellipse cx=\"15\" cy=\"6\" rx=\"1.8\" ry=\"5\"/><circle cx=\"12\" cy=\"15\" r=\"6.5\"/><circle class=\"e\" cx=\"9.6\" cy=\"14\" r=\"1.1\"/><circle class=\"e\" cx=\"14.4\" cy=\"14\" r=\"1.1\"/><path class=\"e\" d=\"M11 17h2l-1 1.1z\"/>", "<path d=\"M5 5l3 2h8l3-2v10a7 7 0 0 1-14 0z\"/><circle class=\"e\" cx=\"9\" cy=\"11\" r=\"2.3\"/><circle class=\"e\" cx=\"15\" cy=\"11\" r=\"2.3\"/><path class=\"e\" d=\"M11 14h2l-1 2z\"/>", "<circle cx=\"6.5\" cy=\"6.5\" r=\"3\"/><circle cx=\"17.5\" cy=\"6.5\" r=\"3\"/><circle cx=\"12\" cy=\"13\" r=\"7.5\"/><ellipse class=\"e\" cx=\"9\" cy=\"12\" rx=\"2\" ry=\"2.5\"/><ellipse class=\"e\" cx=\"15\" cy=\"12\" rx=\"2\" ry=\"2.5\"/><ellipse class=\"e\" cx=\"12\" cy=\"16\" rx=\"1.5\" ry=\"1\"/>", "<circle cx=\"6\" cy=\"8\" r=\"4\"/><circle cx=\"18\" cy=\"8\" r=\"4\"/><circle cx=\"12\" cy=\"14\" r=\"6.5\"/><circle class=\"e\" cx=\"9.8\" cy=\"13\" r=\"1\"/><circle class=\"e\" cx=\"14.2\" cy=\"13\" r=\"1\"/><circle class=\"e\" cx=\"12\" cy=\"16.5\" r=\"1\"/>", "<circle cx=\"8\" cy=\"7.5\" r=\"3\"/><circle cx=\"16\" cy=\"7.5\" r=\"3\"/><ellipse cx=\"12\" cy=\"14\" rx=\"8\" ry=\"6\"/><circle class=\"e\" cx=\"8\" cy=\"7.5\" r=\"1.2\"/><circle class=\"e\" cx=\"16\" cy=\"7.5\" r=\"1.2\"/><ellipse class=\"e\" cx=\"12\" cy=\"15.5\" rx=\"3.5\" ry=\".8\"/>", "<circle cx=\"12\" cy=\"13\" r=\"7.5\"/><path d=\"M5 4.5l4.5 3-3.5 2.5zM19 4.5l-4.5 3 3.5 2.5z\"/><circle class=\"e\" cx=\"9.3\" cy=\"11\" r=\"1\"/><circle class=\"e\" cx=\"14.7\" cy=\"11\" r=\"1\"/><ellipse class=\"e\" cx=\"12\" cy=\"15\" rx=\"2.6\" ry=\"1.8\"/>", "<circle cx=\"12\" cy=\"13\" r=\"7\"/><path d=\"M11 3c1 0 2 1 1 3-1-1-2-1-1-3z\"/><circle class=\"e\" cx=\"9.5\" cy=\"12\" r=\"1.1\"/><circle class=\"e\" cx=\"14.5\" cy=\"12\" r=\"1.1\"/><path class=\"e\" d=\"M10.5 14.5h3L12 16.5z\"/>", "<circle cx=\"5.5\" cy=\"9\" r=\"3.5\"/><circle cx=\"18.5\" cy=\"9\" r=\"3.5\"/><circle cx=\"12\" cy=\"13\" r=\"7\"/><circle class=\"e\" cx=\"9.5\" cy=\"12\" r=\"1\"/><circle class=\"e\" cx=\"14.5\" cy=\"12\" r=\"1\"/><ellipse class=\"e\" cx=\"12\" cy=\"15\" rx=\"1.6\" ry=\"2.2\"/>"];
  const AVATAR_NAMES = ['Cat', 'Dog', 'Fox', 'Bear', 'Rabbit', 'Owl', 'Panda', 'Mouse', 'Frog', 'Pig', 'Bird', 'Koala'];
  function setFace(el, idx, gender, founder) {
    if (Number.isInteger(idx) && AVATARS[idx]) el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${AVATARS[idx]}</svg>`;
    else el.textContent = '?';
    el.classList.toggle('female', gender === 'female'); // pink profile picture for women
    el.classList.toggle('founder', !!founder);           // the founder's golden ring
  }
  const PURPOSE_LABEL = { sweet: 'Sweet', spicy: 'Spicy', adda: 'Adda', casual: 'Casual', bored: 'Bored', vai: 'Vai brother', meye: 'Meye khujte', chele: 'Cheleder chinte', moja: 'Hudai moja korte', buddy: 'Vai brother' };
  const MOOD_LABEL = { exploring: 'Exploring', shy: 'Shy', wild: 'Wild', calm: 'Calm', introvert: 'Introvert', outgoing: 'Outgoing' };
  const SPACE_LABEL = { liberal: 'Liberal++', adulting: 'Adulting', voicematch: 'Voice', subject: 'By subject' };
  const SUBJECTS = window.TOPICS; // topics.js: subjects, colours and questions
  const subjectOf = id => SUBJECTS.find(t => t.id === id) || SUBJECTS[0];
  const LANG_LABEL = { english: 'English', bangla: 'Bangla', banglish: 'Banglish' };
  const GENDER_LABEL = { male: 'Male', female: 'Female', other: 'Other' };
  const TYPE_LABEL = { calls: 'voice calls', video: 'video calls', media: 'photos & media', links: 'links' };
  const MAX_MEDIA = 10 * 1024 * 1024;
  const MAX_VOICE_SEC = 60;
  const MAX_REQUESTS = 5;

  // ---------- saved preferences ----------
  const DEFAULT_PREFS = { gender: null, matchWith: 'anyone', interests: [], allowCalls: false, allowMedia: false };
  let prefs = { ...DEFAULT_PREFS };
  try { prefs = { ...DEFAULT_PREFS, ...JSON.parse(store.get('ochena.prefs') || '{}') }; } catch { /* defaults */ }
  if (!Array.isArray(prefs.interests)) prefs.interests = [];
  prefs.purpose = null; // the old "I'm here for" choice is no longer asked
  // older versions had moods and a chat language; personality replaced both
  if (['chatty', 'bored', 'curious', 'chill', 'need-advice', 'night-owl', 'just-listening'].includes(prefs.mood)) prefs.mood = null;
  prefs.lang = null;
  if (prefs.mirrorSelf === undefined) prefs.mirrorSelf = true;
  if (prefs.noise === undefined) prefs.noise = true;
  let savedName = store.get('ochena.name') || '';
  const genId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const savePrefs = () => store.set('ochena.prefs', JSON.stringify(prefs));

  let token = store.get('ochena.token');
  let account = null;                                  // logged-in account, or null for guests
  let me = { name: '', avatar: 0, registered: false }; // identity the server gave this connection

  // ---------- elements ----------
  const homeEl = $('home'), chatEl = $('chat');
  const messagesEl = $('messages'), typingEl = $('typing');
  const msgInput = $('msgInput'), sendBtn = $('sendBtn');
  const callBtn = $('callBtn'), attachBtn = $('attachBtn'), voiceBtn = $('voiceBtn');
  const nextBtn = $('nextBtn'), stopBtn = $('stopBtn'), reportBtn = $('reportBtn');
  const allowCallsEl = $('allowCalls'), allowMediaEl = $('allowMedia'), allowLinksEl = $('allowLinks'), allowVideoEl = $('allowVideo');
  const videoBtn = $('videoBtn'), friendBtn = $('friendBtn'), plusBtn = $('plusBtn');
  const callPanel = $('callPanel'), callStatus = $('callStatus'), timerEl = $('timer');
  const remoteAudio = $('remoteAudio');

  // ---------- chat state ----------
  let chatState = 'idle';  // idle | searching | chatting | ended | friend
  let dm = null;           // the open friend chat: { id, mode: 'keep' | 'fade', last, ready }
  let partner = null;      // { name, avatar, gender, purpose, perms }
  let myPerms = { calls: false, video: false, media: false, links: false };
  let speakerOn = true;
  let callVideo = false, facing = 'user', camOff = false;
  let reqLeft = { calls: MAX_REQUESTS, video: MAX_REQUESTS, media: MAX_REQUESTS, links: MAX_REQUESTS };
  let retryTimer = null, typingTimer = null, typingSent = false;
  const objectUrls = [];

  // ---------- call state ----------
  let callState = 'none';  // none | outgoing | incoming | connecting | active
  let localStream = null, pc = null, iceConfig = null, pending = [];
  let ringTimer = null, failTimer = null, timerInt = null, startedAt = 0, ringInt = null, muted = false;
  let audioCtx = null, uiCtx = null, localAnalyser = null, remoteAnalyser = null, remoteSource = null;

  // =====================================================================
  // Identity + accounts
  // =====================================================================
  // A random id kept on this device, only used to count how many people have visited (the server stores a one-way hash)
  let deviceId = store.get('ochena.device');
  if (!deviceId || !/^[a-z0-9]{16,40}$/i.test(deviceId)) {
    deviceId = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
    store.set('ochena.device', deviceId);
  }
  let resumeKey = null;
  try { resumeKey = sessionStorage.getItem('ochena.resume'); } catch { /* private mode */ }
  if (!resumeKey || !/^[a-z0-9]{24,48}$/i.test(resumeKey)) {
    resumeKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    try { sessionStorage.setItem('ochena.resume', resumeKey); } catch { /* private mode */ }
  }
  // new for every page load: lets the server tell "the same page is back" from "the page was opened again"
  const bootKey = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const socket = io({ auth: cb => cb({ token, name: savedName, device: deviceId, resume: resumeKey, boot: bootKey }), transports: ['websocket', 'polling'],
    reconnectionDelay: 250, reconnectionDelayMax: 1500, randomizationFactor: .2 });
  // Coming back to the app fires several events at once. Asking for a connection twice makes the server drop both, so ask only once.
  let asking = true; // io() asks by itself
  socket.io.on('open', () => { asking = true; }); socket.io.on('close', () => { asking = false; });
  for (const ev of ['connect', 'connect_error', 'disconnect']) socket.on(ev, () => { asking = false; });
  function wake() { if (socket.connected || asking) return; asking = true; socket.connect(); setTimeout(() => { if (!socket.connected) asking = false; }, 4000); }
  socket.on('still-there', ok => { if (typeof ok === 'function') ok(); });

  async function api(path, body) {
    const opts = { method: body ? 'POST' : 'GET', headers: {} };
    if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    const r = await fetch(path, opts);
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  }

  function deviceInfo() {
    const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const uad = navigator.userAgentData;
    let tz = '';
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* ignore */ }
    return {
      platform: (uad && uad.platform) || navigator.platform || '',
      mobile: uad ? uad.mobile : /Mobi|Android/i.test(navigator.userAgent),
      browser: uad && uad.brands ? uad.brands.map(b => `${b.brand} ${b.version}`).join(', ') : undefined,
      language: navigator.language, timezone: tz,
      screen: `${screen.width}x${screen.height}`, pixelRatio: window.devicePixelRatio,
      touch: navigator.maxTouchPoints, deviceMemory: navigator.deviceMemory, cores: navigator.hardwareConcurrency,
      network: c ? { type: c.type, effectiveType: c.effectiveType, downlink: c.downlink, rtt: c.rtt, saveData: c.saveData } : undefined,
    };
  }

  let wasDisconnected = false;
  socket.on('connect', () => {
    socket.emit('device', deviceInfo());
    sendPresence();
    hideReconnecting();
  });
  // back after a drop: the server kept our chat (and sends what we missed)
  socket.on('resumed', r => {
    wasDisconnected = false;
    if (dm) { loadDm(); return; }
    if (chatState === 'idle' && r.chatting && r.partner) return restoreChat(r); // the phone closed this page while it was away
    if (r.room && !(OC.inRoom && OC.inRoom())) socket.emit('room-leave');
    if (chatState === 'chatting' && !r.chatting) return; // a buffered "partner-left" follows
    if (chatState === 'searching' && !r.chatting) find();
  });
  // the server started a new session for us: the old chat could not be kept
  socket.on('session-new', () => {
    if (chatState === 'idle') dropSnap();
    if (!wasDisconnected) return;
    wasDisconnected = false;
    if (dm) { endCallLocal(null); loadDm(); return; }
    if (OC.inRoom && OC.inRoom()) OC.roomLost();
    if (chatState !== 'idle') {
      if (partner) addSys('The connection was lost for too long, so this chat ended.');
      endCallLocal(null);
      partner = null; renderPartner();
      find();
    }
  });
  // they switched to another app: a small word under their name, nothing in the chat
  socket.on('partner-away', () => { if (partner) { partner.away = true; renderPartner(); } });
  socket.on('partner-back', () => { if (partner) { partner.away = false; renderPartner(); } });

  // ---- coming back to the app: the chat is exactly as it was ----
  // Phones close pages they have not shown for a while. The text of the chat is kept in this tab only, until the chat ends.
  const SNAP = 'ochena.chat';
  function dropSnap() { try { sessionStorage.removeItem(SNAP); } catch { /* private mode */ } }
  function keepSnap() {
    if (chatState !== 'chatting' || !partner || vanish) return dropSnap();
    const items = [...messagesEl.querySelectorAll('.msg')].filter(d => !d.classList.contains('draft')).slice(-200).map(d => ({
      w: d.classList.contains('me') ? 'me' : d.classList.contains('them') ? 'them' : 'sys', t: d.dataset.text || (d.classList.contains('media') ? 'A photo, video or voice message' : d.textContent), id: d.dataset.id || null, m: d.classList.contains('media') }));
    try { sessionStorage.setItem(SNAP, JSON.stringify({ name: partner.name, items, start: chatStart })); } catch { /* full or private */ }
  }
  function restoreChat(r) {
    let snap = null; try { snap = JSON.parse(sessionStorage.getItem(SNAP) || 'null'); } catch { /* start with an empty chat */ }
    socket.emit('call-end');
    chatSpace = r.space || null; talk = r.talk || null;
    showScreen(chatEl); prepareChat();
    partner = r.partner; setChatState('chatting');
    if (snap && snap.name === partner.name) {
      for (const x of snap.items) {
        if (x.w === 'sys' || x.m) { addSys(x.t); continue; }
        const d = addMsg(x.t, x.w);
        if (!x.id) continue;
        if (x.w === 'me') { allowUnsend(d, x.id); setTick(d, 'sent'); } else { d.dataset.id = x.id; addTheirActions(d, x.id); }
      }
    }
    renderPartner(); startChatTimer(); if (r.since) { chatStart = (snap && snap.start) || r.since; tickChatTimer(); }
    socket.emit('perms', myPerms); scrollDown(true);
  }
  socket.on('hello', h => {
    me = h;
    if (token && !h.registered) { token = null; account = null; store.del('ochena.token'); } // expired login
    if (!h.registered && savedName && h.name !== savedName) {
      $('guestHint').textContent = 'That name is not available. Please choose another.';
      $('guestHint').className = 'field-hint bad';
    }
    renderIdentity();
  });
  socket.on('online', n => { $('onlineText').textContent = `${n} online`; $('searchOnline').textContent = `${n} ${n === 1 ? 'person' : 'people'} online now`; });
  socket.on('connect_error', err => {
    if (err && err.message === 'banned') goHome("You've been temporarily blocked after multiple reports.");
  });
  socket.on('banned', () => goHome("You've been temporarily blocked after multiple reports."));
  socket.on('disconnect', reason => {
    if (reason === 'io client disconnect') return;
    wasDisconnected = true; planNotice();
  });
  // Say something only when you are looking at the app and the internet has been gone for a few seconds
  let noticeTimer = null;
  function planNotice() {
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { if (socket.disconnected && !document.hidden && (chatState !== 'idle' || (OC.inRoom && OC.inRoom()))) $('reconnecting').hidden = false; }, 5000);
  }
  function hideReconnecting() { clearTimeout(noticeTimer); $('reconnecting').hidden = true; }

  function reconnectSocket() { socket.disconnect(); socket.connect(); }

  function renderIdentity() {
    setTimeout(() => OC.onAccount && OC.onAccount());
    if (!account && Number.isInteger(prefs.avatar)) me.avatar = prefs.avatar;
    sendPresence();
    const myName = account ? account.username : (savedName || me.name || '');
    setFace($('meFace'), me.avatar, prefs.gender, account && account.founder); $('meName').textContent = myName || 'You';
    setFace($('guestFace'), me.avatar, prefs.gender);
    setFace($('youFace'), me.avatar, prefs.gender);
    setFace($('searchFace'), me.avatar, prefs.gender);
    const gi = $('guestNameInput');
    if (document.activeElement !== gi && savedName) gi.value = savedName; // never blank a name that is still being saved
    const loggedIn = !!account;
    $('tabs').hidden = loggedIn;
    document.querySelectorAll('[data-panel]').forEach(p => {
      p.hidden = loggedIn ? p.dataset.panel !== 'me' : p.dataset.panel !== currentTab;
    });
    if (loggedIn) {
      setFace($('accFace'), account.avatar, prefs.gender);
      $('accName').textContent = account.username;
    }
    $('pfAvatarBlock').hidden = false;
    renderAvatarPick();
  }

  let currentTab = 'guest';
  document.querySelectorAll('#tabs [data-tab]').forEach(b => {
    b.onclick = () => {
      currentTab = b.dataset.tab;
      document.querySelectorAll('#tabs [data-tab]').forEach(x => x.setAttribute('aria-selected', String(x === b)));
      renderIdentity();
      const first = document.querySelector(`[data-panel="${currentTab}"] input`);
      if (first) first.focus();
    };
  });

  function applyAccount(acc) {
    account = acc;
    if (acc && acc.profile) {
      const p = acc.profile;
      prefs.gender = p.gender || null;
      prefs.matchWith = p.matchWith || prefs.matchWith;
      if (Array.isArray(p.interests) && p.interests.length) prefs.interests = p.interests.filter(x => ALLOWED_INTERESTS.includes(x)).slice(0, 5);
      savePrefs();
    }
    renderSegs(); renderChips(); renderIdentity();
  }

  // live username check
  let userCheckTimer = null;
  $('signupUser').addEventListener('input', () => {
    clearTimeout(userCheckTimer);
    const hint = $('userHint');
    const v = $('signupUser').value.trim();
    hint.className = 'field-hint';
    if (!v) { hint.textContent = '3–20 letters, numbers or _'; return; }
    hint.textContent = 'Checking…';
    userCheckTimer = setTimeout(async () => {
      try {
        const r = await api('/api/username-available?u=' + encodeURIComponent(v));
        if ($('signupUser').value.trim() !== v) return;
        hint.textContent = r.available ? `${v} is available` : r.reason;
        hint.className = 'field-hint ' + (r.available ? 'ok' : 'bad');
      } catch { hint.textContent = ''; }
    }, 400);
  });

  $('signupForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('signupError').textContent = '';
    try {
      const r = await api('/api/signup', { username: $('signupUser').value.trim(), password: $('signupPass').value });
      token = r.token; store.set('ochena.token', token);
      $('signupPass').value = '';
      applyAccount(r.account);
      saveProfileNow(); // keep the options they already picked
      reconnectSocket();
      showCode(r.code);
    } catch (err) { $('signupError').textContent = err.message; }
  });

  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    $('loginError').textContent = '';
    try {
      const r = await api('/api/login', { username: $('loginUser').value.trim(), password: $('loginPass').value });
      token = r.token; store.set('ochena.token', token);
      $('loginPass').value = '';
      applyAccount(r.account);
      reconnectSocket();
    } catch (err) { $('loginError').textContent = err.message; }
  });

  // ---------- one small form, used for a few things ----------
  let askDo = null;
  OC.ask = ({ title, note, go, fields, run }) => {
    $('askTitle').textContent = title; $('askNote').textContent = note || ''; $('askNote').hidden = !note; $('askGo').textContent = go; $('askError').textContent = '';
    const box = $('askFields'); box.innerHTML = '';
    for (const f of fields) {
      const el = document.createElement(f.area ? 'textarea' : 'input');
      el.className = 'field'; el.name = f.name; el.placeholder = f.label; el.setAttribute('aria-label', f.label); el.required = true; el.maxLength = f.max || 100; if (f.value) el.value = f.value;
      if (f.area) el.rows = 5; else el.type = f.type || 'text';
      el.autocomplete = f.auto || 'off';
      box.appendChild(el);
    }
    askDo = run; $('askSheet').classList.add('open');
    setTimeout(() => box.firstChild && box.firstChild.focus(), 200);
  };
  $('askForm').onsubmit = async e => {
    e.preventDefault();
    $('askError').textContent = ''; $('askGo').disabled = true;
    const v = Object.fromEntries([...$('askFields').children].map(x => [x.name, x.type === 'password' ? x.value : x.value.trim()]));
    try { await askDo(v); $('askSheet').classList.remove('open'); $('askFields').innerHTML = ''; } catch (err) { $('askError').textContent = err.message; }
    $('askGo').disabled = false;
  };
  for (const id of ['askSheet', 'codeSheet', 'blockSheet', 'reportSheet']) $(id).addEventListener('click', e => { if ((id !== 'codeSheet' && e.target.id === id) || e.target.closest('[data-close]')) $(id).classList.remove('open'); });
  // ask the server over the socket, as a promise
  OC.request = (ev, d) => new Promise((ok, no) => socket.timeout(10000).emit(ev, d, (err, r) => (err ? no(new Error('Check your connection and try again.')) : r && r.ok ? ok(r) : no(Object.assign(new Error((r && r.error) || 'That did not work. Try again.'), { field: r && r.field })))));
  function showCode(code) { if (!code) return; $('codeText').textContent = code; $('codeSheet').classList.add('open'); }
  $('codeCopy').onclick = async () => { try { await navigator.clipboard.writeText($('codeText').textContent); toast('Copied'); } catch { toast('Write it down'); } };
  $('forgotBtn').onclick = () => OC.ask({ title: 'Reset your password', go: 'Reset',
    fields: [{ name: 'username', label: 'Username', max: 20 }, { name: 'code', label: 'Recovery code', max: 30 }, { name: 'password', label: 'New password', type: 'password', auto: 'new-password' }],
    run: async v => { const r = await api('/api/recover', v); token = r.token; store.set('ochena.token', token); applyAccount(r.account); reconnectSocket(); showCode(r.code); } });
  const shutSettings = () => $('settingsSheet').classList.remove('open');
  $('setCode').onclick = () => { shutSettings(); OC.ask({ title: 'New recovery code', note: 'Your old code stops working.', go: 'Get code', fields: [{ name: 'password', label: 'Your password', type: 'password', auto: 'current-password' }], run: async v => showCode((await api('/api/recovery-code', v)).code) }); };
  $('setDelete').onclick = () => { shutSettings(); OC.ask({ title: 'Delete my account', note: 'Your friends, saved chats, letters and Meet profile are deleted now. This cannot be undone.', go: 'Delete for good', fields: [account && account.google ? { name: 'password', label: `Type your name: ${account.username}` } : { name: 'password', label: 'Your password', type: 'password', auto: 'current-password' }], run: async v => { await api('/api/delete-account', v); $('logoutBtn').click(); toast('Your account is deleted'); } }); };
  $('setFeedback').onclick = $('footFeedback').onclick = () => { shutSettings(); OC.ask({ title: 'Feedback', go: 'Send', fields: [{ name: 'text', label: 'What should we change?', area: true, max: 1000 }], run: async v => { await OC.request('feedback', v); toast('Thank you'); } }); };
  $('setBlocked').onclick = async () => {
    shutSettings(); $('blockSheet').classList.add('open');
    const paint = people => {
      $('blockList').innerHTML = people.length ? '' : '<p class="admin-empty">Nobody.</p>';
      people.forEach(b => {
        const row = document.createElement('div'); row.className = 'admin-row';
        const n = document.createElement('span'); n.textContent = b.name;
        const x = document.createElement('button'); x.type = 'button'; x.className = 'btn soft sm'; x.textContent = 'Unblock';
        x.onclick = () => socket.emit('unblock', { id: b.id }, () => paint(people.filter(y => y !== b)));
        row.append(n, x); $('blockList').appendChild(row);
      });
    };
    try { paint((await OC.request('blocks', {})).people); } catch (e) { $('blockList').textContent = e.message; }
  };

  $('logoutBtn').onclick = () => {
    token = null; account = null; store.del('ochena.token');
    currentTab = 'guest';
    document.querySelectorAll('#tabs [data-tab]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.tab === 'guest')));
    renderIdentity();
    reconnectSocket();
  };

  // ---------- guest name (kept on this device) ----------
  function setName(v) {
    return new Promise(resolve => {
      if (!socket.connected) return resolve({ ok: false, error: 'Not connected yet. Try again in a moment.' });
      socket.timeout(8000).emit('set-name', v, (err, r) => resolve(err ? { ok: false, error: 'Could not save your name. Try again.' } : r));
    });
  }
  let nameTimer = null;
  $('guestNameInput').addEventListener('input', () => {
    clearTimeout(nameTimer);
    const v = $('guestNameInput').value.trim();
    const hint = $('guestHint');
    if (v.length < 2) { hint.className = 'field-hint'; hint.textContent = ''; return; }
    nameTimer = setTimeout(async () => {
      const r = await setName(v);
      if ($('guestNameInput').value.trim() !== v) return;
      if (r.ok) {
        savedName = r.name; store.set('ochena.name', savedName); me.name = r.name;
        hint.className = 'field-hint'; hint.textContent = '';
        renderIdentity();
      } else { hint.className = 'field-hint bad'; hint.textContent = r.error; }
    }, 500);
  });

  // ---------- profile options ----------
  let profileTimer = null;
  function profileChanged() { if (account) { clearTimeout(profileTimer); profileTimer = setTimeout(saveProfileNow, 500); } }
  async function saveProfileNow() {
    if (!account) return;
    try {
      const r = await api('/api/profile', {
        avatar: account.avatar, gender: prefs.gender, purpose: prefs.purpose, matchWith: prefs.matchWith, interests: prefs.interests,
      });
      account = r.account;
    } catch { /* not critical */ }
  }

  function renderAvatarPick() {
    [$('avatarPick'), $('avatarGrid')].forEach(box => {
      box.innerHTML = '';
      AVATARS.forEach((a, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'avatar-opt'; setFace(b, i, prefs.gender);
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === me.avatar));
        b.setAttribute('aria-label', AVATAR_NAMES[i]);
        b.onclick = () => chooseAvatar(i);
        box.appendChild(b);
      });
    });
  }

  const SEGS = [['genderSeg', 'gender', true], ['matchSeg', 'matchWith', false], ['placeSeg', 'place', true]];
  function renderSegs() {
    SEGS.forEach(([id, key]) => $(id).querySelectorAll('button').forEach(b => {
      const on = prefs[key] === b.dataset.v;
      if (b.getAttribute('role') === 'radio') { b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
      else b.setAttribute('aria-pressed', String(on));
    }));
    $('matchHint').textContent = prefs.matchWith === 'strict-female' ? 'Only girls. You wait until one is free.' : '';
    $('matchHint').hidden = prefs.matchWith !== 'strict-female';
  }
  SEGS.forEach(([id, key, allowEmpty]) => {
    $(id).querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        let v = b.dataset.v;
        if (allowEmpty && prefs[key] === v) v = null;
        prefs[key] = v; savePrefs(); renderSegs(); profileChanged(); sendPresence();
        if (key === 'gender') renderIdentity();
        if (key === 'place' && v === 'city' && !prefs.city) { toast('Choose your city first'); $('cityInput').focus(); }
        if (key === 'place' && v === 'campus' && !prefs.campus) { toast('Choose your university first'); $('campusInput').focus(); }
      };
    });
  });

  // Interests: tap to pick from the list (up to 5); no free typing
  const ICHIPS = [...document.querySelectorAll('#ichips .ichip')];
  const ALLOWED_INTERESTS = ICHIPS.map(c => c.dataset.i);
  prefs.interests = (prefs.interests || []).filter(x => ALLOWED_INTERESTS.includes(x)).slice(0, 5);
  function renderChips() {
    const full = prefs.interests.length >= 5;
    ICHIPS.forEach(c => {
      const on = prefs.interests.includes(c.dataset.i);
      c.setAttribute('aria-pressed', String(on));
      c.disabled = full && !on;
    });
    $('iCount').textContent = `${prefs.interests.length} of 5`;
    $('iPicked').textContent = prefs.interests.length ? prefs.interests.join(', ') : '';
  }
  $('iToggle').onclick = () => {
    const open = $('iToggle').getAttribute('aria-expanded') !== 'true';
    $('iToggle').setAttribute('aria-expanded', String(open));
    $('ichips').hidden = !open;
  };
  ICHIPS.forEach(c => {
    c.onclick = () => {
      const i = c.dataset.i, at = prefs.interests.indexOf(i);
      if (at >= 0) prefs.interests.splice(at, 1);
      else if (prefs.interests.length < 5) prefs.interests.push(i);
      savePrefs(); renderChips(); profileChanged();
    };
  });

  // =====================================================================
  // Matching + chat
  // =====================================================================
  $('tapStart').onclick = () => { chatSpace = null; wantCampus = null; $('startForm').requestSubmit(); };
  $('startForm').addEventListener('submit', async e => {
    e.preventDefault();
    chatSpace = null; wantCampus = null; // the home form is the everyday pool
    $('homeError').textContent = '';
    if (!account) {
      let v = $('guestNameInput').value.trim();
      if (v.length < 2) v = autoName();
      let r = await setName(v);
      if (!r.ok && v !== $('guestNameInput').value.trim()) r = await setName(autoName(true)); // the made-up name was taken: try another
      if (!r.ok) { $('homeError').textContent = r.error; $('guestNameInput').focus(); return; }
      savedName = r.name; store.set('ochena.name', savedName); me.name = r.name;
    }
    if (false) {
      $('homeError').textContent = 'Please confirm you are 18+ and agree to the rules.';
      const a = document.querySelector('.agree');
      a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake');
      return;
    }
    renderIdentity();
    store.set('ochena.agreed', '1');
    if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
    try { // created on a tap so the ringtone is allowed to play later
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx && !uiCtx) uiCtx = new Ctx();
      if (uiCtx) uiCtx.resume().catch(() => {});
    } catch { /* no ringtone */ }
    if (OC.pendingRoom && OC.joinRoom) {
      const id = OC.pendingRoom; OC.pendingRoom = null;
      history.replaceState(null, '', '/');
      $('startBtn').textContent = $('startBtn2').textContent = 'Start chatting';
      OC.joinRoom(id);
      return;
    }
    showScreen(chatEl);
    find();
    setChatState('searching');
  });

  const NAV_OF = { home: 'home', chat: 'home', rooms: 'rooms', room: 'rooms', friends: 'friends', help: 'help',
    chithi: 'chithi', spaces: 'spaces', support: 'spaces', games: 'spaces', radio: 'spaces', campus: 'spaces', meet: 'meet', talk: 'talk' };
  const navOf = el => {
    if (el.id === 'chat' && dm) return 'friends';
    if (el.id === 'chat' && chatSpace) return chatSpace === 'voicematch' || chatSpace === 'subject' ? 'talk' : 'spaces';
    if ((el.id === 'rooms' || el.id === 'room') && OC.roomKind !== 'voice') return OC.roomKind === 'video' ? 'vrooms' : 'spaces';
    return NAV_OF[el.id];
  };
  function showScreen(el) {
    document.querySelectorAll('main.screen').forEach(x => x.classList.toggle('active', x === el));
    document.querySelectorAll('[data-nav]').forEach(b => b.setAttribute('aria-current', navOf(el) === b.dataset.nav ? 'page' : 'false'));
    document.body.dataset.screen = el.id;
    if (el === homeEl && typeof refreshWho === 'function') setTimeout(refreshWho, 50);
    window.scrollTo({ top: 0 });
  }
  // No name typed? Use a friendly made-up one, so nobody is stopped at the door.
  const NAME_A = ['Quiet', 'Sleepy', 'Brave', 'Lazy', 'Happy', 'Curious', 'Shy', 'Lucky', 'Calm', 'Wild', 'Moody', 'Kind'];
  const NAME_B = ['Owl', 'Tiger', 'Koel', 'Panda', 'Fox', 'Doyel', 'Cat', 'Moyna', 'Bear', 'Rabbit', 'Deer', 'Shalik'];
  function autoName(fresh) {
    if (!fresh && me.name && !/^Guest\b/.test(me.name)) return me.name;
    const pick = a => a[Math.floor(Math.random() * a.length)];
    return `${pick(NAME_A)} ${pick(NAME_B)}${fresh ? ' ' + Math.floor(10 + Math.random() * 90) : ''}`.slice(0, 20);
  }
  function ensureReady() {
    if (account || savedName) return true;
    const v = ($('guestNameInput').value || '').trim();
    const name = v.length >= 2 ? v : autoName();
    savedName = name; store.set('ochena.name', savedName); me.name = name;
    setName(name).then(r => {
      if (r && r.ok) { savedName = r.name; store.set('ochena.name', r.name); me.name = r.name; }
      else setName(autoName(true)).then(r2 => { if (r2 && r2.ok) { savedName = r2.name; store.set('ochena.name', r2.name); me.name = r2.name; } });
      renderIdentity();
    });
    return true;
  }
  function go(where) {
    const inRoom = OC.inRoom && OC.inRoom();
    if (dm) { if (callState !== 'none' && !confirm('End this call?')) return; leaveStranger(); }
    if (where === 'help') { showScreen($('help')); return; }
    // pages you can open in the middle of a chat (it keeps going)
    if (['chithi', 'spaces', 'games', 'support', 'radio', 'meet', 'talk', 'campus'].includes(where)) {
      if (where === 'support' && chatState !== 'idle' && !(OC.sosWaiting && OC.sosWaiting())) {
        if (!confirm('Leave this chat to ask for support?')) return;
        leaveStranger();
      }
      showScreen($(where));
      if (where === 'chithi' && OC.loadChithi) OC.loadChithi();
      if (where === 'games' && OC.openGames) OC.openGames();
      if (where === 'radio' && OC.openRadio) OC.openRadio();
      if (where === 'meet' && OC.openMeet) OC.openMeet();
      if (where === 'talk') renderTalk();
      if (where === 'campus') renderCampus();
      return;
    }
    if (where === 'home') {
      if (chatState !== 'idle' && !chatEl.classList.contains('active')) { showScreen(chatEl); setChatState(chatState); return; }
      if (chatState === 'searching') { goHome(); return; }
      if (chatState !== 'idle') { if (chatState !== 'ended' && !confirm('Leave this chat?')) return; goHome(); return; }
      showScreen(homeEl); return;
    }
    if (!ensureReady()) return;
    if (chatState === 'searching') leaveStranger();
    else if (chatState !== 'idle') { if (chatState !== 'ended' && !confirm('Leave this chat?')) return; leaveStranger(); }
    if (where === 'rooms') OC.openRooms('voice'); else if (where === 'vrooms') OC.openRooms('video');
    else if (where === 'spicy') OC.openRooms('spicy'); else if (where === 'adulting') OC.openRooms('adulting');
    else OC.openFriends();
    if (inRoom && where === 'friends') toast('You are still in the voice room. Open Rooms to go back.');
  }
  document.querySelectorAll('[data-nav]').forEach(b => { b.onclick = () => go(b.dataset.nav); });

  // ---- adults-only spaces: Liberal++ and Adulting (separate 1:1 pool and rooms) ----
  var chatSpace = null; // var: read by navOf before this line runs
  const GATE = {
    liberal: { chip: 'Liberal++', title: 'Liberal++ is adults only', sub: 'Bold, flirty and open-minded talk between consenting grown-ups. Before you go in:',
      rules: ['You are 18 or older. Anyone under 18 is removed and blocked.', 'Consent first, every time. If someone says stop, stop.', 'No unwanted photos. Media stays off until you allow it.', 'Never record, screenshot or share anyone without permission.', 'No harassment, threats or hate. Five reports gets someone banned.'] },
    adulting: { chip: 'Adulting', title: 'Adulting is adults only', sub: 'An exclusive corner for bold, flirty talk between consenting adults. Before you go in:',
      rules: ['You are 18 or older. Anyone under 18 is removed and blocked.', 'Consent first, every time. If someone says stop, stop.', 'No unwanted photos. Media stays off until you allow it.', 'Never record, screenshot or share anyone without permission.', 'Five reports gets someone banned. Use Report freely.'] },
  };
  const gateOk = sp => { try { return sessionStorage.getItem('ochena.18.' + sp) === '1'; } catch { return false; } };
  let afterGate = null, gateSpace = null;
  function askGate(sp, then) {
    if (gateOk(sp)) { then(); return; }
    const g = GATE[sp]; gateSpace = sp; afterGate = then;
    $('gateChip').textContent = g.chip; $('spicyTitle').textContent = g.title; $('gateSub').textContent = g.sub;
    $('spicyYes').textContent = g.yes || "I'm 18+, enter";
    const ul = $('gateRules'); ul.innerHTML = '';
    g.rules.forEach(r => { const li = document.createElement('li'); li.textContent = r; ul.appendChild(li); });
    $('spicyGate').dataset.space = sp;
    $('spicyGate').classList.add('open');
  }
  $('spicyYes').onclick = () => {
    try { sessionStorage.setItem('ochena.18.' + gateSpace, '1'); } catch { /* fine */ }
    $('spicyGate').classList.remove('open');
    const f = afterGate; afterGate = null; if (f) f();
  };
  $('spicyNo').onclick = () => { $('spicyGate').classList.remove('open'); afterGate = null; };
  function startSpaceChat(sp) {
    if (!GATE[sp]) return;
    if (!ensureReady()) return;
    askGate(sp, () => {
      if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
      if (chatState !== 'idle') leaveStranger();
      chatSpace = sp;
      showScreen(chatEl);
      find();
      setSearchText(`Looking for someone in ${SPACE_LABEL[sp]}…`, 'Only people in this space are matched with you');
    });
  }
  document.querySelectorAll('[data-space-chat]').forEach(b => { b.onclick = () => startSpaceChat(b.dataset.spaceChat); });
  let toastTimer = null;
  function toast(text) {
    const t = $('toast');
    t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  function setChatState(s) {
    chatState = s;
    $('partnerBar').dataset.state = s;
    const searching = s === 'searching' && chatEl.classList.contains('active');
    const wasOpen = $('searchScreen').classList.contains('open');
    $('searchScreen').classList.toggle('open', searching);
    if (searching && !wasOpen && typeof refreshWho === 'function') setTimeout(refreshWho, 30);
    document.body.classList.toggle('searching', searching);
    if (s !== 'searching') setSearchText();
  }
  function setSearchText(title, sub) {
    if (!title && bySubject()) title = subjectOf(prefs.talkTopic).title;
    else if (!title && wantCampus) title = `Someone from ${wantCampus}`;
    else if (!title && chatSpace) { title = `Looking for someone in ${SPACE_LABEL[chatSpace]}…`; }
    $('searchTitle').textContent = title || 'Looking for someone…';
    $('searchSub').textContent = sub || '';
    $('searchSub').hidden = !sub;
  }
  $('searchScreen').hidden = false;
  $('searchStop').onclick = () => goHome();

  // ---- good vibes: thumbs up / down for the person you just talked to ----
  let lastChat = null;
  function noteChatEnd() {
    if (partner && chatState === 'chatting' && chatStart && Date.now() - chatStart > 15000) lastChat = { name: partner.name };
  }
  function showVibe() {
    $('vibeRate').hidden = !lastChat;
    if (lastChat) $('vibeName').textContent = lastChat.name;
  }
  $('vibeRate').addEventListener('click', e => {
    const b = e.target.closest('[data-vibe]'); if (!b || !lastChat) return;
    socket.emit('vibe', { up: b.dataset.vibe === '1' });
    b.classList.add('picked'); lastChat = null;
    setTimeout(() => { $('vibeRate').hidden = true; b.classList.remove('picked'); }, 700);
  });
  function prepareChat() {
    noteChatEnd(); showVibe();
    clearTimeout(retryTimer);
    stopChatTimer(); hideStarters(); clearReply(); resetChatExtras();
    endCallLocal(null);
    cancelRecording();
    clearMessages();
    partner = null;
    friendBtn.setAttribute('aria-pressed', 'false');
    reqLeft = { calls: MAX_REQUESTS, video: MAX_REQUESTS, media: MAX_REQUESTS, links: MAX_REQUESTS };
    myPerms = { calls: !!prefs.allowCalls, video: !!prefs.allowVideo, media: !!prefs.allowMedia, links: !!prefs.allowLinks };
    allowCallsEl.checked = myPerms.calls; allowVideoEl.checked = myPerms.video; allowMediaEl.checked = myPerms.media; allowLinksEl.checked = myPerms.links;
    game = null;
    setChatState('searching');
    renderPartner();
  }
  var wantCampus = null; // "someone from BUET", chosen on the Campus page
  const bySubject = () => chatSpace === 'voicematch' || chatSpace === 'subject';
  const findPayload = () => ({
    gender: prefs.gender, purpose: prefs.purpose, matchWith: prefs.matchWith, interests: prefs.interests,
    avatar: account ? account.avatar : (Number.isInteger(prefs.avatar) ? prefs.avatar : undefined), perms: myPerms,
    age: prefs.age || null, city: prefs.city || null, lang: null, mood: prefs.mood || null, mbti: prefs.mbti || null, campus: prefs.campus || null, wantCampus, space: chatSpace,
    topic: bySubject() ? subjectOf(prefs.talkTopic).id : null, role: bySubject() ? prefs.talkRole || 'both' : null,
    place: prefs.place || null, tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  function find() {
    prepareChat();
    clearTimeout(busyTimer);
    if (wantCampus) busyTimer = setTimeout(() => { if (chatState === 'searching' && wantCampus) setSearchText('Anyone who is here now'); }, 25000);
    if (bySubject()) { clearTalkTimer(); busyTimer = setTimeout(() => { if (chatState === 'searching' && bySubject()) setSearchText('Anyone who is here now'); }, 12000); }
    if (!socket.connected) return; // 'connect' will call find()
    socket.emit('find', findPayload());
  }
  var busyTimer = null;

  // ---- Campus: every university, and how many people from it are here ----
  let campusNow = {};
  function renderCampus() {
    const list = [...new Set([...LISTS.CAMPUSES, ...Object.keys(campusNow)])];
    if (document.activeElement !== $('campusMine')) $('campusMine').value = prefs.campus || '';
    $('campusGrid').replaceChildren(...list.map(c => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'campus-tile' + (prefs.campus === c ? ' mine' : '');
      const n = document.createElement('b'), k = document.createElement('small'); n.textContent = c; k.textContent = campusNow[c] ? `${campusNow[c]} here` : '';
      b.append(n, k);
      b.onclick = () => OC.actions(c, [
        { label: `Chat with someone from ${c}`, run: () => campusChat(c) },
        { label: `${c} chithi`, run: () => { go('chithi'); OC.wallFor(c); } },
        ...(prefs.campus === c ? [] : [{ label: `I am from ${c}`, run: () => { prefs.campus = c; syncAbout(); aboutChanged({ campus: c }); renderCampus(); } }]),
      ]);
      return b;
    }));
  }
  function campusChat(c) {
    if (!ensureReady()) return;
    if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
    if (chatState !== 'idle') leaveStranger();
    chatSpace = null; wantCampus = c;
    showScreen(chatEl); find(); setSearchText(`Someone from ${c}`);
  }
  // ---- Voice: pick a subject, say whether you want to share or listen, and talk ----
  let voiceScene = null, homeScene = null, callScene = null;
  function paintStage(el, t) {
    const c = t.colors;
    for (const [k, v] of [['--s-bg', c.bg], ['--s-panel', c.panel], ['--s-ink', c.ink], ['--s-soft', c.soft], ['--s-accent', c.accent], ['--s-on', c.onAccent]]) el.style.setProperty(k, v);
  }
  // a quiet, made-up conversation, so the picture breathes before anyone speaks
  const idleLevels = () => { const n = performance.now() / 1000; return [Math.max(0, Math.sin(n * 1.1)) * .4, Math.max(0, Math.sin(n * 1.1 + Math.PI)) * .4]; };
  SUBJECTS.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.v = t.id;
    b.style.setProperty('--dot', t.colors.bg); b.style.setProperty('--dot2', t.colors.accent);
    const i = document.createElement('i'), n = document.createElement('b'), c = document.createElement('small');
    n.textContent = t.title;
    b.append(i, n, c);
    $('talkTopic').appendChild(b);
  });
  function renderTalk() {
    const av = account ? account.avatar : prefs.avatar;
    setFace($('talkFaceIcon'), Number.isInteger(av) ? av : me.avatar, prefs.gender);
    $('talkName').textContent = account ? account.username : (savedName || me.name || 'Guest');
    const t = subjectOf(prefs.talkTopic);
    $('talkTopic').querySelectorAll('button').forEach(b => { const on = b.dataset.v === t.id; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; if (on) { const box = $('talkTopic'); if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); } });
    $('roleSeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === (prefs.talkRole || 'both'))));
    $('voiceTitle').textContent = t.title; $('voiceBlurb').textContent = t.blurb;
    paintStage($('voiceStage'), t);
    if (!voiceScene) { voiceScene = makeScene($('voiceScene'), idleLevels); voiceScene.here(true); }
    voiceScene.set(t);
    $('talkHideIp').checked = !!prefs.hideIp;
    $('talkOnline').textContent = $('onlineText').textContent;
  }
  function paintDoor() {
    const t = subjectOf(prefs.talkTopic);
    paintStage($('doorVoice'), t);
    if (!homeScene) { homeScene = makeScene($('homeScene'), idleLevels); homeScene.here(true); }
    homeScene.set(t);
  }
  $('talkTopic').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'); if (!b) return;
    prefs.talkTopic = b.dataset.v; savePrefs(); renderTalk(); paintDoor();
  });
  $('talkTopic').addEventListener('keydown', e => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!step) return;
    e.preventDefault();
    const i = (SUBJECTS.indexOf(subjectOf(prefs.talkTopic)) + step + SUBJECTS.length) % SUBJECTS.length;
    prefs.talkTopic = SUBJECTS[i].id; savePrefs(); renderTalk(); paintDoor(); $('talkTopic').children[i].focus();
  });
  $('roleSeg').addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { prefs.talkRole = b.dataset.v; savePrefs(); renderTalk(); } });
  $('talkFace').onclick = () => { renderAvatarPick(); $('avatarSheet').classList.add('open'); };
  $('avatarDone').addEventListener('click', () => { if (document.body.dataset.screen === 'talk') renderTalk(); });
  $('talkHideIp').onchange = e => { prefs.hideIp = e.target.checked; savePrefs(); if ($('setHideIp')) $('setHideIp').checked = prefs.hideIp; };
  function findBySubject(space) {
    if (!ensureReady()) return;
    if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
    if (chatState !== 'idle') leaveStranger();
    if (space === 'voicematch' && OC.pauseRadio) OC.pauseRadio();
    chatSpace = space;
    showScreen(chatEl);
    find();
    setSearchText(subjectOf(prefs.talkTopic).title);
  }
  $('talkGo').onclick = () => findBySubject('voicematch');
  $('talkText').onclick = () => findBySubject('subject');
  // what you talk about: a question for both, in the call and in the chat
  let talk = null; // { topic, prompt }
  const talkQuestion = () => { const q = subjectOf(talk.topic).prompts; return q[talk.prompt % q.length]; };
  function paintTalk() {
    const on = !!(talk && partner && chatSpace === 'voicematch' && callState !== 'none' && !callVideo);
    $('callSceneBox').hidden = !on; callPanel.classList.toggle('has-scene', on);
    if (!on) return;
    const t = subjectOf(talk.topic);
    paintStage(callPanel, t);
    if (!callScene) callScene = makeScene($('callScene'), () => [muted ? 0 : loud(localAnalyser), loud(remoteAnalyser)]);
    callScene.set(t); callScene.here(callState === 'active');
    $('csName').textContent = partner.name;
    $('csRole').textContent = { share: 'wants to share', listen: 'is here to listen' }[partner.role] || t.title;
    $('csQ').textContent = talkQuestion();
  }
  const lbuf = new Float32Array(512);
  function loud(an) { // how loud someone is right now, 0 to 1
    if (!an) return 0;
    an.getFloatTimeDomainData(lbuf);
    let n = 0; for (const v of lbuf) n += v * v;
    return Math.min(1, Math.sqrt(n / lbuf.length) * 5);
  }
  $('csNext').onclick = () => socket.emit('prompt');
  $('csMore').onclick = () => { socket.emit('talk-more'); $('csMore').setAttribute('aria-pressed', 'true'); $('csMore').textContent = 'Waiting for them'; };
  socket.on('talk-more-asked', () => { if (partner) toast(`${partner.name} wants to stay longer`); buzz(30); $('csMore').classList.add('asked'); });
  socket.on('talk-unlimited', () => { clearTalkTimer(); talk && (talk.free = true); $('csMore').hidden = true; toast('No time limit now'); playSound('match'); });
  socket.on('prompt', ({ n }) => {
    if (!talk || !partner) return;
    talk.prompt = n; paintTalk();
    $('topicChip').textContent = talkQuestion();
  });
  var talkTimers = [];
  function clearTalkTimer() { talkTimers.forEach(clearTimeout); talkTimers = []; }
  function startTalkTimer() {
    clearTalkTimer();
    talkTimers.push(setTimeout(() => { if (callState === 'active') toast('30 seconds left'); }, 270000));
    talkTimers.push(setTimeout(() => {
      if (callState !== 'active') return;
      socket.emit('call-end'); endCallLocal(null);
      addSys("Time's up.", 'common');
      playSound('match');
    }, 300000));
  }

  socket.on('waiting', () => { if (chatState === 'searching') renderPartner(); });

  socket.on('matched', ({ partner: p, common, direct, support, space, caller, talk: tk }) => {
    if (dm) leaveStranger();
    clearTimeout(busyTimer);
    if (support) { showScreen(chatEl); if (chatState === 'idle') prepareChat(); }
    if (support) chatSpace = null; else if (space !== undefined) chatSpace = space || null;
    if (OC.sosMatched) OC.sosMatched(support);
    if (chatState === 'idle' && direct && (outgoing || answering)) { showScreen(chatEl); prepareChat(); }
    if (direct && partner) { endCallLocal(null); partner = null; } // switched over from another chat
    if (!direct && outgoing) socket.emit('direct-cancel'); // matched with someone else while waiting
    playSound('match'); buzz([40, 50, 40]);
    outgoing = null; answering = false; $('outgoing').hidden = true;
    if (chatState === 'idle') { socket.emit('leave'); return; }
    clearTimeout(retryTimer);
    partner = p; talk = tk || null;
    $('csMore').hidden = false; $('csMore').classList.remove('asked'); $('csMore').setAttribute('aria-pressed', 'false'); $('csMore').textContent = 'Stay longer';
    setChatState('chatting');
    clearMessages();
    { // who they are, in one line (the chips under the name can be cut off on small phones)
      const who = [p.gender === 'female' ? 'Female' : p.gender === 'male' ? 'Male' : '', p.age ? String(p.age) : '', p.city || '', ''].filter(Boolean);
      addSys(`You're now talking to ${p.name}${who.length ? `: ${who.join(', ')}` : ''}.`);
    }
    const bits = [];
    if (common && common.purpose) bits.push(`You're both here for ${PURPOSE_LABEL[common.purpose]}.`);
    if (common && common.interests && common.interests.length) bits.push(`Shared interests: ${common.interests.join(', ')}.`);
    if (bits.length) addSys(bits.join(' '), 'common');
    if (support && support.role === 'asked') addSys(`${p.name} answered your call and is here to listen. Take your time.`, 'support');
    if (support && support.role === 'helper') {
      addSys(support.level === 'urgent'
        ? 'This person said they may be thinking about suicide. Listen, stay calm and kind, and ask how they are. Gently share Kaan Pete Roi 09612-119911 (3 pm to 3 am) or 999 if they could be in danger.'
        : 'This person is having a hard time. Listen more than you talk, don\'t judge, and let them lead.', 'support');
    }
    // "Hi" pops up, ready to send with one tap; next to it, today's question
    $('hiChip').hidden = chatSpace === 'voicematch';
    $('topicChip').textContent = talk ? talkQuestion() : todayTopic();
    $('topicChip').hidden = chatSpace === 'voicematch';
    if (chatSpace === 'voicematch') {
      addSys(talk ? subjectOf(talk.topic).title : 'Voice', 'common');
      if (caller) setTimeout(() => { if (partner === p && callState === 'none') startCall(false); }, 700);
    } else if (chatSpace === 'subject' || talk) addSys(`${subjectOf(talk ? talk.topic : prefs.talkTopic).title}${{ share: `. ${p.name} wants to share`, listen: `. ${p.name} is here to listen` }[p.role] || ''}.`, 'common');
    else if (chatSpace) addSys(`You're in ${SPACE_LABEL[chatSpace]}. Keep it consensual, and use Report if anyone crosses a line.`, 'common');
    renderPartner();
    startChatTimer(); showStarters(); clearReply();
    msgInput.focus({ preventScroll: true });
  });

  socket.on('partner-left', () => {
    noteChatEnd(); showVibe();
    stopChatTimer(); hideStarters(); clearReply(); resetChatExtras();
    if (chatState === 'idle') return;
    const name = partner ? partner.name : 'Stranger';
    endCallLocal(null);
    cancelRecording();
    partner = null; talk = null;
    if (prefs.autoNext === false) { chatEnded(name); return; }
    setChatState('searching');
    renderPartner();
    setSearchText(`${name} left the chat`);
    retryTimer = setTimeout(() => { find(); setSearchText(`${name} left the chat`); }, 1200);
  });

  // "Find the next person by itself" is off: stop here and let them choose
  function chatEnded(name) {
    setChatState('ended');
    renderPartner();
    addSys(`${name} left the chat.`);
    gameCard('', '', [{ label: 'Find someone new', kind: 'primary', onClick: () => find() }, { label: 'Home', kind: 'ghost', onClick: () => goHome() }], 'ended');
  }
  function renderPartner() {
    const on = !!partner;
    if (on) setFace($('pFace'), partner.avatar, partner.gender, partner.founder || partner.vip); else { $('pFace').textContent = '?'; $('pFace').classList.remove('female', 'founder'); }
    $('pName').textContent = on ? partner.name : chatState === 'ended' ? 'Chat ended' : 'Looking for someone…';
    const tags = $('pTags');
    tags.innerHTML = '';
    if (on) {
      if (dm) {
        addTag(partner.online ? 'Online' : 'Offline', false, partner.online ? 'on-tag' : 'off-tag');
        if (dm.mode === 'fade') addTag('Disappearing', false, 'fade-tag');
      }
      if (partner.away) addTag('Away', false, 'away-tag');
      if (partner.founder) addTag('Founder', false, 'founder-tag');
      else if (partner.vip) addTag(partner.vip, false, 'founder-tag');
      if (partner.friend && !dm) addTag('Friend', true);
      if (partner.gender && !dm) { addTag(GENDER_LABEL[partner.gender][0], false, 'g-dot g-' + partner.gender); tags.lastChild.setAttribute('aria-label', GENDER_LABEL[partner.gender]); tags.lastChild.title = GENDER_LABEL[partner.gender]; }
      if (partner.age) addTag(String(partner.age));
      if (partner.city) addTag(partner.city, partner.city === prefs.city);
      if (partner.campus) addTag(partner.campus, !!prefs.campus && partner.campus.toLowerCase() === prefs.campus.toLowerCase());
      if (partner.mbti) addTag(partner.mbti, partner.mbti === prefs.mbti);
      if (partner.days >= 3) addTag(`${partner.days} days here`, false, 'days-tag');
      if (partner.mood) addTag(MOOD_LABEL[partner.mood] || partner.mood);
      if (partner.vibes >= 3) addTag(`\u2665 ${partner.vibes}`, false, 'vibe-tag');
      if (chatSpace) addTag(talk ? subjectOf(talk.topic).title : SPACE_LABEL[chatSpace], false, 'space-tag');
    } else {
      addTag(chatState === 'searching' ? 'Searching…' : chatState === 'ended' ? 'Chat ended' : 'Not connected');
    }
    function addTag(text, hot, extra) {
      const t = document.createElement('span');
      t.className = 'tag' + (hot ? ' hot' : '') + (extra ? ' ' + extra : ''); t.textContent = text; tags.appendChild(t);
    }
    const founderChat = !!(on && partner.founder && !(account && account.founder));
    chatEl.classList.toggle('with-founder', !!(on && (partner.founder || partner.vip)));
    chatEl.classList.toggle('with-her', !!(on && partner.gender === 'female' && !partner.founder));
    chatEl.classList.toggle('with-him', !!(on && partner.gender === 'male' && !partner.founder));
    // people can't skip the founder: Next and Dislike are off (ending the chat and Report still work)
    nextBtn.classList.toggle('no-skip', founderChat); $('nextMini').classList.toggle('no-skip', founderChat);
    keepAlive(on || chatState === 'searching');
    const callsOk = on && partner.perms.calls;
    const mediaOk = on && partner.perms.media;
    callBtn.disabled = !on || callState !== 'none';
    callBtn.classList.remove('locked');
    $('callBadge').hidden = true; // calls always ring now; if they haven't switched calls on, it rings as a request
    callBtn.setAttribute('aria-label', 'Voice call');
    videoBtn.disabled = !on || callState !== 'none';
    const videoOk = on && !!partner.perms.video;
    videoBtn.classList.remove('locked');
    videoBtn.setAttribute('aria-label', 'Video call');
    friendBtn.hidden = !on || !!partner.friend;
    $('blockBtn').disabled = !on;
    $('tpVideo').classList.toggle('on', videoOk);
    plusBtn.disabled = $('photoBtn').disabled = $('playBtn').disabled = !on;
    attachBtn.disabled = voiceBtn.disabled = !on;
    attachBtn.title = mediaOk ? 'Send photo or video (max 10 MB)' : 'Ask to allow photos & media';
    voiceBtn.title = mediaOk ? 'Record voice message' : 'Ask to allow photos & media';
    for (const b of [attachBtn, $('photoBtn'), voiceBtn]) b.classList.toggle('ask', on && !mediaOk);
    msgInput.disabled = sendBtn.disabled = !on;
    $('emojiBtn').disabled = !on;
    if (!on) closeEmoji();
    if (!on) { msgInput.value = ''; showTyping(false); }
    reportBtn.disabled = !on;
    $('dislikeBtn').disabled = !on; $('menuDislike').disabled = !on; $('menuSnooze').disabled = !on;
    if (!on) hideOpeners();
    $('theirPerms').hidden = !on;
    $('tpCalls').classList.toggle('on', callsOk);
    $('tpMedia').classList.toggle('on', mediaOk);
    $('tpLinks').classList.toggle('on', on && !!partner.perms.links);
    $('typingText').textContent = on ? `${partner.name} is typing…` : 'Typing…';
    paintSend();
  }

  const noSkip = () => {
    if (!(partner && partner.founder && !(account && account.founder))) return false;
    toast(`${partner.name} is the founder of Ochenaa, so this chat can't be skipped. Tap back to end it.`);
    buzz(30); return true;
  };
  nextBtn.onclick = () => { if (noSkip()) return; if (chatState !== 'idle') find(); };
  // Dislike: skip, and don't get matched with them again for 5 minutes
  $('dislikeBtn').onclick = () => {
    if (noSkip()) return;
    if (!partner) return;
    const name = partner.name;
    socket.emit('dislike');
    find();
    setSearchText('Finding someone new…', `You won't be matched with ${name} for 5 minutes`);
  };
  stopBtn.onclick = () => goHome();
  $('chatBack').onclick = () => stopBtn.click();
  $('nextMini').onclick = () => nextBtn.click();
  $('menuMini').onclick = () => $('chatMenuBtn').click();
  $('menuDislike').onclick = () => { closeMenu(); $('dislikeBtn').click(); };
  $('menuSnooze').onclick = () => {
    closeMenu();
    if (!partner || noSkip()) return;
    socket.emit('snooze');
    leaveStranger(); find();
  };
  socket.on('snoozed', ({ name, minutes }) => toast(`Snoozed ${name} for ${minutes} minutes`));
  // Hi, today's question and a few openers sit in one row above the typing box. The row goes away as soon as either of you says something.
  function hideOpeners() { $('hiChip').hidden = true; $('topicChip').hidden = true; hideStarters(); }
  for (const ev of ['chat', 'sticker', 'media', 'poll', 'game', 'call-incoming']) socket.on(ev, hideOpeners);
  socket.on('draft', t => { if (t) hideOpeners(); });
  $('hiChip').onclick = () => sendText('Hi');
  const TOPICS = ['What made you smile today?', 'Cha or coffee?', 'Best food in your city?', 'One place you want to visit?', 'Last song you played?',
    'Morning person or night owl?', 'What are you learning these days?', 'Your comfort movie?', 'Rain or winter?', 'A small thing that makes your day?',
    'If you could live anywhere?', 'Favourite street food?', 'Books or series?', 'What would you do with a free day?', 'Best advice you ever got?',
    'Cricket or football?', 'Dream job as a kid?', 'Something you are proud of?', 'Your go-to adda spot?', 'One word for this week?'];
  function todayTopic() { const d = new Date(); return TOPICS[(d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate()) % TOPICS.length]; }
  $('topicChip').onclick = () => sendText($('topicChip').textContent);
  // the bars float over the messages, so the list needs room under and above them
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => {
      chatEl.style.setProperty('--chead', $('partnerBar').offsetHeight + 'px');
      chatEl.style.setProperty('--cdock', $('chatDock').offsetHeight + 'px');
    });
    ro.observe($('partnerBar')); ro.observe($('chatDock'));
  }
  reportBtn.onclick = () => { if (partner) $('reportSheet').classList.add('open'); };
  $('reportReasons').onclick = e => {
    const b = e.target.closest('[data-r]'); if (!b) return;
    $('reportSheet').classList.remove('open');
    if (!partner) return;
    socket.emit('report', { reason: b.dataset.r });
    find();
    setSearchText('Report sent');
  };
  // Block: for today (you don't meet again for 24 hours) or for good
  function askBlock() {
    if (!partner) return;
    const name = partner.name;
    const block = today => socket.emit('block', { today }, r => { if (!r || !r.ok) return toast('Try again in a moment'); toast(today ? `You won't meet ${name} today` : `${name} is blocked`); if (chatState !== 'idle') find(); });
    OC.actions(`Block ${name}?`, [{ label: 'Block for today', danger: true, run: () => block(true) }, { label: 'Block for good', danger: true, run: () => block(false) }]);
  }
  $('blockBtn').onclick = askBlock;
  $('menuBlock').onclick = () => { closeMenu(); askBlock(); };
  $('menuLetter').onclick = () => { closeMenu(); if (partner && OC.writeToPartner) OC.writeToPartner(partner); };
  document.addEventListener('keydown', e => {
    if (!chatEl.classList.contains('active') || e.key !== 'Escape' || dm || document.querySelector('.sheet-backdrop.open') || !$('playing').hidden) return;
    e.preventDefault(); nextBtn.click();
  });

  function leaveStranger(keepCall) {
    clearTimeout(retryTimer);
    stopChatTimer(); hideStarters(); clearReply(); resetChatExtras();
    if (keepCall !== true) endCallLocal(null);
    if (chatState !== 'idle' && socket.connected) socket.emit(dm ? 'dm-close' : 'leave');
    if (dm) { dm = null; try { sessionStorage.removeItem('ochena.dm'); } catch { /* private mode */ } document.body.classList.remove('in-dm', 'veiled'); if (OC.playEnd) OC.playEnd(); }
    cancelRecording();
    setChatState('idle');
    $('searchScreen').classList.remove('open');
    document.body.classList.remove('searching');
    partner = null; game = null;
    clearMessages(); dropSnap();
  }
  function goHome(errorText) {
    if (dm) { if (callState !== 'none' && !errorText && !confirm('End this call?')) return; leaveStranger(); if (!errorText) { OC.openFriends(); return; } }
    const sp = chatSpace, fromCampus = wantCampus;
    leaveStranger();
    chatSpace = null; wantCampus = null;
    if (fromCampus && !errorText) { go('campus'); return; }
    if (sp && !errorText) { go(sp === 'voicematch' || sp === 'subject' ? 'talk' : 'spaces'); return; }
    showScreen(homeEl);
    $('homeError').textContent = errorText || '';
  }

  // Size the chat to the visible screen, so the typing box sits just above the phone keyboard
  // Safari on iPhone fires viewport events many times a second while scrolling or typing.
  // Writing the height on every one made the page re-lay itself out and flicker, so: once per frame, and only when it really changed.
  let lastAppH = 0, lastTopH = 0, fitQueued = false;
  function fitViewportNow() {
    fitQueued = false;
    const vv = window.visualViewport;
    const h = Math.round(vv ? vv.height : window.innerHeight);
    if (Math.abs(h - lastAppH) > 1) { lastAppH = h; document.documentElement.style.setProperty('--app-h', h + 'px'); }
    const tb = document.querySelector('.topbar');
    const th = tb ? tb.offsetHeight : 0;
    if (th !== lastTopH) { lastTopH = th; document.documentElement.style.setProperty('--top-h', th + 'px'); }
    if (document.body.dataset.screen === 'chat' && window.scrollY > 0) window.scrollTo(0, 0);
  }
  function fitViewport() { if (!fitQueued) { fitQueued = true; requestAnimationFrame(fitViewportNow); } }
  fitViewportNow();
  window.addEventListener('resize', fitViewport, { passive: true });
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', fitViewport, { passive: true });
    if (!IOS) visualViewport.addEventListener('scroll', fitViewport, { passive: true });
  }
  msgInput.addEventListener('focus', () => setTimeout(() => { fitViewport(); scrollDown(true); }, 250));

  // =====================================================================
  // Profile details: age, city, mood, chat language (editable during a chat)
  // =====================================================================
  const okAge = v => { const n = Number(v); return Number.isInteger(n) && n >= 18 && n <= 99 ? n : null; };
  const isPreset = m => !m || !!MOOD_LABEL[m];
  function setMoodUi(sel, input, m) {
    sel.value = isPreset(m) ? (m || '') : '__custom';
    input.value = isPreset(m) ? '' : m;
    if ('hidden' in input && input.id === 'moodCustom') input.hidden = sel.value !== '__custom'; else input.disabled = sel.value !== '__custom';
  }
  function syncAbout() {
    $('ageInput').value = prefs.age || ''; $('cityInput').value = prefs.city || '';
    $('mbtiInput').value = prefs.mbti || ''; $('campusInput').value = $('campusMine').value = prefs.campus || '';
    setMoodUi($('moodInput'), $('moodCustom'), prefs.mood);
  }
  const cleanCustom = v => v.replace(/[^\p{L}\p{N} '\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  function aboutChanged(fields) {
    savePrefs(); sendPresence();
    if (partner) socket.emit('profile-update', fields, () => {});
  }
  $('ageInput').addEventListener('change', () => {
    const v = $('ageInput').value.trim();
    const a = v ? okAge(v) : null;
    if (v && !a) { $('ageInput').value = prefs.age || ''; toast('Age must be between 18 and 99'); return; }
    prefs.age = a; aboutChanged({ age: a });
  });
  $('cityInput').onchange = () => { prefs.city = $('cityInput').value || null; aboutChanged({ city: prefs.city }); };
  $('moodInput').onchange = () => {
    const v = $('moodInput').value;
    $('moodCustom').hidden = v !== '__custom';
    if (v === '__custom') { $('moodCustom').focus(); return; }
    prefs.mood = v || null; aboutChanged({ mood: prefs.mood });
  };
  $('moodCustom').onchange = () => {
    const v = cleanCustom($('moodCustom').value);
    $('moodCustom').value = v;
    prefs.mood = v.length >= 2 ? v : null; aboutChanged({ mood: prefs.mood });
  };
  const cleanCampus = v => { const t = String(v || '').replace(/[^\p{L}\p{N} .&'\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24); return t.length < 2 ? null : LISTS.CAMPUSES.find(x => x.toLowerCase() === t.toLowerCase()) || t; };
  $('mbtiInput').onchange = () => { prefs.mbti = $('mbtiInput').value || null; aboutChanged({ mbti: prefs.mbti }); };
  $('campusInput').onchange = $('campusMine').onchange = e => { prefs.campus = cleanCampus(e.target.value); syncAbout(); aboutChanged({ campus: prefs.campus }); };
  syncAbout();

  // the other person changed something mid-chat
  socket.on('partner-updated', ({ profile, changes }) => {
    if (!partner) return;
    const old = partner.name;
    partner = { ...partner, ...profile, perms: partner.perms, friend: partner.friend };
    changes.forEach(c => addSys(`${old} ${c}.`));
    renderPartner();
  });

  // ----- my profile sheet (top bar, or + menu during a chat) -----
  function openProfile() {
    $('pfName').value = account ? account.username : (savedName || me.name || '');
    $('pfName').disabled = !!account;
    $('pfName').title = account ? 'Account names can\'t be changed' : '';
    $('pfAge').value = prefs.age || ''; $('pfCity').value = prefs.city || '';
    $('pfCampus').value = prefs.campus || ''; $('pfMbti').value = prefs.mbti || '';
    setMoodUi($('pfMood'), $('pfMoodCustom'), prefs.mood);
    $('pfError').textContent = '';
    $('profileSub').textContent = partner ? `Changes show up for ${partner.name} straight away.` : 'Shown to the people you meet.';
    renderAvatarPick();
    $('profileSheet').classList.add('open');
  }
  $('pfMood').onchange = () => { $('pfMoodCustom').disabled = $('pfMood').value !== '__custom'; if (!$('pfMoodCustom').disabled) $('pfMoodCustom').focus(); };
  $('meChip').onclick = openProfile;
  $('meChip').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openProfile(); } };
  $('pfCancel').onclick = () => $('profileSheet').classList.remove('open');
  $('profileSheet').addEventListener('click', e => { if (e.target.id === 'profileSheet') $('profileSheet').classList.remove('open'); });
  $('profileForm').addEventListener('submit', e => {
    e.preventDefault();
    const ageRaw = $('pfAge').value.trim();
    const age = ageRaw ? okAge(ageRaw) : null;
    if (ageRaw && !age) { $('pfError').textContent = 'Age must be between 18 and 99.'; return; }
    const name = $('pfName').value.trim();
    if (!account && name.length < 2) { $('pfError').textContent = 'Your name needs at least 2 characters.'; return; }
    let mood = $('pfMood').value || null;
    if (mood === '__custom') { const c = cleanCustom($('pfMoodCustom').value); mood = c.length >= 2 ? c : null; }
    const fields = { age, city: $('pfCity').value || null, mood, lang: null, campus: cleanCampus($('pfCampus').value), mbti: $('pfMbti').value || null };
    if (!account) fields.name = name;
    socket.timeout(8000).emit('profile-update', fields, (err, r) => {
      if (err || !r) { $('pfError').textContent = 'Could not save. Try again.'; return; }
      if (!r.ok) { $('pfError').textContent = r.error; return; }
      Object.assign(prefs, { age: fields.age, city: fields.city, mood: fields.mood, lang: fields.lang, campus: fields.campus, mbti: fields.mbti });
      savePrefs(); syncAbout(); sendPresence();
      if (!account && r.name) { savedName = r.name; store.set('ochena.name', savedName); me.name = r.name; }
      renderIdentity();
      $('profileSheet').classList.remove('open');
      toast(partner ? 'Saved. They can see your changes.' : 'Profile saved');
    });
  });

  // ----- the other person's profile card -----
  function openPartnerCard() {
    if (!partner) return;
    setFace($('pcFace'), partner.avatar, partner.gender);
    $('pcName').textContent = partner.name;
    $('pcSince').textContent = (partner.registered ? 'Has an account' : 'Guest') + (chatStart ? `. Talking for ${sinceText()}` : '');
    const rows = [
      ['Gender', partner.gender ? GENDER_LABEL[partner.gender] : null], ['Age', partner.age], ['City', partner.city],
      ['University', partner.campus], ['MBTI', partner.mbti], ['Personality', MOOD_LABEL[partner.mood] || partner.mood], ['Chat language', LANG_LABEL[partner.lang]],
      ['Interests', (partner.interests || []).join(', ') || null],
      ['In common', (partner.interests || []).filter(x => prefs.interests.includes(x)).join(', ') || null],
    ];
    const dl = $('pcList'); dl.innerHTML = '';
    rows.forEach(([k, v]) => { if (!v) return; const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); });
    if (!dl.children.length) dl.innerHTML = '<dd class="pc-empty">They haven\'t shared any details.</dd>';
    $('partnerSheet').classList.add('open');
  }
  $('pName').addEventListener('click', openPartnerCard);
  $('pFace').addEventListener('click', openPartnerCard);
  $('pcClose').onclick = () => $('partnerSheet').classList.remove('open');
  $('partnerSheet').addEventListener('click', e => { if (e.target.id === 'partnerSheet') $('partnerSheet').classList.remove('open'); });

  // ----- chat timer -----
  let chatStart = 0, chatTimerInt = null;
  const sinceText = () => { const m = Math.floor((Date.now() - chatStart) / 60000); return m < 1 ? 'less than a minute' : m === 1 ? '1 minute' : `${m} minutes`; };
  function tickChatTimer() { const m = Math.floor((Date.now() - chatStart) / 60000); $('chatTimer').textContent = m < 1 ? 'Just now' : `${m} min`; }
  function startChatTimer() { chatStart = Date.now(); $('chatTimer').hidden = false; tickChatTimer(); clearInterval(chatTimerInt); chatTimerInt = setInterval(tickChatTimer, 15000); }
  function stopChatTimer() { chatStart = 0; clearInterval(chatTimerInt); $('chatTimer').hidden = true; }

  // ----- conversation starters -----
  const STARTERS = ['Hi! How is your day going?', 'Hey, what brings you to Ochenaa?', 'Hello! Where are you chatting from?',
    'Hi there. What have you been up to today?', 'Hey! Seen any good movies lately?', 'Hello! What kind of music are you into?',
    'Hi! Morning person or night owl?', 'Hey, what is something that made you smile this week?', 'Hi! Tea or coffee?'];
  function showStarters() {
    const box = $('starters');
    if (!prefs.starters || !partner) { box.hidden = true; return; }
    box.innerHTML = '';
    const common = (partner.interests || []).filter(x => prefs.interests.includes(x));
    const picks = STARTERS.slice().sort(() => Math.random() - .5).slice(0, common.length ? 2 : 3);
    if (common.length) picks.unshift(`Hi! I see you like ${common[0]} too. What got you into it?`);
    picks.forEach(t => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t;
      b.onclick = () => { if (sendText(t)) scrollDown(true); };
      box.appendChild(b);
    });
    box.hidden = false;
  }
  function hideStarters() { $('starters').hidden = true; }

  // ----- replies -----
  let replyTo = null;
  function startReply(d, id, mine) {
    const text = (d.dataset.text || d.textContent || '').slice(0, 140);
    replyTo = { id, text, mine };
    $('replyWho').textContent = mine ? 'Replying to yourself' : `Replying to ${partner ? partner.name : 'them'}`;
    $('replyText').textContent = text.replace(/[*_~`]([^*_~`\n]+)[*_~`]/g, '$1');
    $('replyBar').hidden = false;
    messagesEl.querySelectorAll('.msg-actions.open').forEach(x => x.classList.remove('open'));
    msgInput.focus();
  }
  function clearReply() {
    replyTo = null; $('replyBar').hidden = true;
    if (editing) { editing = null; msgInput.value = ''; fitInput(); paintSend(); $('replyBar').classList.remove('editing'); }
  }
  $('replyCancel').onclick = clearReply;
  function replyButton(d, id, mine) {
    const r = document.createElement('button');
    r.type = 'button'; r.className = 'act-reply'; r.textContent = 'Reply';
    r.onclick = ev => { ev.stopPropagation(); startReply(d, id, mine); };
    return r;
  }
  function addQuote(d, text, who, id) {
    const q = document.createElement('button');
    q.type = 'button'; q.className = 'quote';
    const b = document.createElement('b'); b.textContent = who;
    const t = document.createElement('span'); t.textContent = text.replace(/[*_~`]([^*_~`\n]+)[*_~`]/g, '$1');
    q.append(b, t);
    q.onclick = ev => {
      ev.stopPropagation();
      const o = messagesEl.querySelector(`.msg[data-id="${CSS.escape(id)}"]`);
      if (o) { o.scrollIntoView({ block: 'center', behavior: 'smooth' }); o.classList.remove('flash'); void o.offsetWidth; o.classList.add('flash'); }
    };
    d.prepend(q);
  }

  // ----- reactions on their messages -----
  const REACT_ICON = { heart: '\u2764\uFE0F', haha: '\u{1F602}', fire: '\u{1F525}', like: '\u{1F44D}', angry: '\u{1F621}' };
  const REACT_NAME = { heart: 'Love', haha: 'Haha', fire: 'Fire', like: 'Like', angry: 'Angry' };
  function showReaction(d, r) {
    let badge = d.querySelector('.react');
    if (!r) { if (badge) badge.remove(); return; }
    if (!badge) { badge = document.createElement('span'); badge.className = 'react'; d.appendChild(badge); }
    badge.textContent = REACT_ICON[r];
    badge.setAttribute('aria-label', REACT_NAME[r]);
    badge.dataset.r = r;
    badge.classList.remove('pop'); void badge.offsetWidth; badge.classList.add('pop');
  }
  function addTheirActions(d, id) {
    d.tabIndex = 0;
    d.setAttribute('aria-label', 'Their message. Tap to react or reply.');
    const bar = document.createElement('div');
    bar.className = 'msg-actions theirs';
    Object.keys(REACT_ICON).forEach(r => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'act-react'; b.dataset.r = r;
      b.setAttribute('aria-label', REACT_NAME[r]);
      b.textContent = REACT_ICON[r];
      b.onclick = ev => {
        ev.stopPropagation();
        const cur = d.querySelector('.react');
        const next = cur && cur.dataset.r === r ? null : r;
        showReaction(d, next);
        tell('react', { id, r: next });
        bar.classList.remove('open');
      };
      bar.appendChild(b);
    });
    bar.appendChild(replyButton(d, id, false));
    if (d.querySelector('.mtext') && !dm) bar.appendChild(actionButton('Copy', () => copyText(d)));
    d.after(bar);
    d._bar = bar;
    d.addEventListener('click', ev => {
      if (ev.target.closest('button, a, .vp, video')) return;
      if (d._swiped && Date.now() - d._swiped < 400) return;
      const open = !bar.classList.contains('open');
      messagesEl.querySelectorAll('.msg-actions.open').forEach(x => x.classList.remove('open'));
      bar.classList.toggle('open', open);
      if (open) setTimeout(() => bar.scrollIntoView({ block: 'nearest' }), 260);
    });
    d.addEventListener('dblclick', ev => { ev.preventDefault(); bar.querySelector('[data-r="heart"]').click(); });
  }
  socket.on('react', ({ id, r }) => {
    const d = messagesEl.querySelector(`.msg.me[data-id="${CSS.escape(id)}"]`);
    if (!d) return;
    showReaction(d, r);
    if (r && partner) { toast(`${partner.name} reacted ${REACT_NAME[r].toLowerCase()} to your message`); }
  });

  // ----- seen -----
  let unseen = null;
  function markSeen(id) { if (document.hidden) { unseen = id; return; } tell('seen', { id }); if (dm) messagesEl.querySelectorAll('.msg.them[data-fade]').forEach(fadeSoon); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && unseen && partner) { const id = unseen; unseen = null; markSeen(id); } });
  socket.on('seen', ({ id }) => {
    const mine = [...messagesEl.querySelectorAll('.msg.me[data-id]')];
    const at = mine.findIndex(x => x.dataset.id === id);
    (at >= 0 ? mine.slice(0, at + 1) : mine).forEach(x => { setTick(x, 'seen'); if (x.dataset.fade) fadeSoon(x); });
  });

  // ----- alerts: title count, soft sound, background notifications -----
  let unreadTitle = 0;
  const baseTitle = document.title;
  // Message sounds: four short styles, all quiet
  const SOUNDS = {
    soft: [['sine', 880, 660, 0, .25, .08]],
    pop: [['triangle', 520, 980, 0, .09, .10]],
    chime: [['sine', 1046.5, 1046.5, 0, .32, .06], ['sine', 1318.5, 1318.5, .12, .4, .05]],
    bubble: [['sine', 380, 920, 0, .14, .09], ['sine', 620, 1240, .1, .12, .05]],
    match: [['sine', 659.25, 659.25, 0, .22, .06], ['sine', 987.77, 987.77, .14, .34, .05]],
  };
  function audio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!uiCtx && Ctx) uiCtx = new Ctx();
    if (uiCtx && uiCtx.state === 'suspended') uiCtx.resume().catch(() => {});
    return uiCtx;
  }
  function playSound(name, force) {
    if (!prefs.sound && !force) return;
    try {
      const ctx = audio(); if (!ctx) return;
      (SOUNDS[name] || SOUNDS.soft).forEach(([type, f1, f2, at, len, peak]) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
        o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + len * .6);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + .015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .05);
      });
    } catch { /* no sound */ }
  }
  function blip() { playSound(prefs.soundStyle || 'soft'); }
  // Vibration, if the phone supports it and it's switched on
  function buzz(pattern) {
    if (prefs.vibrate === false || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch { /* not supported */ }
  }
  OC.buzz = buzz; OC.playSound = playSound;
  function alertNew(text) {
    blip();
    if (document.hidden) buzz(40);
    if (!document.hidden) return;
    unreadTitle++;
    document.title = `(${unreadTitle}) New message | Ochenaa`;
    if (prefs.notify && 'Notification' in window && Notification.permission === 'granted') {
      try { const n = new Notification('Ochenaa', { body: text.slice(0, 120), icon: '/logo-192.png', tag: 'ochena-msg' }); n.onclick = () => { window.focus(); n.close(); }; } catch { /* not supported */ }
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { unreadTitle = 0; document.title = baseTitle; } });

  // =====================================================================
  // Chat extras: time + sent/seen dots, formatting, swipe to reply, emoji,
  // stickers, edit, copy, vanish mode, polls, nudge, voice typing
  // =====================================================================
  function addMeta(d, mine) {
    if (!mine) return; // messages carry no time, only the sent and seen dots on your own
    const m = document.createElement('span'); m.className = 'mmeta';
    { const k = document.createElement('span'); k.className = 'ticks'; k.dataset.state = 'pending'; k.innerHTML = '<i></i><i></i>'; k.setAttribute('aria-label', 'Sending'); m.appendChild(k); }
    d.appendChild(m);
  }
  function setTick(d, state) {
    const k = d && d.querySelector('.ticks');
    if (!k || (k.dataset.state === 'seen' && state !== 'seen')) return;
    k.dataset.state = state;
    k.setAttribute('aria-label', state === 'seen' ? 'Seen' : state === 'sent' ? 'Sent' : 'Sending');
  }
  // *bold* _italic_ ~strike~ `code`
  function appendFormatted(el, text) {
    const re = /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|`[^`\n]+`)/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
      const tok = m[0], inner = tok.slice(1, -1);
      const tag = { '*': 'strong', '_': 'em', '~': 's', '`': 'code' }[tok[0]];
      const n = document.createElement(tag); n.textContent = inner; el.appendChild(n);
      last = m.index + tok.length;
    }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
  }
  function actionButton(label, fn) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'act-btn'; b.textContent = label;
    b.onclick = ev => { ev.stopPropagation(); messagesEl.querySelectorAll('.msg-actions.open').forEach(x => x.classList.remove('open')); fn(); };
    return b;
  }
  async function copyText(d) {
    try { await navigator.clipboard.writeText(d.dataset.text || ''); toast('Copied'); } catch { toast('Could not copy'); }
  }

  // ----- swipe a message to the right to reply -----
  let sw = null;
  messagesEl.addEventListener('pointerdown', e => {
    const d = e.target.closest('.msg.me[data-id], .msg.them[data-id]');
    if (!d || e.button > 0 || e.target.closest('button, a, canvas, video, .vp, input')) return;
    sw = { d, x: e.clientX, y: e.clientY, dx: 0, active: false, pid: e.pointerId };
  });
  messagesEl.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.pid) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.active) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
      if (dx > 12 && dx > Math.abs(dy) * 1.2) {
        sw.active = true;
        try { sw.d.setPointerCapture(e.pointerId); } catch { /* fine */ }
        sw.d.classList.add('swiping');
      } else return;
    }
    sw.dx = Math.max(0, Math.min(dx, 90));
    sw.d.style.transform = `translateX(${sw.dx}px)`;
    sw.d.style.setProperty('--sw', Math.min(1, sw.dx / 55).toFixed(2));
    sw.d.classList.toggle('sw-ready', sw.dx >= 55);
  });
  function endSwipe() {
    if (!sw) return;
    const { d, dx, active } = sw; sw = null;
    if (!active) return;
    d.classList.remove('swiping', 'sw-ready'); d.style.transform = ''; d.style.removeProperty('--sw');
    d._swiped = Date.now();
    if (dx >= 55 && d.dataset.id) {
      startReply(d, d.dataset.id, d.classList.contains('me'));
      buzz(12);
    }
  }
  messagesEl.addEventListener('pointerup', endSwipe);
  messagesEl.addEventListener('pointercancel', endSwipe);

  // ----- edit your own message -----
  let editing = null;
  function startEdit(d, id) {
    if (!partner) return;
    const sentAt = Number(d.dataset.at || Date.now());
    if (Date.now() - sentAt > 10 * 60 * 1000) { toast('Messages can be edited for 10 minutes'); return; }
    replyTo = null;
    editing = { d, id };
    $('replyBar').classList.add('editing');
    $('replyWho').textContent = 'Editing your message';
    $('replyText').textContent = d.dataset.text || '';
    $('replyBar').hidden = false;
    msgInput.value = d.dataset.text || ''; fitInput(); paintSend(); msgInput.focus();
  }
  function saveEdit(v) {
    const { d, id } = editing;
    if (v === d.dataset.text) { clearReply(); return; }
    tell('edit', { id, text: v }, (err, r) => {
      if (err || !r || !r.ok) { toast(r && r.reason === 'links-off' ? 'They have not allowed links' : 'Could not edit'); return; }
      applyEdit(d, v, true);
      clearReply();
    });
  }
  function applyEdit(d, text) {
    const t = d.querySelector('.mtext'); if (!t) return;
    t.textContent = ''; renderRichText(t, text); d.dataset.text = text;
    markEdited(d);
    d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash');
  }
  function markEdited(d) {
    let meta = d.querySelector('.mmeta');
    if (!meta) { meta = document.createElement('span'); meta.className = 'mmeta'; d.appendChild(meta); }
    if (meta && !meta.querySelector('.edited')) { const e = document.createElement('span'); e.className = 'edited'; e.textContent = 'edited'; meta.prepend(e); }
  }
  socket.on('edited', ({ id, text }) => {
    const d = messagesEl.querySelector(`.msg.them[data-id="${CSS.escape(id)}"]`);
    if (d) applyEdit(d, text);
  });

  // ----- emoji and stickers -----
  const EMOJI = {
    Smileys: '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉 😌 😍 🥰 😘 😋 😛 😜 🤪 😎 🤩 🥳 😏 😒 😔 😟 😕 🙁 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤯 😳 🥵 🥶 😱 😨 🤗 🤔 🤭 🤫 😶 😐 😑 😬 🙄 😯 😴 🤤 😪 😵 🤐 🥴 🤒 😷'.split(' '),
    Gestures: '👍 👎 👌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 🤚 🖐️ 🖖 👋 👏 🙌 🤲 🙏 🤝 💪 ✍️ 👀 🫶'.split(' '),
    Hearts: '❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 ✨ 🔥 💯 ⭐ 🌟'.split(' '),
    Nature: '🐶 🐱 🐭 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐸 🐵 🐔 🐧 🐦 🦉 🦋 🌸 🌻 🌹 🌴 🌙 ☀️ 🌧️ 🌈 ❄️ 🌊'.split(' '),
    Food: '🍎 🍊 🍋 🍉 🍇 🍓 🥭 🍍 🥥 🍕 🍔 🍟 🌭 🍿 🍗 🍛 🍜 🍣 🍩 🍪 🎂 🍫 🍦 ☕ 🍵 🧃 🥤'.split(' '),
    Fun: '⚽ 🏏 🏀 🎮 🎲 🎯 🎵 🎶 🎤 🎧 🎸 🎬 📚 ✈️ 🚗 🏍️ 🏠 🎉 🎁 💡 📸 💻 📱 ⏰'.split(' '),
  };
  let recent = []; try { recent = JSON.parse(store.get('ochena.recentEmoji') || '[]'); } catch { recent = []; }
  let epCat = recent.length ? 'Recent' : 'Smileys';
  function renderEmojiCats() {
    const box = $('epCats'); box.innerHTML = '';
    const cats = (recent.length ? ['Recent'] : []).concat(Object.keys(EMOJI));
    cats.forEach(c => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = c;
      b.setAttribute('aria-pressed', String(c === epCat));
      b.onclick = () => { epCat = c; renderEmojiCats(); renderEmojiGrid(); };
      box.appendChild(b);
    });
  }
  function renderEmojiGrid() {
    const grid = $('epGrid'); grid.innerHTML = '';
    (epCat === 'Recent' ? recent : EMOJI[epCat]).forEach(e => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'emo'; b.textContent = e; b.setAttribute('aria-label', e);
      b.onclick = () => insertEmoji(e);
      grid.appendChild(b);
    });
  }
  function insertEmoji(e) {
    const a = msgInput.selectionStart ?? msgInput.value.length, b = msgInput.selectionEnd ?? a;
    msgInput.value = msgInput.value.slice(0, a) + e + msgInput.value.slice(b);
    const pos = a + e.length; msgInput.setSelectionRange(pos, pos);
    fitInput(); paintSend(); sendDraft(); sendTyping(true);
    recent = [e, ...recent.filter(x => x !== e)].slice(0, 24); store.set('ochena.recentEmoji', JSON.stringify(recent));
  }
  const STK = {
    hi: ['Hi!', 4, '#9E5873'], hello: ['Hello', 0, '#1F4E46'], lol: ['LOL', 2, '#A47425'], thanks: ['Thanks', 6, '#2E6B5E'],
    wow: ['Wow', 5, '#3B3552'], love: ['Love it', 9, '#9E5873'], sorry: ['Sorry', 3, '#5B6B7A'], ok: ['OK', 1, '#2E6B5E'],
    night: ['Good night', 5, '#2D3846'], bye: ['Bye', 10, '#A47425'], yes: ['Yes!', 8, '#1F4E46'], hmm: ['Hmm…', 11, '#5B6B7A'], like: ['Like', 0, '#2E6BEB'],
  };
  function stickerSvg(k) {
    if (k === 'like') return '<svg class="stk stk-like" viewBox="0 0 24 24" role="img" aria-label="Like"><path d="M2.6 10.8c0-.7.6-1.3 1.3-1.3h2.3c.7 0 1.3.6 1.3 1.3v8.1c0 .7-.6 1.3-1.3 1.3H3.9c-.7 0-1.3-.6-1.3-1.3v-8.1Zm6.5.1c0-.5.2-1 .5-1.4 1.5-1.9 2.5-3.8 2.8-5.9.1-.9.9-1.5 1.8-1.4 1.5.2 2.3 1.5 2.3 3.1 0 1.1-.3 2.2-.7 3.2h3.5c1.4 0 2.4 1.3 2.1 2.6l-1.5 6.7c-.3 1.4-1.6 2.4-3 2.4h-4.3c-1.3 0-2.5-.5-3.4-1.4l-.1-7.9Z"/></svg>';
    const [label, a, col] = STK[k];
    const w = Math.max(54, label.length * 11 + 26);
    return `<svg class="stk" viewBox="0 0 120 130" role="img" aria-label="${label} sticker">
      <circle cx="60" cy="54" r="46" fill="${col}"/><circle cx="60" cy="54" r="46" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3"/>
      <g transform="translate(24 18) scale(3)" fill="#fff">${AVATARS[a]}</g>
      <rect x="${60 - w / 2}" y="96" width="${w}" height="30" rx="15" fill="#fff" stroke="${col}" stroke-width="2.5"/>
      <text x="60" y="116.5" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-weight="600" font-size="16" fill="${col}">${label}</text></svg>`;
  }
  function renderStickerGrid() {
    const grid = $('stGrid'); grid.innerHTML = '';
    Object.keys(STK).filter(k => k !== 'like').forEach(k => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'stk-btn'; b.innerHTML = stickerSvg(k);
      b.setAttribute('aria-label', `Send ${STK[k][0]} sticker`);
      b.onclick = () => sendSticker(k);
      grid.appendChild(b);
    });
  }
  function addSticker(k, who, id) {
    const d = document.createElement('div');
    d.className = `msg ${who} sticker${k === 'like' ? ' like' : ''}`;
    d.innerHTML = stickerSvg(k);
    d.dataset.text = `${STK[k][0]} (sticker)`; d.dataset.id = id;
    addMeta(d, who === 'me');
    const stick = nearBottom() || who === 'me';
    messagesEl.appendChild(d); scrollDown(stick);
    if (vanish) scheduleVanish(d);
    return d;
  }
  function sendSticker(k) {
    if (!partner) return;
    const id = genId();
    const d = addSticker(k, 'me', id);
    d.dataset.at = Date.now();
    allowUnsend(d, id); if (dm) dmSent(d);
    hideOpeners(); closeEmoji();
    tell('sticker', { id, s: k }, (err, r) => { if (!err && r && r.ok) setTick(d, 'sent'); else d.classList.add('failed'); });
  }
  socket.on('sticker', ({ id, s: k }) => {
    if (!STK[k]) return;
    const d = addSticker(k, 'them', id);
    addTheirActions(d, id);
    markSeen(id);
    alertNew(partner ? `${partner.name} sent a sticker` : 'Sticker');
  });
  function openEmoji() {
    if (!$('epGrid').childElementCount) { renderEmojiCats(); renderEmojiGrid(); renderStickerGrid(); }
    $('emojiPanel').hidden = false; $('emojiBtn').setAttribute('aria-expanded', 'true');
    chatEl.classList.add('ep-open');
    setTimeout(() => scrollDown(true), 50);
  }
  function closeEmoji() { $('emojiPanel').hidden = true; $('emojiBtn').setAttribute('aria-expanded', 'false'); chatEl.classList.remove('ep-open'); }
  $('emojiBtn').onclick = () => ($('emojiPanel').hidden ? openEmoji() : closeEmoji());
  document.querySelectorAll('.ep-tabs [data-ep]').forEach(t => {
    t.onclick = () => {
      document.querySelectorAll('.ep-tabs [data-ep]').forEach(x => x.setAttribute('aria-selected', String(x === t)));
      const st = t.dataset.ep === 'stickers';
      $('stGrid').hidden = !st; $('epGrid').hidden = st; $('epCats').hidden = st;
    };
  });

  // ----- vanish mode -----
  let vanish = false;
  const vanishTimers = new Set();
  function scheduleVanish(d, ms) {
    d.classList.add('vanishing');
    const t = setTimeout(() => {
      vanishTimers.delete(t);
      d.classList.add('gone');
      setTimeout(() => { if (d._bar) d._bar.remove(); d.remove(); }, 450);
    }, ms || 30000);
    vanishTimers.add(t);
  }
  function setVanish(on, who) {
    vanish = on;
    $('vanishBar').hidden = !on;
    $('vanishLabel').textContent = on ? 'Turn off vanish mode' : 'Vanish mode';
    if (who) addSys(on ? `${who} turned on vanish mode. New messages disappear 30 seconds after they're sent.` : `${who} turned off vanish mode.`, on ? 'common' : '');
  }
  function toggleVanish() {
    if (!partner) return;
    const on = !vanish;
    socket.emit('vanish', { on });
    setVanish(on, 'You');
  }
  $('vanishItem').onclick = () => { closeSheetEl('plusSheet'); toggleVanish(); };
  $('vanishOff').onclick = toggleVanish;
  socket.on('vanish', ({ on }) => { if (partner) setVanish(on, partner.name); });

  // ----- polls -----
  const polls = new Map();
  $('pollItem').onclick = () => { closeSheetEl('plusSheet'); $('pollForm').reset(); $('pollSheet').classList.add('open'); setTimeout(() => $('pollQ').focus(), 300); };
  $('pollCancel').onclick = () => $('pollSheet').classList.remove('open');
  $('pollSheet').addEventListener('click', e => { if (e.target.id === 'pollSheet') $('pollSheet').classList.remove('open'); });
  $('pollForm').addEventListener('submit', e => {
    e.preventDefault();
    if (!partner) return;
    const q = $('pollQ').value.trim();
    const options = [...document.querySelectorAll('.poll-opt')].map(x => x.value.trim()).filter(Boolean).slice(0, 4);
    if (!q || options.length < 2) { toast('Add a question and at least 2 options'); return; }
    const id = genId();
    socket.emit('poll', { id, q, options });
    renderPoll(id, q, options, true);
    $('pollSheet').classList.remove('open');
  });
  socket.on('poll', ({ id, q, options }) => { renderPoll(id, q, options, false); alertNew(`${partner ? partner.name : 'They'} started a poll`); });
  function renderPoll(id, q, options, byMe) {
    const card = document.createElement('div');
    card.className = 'poll-card';
    const head = document.createElement('div'); head.className = 'poll-head';
    head.textContent = byMe ? 'Your poll' : `Poll from ${partner ? partner.name : 'them'}`;
    const qq = document.createElement('div'); qq.className = 'poll-q'; qq.textContent = q;
    const list = document.createElement('div'); list.className = 'poll-opts';
    card.append(head, qq, list);
    const st = { options, mine: -1, theirs: -1, list };
    polls.set(id, st);
    options.forEach((o, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'poll-opt-btn';
      b.innerHTML = '<span class="pfill"></span><span class="plabel"></span><span class="pwho"></span>';
      b.querySelector('.plabel').textContent = o;
      b.onclick = () => { st.mine = st.mine === i ? -1 : i; socket.emit('vote', { id, i: st.mine }); paintPoll(st); };
      list.appendChild(b);
    });
    paintPoll(st);
    const stick = nearBottom() || byMe;
    messagesEl.appendChild(card); scrollDown(stick);
  }
  function paintPoll(st) {
    const total = (st.mine >= 0) + (st.theirs >= 0);
    [...st.list.children].forEach((b, i) => {
      const n = (st.mine === i) + (st.theirs === i);
      b.querySelector('.pfill').style.width = total ? `${(n / total) * 100}%` : '0%';
      const who = [st.mine === i ? 'You' : null, st.theirs === i ? (partner ? partner.name : 'Them') : null].filter(Boolean);
      b.querySelector('.pwho').textContent = who.join(', ');
      b.setAttribute('aria-pressed', String(st.mine === i));
    });
  }
  socket.on('vote', ({ id, i }) => { const st = polls.get(id); if (st) { st.theirs = i; paintPoll(st); } });

  // ----- nudge -----
  let lastNudge = 0;
  $('nudgeItem').onclick = () => {
    closeSheetEl('plusSheet');
    if (!partner) return;
    if (Date.now() - lastNudge < 8000) { toast('Wait a few seconds before nudging again'); return; }
    lastNudge = Date.now();
    socket.emit('nudge');
    addSys(`You nudged ${partner.name}.`);
  };
  socket.on('nudge', () => {
    if (!partner) return;
    addSys(`${partner.name} nudged you.`, 'common');
    const sh = document.querySelector('#chat .chat-shell');
    sh.classList.remove('nudged'); void sh.offsetWidth; sh.classList.add('nudged');
    buzz([90, 60, 90, 60, 90]);
    blip();
  });

  // ----- voice typing (speech to text, where the browser supports it) -----
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  let dictRec = null;
  $('dictateItem').onclick = () => {
    closeSheetEl('plusSheet');
    if (!partner) return;
    if (!SpeechRec) { toast('Voice typing works in Chrome and Edge. Your browser does not support it.'); return; }
    if (dictRec) { dictRec.stop(); return; }
    dictRec = new SpeechRec();
    dictRec.lang = prefs.lang === 'bangla' ? 'bn-BD' : 'en-US';
    dictRec.interimResults = true; dictRec.continuous = false;
    const base = msgInput.value ? msgInput.value.replace(/\s*$/, ' ') : '';
    dictRec.onresult = ev => {
      let txt = '';
      for (const r of ev.results) txt += r[0].transcript;
      msgInput.value = (base + txt).slice(0, 1000); fitInput();
    };
    dictRec.onend = () => { dictRec = null; $('listening').hidden = true; msgInput.focus(); };
    dictRec.onerror = ev => { if (ev.error === 'not-allowed') toast('Allow the microphone to use voice typing'); };
    $('listening').hidden = false;
    try { dictRec.start(); } catch { dictRec = null; $('listening').hidden = true; }
  };
  $('dictateStop').onclick = () => { if (dictRec) dictRec.stop(); };

  function resetChatExtras() {
    vanishTimers.forEach(t => clearTimeout(t)); vanishTimers.clear();
    vanish = false; $('vanishBar').hidden = true; $('vanishLabel').textContent = 'Vanish mode';
    polls.clear(); closeEmoji();
    if (dictRec) { try { dictRec.stop(); } catch { /* fine */ } }
  }
  msgInput.addEventListener('keydown', e => { if (e.key === 'Escape') { if (editing || replyTo) clearReply(); closeEmoji(); } });

  // =====================================================================
  // v12: avatar picker, purpose wheel, chat menu, export, typing mode,
  // games bar that swipes away, keep-alive in the background
  // =====================================================================
  function chooseAvatar(i) {
    me.avatar = i;
    if (account) { account.avatar = i; profileChanged(); }
    else { prefs.avatar = i; savePrefs(); }
    renderIdentity();
    if (partner) socket.emit('presence', { avatar: i });
  }
  $('guestFace').onclick = () => { renderAvatarPick(); $('avatarSheet').classList.add('open'); };
  $('avatarDone').onclick = () => $('avatarSheet').classList.remove('open');
  $('avatarSheet').addEventListener('click', e => { if (e.target.id === 'avatarSheet') $('avatarSheet').classList.remove('open'); });

  // ≡ chat menu: permissions, export, profile, report
  const openMenu = () => { if (!dm) $('chatMenuTitle').textContent = 'Chat menu'; $('chatMenu').classList.add('open'); };
  const closeMenu = () => $('chatMenu').classList.remove('open');
  $('chatMenuBtn').onclick = openMenu;
  $('chatMenuClose').onclick = closeMenu;
  $('chatMenu').addEventListener('click', e => { if (e.target.id === 'chatMenu') closeMenu(); });
  $('menuProfile').onclick = () => { closeMenu(); openProfile(); };
  $('reportBtn').addEventListener('click', closeMenu);

  // export the conversation as a text file, to keep the memory
  function chatTranscript(box, title) {
    const lines = [title, `Saved from Ochenaa on ${new Date().toLocaleString()}`, ''];
    box.querySelectorAll('.msg:not(.draft), .poll-card, .game-card').forEach(el => {
      if (el.classList.contains('poll-card')) {
        lines.push(`[Poll] ${el.querySelector('.poll-q')?.textContent || ''}`);
        el.querySelectorAll('.poll-opt-btn').forEach(o => lines.push(`   - ${o.querySelector('.plabel').textContent}${o.querySelector('.pwho').textContent ? ' (' + o.querySelector('.pwho').textContent + ')' : ''}`));
        return;
      }
      if (el.classList.contains('game-card')) { lines.push(`[${el.querySelector('.game-title')?.textContent || 'Game'}] ${el.querySelector('.game-body')?.textContent || ''}`); return; }
      const time = el.querySelector('time')?.textContent || '';
      const who = el.classList.contains('me') ? 'You' : el.classList.contains('them') ? (el.dataset.who || 'Them') : null;
      const text = el.dataset.text || el.querySelector('.mtext')?.textContent || el.textContent.trim();
      if (!who) { lines.push(`   ${text}`); return; }
      const quote = el.querySelector('.quote span')?.textContent;
      lines.push(`${time ? '[' + time + '] ' : ''}${who}: ${quote ? '(replying to "' + quote + '") ' : ''}${text}${el.querySelector('.edited') ? ' (edited)' : ''}`);
    });
    return lines.join('\n');
  }
  function downloadText(name, text) {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  const safeName = n => String(n || 'stranger').replace(/[^A-Za-z0-9 _.-]/g, '').trim() || 'stranger';
  // items for the picture, from what's on screen
  function chatItems(box, them) {
    const out = [];
    box.querySelectorAll('.msg:not(.draft), .poll-card, .game-card').forEach(el => {
      if (el.classList.contains('poll-card')) { out.push({ who: 'sys', text: `Poll: ${el.querySelector('.poll-q')?.textContent || ''}` }); return; }
      if (el.classList.contains('game-card')) { out.push({ who: 'sys', text: `${el.querySelector('.game-title')?.textContent || 'Game'}: ${el.querySelector('.game-body')?.textContent || ''}` }); return; }
      const who = el.classList.contains('me') ? 'me' : el.classList.contains('them') ? 'them' : 'sys';
      let text = el.dataset.text || el.querySelector('.mtext')?.textContent;
      if (!text) text = el.classList.contains('media') || el.querySelector('canvas, video, audio') ? '[Photo, video or voice message]' : el.textContent.trim();
      if (!text) return;
      const r = el.querySelector('.react');
      out.push({ who, text, name: who === 'them' ? them : 'You', time: el.querySelector('time')?.textContent || '', quote: el.querySelector('.quote span')?.textContent || '', react: r ? r.textContent : '' });
    });
    return out;
  }
  // draws the conversation as one tall image (split into parts if it is very long)
  async function saveChatImage(items, title, fileBase) {
    const W = 1080, PAD = 44, FS = 32, LH = 44, BP = 26, MAXW = Math.round(W * 0.7);
    const sans = '"Manrope", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    const ctx0 = document.createElement('canvas').getContext('2d');
    const wrap = (text, maxW, font) => {
      ctx0.font = font; const lines = [];
      String(text).split('\n').forEach(par => {
        let line = '';
        par.split(/(\s+)/).forEach(tok => {
          const t = line + tok;
          if (ctx0.measureText(t).width <= maxW || !line.trim()) { line = t; }
          else { lines.push(line.trimEnd()); line = tok.trimStart(); }
          while (ctx0.measureText(line).width > maxW && line.length > 1) {
            let i = line.length; while (i > 1 && ctx0.measureText(line.slice(0, i)).width > maxW) i--;
            lines.push(line.slice(0, i)); line = line.slice(i);
          }
        });
        lines.push(line.trimEnd());
      });
      return lines;
    };
    const fMsg = `400 ${FS}px ${sans}`, fSys = `400 26px ${sans}`, fSmall = `400 22px ${sans}`, fQuote = `italic 400 24px ${sans}`;
    const laid = items.map(it => {
      if (it.who === 'sys') { const lines = wrap(it.text, W - PAD * 4, fSys); return { ...it, lines, h: lines.length * 36 + 24 }; }
      const lines = wrap(it.text, MAXW - BP * 2, fMsg);
      const qLines = it.quote ? wrap('\u201C' + it.quote + '\u201D', MAXW - BP * 2, fQuote).slice(0, 2) : [];
      ctx0.font = fMsg; let bw = Math.max(...lines.map(l => ctx0.measureText(l).width), 120);
      ctx0.font = fQuote; qLines.forEach(l => { bw = Math.max(bw, ctx0.measureText(l).width); });
      bw = Math.min(MAXW, bw + BP * 2);
      const bh = BP * 2 + lines.length * LH + (qLines.length ? qLines.length * 32 + 12 : 0);
      return { ...it, lines, qLines, bw, bh, h: bh + 34 + (it.react ? 16 : 0) + 16 };
    });
    const HEAD = 170, FOOT = 110, MAXH = 12000;
    const pages = [[]]; let used = HEAD;
    laid.forEach(it => { if (used + it.h + FOOT > MAXH && pages[pages.length - 1].length) { pages.push([]); used = HEAD; } pages[pages.length - 1].push(it); used += it.h; });
    const logo = new Image(); logo.src = '/logo-96.png';
    await logo.decode().catch(() => {});
    const dark = document.documentElement.dataset.theme === 'dark';
    const C = dark ? { bg: '#0E1513', them: '#1B2725', line: '#2B3936', ink: '#E6ECEA', dim: '#A7B3B0', sys: '#7E8B88' }
                   : { bg: '#F3F4F1', them: '#FFFFFF', line: '#DCE0DD', ink: '#17202A', dim: '#59636E', sys: '#88919A' };
    const files = [];
    for (let pi = 0; pi < pages.length; pi++) {
      const list = pages[pi];
      const H = HEAD + list.reduce((a, b) => a + b.h, 0) + FOOT;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
      // header
      if (logo.naturalWidth) { g.save(); g.beginPath(); g.arc(PAD + 40, 70, 40, 0, Math.PI * 2); g.clip(); g.drawImage(logo, PAD, 30, 80, 80); g.restore(); }
      g.fillStyle = C.ink; g.font = `600 38px ${sans}`; g.fillText(title, PAD + 104, 66);
      g.fillStyle = C.dim; g.font = fSmall; g.fillText(`Saved ${new Date().toLocaleString()}${pages.length > 1 ? `  \u00B7  part ${pi + 1} of ${pages.length}` : ''}`, PAD + 104, 104);
      g.fillStyle = C.line; g.fillRect(PAD, 140, W - PAD * 2, 2);
      let y = HEAD;
      for (const it of list) {
        if (it.who === 'sys') {
          g.fillStyle = C.sys; g.font = fSys; g.textAlign = 'center';
          it.lines.forEach((l, i) => g.fillText(l, W / 2, y + 30 + i * 36));
          g.textAlign = 'left'; y += it.h; continue;
        }
        const me = it.who === 'me';
        const x = me ? W - PAD - it.bw : PAD;
        g.fillStyle = C.dim; g.font = fSmall; g.textAlign = me ? 'right' : 'left';
        g.fillText(`${it.name}${it.time ? '  ' + it.time : ''}`, me ? W - PAD : PAD, y + 24);
        g.textAlign = 'left';
        const by = y + 34;
        g.beginPath(); g.roundRect ? g.roundRect(x, by, it.bw, it.bh, 30) : g.rect(x, by, it.bw, it.bh);
        if (me) { const gr = g.createLinearGradient(x, by, x + it.bw, by + it.bh); gr.addColorStop(0, '#1F4E46'); gr.addColorStop(1, '#2E6B5E'); g.fillStyle = gr; g.fill(); }
        else { g.fillStyle = C.them; g.fill(); g.strokeStyle = C.line; g.lineWidth = 2; g.stroke(); }
        let ty = by + BP;
        if (it.qLines.length) {
          g.fillStyle = me ? 'rgba(255,255,255,.75)' : C.dim; g.font = fQuote;
          it.qLines.forEach(l => { g.fillText(l, x + BP, ty + 24); ty += 32; }); ty += 12;
        }
        g.fillStyle = me ? '#FFFFFF' : C.ink; g.font = fMsg;
        it.lines.forEach(l => { g.fillText(l, x + BP, ty + FS); ty += LH; });
        if (it.react) { g.font = `30px ${sans}`; g.fillText(it.react, me ? x - 10 : x + it.bw - 26, by + it.bh + 12); }
        y += it.h;
      }
      g.fillStyle = C.sys; g.font = fSmall; g.textAlign = 'center';
      g.fillText('Ochenaa \u00B7 talk to someone new', W / 2, H - 50); g.textAlign = 'left';
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      files.push(new File([blob], `${fileBase}${pages.length > 1 ? ' part ' + (pi + 1) : ''}.png`, { type: 'image/png' }));
    }
    if (coarse.matches && navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, title }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    }
    files.forEach((f, i) => setTimeout(() => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, i * 400));
    return files.length;
  }
  $('exportChat').onclick = async () => {
    if (!messagesEl.querySelector('.msg.me, .msg.them')) { toast('Nothing to export yet'); return; }
    const who = partner ? partner.name : 'a stranger';
    const day = new Date().toISOString().slice(0, 10);
    closeMenu();
    toast('Making the picture…');
    const r = await saveChatImage(chatItems(messagesEl, who), `Ochenaa chat with ${who}`, `Ochenaa chat with ${safeName(who)} ${day}`);
    if (r !== 'cancelled') toast(r === 'shared' ? 'Chat picture ready' : 'Chat picture saved to your downloads');
  };
  OC.chatTranscript = chatTranscript; OC.downloadText = downloadText; OC.safeName = safeName; OC.saveChatImage = (...a) => saveChatImage(...a);

  // while typing on a phone, hide the top bar so the chat gets the room
  const coarse = matchMedia('(pointer: coarse), (max-width: 700px)');
  msgInput.addEventListener('focus', () => { if (coarse.matches) { document.body.classList.add('typing-mode'); setTimeout(fitViewport, 60); } });
  msgInput.addEventListener('blur', () => { setTimeout(() => { if (document.activeElement !== msgInput) { document.body.classList.remove('typing-mode'); fitViewport(); } }, 120); });

  // keep the connection alive while minimised: a held Web Lock stops Chrome from freezing the tab
  var releaseLock = null; // var: renderPartner can run before this line
  function keepAlive(on) {
    if (on && !releaseLock && navigator.locks) {
      navigator.locks.request('ochena-live', () => new Promise(res => { releaseLock = res; })).catch(() => {});
    } else if (!on && releaseLock) { releaseLock(); releaseLock = null; }
  }
  OC.keepAlive = keepAlive;
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); hideReconnecting(); keepSnap(); return; }
    if (socket.disconnected) { wake(); planNotice(); return; }
    // after a while in the background a connection can look open and be dead: ask, and open a new one if nobody answers
    if (hiddenAt && Date.now() - hiddenAt > 10000) socket.timeout(2500).emit('ping-me', null, err => { if (err && socket.connected) { try { socket.io.engine.close(); } catch { /* it closes by itself */ } } });
  });
  window.addEventListener('pageshow', wake);
  window.addEventListener('online', wake);
  // closing the tab (not just switching apps) ends the chat right away, so the other person isn't left waiting
  const leaving = () => { try { socket.emit('leaving'); } catch { /* closing anyway */ } };
  window.addEventListener('pagehide', e => { if (!e.persisted) leaving(); });
  window.addEventListener('beforeunload', leaving);


  // When the keyboard opens, slide the field you're typing in into view
  document.addEventListener('focusin', e => {
    const el = e.target;
    if (!el.matches || !el.matches('input:not([type=checkbox]), textarea, select') || el === msgInput) return;
    if (!coarse.matches) return;
    setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 320);
  });

  // =====================================================================
  // Settings: theme, text size, sounds, alerts, starters, sharing
  // =====================================================================
  const SET_DEFAULTS = { theme: 'ochena', size: 'm', sound: true, notify: false, starters: true };
  if (!prefs.v6) { if (prefs.theme === 'system' || prefs.theme === 'dark') prefs.theme = 'ochena'; prefs.v6 = 1; } // Ochenaa Night is the main look now; a light theme you picked stays
  for (const [k, v] of Object.entries(SET_DEFAULTS)) if (prefs[k] === undefined) prefs[k] = v;
  // Ochenaa Night first, then the other dark ones, then light
  const PALETTE = { ochena: 'dark', midnight: 'dark', plum: 'dark', ember: 'dark', teal: 'dark', black: 'dark', rose: 'light', ocean: 'light' };
  const BAR = { light: '#F3F4F1', dark: '#0E1513', ochena: '#060B18', midnight: '#0E0B1C', plum: '#170A15', ember: '#160F0A', teal: '#04141A', black: '#000000', rose: '#FBF3F5', ocean: '#F1F5F9' };
  const darkPhone = () => matchMedia('(prefers-color-scheme: dark)').matches;
  function applySettings() {
    const t = prefs.theme === 'system' ? (darkPhone() ? 'ochena' : 'light') : prefs.theme;
    const base = PALETTE[t] || (t === 'dark' ? 'dark' : 'light');
    const root = document.documentElement;
    root.classList.add('theme-swap');
    root.dataset.theme = base;
    root.dataset.palette = PALETTE[t] ? t : 'classic';
    root.dataset.size = prefs.size;
    setTimeout(() => root.classList.remove('theme-swap'), 450);
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.content = BAR[PALETTE[t] ? t : base];
    $('setSoundStyle').value = prefs.soundStyle || 'soft';
    $('setRing').value = prefs.ring || 'gentle';
    $('setVibrate').checked = prefs.vibrate !== false;
    $('themeSeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === prefs.theme)));
    $('sizeSeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === prefs.size)));
    $('setSound').checked = !!prefs.sound; $('setNotify').checked = !!prefs.notify; $('setStarters').checked = !!prefs.starters;
    $('setListed').checked = prefs.listed !== false;
    $('setNoise').checked = prefs.noise !== false; $('setMirror').checked = prefs.mirrorSelf !== false;
    $('setLiveType').checked = $('chatLive').checked = prefs.liveTyping !== false;
    $('setAutoNext').checked = prefs.autoNext !== false; $('setLetters').checked = prefs.letters !== false;
    applyChatTheme();
    $('themeToggle').setAttribute('aria-label', base === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
  $('themeToggle').onclick = () => {
    if (document.documentElement.dataset.theme === 'dark') { prefs.lastDark = prefs.theme === 'system' ? 'ochena' : prefs.theme; prefs.theme = 'light'; } else prefs.theme = prefs.lastDark || 'ochena';
    savePrefs(); applySettings(); buzz(10);
  };
  // Chat theme: bubble and background colours for chats
  function applyChatTheme() {
    const t = prefs.chatTheme || 'default';
    chatEl.dataset.ctheme = t;
    $('cthemeSeg').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === t)));
  }
  $('cthemeSeg').querySelectorAll('button').forEach(b => { b.onclick = () => { prefs.chatTheme = b.dataset.v; savePrefs(); applyChatTheme(); buzz(15); }; });
  // Noise cancellation: the browser cleans up the microphone (noise, echo, level)
  const audioConstraints = () => {
    const on = prefs.noise !== false;
    return { echoCancellation: true, noiseSuppression: on, autoGainControl: on, voiceIsolation: on, channelCount: 1 };
  };
  const applyNoise = stream => {
    if (!stream) return;
    stream.getAudioTracks().forEach(t => { try { t.applyConstraints(audioConstraints()).catch(() => {}); } catch { /* older browser */ } });
  };
  $('setNoise').onchange = () => {
    prefs.noise = $('setNoise').checked; savePrefs();
    applyNoise(localStream); if (OC.roomStream) applyNoise(OC.roomStream());
    toast(prefs.noise ? 'Noise cancellation on' : 'Noise cancellation off. Better for music.');
  };
  $('setAutoNext').onchange = () => { prefs.autoNext = $('setAutoNext').checked; savePrefs(); };
  $('setLetters').onchange = () => { prefs.letters = $('setLetters').checked; savePrefs(); socket.emit('letters-pref', { on: prefs.letters }); };
  socket.on('session-new', () => socket.emit('letters-pref', { on: prefs.letters !== false }));
  function setLive(on) {
    prefs.liveTyping = on; savePrefs(); $('setLiveType').checked = $('chatLive').checked = on;
    if (!on) { draftEl.remove(); if (lastDraft) { lastDraft = ''; socket.emit('draft', ''); } }
  }
  $('setLiveType').onchange = e => setLive(e.target.checked);
  $('chatLive').onchange = e => setLive(e.target.checked);
  $('setMirror').onchange = () => {
    prefs.mirrorSelf = $('setMirror').checked; savePrefs();
    $('localVideo').classList.toggle('mirror', prefs.mirrorSelf && facing === 'user');
    if (OC.refreshMirror) OC.refreshMirror();
  };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applySettings);
  $('themeSeg').querySelectorAll('button').forEach(b => { b.onclick = () => { prefs.theme = b.dataset.v; savePrefs(); applySettings(); }; });
  $('sizeSeg').querySelectorAll('button').forEach(b => { b.onclick = () => { prefs.size = b.dataset.v; savePrefs(); applySettings(); fitViewport(); }; });
  $('setSound').onchange = () => { prefs.sound = $('setSound').checked; savePrefs(); if (prefs.sound) blip(); };
  $('setSoundStyle').onchange = () => { prefs.soundStyle = $('setSoundStyle').value; savePrefs(); playSound(prefs.soundStyle, true); };
  $('soundPreview').onclick = () => playSound($('setSoundStyle').value, true);
  $('setRing').onchange = () => {
    prefs.ring = $('setRing').value; savePrefs();
    if (prefs.ring !== 'silent' && audio()) { if (prefs.ring === 'classic') { tone([440, 480], 0, 0.9, 0.06); } else { tone([659.25], 0, 0.42, 0.07); tone([880], 0.36, 0.55, 0.06); } }
  };
  $('setVibrate').onchange = () => { prefs.vibrate = $('setVibrate').checked; savePrefs(); buzz(60); };
  $('setStarters').onchange = () => { prefs.starters = $('setStarters').checked; savePrefs(); if (!prefs.starters) hideStarters(); };
  $('setListed').onchange = () => setListed($('setListed').checked);
  $('setNotify').onchange = async () => {
    if ($('setNotify').checked) {
      if (!('Notification' in window)) { toast('This browser does not support alerts'); $('setNotify').checked = false; return; }
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm !== 'granted') { toast('Alerts are blocked in your browser settings'); $('setNotify').checked = false; return; }
    }
    prefs.notify = $('setNotify').checked; savePrefs();
  };
  $('settingsBtn').onclick = () => { applySettings(); $('adminOpen').hidden = !(account && account.founder); $('setDelete').hidden = !(account && !account.founder && !account.vip); $('setCode').hidden = $('setDelete').hidden || !!account.google; $('settingsSheet').classList.add('open'); };
  // ---- founder panel: live numbers, reports, blocks, announcement ----
  let adminTimer = null;
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function loadAdmin() {
    socket.emit('admin-stats', null, r => {
      if (!r || !r.ok) { $('adminStats').textContent = (r && r.error) || 'Could not load.'; return; }
      const tiles = [['Online', r.online], ['Searching', r.searching], ['Chatting', r.chatting], ['In calls', Math.floor(r.inCalls)], ['In rooms', r.inRooms], ['Rooms', r.rooms]];
      $('adminStats').innerHTML = tiles.map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');
      $('adminSys').textContent = `Server: ${r.cpus} CPU, load ${r.load.join(' / ')}, app ${r.memMB} MB, free ${r.freeMemMB} of ${r.totalMemMB} MB. Up ${r.uptimeMin} min. Call relay: ${r.relay}.`;
      $('adminReports').innerHTML = r.reports.length ? r.reports.map(x => `<div class="admin-row"><span><b>${esc(x.name)}</b><small>${esc(x.ip)} · reported by ${esc(x.by)} · ${esc(x.reason || 'other')}${x.count > 1 ? ` · ${x.count} reports` : ''}</small>${x.text ? `<small class="adm-text">${esc(x.text)}</small>` : ''}</span><button type="button" class="btn soft sm" data-ban="${esc(x.key)}">Block 1 day</button></div>`).join('') : '<p class="admin-empty">No reports yet.</p>';
      $('adminFeedback').innerHTML = r.feedback.length ? r.feedback.map(x => `<div class="admin-row"><span><b>${esc(x.name || 'Guest')}</b><small class="adm-text">${esc(x.body)}</small></span><button type="button" class="btn soft sm" data-done="${esc(x.id)}">Done</button></div>`).join('') : '<p class="admin-empty">Nothing new.</p>';
      $('adminBans').innerHTML = r.bans.length ? r.bans.map(x => `<div class="admin-row"><span><b>${esc(x.label)}</b><small>until ${new Date(x.until).toLocaleString()}</small></span><button type="button" class="btn soft sm" data-unban="${esc(x.key)}">Unblock</button></div>`).join('') : '<p class="admin-empty">Nobody is blocked.</p>';
      if (document.activeElement !== $('announceInput')) $('announceInput').value = r.announcement ? r.announcement.text : '';
    });
  }
  $('adminOpen').onclick = () => { $('settingsSheet').classList.remove('open'); $('adminSheet').classList.add('open'); loadAdmin(); clearInterval(adminTimer); adminTimer = setInterval(loadAdmin, 5000); };
  const closeAdmin = () => { $('adminSheet').classList.remove('open'); clearInterval(adminTimer); };
  $('adminClose').onclick = closeAdmin;
  $('adminSheet').addEventListener('click', e => {
    if (e.target.id === 'adminSheet') return closeAdmin();
    const b = e.target.closest('[data-ban],[data-unban],[data-done]'); if (!b) return;
    if (b.dataset.done) { socket.emit('admin-feedback-done', { id: b.dataset.done }, loadAdmin); return; }
    if (b.dataset.ban) { if (!confirm('Block this person for 1 day?')) return; socket.emit('admin-ban', { key: b.dataset.ban, minutes: 1440 }, () => { toast('Blocked'); loadAdmin(); }); }
    else socket.emit('admin-unban', { key: b.dataset.unban }, () => { toast('Unblocked'); loadAdmin(); });
  });
  $('announceForm').onsubmit = e => { e.preventDefault(); socket.emit('admin-announce', { text: $('announceInput').value }, r => toast(r && r.ok ? 'Announcement posted' : 'Could not post')); };
  $('announceClear').onclick = () => { $('announceInput').value = ''; socket.emit('admin-announce', { text: '' }, () => toast('Announcement cleared')); };
  // everyone: show the announcement until they hide it
  socket.on('announce', a => {
    const hiddenAt = Number(store.get('ochena.annHidden') || 0);
    $('announceBar').hidden = !a || hiddenAt === a.at;
    if (a) { $('announceText').textContent = a.text; $('announceBar').dataset.at = a.at; }
  });
  $('announceClose').onclick = () => { store.set('ochena.annHidden', $('announceBar').dataset.at || '0'); $('announceBar').hidden = true; };
  $('settingsClose').onclick = () => $('settingsSheet').classList.remove('open');
  $('settingsSheet').addEventListener('click', e => { if (e.target.id === 'settingsSheet') $('settingsSheet').classList.remove('open'); });
  $('shareApp').onclick = async () => {
    const url = location.origin + '/';
    const text = 'Talk to someone new on Ochenaa';
    if (navigator.share) { try { await navigator.share({ title: 'Ochenaa', text, url }); return; } catch { /* fall back */ } }
    try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it anywhere to invite friends.'); } catch { toast(url); }
  };
  // Get the web app: installs Ochenaa on the home screen (Android: prompt, iPhone: Share > Add to Home Screen)
  let installEvt = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function renderInstall() {
    $('getAppLabel').textContent = standalone() ? 'Ochenaa is installed' : 'Get web app';
    $('getApp').disabled = standalone(); $('homeGetApp').hidden = standalone();
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall(); });
  window.addEventListener('appinstalled', () => { installEvt = null; toast('Ochenaa is on your home screen'); renderInstall(); });
  // "What's new" note on Home, once per update; it never covers anything
  // home: extra options stay folded unless you opened them last time
  if ($('moreOpts')) { $('moreOpts').open = !!prefs.moreOpen; $('moreOpts').addEventListener('toggle', () => { prefs.moreOpen = $('moreOpts').open; savePrefs(); }); }
  if ($('setHideIp')) { $('setHideIp').checked = !!prefs.hideIp; $('setHideIp').onchange = e => { prefs.hideIp = e.target.checked; savePrefs(); }; }
  async function getApp() {
    if (installEvt) {
      installEvt.prompt();
      await installEvt.userChoice.catch(() => null);
      installEvt = null; renderInstall(); return;
    }
    OC.actions(isIOS ? 'In Safari: tap Share, then Add to Home Screen' : 'Open the browser menu (three dots), then tap Install app or Add to Home screen', []);
  }
  $('getApp').onclick = () => { $('settingsSheet').classList.remove('open'); getApp(); };
  $('homeGetApp').onclick = getApp;
  renderInstall();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }

  applySettings();
  const yr = $('yr'); if (yr) yr.textContent = new Date().getFullYear();

  // =====================================================================
  // Counters, "Online now" board, tap to connect
  // =====================================================================
  const fmtNum = n => (typeof n === 'number' ? n.toLocaleString('en-US') : '—');
  // Numbers roll up to their new value
  const shown = {};
  function tweenNum(id, to) {
    if (typeof to !== 'number') return;
    const el = $(id), from = shown[id] ?? 0;
    shown[id] = to;
    if (from === to) { el.textContent = fmtNum(to); return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = fmtNum(to); return; }
    const t0 = performance.now(), dur = from === 0 ? 900 : 500;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmtNum(Math.round(from + (to - from) * e));
      if (k < 1 && shown[id] === to) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  }
  function showStats(st) {
    if (!st) return;
    if (st.campuses) { const was = JSON.stringify(campusNow); campusNow = st.campuses; if (was !== JSON.stringify(campusNow) && $('campus').classList.contains('active')) renderCampus(); }
    if (st.subjects) $('talkTopic').querySelectorAll('button').forEach(b => { const n = st.subjects[b.dataset.v]; b.lastChild.textContent = n ? `${n} here` : ''; });
    if ('waitSec' in st) { $('waitEst').hidden = !st.waitSec; if (st.waitSec) $('waitSec').textContent = st.waitSec < 60 ? `~${st.waitSec}s` : `~${Math.round(st.waitSec / 60)} min`; }
    tweenNum('stVisits', st.visits); tweenNum('stVisitors', st.visitors); tweenNum('stMatches', st.matches);
    if (st.gender) {
      const { male = 0, female = 0, unknown = 0 } = st.gender;
      const known = male + female;
      const gp = known ? Math.round((female / known) * 100) : 0, bp = known ? 100 - gp : 0;
      $('ringGirls').setAttribute('stroke-dasharray', `${gp} ${100 - gp}`);
      $('ringBoys').setAttribute('stroke-dasharray', `${bp} ${100 - bp}`);
      $('ringBoys').setAttribute('stroke-dashoffset', String(-gp));
      $('ringPct').textContent = known ? `${gp}%` : '—';
      tweenNum('gGirls', female); tweenNum('gBoys', male); tweenNum('gUnsaid', unknown);
      $('gGirlsPct').textContent = `${gp}%`; $('gBoysPct').textContent = `${bp}%`;
      $('ringLabel').textContent = `Online now: ${female} girls (${gp}%), ${male} boys (${bp}%), ${unknown} not said`;
    }
    $('girlChance').textContent = typeof st.girlChance === 'number' ? `${st.girlChance}%` : '—';
    $('avgChat').textContent = typeof st.avgChatMs === 'number' ? fmtDuration(st.avgChatMs) : '—';
  }
  function fmtDuration(ms) {
    const s = Math.round(ms / 1000);
    if (s < 60) return `${s} s`;
    const m = Math.floor(s / 60), r = s % 60;
    return m < 60 ? (r ? `${m} min ${r} s` : `${m} min`) : `${Math.floor(m / 60)} h ${m % 60} min`;
  }
  socket.on('stats', showStats);

  if (prefs.listed === undefined) prefs.listed = true;
  const listedEl = $('listedToggle');
  listedEl.checked = !!prefs.listed;
  function setListed(on) { prefs.listed = on; listedEl.checked = $('setListed').checked = $('boardListed').checked = on; savePrefs(); sendPresence(); }
  listedEl.onchange = () => setListed(listedEl.checked);
  $('boardListed').checked = !!prefs.listed; $('boardListed').onchange = () => { setListed($('boardListed').checked); toast(prefs.listed ? 'People can see you here' : 'Hidden. Nobody can tap you to chat.'); };
  function sendPresence() {
    const named = !!account || !!savedName;
    socket.emit('presence', { listed: !!prefs.listed && named, gender: prefs.gender, purpose: prefs.purpose, mood: prefs.mood || null, city: prefs.city || null, age: prefs.age || null, mbti: prefs.mbti || null, campus: prefs.campus || null, avatar: !account && Number.isInteger(prefs.avatar) ? prefs.avatar : undefined });
  }
  window.addEventListener('ochena:profile', sendPresence);

  const STATUS_LABEL = { free: 'Free', searching: 'Searching', chatting: 'Chatting', room: 'In a room' };
  let whoTimer = null, outgoing = null, answering = false, invite = null;
  const searchOpen = () => $('searchScreen').classList.contains('open');
  function refreshWho() {
    clearTimeout(whoTimer);
    // less often than before, and only the numbers when the people list isn't open: saves a lot of data
    whoTimer = setTimeout(refreshWho, searchOpen() ? 5000 : 12000);
    if (!(homeEl.classList.contains('active') || searchOpen()) || document.hidden || !socket.connected) return;
    const wantPeople = searchOpen() || !$('boardBody').hidden;
    socket.emit('who', wantPeople ? { ver: whoVer } : { counts: true }, renderBoard);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshWho(); });
  var whoVer = null;
  function renderBoard(r) {
    if (!r) return;
    showStats(r);
    if (r.ver) whoVer = r.ver;
    if (r.same || !r.people) r.people = lastPeople; // nothing changed (or only numbers asked): keep what's on screen
    const c = r.counts, total = c.free + c.searching + c.chatting + c.room || 1;
    document.querySelectorAll('#boardBar i, #sBar i').forEach(i => { i.style.flexGrow = c[i.dataset.k]; i.title = `${STATUS_LABEL[i.dataset.k]}: ${c[i.dataset.k]}`; });
    document.querySelectorAll('[data-c]').forEach(b => { b.textContent = c[b.dataset.c]; });
    $('boardChart').setAttribute('aria-label', `${total} online: ${c.free} free, ${c.searching} searching, ${c.chatting} chatting, ${c.room} in rooms`);
    $('boardSummary').textContent = `${c.free + c.searching + c.chatting + c.room} online, ${c.free + c.searching} free`;
    $('boardEmpty').hidden = filterPeople(r.people).length > 0;
    lastPeople = r.people;
    renderPeople($('people'), filterPeople(r.people));
    renderPeople($('sPeople'), r.people);
  }
  var lastPeople = [], boardFilter = 'all';
  function setBoardOpen(open) {
    $('boardToggle').setAttribute('aria-expanded', String(open));
    $('boardBody').hidden = !open;
    prefs.boardOpen = open; savePrefs();
  }
  $('boardToggle').onclick = () => { setBoardOpen($('boardBody').hidden); if (!$('boardBody').hidden) { whoVer = null; refreshWho(); } };
  setBoardOpen(!!prefs.boardOpen);
  const filterPeople = list => list.filter(x => boardFilter === 'all' || (boardFilter === 'free' ? x.status === 'free' || x.status === 'searching' : x.gender === boardFilter));
  document.querySelectorAll('#boardFilter [data-f]').forEach(b => {
    b.onclick = () => {
      boardFilter = b.dataset.f;
      document.querySelectorAll('#boardFilter [data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderPeople($('people'), filterPeople(lastPeople));
      $('boardEmpty').hidden = filterPeople(lastPeople).length > 0;
    };
  });
  function renderPeople(box, list) {
    // keep tiles that didn't change so they don't re-animate every refresh
    const old = new Map([...box.children].map(el => [el.dataset.pub, el]));
    const frag = document.createDocumentFragment();
    list.forEach((x, idx) => {
      const sig = [x.name, x.avatar, x.gender, x.city, x.status].join('|');
      const prev = old.get(x.pub);
      if (prev && prev.dataset.sig === sig) { prev.classList.toggle('asked', !!(outgoing && outgoing.pub === x.pub)); frag.appendChild(prev); return; }
      const open = x.status !== 'room';
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'person-tile'; b.dataset.status = x.status; b.disabled = !open;
      b.dataset.pub = x.pub; b.dataset.sig = sig; b.style.animationDelay = Math.min(idx, 12) * 40 + 'ms';
      const f = document.createElement('span'); f.className = 'face';
      setFace(f, x.avatar, x.gender, x.founder || x.vip);
      if (x.founder || x.vip) b.classList.add('is-founder');
      const dot = document.createElement('i'); dot.className = 'st-dot';
      const fw = document.createElement('span'); fw.className = 'tile-face'; fw.append(f, dot);
      const n = document.createElement('b'); n.textContent = x.name;
      const m = document.createElement('small'); m.textContent = x.status === 'free' || x.status === 'searching' ? (x.city || STATUS_LABEL[x.status]) : STATUS_LABEL[x.status];
      b.append(fw, n, m);
      b.setAttribute('aria-label', `${x.name}, ${STATUS_LABEL[x.status]}${open ? '. Tap to ask to chat' : ''}`);
      if (outgoing && outgoing.pub === x.pub) b.classList.add('asked');
      b.onclick = () => askToChat(x);
      frag.appendChild(b);
    });
    box.replaceChildren(frag);
  }
  function askToChat(x) {
    if (!ensureReady()) return;
    if (dm) leaveStranger();
    if (partner) { toast('Finish your chat first.'); return; }
    myPerms = { calls: !!prefs.allowCalls, video: !!prefs.allowVideo, media: !!prefs.allowMedia, links: !!prefs.allowLinks };
    socket.emit('direct-request', { to: x.pub, prefs: findPayload() }, r => {
      if (!r || !r.ok) { toast((r && r.error) || 'Could not send the request'); refreshWho(); return; }
      outgoing = { pub: x.pub, name: r.name };
      setFace($('outFace'), x.avatar, x.gender);
      $('outName').textContent = r.name;
      $('outSub').textContent = x.status === 'chatting' ? 'They are in a chat. Waiting for their answer…' : 'Waiting for them to accept…';
      $('outgoing').hidden = false;
      document.querySelectorAll('.person-tile').forEach(t => t.classList.remove('asked'));
    });
  }
  OC.askToChat = askToChat; OC.hello = name => { playSound('match'); buzz([80, 60, 80]); toast(`${name} is here`); };
  $('outCancel').onclick = () => { socket.emit('direct-cancel'); outgoing = null; $('outgoing').hidden = true; };
  const endOutgoing = msg => { outgoing = null; $('outgoing').hidden = true; if (msg) toast(msg); refreshWho(); };
  socket.on('direct-declined', d => endOutgoing(d.busy ? `${d.name} is busy right now.` : `${d.name} can't chat right now.`));
  socket.on('direct-expired', d => endOutgoing(`${d.name} didn't answer.`));
  socket.on('direct-next', d => {
    if (!outgoing) outgoing = { name: d.name };
    outgoing.next = true;
    $('outSub').textContent = 'Will talk with you next, when their chat ends.';
    $('outgoing').hidden = false;
    toast(`${d.name} will talk with you next.`);
  });

  let inviteTimer = null;
  socket.on('direct-invite', d => {
    if (OC.inRoom && OC.inRoom()) { socket.emit('direct-answer', { from: d.from, mode: 'no' }); return; }
    invite = d;
    setFace($('inviteFace'), d.avatar, d.gender);
    $('inviteTitle').textContent = `${d.name} wants to chat`;
    $('inviteSub').textContent = d.busy
      ? `Switch to ${d.name} now, or talk with them next when this chat ends.`
      : d.link ? 'They opened your chat link.' : 'They found you in Online.';
    $('inviteYes').textContent = d.busy ? 'Switch now' : 'Chat now';
    $('inviteNext').hidden = !d.busy;
    const arc = $('inviteArc');
    arc.style.transition = 'none'; arc.style.strokeDashoffset = '0';
    requestAnimationFrame(() => requestAnimationFrame(() => { arc.style.transition = `stroke-dashoffset ${d.expiresIn}ms linear`; arc.style.strokeDashoffset = '296'; }));
    $('inviteSheet').classList.add('open');
    buzz([120, 80, 120]); playSound('match');
    clearTimeout(inviteTimer); inviteTimer = setTimeout(closeInvite, d.expiresIn);
  });
  function closeInvite() { invite = null; clearTimeout(inviteTimer); $('inviteSheet').classList.remove('open'); }
  socket.on('direct-cancelled', d => { if (invite && invite.from === d.from) closeInvite(); });
  socket.on('direct-gone', () => { answering = false; toast('That request is no longer available.'); if (chatState === 'searching' && !partner && homeEl.classList.contains('active')) setChatState('idle'); });
  $('inviteNo').onclick = () => { if (invite) socket.emit('direct-answer', { from: invite.from, mode: 'no' }); closeInvite(); };
  $('inviteNext').onclick = () => {
    if (!invite) return;
    socket.emit('direct-answer', { from: invite.from, mode: 'next' });
    toast(`You'll be connected with ${invite.name} when this chat ends.`);
    closeInvite();
  };
  $('inviteYes').onclick = () => {
    if (!invite) return;
    const from = invite.from;
    closeInvite();
    if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
    answering = true;
    if (dm) leaveStranger();
    if (partner) { endCallLocal(null); cancelRecording(); }
    if (chatState === 'idle') { showScreen(chatEl); prepareChat(); }
    socket.emit('direct-answer', { from, mode: 'now', prefs: findPayload() });
  };
  refreshWho();

  // ---------- text messages ----------
  const URL_RE = /\b(?:https?:\/\/|www\.)[^\s]+/i;
  const LOW_RE = /\b(suicid\w*|kill(ing)? my ?self|end my life|want to die|don'?t want to live|self[- ]?harm|atm[ao]h[ao]tta?ya?|more jete (chai|icch?e)|morte (chai|icch?a)|m[ao]re jabo|bachte chai ?na|jibon shesh kor\w*)\b|আত্মহত্যা|মরে যেতে চাই|মরতে চাই|বাঁচতে চাই না/i;
  let lowShown = 0;
  function careCard(v) {
    if (!LOW_RE.test(v) || Date.now() - lowShown < 600000) return;
    lowShown = Date.now();
    const c = gameCard('You matter. Please talk to someone trained too.', '', [], 'care');
    const row = document.createElement('div'); row.className = 'game-row';
    for (const [t, n] of [['Kaan Pete Roi', '09612119911'], ['Emergency 999', '999']]) { const a = document.createElement('a'); a.className = 'btn primary sm'; a.href = 'tel:' + n; a.textContent = t; row.appendChild(a); }
    c.appendChild(row);
  }
  function sendText(v) {
    if (!v || !partner) return false;
    if (URL_RE.test(v) && !partner.perms.links) {
      requestPerm('links');
      addSys(`${partner.name} hasn't allowed links yet, so your message wasn't sent.`, 'warn');
      return false;
    }
    const id = genId();
    const d = addMsg(v, 'me');
    d.dataset.at = Date.now();
    allowUnsend(d, id);
    const rp = replyTo; clearReply();
    if (rp) addQuote(d, rp.text, rp.mine ? 'You' : partner.name, rp.id);
    hideOpeners(); careCard(v);
    if (dm) dmSent(d);
    tell('chat', { id, text: v, reply: rp }, (err, r) => {
      if (!err && r && r.ok) { setTick(d, 'sent'); return; }
      d.classList.add('failed');
      const m = document.createElement('span'); m.className = 'meta fail';
      m.textContent = r && r.reason === 'links-off' ? 'Not sent: they turned off links' : r && r.reason === 'slow-down' ? 'Not sent: slow down a little' : 'Not sent';
      d.appendChild(m);
    });
    return true;
  }
  // empty: the button is a thumbs up. With words in the box it is the blue plane.
  function paintSend() {
    const words = !!msgInput.value.trim();
    $('composer').classList.toggle('has-text', words || !!editing);
    sendBtn.setAttribute('aria-label', words ? 'Send' : 'Send a like');
  }
  function sendNow() {
    const v = msgInput.value.trim();
    if (!partner) return;
    if (!v) { if (!editing) sendSticker('like'); return; }
    if (editing) { saveEdit(v); return; }
    if (sendText(v)) { msgInput.value = ''; fitInput(); paintSend(); if (!typingHere()) closeEmoji(); }
    clearTimeout(draftTimer); if (lastDraft) { lastDraft = ''; socket.emit('draft', ''); }
    sendTyping(false);
    scrollDown(true);
  }
  $('composer').addEventListener('submit', e => { e.preventDefault(); sendNow(); });
  // The keyboard stays up: nothing around the typing box may take the focus away from it
  const typingHere = () => document.activeElement === msgInput;
  $('composer').addEventListener('mousedown', e => { if (e.target !== msgInput && typingHere()) e.preventDefault(); });
  sendBtn.addEventListener('touchend', e => {
    if (sendBtn.disabled) return;
    e.preventDefault(); // no click after this, so the phone never moves the focus
    const t = e.changedTouches[0], r = sendBtn.getBoundingClientRect();
    if (t.clientX < r.left - 12 || t.clientX > r.right + 12 || t.clientY < r.top - 12 || t.clientY > r.bottom + 12) return;
    const keep = typingHere(); sendNow(); if (keep) msgInput.focus({ preventScroll: true });
  }, { passive: false });
  // The typing box grows with long messages (up to about 5 lines), then scrolls inside itself
  function fitInput() {
    if (!msgInput.value) { msgInput.style.height = ''; msgInput.style.overflowY = 'hidden'; paintSend(); return; }
    msgInput.style.height = 'auto';
    const border = msgInput.offsetHeight - msgInput.clientHeight;
    const h = Math.max(msgInput.scrollHeight + border, 44);
    msgInput.style.height = Math.min(h, 134) + 'px';
    msgInput.style.overflowY = h > 134 ? 'auto' : 'hidden';
  }
  // Enter sends, Shift and Enter starts a new line. Phone keyboards often hide the key while a word is being composed, so the new line itself is caught too.
  let shiftDown = false;
  msgInput.addEventListener('keydown', e => {
    shiftDown = e.shiftKey;
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (msgInput.value.trim()) sendNow(); }
  });
  msgInput.addEventListener('beforeinput', e => {
    if (!/^insert(LineBreak|Paragraph)$/.test(e.inputType) || shiftDown) return;
    if (e.cancelable) { e.preventDefault(); if (msgInput.value.trim()) setTimeout(sendNow); }
  });
  let draftTimer = null, lastDraft = '';
  function sendDraft(now) {
    if (!partner || prefs.liveTyping === false || editing) return;
    const v = msgInput.value;
    if (v === lastDraft) return;
    clearTimeout(draftTimer);
    const go = () => { lastDraft = msgInput.value; socket.emit('draft', lastDraft); };
    if (now) go(); else draftTimer = setTimeout(go, 70);
  }
  msgInput.addEventListener('input', e => {
    if (e && !shiftDown && (/^insert(LineBreak|Paragraph)$/.test(e.inputType || '') || (e.data === '\n'))) { msgInput.value = msgInput.value.replace(/\n(?=[^\n]*$)/, ''); if (msgInput.value.trim()) { sendNow(); return; } }
    fitInput(); paintSend();
    sendDraft();
    sendTyping(!!msgInput.value);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => sendTyping(false), 2500);
  });
  function sendTyping(on) { if (on !== typingSent && partner) { typingSent = on; socket.emit('typing', on); } }
  socket.on('chat', m => {
    draftEl.remove();
    const d = addMsg(m.text, 'them');
    d.dataset.id = m.id;
    if (m.reply) addQuote(d, m.reply.text, m.reply.mine ? (partner ? partner.name : 'Them') : 'You', m.reply.id);
    addTheirActions(d, m.id);
    showTyping(false);
    markSeen(m.id);
    alertNew(partner ? `${partner.name}: ${m.text}` : m.text);
  });

  // ---------- unsend ----------
  // one way to send, two places it can go
  const DM_EV = { chat: 'dm-send', sticker: 'dm-send', edit: 'dm-edit', react: 'dm-react', seen: 'dm-seen', unsend: 'dm-unsend' };
  function tell(ev, d, ack) {
    const e = dm ? DM_EV[ev] : ev, m = dm ? { ...d, to: dm.id } : d;
    if (ack) socket.timeout(15000).emit(e, m, ack); else socket.emit(e, m);
  }
  function allowUnsend(d, id) {
    d.dataset.id = id;
    d.classList.add('mine');
    d.tabIndex = 0;
    d.setAttribute('aria-label', 'Your message. Tap for options.');
    const bar = document.createElement('div');
    bar.className = 'msg-actions';
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Unsend';
    b.onclick = ev => {
      ev.stopPropagation();
      tell('unsend', { id });
      replaceWithNote(d, 'You unsent a message.');
    };
    bar.appendChild(b);
    if (!d.classList.contains('media')) {
      if (d.querySelector('.mtext')) {
        bar.prepend(actionButton('Edit', () => startEdit(d, id)));
        if (!dm) bar.prepend(actionButton('Copy', () => copyText(d)));
      }
      bar.prepend(replyButton(d, id, true));
    }
    d.after(bar);
    d._bar = bar;
    d.addEventListener('click', ev => {
      if (ev.target.closest('button, .vp, video')) return;
      if (d._swiped && Date.now() - d._swiped < 400) return;
      const open = !bar.classList.contains('open');
      messagesEl.querySelectorAll('.msg-actions.open').forEach(x => x.classList.remove('open'));
      bar.classList.toggle('open', open);
      if (open) setTimeout(() => bar.scrollIntoView({ block: 'nearest' }), 260);
    });
  }
  function replaceWithNote(el, text) {
    if (!el) return;
    el.querySelectorAll('canvas').forEach(c => { c.width = 1; c.height = 1; });
    el.querySelectorAll('video').forEach(v => { v.pause(); v.removeAttribute('src'); v.load(); });
    if (el._audio) { el._audio.pause(); el._audio.src = ''; }
    if (el._bar) el._bar.remove();
    const n = document.createElement('div');
    n.className = 'msg sys unsent'; n.textContent = text;
    el.replaceWith(n);
  }
  socket.on('unsent', ({ id }) => {
    const el = messagesEl.querySelector(`[data-id="${id}"]`);
    if (viewerId === id) closeViewer();
    if (el) replaceWithNote(el, `${partner ? partner.name : 'They'} unsent a message.`);
  });
  document.addEventListener('click', ev => {
    if (!ev.target.closest('.msg.mine, .msg.them, .msg-actions')) messagesEl.querySelectorAll('.msg-actions.open').forEach(x => x.classList.remove('open'));
  });
  socket.on('typing', on => { showTyping(on); if (!on) showDraft(''); });
  // their words appear letter by letter before they send
  const draftEl = document.createElement('div');
  draftEl.className = 'msg them draft'; draftEl.setAttribute('aria-live', 'off');
  function showDraft(t) {
    if (!t || !partner) { draftEl.remove(); return; }
    if (prefs.liveTyping === false) { draftEl.remove(); showTyping(true); return; }
    draftEl.textContent = t;
    if (draftEl.parentNode !== messagesEl || messagesEl.lastElementChild !== draftEl) messagesEl.appendChild(draftEl);
    showTyping(false);
    scrollDown(false);
  }
  socket.on('draft', t => showDraft(typeof t === 'string' ? t : ''));
  socket.on('no-skip', ({ name }) => toast(`${name} is the founder of Ochenaa, so this chat can't be skipped.`));
  function showTyping(on) { typingEl.classList.toggle('on', !!on); }

  // Keep reading older messages without being pulled down; show a "New messages" button instead
  const jumpBtn = $('jumpBtn');
  function nearBottom() { return messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 80; }
  let quiet = false;
  function scrollDown(force) {
    if (quiet) return;
    if (force || nearBottom() || messagesEl.childElementCount < 2) {
      messagesEl.scrollTo({ top: messagesEl.scrollHeight, behavior: force === true ? 'smooth' : 'auto' });
      jumpBtn.hidden = true;
    } else jumpBtn.hidden = false;
  }
  messagesEl.addEventListener('scroll', () => { if (nearBottom()) jumpBtn.hidden = true; }, { passive: true });
  jumpBtn.onclick = () => scrollDown(true);
  // Text with clickable links; opening a link always asks first
  function renderRichText(el, text) {
    const re = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) appendFormatted(el, text.slice(last, m.index));
      let raw = m[0].replace(/[.,!?;:)]+$/, '');
      const href = /^https?:/i.test(raw) ? raw : 'https://' + raw;
      let host = '';
      try { const u = new URL(href); if (u.protocol !== 'http:' && u.protocol !== 'https:') throw 0; host = u.hostname.replace(/^www\./, ''); } catch { el.appendChild(document.createTextNode(raw)); last = m.index + raw.length; continue; }
      const a = document.createElement('a');
      a.className = 'msg-link'; a.href = href; a.rel = 'noopener noreferrer nofollow'; a.target = '_blank';
      const hostEl = document.createElement('b'); hostEl.textContent = host;
      const urlEl = document.createElement('span'); urlEl.textContent = raw.length > 60 ? raw.slice(0, 57) + '…' : raw;
      a.append(hostEl, urlEl);
      a.onclick = ev => {
        ev.preventDefault(); ev.stopPropagation();
        if (confirm(`Open ${host}?\n\nYou're leaving Ochenaa. Only open links from people you trust.`)) window.open(href, '_blank', 'noopener,noreferrer');
      };
      el.appendChild(a);
      last = m.index + raw.length;
      re.lastIndex = last;
    }
    if (last < text.length) appendFormatted(el, text.slice(last));
  }
  function addMsg(text, who) {
    const d = document.createElement('div');
    d.className = 'msg ' + who;
    if (who === 'me' || who === 'them') {
      const t = document.createElement('span'); t.className = 'mtext';
      renderRichText(t, text);
      d.appendChild(t);
      d.dataset.text = text;
      addMeta(d, who === 'me');
      if (vanish) scheduleVanish(d);
    } else d.textContent = text;
    { const stick = nearBottom() || d.classList.contains('me'); messagesEl.appendChild(d); scrollDown(stick); }
    return d;
  }
  function addSys(text, extra) { return addMsg(text, 'sys' + (extra ? ' ' + extra : '')); }
  function addCard(text, yesLabel, noLabel, onYes, onNo, group) {
    const card = document.createElement('div');
    card.className = 'sys-card';
    if (group) card.dataset.group = group;
    const p = document.createElement('div'); p.textContent = text; card.appendChild(p);
    const row = document.createElement('div'); row.className = 'row';
    const yes = document.createElement('button'); yes.className = 'yes'; yes.type = 'button'; yes.textContent = yesLabel;
    const no = document.createElement('button'); no.className = 'no'; no.type = 'button'; no.textContent = noLabel;
    const done = label => { if (card.classList.contains('done')) return; row.remove(); card.classList.add('done'); const s = document.createElement('div'); s.className = 'result'; s.textContent = label; card.appendChild(s); };
    card._close = () => done('Answered.');
    const closeGroup = () => { if (group) messagesEl.querySelectorAll(`.sys-card[data-group="${group}"]:not(.done)`).forEach(c => c !== card && c._close()); };
    yes.onclick = () => { done(yesLabel === 'Allow' ? 'You allowed this.' : `You chose: ${yesLabel}.`); closeGroup(); onYes(); };
    no.onclick = () => { done(noLabel === 'Not now' ? 'You declined.' : `You chose: ${noLabel}.`); closeGroup(); onNo(); };
    row.append(yes, no); card.appendChild(row);
    messagesEl.appendChild(card); scrollDown();
    return card;
  }
  function clearMessages() {
    if (typeof players !== 'undefined') { players.forEach(p => { p.pause(); p.src = ''; }); players.length = 0; }
    messagesEl.innerHTML = '';
    while (objectUrls.length) URL.revokeObjectURL(objectUrls.pop());
  }

  // =====================================================================
  // A friend's chat: the same screen and tools as with a stranger, and nothing to ask for
  //   permanent:    the words are saved until someone deletes them
  //   disappearing: the words are gone a minute after they are read
  //   photos, videos and voice messages are passed on and never kept, in both
  // =====================================================================
  const OPEN_PERMS = { calls: true, video: true, media: true, links: true };
  const FADE_MS = 60000;
  const MODE_NOTE = { keep: 'Words stay until one of you deletes them. Photos, videos and voice are never stored.', fade: 'Words go a minute after they are read. Photos, videos and voice are never stored.' };
  const myUid = () => (account ? account.id : null);
  const asPartner = f => ({ name: f.username, avatar: f.avatar, gender: f.gender || null, perms: { ...OPEN_PERMS }, registered: true, friend: true, online: !!f.online, founder: !!f.founder, vip: f.vip || null, interests: [], id: f.id });
  async function openDm(f, keepCall) {
    if (dm && dm.id === f.id) { showScreen(chatEl); return true; }
    if (partner && !dm && !confirm(`Leave your chat with ${partner.name}?`)) return false;
    if (chatState !== 'idle') leaveStranger(keepCall);
    if (OC.pauseRadio && keepCall) OC.pauseRadio();
    chatSpace = null; talk = null; wantCampus = null; game = null;
    dm = { id: f.id, mode: f.mode || 'keep', last: 0, ready: false, label: f.label || 'friend' };
    document.body.classList.add('in-dm');
    try { sessionStorage.setItem('ochena.dm', f.id); } catch { /* private mode */ }
    partner = asPartner(f);
    if (keepCall !== true) endCallLocal(null);
    clearMessages();
    showScreen(chatEl); setChatState('friend'); hideOpeners(); renderPartner(); paintDmMenu();
    return loadDm();
  }
  function loadDm() {
    const id = dm.id;
    return new Promise(done => socket.timeout(12000).emit('dm-open', { id }, (err, r) => {
      if (!dm || dm.id !== id) return done(false);
      if (err) { if (!dm.ready) toast('Could not open this chat. Check your internet.'); return done(false); }
      if (!r || !r.ok) { leaveStranger(); OC.openFriends(); toast('Could not open this chat'); return done(false); }
      partner = { ...asPartner(r.friend) }; dm.mode = r.mode;
      const again = dm.ready; dm.ready = true;
      quiet = true;
      if (!again) {
        if (r.messages.length === 50) earlier(r.messages[0].at);
        dm.first = r.messages[0] && r.messages[0].at;
      }
      for (const m of r.messages) if (!again || !messagesEl.querySelector(`[data-id="${CSS.escape(m.id)}"]`)) dmAdd(m);
      if (!r.messages.length && !again) addSys(`You and ${partner.name} are friends. Say anything.`, 'dm-note');
      quiet = false;
      renderPartner(); paintDmMenu();
      requestAnimationFrame(() => { messagesEl.scrollTop = messagesEl.scrollHeight; jumpBtn.hidden = true; });
      const last = [...r.messages].reverse().find(m => m.from === id);
      if (last) markSeen(last.id);
      if (OC.dmOpened) OC.dmOpened(id).forEach(x => fromFriend({ from: id, ...x })); // what came live while this chat was closed
      if (!coarse.matches) msgInput.focus({ preventScroll: true });
      done(true);
    }));
  }
  // a small time in the middle whenever the talk paused for a while
  function dmStamp(at, before) {
    if (!dm) return;
    const t = new Date(at), gap = at - dm.last; dm.last = at;
    if (gap < 20 * 60000) return;
    const now = new Date(), day = t.toDateString() === now.toDateString() ? '' : now - t < 6 * 86400000 ? t.toLocaleDateString([], { weekday: 'short' }) + ' ' : t.toLocaleDateString([], { day: 'numeric', month: 'short', year: t.getFullYear() === now.getFullYear() ? undefined : 'numeric' }) + ', ';
    const el = document.createElement('div'); el.className = 'msg sys stamp'; el.textContent = day + t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (before) messagesEl.insertBefore(el, before); else messagesEl.appendChild(el);
  }
  function dmSent(d) { dmStamp(Date.now(), d); if (dm.mode === 'fade') d.dataset.fade = '1'; }
  const fadeSoon = d => { if (d._fading) return; d._fading = true; scheduleVanish(d, FADE_MS); };
  function dmAdd(m) {
    const mine = m.from === myUid(), who = mine ? 'me' : 'them', x = m.extra || {};
    dmStamp(new Date(m.at).getTime());
    const st = /^\[\[sticker\]\](\w+)$/.exec(m.body);
    let d;
    if (st && STK[st[1]]) d = addSticker(st[1], who, m.id);
    else if (m.body.startsWith('[[meet]]') && OC.meetBubble) { d = OC.meetBubble(m.body.slice(8), mine); messagesEl.appendChild(d); scrollDown(mine); }
    else d = addMsg(m.body, who);
    d.dataset.at = new Date(m.at).getTime();
    if (x.reply) addQuote(d, x.reply.text, x.reply.mine === mine ? 'You' : partner.name, x.reply.id);
    if (mine) { allowUnsend(d, m.id); setTick(d, 'sent'); } else { d.dataset.id = m.id; addTheirActions(d, m.id); }
    if (x.edited) markEdited(d);
    if (x.r) for (const r of Object.values(x.r)) if (r && REACT_ICON[r]) showReaction(d, r);
    if (x.vanish) d.dataset.fade = '1';
    return d;
  }
  function earlier(before) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'load-more'; b.textContent = 'Earlier messages';
    b.onclick = () => {
      b.disabled = true;
      socket.emit('dm-history', { with: dm.id, before }, r => {
        if (!dm) return;
        const list = (r && r.messages) || [], mark = document.createElement('i'), keep = dm.last, h = messagesEl.scrollHeight;
        quiet = true; dm.last = 0; messagesEl.appendChild(mark); list.forEach(dmAdd); dm.last = keep; quiet = false;
        const nodes = []; for (let n = mark.nextSibling; n; n = n.nextSibling) nodes.push(n);
        b.after(...nodes); mark.remove(); b.remove();
        if (list.length === 50) { const more = earlier(list[0].at); messagesEl.prepend(more); }
        messagesEl.scrollTop = messagesEl.scrollHeight - h;
      });
    };
    messagesEl.appendChild(b);
    return b;
  }
  // a saved message arrives. True if it landed in the chat that is open.
  OC.dmIn = msg => {
    if (!dm || !dm.ready || (msg.from !== dm.id && msg.to !== dm.id)) return false;
    if (messagesEl.querySelector(`[data-id="${CSS.escape(msg.id)}"]`)) return true;
    draftEl.remove(); showTyping(false); hideOpeners();
    dmAdd(msg);
    if (msg.from === dm.id) { markSeen(msg.id); alertNew(`${partner.name}: ${/^\[\[/.test(msg.body) ? 'New message' : msg.body}`); }
    return true;
  };
  // everything live: typing, photos, games, reactions. The same handlers as with a stranger.
  const LIVE_EV = ['typing', 'draft', 'react', 'edited', 'seen', 'poll', 'vote', 'nudge', 'media', 'media-opened', 'game', 'play-ask', 'shot'];
  function fromFriend({ from, ev, data }) {
    if (!LIVE_EV.includes(ev)) return;
    if (dm && dm.ready && dm.id === from) socket.listeners(ev).forEach(fn => fn(data));
    else if (OC.friendLive) OC.friendLive(from, ev, data);
  }
  socket.on('fr', fromFriend);
  socket.on('friend-status', ({ id, online }) => { if (dm && dm.id === id) { partner.online = online; if (!online) { showDraft(''); showTyping(false); } renderPartner(); } });
  socket.on('friend-removed', ({ id }) => { if (dm && dm.id === id) { leaveStranger(); OC.openFriends(); toast('You are not friends any more'); } });
  socket.on('dm-deleted', ({ id }) => { const el = messagesEl.querySelector(`[data-id="${CSS.escape(id)}"]`); if (dm && el) replaceWithNote(el, 'Message unsent.'); });
  socket.on('dm-mode', ({ with: id, mode, by }) => {
    if (OC.friendMode) OC.friendMode(id, mode);
    if (!dm || dm.id !== id || dm.mode === mode) return;
    dm.mode = mode; renderPartner(); paintDmMenu();
    addSys(`${by || 'You'} made this chat ${mode === 'fade' ? 'disappearing. New words go a minute after they are read.' : 'permanent.'}`, 'common');
  });
  socket.on('dm-cleared', ({ with: id, by }) => {
    if (OC.friendCleared) OC.friendCleared(id);
    if (!dm || dm.id !== id) return;
    clearMessages(); dm.last = 0; addSys(by ? `${by} deleted this chat.` : 'This chat was deleted.');
  });
  // the friend's part of the chat menu
  function paintDmMenu() {
    if (!dm) return;
    $('chatMenuTitle').textContent = partner.name;
    $('dmModeSeg').querySelectorAll('button').forEach(b => { b.setAttribute('aria-checked', String(b.dataset.v === dm.mode)); b.setAttribute('aria-pressed', String(b.dataset.v === dm.mode)); });
    $('dmModeNote').textContent = MODE_NOTE[dm.mode];
    $('dmLabel').value = dm.label;
  }
  $('dmModeSeg').querySelectorAll('button').forEach(b => { b.onclick = () => {
    if (!dm || dm.mode === b.dataset.v) return;
    const id = dm.id, mode = b.dataset.v;
    socket.emit('dm-mode', { id, mode }, r => {
      if (!r || !r.ok) return toast('Could not change it. Try again.');
      if (OC.friendMode) OC.friendMode(id, mode);
      if (!dm || dm.id !== id) return;
      dm.mode = mode; renderPartner(); paintDmMenu();
      addSys(`You made this chat ${mode === 'fade' ? 'disappearing. New words go a minute after they are read.' : 'permanent.'}`, 'common');
    });
  }; });
  $('dmLabel').onchange = () => { if (!dm) return; const id = dm.id, label = $('dmLabel').value; socket.emit('friend-label', { id, label }, r => { if (r && r.ok) { if (dm && dm.id === id) dm.label = label; if (OC.friendLabel) OC.friendLabel(id, label); } else { toast('Could not change it'); if (dm) $('dmLabel').value = dm.label; } }); };
  $('dmClear').onclick = () => {
    if (!dm) return;
    closeMenu();
    const id = dm.id, name = partner.name;
    const wipe = both => socket.emit('dm-clear', { id, both }, r => {
      if (!r || !r.ok) return toast('Could not delete it. Try again.');
      if (OC.friendCleared) OC.friendCleared(id);
      if (dm && dm.id === id) { clearMessages(); dm.last = 0; addSys(both ? 'Deleted for both of you.' : 'Deleted for you.'); }
    });
    OC.actions(`Delete your chat with ${name}?`, [{ label: 'Delete for both of us', danger: true, run: () => wipe(true) }, { label: 'Delete for me', danger: true, run: () => wipe(false) }]);
  };
  $('dmRemove').onclick = () => { if (!dm) return; closeMenu(); const id = dm.id; OC.actions(`Remove ${partner.name}? The chat goes for both of you.`, [{ label: 'Remove friend', danger: true, run: () => socket.emit('friend-remove', { id }, () => {}) }]); };
  // Screenshots: random chats allow them, friends' chats do not. A web page cannot stop the phone itself, so it does what a page can:
  // the words blur when the window is not in front (snipping tools take the front), and the screenshot keys blur them and tell the friend.
  const veil = on => document.body.classList.toggle('veiled', on && !!dm);
  window.addEventListener('blur', () => veil(true));
  window.addEventListener('focus', () => veil(false));
  document.addEventListener('visibilitychange', () => veil(document.hidden));
  function shotKey() {
    if (!dm || !chatEl.classList.contains('active')) return;
    veil(true); setTimeout(() => { if (document.hasFocus()) veil(false); }, 2500);
    try { navigator.clipboard.writeText(' ').catch(() => {}); } catch { /* no clipboard here */ }
    socket.emit('dm-shot'); toast('Screenshots are off in friend chats');
  }
  document.addEventListener('keyup', e => { if (e.key === 'PrintScreen') shotKey(); });
  document.addEventListener('keydown', e => { if (e.metaKey && e.shiftKey && ['3', '4', '5', 's', 'S'].includes(e.key)) shotKey(); });
  socket.on('shot', () => { if (dm) addSys(`${partner.name} tried to take a screenshot.`, 'warn'); });
  for (const ev of ['copy', 'contextmenu']) messagesEl.addEventListener(ev, e => { if (dm) e.preventDefault(); });

  // =====================================================================
  // Permissions (allow calls / allow media) + requests (max 2 each)
  // =====================================================================
  function onToggle(type, el) {
    myPerms[type] = el.checked;
    if (el.checked) messagesEl.querySelectorAll(`.sys-card[data-group="req-${type}"]:not(.done)`).forEach(c => c._close());
    if (type === 'calls') prefs.allowCalls = el.checked;
    else if (type === 'video') prefs.allowVideo = el.checked;
    else if (type === 'media') prefs.allowMedia = el.checked;
    else prefs.allowLinks = el.checked;
    savePrefs();
    if (partner) socket.emit('perms', myPerms);
  }
  allowCallsEl.onchange = () => onToggle('calls', allowCallsEl);
  allowMediaEl.onchange = () => onToggle('media', allowMediaEl);
  allowLinksEl.onchange = () => onToggle('links', allowLinksEl);
  allowVideoEl.onchange = () => onToggle('video', allowVideoEl);

  function requestPerm(type) {
    if (!partner) return;
    if (reqLeft[type] <= 0) {
      addSys(`You've already asked ${partner.name} twice. You can't ask again.`, 'warn');
      return;
    }
    socket.emit('perm-request', { type });
  }
  socket.on('request-result', r => {
    if (!partner) return;
    reqLeft[r.type] = r.left;
    if (r.ok) addSys(`Asked ${partner.name} to allow ${TYPE_LABEL[r.type]}. (${r.left} request${r.left === 1 ? '' : 's'} left)`);
    else if (r.reason === 'limit') addSys(`You've already asked ${partner.name} twice. You can't ask again.`, 'warn');
    else if (r.reason === 'already') { partner.perms[r.type] = true; renderPartner(); }
  });
  socket.on('perm-request', ({ type }) => {
    if (!partner) return;
    const text = type === 'calls'
      ? `${partner.name} wants to voice call you. Allow voice calls?`
      : type === 'video' ? `${partner.name} wants to video call you. Allow video calls?`
      : type === 'links' ? `${partner.name} wants to share links with you. Allow links?`
      : `${partner.name} wants to send you photos, videos and voice messages. Allow?`;
    addCard(text, 'Allow', 'Not now', () => {
      socket.emit('perm-answer', { type, allow: true });
      myPerms[type] = true; // for this chat only; your saved default stays the same
      ({ calls: allowCallsEl, video: allowVideoEl, media: allowMediaEl, links: allowLinksEl })[type].checked = true;
    }, () => socket.emit('perm-answer', { type, allow: false }), 'req-' + type);
  });
  socket.on('perm-granted', ({ type }) => { if (partner) addSys(`${partner.name} allowed ${TYPE_LABEL[type]}.`); });
  socket.on('perm-declined', ({ type }) => { if (partner) addSys(`${partner.name} didn't allow ${TYPE_LABEL[type]}.`, 'warn'); });
  socket.on('partner-perms', p => { if (partner) { partner.perms = p; renderPartner(); } });

  // =====================================================================
  // Voice calls
  // =====================================================================
  let ringFrom = null, theirPic = true; // ringFrom: a friend's card while their chat is not open. theirPic: their camera is on
  const onLine = () => (ringFrom ? { name: ringFrom.username, avatar: ringFrom.avatar, gender: ringFrom.gender } : partner);
  const lineName = () => (onLine() ? onLine().name : 'Stranger');
  function paintLine() {
    const w = onLine();
    for (const el of [$('callFace'), $('callFaceBig')]) if (w) setFace(el, w.avatar, w.gender); else { el.textContent = '?'; el.classList.remove('female', 'founder'); }
    $('callName').textContent = lineName();
    $('videoName').textContent = callVideo ? lineName() : '';
  }
  function setCall(s, status) {
    callState = s;
    callPanel.dataset.call = s === 'none' ? '' : s;
    callPanel.hidden = s === 'none';
    if (status !== undefined) callStatus.textContent = status;
    $('hangL').textContent = s === 'incoming' ? 'Decline' : s === 'outgoing' ? 'Cancel' : 'Hang up';
    $('callSub').textContent = s === 'outgoing' ? (callVideo ? 'Ringing…' : '') : s === 'incoming' ? (callVideo ? 'Incoming video call' : 'Incoming voice call') : '';
    callPanel.dataset.video = callVideo && s !== 'none' ? '1' : '';
    document.body.classList.toggle('video-live', callVideo && s === 'active');
    document.body.classList.toggle('on-call', s !== 'none');
    renderPartner(); paintTalk(); paintLine(); paintPicture();
    if (s === 'none' || s === 'incoming') callMin = false;
    renderCallMini();
    holdAwake(s === 'active' && callVideo);
    if (s === 'active' && 'mediaSession' in navigator) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: callVideo ? 'Ochenaa video call' : 'Ochenaa call', artist: lineName(), artwork: [{ src: '/logo-192.png', sizes: '192x192', type: 'image/png' }] }); } catch { /* fine */ }
    }
  }
  // minimise the call to keep texting; the chat gets the whole screen
  var callMin = false, screenTrack = null, camTrack = null, wakeLock = null; // var: setCall can run before these lines
  function renderCallMini() {
    const on = callMin && callState !== 'none';
    chatEl.classList.toggle('call-min', on); callPanel.classList.toggle('min', on);
    document.body.classList.toggle('voice-card', callState !== 'none' && !callVideo && !callMin);
    $('callMini').hidden = !on;
    $('cmName').textContent = `${callVideo ? 'Video call' : 'Call'} with ${lineName()}`;
    $('cmTime').textContent = callState === 'active' ? timerEl.textContent : callState === 'outgoing' ? 'Ringing…' : 'Connecting…';
  }
  function setCallMin(v) { callMin = v; renderCallMini(); if (v) setTimeout(() => msgInput.focus({ preventScroll: true }), 50); }
  $('callMinBtn').onclick = () => setCallMin(true);
  $('cmOpen').onclick = e => { e.stopPropagation(); setCallMin(false); };
  $('callMini').onclick = () => setCallMin(false);
  $('callMini').onkeydown = e => { if (e.key === 'Enter') setCallMin(false); };
  $('cmHang').onclick = e => { e.stopPropagation(); $('hangBtn').click(); };
  $('videoStage').addEventListener('click', () => { if (callMin) setCallMin(false); });
  msgInput.addEventListener('focus', () => { if (!callMin && (callVideo || coarse.matches) && ['active', 'connecting'].includes(callState)) { callMin = true; renderCallMini(); } });
  // keep the screen on during a video call
  async function holdAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
      else if (!on && wakeLock) { const w = wakeLock; wakeLock = null; w.release().catch(() => {}); }
    } catch { /* not allowed right now */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && callState === 'active' && callVideo) holdAwake(true); });
  // screen sharing (computers; most phones' browsers can't share the screen)
  const canShareScreen = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  if (!canShareScreen) $('shareBtn').closest('.cc').classList.add('no-share');
  function shareUi(on) {
    $('shareBtn').setAttribute('aria-pressed', String(on));
    $('shareL').textContent = on ? 'Stop sharing' : 'Share screen';
    callPanel.classList.toggle('sharing', on);
  }
  $('shareBtn').onclick = async () => {
    if (screenTrack) { stopShare(); return; }
    const sender = pc && camSender;
    if (!sender) { toast('Screen sharing works during a video call'); return; }
    try {
      const ds = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 }, width: { ideal: 1920 } }, audio: false });
      const t = ds.getVideoTracks()[0];
      if (!pc) { t.stop(); return; }
      camTrack = sender.track;
      try { t.contentHint = 'detail'; } catch { /* fine */ }
      await sender.replaceTrack(t);
      screenTrack = t;
      t.onended = stopShare;
      $('localVideo').srcObject = new MediaStream([t]); $('localVideo').classList.remove('mirror');
      shareUi(true);
      addSys('You are sharing your screen.'); tellPicture();
    } catch { toast('Screen sharing was cancelled'); }
  };
  async function stopShare() {
    if (!screenTrack) return;
    const t = screenTrack; screenTrack = null; t.onended = null;
    const sender = pc && camSender;
    if (sender && camTrack && camTrack.readyState === 'live') await sender.replaceTrack(camTrack).catch(() => {});
    t.stop();
    if (localStream) { $('localVideo').srcObject = localStream; $('localVideo').classList.toggle('mirror', prefs.mirrorSelf !== false && facing === 'user'); }
    shareUi(false); tellPicture();
  }
  // clearer calls: Opus with error correction, sensible bitrates
  function tuneSdp(sdp) {
    const m = sdp.match(/a=rtpmap:(\d+) opus\/48000/i);
    if (!m) return sdp;
    return sdp.replace(new RegExp('a=fmtp:' + m[1] + ' ([^\\r\\n]*)'), (line, params) => {
      const keep = params.split(';').map(x => x.trim()).filter(x => x && !/^(useinbandfec|maxaveragebitrate|usedtx)=/.test(x));
      keep.push('useinbandfec=1', 'usedtx=0', 'maxaveragebitrate=64000');
      return 'a=fmtp:' + m[1] + ' ' + keep.join(';');
    });
  }
  function tuneSenders(my) {
    my.getSenders().forEach(sd => {
      if (!sd.track || !sd.getParameters) return;
      const p = sd.getParameters();
      if (!p.encodings || !p.encodings.length) return;
      if (sd.track.kind === 'audio') { p.encodings[0].maxBitrate = 64000; p.encodings[0].priority = 'high'; p.encodings[0].networkPriority = 'high'; }
      else { p.encodings[0].maxBitrate = 1500000; p.degradationPreference = 'balanced'; }
      sd.setParameters(p).catch(() => {});
    });
  }

  async function getMic(video) {
    if (OC.pauseRadio) OC.pauseRadio();
    if (localStream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) {
      addSys("Your browser doesn't support voice calls. Try Chrome, Firefox or Safari.", 'warn');
      return false;
    }
    const audio = audioConstraints();
    let st = null;
    try {
      if (video) {
        try { st = await navigator.mediaDevices.getUserMedia({ audio, video: camWants(facing) }); }
        catch { st = await navigator.mediaDevices.getUserMedia({ audio, video: false }); toast('Camera not available, so they will only hear you'); }
      } else st = await navigator.mediaDevices.getUserMedia({ audio, video: false });
    } catch {
      const t = video ? 'Camera and microphone access are needed for video calls.' : 'Microphone access is needed for calls. Allow the mic in your browser and try again.';
      if (chatEl.classList.contains('active')) addSys(t, 'warn'); else toast(t);
      return false;
    }
    if (localStream) releaseMic(); // never two cameras at once
    localStream = st; watchCam();
    camOff = false; applyCam();
    showLocal();
    muted = false; applyMute();
    setupAudioMeters();
    // fetch the relay list fresh for every call: relay passwords can expire
    iceConfig = await fetch('/api/ice', { cache: 'no-store' }).then(r => r.json()).catch(() => iceConfig || ({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }));
    return true;
  }
  function releaseMic() {
    if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; localAnalyser = null; remoteAnalyser = null; remoteSource = null; }
  }

  const camWants = (face, exact) => ({ facingMode: exact ? { exact: face } : face, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 }, resizeMode: { ideal: 'none' } }); // none: never cut the picture to fit
  function showLocal() {
    const lv = $('localVideo'), has = !!localStream && localStream.getVideoTracks().length > 0;
    callPanel.classList.toggle('no-cam', !has);
    lv.srcObject = has ? localStream : null;
    lv.classList.toggle('mirror', prefs.mirrorSelf !== false && facing === 'user');
    if (has) lv.play().catch(() => {});
  }
  // the phone can take the camera away (another app, a locked screen). Say so instead of showing them a frozen picture.
  function watchCam() { const t = localStream && localStream.getVideoTracks()[0]; if (t) t.onended = () => { if (localStream && localStream.getVideoTracks()[0] === t && callState !== 'none') { camOff = true; applyCam(); } }; }
  // their side shows your face picture when your camera is off
  function tellPicture() { if (callState === 'active' && callVideo) socket.emit('signal', { cam: !!screenTrack || (!camOff && !!localStream && localStream.getVideoTracks().length > 0) }); }
  function play(el) {
    const p = el.play(); if (!p || !p.catch) return;
    p.catch(e => { if (e && e.name === 'NotAllowedError') { toast('Tap the screen to hear them'); document.addEventListener('pointerdown', () => el.play().catch(() => {}), { once: true }); } });
  }
  // their picture: whole when its shape differs from the screen (a phone held upright, seen on a computer), filling when it is close
  const rv = $('remoteVideo'), backCtx = $('videoBack').getContext('2d');
  let backInt = null;
  function paintPicture() {
    const st = rv.srcObject, tracks = st && st.getVideoTracks ? st.getVideoTracks() : [];
    const seen = callVideo && ['active', 'connecting'].includes(callState) && theirPic && tracks.some(t => t.readyState === 'live') && rv.videoWidth > 0;
    callPanel.classList.toggle('no-pic', !seen);
    clearInterval(backInt); backInt = null;
    if (!seen) return;
    const box = $('videoStage').getBoundingClientRect(), a = box.width / (box.height || 1), b = rv.videoWidth / rv.videoHeight;
    const whole = Math.min(a, b) / Math.max(a, b) < 0.8;
    callPanel.classList.toggle('whole', whole);
    if (!whole || callMin) return;
    const draw = () => { try { backCtx.drawImage(rv, 0, 0, 48, 48); } catch { /* no frame yet */ } };
    draw(); backInt = setInterval(draw, 400);
  }
  for (const ev of ['resize', 'loadedmetadata', 'playing']) rv.addEventListener(ev, () => paintPicture());
  window.addEventListener('resize', () => { if (callVideo && callState !== 'none') paintPicture(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && callState === 'active') { if (callVideo) { rv.play().catch(() => {}); $('localVideo').play().catch(() => {}); } else remoteAudio.play().catch(() => {}); } });
  let dialing = false;
  async function startCall(video) {
    if (!partner || callState !== 'none' || dialing) return;
    dialing = true; // a second tap while the phone asks for the camera must not open it twice
    if (dm && OC.inRoom && OC.inRoom()) OC.leaveRoom();
    callVideo = video; ringFrom = null; theirPic = true;
    const ok = await getMic(video); dialing = false;
    if (!ok || !partner || callState !== 'none') { if (callState === 'none') { callVideo = false; releaseMic(); } return; }
    isOfferer = true;
    setCall('outgoing', video ? partner.name : `Calling ${partner.name}…`);
    socket.emit('call-invite', { video });
    startRing('outgoing');
    clearTimeout(ringTimer);
    ringTimer = setTimeout(() => {
      if (callState === 'outgoing') { socket.emit('call-cancel'); endCallLocal('No answer.'); }
    }, 30000);
  }
  callBtn.onclick = () => startCall(false);
  videoBtn.onclick = () => startCall(true);
  function applyCam() {
    if (localStream) localStream.getVideoTracks().forEach(t => { t.enabled = !camOff; });
    $('camBtn').setAttribute('aria-pressed', String(camOff));
    $('camL').textContent = camOff ? 'Camera off' : 'Camera';
    callPanel.classList.toggle('cam-off', camOff);
    tellPicture();
  }
  // put a new camera track into the call
  async function useCam(nt) {
    const old = localStream.getVideoTracks()[0];
    if (old) { old.onended = null; localStream.removeTrack(old); old.stop(); }
    localStream.addTrack(nt); nt.enabled = !camOff; watchCam();
    if (camSender && !screenTrack) await camSender.replaceTrack(nt).catch(() => {});
    if (screenTrack) camTrack = nt; else showLocal();
  }
  async function toggleCam() {
    const t = localStream && localStream.getVideoTracks()[0];
    if (camOff && t && t.readyState !== 'live') { // the phone took the camera away: open it again
      try { const n = (await navigator.mediaDevices.getUserMedia({ video: camWants(facing) })).getVideoTracks()[0]; if (!localStream) return n.stop(); await useCam(n); } catch { return toast('The camera is busy in another app'); }
    }
    camOff = !camOff; applyCam();
  }
  $('camBtn').onclick = toggleCam;
  // Speaker: loud speaker vs quieter handset level (and the phone's own output switch where the browser allows it)
  function applySpeaker() {
    [remoteAudio, $('remoteVideo')].forEach(el => {
      el.volume = speakerOn ? 1 : 0.35;
      if (el.setSinkId) el.setSinkId(speakerOn ? 'default' : 'communications').catch(() => {});
    });
    $('speakerBtn').setAttribute('aria-pressed', String(speakerOn));
    $('spkL').textContent = speakerOn ? 'Speaker' : 'Phone';
  }
  $('speakerBtn').onclick = () => { speakerOn = !speakerOn; applySpeaker(); };
  // Most phones open one camera at a time, so the old one is closed first
  let flipping = false;
  $('flipBtn').onclick = async () => {
    const old = localStream && localStream.getVideoTracks()[0];
    if (!old || flipping || screenTrack) return;
    flipping = true;
    const was = facing, want = facing === 'user' ? 'environment' : 'user', open = (face, exact) => navigator.mediaDevices.getUserMedia({ video: camWants(face, exact) }).then(x => x.getVideoTracks()[0]);
    const wasId = (old.getSettings && old.getSettings().deviceId) || '';
    old.onended = null; old.stop();
    let nt = await open(want, true).catch(() => open(want, false)).catch(() => null);
    const same = nt && wasId && nt.getSettings && nt.getSettings().deviceId === wasId;
    if (nt && !same) facing = want;
    if (!nt) nt = await open(was, false).catch(() => null);
    flipping = false;
    if (!localStream) { if (nt) nt.stop(); return; } // the call ended meanwhile
    if (!nt) { camOff = true; applyCam(); toast('The camera is busy in another app'); return; }
    await useCam(nt);
    if (facing === was) toast('There is only one camera here');
  };
  socket.on('call-unavailable', ({ reason, video }) => {
    const n = lineName();
    endCallLocal(reason === 'limit' ? `You've called ${n} twice without an answer. Wait for them to call you.`
      : reason === 'offline' ? `${n} is offline right now.` : reason === 'busy' ? `${n} is talking with someone else. Try again in a while.`
      : reason === 'not-allowed' ? `${n} hasn't allowed ${video ? 'video' : 'voice'} calls.` : 'Call is not available right now.', true);
  });
  socket.on('call-incoming', (d = {}) => {
    const here = d.friend && dm && dm.id === d.friend.id;
    if (!partner && !d.friend) return;
    if (callState !== 'none') endCallLocal(null, true);
    ringFrom = d.friend && !here ? d.friend : null;
    callVideo = !!d.video; theirPic = true;
    isOfferer = false;
    setCall('incoming', `${lineName()} is ${callVideo ? 'video calling' : 'calling'} you`);
    if (chatSpace === 'voicematch' && !d.friend) { $('acceptBtn').click(); return; } // Talk: picks up by itself
    startRing('incoming');
    if (document.hidden) alertNew(`${lineName()} is calling you`);
  });
  $('acceptBtn').onclick = async () => {
    if (callState !== 'incoming' || dialing) return;
    dialing = true;
    stopRing();
    const ok = await getMic(callVideo); dialing = false;
    if (callState !== 'incoming') { releaseMic(); return; } // they hung up while the phone was asking for the camera
    if (!ok) { socket.emit('call-decline'); endCallLocal(null, true); return; }
    if (ringFrom) { // a friend: their chat opens under the call
      const f = ringFrom;
      if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
      await openDm({ ...f, online: true }, true);
      if (callState !== 'incoming') return;
      ringFrom = null;
    }
    createPeer();
    setCall('connecting', 'Connecting…');
    socket.emit('call-accept');
    armFailTimer();
  };
  socket.on('call-accepted', async () => {
    if (callState !== 'outgoing') return;
    clearTimeout(ringTimer);
    stopRing();
    setCall('connecting', 'Connecting…');
    createPeer();
    armFailTimer();
    const my = pc;
    try {
      const offer = await my.createOffer();
      if (my !== pc) return;
      await my.setLocalDescription({ type: offer.type, sdp: tuneSdp(offer.sdp) });
      socket.emit('signal', { sdp: my.localDescription });
    } catch (e) { console.warn(e); }
  });
  $('hangBtn').onclick = () => {
    if (callState === 'outgoing') { socket.emit('call-cancel'); endCallLocal('Call cancelled.'); }
    else if (callState === 'incoming') { socket.emit('call-decline'); endCallLocal('Call declined.', true); }
    else if (callState !== 'none') { socket.emit('call-end'); endCallLocal(callEndedText()); }
  };
  socket.on('call-cancelled', () => endCallLocal(`Missed call from ${lineName()}.`, true));
  socket.on('call-declined', () => endCallLocal(`${lineName()} didn't pick up.`, true));
  socket.on('call-ended', () => endCallLocal(callEndedText(), true));

  function callEndedText() {
    if (!startedAt) return 'Call ended.';
    const s = Math.floor((Date.now() - startedAt) / 1000);
    return `Call ended (${fmt(s)})`;
  }
  // Connecting takes too long: at 8 s try again, through the relay if there is one; give up at 30 s.
  function armFailTimer() {
    clearTimeout(failTimer);
    const my = pc;
    failTimer = setTimeout(() => {
      if (callState !== 'connecting' || my !== pc) return;
      callStatus.textContent = 'Still connecting, trying another route…';
      restartIce(my, true);
      failTimer = setTimeout(() => {
        if (callState === 'connecting' && my === pc) { socket.emit('call-end'); endCallLocal(iceConfig && iceConfig.hasRelay ? "Call couldn't connect. Check your internet and try again." : "Call couldn't connect on this network."); }
      }, 22000);
    }, 8000);
  }
  // Only the caller sends new offers, so both sides never offer at once.
  function restartIce(my, viaRelay) {
    if (!my || my !== pc || !isOfferer) return;
    try {
      if (viaRelay && iceConfig && iceConfig.hasRelay && my.setConfiguration) my.setConfiguration({ ...iceConfig, iceTransportPolicy: 'relay', iceCandidatePoolSize: 0 });
    } catch { /* keep the old route */ }
    if (my.restartIce) my.restartIce();
    my.createOffer({ iceRestart: true })
      .then(o => { if (my === pc) return my.setLocalDescription({ type: o.type, sdp: tuneSdp(o.sdp) }); })
      .then(() => { if (my === pc) socket.emit('signal', { sdp: my.localDescription }); })
      .catch(() => {});
  }

  function endCallLocal(msg, fromServer) {
    const wasInCall = callState !== 'none';
    // always tell the server, so a call that died on this phone never leaves the line "busy"
    if (wasInCall && !fromServer) socket.emit('call-end');
    if (screenTrack) { screenTrack.onended = null; screenTrack.stop(); screenTrack = null; shareUi(false); }
    camTrack = null; camSender = null; clearInterval(backInt); backInt = null;
    stopRing();
    clearTimeout(ringTimer); clearTimeout(failTimer); clearTimeout(dropTimer); clearTalkTimer();
    stopTimer();
    if (pc) { const old = pc; pc = null; try { old.close(); } catch { /* ignore */ } }
    pending = [];
    remoteAudio.srcObject = null;
    $('remoteVideo').srcObject = null; $('localVideo').srcObject = null;
    releaseMic();
    startedAt = 0;
    callVideo = false;
    const away = ringFrom; ringFrom = null; theirPic = true;
    callPanel.classList.remove('whole', 'no-pic', 'no-cam', 'cam-off', 'min', 'rejoin');
    if (wasInCall || callState !== 'none') setCall('none', '');
    if (msg) { if (away) toast(msg); else addSys(msg); }
  }

  var isOfferer = false, camSender = null, dropTimer = null, sigChain = Promise.resolve();
  function createPeer() {
    const cfg = { ...(iceConfig || {}), iceCandidatePoolSize: 2 };
    if (prefs.hideIp && iceConfig && iceConfig.hasRelay) cfg.iceTransportPolicy = 'relay'; // Hide my IP: relay only
    delete cfg.hasRelay;
    const my = new RTCPeerConnection(cfg);
    pc = my; pending = []; sigChain = Promise.resolve();
    camSender = null;
    localStream.getTracks().forEach(t => { const sd = my.addTrack(t, localStream); if (t.kind === 'video') camSender = sd; });
    if (callVideo && isOfferer && !camSender) { try { my.addTransceiver('video', { direction: 'recvonly' }); } catch { /* old browser: voice only */ } } // no camera here, but theirs can still come through
    my.onicecandidate = e => { if (e.candidate && my === pc) socket.emit('signal', { candidate: e.candidate }); };
    my.ontrack = e => {
      if (my !== pc) return;
      const stream = e.streams[0] || new MediaStream([e.track]);
      if (callVideo) {
        if (rv.srcObject !== stream) { rv.srcObject = stream; play(rv); }
        if (e.track.kind === 'video') for (const ev of ['mute', 'unmute', 'ended']) e.track.addEventListener(ev, () => { if (my === pc) paintPicture(); });
        paintPicture();
      } else {
        remoteAudio.srcObject = stream;
        play(remoteAudio);
      }
      if (e.track.kind === 'audio') attachRemoteMeter(stream);
    };
    const onState = () => {
      if (my !== pc) return;
      const s = my.connectionState || my.iceConnectionState;
      if (s === 'connected' || s === 'completed') {
        clearTimeout(dropTimer); dropTimer = null;
        if (callState === 'connecting') {
          clearTimeout(failTimer);
          speakerOn = true; applySpeaker();
          setCall('active', `On call with ${lineName()}`);
          startTimer(); tellPicture();
          tuneSenders(my);
          if (chatSpace === 'voicematch') startTalkTimer();
        } else if (callState === 'active') { clearTimeout(failTimer); callStatus.textContent = `On call with ${lineName()}`; callPanel.classList.remove('rejoin'); }
      } else if ((s === 'disconnected' || s === 'failed') && callState === 'active') {
        // the network changed (Wi-Fi to data, screen off, weak signal): reconnect instead of dropping
        callStatus.textContent = 'Reconnecting…'; callPanel.classList.add('rejoin');
        if (s === 'failed') restartIce(my, false);
        else if (!dropTimer) dropTimer = setTimeout(() => { dropTimer = null; if (my === pc && ['disconnected', 'failed'].includes(my.iceConnectionState)) restartIce(my, false); }, 3000);
        clearTimeout(failTimer);
        failTimer = setTimeout(() => {
          if (my !== pc) return;
          const st = my.connectionState || my.iceConnectionState;
          if (st === 'failed' || st === 'disconnected') { restartIce(my, true); failTimer = setTimeout(() => { const s2 = my.connectionState || my.iceConnectionState; if (my === pc && (s2 === 'failed' || s2 === 'disconnected')) { socket.emit('call-end'); endCallLocal('The call dropped.'); } }, 15000); }
        }, 12000);
      } else if (s === 'failed' && callState === 'connecting') {
        restartIce(my, true); // armFailTimer gives up if this does not work either
      }
    };
    my.onconnectionstatechange = onState;
    my.oniceconnectionstatechange = onState;
  }

  // handle signals one at a time, in order (an answer and its candidates can arrive together)
  socket.on('signal', data => { sigChain = sigChain.then(() => handleSignal(data)).catch(() => {}); });
  async function handleSignal(data) {
    const my = pc;
    if (!my) return;
    if ('cam' in data) { theirPic = !!data.cam; paintPicture(); return; }
    try {
      if (data.sdp) {
        await my.setRemoteDescription(data.sdp);
        if (my !== pc) return;
        for (const c of pending.splice(0)) await my.addIceCandidate(c).catch(() => {});
        if (data.sdp.type === 'offer') {
          const answer = await my.createAnswer();
          if (my !== pc) return;
          await my.setLocalDescription({ type: answer.type, sdp: tuneSdp(answer.sdp) });
          socket.emit('signal', { sdp: my.localDescription });
        }
      } else if (data.candidate) {
        if (my.remoteDescription && my.remoteDescription.type) await my.addIceCandidate(data.candidate).catch(() => {});
        else pending.push(data.candidate);
      }
    } catch (e) { console.warn('signal error', e); }
  }

  $('muteBtn').onclick = () => { muted = !muted; applyMute(); };
  function applyMute() {
    if (localStream) localStream.getAudioTracks().forEach(t => { t.enabled = !muted; });
    $('muteBtn').setAttribute('aria-pressed', String(muted));
    $('muteLabel').textContent = muted ? 'Unmute' : 'Mute';
  }

  const fmt = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  function startTimer() {
    startedAt = Date.now();
    timerEl.classList.add('on'); timerEl.textContent = '00:00';
    clearInterval(timerInt);
    timerInt = setInterval(() => { timerEl.textContent = fmt(Math.floor((Date.now() - startedAt) / 1000)); if (callMin) $('cmTime').textContent = timerEl.textContent; }, 500);
  }
  function stopTimer() { clearInterval(timerInt); timerEl.classList.remove('on'); }

  // Mild sounds: a soft two-note chime for an incoming call, a quiet ringback while calling
  function tone(freqs, start, len, peak) {
    const t = uiCtx.currentTime + start;
    const g = uiCtx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.06);
    g.gain.setValueAtTime(peak, t + len - 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(uiCtx.destination);
    freqs.forEach(f => {
      const o = uiCtx.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      o.connect(g); o.start(t); o.stop(t + len + 0.05);
    });
  }
  function startRing(kind) {
    stopRing();
    const play = () => {
      try {
        if (uiCtx) {
          uiCtx.resume().catch(() => {});
          const style = prefs.ring || 'gentle';
          if (style === 'silent') { /* no sound */ }
          else if (kind === 'incoming' && style === 'classic') { tone([440, 480], 0, 0.9, 0.06); tone([440, 480], 1.1, 0.9, 0.06); }
          else if (kind === 'incoming') { tone([659.25], 0, 0.42, 0.07); tone([880], 0.36, 0.55, 0.06); }
          else tone([440, 480], 0, 1.4, 0.022);
        }
        if (kind === 'incoming') buzz([120, 90, 120]);
      } catch { /* ignore */ }
    };
    play(); ringInt = setInterval(play, kind === 'incoming' ? 2600 : 3800);
  }
  function stopRing() { clearInterval(ringInt); ringInt = null; }

  // =====================================================================
  // Photos, videos (max 10 MB) and voice messages — only if they allow media
  // =====================================================================
  const fileInput = $('fileInput');
  $('photoBtn').onclick = () => attachBtn.click();
  attachBtn.onclick = () => {
    $('plusSheet').classList.remove('open');
    if (!partner) return;
    if (!partner.perms.media) { requestPerm('media'); return; }
    fileInput.click();
  };
  fileInput.onchange = async () => {
    const f = fileInput.files[0];
    fileInput.value = '';
    if (!f || !partner) return;
    const kind = f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : null;
    if (!kind) { addSys('You can send photos and videos only.', 'warn'); return; }
    if (f.size > MAX_MEDIA) { addSys(`That file is ${(f.size / 1048576).toFixed(1)} MB. The limit is 10 MB.`, 'warn'); return; }
    openSheet(kind, f.type, await f.arrayBuffer());
  };

  // ---------- send sheet (preview + view once) ----------
  let pendingFile = null, sheetUrl = null;
  function openSheet(kind, mime, buf) {
    pendingFile = { kind, mime, buf };
    $('sheetTitle').textContent = kind === 'image' ? 'Send photo' : 'Send video';
    $('onceRow').hidden = kind !== 'image';
    $('onceToggle').checked = false;
    const box = $('sheetPreview');
    box.innerHTML = '';
    sheetUrl = URL.createObjectURL(new Blob([buf], { type: mime }));
    if (kind === 'image') paintImage(sheetUrl, box);
    else { const v = document.createElement('video'); v.src = sheetUrl; v.muted = true; v.playsInline = true; v.autoplay = true; v.loop = true; box.appendChild(v); }
    $('sendSheet').classList.add('open');
    $('sheetSend').focus();
  }
  function closeSheet() {
    $('sendSheet').classList.remove('open');
    if (sheetUrl) { URL.revokeObjectURL(sheetUrl); sheetUrl = null; }
    setTimeout(() => { if (!$('sendSheet').classList.contains('open')) $('sheetPreview').innerHTML = ''; }, 300);
  }
  $('sheetCancel').onclick = () => { pendingFile = null; closeSheet(); };
  $('sendSheet').addEventListener('click', e => { if (e.target === $('sendSheet')) { pendingFile = null; closeSheet(); } });
  $('sheetSend').onclick = () => {
    const f = pendingFile; pendingFile = null; closeSheet();
    if (f && partner) sendMedia(f.kind, f.mime, f.buf, 0, f.kind === 'image' && $('onceToggle').checked);
  };

  // ---------- "+" menu ----------
  $('playBtn').onclick = () => { if (partner) openSheetEl('playSheet'); };
  $('gamesItem').onclick = () => { closeSheetEl('plusSheet'); openSheetEl('playSheet'); };
  $('playClose').onclick = () => closeSheetEl('playSheet');
  $('playSheet').addEventListener('click', e => { if (e.target === $('playSheet') || e.target.closest('.pg-talk button')) closeSheetEl('playSheet'); });
  const openSheetEl = id => $(id).classList.add('open');
  const closeSheetEl = id => $(id).classList.remove('open');
  plusBtn.onclick = () => { if (partner) openSheetEl('plusSheet'); };
  $('plusClose').onclick = () => closeSheetEl('plusSheet');
  $('plusSheet').addEventListener('click', e => { if (e.target === $('plusSheet')) closeSheetEl('plusSheet'); });
  $('linkItem').onclick = () => {
    closeSheetEl('plusSheet');
    if (!partner) return;
    if (!partner.perms.links) { requestPerm('links'); return; }
    $('linkInput').value = ''; $('linkNote').value = '';
    $('linkHint').className = 'field-hint'; $('linkHint').textContent = "They'll see the website name before opening it.";
    openSheetEl('linkSheet'); setTimeout(() => $('linkInput').focus(), 200);
  };
  $('linkCancel').onclick = () => closeSheetEl('linkSheet');
  $('linkSheet').addEventListener('click', e => { if (e.target === $('linkSheet')) closeSheetEl('linkSheet'); });
  $('linkForm').addEventListener('submit', e => {
    e.preventDefault();
    let v = $('linkInput').value.trim();
    if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
    let u;
    try { u = new URL(v); if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw 0; }
    catch { $('linkHint').className = 'field-hint bad'; $('linkHint').textContent = 'That doesn\'t look like a web link.'; return; }
    const note = $('linkNote').value.trim();
    closeSheetEl('linkSheet');
    sendText(note ? `${note} ${u.href}` : u.href);
  });

  // ---------- icebreakers + games ----------
  const ICEBREAKERS = [
    "What's something you're excited about this week?", 'If you could learn any skill instantly, what would it be?',
    "What's the best thing you've eaten recently?", 'What are you listening to these days?', 'Morning person or night owl?',
    "What's a place you'd love to visit?", "What's a hobby you could talk about for hours?", "What's the last show you binge-watched?",
    'Tea or coffee, and how do you take it?', "What's something small that made your day better recently?",
    'If your life had a theme song, what would it be?', "What's your favourite way to spend a rainy day?",
    'Cats, dogs, or neither?', "What's a book or film you'd recommend to everyone?", "What's the most interesting thing you learned this year?",
  ];
  const TRUTHS = [
    "What's something you're secretly proud of?", "What's the last thing that made you laugh out loud?", "What's a small habit you can't break?",
    "What's your most embarrassing autocorrect moment?", "What's a song you'd never admit you love?", "What's the best advice anyone has given you?",
    'If you could live anywhere for a year, where would it be?', "What's a food you pretend to like?", "What's the weirdest dream you remember?",
    "What's one thing you'd change about your city?", 'Who was your childhood hero?', "What's the most spontaneous thing you've done?",
    "What's a skill you wish you had?", "What's the worst haircut you've ever had?", "What's a movie that made you cry?",
    "What's the funniest thing that happened to you at school?", 'What do people usually get wrong about you?', "What's your guilty-pleasure snack?",
    'What would your perfect weekend look like?', "What's a fear you've never told anyone online?",
  ];
  const DARES = [
    'Send a voice message singing one line of your favourite song.', 'Describe your room in exactly five words.',
    'Type your next message with your eyes closed.', 'Tell a joke, even a bad one.', 'Read your last message out loud like a news presenter, as a voice message.',
    "Write a two-line poem about the other person's name.", 'Describe your day as a movie title.', "Say 'Ochenaa' in three different accents in a voice message.",
    'Name five things you can see right now.', 'Give the other person a nickname and explain why.', 'Talk for 20 seconds about potatoes in a voice message.',
    "Make up a short story that starts with 'Once on a rickshaw…'", 'Write your next three messages in capital letters.',
    'Rate your own cooking out of ten, honestly.', 'Hum a tune in a voice message and let them guess it.', 'Describe the weather where you are like a poet.',
    'Compliment the other person in the most creative way you can.', 'Rename yourself as a superhero and explain your power.',
    'Send a voice message laughing like a movie villain.', 'Explain how to make tea as if it were rocket science.',
  ];
  const WYR = [
    ['Be able to fly', 'Be invisible whenever you want'], ['Live without music', 'Live without movies'],
    ['Always be 10 minutes late', 'Always be 20 minutes early'], ['Eat only biryani forever', 'Never eat biryani again'],
    ['Talk to animals', 'Speak every human language'], ['Live by the sea', 'Live in the mountains'],
    ['Have a rewind button for life', 'Have a pause button for life'], ['Be famous', 'Be rich but unknown'],
    ['Give up social media', 'Give up TV and films'], ['Explore space', 'Explore the deep ocean'],
    ['Always say what you think', 'Never speak again'], ['Have a personal chef', 'Have a personal driver'],
    ['Read minds', 'See the future'], ['Live in the past', 'Live in the future'], ['Have endless free time', 'Have endless money'],
    ['Be a great singer', 'Be a great dancer'], ['Lose your phone for a week', 'Lose your wallet for a day'],
    ['Only travel by rickshaw', 'Only travel by boat'], ['Win the lottery', 'Live twice as long'], ['Know every language', 'Play every instrument'],
  ];
  const GAME_NAME = { tod: 'Truth or Dare', wyr: 'Would you rather', ttt: 'Tic-tac-toe' };
  const pickOne = list => list[Math.floor(Math.random() * list.length)];
  let game = null, invitedGame = null;

  $('iceItem').onclick = () => { closeSheetEl('plusSheet'); sendIcebreaker(); };
  $('todItem').onclick = () => { closeSheetEl('plusSheet'); inviteGame('tod'); };
  $('ttlItem').onclick = () => { closeSheetEl('plusSheet'); sendTtl(true); };
  $('profileItem').onclick = () => { closeSheetEl('plusSheet'); openProfile(); };
  // Two truths and a lie: one person writes three things about themselves, the other spots the lie
  function sendTtl(meFirst) {
    if (!partner) return;
    const first = meFirst ? 'me' : 'them';
    socket.emit('game', { game: 'ttl', type: 'move', prompt: meFirst ? 'sender' : 'receiver' });
    ttlCard(first);
  }
  function ttlCard(first) {
    const name = partner ? partner.name : 'They';
    const body = first === 'me'
      ? `You go first. Write three things about yourself: two true, one made up. ${name} guesses the lie.`
      : `${name} goes first and will write two truths and a lie. Read them, then guess which one is made up.`;
    gameCard('Two truths and a lie', body, [{ label: 'Swap turns', kind: 'primary', keep: true, onClick: () => sendTtl(first !== 'me') }], 'ttl');
  }
  // Icebreaker: one shared question appears for both of you
  function sendIcebreaker() {
    if (!partner) return;
    const q = pickOne(ICEBREAKERS);
    socket.emit('game', { game: 'ice', type: 'move', prompt: q });
    iceCard('Icebreaker for both of you', q);
  }
  function iceCard(title, q) {
    gameCard(title, q, [{ label: 'Another question', kind: 'primary', keep: true, onClick: sendIcebreaker }], 'ice');
  }
  $('wyrItem').onclick = () => { closeSheetEl('plusSheet'); inviteGame('wyr'); };

  function inviteGame(kind) {
    if (!partner) return;
    if (game) { addSys(`You're already playing ${GAME_NAME[game.kind]}. End it first to start another.`, 'warn'); return; }
    invitedGame = kind;
    socket.emit('game', { game: kind, type: 'invite' });
    addSys(`You invited ${partner.name} to play ${GAME_NAME[kind]}.`);
  }
  function gameCard(title, body, buttons, extraClass) {
    const c = document.createElement('div');
    c.className = 'game-card' + (extraClass ? ' ' + extraClass : '');
    const h = document.createElement('div'); h.className = 'game-title'; h.textContent = title; if (title) c.appendChild(h);
    if (body) { const b = document.createElement('div'); b.className = 'game-body'; b.textContent = body; c.appendChild(b); }
    if (buttons && buttons.length) {
      const row = document.createElement('div'); row.className = 'game-row';
      buttons.forEach(bt => {
        const el = document.createElement('button');
        el.type = 'button'; el.textContent = bt.label; el.className = bt.kind || '';
        el.onclick = () => { if (!bt.keep) row.querySelectorAll('button').forEach(x => { x.disabled = true; }); el.classList.add('chosen'); bt.onClick(); };
        row.appendChild(el);
      });
      c.appendChild(row);
    }
    messagesEl.appendChild(c); scrollDown();
    return c;
  }
  const endBtn = { label: 'End game', kind: 'ghost', onClick: () => { socket.emit('game', { game: game ? game.kind : 'tod', type: 'end' }); endGame('You ended the game.'); } };
  function beginGame(kind, myTurn) {
    game = { kind, myTurn, round: 1, mine: null, theirs: null, q: null };
    addSys(`${GAME_NAME[kind]} started.`, 'common');
    if (kind === 'ttt') tttStart(myTurn);
    else if (kind === 'tod') todTurn();
    else if (myTurn) wyrAsk();
    else gameCard(GAME_NAME.wyr, `Waiting for ${partner.name}'s question…`, [endBtn]);
  }
  // Tic-tac-toe: both phones keep the same board; the server only passes the square along
  const WINS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function tttStart(mine) {
    game.board = Array(9).fill(0); game.turn = mine; game.first = mine; game.over = false; // 1 = me, 2 = them
    game.card = gameCard('Tic-tac-toe', '', [], 'ttt-live');
    const grid = document.createElement('div'); grid.className = 'ttt';
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Square ${i + 1}`);
      b.onclick = () => { if (!game || game.kind !== 'ttt' || !game.turn || game.over || game.board[i]) return; socket.emit('game', { game: 'ttt', type: 'move', pick: i }); tttPlay(i, 1); };
      grid.appendChild(b);
    }
    const st = document.createElement('p'); st.className = 'ttt-turn';
    game.card.append(grid, st); tttPaint(); scrollDown(true);
  }
  function tttPlay(i, who) {
    if (!game || !game.board || game.board[i] || game.over) return;
    game.board[i] = who; game.turn = who === 2;
    const win = WINS.find(w => w.every(x => game.board[x] === who));
    if (win || game.board.every(Boolean)) { game.over = true; game.win = win ? { who, cells: win } : null; }
    tttPaint();
    if (game.over) {
      const row = document.createElement('div'); row.className = 'game-row';
      const again = document.createElement('button'); again.type = 'button'; again.className = 'primary'; again.textContent = 'Again';
      again.onclick = () => { row.remove(); socket.emit('game', { game: 'ttt', type: 'next' }); tttStart(!game.first); };
      const end = document.createElement('button'); end.type = 'button'; end.textContent = 'End game'; end.onclick = () => { row.remove(); endBtn.onClick(); };
      row.append(again, end); game.card.appendChild(row); scrollDown(true);
    }
  }
  function tttPaint() {
    [...game.card.querySelectorAll('.ttt button')].forEach((b, i) => { b.textContent = game.board[i] ? (game.board[i] === 1 ? 'X' : 'O') : ''; b.className = game.board[i] === 2 ? 'o' : ''; if (game.win && game.win.cells.includes(i)) b.classList.add('win'); });
    game.card.querySelector('.ttt-turn').textContent = game.over ? (game.win ? (game.win.who === 1 ? 'You won' : `${partner.name} won`) : 'Draw') : game.turn ? 'Your turn' : `${partner.name}'s turn`;
  }
  $('tttItem').onclick = () => { closeSheetEl('plusSheet'); inviteGame('ttt'); };
  // Swap contacts: each writes one; both appear only when both have
  const askSwap = () => OC.ask({ title: 'Swap contacts', note: 'Shown only when you have both written one.', go: 'Offer', fields: [{ name: 'text', label: 'Instagram, email or number', max: 80 }],
    run: async v => { if (!partner) throw new Error('They have left.'); await OC.request('swap', v); addSys(`Your contact is ready. Waiting for ${partner.name}.`); } });
  $('swapItem').onclick = () => { closeSheetEl('plusSheet'); askSwap(); };
  socket.on('swap-asked', () => { if (partner) gameCard(`${partner.name} wants to swap contacts`, '', [{ label: 'Add mine', kind: 'primary', keep: true, onClick: askSwap }], 'swap'); });
  socket.on('swapped', ({ text }) => { if (partner) gameCard(partner.name, text, [{ label: 'Copy', kind: 'primary', keep: true, onClick: () => navigator.clipboard.writeText(text).then(() => toast('Copied'), () => {}) }], 'swap got'); });

  function endGame(text) { game = null; invitedGame = null; addSys(text); }
  function todTurn() {
    if (!game || !partner) return;
    if (game.myTurn) {
      gameCard(`Truth or Dare · Round ${game.round}`, 'Your turn. Pick one:', [
        { label: 'Truth', kind: 'primary', onClick: () => todPick('truth') },
        { label: 'Dare', kind: 'primary', onClick: () => todPick('dare') },
        endBtn,
      ]);
    } else gameCard(`Truth or Dare · Round ${game.round}`, `Waiting for ${partner.name} to choose truth or dare…`, [endBtn]);
  }
  function todPick(choice) {
    const prompt = pickOne(choice === 'truth' ? TRUTHS : DARES);
    socket.emit('game', { game: 'tod', type: 'move', choice, prompt, round: game.round });
    gameCard(`You chose ${choice === 'truth' ? 'Truth' : 'Dare'}`, prompt, [], 'prompt');
    addSys('Answer in the chat. They will start the next round.');
  }
  function wyrAsk() {
    if (!game) return;
    const [a, b] = pickOne(WYR);
    game.q = { a, b }; game.mine = null; game.theirs = null;
    socket.emit('game', { game: 'wyr', type: 'move', a, b, round: game.round });
    wyrCard();
  }
  function wyrCard() {
    const { a, b } = game.q;
    game.card = gameCard(`Would you rather · Question ${game.round}`, null, [
      { label: a, kind: 'option', onClick: () => wyrPick('a') },
      { label: b, kind: 'option', onClick: () => wyrPick('b') },
    ], 'wyr');
  }
  function wyrPick(which) {
    game.mine = which;
    socket.emit('game', { game: 'wyr', type: 'pick', pick: which, round: game.round });
    wyrReveal();
  }
  function wyrReveal() {
    if (!game || !game.q) return;
    if (!game.mine) { addSys(`${partner.name} has picked. Your turn.`); return; }
    if (!game.theirs) { addSys(`Waiting for ${partner.name} to pick…`); return; }
    const t = w => game.q[w];
    const same = game.mine === game.theirs;
    gameCard(same ? 'You picked the same!' : 'Different picks', `You: ${t(game.mine)}\n${partner.name}: ${t(game.theirs)}`, [
      { label: 'Next question', kind: 'primary', onClick: () => { socket.emit('game', { game: 'wyr', type: 'next' }); game.round++; wyrAsk(); } },
      endBtn,
    ], 'result');
  }
  socket.on('game', g => {
    if (!partner) return;
    if (g.game === 'ice') { if (g.type === 'move' && g.prompt) iceCard(`Icebreaker from ${partner.name}`, g.prompt); return; }
    if (g.game === 'ttl') { if (g.type === 'move') ttlCard(g.prompt === 'sender' ? 'them' : 'me'); return; }
    if (g.type === 'invite') {
      if (game) return socket.emit('game', { game: g.game, type: 'decline' });
      addCard(`${partner.name} wants to play ${GAME_NAME[g.game]}.`, 'Play', 'Not now',
        () => { socket.emit('game', { game: g.game, type: 'accept' }); beginGame(g.game, g.game !== 'wyr'); },
        () => socket.emit('game', { game: g.game, type: 'decline' }), 'game');
    } else if (g.type === 'accept') {
      if (invitedGame !== g.game) return;
      invitedGame = null;
      beginGame(g.game, g.game === 'wyr');
    } else if (g.type === 'decline') {
      invitedGame = null;
      addSys(`${partner.name} doesn't want to play right now.`, 'warn');
    } else if (!game || game.kind !== g.game) {
      return;
    } else if (g.game === 'ttt' && g.type === 'move') {
      if (!game.turn) tttPlay(Number(g.pick), 2);
    } else if (g.game === 'ttt' && g.type === 'next') {
      const row = game.card.querySelector('.game-row'); if (row) row.remove();
      tttStart(!game.first);
    } else if (g.type === 'move' && g.game === 'tod') {
      gameCard(`${partner.name} chose ${g.choice === 'truth' ? 'Truth' : 'Dare'}`, g.prompt, [
        { label: 'Next round: my turn', kind: 'primary', onClick: () => { socket.emit('game', { game: 'tod', type: 'next' }); game.round++; game.myTurn = true; todTurn(); } },
        endBtn,
      ], 'prompt');
    } else if (g.type === 'next' && g.game === 'tod') {
      game.round++; game.myTurn = false; todTurn();
    } else if (g.type === 'move' && g.game === 'wyr') {
      game.round = g.round || game.round;
      game.q = { a: g.a, b: g.b }; game.mine = null; game.theirs = null;
      wyrCard();
    } else if (g.type === 'next' && g.game === 'wyr') {
      game.round++;
    } else if (g.type === 'pick') {
      game.theirs = g.pick === 'b' ? 'b' : 'a';
      wyrReveal();
    } else if (g.type === 'end') {
      endGame(`${partner.name} ended the game.`);
    }
  });

  // ---------- add a stranger as a friend (both need accounts) ----------
  friendBtn.onclick = () => {
    if (!partner || friendBtn.getAttribute('aria-pressed') === 'true') return;
    socket.emit('heart');
    friendBtn.setAttribute('aria-pressed', 'true');
    addSys(`You asked ${partner.name} to be friends.`);
  };
  socket.on('heart-received', () => {
    if (!partner) return;
    addSys(friendBtn.getAttribute('aria-pressed') === 'true'
      ? `${partner.name} wants to be friends too.`
      : `${partner.name} wants to be friends. Open the chat menu and tap Add friend to accept.`, 'common');
  });
  socket.on('heart-result', r => {
    if (!partner) return;
    if (r.waiting) addSys(`If ${partner.name} adds you back, you'll become friends.`);
    else if (r.reason === 'guest') addSys('You both want to be friends! To save each other, you both need an account.', 'warn');
  });
  socket.on('friend-result', r => {
    if (!partner) return;
    const msg = r.ok ? `Friend request sent to ${partner.name}.`
      : r.reason === 'you-guest' ? 'Create an account to add friends.'
      : r.reason === 'they-guest' ? `${partner.name} is a guest. Only people with accounts can be added.`
      : r.reason === 'already' ? `You're already friends with ${partner.name}.`
      : `You've already asked ${partner.name} twice.`;
    addSys(msg, r.ok ? '' : 'warn');
  });
  socket.on('friend-request', () => {
    if (!partner) return;
    addCard(`${partner.name} wants to add you as a friend. Your chats with each other would then be saved, so you can talk again later.`, 'Accept', 'Not now',
      () => socket.emit('friend-answer', { allow: true }), () => socket.emit('friend-answer', { allow: false }), 'friend');
  });
  socket.on('friend-declined', () => { if (partner) addSys(`${partner.name} didn't accept your friend request.`, 'warn'); });
  socket.on('friend-added', ({ friend }) => {
    if (partner && partner.registered && friend && friend.username === partner.name) {
      partner.friend = true; renderPartner();
      addSys(`You and ${partner.name} are now friends. You'll find them under Friends.`, 'common');
      friendBtn.setAttribute('aria-pressed', 'true');
    }
  });

  // ---------- view-once photos ----------
  const ONCE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm-.6 3.5L9 9.2l1 1.5 1.1-.8V17h2V7.5h-1.7Z"/></svg>';
  let viewerId = null;
  function onceBubble(who, id, url) {
    const d = document.createElement('div');
    d.className = `msg ${who} once`;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'once-btn';
    b.innerHTML = ONCE_SVG;
    const label = document.createElement('span');
    label.textContent = who === 'me' ? 'View-once photo' : 'View-once photo. Tap to open.';
    b.appendChild(label);
    if (who === 'me') b.disabled = true;
    else b.onclick = () => {
      b.disabled = true;
      label.textContent = 'Opened';
      d.classList.add('opened');
      openViewer(url, id);
    };
    d.appendChild(b);
    { const stick = nearBottom() || d.classList.contains('me'); messagesEl.appendChild(d); scrollDown(stick); }
    return d;
  }
  function openViewer(url, id) {
    viewerId = id;
    const frame = $('viewerFrame');
    frame.innerHTML = '';
    paintImage(url, frame);
    $('viewer').classList.add('open');
    socket.emit('media-opened', { id });
  }
  function closeViewer() {
    viewerId = null;
    $('viewer').classList.remove('open');
    const frame = $('viewerFrame');
    frame.querySelectorAll('canvas').forEach(c => { c.width = 1; c.height = 1; });
    setTimeout(() => { if (!$('viewer').classList.contains('open')) frame.innerHTML = ''; }, 300);
  }
  $('viewerClose').onclick = closeViewer;
  $('viewer').addEventListener('contextmenu', e => e.preventDefault());
  $('viewer').addEventListener('dragstart', e => e.preventDefault());
  socket.on('media-opened', ({ id }) => {
    const el = messagesEl.querySelector(`[data-id="${id}"] .meta`);
    if (el) el.textContent = 'Opened';
  });

  const FAIL_TEXT = {
    'not-allowed': 'Not sent: they turned off media',
    'too-big': 'Not sent: over 10 MB',
    'slow-down': 'Not sent: slow down a little',
    'no-partner': 'Not sent: they left',
    offline: 'Not sent: they are offline. Photos and voice are never kept.',
  };
  function sendMedia(kind, mime, buf, duration, once) {
    const id = genId();
    let bubble;
    if (once) bubble = onceBubble('me', id);
    else {
      const url = URL.createObjectURL(new Blob([buf], { type: mime }));
      objectUrls.push(url);
      bubble = mediaBubble(kind, url, 'me', false, duration);
    }
    const meta = document.createElement('span');
    meta.className = 'meta'; meta.textContent = 'Sending…';
    bubble.appendChild(meta);
    allowUnsend(bubble, id); if (dm) dmSent(bubble);
    socket.timeout(90000).emit('media', { id, kind, mime, data: buf, duration, once: !!once }, (err, res) => {
      if (!err && res && res.ok) { meta.textContent = 'Sent'; return; }
      meta.textContent = FAIL_TEXT[res && res.reason] || 'Not sent';
      meta.classList.add('fail');
      bubble.style.opacity = '.6';
    });
  }

  socket.on('media', m => {
    if (!partner) return;
    const url = URL.createObjectURL(new Blob([m.data], { type: m.mime }));
    objectUrls.push(url);
    const d = m.once ? onceBubble('them', m.id, url) : mediaBubble(m.kind, url, 'them', m.kind !== 'voice' && !dm, m.duration);
    d.dataset.id = m.id;
    if (dm) { dmStamp(Date.now(), d); if (dm.mode === 'fade') d.dataset.fade = '1'; markSeen(m.id); alertNew(`${partner.name} sent a ${{ image: 'photo', video: 'video', voice: 'voice message' }[m.kind]}`); }
  });

  // Media is shown without any built-in "save" option: photos are painted onto a canvas
  // (no image file to save), voice notes use a custom player, videos hide download controls,
  // and right-click / long-press / drag are blocked on media.
  const EYE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5c5 0 9 4.5 10 7-1 2.5-5 7-10 7S3 14.5 2 12c1-2.5 5-7 10-7Zm0 2c-3.6 0-6.6 3-7.8 5 1.2 2 4.2 5 7.8 5s6.6-3 7.8-5c-1.2-2-4.2-5-7.8-5Zm0 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z"/></svg>';
  const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
  const players = [];
  const blockSave = e => { if (e.target.closest && e.target.closest('.media')) e.preventDefault(); };
  messagesEl.addEventListener('contextmenu', blockSave);
  messagesEl.addEventListener('dragstart', blockSave);

  function paintImage(url, wrap) {
    const cv = document.createElement('canvas');
    cv.className = 'media-canvas';
    cv.setAttribute('role', 'img');
    cv.width = 600; cv.height = 400;
    wrap.prepend(cv);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
      cv.width = Math.max(1, Math.round(img.naturalWidth * scale));
      cv.height = Math.max(1, Math.round(img.naturalHeight * scale));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); // the photo now exists only as pixels on screen
      img.src = '';
      scrollDown();
    };
    img.src = url;
    return cv;
  }

  function voicePlayer(url, seconds) {
    const wrap = document.createElement('div');
    wrap.className = 'vp';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'vp-btn'; btn.setAttribute('aria-label', 'Play voice message');
    btn.innerHTML = PLAY_SVG;
    const track = document.createElement('div'); track.className = 'vp-track';
    const fill = document.createElement('div'); fill.className = 'vp-fill'; track.appendChild(fill);
    const time = document.createElement('span'); time.className = 'vp-time';
    const audio = new Audio();
    audio.preload = 'auto'; audio.src = url;
    players.push(audio);
    const dur = () => (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : seconds || 0);
    const clock = v => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`;
    time.textContent = clock(seconds || 0);
    btn.onclick = () => {
      if (audio.paused) { players.forEach(p => p !== audio && p.pause()); audio.play().catch(() => {}); }
      else audio.pause();
    };
    audio.onplay = () => { btn.innerHTML = PAUSE_SVG; btn.setAttribute('aria-label', 'Pause voice message'); wrap.classList.add('playing'); };
    audio.onpause = () => { btn.innerHTML = PLAY_SVG; btn.setAttribute('aria-label', 'Play voice message'); wrap.classList.remove('playing'); };
    audio.onended = () => { fill.style.width = '0%'; time.textContent = clock(dur()); };
    audio.ontimeupdate = () => {
      const d = dur();
      fill.style.width = d ? Math.min(100, (audio.currentTime / d) * 100) + '%' : '0%';
      time.textContent = clock(audio.currentTime);
    };
    track.onclick = e => {
      const d = dur();
      if (!d) return;
      const r = track.getBoundingClientRect();
      audio.currentTime = Math.max(0, Math.min(d, ((e.clientX - r.left) / r.width) * d));
    };
    wrap.append(btn, track, time);
    wrap._audio = audio;
    return wrap;
  }

  function mediaBubble(kind, url, who, blurred, seconds) {
    const d = document.createElement('div');
    d.className = `msg ${who} media` + (kind === 'voice' ? ' voice' : '');
    if (kind === 'voice') {
      const vp = voicePlayer(url, seconds);
      d._audio = vp._audio;
      d.appendChild(vp);
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'blurwrap' + (blurred ? ' hidden-media' : '');
      let el;
      if (kind === 'image') {
        el = paintImage(url, wrap);
        el.setAttribute('aria-label', who === 'me' ? 'Photo you sent' : 'Photo from stranger');
      } else {
        el = document.createElement('video');
        el.src = url; el.playsInline = true; el.preload = 'metadata';
        el.controls = !blurred;
        el.setAttribute('controlsList', 'nodownload noremoteplayback noplaybackrate');
        el.disablePictureInPicture = true; el.disableRemotePlayback = true;
        el.addEventListener('loadedmetadata', scrollDown);
        wrap.appendChild(el);
      }
      if (blurred) { // received media stays blurred until the person chooses to look
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'reveal';
        b.innerHTML = EYE_SVG;
        b.appendChild(document.createTextNode(kind === 'image' ? 'Photo hidden. Tap to view.' : 'Video hidden. Tap to view.'));
        b.onclick = () => { wrap.classList.remove('hidden-media'); if (kind === 'video') el.controls = true; };
        wrap.appendChild(b);
      }
      d.appendChild(wrap);
    }
    { const stick = nearBottom() || d.classList.contains('me'); messagesEl.appendChild(d); scrollDown(stick); }
    return d;
  }

  // ---------- voice messages ----------
  let rec = null, recStream = null, recChunks = [], recStart = 0, recInt = null, recSendOnStop = false;
  voiceBtn.onclick = async () => {
    if (!partner) return;
    if (!partner.perms.media) { requestPerm('media'); return; }
    if (rec) return;
    if (!window.MediaRecorder || !navigator.mediaDevices) { addSys("Voice messages aren't supported in this browser.", 'warn'); return; }
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch { addSys('Microphone access is needed for voice messages.', 'warn'); return; }
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
    try { rec = new MediaRecorder(recStream, type ? { mimeType: type } : undefined); }
    catch { recStream.getTracks().forEach(t => t.stop()); recStream = null; addSys('Could not start recording.', 'warn'); return; }
    recChunks = []; recSendOnStop = false;
    rec.ondataavailable = e => { if (e.data && e.data.size) recChunks.push(e.data); };
    rec.onstop = async () => {
      const r = rec; rec = null;
      clearInterval(recInt);
      if (recStream) { recStream.getTracks().forEach(t => t.stop()); recStream = null; }
      $('recorder').hidden = true; $('composer').hidden = false;
      if (!recSendOnStop || !partner) return;
      const blob = new Blob(recChunks, { type: r.mimeType || type || 'audio/webm' });
      if (!blob.size) return;
      if (blob.size > MAX_MEDIA) { addSys('Voice message is too long.', 'warn'); return; }
      const secs = Math.round((Date.now() - recStart) / 1000);
      sendMedia('voice', (blob.type || 'audio/webm').split(';')[0], await blob.arrayBuffer(), secs);
    };
    rec.start(250);
    recStart = Date.now();
    $('recTime').textContent = '0:00';
    $('recorder').hidden = false; $('composer').hidden = true;
    recInt = setInterval(() => {
      const s = Math.floor((Date.now() - recStart) / 1000);
      $('recTime').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s >= MAX_VOICE_SEC) stopRecording(true);
    }, 250);
  };
  function stopRecording(send) { if (rec && rec.state !== 'inactive') { recSendOnStop = send; rec.stop(); } }
  function cancelRecording() { stopRecording(false); }
  $('recSend').onclick = () => stopRecording(true);
  $('recCancel').onclick = () => stopRecording(false);

  // =====================================================================
  // Voice-level equalizer around avatars during calls
  // =====================================================================
  function setupAudioMeters() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx || !localStream) return;
      if (audioCtx) audioCtx.close().catch(() => {});
      audioCtx = new Ctx();
      audioCtx.resume().catch(() => {});
      localAnalyser = audioCtx.createAnalyser();
      localAnalyser.fftSize = 512;
      audioCtx.createMediaStreamSource(localStream).connect(localAnalyser);
    } catch (e) { console.warn('meter', e); }
  }
  function attachRemoteMeter(stream) {
    if (!audioCtx) return;
    try {
      if (remoteSource) remoteSource.disconnect();
      remoteAnalyser = audioCtx.createAnalyser();
      remoteAnalyser.fftSize = 512;
      remoteSource = audioCtx.createMediaStreamSource(stream);
      remoteSource.connect(remoteAnalyser); // not to speakers: <audio> plays it
    } catch (e) { console.warn('remote meter', e); }
  }
  const BARS = 48;
  const PINK = [158, 88, 115];
  const fbuf = new Uint8Array(256);
  function bands(an, out) {
    if (!an) { out.fill(0); return; }
    an.getByteFrequencyData(fbuf);
    const half = BARS / 2;
    for (let i = 0; i < half; i++) {
      const bin = 2 + Math.floor(i * 58 / half);
      const v = Math.max(0, (fbuf[bin] - 40) / 170);
      out[i] = out[BARS - 1 - i] = Math.min(1, v);
    }
  }
  const rings = {
    you: { cv: $('youRing'), raw: new Float32Array(BARS), lv: new Float32Array(BARS), base: [91, 155, 255], c: [91, 155, 255] },
    stranger: { cv: $('strangerRing'), raw: new Float32Array(BARS), lv: new Float32Array(BARS), base: [164, 116, 37], c: [164, 116, 37] },
  };
  let phase = 0;
  function drawRing(r, an, mode) {
    const ctx = r.cv.getContext('2d');
    const W = r.cv.width, c = W / 2;
    ctx.clearRect(0, 0, W, W);
    if (mode === 'off') return;
    if (mode === 'live') bands(an, r.raw); else r.raw.fill(0);
    const r0 = W * 0.31, maxLen = W * 0.17;
    ctx.lineCap = 'round';
    ctx.lineWidth = W * 0.018;
    for (let i = 0; i < BARS; i++) {
      r.lv[i] += (r.raw[i] - r.lv[i]) * (r.raw[i] > r.lv[i] ? 0.5 : 0.12);
      const idle = 0.06 + 0.04 * Math.sin(phase * 1.5 + i * 0.5);
      const len = Math.max(idle, r.lv[i]) * maxLen + 3;
      const a = (i / BARS) * Math.PI * 2 - Math.PI / 2;
      const cos = Math.cos(a), sin = Math.sin(a);
      ctx.strokeStyle = `rgba(${r.c.join(',')},${0.35 + Math.min(0.65, r.lv[i])})`;
      ctx.beginPath();
      ctx.moveTo(c + cos * r0, c + sin * r0);
      ctx.lineTo(c + cos * (r0 + len), c + sin * (r0 + len));
      ctx.stroke();
    }
  }
  function loop() {
    phase += 0.05;
    if (!callPanel.hidden) {
      const live = callState === 'active';
      rings.you.c = prefs.gender === 'female' ? PINK : rings.you.base;
      rings.stranger.c = partner && partner.gender === 'female' ? PINK : rings.stranger.base;
      drawRing(rings.you, localAnalyser, live && !muted ? 'live' : 'idle');
      drawRing(rings.stranger, remoteAnalyser, live ? 'live' : 'idle');
    }
    requestAnimationFrame(loop);
  }

  // ---------- shared with rooms.js and friends.js ----------
  Object.assign(OC, { refreshWho: () => refreshWho(),
    go, api, savePrefs, vip: () => account && (account.founder || account.vip),
    signIn: r => { token = r.token; store.set('ochena.token', token); applyAccount(r.account); reconnectSocket(); if (r.code) showCode(r.code); },
    socket, $, setFace, AVATARS, PURPOSE_LABEL, genId, toast, showScreen, ensureReady, goHome, leaveStranger, renderRichText,
    myName: () => (account ? account.username : savedName || me.name),
    getIce: async () => {
      if (!iceConfig) iceConfig = await fetch('/api/ice').then(r => r.json()).catch(() => ({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }));
      return iceConfig;
    },
    audioCtx: () => uiCtx,
    inCall: () => callState !== 'none',
    askToChat, partner: () => partner, askGate, startSpaceChat, audioConstraints, applyNoise, addSys, setChatState, prepareChat, findPayload,
    chatState: () => chatState, openDm, dmId: () => (dm ? dm.id : null), gameCard, addCard, sendText: v => sendText(v), buzz, playSound, blip,
    mirrorSelf: () => prefs.mirrorSelf !== false,
  });
  Object.defineProperties(OC, { // live values, not copies
    account: { get: () => account, configurable: true },
    me: { get: () => me, configurable: true },
    prefs: { get: () => prefs, configurable: true },
  });
  const roomParam = new URLSearchParams(location.search).get('room');
  if (roomParam && /^[a-z0-9]{6,12}$/i.test(roomParam)) {
    OC.pendingRoom = roomParam;
    $('startBtn').textContent = $('startBtn2').textContent = 'Join the voice room';
    $('homeError').textContent = "You've been invited to a voice room. Add your name and press Join.";
  }
  const goParam = new URLSearchParams(location.search).get('go'); // from the pages people find in a search
  if (['chithi', 'talk', 'campus', 'meet', 'spaces'].includes(goParam)) { history.replaceState(null, '', '/'); setTimeout(() => go(goParam), 60); }
  if (store.get('ochena.agreed') === '1') $('agree').checked = true;

  // ---------- boot ----------
  renderSegs();
  renderChips();
  renderIdentity();
  renderPartner();
  paintDoor();
  requestAnimationFrame(loop);
  if (token) {
    api('/api/me').then(r => applyAccount(r.account)).catch(() => { token = null; store.del('ochena.token'); renderIdentity(); });
  }
})();
