(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  const AVATARS = ['🦊', '🐼', '🐯', '🐸', '🐨', '🦉', '🐙', '🐧', '🦄', '🐻', '🐵', '🐱'];
  const PURPOSE_LABEL = { dating: '💘 Dating', casual: '😎 Casual', bored: '🥱 Bored', buddy: '🤝 Buddy Talking' };
  const GENDER_LABEL = { male: 'Male', female: 'Female', other: 'Other' };
  const TYPE_LABEL = { calls: 'calls', media: 'photos & media' };
  const MAX_MEDIA = 10 * 1024 * 1024;
  const MAX_VOICE_SEC = 60;
  const MAX_REQUESTS = 2;

  // ---------- saved preferences ----------
  const DEFAULT_PREFS = { gender: null, purpose: 'casual', matchWith: 'anyone', interests: [], allowCalls: false, allowMedia: false };
  let prefs = { ...DEFAULT_PREFS };
  try { prefs = { ...DEFAULT_PREFS, ...JSON.parse(store.get('ochena.prefs') || '{}') }; } catch { /* defaults */ }
  if (!Array.isArray(prefs.interests)) prefs.interests = [];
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
  const allowCallsEl = $('allowCalls'), allowMediaEl = $('allowMedia');
  const callPanel = $('callPanel'), callStatus = $('callStatus'), timerEl = $('timer');
  const remoteAudio = $('remoteAudio');

  // ---------- chat state ----------
  let chatState = 'idle';  // idle | searching | chatting
  let partner = null;      // { name, avatar, gender, purpose, perms }
  let myPerms = { calls: false, media: false };
  let reqLeft = { calls: MAX_REQUESTS, media: MAX_REQUESTS };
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
  const socket = io({ auth: cb => cb({ token }), transports: ['websocket', 'polling'] });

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

  socket.on('connect', () => {
    socket.emit('device', deviceInfo());
    if (chatState !== 'idle') find();
  });
  socket.on('hello', h => {
    me = h;
    if (token && !h.registered) { token = null; account = null; store.del('ochena.token'); } // expired login
    renderIdentity();
  });
  socket.on('online', n => { $('onlineText').textContent = `${n} online`; });
  socket.on('connect_error', err => {
    if (err && err.message === 'banned') goHome("You've been temporarily blocked after multiple reports.");
  });
  socket.on('banned', () => goHome("You've been temporarily blocked after multiple reports."));
  socket.on('disconnect', reason => {
    if (chatState !== 'idle' && reason !== 'io client disconnect') {
      endCallLocal(null);
      setChatState('searching');
      partner = null; renderPartner();
      addSys('Connection lost. Reconnecting…', 'warn');
    }
  });

  function reconnectSocket() { socket.disconnect(); socket.connect(); }

  function renderIdentity() {
    const face = AVATARS[me.avatar] || '🙂';
    $('meFace').textContent = face; $('meName').textContent = me.name || '…';
    $('guestFace').textContent = face; $('guestName').textContent = me.name || '…';
    $('youFace').textContent = face;
    const loggedIn = !!account;
    $('tabs').hidden = loggedIn;
    document.querySelectorAll('[data-panel]').forEach(p => {
      p.hidden = loggedIn ? p.dataset.panel !== 'me' : p.dataset.panel !== currentTab;
    });
    if (loggedIn) {
      $('accFace').textContent = AVATARS[account.avatar] || face;
      $('accName').textContent = account.username;
    }
    $('avatarSection').hidden = !loggedIn;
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
      prefs.purpose = p.purpose || prefs.purpose;
      prefs.matchWith = p.matchWith || prefs.matchWith;
      if (Array.isArray(p.interests) && p.interests.length) prefs.interests = p.interests.slice(0, 5);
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
        hint.textContent = r.available ? `✓ ${v} is available` : r.reason;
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

  $('logoutBtn').onclick = () => {
    token = null; account = null; store.del('ochena.token');
    currentTab = 'guest';
    document.querySelectorAll('#tabs [data-tab]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.tab === 'guest')));
    renderIdentity();
    reconnectSocket();
  };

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
    const box = $('avatarPick');
    box.innerHTML = '';
    if (!account) return;
    AVATARS.forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'avatar-opt'; b.textContent = a;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === account.avatar));
      b.setAttribute('aria-label', 'Avatar ' + (i + 1));
      b.onclick = () => {
        account.avatar = i; me.avatar = i;
        renderIdentity(); profileChanged();
      };
      box.appendChild(b);
    });
  }

  const SEGS = [['genderSeg', 'gender', true], ['purposeSeg', 'purpose', false], ['matchSeg', 'matchWith', false]];
  function renderSegs() {
    SEGS.forEach(([id, key]) => $(id).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(prefs[key] === b.dataset.v))));
  }
  SEGS.forEach(([id, key, allowEmpty]) => {
    $(id).querySelectorAll('button').forEach(b => {
      b.onclick = () => {
        let v = b.dataset.v;
        if (allowEmpty && prefs[key] === v) v = null;
        prefs[key] = v; savePrefs(); renderSegs(); profileChanged();
      };
    });
  });

  const chipsEl = $('chips'), interestInput = $('interestInput');
  function renderChips() {
    chipsEl.innerHTML = '';
    prefs.interests.forEach((x, i) => {
      const c = document.createElement('span');
      c.className = 'chip'; c.textContent = x;
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', 'Remove ' + x);
      b.onclick = () => { prefs.interests.splice(i, 1); savePrefs(); renderChips(); profileChanged(); };
      c.appendChild(b); chipsEl.appendChild(c);
    });
    interestInput.disabled = prefs.interests.length >= 5;
    interestInput.placeholder = prefs.interests.length >= 5 ? 'Max 5 interests' : 'e.g. cricket, music, coding';
  }
  function addInterest(raw) {
    raw.split(',').map(s => s.trim().toLowerCase().slice(0, 24)).filter(Boolean).forEach(v => {
      if (!prefs.interests.includes(v) && prefs.interests.length < 5) prefs.interests.push(v);
    });
    savePrefs(); renderChips(); profileChanged();
  }
  interestInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (interestInput.value.trim()) { addInterest(interestInput.value); interestInput.value = ''; }
    } else if (e.key === 'Backspace' && !interestInput.value && prefs.interests.length) {
      prefs.interests.pop(); savePrefs(); renderChips(); profileChanged();
    }
  });
  interestInput.addEventListener('blur', () => { if (interestInput.value.trim()) { addInterest(interestInput.value); interestInput.value = ''; } });
  $('chipsBox').addEventListener('click', () => interestInput.focus());

  // =====================================================================
  // Matching + chat
  // =====================================================================
  $('startForm').addEventListener('submit', e => {
    e.preventDefault();
    $('homeError').textContent = '';
    if (interestInput.value.trim()) { addInterest(interestInput.value); interestInput.value = ''; }
    if (!$('agree').checked) {
      $('homeError').textContent = 'Please confirm you are 18+ and agree to the rules.';
      const a = document.querySelector('.agree');
      a.classList.remove('shake'); void a.offsetWidth; a.classList.add('shake');
      return;
    }
    try { // created on a tap so the ringtone is allowed to play later
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx && !uiCtx) uiCtx = new Ctx();
      if (uiCtx) uiCtx.resume().catch(() => {});
    } catch { /* no ringtone */ }
    homeEl.classList.remove('active');
    chatEl.classList.add('active');
    window.scrollTo(0, 0);
    find();
  });

  function setChatState(s) { chatState = s; $('partnerBar').dataset.state = s; }

  function find() {
    clearTimeout(retryTimer);
    endCallLocal(null);
    cancelRecording();
    clearMessages();
    partner = null;
    reqLeft = { calls: MAX_REQUESTS, media: MAX_REQUESTS };
    myPerms = { calls: !!prefs.allowCalls, media: !!prefs.allowMedia };
    allowCallsEl.checked = myPerms.calls; allowMediaEl.checked = myPerms.media;
    setChatState('searching');
    renderPartner();
    if (!socket.connected) return; // 'connect' will call find()
    socket.emit('find', {
      gender: prefs.gender, purpose: prefs.purpose, matchWith: prefs.matchWith, interests: prefs.interests,
      avatar: account ? account.avatar : undefined, perms: myPerms,
    });
  }

  socket.on('waiting', () => { if (chatState === 'searching') renderPartner(); });

  socket.on('matched', ({ partner: p, common }) => {
    if (chatState === 'idle') { socket.emit('leave'); return; }
    clearTimeout(retryTimer);
    partner = p;
    setChatState('chatting');
    clearMessages();
    addSys(`You're chatting with ${p.name}. Say hi! 👋`);
    const bits = [];
    if (common && common.purpose) bits.push(`both here for ${PURPOSE_LABEL[common.purpose]}`);
    if (common && common.interests && common.interests.length) bits.push(`you both like ${common.interests.join(', ')}`);
    if (bits.length) addSys('✨ ' + bits.join(' · '), 'common');
    renderPartner();
    msgInput.focus({ preventScroll: true });
  });

  socket.on('partner-left', () => {
    if (chatState === 'idle') return;
    const name = partner ? partner.name : 'Stranger';
    endCallLocal(null);
    cancelRecording();
    partner = null;
    setChatState('searching');
    renderPartner();
    addSys(`${name} left. Finding someone new…`);
    retryTimer = setTimeout(find, 1500);
  });

  function renderPartner() {
    const on = !!partner;
    $('pFace').textContent = on ? (AVATARS[partner.avatar] || '🙂') : '?';
    $('pName').textContent = on ? partner.name : 'Looking for someone…';
    const tags = $('pTags');
    tags.innerHTML = '';
    if (on) {
      if (partner.gender) addTag(GENDER_LABEL[partner.gender]);
      if (partner.purpose) addTag(PURPOSE_LABEL[partner.purpose], partner.purpose === prefs.purpose);
    } else {
      addTag(chatState === 'searching' ? 'Searching…' : 'Not connected');
    }
    function addTag(text, hot) {
      const t = document.createElement('span');
      t.className = 'tag' + (hot ? ' hot' : ''); t.textContent = text; tags.appendChild(t);
    }
    const callsOk = on && partner.perms.calls;
    const mediaOk = on && partner.perms.media;
    callBtn.disabled = !on || callState !== 'none';
    callBtn.classList.toggle('locked', on && !callsOk);
    $('callBadge').hidden = !on || callsOk;
    callBtn.setAttribute('aria-label', callsOk ? 'Voice call' : 'Ask to allow calls');
    attachBtn.disabled = voiceBtn.disabled = !on;
    attachBtn.title = mediaOk ? 'Send photo or video (max 10 MB)' : 'Ask to allow photos & media';
    voiceBtn.title = mediaOk ? 'Record voice message' : 'Ask to allow photos & media';
    attachBtn.style.opacity = voiceBtn.style.opacity = on && !mediaOk ? '.5' : '';
    msgInput.disabled = sendBtn.disabled = !on;
    if (!on) { msgInput.value = ''; showTyping(false); }
    reportBtn.disabled = !on;
    $('theirPerms').hidden = !on;
    $('tpCalls').classList.toggle('on', callsOk);
    $('tpMedia').classList.toggle('on', mediaOk);
    $('typingText').textContent = on ? `${partner.name} is typing…` : 'Typing…';
    $('callFace').textContent = on ? (AVATARS[partner.avatar] || '🙂') : '?';
    $('callName').textContent = on ? partner.name : 'Stranger';
  }

  nextBtn.onclick = () => { if (chatState !== 'idle') find(); };
  stopBtn.onclick = () => goHome();
  reportBtn.onclick = () => {
    if (!partner) return;
    if (!confirm(`Report ${partner.name} and skip to someone new?`)) return;
    socket.emit('report');
    find();
    addSys('Reported. Thanks for keeping Ochena safe.');
  };
  document.addEventListener('keydown', e => {
    if (!chatEl.classList.contains('active') || e.key !== 'Escape') return;
    e.preventDefault(); nextBtn.click();
  });

  function goHome(errorText) {
    clearTimeout(retryTimer);
    if (chatState !== 'idle' && socket.connected) socket.emit('leave');
    endCallLocal(null);
    cancelRecording();
    setChatState('idle');
    partner = null;
    clearMessages();
    chatEl.classList.remove('active');
    homeEl.classList.add('active');
    $('homeError').textContent = errorText || '';
  }

  // ---------- text messages ----------
  $('composer').addEventListener('submit', e => {
    e.preventDefault();
    const v = msgInput.value.trim();
    if (!v || !partner) return;
    socket.emit('chat', v);
    addMsg(v, 'me');
    msgInput.value = '';
    sendTyping(false);
  });
  msgInput.addEventListener('input', () => {
    sendTyping(!!msgInput.value);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => sendTyping(false), 2500);
  });
  function sendTyping(on) { if (on !== typingSent && partner) { typingSent = on; socket.emit('typing', on); } }
  socket.on('chat', text => { addMsg(text, 'them'); showTyping(false); });
  socket.on('typing', on => showTyping(on));
  function showTyping(on) { typingEl.classList.toggle('on', !!on); }

  function scrollDown() { messagesEl.scrollTop = messagesEl.scrollHeight; }
  function addMsg(text, who) {
    const d = document.createElement('div');
    d.className = 'msg ' + who; d.textContent = text;
    messagesEl.appendChild(d); scrollDown();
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
    const done = label => { if (card.classList.contains('done')) return; row.remove(); card.classList.add('done'); const s = document.createElement('div'); s.textContent = label; card.appendChild(s); };
    card._close = () => done('Answered');
    const closeGroup = () => { if (group) messagesEl.querySelectorAll(`.sys-card[data-group="${group}"]:not(.done)`).forEach(c => c !== card && c._close()); };
    yes.onclick = () => { done('✓ ' + yesLabel); closeGroup(); onYes(); };
    no.onclick = () => { done(noLabel); closeGroup(); onNo(); };
    row.append(yes, no); card.appendChild(row);
    messagesEl.appendChild(card); scrollDown();
    return card;
  }
  function clearMessages() {
    messagesEl.innerHTML = '';
    while (objectUrls.length) URL.revokeObjectURL(objectUrls.pop());
  }

  // =====================================================================
  // Permissions (allow calls / allow media) + requests (max 2 each)
  // =====================================================================
  function onToggle(type, el) {
    myPerms[type] = el.checked;
    if (el.checked) messagesEl.querySelectorAll(`.sys-card[data-group="req-${type}"]:not(.done)`).forEach(c => c._close());
    if (type === 'calls') prefs.allowCalls = el.checked; else prefs.allowMedia = el.checked;
    savePrefs();
    if (partner) socket.emit('perms', myPerms);
  }
  allowCallsEl.onchange = () => onToggle('calls', allowCallsEl);
  allowMediaEl.onchange = () => onToggle('media', allowMediaEl);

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
      ? `${partner.name} wants to call you. Allow calls?`
      : `${partner.name} wants to send you photos, videos and voice messages. Allow?`;
    addCard(text, 'Allow', 'Not now', () => {
      socket.emit('perm-answer', { type, allow: true });
      myPerms[type] = true; // for this chat only; your saved default stays the same
      (type === 'calls' ? allowCallsEl : allowMediaEl).checked = true;
    }, () => socket.emit('perm-answer', { type, allow: false }), 'req-' + type);
  });
  socket.on('perm-granted', ({ type }) => { if (partner) addSys(`✓ ${partner.name} allowed ${TYPE_LABEL[type]}.`); });
  socket.on('perm-declined', ({ type }) => { if (partner) addSys(`${partner.name} didn't allow ${TYPE_LABEL[type]}.`, 'warn'); });
  socket.on('partner-perms', p => { if (partner) { partner.perms = p; renderPartner(); } });

  // =====================================================================
  // Voice calls
  // =====================================================================
  function setCall(s, status) {
    callState = s;
    callPanel.dataset.call = s === 'none' ? '' : s;
    callPanel.hidden = s === 'none';
    if (status !== undefined) callStatus.textContent = status;
    renderPartner();
  }

  async function getMic() {
    if (localStream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) {
      addSys("Your browser doesn't support voice calls. Try Chrome, Firefox or Safari.", 'warn');
      return false;
    }
    try {
      localStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false,
      });
    } catch {
      addSys('Microphone access is needed for calls. Allow the mic in your browser and try again.', 'warn');
      return false;
    }
    muted = false; applyMute();
    setupAudioMeters();
    if (!iceConfig) {
      iceConfig = await fetch('/api/ice').then(r => r.json()).catch(() => ({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }));
    }
    return true;
  }
  function releaseMic() {
    if (localStream) { localStream.getTracks().forEach(t => t.stop()); localStream = null; }
    if (audioCtx) { audioCtx.close().catch(() => {}); audioCtx = null; localAnalyser = null; remoteAnalyser = null; remoteSource = null; }
  }

  callBtn.onclick = async () => {
    if (!partner || callState !== 'none') return;
    if (!partner.perms.calls) { requestPerm('calls'); return; }
    if (!(await getMic()) || !partner) return;
    setCall('outgoing', `Calling ${partner.name}…`);
    socket.emit('call-invite');
    clearTimeout(ringTimer);
    ringTimer = setTimeout(() => {
      if (callState === 'outgoing') { socket.emit('call-cancel'); endCallLocal('No answer.'); }
    }, 30000);
  };
  socket.on('call-unavailable', ({ reason }) => {
    endCallLocal(reason === 'not-allowed' ? `${partner ? partner.name : 'They'} hasn't allowed calls.` : 'Call is not available right now.');
  });
  socket.on('call-incoming', () => {
    if (!partner) return;
    setCall('incoming', `${partner.name} is calling…`);
    startRing();
  });
  $('acceptBtn').onclick = async () => {
    if (callState !== 'incoming') return;
    stopRing();
    if (!(await getMic())) { socket.emit('call-decline'); endCallLocal(null); return; }
    if (callState !== 'incoming') return;
    createPeer();
    setCall('connecting', 'Connecting…');
    socket.emit('call-accept');
    armFailTimer();
  };
  socket.on('call-accepted', async () => {
    if (callState !== 'outgoing') return;
    clearTimeout(ringTimer);
    setCall('connecting', 'Connecting…');
    createPeer();
    armFailTimer();
    const my = pc;
    try {
      const offer = await my.createOffer();
      if (my !== pc) return;
      await my.setLocalDescription(offer);
      socket.emit('signal', { sdp: my.localDescription });
    } catch (e) { console.warn(e); }
  });
  $('hangBtn').onclick = () => {
    if (callState === 'outgoing') { socket.emit('call-cancel'); endCallLocal('Call cancelled.'); }
    else if (callState === 'incoming') { socket.emit('call-decline'); endCallLocal('Call declined.'); }
    else if (callState !== 'none') { socket.emit('call-end'); endCallLocal(callEndedText()); }
  };
  socket.on('call-cancelled', () => endCallLocal(`Missed call from ${partner ? partner.name : 'stranger'}.`));
  socket.on('call-declined', () => endCallLocal(`${partner ? partner.name : 'They'} declined the call.`));
  socket.on('call-ended', () => endCallLocal(callEndedText()));

  function callEndedText() {
    if (!startedAt) return 'Call ended.';
    const s = Math.floor((Date.now() - startedAt) / 1000);
    return `Call ended · ${fmt(s)}`;
  }
  function armFailTimer() {
    clearTimeout(failTimer);
    failTimer = setTimeout(() => {
      if (callState === 'connecting') { socket.emit('call-end'); endCallLocal("Call couldn't connect on this network."); }
    }, 20000);
  }

  function endCallLocal(msg) {
    const wasInCall = callState !== 'none';
    stopRing();
    clearTimeout(ringTimer); clearTimeout(failTimer);
    stopTimer();
    if (pc) { const old = pc; pc = null; try { old.close(); } catch { /* ignore */ } }
    pending = [];
    remoteAudio.srcObject = null;
    releaseMic();
    startedAt = 0;
    if (wasInCall || callState !== 'none') setCall('none', '');
    if (msg) addSys(msg);
  }

  function createPeer() {
    const my = new RTCPeerConnection(iceConfig);
    pc = my; pending = [];
    localStream.getTracks().forEach(t => my.addTrack(t, localStream));
    my.onicecandidate = e => { if (e.candidate && my === pc) socket.emit('signal', { candidate: e.candidate }); };
    my.ontrack = e => {
      if (my !== pc) return;
      const stream = e.streams[0] || new MediaStream([e.track]);
      remoteAudio.srcObject = stream;
      remoteAudio.play().catch(() => {});
      attachRemoteMeter(stream);
    };
    const onState = () => {
      if (my !== pc) return;
      const s = my.connectionState || my.iceConnectionState;
      if ((s === 'connected' || s === 'completed') && callState === 'connecting') {
        clearTimeout(failTimer);
        setCall('active', `On call with ${partner ? partner.name : 'stranger'}`);
        startTimer();
      } else if (s === 'failed') {
        socket.emit('call-end'); endCallLocal("Call couldn't connect on this network.");
      }
    };
    my.onconnectionstatechange = onState;
    my.oniceconnectionstatechange = onState;
  }

  socket.on('signal', async data => {
    const my = pc;
    if (!my) return;
    try {
      if (data.sdp) {
        await my.setRemoteDescription(data.sdp);
        if (my !== pc) return;
        for (const c of pending.splice(0)) await my.addIceCandidate(c).catch(() => {});
        if (data.sdp.type === 'offer') {
          const answer = await my.createAnswer();
          await my.setLocalDescription(answer);
          socket.emit('signal', { sdp: my.localDescription });
        }
      } else if (data.candidate) {
        if (my.remoteDescription) await my.addIceCandidate(data.candidate).catch(() => {});
        else pending.push(data.candidate);
      }
    } catch (e) { console.warn('signal error', e); }
  });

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
    timerInt = setInterval(() => { timerEl.textContent = fmt(Math.floor((Date.now() - startedAt) / 1000)); }, 500);
  }
  function stopTimer() { clearInterval(timerInt); timerEl.classList.remove('on'); }

  function startRing() {
    stopRing();
    const beep = () => {
      try {
        if (uiCtx) {
          const o = uiCtx.createOscillator(), g = uiCtx.createGain(), t = uiCtx.currentTime;
          o.frequency.value = 880;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
          o.connect(g).connect(uiCtx.destination);
          o.start(t); o.stop(t + 0.5);
        }
        if (navigator.vibrate) navigator.vibrate(300);
      } catch { /* ignore */ }
    };
    beep(); ringInt = setInterval(beep, 1600);
  }
  function stopRing() { clearInterval(ringInt); ringInt = null; }

  // =====================================================================
  // Photos, videos (max 10 MB) and voice messages — only if they allow media
  // =====================================================================
  const fileInput = $('fileInput');
  attachBtn.onclick = () => {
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
    sendMedia(kind, f.type, await f.arrayBuffer(), 0);
  };

  const FAIL_TEXT = {
    'not-allowed': 'Not sent: they turned off media',
    'too-big': 'Not sent: over 10 MB',
    'slow-down': 'Not sent: slow down a little',
    'no-partner': 'Not sent: they left',
  };
  function sendMedia(kind, mime, buf, duration) {
    const url = URL.createObjectURL(new Blob([buf], { type: mime }));
    objectUrls.push(url);
    const bubble = mediaBubble(kind, url, 'me', false);
    const meta = document.createElement('span');
    meta.className = 'meta'; meta.textContent = 'Sending…';
    bubble.appendChild(meta);
    socket.timeout(90000).emit('media', { kind, mime, data: buf, duration }, (err, res) => {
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
    mediaBubble(m.kind, url, 'them', m.kind !== 'voice');
  });

  function mediaBubble(kind, url, who, blurred) {
    const d = document.createElement('div');
    d.className = `msg ${who} media` + (kind === 'voice' ? ' voice' : '');
    if (kind === 'voice') {
      const a = document.createElement('audio');
      a.controls = true; a.preload = 'metadata'; a.src = url;
      d.appendChild(a);
    } else {
      const wrap = document.createElement('div');
      wrap.className = 'blurwrap' + (blurred ? ' hidden-media' : '');
      const el = document.createElement(kind === 'image' ? 'img' : 'video');
      el.src = url;
      if (kind === 'image') el.alt = who === 'me' ? 'Photo you sent' : 'Photo from stranger';
      else { el.controls = !blurred; el.playsInline = true; el.preload = 'metadata'; }
      wrap.appendChild(el);
      if (blurred) { // received media stays blurred until the person chooses to look
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'reveal';
        b.innerHTML = '<span style="font-size:1.6rem">👁️</span>';
        b.appendChild(document.createTextNode(kind === 'image' ? 'Tap to view photo' : 'Tap to view video'));
        b.onclick = () => { wrap.classList.remove('hidden-media'); if (kind === 'video') el.controls = true; };
        wrap.appendChild(b);
      }
      d.appendChild(wrap);
      el.addEventListener('load', scrollDown); el.addEventListener('loadedmetadata', scrollDown);
    }
    messagesEl.appendChild(d); scrollDown();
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
    you: { cv: $('youRing'), raw: new Float32Array(BARS), lv: new Float32Array(BARS), c1: [62, 224, 208], c2: [109, 124, 255] },
    stranger: { cv: $('strangerRing'), raw: new Float32Array(BARS), lv: new Float32Array(BARS), c1: [255, 77, 141], c2: [255, 154, 60] },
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
    ctx.lineWidth = W * 0.022;
    let energy = 0;
    for (let i = 0; i < BARS; i++) {
      r.lv[i] += (r.raw[i] - r.lv[i]) * (r.raw[i] > r.lv[i] ? 0.5 : 0.12);
      energy += r.lv[i];
      const idle = 0.06 + 0.04 * Math.sin(phase * 1.5 + i * 0.5);
      const len = Math.max(idle, r.lv[i]) * maxLen + 3;
      const a = (i / BARS) * Math.PI * 2 - Math.PI / 2;
      const cos = Math.cos(a), sin = Math.sin(a);
      const t2 = Math.abs(i / BARS - 0.5) * 2;
      const col = r.c1.map((v, k) => Math.round(v + (r.c2[k] - v) * t2));
      ctx.strokeStyle = `rgba(${col.join(',')},${0.45 + Math.min(0.55, r.lv[i])})`;
      ctx.beginPath();
      ctx.moveTo(c + cos * r0, c + sin * r0);
      ctx.lineTo(c + cos * (r0 + len), c + sin * (r0 + len));
      ctx.stroke();
    }
    const glow = Math.min(1, energy / BARS * 3);
    if (glow > 0.02) {
      const g = ctx.createRadialGradient(c, c, r0 * 0.8, c, c, c);
      g.addColorStop(0, `rgba(${r.c1.join(',')},${glow * 0.35})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(c, c, c, 0, Math.PI * 2); ctx.fill();
    }
  }
  function loop() {
    phase += 0.05;
    if (!callPanel.hidden) {
      const live = callState === 'active';
      drawRing(rings.you, localAnalyser, live && !muted ? 'live' : 'idle');
      drawRing(rings.stranger, remoteAnalyser, live ? 'live' : 'idle');
    }
    requestAnimationFrame(loop);
  }

  // ---------- boot ----------
  renderSegs();
  renderChips();
  renderIdentity();
  renderPartner();
  requestAnimationFrame(loop);
  if (token) {
    api('/api/me').then(r => applyAccount(r.account)).catch(() => { token = null; store.del('ochena.token'); renderIdentity(); });
  }
})();
