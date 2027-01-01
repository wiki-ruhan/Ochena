// Chithi (open letters that last 7 days) and "Feeling down" (ask everyone online for someone to talk to).
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;

  // =====================================================================
  // Chithi
  // =====================================================================
  // the wall can show one kind of letter: what it is about, spoken ones, or the ones you saved
  const SHOW = [['all', 'All'], ...Object.entries(CHITHI.FEELS).map(([k, f]) => [k, f.name]), ['voice', 'Spoken'], ['saved', 'Saved']];
  let items = [];
  let filter = 'all', sort = 'new', campus = '';
  let saved = []; // whole letters, kept on this device only
  try { saved = JSON.parse(localStorage.getItem('ochena.saved') || '[]'); } catch { /* none */ }
  const keepSaved = () => { try { localStorage.setItem('ochena.saved', JSON.stringify(saved.slice(0, 100))); } catch { /* full or private */ } };
  const ICON = {
    save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.600 6.800 7.800l1.400 1.400L11 6.400V15h2V6.400l2.800 2.800 1.400-1.400L12 2.600ZM5 12h2v7h10v-7h2v9H5v-9Z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
  };
  // a spoken chithi: play, and see how far along it is
  let playing = null;
  function voiceBar(src, secs) {
    const box = document.createElement('div'); box.className = 'ch-voice';
    const b = document.createElement('button'); b.type = 'button'; b.innerHTML = ICON.play; b.setAttribute('aria-label', 'Play');
    const line = document.createElement('span'); line.className = 'ch-wave';
    for (let i = 0; i < 28; i++) { const x = document.createElement('i'); x.style.height = 22 + Math.round(Math.abs(Math.sin(i * 2.3 + secs) * Math.cos(i * .7)) * 78) + '%'; line.appendChild(x); }
    const t = document.createElement('small'); const fmt = n => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`; t.textContent = fmt(secs);
    let a = null;
    const paint = () => { const k = a ? a.currentTime / secs : 0; [...line.children].forEach((x, i) => x.classList.toggle('on', i / 28 < k)); if (a) t.textContent = fmt(a.paused && !a.currentTime ? secs : a.currentTime); };
    b.onclick = () => {
      if (!a) {
        a = new Audio(src);
        a.ontimeupdate = paint;
        a.onplay = () => { b.innerHTML = ICON.pause; b.setAttribute('aria-label', 'Pause'); };
        a.onpause = () => { b.innerHTML = ICON.play; b.setAttribute('aria-label', 'Play'); };
        a.onended = () => { a.currentTime = 0; paint(); };
        a.onerror = () => OC.toast('This recording could not be played');
      }
      if (a.paused) { if (playing && playing !== a) playing.pause(); playing = a; a.play().catch(() => {}); } else a.pause();
    };
    box.append(b, line, t);
    box.stop = () => { if (a) a.pause(); };
    return box;
  }
  OC.voiceBar = voiceBar;
  let loaded = false;

  function card(c) {
    const el = document.createElement('article');
    el.className = 'chithi-card';
    el.dataset.id = c.id;
    CHITHI.dress(el, c);
    el.innerHTML = CHITHI.artTop(c.paper) + (c.stamp ? `<span class="cp-stamp">${CHITHI.stamp(c.stamp)}</span>` : '');
    const head = document.createElement('header');
    if (c.founder || c.vip) { // the founder and VIPs can sign; everyone else stays unknown
      el.classList.add('by-founder');
      const who = document.createElement('b'), fb = document.createElement('span'); who.textContent = c.name; fb.className = 'ch-founder'; fb.textContent = c.vip || 'Founder';
      head.append(who, fb);
    }
    const about = [c.feel && CHITHI.FEELS[c.feel].name, c.campus].filter(Boolean);
    for (const t of about) { const x = document.createElement('span'); x.className = 'ch-type'; x.textContent = t; head.appendChild(x); }
    const body = document.createElement('div'); body.className = 'cp-body';
    if (head.children.length) body.appendChild(head);
    if (c.dear) { const d = document.createElement('p'); d.className = 'cp-dear'; d.textContent = `Dear ${c.dear},`; body.appendChild(d); }
    if (c.ask) { const q = document.createElement('blockquote'); q.className = 'cp-ask'; const s = document.createElement('small'); s.textContent = 'Someone wrote'; q.append(s, c.ask); body.appendChild(q); }
    if (c.voice) body.append(voiceBar('/api/chithi-audio/' + c.id, c.voice));
    if (c.body) { const t = document.createElement('p'); t.className = 'cp-text ch-body'; t.textContent = c.body; body.appendChild(t); }
    if (c.body.length > 280) {
      el.classList.add('long');
      const more = document.createElement('button'); more.type = 'button'; more.className = 'ch-more'; more.textContent = 'Read all';
      more.onclick = () => { el.classList.toggle('open'); more.textContent = el.classList.contains('open') ? 'Show less' : 'Read all'; };
      body.appendChild(more);
    }
    if (c.contact) {
      const foot = document.createElement('footer'), ct = document.createElement('span'); ct.className = 'ch-contact'; ct.textContent = c.contact;
      const copy = document.createElement('button'); copy.type = 'button'; copy.className = 'btn soft sm'; copy.textContent = 'Copy';
      copy.onclick = async () => { try { await navigator.clipboard.writeText(c.contact); OC.toast('Copied'); } catch { OC.toast(c.contact); } };
      foot.append(ct, copy); body.appendChild(foot);
    }
    el.appendChild(body);
    el.insertAdjacentHTML('beforeend', CHITHI.artBottom(c.paper));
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
    const canDelete = c.mine || (OC.account && OC.account.founder);
    more.onclick = () => OC.actions(canDelete ? 'This chithi' : 'Report this chithi?', [canDelete
      ? { label: c.mine ? 'Delete' : 'Take down', danger: true, run: () => socket.emit('chithi-delete', { id: c.id }, r => { if (r && r.ok) OC.toast('Deleted'); }) }
      : { label: 'Report', danger: true, run: () => socket.emit('chithi-report', { id: c.id }, () => { OC.toast('Reported'); items = items.filter(x => x !== c); render(); }) }]);
    const tool = (kind, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'ch-dots ch-' + kind; b.setAttribute('aria-label', label); b.innerHTML = ICON[kind]; b.onclick = () => fn(b); return b; };
    const saveBtn = tool('save', 'Save', b => {
      const has = saved.some(x => x.id === c.id);
      saved = has ? saved.filter(x => x.id !== c.id) : [{ ...c, replies: [], myReacts: [] }, ...saved];
      keepSaved(); b.setAttribute('aria-pressed', String(!has)); OC.toast(has ? 'Removed' : 'Saved on this device');
      if (filter === 'saved') render();
    });
    saveBtn.setAttribute('aria-pressed', String(saved.some(x => x.id === c.id)));
    const shareBtn = tool('share', 'Share', () => {
      const url = `${location.origin}/?chithi=${c.id}`;
      OC.actions('Share', [
        { label: 'Send the link', run: async () => {
          if (navigator.share) { try { await navigator.share({ title: 'An Ochenaa Chithi', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
          try { await navigator.clipboard.writeText(url); OC.toast('Link copied'); } catch { OC.toast(url); }
        } },
        ...(c.body ? [{ label: 'Save as a picture', run: () => OC.sharePicture(c.ask ? CHITHI.card({ ...(CHITHI.CARDS.find(x => x.paper === c.paper) || CHITHI.CARDS[0]), ask: c.ask, say: c.body, sayPen: c.pen, by: '' }, 'ochenaa.com', 'story') : CHITHI.picture(c), 'Ochenaa Chithi') }] : []),
      ]);
    });
    bar.append(reacts, replyBtn, saveBtn, shareBtn, more);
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
    d.append(n, t);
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

  const love = c => Object.values(c.reacts || {}).reduce((a, b) => a + b, 0) + (c.replies || []).length;
  // home: the most loved chithi on the big card, the newest few under it
  function renderHome() {
    const lead = items.filter(c => c.body && c.body.length > 10).sort((a, b) => love(b) - love(a) || b.at - a.at)[0];
    const door = $('doorLetter');
    door.replaceChildren(CHITHI.letterEl(lead || { paper: 'ochena', pen: 'ink', body: 'Some things are easier to write to someone who has never met you.' }, { clamp: true }));
    door.classList.toggle('has-love', !!(lead && lead.reacts && lead.reacts.love));
    door.classList.toggle('by-founder', !!lead && !!(lead.founder || lead.vip));
    door.onclick = () => (lead ? openOne(lead.id) : OC.go('chithi'));
    const n = lead ? (lead.reacts && lead.reacts.love) || 0 : 0;
    if (n) { const h = document.createElement('span'); h.className = 'door-love'; h.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${CHITHI.FEELS.love.mark}</svg>`; h.append(String(n)); door.appendChild(h); }
    const show = items.filter(c => c !== lead).slice(0, 8);
    $('chithiHome').hidden = !show.length;
    $('chHomeRow').replaceChildren(...show.map(c => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ch-mini' + (c.founder || c.vip ? ' by-founder' : '');
      CHITHI.dress(b, c);
      const t = document.createElement('span'); t.className = 'ch-mini-body'; t.textContent = (c.dear ? `Dear ${c.dear}, ` : '') + (c.body || `Spoken, ${c.voice} s`);
      const f = document.createElement('small'); f.textContent = c.feel ? CHITHI.FEELS[c.feel].name : '';
      b.append(t, f);
      b.onclick = () => openOne(c.id);
      return b;
    }));
  }
  // open the page at one letter (from the home page, or a shared link)
  let wanted = new URLSearchParams(location.search).get('chithi');
  if (wanted && !/^[a-f0-9]{12}$/.test(wanted)) wanted = null;
  function openOne(id) { wanted = id; filter = 'all'; campus = $('wallCampus').value = ''; paintFilter(); OC.go('chithi'); OC.chithiTab('wall'); }
  OC.seeChithi = openOne; // go to one letter on the wall
  OC.wallFor = c => { filter = 'all'; paintFilter(); if (![...$('wallCampus').options].some(o => o.value === c)) $('wallCampus').add(new Option(c, c)); campus = $('wallCampus').value = c; OC.chithiTab('wall'); render(); };
  let lit = null; // stays marked when the list is drawn again
  function showWanted() {
    if (!wanted || !$('chithi').classList.contains('active')) return;
    const el = document.querySelector(`.chithi-card[data-id="${wanted}"]`), id = wanted;
    wanted = null; history.replaceState(null, '', '/');
    if (!el) { if (!items.some(x => x.id === id)) OC.toast('That chithi is gone. They last 7 days.'); return; }
    lit = id; el.scrollIntoView({ block: 'center' }); el.classList.add('found'); setTimeout(() => { lit = null; document.querySelectorAll('.chithi-card.found').forEach(x => x.classList.remove('found')); }, 2200);
  }
  if (wanted) setTimeout(() => { OC.go('chithi'); OC.chithiTab('wall'); }, 60);
  socket.on('connect', () => { if (!loaded) load(); });

  function render() {
    renderHome();
    const list = $('chithiList');
    list.innerHTML = '';
    const show = filter === 'saved' ? saved.map(x => items.find(c => c.id === x.id) || x) : items.filter(c => (filter === 'all' || (filter === 'voice' ? c.voice : c.feel === filter)) && (!campus || (c.campus || '').toLowerCase() === campus.toLowerCase()));
    if (sort === 'loved' && filter !== 'saved') show.sort((a, b) => love(b) - love(a) || b.at - a.at);
    show.forEach(c => { const x = list.appendChild(card(c)); if (c.id === lit) { x.classList.add('found'); x.scrollIntoView({ block: 'center' }); } });
    $('chithiEmpty').hidden = show.length > 0;
    $('chithiEmpty').textContent = items.length ? 'Nothing here right now.' : 'No chithi here yet.';
  }
  function load() {
    socket.emit('chithi-list', null, r => { items = (r && r.items) || []; loaded = true; render(); showWanted(); });
  }
  OC.loadChithi = load;
  socket.on('chithi-new', c => {
    if (!loaded) return;
    items = [c, ...items.filter(x => x.id !== c.id)];
    render();
  });
  socket.on('chithi-social', ({ id, reacts }) => {
    const c = items.find(x => x.id === id); if (!c) return;
    c.reacts = reacts; renderHome();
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

  $('chithiFilter').replaceChildren(...SHOW.map(([v, name]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.textContent = name; return b; }));
  function paintFilter() { $('chithiFilter').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === filter))); }
  paintFilter();
  $('chithiFilter').onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; filter = b.dataset.v; paintFilter(); render(); };
  $('wallCampus').onchange = () => { campus = $('wallCampus').value; render(); };
  $('chSort').onclick = e => { const b = e.target.closest('button[data-v]'); if (!b) return; sort = b.dataset.v; $('chSort').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); };

  OC.chithiPosted = () => { if (!loaded) load(); };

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
      if (err || !r) { $('sosError').textContent = 'Could not reach Ochenaa. Check your connection.'; return; }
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
        const n = new Notification('Ochenaa: ' + (ALERT_TEXT[a.level] || ALERT_TEXT.lonely)[0], { body: 'Tap to open Ochenaa if you can listen.', icon: '/logo-192.png', tag: 'ochena-sos' });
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
