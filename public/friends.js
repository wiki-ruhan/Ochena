// Friends and saved chats. Only people with accounts can be friends; their messages are
// stored on the server so the conversation is still there next time.
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;

  let friends = [];
  let openWith = null;        // friend object of the open chat
  const unread = new Map();   // friend id -> count
  let oldest = null, typingTimer = null, typingSent = false, theirTypingTimer = null;
  // Categories you give your friends (only you see them)
  const LABELS = { bestfriend: 'Best friend', bestie: 'Bestie', liked: 'Liked', friend: 'Friend', meet: 'Meet match' };
  const ORDER = { bestfriend: 0, bestie: 1, meet: 2, liked: 3, friend: 4 };
  let filter = 'all';
  document.querySelectorAll('#friendFilters [data-f]').forEach(b => {
    b.onclick = () => {
      filter = b.dataset.f;
      document.querySelectorAll('#friendFilters [data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      renderList();
    };
  });

  function badge() {
    const total = [...unread.values()].reduce((a, b) => a + b, 0);
    document.querySelectorAll('[data-badge]').forEach(b => { b.hidden = !total; b.textContent = total > 9 ? '9+' : String(total); });
  }

  // ---------- list ----------
  function openFriends() {
    OC.showScreen($('friends'));
    if (!OC.account) { renderGuest(); return; }
    load();
  }
  function load(cb) {
    socket.emit('friends-list', null, r => { friends = (r && r.friends) || []; renderList(); if (cb) cb(); });
  }
  function renderGuest() {
    const box = $('friendList');
    box.innerHTML = '';
    const e = document.createElement('div');
    e.className = 'empty';
    e.innerHTML = '<b>Friends need an account</b><span>Create a free account, then add people you enjoy talking to. Your chats with friends are saved.</span>';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'btn primary'; btn.textContent = 'Create an account';
    btn.onclick = () => { OC.showScreen($('home')); const t = document.querySelector('[data-tab="signup"]'); if (t) t.click(); };
    e.appendChild(btn);
    box.appendChild(e);
  }
  function renderList() {
    const box = $('friendList');
    box.innerHTML = '';
    $('friendFilters').hidden = !friends.length;
    document.querySelectorAll('#friendFilters [data-f]').forEach(b => {
      const n = b.dataset.f === 'all' ? friends.length : friends.filter(f => (f.label || 'friend') === b.dataset.f).length;
      b.dataset.n = n;
      b.textContent = `${b.dataset.f === 'all' ? 'All' : LABELS[b.dataset.f]} ${n}`;
    });
    const shown = friends.filter(f => filter === 'all' || (f.label || 'friend') === filter)
      .sort((a, b) => (b.online - a.online) || (ORDER[a.label || 'friend'] - ORDER[b.label || 'friend']));
    if (friends.length && !shown.length) {
      const e = document.createElement('div');
      e.className = 'empty';
      e.innerHTML = `<b>No one in ${LABELS[filter]} yet</b><span>Open a chat with a friend and choose a category at the top.</span>`;
      box.appendChild(e);
      return;
    }
    if (!friends.length) {
      const e = document.createElement('div');
      e.className = 'empty';
      e.innerHTML = '<b>No friends yet</b><span>When you meet someone you like, tap the heart next to their name. If they send one back, you become friends. Both of you need an account.</span>';
      box.appendChild(e);
      return;
    }
    shown.forEach(f => {
      const row = document.createElement('button');
      row.type = 'button'; row.className = 'friend-row';
      const face = document.createElement('span'); face.className = 'face sm';
      OC.setFace(face, f.avatar, f.gender);
      const dot = document.createElement('i'); dot.className = 'presence' + (f.online ? ' on' : '');
      const fw = document.createElement('span'); fw.className = 'friend-face'; fw.append(face, dot);
      const info = document.createElement('span'); info.className = 'friend-info';
      const name = document.createElement('b'); name.textContent = f.username;
      const lab = f.label || 'friend';
      if (lab !== 'friend') { const c = document.createElement('span'); c.className = 'flabel ' + lab; c.textContent = LABELS[lab]; name.appendChild(c); }
      const last = document.createElement('small'); last.textContent = f.lastBody ? f.lastBody : (f.online ? 'Online now' : 'Say hello');
      info.append(name, last);
      row.append(fw, info);
      const n = unread.get(f.id);
      if (n) { const u = document.createElement('span'); u.className = 'unread'; u.textContent = String(n); row.appendChild(u); }
      row.onclick = () => openChat(f);
      box.appendChild(row);
    });
  }
  socket.on('friend-status', ({ id, online }) => {
    const f = friends.find(x => x.id === id);
    if (f) f.online = online;
    if ($('friends').classList.contains('active')) renderList();
    if (openWith && openWith.id === id) { openWith.online = online; renderHead(); }
  });
  socket.on('friend-added', ({ friend }) => {
    OC.toast(`You and ${friend.username} are now friends`);
    if (OC.account) load();
  });
  socket.on('friend-removed', ({ id }) => {
    friends = friends.filter(f => f.id !== id);
    unread.delete(id); badge();
    if (openWith && openWith.id === id) { openWith = null; OC.toast('This friendship was removed'); openFriends(); }
    else if ($('friends').classList.contains('active')) renderList();
  });
  socket.on('connect', () => { if (OC.account) setTimeout(() => load(), 300); });

  // ---------- one saved chat ----------
  function renderHead() {
    if (!openWith) return;
    OC.setFace($('dmFace'), openWith.avatar, openWith.gender);
    $('dmName').textContent = openWith.username;
    $('dmStatus').textContent = openWith.online ? 'Online' : 'Offline';
    $('dmStatus').className = 'tag' + (openWith.online ? ' hot' : '');
    $('dmTypingText').textContent = `${openWith.username} is typing…`;
    $('dmLabel').value = openWith.label || 'friend';
  }
  // Export the whole saved conversation as one long picture
  $('dmExport').onclick = () => {
    if (!openWith) return;
    const f = openWith, all = [];
    const btn = $('dmExport'); btn.disabled = true; btn.textContent = 'Saving…';
    const done = () => { btn.disabled = false; btn.textContent = 'Export'; };
    const page = before => socket.emit('dm-history', { with: f.id, before }, r => {
      const msgs = (r && r.messages) || [];
      all.unshift(...msgs);
      if (msgs.length === 50 && all.length < 5000) { page(msgs[0].at); return; }
      if (!all.length) { OC.toast('Nothing to export yet'); done(); return; }
      const items = all.map(m => { const me = m.from === myId(); return { who: me ? 'me' : 'them', name: me ? 'You' : f.username, text: m.body, time: timeOf(m.at), quote: '' }; });
      OC.saveChatImage(items, `Ochena chat with ${f.username}`, `Ochena chat with ${OC.safeName(f.username)} ${new Date().toISOString().slice(0, 10)}`)
        .then(r => { if (r !== 'cancelled') OC.toast(r === 'shared' ? `Picture of ${all.length} messages ready` : `Saved ${all.length} messages as a picture`); })
        .catch(() => OC.toast('Could not make the picture'))
        .finally(done);
    });
    page(null);
  };
  $('dmLabel').onchange = () => {
    if (!openWith) return;
    const label = $('dmLabel').value, f = openWith;
    socket.emit('friend-label', { id: f.id, label }, r => {
      if (r && r.ok) { f.label = label; const g = friends.find(x => x.id === f.id); if (g) g.label = label; OC.toast(`${f.username} is now in ${LABELS[label]}`); }
      else { OC.toast('Could not change the category'); $('dmLabel').value = f.label || 'friend'; }
    });
  };
  function openChat(f) {
    openWith = f;
    unread.delete(f.id); badge();
    OC.showScreen($('dm'));
    renderHead();
    const box = $('dmMessages');
    box.innerHTML = '<div class="msg sys">Loading…</div>';
    oldest = null;
    socket.emit('dm-history', { with: f.id }, r => {
      box.innerHTML = '';
      const msgs = (r && r.messages) || [];
      if (msgs.length === 50) addLoadMore();
      const note = document.createElement('div');
      note.className = 'msg sys';
      note.textContent = `Your chat with ${f.username} is saved. Unsend any message to delete it for both of you.`;
      box.appendChild(note);
      msgs.forEach(m => box.appendChild(bubble(m)));
      if (msgs.length) oldest = msgs[0].at;
      box.scrollTop = box.scrollHeight;
      $('dmInput').focus({ preventScroll: true });
    });
  }
  function addLoadMore() {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'load-more'; b.textContent = 'Show earlier messages';
    b.onclick = () => {
      socket.emit('dm-history', { with: openWith.id, before: oldest }, r => {
        const msgs = (r && r.messages) || [];
        const box = $('dmMessages');
        const anchor = b.nextSibling;
        const h = box.scrollHeight;
        msgs.forEach(m => box.insertBefore(bubble(m), anchor));
        if (msgs.length) oldest = msgs[0].at;
        if (msgs.length < 50) b.remove();
        box.scrollTop = box.scrollHeight - h;
      });
    };
    $('dmMessages').appendChild(b);
  }
  const timeOf = at => { try { return new Date(at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
  function bubble(m) {
    const mine = OC.account && m.from === myId();
    const d = document.createElement('div');
    d.className = 'msg ' + (mine ? 'me mine' : 'them');
    d.dataset.id = m.id;
    const body = document.createElement('span');
    if (typeof m.body === 'string' && m.body.startsWith('[[meet]]')) {
      // a "Let's meet" proposal from Ochena Meet
      let x = {}; try { x = JSON.parse(m.body.slice(8)); } catch { /* shown as text below */ }
      const KIND = { coffee: 'Coffee', food: 'Food', walk: 'A walk', event: 'An event', call: 'Video call first' };
      d.classList.add('meet-proposal');
      const t = document.createElement('b'); t.textContent = mine ? "You suggested meeting" : "Let's meet?";
      const w = document.createElement('span'); w.className = 'mp-line'; w.textContent = `${KIND[x.kind] || 'Meet'} · ${x.when || ''}`;
      const pl = document.createElement('span'); pl.className = 'mp-line'; pl.textContent = x.place || '';
      body.append(t, w, pl);
      if (x.note) { const n = document.createElement('span'); n.className = 'mp-note'; n.textContent = x.note; body.appendChild(n); }
      const tip = document.createElement('small'); tip.className = 'mp-tip'; tip.textContent = 'Meet in public and tell a friend where you are going.';
      body.appendChild(tip);
      if (!mine) {
        const row = document.createElement('span'); row.className = 'mp-actions';
        const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn primary sm'; yes.textContent = 'Sounds good';
        const other = document.createElement('button'); other.type = 'button'; other.className = 'btn soft sm'; other.textContent = 'Suggest another';
        yes.onclick = () => { $('dmInput').value = `Sounds good! See you at ${x.place}, ${x.when}.`; $('dmComposer').requestSubmit(); };
        other.onclick = () => { if (OC.openPropose && openWith) OC.openPropose(openWith.id); };
        row.append(yes, other); body.appendChild(row);
      }
    } else OC.renderRichText(body, m.body);
    const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = timeOf(m.at);
    d.append(body, meta);
    if (mine) {
      d.tabIndex = 0;
      d.addEventListener('click', ev => {
        if (ev.target.closest('a')) return;
        const open = d.nextSibling && d.nextSibling.classList && d.nextSibling.classList.contains('msg-actions');
        $('dmMessages').querySelectorAll('.msg-actions').forEach(x => x.remove());
        if (open) return;
        const bar = document.createElement('div'); bar.className = 'msg-actions open';
        const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Unsend';
        b.onclick = e2 => { e2.stopPropagation(); socket.emit('dm-unsend', { id: m.id }); bar.remove(); };
        bar.appendChild(b); d.after(bar);
      });
    }
    return d;
  }
  const myId = () => (OC.account ? OC.account.id : null);

  $('dmComposer').addEventListener('submit', e => {
    e.preventDefault();
    const v = $('dmInput').value.trim();
    if (!v || !openWith) return;
    const id = OC.genId();
    const to = openWith.id;
    const temp = bubble({ id, from: -1, body: v, at: new Date().toISOString() });
    temp.classList.add('me', 'sending'); temp.classList.remove('them');
    $('dmMessages').appendChild(temp);
    $('dmMessages').scrollTop = $('dmMessages').scrollHeight;
    $('dmInput').value = '';
    sendTyping(false);
    socket.timeout(15000).emit('dm-send', { to, id, text: v }, (err, r) => {
      if (!err && r && r.ok) {
        const real = bubble(r.msg);
        temp.replaceWith(real);
        const f = friends.find(x => x.id === to); if (f) f.lastBody = v;
        return;
      }
      temp.classList.add('failed');
      temp.querySelector('.meta').textContent = r && r.reason === 'slow-down' ? 'Not sent: slow down a little' : 'Not sent';
    });
  });
  socket.on('dm', ({ msg }) => {
    const otherId = msg.from === myId() ? msg.to : msg.from;
    const f = friends.find(x => x.id === otherId);
    if (f) f.lastBody = msg.body;
    if (openWith && (msg.from === openWith.id || msg.to === openWith.id) && $('dm').classList.contains('active')) {
      $('dmMessages').appendChild(bubble(msg));
      $('dmMessages').scrollTop = $('dmMessages').scrollHeight;
      showTheirTyping(false);
    } else if (msg.from === otherId) {
      unread.set(otherId, (unread.get(otherId) || 0) + 1); badge();
      if (f) OC.toast(`New message from ${f.username}`);
      if ($('friends').classList.contains('active')) renderList();
    }
  });
  socket.on('dm-deleted', ({ id }) => {
    const el = $('dmMessages').querySelector(`[data-id="${id}"]`);
    if (el) {
      const n = document.createElement('div');
      n.className = 'msg sys unsent'; n.textContent = 'Message unsent.';
      el.replaceWith(n);
    }
  });

  function sendTyping(on) { if (openWith && on !== typingSent) { typingSent = on; socket.emit('dm-typing', { to: openWith.id, on }); } }
  $('dmInput').addEventListener('input', () => {
    sendTyping(!!$('dmInput').value);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => sendTyping(false), 2500);
  });
  function showTheirTyping(on) { $('dmTyping').classList.toggle('on', !!on); }
  socket.on('dm-typing', ({ from, on }) => {
    if (!openWith || from !== openWith.id) return;
    showTheirTyping(on);
    clearTimeout(theirTypingTimer);
    if (on) theirTypingTimer = setTimeout(() => showTheirTyping(false), 5000);
  });

  $('dmBack').onclick = () => { openWith = null; showTheirTyping(false); openFriends(); };
  $('dmRemove').onclick = () => {
    if (!openWith) return;
    if (!confirm(`Remove ${openWith.username} from your friends? Your saved chat with them will be deleted for both of you.`)) return;
    socket.emit('friend-remove', { id: openWith.id }, () => {});
  };

  // open the saved chat with one friend (used by Ochena Meet)
  function openChatWith(id) {
    OC.showScreen($('friends'));
    load(() => { const f = friends.find(x => x.id === id); if (f) openChat(f); });
  }
  Object.assign(OC, { openFriends, openChatWith });
})();
