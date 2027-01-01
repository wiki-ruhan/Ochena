// The list of friends, what is new from each, and what came live while their chat was closed.
// The chat itself is the main chat screen (app.js, "A friend's chat").
(() => {
  'use strict';
  const OC = window.OC;
  const { socket, $ } = OC;

  let friends = [];
  const unread = new Map();   // friend id -> count
  const waiting = new Map();  // friend id -> photos, games and polls that came while their chat was closed (only in this tab)
  const myId = () => (OC.account ? OC.account.id : null);
  // when each friend's chat was last read on this phone, so new messages from while you were away show too
  let read = {}; try { read = JSON.parse(localStorage.getItem('ochena.read') || '{}') || {}; } catch { /* starts empty */ }
  const markRead = id => { read[id] = new Date().toISOString(); try { localStorage.setItem('ochena.read', JSON.stringify(read)); } catch { /* private mode */ } };
  const bump = (id, n = 1) => { unread.set(id, (unread.get(id) || 0) + n); badge(); if ($('friends').classList.contains('active')) renderList(); };
  const preview = f => {
    const b = f.lastBody;
    if (b === '' ) return 'Disappearing message';
    if (!b) return f.online ? 'Online' : 'Say hello';
    if (b.startsWith('[[sticker]]')) return 'Sticker';
    if (b.startsWith('[[meet]]')) return "Let's meet?";
    return (f.lastFrom === myId() ? 'You: ' : '') + b;
  };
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
    socket.emit('friends-list', null, r => { friends = (r && r.friends) || [];
      for (const f of friends) {
        if (!f.lastAt || f.lastFrom === myId() || unread.has(f.id) || OC.dmId() === f.id) continue;
        if (!read[f.id]) { markRead(f.id); continue; } // the first time on this phone: nothing is new
        if (new Date(f.lastAt) > new Date(read[f.id])) unread.set(f.id, 1);
      }
      badge(); renderList(); if (cb) cb(); });
  }
  function renderGuest() {
    const box = $('friendList');
    box.innerHTML = '';
    const e = document.createElement('div');
    e.className = 'empty';
    e.innerHTML = '<b>Friends need an account</b><span>Make a free account to add people and keep your chats.</span>';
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
      e.innerHTML = `<b>No one in ${LABELS[filter]} yet</b><span>Open a friend's chat, then the menu, to sort them.</span>`;
      box.appendChild(e);
      return;
    }
    if (!friends.length) {
      const e = document.createElement('div');
      e.className = 'empty';
      e.innerHTML = '<b>No friends yet</b><span>Talking to someone you like? Open the chat menu and tap Add friend. Both of you need an account.</span>';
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
      const last = document.createElement('small'); last.textContent = preview(f);
      info.append(name, last);
      row.append(fw, info);
      const n = unread.get(f.id);
      if (n) { const u = document.createElement('span'); u.className = 'unread'; u.textContent = String(n); row.appendChild(u); }
      if (n) row.classList.add('new');
      row.onclick = () => OC.openDm(f);
      box.appendChild(row);
    });
  }
  socket.on('friend-status', ({ id, online }) => {
    const f = friends.find(x => x.id === id);
    if (f) f.online = online;
    if ($('friends').classList.contains('active')) renderList();
  });
  socket.on('friend-added', ({ friend }) => {
    OC.toast(`You and ${friend.username} are now friends`);
    if (OC.account) load();
  });
  socket.on('friend-removed', ({ id }) => {
    friends = friends.filter(f => f.id !== id);
    unread.delete(id); waiting.delete(id); badge();
    if ($('friends').classList.contains('active')) renderList();
  });
  socket.on('connect', () => { if (OC.account) setTimeout(() => load(), 300); });

  // ---------- new messages ----------
  socket.on('dm', ({ msg }) => {
    const otherId = msg.from === myId() ? msg.to : msg.from;
    const f = friends.find(x => x.id === otherId);
    if (f) { f.lastBody = msg.extra && msg.extra.vanish ? '' : msg.body; f.lastFrom = msg.from; f.lastAt = msg.at; }
    if (OC.dmIn(msg)) { markRead(otherId); return; }
    if (msg.from !== otherId) return;
    bump(otherId);
    if (f) { OC.toast(`New message from ${f.username}`); OC.blip(); }
  });
  // live things cannot be fetched later, so they wait here until the chat is opened
  const SAY = { media: n => `${n} sent you something. Open the chat to see it.`, poll: n => `${n} started a poll`, 'play-ask': n => `${n} wants to play`, nudge: n => `${n} nudged you` };
  function friendLive(from, ev, data) {
    if (!SAY[ev]) return;
    const f = friends.find(x => x.id === from); if (!f) return;
    if (ev !== 'nudge') { const list = waiting.get(from) || []; list.push({ ev, data }); waiting.set(from, list.slice(-20)); bump(from); }
    OC.toast(SAY[ev](f.username)); OC.blip(); if (ev === 'nudge') OC.buzz([90, 60, 90]);
  }
  function dmOpened(id) {
    const list = waiting.get(id) || [];
    waiting.delete(id); unread.delete(id); markRead(id); badge();
    return list;
  }
  const friendMode = (id, mode) => { const f = friends.find(x => x.id === id); if (f) f.mode = mode; };
  const friendLabel = (id, label) => { const f = friends.find(x => x.id === id); if (f) f.label = label; };
  const friendCleared = id => { const f = friends.find(x => x.id === id); if (f) { f.lastBody = null; f.lastAt = null; } unread.delete(id); waiting.delete(id); badge(); };

  // a "Let's meet" proposal from Ochenaa Meet
  function meetBubble(json, mine) {
    let x = {}; try { x = JSON.parse(json); } catch { /* an empty card */ }
    const KIND = { coffee: 'Coffee', food: 'Food', walk: 'A walk', event: 'An event', call: 'Video call first' };
    const d = document.createElement('div'); d.className = `msg ${mine ? 'me' : 'them'} meet-proposal`; d.dataset.text = `${KIND[x.kind] || 'Meet'}, ${x.when || ''}, ${x.place || ''}`;
    const body = document.createElement('span'), add = (tag, cls, text) => { const el = document.createElement(tag); el.className = cls; el.textContent = text; body.appendChild(el); return el; };
    add('b', '', mine ? 'You suggested meeting' : "Let's meet?");
    add('span', 'mp-line', [KIND[x.kind] || 'Meet', x.when].filter(Boolean).join(', '));
    add('span', 'mp-line', x.place || '');
    if (x.note) add('span', 'mp-note', x.note);
    add('small', 'mp-tip', 'Meet in public and tell a friend where you are going.');
    if (!mine) {
      const row = add('span', 'mp-actions', '');
      for (const [t, cls, run] of [['Sounds good', 'btn primary sm', () => OC.sendText(`Sounds good! See you at ${x.place}, ${x.when}.`)], ['Suggest another', 'btn soft sm', () => OC.openPropose && OC.openPropose(OC.dmId())]]) {
        const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = t; b.onclick = e => { e.stopPropagation(); run(); }; row.appendChild(b);
      }
    }
    d.appendChild(body);
    return d;
  }

  // open the saved chat with one friend (used by Ochenaa Meet)
  function openChatWith(id) {
    OC.showScreen($('friends'));
    load(() => { const f = friends.find(x => x.id === id); if (f) OC.openDm(f); });
  }
  // the phone closed this page while a friend's chat was open: back to that chat
  let back = null; try { back = Number(sessionStorage.getItem('ochena.dm')) || null; } catch { /* private mode */ }
  if (back) {
    let tries = 0;
    const t = setInterval(() => {
      if (++tries > 25 || OC.chatState() !== 'idle' || !['home', undefined].includes(document.body.dataset.screen)) return clearInterval(t);
      if (!OC.account || !socket.connected) return;
      clearInterval(t); openChatWith(back);
    }, 200);
  }
  Object.assign(OC, { openFriends, openChatWith, friendLive, dmOpened, friendMode, friendLabel, friendCleared, meetBubble });
})();
