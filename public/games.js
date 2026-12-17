// Games to pass the time: Word guess, Tic-tac-toe (against the computer) and Memory.
// Everything runs on the phone; nothing is sent to the server.
(() => {
  'use strict';
  const OC = window.OC;
  const { $ } = OC;
  const store = {
    get: k => { try { return JSON.parse(localStorage.getItem('ochena.games.' + k) || 'null'); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem('ochena.games.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
  };
  const tap = () => { if (OC.buzz) OC.buzz(10); };

  // ---------- tabs ----------
  const PANES = { word: 'gWord', ttt: 'gTtt', memory: 'gMemory' };
  let tab = store.get('tab') || 'word';
  function showTab(g) {
    tab = PANES[g] ? g : 'word';
    store.set('tab', tab);
    $('gameTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.g === tab)));
    Object.entries(PANES).forEach(([k, id]) => { $(id).hidden = k !== tab; });
    if (tab === 'word' && !word) newWord();
    if (tab === 'ttt' && !ttt) newTtt();
    if (tab === 'memory' && !mem) newMem();
  }
  $('gameTabs').querySelectorAll('button').forEach(b => { b.onclick = () => showTab(b.dataset.g); });
  OC.openGames = () => showTab(tab);

  // =====================================================================
  // Word guess: 5 letters, 6 tries
  // =====================================================================
  const WORDS = ('apple beach bread brain brave bring brush candy chair charm chess cloud coast crane cream dance dream drink earth eagle '
    + 'faith field flame float flour frame fresh fruit ghost glass globe grace grape green guard heart honey horse house ideal '
    + 'jelly juice karma knife laugh lemon light lucky magic mango maple metal money month mouse music night ocean olive '
    + 'paint paper party peace pearl phone piano pilot pizza plant plate point power pride queen quiet radio rainy river '
    + 'robot round royal salad sauce scarf shape sheep shine shirt shore sky smile smoke snake solar sound space spice '
    + 'spoon sport stage stamp steam stone storm story sugar sunny sweet table taste tiger toast tower train trust truth '
    + 'uncle unity value voice watch water whale wheel woman world write young zebra').split(' ').filter(w => w.length === 5);
  const VALID = new Set(WORDS);
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  let word = null, guesses = [], typed = '', over = false;

  function newWord() {
    word = WORDS[Math.floor(Math.random() * WORDS.length)];
    guesses = []; typed = ''; over = false;
    $('wgMsg').textContent = '';
    drawWord();
  }
  function score(g) {
    const res = Array(5).fill('miss'), left = {};
    for (let i = 0; i < 5; i++) { if (g[i] === word[i]) res[i] = 'hit'; else left[word[i]] = (left[word[i]] || 0) + 1; }
    for (let i = 0; i < 5; i++) if (res[i] !== 'hit' && left[g[i]]) { res[i] = 'near'; left[g[i]]--; }
    return res;
  }
  function drawWord() {
    const b = $('wgBoard'); b.innerHTML = '';
    const keyState = {};
    for (let r = 0; r < 6; r++) {
      const row = document.createElement('div'); row.className = 'wg-row';
      const g = guesses[r];
      const res = g ? score(g) : null;
      const text = g || (r === guesses.length ? typed : '');
      for (let i = 0; i < 5; i++) {
        const c = document.createElement('span'); c.className = 'wg-cell';
        c.textContent = (text[i] || '').toUpperCase();
        if (res) {
          c.classList.add(res[i]); c.style.animationDelay = `${i * 70}ms`;
          const k = g[i], rank = { hit: 3, near: 2, miss: 1 };
          if (!keyState[k] || rank[res[i]] > rank[keyState[k]]) keyState[k] = res[i];
        } else if (text[i]) c.classList.add('filled');
        row.appendChild(c);
      }
      b.appendChild(row);
    }
    const keys = $('wgKeys'); keys.innerHTML = '';
    ROWS.forEach((letters, ri) => {
      const row = document.createElement('div'); row.className = 'wg-krow';
      if (ri === 2) row.appendChild(key('Enter', 'wide', submitWord));
      for (const ch of letters) row.appendChild(key(ch, keyState[ch] || '', () => typeLetter(ch)));
      if (ri === 2) row.appendChild(key('⌫', 'wide', () => { typed = typed.slice(0, -1); drawWord(); }, 'Delete'));
      keys.appendChild(row);
    });
  }
  function key(label, cls, fn, aria) {
    const k = document.createElement('button'); k.type = 'button'; k.className = 'wg-key ' + cls;
    k.textContent = label.length === 1 ? label.toUpperCase() : label;
    if (aria) k.setAttribute('aria-label', aria);
    k.onclick = () => { tap(); fn(); };
    return k;
  }
  function typeLetter(ch) { if (over || typed.length >= 5) return; typed += ch; drawWord(); }
  function submitWord() {
    if (over) return;
    if (typed.length < 5) { $('wgMsg').textContent = 'Five letters, please.'; return; }
    if (!VALID.has(typed)) { $('wgMsg').textContent = 'Not in this game\'s word list. Try another.'; shake(); return; }
    guesses.push(typed); typed = '';
    const won = guesses[guesses.length - 1] === word;
    if (won || guesses.length === 6) {
      over = true;
      const st = store.get('wordStats') || { played: 0, won: 0 };
      st.played++; if (won) st.won++; store.set('wordStats', st);
      $('wgMsg').textContent = won ? `Got it in ${guesses.length}! You've won ${st.won} of ${st.played}.` : `The word was ${word.toUpperCase()}. Next one's yours.`;
      if (won && OC.playSound) OC.playSound('match');
    } else $('wgMsg').textContent = '';
    drawWord();
  }
  function shake() {
    const row = $('wgBoard').children[guesses.length];
    if (row) { row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); }
  }
  $('wgNew').onclick = newWord;
  document.addEventListener('keydown', e => {
    if (!$('games').classList.contains('active') || tab !== 'word' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.matches && e.target.matches('input, textarea, select')) return;
    if (/^[a-z]$/i.test(e.key)) { typeLetter(e.key.toLowerCase()); e.preventDefault(); }
    else if (e.key === 'Backspace') { typed = typed.slice(0, -1); drawWord(); e.preventDefault(); }
    else if (e.key === 'Enter') { submitWord(); e.preventDefault(); }
  });

  // =====================================================================
  // Tic-tac-toe: you are X; the computer plays well but not perfectly
  // =====================================================================
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  let ttt = null, tttDone = false;
  const tttScore = store.get('ttt') || { you: 0, cpu: 0, draw: 0 };
  const winner = b => { for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return { who: b[a], line: [a, c, d] }; return null; };
  function newTtt() { ttt = Array(9).fill(''); tttDone = false; $('tttMsg').textContent = 'Your move.'; drawTtt(); }
  function drawTtt(line) {
    const el = $('tttBoard'); el.innerHTML = '';
    ttt.forEach((v, i) => {
      const c = document.createElement('button'); c.type = 'button'; c.className = 'ttt-cell' + (v ? ' ' + v.toLowerCase() : '') + (line && line.includes(i) ? ' win' : '');
      c.textContent = v; c.disabled = !!v || tttDone;
      c.setAttribute('aria-label', v ? `${v} in square ${i + 1}` : `Empty square ${i + 1}`);
      c.onclick = () => play(i);
      el.appendChild(c);
    });
    $('tttScore').textContent = `You ${tttScore.you} · Computer ${tttScore.cpu} · Draws ${tttScore.draw}`;
  }
  function cpuMove() {
    const free = ttt.map((v, i) => (v ? -1 : i)).filter(i => i >= 0);
    const tryWin = who => free.find(i => { const b = ttt.slice(); b[i] = who; return winner(b); });
    let m = tryWin('O');
    if (m === undefined) m = tryWin('X');
    if (m === undefined && Math.random() < 0.85) m = !ttt[4] ? 4 : [0, 2, 6, 8].filter(i => !ttt[i])[0];
    if (m === undefined) m = free[Math.floor(Math.random() * free.length)];
    return m;
  }
  function finish() {
    const w = winner(ttt);
    if (w || ttt.every(Boolean)) {
      tttDone = true;
      if (!w) { tttScore.draw++; $('tttMsg').textContent = 'A draw. Again?'; }
      else if (w.who === 'X') { tttScore.you++; $('tttMsg').textContent = 'You win!'; if (OC.playSound) OC.playSound('match'); }
      else { tttScore.cpu++; $('tttMsg').textContent = 'The computer wins this one.'; }
      store.set('ttt', tttScore);
      drawTtt(w && w.line);
      return true;
    }
    return false;
  }
  function play(i) {
    if (tttDone || ttt[i]) return;
    tap();
    ttt[i] = 'X'; drawTtt();
    if (finish()) return;
    $('tttMsg').textContent = 'Thinking…';
    setTimeout(() => { ttt[cpuMove()] = 'O'; drawTtt(); if (!finish()) $('tttMsg').textContent = 'Your move.'; }, 380);
  }
  $('tttNew').onclick = newTtt;

  // =====================================================================
  // Memory: find the 8 pairs
  // =====================================================================
  const SYMBOLS = ['☾', '✦', '♫', '✿', '☂', '♥', '⚑', '☀'].map(x => x + '\uFE0E'); // text style, not emoji
  let mem = null, open = [], moves = 0, found = 0, lock = false;
  function newMem() {
    mem = SYMBOLS.concat(SYMBOLS).map(s => ({ s, up: false, done: false }));
    for (let i = mem.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [mem[i], mem[j]] = [mem[j], mem[i]]; }
    open = []; moves = 0; found = 0; lock = false;
    $('memMsg').textContent = 'Tap two cards to flip them.';
    drawMem();
  }
  function drawMem() {
    const el = $('memBoard'); el.innerHTML = '';
    mem.forEach((c, i) => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'mem-card' + (c.up || c.done ? ' up' : '') + (c.done ? ' done' : '');
      b.innerHTML = '<span class="mem-back"></span><span class="mem-face"></span>';
      b.querySelector('.mem-face').textContent = c.s;
      b.setAttribute('aria-label', c.up || c.done ? `Card ${c.s}` : `Hidden card ${i + 1}`);
      b.disabled = c.done;
      b.onclick = () => flip(i);
      el.appendChild(b);
    });
  }
  function flip(i) {
    const c = mem[i];
    if (lock || c.up || c.done) return;
    tap();
    c.up = true; open.push(i); drawMem();
    if (open.length < 2) return;
    moves++;
    const [a, b] = open; open = [];
    if (mem[a].s === mem[b].s) {
      mem[a].done = mem[b].done = true; found++;
      drawMem();
      if (found === SYMBOLS.length) {
        const best = store.get('memBest');
        const rec = !best || moves < best;
        if (rec) store.set('memBest', moves);
        $('memMsg').textContent = `All pairs in ${moves} moves.${rec ? ' A new best!' : ` Your best is ${best}.`}`;
        if (OC.playSound) OC.playSound('match');
      } else $('memMsg').textContent = `${found} of ${SYMBOLS.length} pairs · ${moves} moves`;
    } else {
      lock = true;
      $('memMsg').textContent = `${found} of ${SYMBOLS.length} pairs · ${moves} moves`;
      setTimeout(() => { mem[a].up = mem[b].up = false; lock = false; drawMem(); }, 750);
    }
  }
  $('memNew').onclick = newMem;
})();
