// Writing chithi (to everyone, to one stranger, or to someone you met), your own letters, and people you met today.
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;
  const on = id => $(id).classList.contains('active');
  const when = t => {
    const m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  // ---------- tabs ----------
  let tab = 'open';
  function showTab(t) {
    tab = t;
    $('chTabs').querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)));
    document.querySelectorAll('#chithi [data-ch]').forEach(x => { x.hidden = x.dataset.ch !== t; });
    if (t === 'mine') loadLetters();
    if (t === 'met') loadMet();
  }
  $('chTabs').onclick = e => { const b = e.target.closest('[data-t]'); if (b) showTab(b.dataset.t); };

  // ---------- my letters ----------
  let letters = [], unread = 0;
  function badge() { document.querySelectorAll('[data-letters]').forEach(b => { b.hidden = !unread; b.textContent = unread > 9 ? '9+' : String(unread); }); }
  function loadLetters() {
    socket.emit('letters', {}, r => {
      if (!r || !r.ok) return;
      letters = r.items; unread = r.unread; badge();
      if (tab === 'mine') paintLetters();
    });
  }
  function letterEl(l) {
    const d = document.createElement('details'); d.className = 'letter' + (l.out ? ' out' : '') + (!l.out && !l.read ? ' unread' : '');
    const h = document.createElement('summary');
    const n = document.createElement('b'); n.textContent = l.out ? `To ${l.name || 'a stranger'}` : l.name;
    const p = document.createElement('span'); p.className = 'l-peek'; p.textContent = l.body;
    const t = document.createElement('small');
    t.textContent = l.out ? (l.waiting ? `Arrives ${new Date(l.openAt).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : l.looking ? 'Finding a reader' : l.read ? 'Read' : 'Delivered') : when(l.openAt);
    h.append(n, t, p);
    const paper = document.createElement('div'); paper.className = 'paper'; paper.dataset.paper = l.paper || 'cream';
    const b = document.createElement('p'); b.textContent = l.body;
    const s = document.createElement('small'); s.className = 'signed'; s.textContent = l.out ? '' : l.name;
    paper.append(b, s);
    const row = document.createElement('div'); row.className = 'l-row';
    const act = (label, cls, fn) => { const x = document.createElement('button'); x.type = 'button'; x.className = cls; x.textContent = label; x.onclick = fn; row.appendChild(x); };
    const gone = () => { letters = letters.filter(x => x !== l); paintLetters(); };
    if (!l.out) act('Write back', 'btn primary sm', () => compose({ kind: 'reply:' + l.id, name: l.name }));
    act('Delete', 'btn soft sm', () => { if (confirm('Delete this letter?')) socket.emit('letter-delete', { id: l.id }, gone); });
    if (!l.out) {
      act('Block', 'btn soft sm', () => { if (confirm(`Block ${l.name}? You won't meet or hear from each other again.`)) socket.emit('block', { letter: l.id }, r => { if (r && r.ok) { OC.toast('Blocked'); loadLetters(); } }); });
      act('Report', 'btn soft sm', () => { if (confirm('Report and block the writer? The founder will see this letter.')) socket.emit('letter-report', { id: l.id }, r => { if (r && r.ok) { OC.toast('Reported and blocked'); loadLetters(); } }); });
    }
    d.append(h, paper, row);
    d.ontoggle = () => {
      if (!d.open || l.out || l.read) return;
      l.read = true; unread = Math.max(0, unread - 1); badge(); d.classList.remove('unread');
      socket.emit('letter-read', { id: l.id });
    };
    return d;
  }
  function paintLetters() {
    $('letterList').replaceChildren(...letters.map(letterEl));
    $('letterEmpty').hidden = letters.length > 0;
  }
  socket.on('letter-new', l => {
    OC.toast(`A letter from ${l.name}`); OC.playSound('match'); OC.buzz([40, 60, 40]);
    if (OC.prefs.notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') { try { new Notification('A letter arrived', { body: `From ${l.name}`, icon: '/logo-192.png', tag: 'ochena-letter' }); } catch { /* not supported */ } }
    loadLetters();
  });
  socket.on('letters-changed', loadLetters);
  socket.on('session-new', () => setTimeout(loadLetters, 300));

  // ---------- people you met today ----------
  function loadMet() {
    socket.emit('met', {}, r => {
      const list = (r && r.people) || [];
      $('metEmpty').hidden = list.length > 0;
      $('metList').replaceChildren(...list.map(m => {
        const row = document.createElement('div'); row.className = 'met-row';
        const f = document.createElement('span'); f.className = 'face sm'; OC.setFace(f, m.avatar, m.gender);
        const n = document.createElement('span'); n.className = 'met-name';
        const b = document.createElement('b'); b.textContent = m.name;
        const s = document.createElement('small'); s.textContent = m.pub ? 'Online' : when(m.at);
        n.append(b, s);
        const w = document.createElement('button'); w.type = 'button'; w.className = 'btn primary sm'; w.textContent = 'Write'; w.onclick = () => compose({ kind: 'met:' + m.id, name: m.name });
        row.append(f, n);
        if (m.pub) { const c = document.createElement('button'); c.type = 'button'; c.className = 'btn soft sm'; c.textContent = 'Chat'; c.onclick = () => OC.askToChat({ pub: m.pub, avatar: m.avatar, gender: m.gender, status: 'free' }); row.append(c); }
        row.append(w);
        return row;
      }));
    });
  }
  // from the chat menu: the newest person on the list is the one you are talking to
  OC.writeToPartner = p => socket.emit('met', {}, r => { const m = r && r.people && r.people.find(x => x.name === p.name); if (m) compose({ kind: 'met:' + m.id, name: m.name }); else OC.toast('Try again in a moment'); });

  // ---------- writing ----------
  const sheet = $('chithiSheet');
  let to = 'everyone', person = null, paper = 'cream', clip = null; // clip: { blob, secs, url }
  const pick = (box, v) => $(box).querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v === v)));
  function paintCompose() {
    const open = to === 'everyone';
    pick('chTo', to); pick('chPaper', paper);
    $('chToPerson').hidden = !person; if (person) $('chToPerson').textContent = person.name;
    $('chPaperBox').dataset.paper = paper;
    $('chOpenOnly').hidden = $('chRec').hidden = !open; $('chWhenBox').hidden = open;
    $('chVoice').hidden = !open || !clip;
    $('chBody').maxLength = open ? 1000 : 2000;
    $('chBody').placeholder = to === 'person' ? `Dear ${person.name},` : 'Dear stranger,';
    $('chKeep').textContent = open ? 'Public for 7 days, then deleted.' : 'Only they can read it. Deleted after 30 days.';
    $('chSend').textContent = open ? 'Post' : 'Send';
    $('chName').disabled = !open || $('chAnon').checked;
    count();
  }
  const count = () => { $('chCount').textContent = `${$('chBody').value.length} / ${$('chBody').maxLength}`; };
  function compose(p) {
    person = p || null; to = p ? 'person' : 'everyone';
    $('chName').value = OC.myName() || ''; $('chError').textContent = '';
    paintCompose();
    sheet.classList.add('open');
    setTimeout(() => $('chBody').focus(), 250);
  }
  $('chithiWrite').onclick = $('chHomeWrite').onclick = () => compose();
  $('chTo').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { stopRec(false); to = b.dataset.v; paintCompose(); } };
  $('chPaper').onclick = e => { const b = e.target.closest('[data-v]'); if (b) { paper = b.dataset.v; paintCompose(); } };
  $('chAnon').onchange = paintCompose;
  $('chBody').addEventListener('input', count);
  const close = () => { stopRec(false); sheet.classList.remove('open'); };
  $('chCancel').onclick = close;
  sheet.addEventListener('click', e => { if (e.target === sheet) close(); });

  // speaking a chithi
  let rec = null, stream = null, tick = null, startedAt = 0, keep = false;
  function setClip(c) {
    if (clip) URL.revokeObjectURL(clip.url);
    clip = c; const box = $('chVoice'); box.replaceChildren();
    if (c) {
      const x = document.createElement('button'); x.type = 'button'; x.className = 'link-btn'; x.textContent = 'Remove'; x.onclick = () => { bar.stop(); setClip(null); };
      const bar = OC.voiceBar(c.url, c.secs); box.append(bar, x);
    }
    box.hidden = !c;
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

  function openAt() { // on their clock and yours: the writer's evening or morning
    const d = new Date();
    if ($('chWhen').value === 'night') { d.setHours(21, 0, 0, 0); if (d <= new Date()) d.setDate(d.getDate() + 1); return d.getTime(); }
    if ($('chWhen').value === 'morning') { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); return d.getTime(); }
    return null;
  }
  let sending = false;
  $('chithiForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    const body = $('chBody').value.trim(), open = to === 'everyone', anonymous = $('chAnon').checked, fail = t => { $('chError').textContent = t; };
    fail('');
    if (rec) return fail('Stop the recording first.');
    if (body.length < 3 && !(open && clip)) return fail('Write a little more first.');
    const contact = $('chContact').value.trim();
    if (open && /(\+?88)?01[3-9]\d{8}/.test((contact + body).replace(/[\s-]/g, '')) && !confirm('That looks like a phone number. Anyone can see it. Post anyway?')) return;
    sending = true; $('chSend').disabled = true;
    try {
      if (open) await OC.request('chithi-post', { body, contact, type: $('chType').value, name: $('chName').value.trim(), anonymous, paper, ...(clip ? { audio: await clip.blob.arrayBuffer(), mime: clip.blob.type, secs: clip.secs } : {}) });
      else await OC.request('letter-send', { to: to === 'stranger' ? 'stranger' : person.kind, body, anonymous, paper, openAt: openAt() });
      $('chBody').value = ''; $('chContact').value = ''; $('chWhen').value = 'now'; setClip(null);
      sheet.classList.remove('open');
      OC.toast(open ? 'Posted' : 'Sent');
      if (open) OC.chithiPosted(); else loadLetters();
    } catch (err) { fail(err.message); }
    sending = false; $('chSend').disabled = false;
  });

  const load = OC.loadChithi;
  OC.loadChithi = () => { load(); showTab(tab); if (on('chithi')) loadLetters(); };
})();
