// Voice rooms: up to 8 people. Audio goes person-to-person (WebRTC mesh); the server only
// introduces people and passes connection messages. Nothing is recorded.
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;
  const TOPIC = { adda: 'Adda', music: 'Music', study: 'Study', language: 'Language', games: 'Games', casual: 'Casual' };

  let rooms = [];
  let history = [];            // recently closed public rooms (names only, never the host)
  let onStage = false, handUp = false;
  let filter = 'all';
  let kind = 'voice';          // 'voice' or 'video': what the room carries
  let section = 'voice';       // which list you are on: 'voice', 'video', 'spicy' (Liberal++) or 'adulting'
  const SPACE_OF = { spicy: 'liberal', adulting: 'adulting', suvro: 'suvro' };
  const roomSpace = r => r.space || (r.spicy ? 'liberal' : null);
  const sectionOf = r => { const sp = roomSpace(r); return sp === 'liberal' ? 'spicy' : sp === 'adulting' ? 'adulting' : sp === 'suvro' ? 'suvro' : (r.kind || 'voice'); };
  const askGate = (sp, then) => OC.askGate(sp, then);
  let camOff = false, facing = 'user';
  let current = null;          // { id, title, topic, hostSid }
  let myId = null;
  let stream = null, muted = false;
  const peers = new Map();     // sid -> { info, pc, pending, audio, analyser, el }
  const early = new Map();     // signals that arrived before we set up that person
  let ctx = null, myAnalyser = null, levelTimer = null;

  // ---------- list ----------
  function openRooms(k) {
    if (current) { OC.showScreen($('room')); return; }
    if (SPACE_OF[k]) { askGate(SPACE_OF[k], () => showList(k)); return; }
    showList(k);
  }
  function showList(k) {
    if (k) { section = k; kind = k === 'video' ? 'video' : 'voice'; }
    const v = section === 'video', sp = section === 'spicy', ad = section === 'adulting', sv = section === 'suvro';
    document.body.classList.toggle('in-spicy', sp || ad);
    document.body.classList.toggle('in-suvro', sv);
    document.body.classList.toggle('in-adult', ad);
    $('roomsTitle').textContent = sv ? 'Suvro rooms' : sp ? 'Liberal++ rooms' : ad ? 'Adulting rooms' : v ? 'Video rooms' : 'Voice rooms';
    $('roomsSub').textContent = sv ? 'Clean, friendly voice rooms. No vulgar talk; rude words in the chat are hidden.'
      : sp ? 'Adults-only voice rooms for bold, flirty and open-minded talk. Consent comes first.'
      : ad ? 'Adults-only voice rooms for bold, flirty talk. Consent comes first, always.'
      : v ? 'Face-to-face rooms of up to 4 people. Join one, or start your own and share the link.'
      : 'Open voice rooms of up to 8 people. Join one, or start your own and share the link.';
    const label = sv ? 'Start a Suvro room' : sp ? 'Start a Liberal++ room' : ad ? 'Start an Adulting room' : v ? 'Start a video room' : 'Start a voice room';
    $('newRoomLabel').textContent = label; $('roomSheetTitle').textContent = label;
    $('spaceChatBtn').hidden = !SPACE_OF[section];
    OC.showScreen($('rooms'));
    socket.emit('rooms-list', null, r => { rooms = (r && r.rooms) || []; history = (r && r.history) || []; renderList(); });
  }
  socket.on('rooms-updated', r => { rooms = r.rooms || []; history = r.history || history; if ($('rooms').classList.contains('active')) renderList(); });
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  function renderHistory() {
    const list = history.filter(h => sectionOf(h) === section).slice(0, 12);
    $('roomHistory').hidden = !list.length;
    const ul = $('historyList'); ul.innerHTML = '';
    list.forEach(h => {
      const li = document.createElement('li');
      const b = document.createElement('b'); b.textContent = h.title;
      const sm = document.createElement('small');
      sm.textContent = `${TOPIC[h.topic] || 'Room'}, up to ${h.peak} ${h.peak === 1 ? 'person' : 'people'}, closed ${ago(h.closedAt)}`;
      li.append(b, sm); ul.appendChild(li);
    });
  }

  function renderList() {
    const box = $('roomList');
    box.innerHTML = '';
    renderHistory();
    const list = rooms.filter(r => sectionOf(r) === section && (filter === 'all' || r.topic === filter));
    if (!list.length) {
      const e = document.createElement('div');
      e.className = 'empty';
      e.innerHTML = '<b></b><span></span>';
      const word = section === 'spicy' ? 'Liberal++' : section === 'adulting' ? 'Adulting' : section === 'suvro' ? 'Suvro' : section;
      e.querySelector('b').textContent = filter === 'all' ? `No ${word} rooms open right now` : `No ${TOPIC[filter]} ${word} rooms right now`;
      e.querySelector('span').textContent = 'Start one and share the invite link with friends.';
      box.appendChild(e);
      return;
    }
    list.forEach(r => {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'room-card';
      const full = r.count >= r.max;
      c.disabled = full;
      c.innerHTML = '<span class="room-topic"></span><b class="room-name"></b><span class="room-host"></span><span class="room-count"><i></i><span></span></span>';
      c.querySelector('.room-topic').textContent = TOPIC[r.topic] || 'Room';
      c.querySelector('.room-name').textContent = r.title;
      c.querySelector('.room-host').textContent = `Hosted by ${r.host}`;
      c.querySelector('.room-count span').textContent = full ? 'Full' : `${r.count} of ${r.max} inside`;
      c.onclick = () => join(r.id);
      box.appendChild(c);
    });
  }
  $('roomFilter').querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      filter = b.dataset.v;
      $('roomFilter').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderList();
    };
  });

  // ---------- create ----------
  let newTopic = 'adda';
  $('newRoomBtn').onclick = () => {
    $('roomError').textContent = '';
    $('roomName').value = '';
    $('roomPrivate').checked = false;
    $('roomSheet').classList.add('open');
    setTimeout(() => $('roomName').focus(), 200);
  };
  $('roomTopic').querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      newTopic = b.dataset.v;
      $('roomTopic').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    };
  });
  const closeCreate = () => $('roomSheet').classList.remove('open');
  $('roomCancel').onclick = closeCreate;
  $('roomSheet').addEventListener('click', e => { if (e.target === $('roomSheet')) closeCreate(); });
  $('roomForm').addEventListener('submit', e => {
    e.preventDefault();
    const priv = $('roomPrivate').checked;
    socket.emit('room-create', { title: $('roomName').value, topic: newTopic, kind, space: SPACE_OF[section] || null, private: priv }, r => {
      if (!r || !r.ok) { $('roomError').textContent = (r && r.error) || 'Could not start the room'; return; }
      closeCreate();
      join(r.id, priv);
    });
  });

  // ---------- join / leave ----------
  async function getStream(video) {
    if (stream) return true;
    if (OC.pauseRadio) OC.pauseRadio();
    const audio = OC.audioConstraints();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio, video: video ? { facingMode: facing, width: { ideal: 480 }, height: { ideal: 480 } } : false });
    } catch {
      OC.toast(video ? 'Camera and microphone access are needed for a video room' : 'Microphone access is needed to join a voice room');
      return false;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      ctx = new Ctx(); ctx.resume().catch(() => {});
      myAnalyser = ctx.createAnalyser(); myAnalyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(myAnalyser);
    } catch { /* no level meter */ }
    return true;
  }

  async function join(id, justCreatedPrivate) {
    if (!OC.ensureReady()) { OC.pendingRoom = id; return; }
    if (OC.inCall()) { OC.toast('End your call first'); return; }
    OC.leaveStranger();
    if (current && current.id === id) { OC.showScreen($('room')); return; }
    if (current) leave(true);
    await OC.getIce();
    socket.emit('room-join', { id }, async r => {
      if (!r || !r.ok) {
        OC.toast((r && r.error) || 'Could not join the room');
        openRooms();
        return;
      }
      kind = r.room.kind || 'voice';
      const rsp = roomSpace(r.room);
      if (rsp && !gateOk(rsp)) { socket.emit('room-leave'); askGate(rsp, () => join(id, justCreatedPrivate)); return; }
      section = sectionOf(r.room);
      document.body.classList.toggle('in-spicy', rsp === 'liberal' || rsp === 'adulting');
      document.body.classList.toggle('in-suvro', rsp === 'suvro');
      document.body.classList.toggle('in-adult', rsp === 'adulting');
      if (!(await getStream(kind === 'video'))) { socket.emit('room-leave'); openRooms(); return; }
      current = r.room; myId = r.you; camOff = false;
      onStage = current.hostSid === myId; handUp = false; muted = !onStage;
      applyMute(); applyStage();
      $('roomCam').hidden = $('roomFlip').hidden = kind !== 'video';
      $('roomCam').setAttribute('aria-pressed', 'false');
      if (justCreatedPrivate) setTimeout(() => OC.toast('Private room ready. Tap Invite to share the link.'), 600);
      $('roomMessages').innerHTML = '';
      OC.showScreen($('room'));
      renderHead();
      renderPeople();
      sys(`You joined ${current.title}.`);
      paintSong(null); socket.emit('room-song', { get: true }, x => { if (x && x.ok && current) paintSong(x.song); });
      for (const peer of r.peers) await connect(peer, true); // newcomer calls everyone already inside
      levelTimer = setInterval(updateLevels, 160);
    });
  }

  function releaseStream() {
    paintSong(null);
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (ctx) { ctx.close().catch(() => {}); ctx = null; myAnalyser = null; }
  }

  function leave(silent) {
    if (!current) return;
    socket.emit('room-leave');
    for (const sid of [...peers.keys()]) dropPeer(sid);
    clearInterval(levelTimer);
    releaseStream();
    current = null; myId = null;
    if (!silent) { OC.toast('You left the room'); openRooms(); }
  }
  $('roomLeave').onclick = () => leave(false);
  $('roomBack').onclick = () => leave(false);
  socket.on('room-kicked', () => { if (!current) return; for (const sid of [...peers.keys()]) dropPeer(sid); clearInterval(levelTimer); releaseStream(); current = null; OC.toast('The host removed you from the room'); openRooms(); });
  // a short drop keeps the room (the server holds our place); only a lost session ends it
  OC.roomLost = () => { if (current) { for (const sid of [...peers.keys()]) dropPeer(sid); clearInterval(levelTimer); releaseStream(); current = null; OC.toast('Connection lost for too long. Please rejoin the room.'); openRooms(); } };

  // ---------- people + audio ----------
  async function connect(info, initiator) {
    const ice = await OC.getIce();
    const pc = new RTCPeerConnection(ice);
    const p = { info, pc, pending: [], audio: null, analyser: null, el: null };
    peers.set(info.sid, p);
    stream.getTracks().forEach(t => pc.addTrack(t, stream));
    const queued = early.get(info.sid);
    if (queued) { early.delete(info.sid); setTimeout(() => queued.forEach(d => handleSignal(info.sid, d)), 0); }
    pc.onicecandidate = e => { if (e.candidate) socket.emit('room-signal', { to: info.sid, data: { candidate: e.candidate } }); };
    pc.ontrack = e => {
      const s = e.streams[0] || new MediaStream([e.track]);
      p.stream = s;
      if (kind === 'video') { const v = p.el && p.el.querySelector('video'); if (v && v.srcObject !== s) { v.srcObject = s; v.play().catch(() => {}); } }
      if (!p.audio) {
        p.audio = document.createElement('audio');
        p.audio.autoplay = true; p.audio.setAttribute('playsinline', '');
        $('roomAudio').appendChild(p.audio);
      }
      p.audio.srcObject = s;
      p.audio.play().catch(() => {});
      if (ctx) { try { p.analyser = ctx.createAnalyser(); p.analyser.fftSize = 512; ctx.createMediaStreamSource(s).connect(p.analyser); } catch { /* ignore */ } }
    };
    pc.onconnectionstatechange = () => { if (p.el) p.el.classList.toggle('connecting', pc.connectionState !== 'connected'); };
    renderPeople();
    if (initiator) {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('room-signal', { to: info.sid, data: { sdp: pc.localDescription } });
    }
    return p;
  }
  function dropPeer(sid) {
    const p = peers.get(sid);
    if (!p) return;
    try { p.pc.close(); } catch { /* ignore */ }
    if (p.audio) { p.audio.srcObject = null; p.audio.remove(); }
    peers.delete(sid);
  }

  socket.on('room-peer-joined', async ({ peer }) => {
    if (!current) return;
    sys(`${peer.name} joined.`);
    if (!peers.has(peer.sid)) {
      // wait for their offer; create the connection now so early signals have somewhere to go
      await connect(peer, false);
    }
    updateCount(1);
  });
  socket.on('room-peer-left', ({ sid }) => {
    if (!current) return;
    const p = peers.get(sid);
    if (p) sys(`${p.info.name} left.`);
    dropPeer(sid);
    updateCount(-1);
    renderPeople();
  });
  socket.on('room-peer-state', st => {
    if (!current) return;
    if (st.sid === myId) {
      if ('hand' in st) handUp = !!st.hand;
      if ('stage' in st && !!st.stage !== onStage) {
        onStage = !!st.stage;
        if (onStage) { sys('You are on stage. Unmute to talk.'); OC.toast('You are on stage'); }
        else { muted = true; applyMute(); sys(st.by ? `${st.by} moved you back to the listeners.` : 'You left the stage.'); }
      }
      applyStage(); renderPeople();
      return;
    }
    const p = peers.get(st.sid);
    if (!p) return;
    ['muted', 'stage', 'hand'].forEach(k => { if (k in st) p.info[k] = st[k]; });
    if (st.hand && current.hostSid === myId) OC.toast(`${p.info.name} raised a hand`);
    renderPeople();
  });
  // listeners raise a hand; the host invites them up
  function applyStage() {
    const host = current && current.hostSid === myId;
    $('roomMute').disabled = !onStage;
    $('roomMute').title = onStage ? '' : 'Listeners are muted. Raise your hand to ask to talk.';
    $('roomHand').hidden = onStage;
    $('roomHand').textContent = handUp ? 'Lower hand' : 'Raise hand';
    $('roomHand').setAttribute('aria-pressed', String(handUp));
    $('roomStepDown').hidden = !onStage || host;
    if (stream) stream.getVideoTracks().forEach(t => { t.enabled = onStage && !camOff; });
    $('roomCam').disabled = !onStage;
  }
  $('roomHand').onclick = () => { if (!current || onStage) return; socket.emit('room-hand', { up: !handUp }); };
  $('roomStepDown').onclick = () => { if (current && onStage) socket.emit('room-stage', { sid: myId, on: false }); };
  socket.on('room-host', ({ sid }) => {
    if (!current) return;
    current.hostSid = sid;
    peers.forEach(p => { p.info.host = p.info.sid === sid; });
    if (sid === myId) sys('You are now the host.');
    renderHead(); renderPeople();
  });
  socket.on('room-signal', ({ from, data }) => {
    if (!current) return;
    if (!peers.has(from)) { if (!early.has(from)) early.set(from, []); early.get(from).push(data); return; }
    handleSignal(from, data);
  });
  async function handleSignal(from, data) {
    const p = peers.get(from);
    if (!p) return;
    const pc = p.pc;
    try {
      if (data.sdp) {
        await pc.setRemoteDescription(data.sdp);
        for (const c of p.pending.splice(0)) await pc.addIceCandidate(c).catch(() => {});
        if (data.sdp.type === 'offer') {
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          socket.emit('room-signal', { to: from, data: { sdp: pc.localDescription } });
        }
      } else if (data.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate).catch(() => {});
        else p.pending.push(data.candidate);
      }
    } catch (e) { console.warn('room signal', e); }
  }

  function updateCount(d) { if (current) { current.count = Math.max(1, (current.count || 1) + d); renderHead(); } }
  function renderHead() {
    if (!current) return;
    $('roomTitle').textContent = current.title;
    const n = peers.size + 1;
    $('roomMeta').textContent = `${TOPIC[current.topic] || ''} ${section === 'spicy' ? 'Liberal++' : section === 'adulting' ? 'Adulting' : section === 'suvro' ? 'Suvro' : kind} room${current.private ? ' (private)' : ''}. ${n} of ${current.max || 8} inside.${current.hostSid === myId ? ' You are the host.' : ''}`;
  }
  function personTile(info, isMe) {
    const t = document.createElement('div');
    t.className = 'person' + (info.muted ? ' is-muted' : '');
    const f = document.createElement('div'); f.className = 'face';
    OC.setFace(f, info.avatar, info.gender, info.founder);
    if (info.founder) t.classList.add('is-founder');
    const ring = document.createElement('div'); ring.className = 'speak-ring';
    const wrap = document.createElement('div'); wrap.className = 'person-face'; wrap.append(ring, f);
    if (kind === 'video' && (info.stage || info.host)) {
      t.classList.add('has-video');
      const v = document.createElement('video');
      v.autoplay = true; v.muted = true; v.setAttribute('playsinline', '');
      const src = isMe ? stream : (peers.get(info.sid) || {}).stream;
      if (src) { v.srcObject = src; v.play().catch(() => {}); }
      if (isMe) { v.classList.add('self-video'); v.classList.toggle('mirror', OC.mirrorSelf() && facing === 'user'); }
      wrap.appendChild(v);
    }
    const name = document.createElement('div'); name.className = 'person-name'; name.textContent = isMe ? `${info.name} (you)` : info.name;
    const meta = document.createElement('div'); meta.className = 'person-meta';
    if (info.host) { const h = document.createElement('span'); h.className = 'host-badge'; h.textContent = 'Host'; meta.appendChild(h); }
    if (info.muted && info.stage) { const m = document.createElement('span'); m.className = 'muted-badge'; m.textContent = 'Muted'; meta.appendChild(m); }
    if (info.hand && !info.stage) { const m = document.createElement('span'); m.className = 'hand-badge'; m.textContent = 'Hand up'; meta.appendChild(m); }
    t.append(wrap, name, meta);
    if (!isMe && current && current.hostSid === myId) {
      const tools = document.createElement('div'); tools.className = 'host-tools';
      const st = document.createElement('button');
      st.type = 'button'; st.className = 'kick stage-btn';
      st.textContent = info.stage ? 'Move to listeners' : 'Invite to stage';
      st.onclick = () => socket.emit('room-stage', { sid: info.sid, on: !info.stage });
      const k = document.createElement('button');
      k.type = 'button'; k.className = 'kick'; k.textContent = 'Remove';
      k.onclick = () => { if (confirm(`Remove ${info.name} from the room?`)) socket.emit('room-kick', { sid: info.sid }); };
      tools.append(st, k);
      t.appendChild(tools);
    }
    return t;
  }
  function renderPeople() {
    if (!current) return;
    const box = $('roomPeople'), aud = $('audienceList'), wl = $('waitingList');
    box.innerHTML = ''; aud.innerHTML = ''; wl.innerHTML = '';
    const me = { sid: myId, name: OC.myName(), avatar: OC.me.avatar, gender: OC.prefs.gender, muted, host: current.hostSid === myId, stage: onStage, hand: handUp };
    const all = [{ info: me, isMe: true }, ...[...peers.values()].map(p => ({ info: p.info, isMe: false, p }))];
    let listeners = 0;
    all.forEach(({ info, isMe, p }) => {
      const t = personTile(info, isMe);
      t.dataset.sid = isMe ? 'me' : info.sid;
      if (p) p.el = t;
      if (info.stage || info.host) box.appendChild(t);
      else { t.classList.add('listener'); aud.appendChild(t); listeners++; }
    });
    // waiting list: hands up, oldest first
    const waiting = all.filter(x => x.info.hand && !x.info.stage);
    waiting.forEach(({ info, isMe }) => {
      const li = document.createElement('li');
      const f = document.createElement('span'); f.className = 'face sm'; OC.setFace(f, info.avatar, info.gender);
      const n = document.createElement('b'); n.textContent = isMe ? `${info.name} (you)` : info.name;
      li.append(f, n);
      if (!isMe && current.hostSid === myId) {
        const inv = document.createElement('button'); inv.type = 'button'; inv.className = 'btn primary sm-btn'; inv.textContent = 'Invite to stage';
        inv.onclick = () => socket.emit('room-stage', { sid: info.sid, on: true });
        li.appendChild(inv);
      }
      wl.appendChild(li);
    });
    $('waitingBox').hidden = !waiting.length;
    $('waitingCount').textContent = waiting.length ? `(${waiting.length})` : '';
    $('audienceBox').hidden = !listeners;
    $('audienceCount').textContent = listeners ? `(${listeners})` : '';
    renderHead();
  }
  const buf = new Uint8Array(512);
  function level(an) {
    if (!an) return 0;
    an.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < an.fftSize; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
    return Math.sqrt(sum / an.fftSize);
  }
  function updateLevels() {
    const box = $('roomPeople');
    const meEl = box.querySelector('[data-sid="me"]');
    if (meEl) meEl.classList.toggle('speaking', !muted && level(myAnalyser) > 0.04);
    peers.forEach(p => { if (p.el) p.el.classList.toggle('speaking', !p.info.muted && level(p.analyser) > 0.04); });
  }

  // ---------- controls ----------
  function applyMute() {
    if (stream) stream.getAudioTracks().forEach(t => { t.enabled = !muted; });
    $('roomMute').setAttribute('aria-pressed', String(muted));
    $('roomMute').setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }
  $('roomMute').onclick = () => {
    if (!current || !onStage) return;
    muted = !muted; applyMute();
    socket.emit('room-state', { muted });
    renderPeople();
  };
  $('roomCam').onclick = () => {
    if (!stream || !onStage) return;
    camOff = !camOff;
    stream.getVideoTracks().forEach(t => { t.enabled = !camOff && onStage; });
    $('roomCam').setAttribute('aria-pressed', String(camOff));
  };
  $('roomFlip').onclick = async () => {
    if (!stream || !stream.getVideoTracks().length) return;
    facing = facing === 'user' ? 'environment' : 'user';
    try {
      const s2 = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 480 }, height: { ideal: 480 } } });
      const nt = s2.getVideoTracks()[0], old = stream.getVideoTracks()[0];
      for (const p of peers.values()) { const snd = p.pc.getSenders().find(x => x.track && x.track.kind === 'video'); if (snd) await snd.replaceTrack(nt); }
      stream.removeTrack(old); old.stop(); stream.addTrack(nt); nt.enabled = !camOff;
      renderPeople();
    } catch { facing = facing === 'user' ? 'environment' : 'user'; OC.toast('Could not switch camera'); }
  };
  $('roomShare').onclick = async () => {
    if (!current) return;
    const url = `${location.origin}/?room=${current.id}`;
    const text = `Join my ${kind} room "${current.title}" on Ochenaa`;
    if (navigator.share) { try { await navigator.share({ title: `Ochenaa ${kind} room`, text, url }); return; } catch { /* fall back to copy */ } }
    try { await navigator.clipboard.writeText(url); OC.toast('Invite link copied'); }
    catch { prompt('Copy this invite link:', url); }
  };

  // ---------- room text chat ----------
  function addLine(who, text, mine) {
    const d = document.createElement('div');
    d.className = 'msg ' + (mine ? 'me' : 'them') + ' room-line';
    if (!mine) { const n = document.createElement('b'); n.className = 'line-name'; n.textContent = who; n.onclick = () => { const i = $('roomInput'); i.value = `${i.value}@${who} `; i.focus(); }; d.appendChild(n); }
    if (!mine && text.toLowerCase().includes('@' + String(OC.myName()).toLowerCase())) { d.classList.add('mention'); OC.playSound('match'); }
    const tx = document.createElement('span'); tx.textContent = text; d.appendChild(tx);
    $('roomMessages').appendChild(d);
    $('roomMessages').scrollTop = $('roomMessages').scrollHeight;
  }
  function sys(text) {
    const d = document.createElement('div');
    d.className = 'msg sys'; d.textContent = text;
    $('roomMessages').appendChild(d);
    $('roomMessages').scrollTop = $('roomMessages').scrollHeight;
  }
  $('roomComposer').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('roomInput').value.trim();
    if (!v || !current) return;
    if (/\b(?:https?:\/\/|www\.)\S+/i.test(v)) { OC.toast('Links are not allowed in voice rooms'); return; }
    socket.emit('room-chat', { text: v });
    addLine('You', v, true);
    $('roomInput').value = '';
  });
  socket.on('room-chat', m => { if (current) addLine(m.name, m.text, false); });
  // ---------- one song for the room ----------
  let song = null;
  function paintSong(next) {
    if (!next || !song || next.id !== song.id || next.at !== song.at) { $('rsPlayer').replaceChildren(); $('rsPlayer').hidden = true; }
    song = next;
    $('rsNow').hidden = !song; $('rsAdd').hidden = !!song;
    if (!song) return;
    $('rsBy').textContent = `${song.by}'s song`;
    $('rsSkips').textContent = song.skips ? `${song.skips} of ${song.need} want to skip` : 'Plays from YouTube';
    $('rsListen').hidden = !$('rsPlayer').hidden;
  }
  $('rsListen').onclick = () => {
    const f = document.createElement('iframe');
    f.allow = 'autoplay; encrypted-media'; f.title = 'Song'; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.src = `https://www.youtube-nocookie.com/embed/${song.id}?autoplay=1&playsinline=1&start=${Math.max(0, Math.round((Date.now() - song.at) / 1000))}`;
    $('rsPlayer').replaceChildren(f); $('rsPlayer').hidden = false; $('rsListen').hidden = true;
  };
  $('rsSkip').onclick = () => socket.emit('room-song', { skip: true });
  $('rsAdd').onsubmit = e => { e.preventDefault(); socket.emit('room-song', { url: $('rsUrl').value }, r => { if (r && r.ok) $('rsUrl').value = ''; else OC.toast((r && r.error) || 'That did not work'); }); };
  socket.on('room-song', d => { if (current) paintSong(d.song); });
  socket.on('room-notice', m => OC.toast(m.text));

  Object.assign(OC, { openRooms, joinRoom: join, leaveRoom: () => leave(true), inRoom: () => !!current });
  Object.defineProperty(OC, 'roomKind', { get: () => section, configurable: true });
  const gateOk = sp => { try { return sessionStorage.getItem('ochena.18.' + sp) === '1'; } catch { return false; } };
  OC.roomStream = () => stream;
  OC.refreshMirror = () => document.querySelectorAll('#roomPeople video.self-video').forEach(v => v.classList.toggle('mirror', OC.mirrorSelf() && facing === 'user'));
  $('spaceChatBtn').onclick = () => { if (SPACE_OF[section]) OC.startSpaceChat(SPACE_OF[section]); };
})();
