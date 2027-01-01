// Radio: live stations from the free radio-browser.info directory. Plays in the background while you chat.
(() => {
  'use strict';
  const OC = window.OC;
  const { $ } = OC;
  const API = ['https://de1.api.radio-browser.info', 'https://nl1.api.radio-browser.info', 'https://at1.api.radio-browser.info'];
  const QUERY = {
    bd: 'countrycode=BD',
    bangla: 'tag=bangla',
    lofi: 'tag=lofi',
    chill: 'tag=chillout',
    pop: 'tag=pop',
    hindi: 'tag=hindi',
    classical: 'tag=classical',
    news: 'tag=news&countrycode=BD',
  };
  const audio = $('radioAudio');
  let genre = 'bd', current = null, list = [], loadedFor = null, searchTimer = null;

  async function fetchStations(q) {
    for (const host of API) {
      try {
        const r = await fetch(`${host}/json/stations/search?${q}&hidebroken=true&order=clickcount&reverse=true&limit=60`, { headers: { Accept: 'application/json' } });
        if (!r.ok) continue;
        const data = await r.json();
        // only secure streams play on an https page
        const seen = new Set();
        return data.filter(s => (s.url_resolved || s.url || '').startsWith('https://') && !seen.has(s.name.trim().toLowerCase()) && seen.add(s.name.trim().toLowerCase()));
      } catch { /* try the next server */ }
    }
    throw new Error('offline');
  }
  async function load(q, key) {
    if (loadedFor === key && list.length) { render(); return; }
    $('stationList').innerHTML = '';
    note('Loading stations…');
    try {
      list = await fetchStations(q);
      loadedFor = key;
      render();
    } catch {
      list = []; loadedFor = null;
      note('Couldn\'t load the station list. Check your connection and try again.');
    }
  }
  function note(t) { $('radioNote').hidden = !t; $('radioNote').textContent = t || ''; }
  function render() {
    const box = $('stationList');
    box.innerHTML = '';
    if (!list.length) { note('No stations here right now. Try another one.'); return; }
    note('');
    list.slice(0, 40).forEach(st => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'station';
      b.dataset.id = st.stationuuid;
      if (current && current.stationuuid === st.stationuuid) b.classList.add('on');
      const art = document.createElement('span'); art.className = 'st-art';
      art.textContent = (st.name.trim()[0] || 'R').toUpperCase();
      if (st.favicon && st.favicon.startsWith('https://')) {
        const img = new Image(); img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
        img.onload = () => { art.textContent = ''; art.appendChild(img); };
        img.src = st.favicon;
      }
      const txt = document.createElement('span'); txt.className = 'st-text';
      const n = document.createElement('b'); n.textContent = st.name.trim();
      const d = document.createElement('small');
      d.textContent = [st.country, (st.tags || '').split(',').slice(0, 2).join(', '), st.bitrate ? st.bitrate + ' kbps' : ''].filter(Boolean).join(' · ');
      txt.append(n, d);
      const ic = document.createElement('span'); ic.className = 'st-play'; ic.setAttribute('aria-hidden', 'true');
      b.append(art, txt, ic);
      b.setAttribute('aria-label', `Play ${st.name.trim()}`);
      b.onclick = () => play(st);
      box.appendChild(b);
    });
  }
  function play(st) {
    if (OC.inCall && OC.inCall()) { OC.toast('The radio is paused during calls'); return; }
    if (OC.inRoom && OC.inRoom()) { OC.toast('Leave the room to listen to the radio'); return; }
    current = st;
    audio.src = st.url_resolved || st.url;
    audio.play().catch(() => { OC.toast('This station isn\'t playing. Try another.'); setState('Not playing'); });
    $('rbName').textContent = st.name.trim();
    setState('Connecting…');
    $('radioBar').hidden = false;
    document.body.classList.add('radio-on');
    document.querySelectorAll('.station').forEach(x => x.classList.toggle('on', x.dataset.id === st.stationuuid));
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: st.name.trim(), artist: 'Ochenaa Radio', artwork: [{ src: st.favicon && st.favicon.startsWith('https://') ? st.favicon : '/logo-192.png', sizes: '192x192' }] });
        navigator.mediaSession.setActionHandler('pause', () => audio.pause());
        navigator.mediaSession.setActionHandler('play', () => audio.play().catch(() => {}));
        navigator.mediaSession.setActionHandler('stop', stop);
      } catch { /* fine */ }
    }
    // tell the directory someone listened (helps its rankings)
    fetch(`${API[0]}/json/url/${st.stationuuid}`).catch(() => {});
  }
  function setState(t) { $('rbState').textContent = t; }
  function stop() {
    audio.pause(); audio.removeAttribute('src'); audio.load();
    current = null;
    $('radioBar').hidden = true;
    document.body.classList.remove('radio-on');
    document.querySelectorAll('.station.on').forEach(x => x.classList.remove('on'));
  }
  audio.addEventListener('playing', () => { setState('Live'); $('radioBar').classList.remove('paused'); $('rbPlay').setAttribute('aria-label', 'Pause'); });
  audio.addEventListener('pause', () => { if (!current) return; setState('Paused'); $('radioBar').classList.add('paused'); $('rbPlay').setAttribute('aria-label', 'Play'); });
  audio.addEventListener('waiting', () => setState('Buffering…'));
  audio.addEventListener('error', () => { if (current) { setState('Station unavailable'); $('radioBar').classList.add('paused'); } });
  $('rbPlay').onclick = () => { if (!current) return; if (audio.paused) { audio.src = current.url_resolved || current.url; audio.play().catch(() => {}); } else audio.pause(); };
  $('rbStop').onclick = stop;
  $('rbName').parentElement.onclick = () => OC.go('radio');

  $('radioGenre').querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      genre = b.dataset.v; $('radioSearch').value = '';
      $('radioGenre').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      load(QUERY[genre], genre);
    };
  });
  $('radioSearch').addEventListener('input', () => {
    clearTimeout(searchTimer);
    const v = $('radioSearch').value.trim();
    searchTimer = setTimeout(() => {
      if (v.length < 2) { load(QUERY[genre], genre); return; }
      load('name=' + encodeURIComponent(v), 'q:' + v);
    }, 450);
  });

  OC.openRadio = () => load(QUERY[genre], genre);
  OC.pauseRadio = () => { if (current && !audio.paused) { audio.pause(); OC.toast('Radio paused'); } };
})();
