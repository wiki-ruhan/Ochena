// Once per phone: brings the login and settings over from ochenaa.com (see carry.html)
(() => {
  if (!location.host.startsWith('www.')) return;
  let L; try { L = localStorage; if (L.getItem('ochena.carried')) return; } catch { return; }
  const here = location.href, old = `${location.protocol}//${location.host.slice(4)}`;
  const fresh = !Object.keys(L).some(k => k.startsWith('ochena.'));
  document.addEventListener('DOMContentLoaded', () => {
    const f = document.createElement('iframe'); f.hidden = true; f.src = old + '/carry.html';
    const on = e => {
      if (e.origin !== old || e.source !== f.contentWindow || !e.data || typeof e.data.ochena !== 'object') return;
      removeEventListener('message', on); f.remove();
      const had = L.getItem('ochena.token'); let n = 0;
      for (const [k, v] of Object.entries(e.data.ochena || {})) if (/^ochena\./.test(k) && typeof v === 'string' && (fresh || L.getItem(k) === null)) { L.setItem(k, v); n++; }
      L.setItem('ochena.carried', '1');
      if (n && (fresh || (!had && L.getItem('ochena.token')))) location.replace(here);
    };
    addEventListener('message', on); document.body.appendChild(f);
    setTimeout(() => { removeEventListener('message', on); f.remove(); }, 8000);
  });
})();
