// Chithi (open letters that last 7 days) and "Feeling down" (ask everyone online for someone to talk to).
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;

  // =====================================================================
  // Chithi
  // =====================================================================
  const TYPE_LABEL = { letter: 'Letter', friends: 'Looking for friends', confession: 'Confession', advice: 'Needs advice', thanks: 'Thank you' };
  let items = [];
  let filter = 'all';
  let loaded = false;

  const ago = t => {
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
  };
  const left = t => {
    const h = Math.max(0, (t - Date.now()) / 3600000);
    return h >= 1 ? `${Math.floor(h)} h left` : `${Math.max(1, Math.round(h * 60))} min left`;
  };

  function card(c) {
    const el = document.createElement('article');
    el.className = 'chithi-card ct-' + (c.mood || 'letter');
    el.dataset.id = c.id;
    const head = document.createElement('header');
    const who = document.createElement('b'); who.textContent = c.name || 'Anonymous';
    if (c.founder) { el.classList.add('by-founder'); }
    const type = document.createElement('span'); type.className = 'ch-type'; type.textContent = TYPE_LABEL[c.mood] || 'Letter';
    const when = document.createElement('small'); when.textContent = `${ago(c.at)} · ${left(c.expiresAt)}`;
    head.append(who);
    if (c.founder) { const fb = document.createElement('span'); fb.className = 'ch-founder'; fb.textContent = 'Founder'; head.appendChild(fb); }
    head.append(type, when);
    const body = document.createElement('p'); body.className = 'ch-body'; body.textContent = c.body;
    el.append(head, body);
    if (c.body.length > 280) {
      el.classList.add('long');
      const more = document.createElement('button'); more.type = 'button'; more.className = 'ch-more'; more.textContent = 'Read all';
      more.onclick = () => { el.classList.toggle('open'); more.textContent = el.classList.contains('open') ? 'Show less' : 'Read all'; };
      el.appendChild(more);
    }
    const foot = document.createElement('footer');
    if (c.contact) {
      const ct = document.createElement('span'); ct.className = 'ch-contact';
      const lbl = document.createElement('small'); lbl.textContent = 'Reach them:';
      const val = document.createElement('b'); val.textContent = c.contact;
      ct.append(lbl, val);
      const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'btn soft sm'; copy.textContent = 'Copy';
      copy.onclick = async () => {
        try { await navigator.clipboard.writeText(c.contact); OC.toast('Contact copied'); } catch { OC.toast(c.contact); }
      };
      foot.append(ct, copy);
      el.appendChild(foot);
    }
    // reactions
    const bar = document.createElement('div'); bar.className = 'ch-bar';
    const reacts = document.createElement('div'); reacts.className = 'ch-reacts';
    const mineR = new Set(c.myReacts || []);
    CH_REACTS.forEach(k => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ch-react'; b.dataset.k = k;
      b.setAttribute('aria-label', REACT_LABEL[k]); b.setAttribute('aria-pressed', String(mineR.has(k)));
      const n = (c.reacts && c.reacts[k]) || 0;
      b.innerHTML = `<span aria-hidden="true">${REACT_ICON[k]}</span><small>${n || ''}</small>`;
      b.onclick = () => socket.emit('chithi-react', { id: c.id, kind: k }, r => {
        if (!r || !r.ok) return;
        c.myReacts = r.myReacts; c.reacts = r.reacts; paintReacts(el, c);
      });
      reacts.appendChild(b);
    });
    // reply
    const replyBtn = document.createElement('button'); replyBtn.type = 'button'; replyBtn.className = 'ch-reply-btn';
    const nRep = (c.replies || []).length;
    replyBtn.textContent = nRep ? `Reply (${nRep})` : 'Reply';
    // more: delete your own, or report
    const more = document.createElement('button'); more.type = 'button'; more.className = 'ch-dots'; more.setAttribute('aria-label', 'More');
    more.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z"/></svg>';
    more.onclick = () => {
      if (c.mine) {
        if (!confirm('Delete your chithi?')) return;
        socket.emit('chithi-delete', { id: c.id }, r => { if (r && r.ok) OC.toast('Chithi deleted'); });
      } else {
        if (!confirm('Report this chithi? It is hidden after a few reports.')) return;
        socket.emit('chithi-report', { id: c.id }, r => OC.toast(r && r.ok ? 'Thanks. We\'ll take a look.' : 'Could not report. Try again.'));
      }
    };
    bar.append(reacts, replyBtn, more);
    el.appendChild(bar);
    // replies
    const thread = document.createElement('div'); thread.className = 'ch-thread'; thread.hidden = !openThreads.has(c.id);
    const list = document.createElement('div'); list.className = 'ch-replies';
    (c.replies || []).forEach(r => list.appendChild(replyRow(r)));
    const form = document.createElement('form'); form.className = 'ch-reply-form';
    const inp = document.createElement('input'); inp.className = 'field'; inp.maxLength = 300; inp.placeholder = 'Write a reply'; inp.setAttribute('aria-label', 'Reply');
    const send = document.createElement('button'); send.type = 'submit'; send.className = 'btn primary sm'; send.textContent = 'Send';
    form.append(inp, send);
    form.onsubmit = e => {
      e.preventDefault();
      const body = inp.value.trim(); if (!body) return;
      send.disabled = true;
      socket.emit('chithi-reply', { id: c.id, body }, r => {
        send.disabled = false;
        if (r && r.ok) inp.value = ''; else OC.toast((r && r.error) || 'Could not send.');
      });
    };
    thread.append(list, form);
    el.appendChild(thread);
    replyBtn.onclick = () => {
      thread.hidden = !thread.hidden;
      if (thread.hidden) openThreads.delete(c.id); else { openThreads.add(c.id); inp.focus(); }
    };
    return el;
  }
  const CH_REACTS = ['love', 'haha', 'hug', 'fire'];
  const REACT_ICON = { love: '\u2764\uFE0F', haha: '\u{1F602}', hug: '\u{1F917}', fire: '\u{1F525}' };
  const REACT_LABEL = { love: 'Love', haha: 'Haha', hug: 'Hug', fire: 'Fire' };
  const openThreads = new Set();
  function replyRow(r) {
    const d = document.createElement('div'); d.className = 'ch-reply' + (r.founder ? ' by-founder' : '');
    const n = document.createElement('b'); n.textContent = r.name || 'Anonymous';
    const t = document.createElement('span'); t.textContent = r.body;
    const w = document.createElement('small'); w.textContent = ago(r.at);
    d.append(n, t, w);
    return d;
  }
  function paintReacts(el, c) {
    const mine = new Set(c.myReacts || []);
    el.querySelectorAll('.ch-react').forEach(b => {
      const k = b.dataset.k;
      b.setAttribute('aria-pressed', String(mine.has(k)));
      b.querySelector('small').textContent = (c.reacts && c.reacts[k]) || '';
    });
  }

  // the newest few, on the home page
  function renderHome() {
    const row = $('chHomeRow');
    row.innerHTML = '';
    const show = items.slice(0, 8);
    $('chithiHome').classList.toggle('empty', !show.length);
    if (!show.length) {
      const e = document.createElement('p'); e.className = 'ch-home-empty'; e.textContent = 'No chithi yet. Be the first to write one.';
      row.appendChild(e); return;
    }
    show.forEach(c => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'ch-mini ct-' + (c.mood || 'letter') + (c.founder ? ' by-founder' : '');
      const h = document.createElement('span'); h.className = 'ch-mini-head';
      const n = document.createElement('b'); n.textContent = c.name || 'Anonymous';
      const t = document.createElement('small'); t.textContent = c.founder ? 'Founder' : (TYPE_LABEL[c.mood] || 'Letter');
      h.append(n, t);
      const body = document.createElement('span'); body.className = 'ch-mini-body'; body.textContent = c.body;
      const foot = document.createElement('small'); foot.className = 'ch-mini-foot'; foot.textContent = c.contact ? 'Left a contact · ' + ago(c.at) : ago(c.at);
      b.append(h, body, foot);
      b.onclick = () => OC.go('chithi');
      row.appendChild(b);
    });
  }
  $('chHomeWrite').onclick = () => $('chithiWrite').click();
  socket.on('connect', () => { if (!loaded) load(); });

  function render() {
    renderHome();
    const list = $('chithiList');
    list.innerHTML = '';
    const show = items.filter(c => filter === 'all' || c.mood === filter);
    show.forEach(c => list.appendChild(card(c)));
    $('chithiEmpty').hidden = show.length > 0;
    $('chithiEmpty').textContent = items.length ? 'Nothing in this section right now.' : 'No chithi here yet. Write the first one.';
  }
  function load() {
    socket.emit('chithi-list', null, r => { items = (r && r.items) || []; loaded = true; render(); });
  }
  OC.loadChithi = load;
  socket.on('chithi-new', c => {
    if (!loaded) return;
    items = [c, ...items.filter(x => x.id !== c.id)];
    render();
  });
  socket.on('chithi-social', ({ id, reacts }) => {
    const c = items.find(x => x.id === id); if (!c) return;
    c.reacts = reacts;
    const el = document.querySelector(`.chithi-card[data-id="${id}"]`); if (el) paintReacts(el, c);
  });
  socket.on('chithi-replied', ({ id, reply }) => {
    const c = items.find(x => x.id === id); if (!c) return;
    c.replies = [...(c.replies || []), reply];
    const el = document.querySelector(`.chithi-card[data-id="${id}"]`); if (!el) return;
    el.querySelector('.ch-replies').appendChild(replyRow(reply));
    el.querySelector('.ch-reply-btn').textContent = `Reply (${c.replies.length})`;
  });
  socket.on('chithi-gone', ({ id }) => {
    items = items.filter(x => x.id !== id);
    render();
  });
  // drop the ones that ran out while the page is open
  setInterval(() => {
    const n = items.length; items = items.filter(c => c.expiresAt > Date.now());
    if ($('chithi').classList.contains('active')) render(); else if (items.length !== n) render();
  }, 60000);

  $('chithiFilter').querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      filter = b.dataset.v;
      $('chithiFilter').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $('chFilterNow').textContent = b.textContent; $('chFilterFold').open = false;
      render();
    };
  });

  // writing one
  const sheet = $('chithiSheet');
  $('chithiWrite').onclick = () => {
    $('chName').value = OC.myName() || '';
    $('chError').textContent = '';
    sheet.classList.add('open');
    setTimeout(() => $('chBody').focus(), 250);
  };
  const close = () => sheet.classList.remove('open');
  $('chCancel').onclick = close;
  sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
  $('chBody').addEventListener('input', () => { $('chCount').textContent = `${$('chBody').value.length} / 1000`; });
  $('chAnon').onchange = () => { $('chName').disabled = $('chAnon').checked; };
  $('chithiForm').addEventListener('submit', e => {
    e.preventDefault();
    const body = $('chBody').value.trim();
    if (body.length < 3) { $('chError').textContent = 'Write a little more first.'; return; }
    const contact = $('chContact').value.trim();
    if (/(\+?88)?01[3-9]\d{8}/.test(contact.replace(/[\s-]/g, '')) && !confirm('That looks like a phone number. Anyone can see it. Post anyway?')) return;
    socket.timeout(8000).emit('chithi-post', {
      body, contact, type: $('chType').value, name: $('chName').value.trim(), anonymous: $('chAnon').checked,
    }, (err, r) => {
      if (err || !r) { $('chError').textContent = 'Could not post. Check your connection.'; return; }
      if (!r.ok) { $('chError').textContent = r.error; return; }
      $('chBody').value = ''; $('chContact').value = ''; $('chCount').textContent = '0 / 1000';
      close();
      OC.toast('Chithi posted. It stays up for 7 days.');
      if (!loaded) load();
    });
  });

  // =====================================================================
  // Feeling down
  // =====================================================================
  let level = null;
  let waitingId = null;
  OC.sosWaiting = () => !!waitingId;

  $('feelList').querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      level = b.dataset.level;
      $('feelList').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === b)));
      $('crisisBox').hidden = level !== 'urgent';
      $('sosGo').disabled = !!waitingId;
      $('sosError').textContent = '';
    };
  });
  function setWaiting(id, reached) {
    waitingId = id;
    $('sosWait').hidden = !id;
    $('sosGo').hidden = !!id;
    $('feelList').classList.toggle('locked', !!id);
    if (id) {
      $('sosWaitTitle').textContent = reached ? `We've asked ${reached} ${reached === 1 ? 'person' : 'people'} online` : 'We\'re asking everyone who comes online';
      $('sosWaitSub').textContent = 'Stay on this screen. When someone answers, the chat opens by itself.';
    }
  }
  $('sosGo').onclick = () => {
    if (!level) return;
    if (!OC.ensureReady()) return;
    if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
    if (OC.chatState() !== 'idle') OC.leaveStranger();
    $('sosError').textContent = '';
    $('sosGo').disabled = true;
    socket.timeout(8000).emit('sos', { level, prefs: OC.findPayload() }, (err, r) => {
      $('sosGo').disabled = false;
      if (err || !r) { $('sosError').textContent = 'Could not reach Ochena. Check your connection.'; return; }
      if (!r.ok) { $('sosError').textContent = r.error; return; }
      OC.keepAlive(true);
      setWaiting(r.id, r.reached);
    });
  };
  $('sosCancel').onclick = () => { socket.emit('sos-cancel'); setWaiting(null); OC.keepAlive(false); };
  socket.on('sos-expired', () => {
    if (!waitingId) return;
    setWaiting(null);
    $('sosError').textContent = 'No one answered yet. You can ask again, or call one of the numbers above.';
    $('crisisBox').hidden = false;
  });
  // the server matched us: the chat screen takes over
  OC.sosMatched = support => { if (support && support.role === 'asked') setWaiting(null); };

  // Someone else needs to talk: show a banner to everyone online
  const alerts = new Map(); // id -> { level, at }
  let shown = null;
  const ALERT_TEXT = {
    urgent: ['Someone needs to talk right now', 'They said they may be thinking about suicide. Can you listen?'],
    depressed: ['Someone is feeling very down', 'They need someone to talk to right now.'],
    lonely: ['Someone is feeling lonely', 'They would like someone to talk to.'],
  };
  function showNext() {
    const box = $('sosAlert');
    const next = [...alerts.entries()].sort((a, b) => (b[1].level === 'urgent') - (a[1].level === 'urgent') || a[1].at - b[1].at)[0];
    if (!next) { box.hidden = true; shown = null; return; }
    const [id, a] = next;
    shown = id;
    const [title, sub] = ALERT_TEXT[a.level] || ALERT_TEXT.lonely;
    $('sosAlertTitle').textContent = title;
    $('sosAlertSub').textContent = OC.chatState() === 'chatting' ? `${sub} Answering ends your current chat.` : sub;
    box.dataset.level = a.level;
    box.hidden = false;
  }
  socket.on('sos-alert', a => {
    if (waitingId) return; // they asked for help themselves
    alerts.set(a.id, { level: a.level, at: a.at });
    showNext();
    OC.buzz(a.level === 'urgent' ? [80, 60, 80, 60, 80] : [60, 40, 60]);
    OC.playSound('match');
    const p = OC.prefs;
    if (p.notify && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        const n = new Notification('Ochena: ' + (ALERT_TEXT[a.level] || ALERT_TEXT.lonely)[0], { body: 'Tap to open Ochena if you can listen.', icon: '/logo-192.png', tag: 'ochena-sos' });
        n.onclick = () => { window.focus(); n.close(); };
      } catch { /* not supported */ }
    }
  });
  socket.on('sos-closed', ({ id }) => { alerts.delete(id); if (shown === id) showNext(); });
  socket.on('connect', () => {
    socket.emit('sos-open', null, r => { if (!r || waitingId) return; (r.alerts || []).forEach(a => alerts.set(a.id, a)); showNext(); });
  });
  $('sosLater').onclick = () => { if (shown) alerts.delete(shown); showNext(); };
  $('sosHelp').onclick = () => {
    if (!shown) return;
    if (!OC.ensureReady()) return;
    const id = shown;
    if (OC.inCall()) { OC.toast('End your call first'); return; }
    if (OC.inRoom && OC.inRoom()) OC.leaveRoom();
    $('sosHelp').disabled = true;
    socket.timeout(8000).emit('sos-answer', { id, prefs: OC.findPayload() }, (err, r) => {
      $('sosHelp').disabled = false;
      alerts.delete(id); showNext();
      if (err || !r) { OC.toast('Could not connect. Check your connection.'); return; }
      if (!r.ok) OC.toast(r.error);
    });
  };
})();
