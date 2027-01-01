// How things move: springs, sheets you can pull down, pages that open from where you tapped, and a few small touches.
// The looks are in motion.css. Everything stays still for people who asked their phone for less motion.
(() => {
  'use strict';
  const OC = window.OC;
  const { $ } = OC;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- a short list of choices ----------
  OC.actions = (title, items) => {
    $('actTitle').textContent = title;
    $('actList').replaceChildren(...items.map(x => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = x.label; if (x.danger) b.className = 'danger';
      b.onclick = () => { shut($('actSheet')); x.run(); };
      return b;
    }));
    $('actCancel').textContent = items.length ? 'Cancel' : 'OK';
    $('actSheet').classList.add('open');
  };
  $('actCancel').onclick = () => shut($('actSheet'));
  $('actSheet').addEventListener('click', e => { if (e.target.id === 'actSheet') shut(e.target); });

  // a picture to keep or to put in a story
  OC.sharePicture = async (making, name, { save, hint } = {}) => {
    let blob; try { blob = await making; } catch { return OC.toast('Could not make the picture'); }
    const file = new File([blob], `${name}.png`, { type: 'image/png' });
    if (hint) OC.toast(hint);
    if (!save && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); OC.toast('Saved to your downloads');
  };

  // ---------- pull a sheet down to close it; what you chose in it stays ----------
  const touched = new WeakSet(); // sheets where something was changed since they opened
  const shut = box => {
    const own = { profileSheet: () => $('profileForm').requestSubmit(), spicyGate: () => $('spicyNo').click(), chithiSheet: () => $('chCancel').click(), reader: () => $('rdClose').click() }[box.id];
    if (own) return own();
    box.click();
    if (box.classList.contains('open')) { const c = box.querySelector('button[id$="Cancel"],button[id$="Close"],[data-close]'); if (c) c.click(); }
    box.classList.remove('open');
  };
  const KEEP_OPEN = ['codeSheet', 'inviteSheet']; // a code to write down, a person waiting for an answer
  function pullable(box, card) {
    let y0 = null, x0 = 0, dy = 0, t0 = 0, on = false, blocked = false;
    const scroller = t => { for (let n = t; n && n !== box.parentNode; n = n.parentElement) if (n.scrollTop > 0) return true; return false; };
    card.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || !box.classList.contains('open')) { y0 = null; return; }
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = e.timeStamp; on = false;
      blocked = scroller(e.target) || !!e.target.closest('input[type=range],select,canvas,video');
    }, { passive: true });
    card.addEventListener('touchmove', e => {
      if (y0 === null || blocked) return;
      const y = e.touches[0].clientY - y0, x = Math.abs(e.touches[0].clientX - x0);
      if (!on) { if (y > 8 && y > x * 1.3) { on = true; card.classList.add('pulling'); } else { if (y < -8 || x > 12) blocked = true; return; } }
      if (e.cancelable) e.preventDefault();
      dy = Math.max(0, y); card.style.transform = `translateY(${dy}px)`;
      box.style.setProperty('--dim', String(Math.max(0, 1 - dy / 420)));
    }, { passive: false });
    const end = e => {
      if (!on) { y0 = null; return; }
      const fast = dy / Math.max(1, e.timeStamp - t0) > .55;
      on = false; y0 = null; card.classList.remove('pulling'); box.style.removeProperty('--dim');
      const go = dy > 120 || (fast && dy > 30);
      if (!go) { card.style.transform = ''; return; }
      const changed = touched.has(box); touched.delete(box);
      OC.buzz(8); shut(box);
      if (changed && ['chatMenu', 'settingsSheet'].includes(box.id)) OC.toast('Saved');
      // leave from where the finger let go, not from the top
      if (!box.classList.contains('open')) { card.style.transform = 'translateY(105%)'; setTimeout(() => { card.style.transform = ''; }, 380); } else card.style.transform = '';
    };
    card.addEventListener('touchend', end); card.addEventListener('touchcancel', end);
    box.addEventListener('change', () => touched.add(box));
    box.addEventListener('click', e => { if (e.target.closest('[role=radio],[aria-pressed]')) touched.add(box); });
  }
  document.querySelectorAll('.sheet-backdrop').forEach(box => {
    const card = box.firstElementChild;
    if (!card || KEEP_OPEN.includes(box.id)) return;
    if (card.classList.contains('sheet')) { const g = document.createElement('i'); g.className = 'grab'; g.setAttribute('aria-hidden', 'true'); card.prepend(g); }
    pullable(box, card);
  });
  OC.pullable = pullable;
  // the page behind steps back while a sheet is open
  const up = new MutationObserver(() => {
    const open = !!document.querySelector('.sheet-backdrop.open');
    if (open && !document.body.classList.contains('sheet-up')) document.body.style.setProperty('--mid', `${Math.round(scrollY + innerHeight / 2)}px`);
    document.body.classList.toggle('sheet-up', open);
  });
  document.querySelectorAll('.sheet-backdrop').forEach(b => up.observe(b, { attributes: true, attributeFilter: ['class'] }));

  // ---------- pages: open from the card you tapped, slide between tabs, push into detail pages ----------
  const TABS = ['home', 'chithi', 'talk', 'meet', 'spaces', 'friends'], DEEP = { chat: 1, dm: 1, room: 1, rooms: 1, campus: 1, games: 1, radio: 1, support: 1, help: 1 };
  let from = document.body.dataset.screen || 'home', tap = null;
  document.addEventListener('pointerdown', e => { const c = e.target.closest && e.target.closest('.door,.space-card,.ch-mini,.campus-tile'); tap = c ? { r: c.getBoundingClientRect(), at: Date.now() } : null; }, { passive: true, capture: true });
  new MutationObserver(() => {
    const to = document.body.dataset.screen; if (to === from) return;
    const el = $(to), was = from; from = to;
    if (!el || calm.matches) return;
    el.classList.remove('go-zoom', 'go-next', 'go-prev', 'go-push', 'go-pop');
    let how;
    if (tap && Date.now() - tap.at < 900) { how = 'go-zoom'; el.style.setProperty('--zx', `${Math.round(tap.r.left + tap.r.width / 2)}px`); el.style.setProperty('--zy', `${Math.round(tap.r.top + tap.r.height / 2)}px`); }
    else if (DEEP[to]) how = 'go-push'; else if (DEEP[was]) how = 'go-pop';
    else how = TABS.indexOf(to) >= TABS.indexOf(was) ? 'go-next' : 'go-prev';
    tap = null;
    el.classList.add(how);
    setTimeout(() => el.classList.remove(how), 520);
  }).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });

  // ---------- segmented control: the thumb slides to the chosen part ----------
  function thumb(seg) {
    const on = seg.querySelector('[aria-selected="true"]'), t = seg.querySelector('.ios-thumb');
    if (!on || !t || !on.offsetWidth) return;
    t.style.width = on.offsetWidth + 'px'; t.style.transform = `translateX(${on.offsetLeft - 3}px)`;
  }
  document.querySelectorAll('.ios-seg').forEach(seg => {
    new MutationObserver(() => thumb(seg)).observe(seg, { subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
    if (window.ResizeObserver) new ResizeObserver(() => thumb(seg)).observe(seg);
  });

  // ---------- the number of people online rolls like a counter ----------
  const num = $('onlineText');
  let shown = '';
  function roll() {
    const text = num.dataset.v || num.textContent; if (text === shown) return;
    const old = shown; shown = text;
    if (calm.matches || !/^\d/.test(old) || !/^\d/.test(text)) return;
    num.classList.remove('roll-up', 'roll-down'); void num.offsetWidth;
    num.classList.add(parseInt(text, 10) >= parseInt(old, 10) ? 'roll-up' : 'roll-down');
  }
  new MutationObserver(roll).observe(num, { childList: true, characterData: true, subtree: true });

  // ---------- wrong answer: the form shakes its head ----------
  document.querySelectorAll('.error').forEach(el => new MutationObserver(() => {
    if (!el.textContent || calm.matches) return;
    const box = el.closest('.sheet,.panel,.desk-body,.panel-card') || el;
    box.classList.remove('no-no'); void box.offsetWidth; box.classList.add('no-no'); setTimeout(() => box.classList.remove('no-no'), 500);
    OC.buzz([12, 40, 12]);
  }).observe(el, { childList: true }));
})();
