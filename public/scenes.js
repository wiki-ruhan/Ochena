// The moving picture behind each subject. Every scene holds two voices: yours in the accent colour,
// theirs in the second colour. Theirs only appears once someone has joined, and both move as you speak.
window.makeScene = (() => {
  'use strict';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const TAU = Math.PI * 2;
  const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const mix = (a, b, k) => {
    const p = h => (h[0] === '#' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h.match(/\d+/g).map(Number));
    const x = p(a), y = p(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join()})`;
  };
  // makeScene(canvas, levels): levels() gives [you, them] from 0 to 1
  return (canvas, levels) => {
  const ctx = canvas.getContext('2d');
  const state = { scene: 'windows', colors: null, me: 0, them: 0, here: 0, wantHere: 0 };
  let W = 0, H = 0, t = 0, last = 0, seen = false;
  const circle = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); };
  const stage = () => ({ x: W / 2, y: H / 2, r: Math.min(W, H) * .42 });

  const scenes = {
    // a sleeping building: your window is lit, then one more
    windows(s, c, me, them, here) {
      const cols = 7, rows = 7, g = s.r * 2 / cols, w = g * .62, h = g * .74;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = s.x - s.r + i * g + (g - w) / 2, y = s.y - s.r + j * g + (g - h) / 2;
        const mine = i === 2 && j === 4, theirs = i === 4 && j === 2;
        ctx.fillStyle = mix(c.bg, c.panel, .55 + rnd(i * 9 + j) * .45);
        ctx.fillRect(x, y, w, h);
        const lit = mine ? 1 : theirs ? here : 0;
        if (!lit) continue;
        const col = mine ? c.accent : c.second, v = mine ? me : them, cx = x + w / 2, cy = y + h / 2;
        const R = g * (1.3 + v * 2.6), glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        glow.addColorStop(0, col); glow.addColorStop(1, 'transparent');
        ctx.globalAlpha = lit * (.32 + v * .35); ctx.fillStyle = glow; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.globalAlpha = lit; ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = c.bg; ctx.fillRect(cx - g * .02, y, g * .04, h); ctx.fillRect(x, cy - g * .02, w, g * .04);
        ctx.globalAlpha = 1;
      }
    },
    // two circles that come close
    circles(s, c, me, them, here) {
      const gap = s.r * (.42 + .03 * Math.sin(t * .7));
      ctx.globalAlpha = .92; ctx.fillStyle = c.accent; circle(s.x - gap, s.y, s.r * (.56 + me * .3)); ctx.fill();
      ctx.lineWidth = Math.max(2, s.r * .02); ctx.strokeStyle = c.second; circle(s.x + gap, s.y, s.r * (.56 + them * .3)); ctx.stroke();
      ctx.globalAlpha = here * .72; ctx.fillStyle = c.second; ctx.fill(); ctx.globalAlpha = 1;
    },
    // lines on a page that bend when someone reads aloud
    lines(s, c, me, them, here) {
      const n = 13; ctx.lineCap = 'round'; ctx.lineWidth = s.r * .055;
      for (let i = 0; i < n; i++) {
        const y = s.y - s.r + (i + .5) * (s.r * 2 / n), theirs = i % 4 === 2, mine = i % 4 === 0;
        const len = s.r * 2 * (i % 5 === 4 ? .45 : .8 + rnd(i) * .2), v = mine ? me : theirs ? them : 0;
        ctx.strokeStyle = mine ? c.accent : theirs ? mix(c.panel, c.second, here) : c.panel;
        ctx.beginPath();
        for (let k = 0; k <= 40; k++) {
          const p = k / 40, yy = y + Math.sin(p * 14 + t * 5 + i) * s.r * .13 * v * Math.sin(p * Math.PI);
          k ? ctx.lineTo(s.x - s.r + p * len, yy) : ctx.moveTo(s.x - s.r, yy);
        }
        ctx.stroke();
      }
    },
    // two sets of rings crossing, like two stones in water
    rings(s, c, me, them, here) {
      const d = s.r * .3;
      for (const [x, col, v, a] of [[s.x - d, c.accent, me, 1], [s.x + d, c.second, them, here]]) {
        ctx.strokeStyle = col;
        for (let i = 0; i < 8; i++) {
          const p = ((i + (t * .16) % 1) / 8);
          ctx.globalAlpha = a * Math.sin(p * Math.PI) * .95; ctx.lineWidth = s.r * (.014 + v * .05);
          circle(x, s.y, s.r * p * (1 + v * .15)); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    },
    // a lattice of particles, pushed by two sources
    lattice(s, c, me, them, here) {
      const n = 13, g = s.r * 2 / (n - 1);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const x = -s.r + i * g, y = -s.r + j * g;
        const d1 = Math.hypot(x + s.r * .5, y - s.r * .35) / s.r, d2 = Math.hypot(x - s.r * .5, y + s.r * .35) / s.r;
        const a = Math.max(0, 1 - d1) * (.55 + .45 * Math.sin(d1 * 9 - t * 3)) * (.5 + me * 1.7);
        const b = Math.max(0, 1 - d2) * (.55 + .45 * Math.sin(d2 * 9 - t * 3)) * (.5 + them * 1.7) * here;
        ctx.fillStyle = a < .06 && b < .06 ? mix(c.bg, c.soft, .45) : a >= b ? c.accent : c.second;
        circle(s.x + x, s.y + y, g * (.07 + Math.min(.42, Math.max(a, b) * .42))); ctx.fill();
      }
    },
    // a crowd, where two people turn out to be you and them
    crowd(s, c, me, them, here) {
      const rows = 5, cols = 7, g = s.r * 2 / cols;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const mine = i === 2 && j === 3, theirs = i === 4 && j === 3, v = mine ? me : theirs ? them : 0;
        const x = s.x - s.r + (i + .5 + (j % 2 ? .25 : -.25)) * g;
        const y = s.y - s.r * .8 + j * g * 1.12 - v * g * .7 + Math.sin(t * .9 + i * 2 + j) * g * .03;
        const col = mine ? c.accent : theirs ? mix(mix(c.bg, c.soft, .3), c.second, here) : mix(c.bg, c.soft, .16 + j * .05);
        ctx.fillStyle = c.bg; circle(x, y, g * .3); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y + g * .86, g * .52, Math.PI, 0); ctx.fill();
        ctx.fillStyle = col; circle(x, y, g * .26); ctx.fill();
        ctx.beginPath(); ctx.arc(x, y + g * .86, g * .47, Math.PI, 0); ctx.fill();
      }
    },
    // two broad brush strokes winding around each other
    ribbons(s, c, me, them, here) {
      ctx.lineCap = 'round';
      const stroke = (col, v, ph, w, a) => {
        ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = s.r * w; ctx.beginPath();
        for (let k = 0; k <= 60; k++) {
          const p = k / 60, x = s.x - s.r + p * s.r * 2, y = s.y + Math.sin(p * 7 + ph + t * .6) * s.r * (.36 + v * .4) * (.5 + p * .5);
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke(); ctx.globalAlpha = 1;
      };
      stroke(c.panel, 0, 1.6, .34, 1); stroke(c.second, them, 3.1, .2, here); stroke(c.accent, me, 0, .2, 1);
    },
    // a staircase, climbed from both sides
    steps(s, c, me, them, here) {
      const n = 9, g = s.r * 2 / n;
      for (let i = 0; i < n; i++) {
        const mine = i < 4, theirs = i > 4, k = mine ? i + 1 : n - i, v = mine ? me : theirs ? them : (me + them) / 2;
        const h = s.r * (.24 + k * .27) + v * s.r * .5 * (.4 + rnd(i + Math.floor(t * 7)) * .6);
        ctx.fillStyle = mine ? c.accent : theirs ? mix(c.panel, c.second, here) : mix(c.panel, c.ink, here);
        ctx.fillRect(s.x - s.r + i * g + g * .07, s.y + s.r * .85 - h, g * .86, h);
      }
    },
  };

  function size() {
    const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    W = r.width; H = r.height; canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    draw();
  }
  function draw() {
    if (!state.colors || !W) return;
    ctx.clearRect(0, 0, W, H);
    scenes[state.scene](stage(), state.colors, state.me, state.them, state.here);
  }
  function frame(now) {
    if (!seen) return; // off screen: no work at all
    requestAnimationFrame(frame);
    if (document.hidden || now - last < (still.matches ? 250 : 33)) return;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (still.matches) { state.here = state.wantHere; state.me = state.them = 0; }
    else {
      const [a, b] = levels ? levels() : [0, 0];
      t += dt;
      state.here += (state.wantHere - state.here) * Math.min(1, dt * 3);
      state.me += (Math.min(1, a) - state.me) * .3; state.them += (Math.min(1, b) - state.them) * .3;
    }
    draw();
  }
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(es => { const on = es[es.length - 1].isIntersecting; if (on && !seen) { seen = true; requestAnimationFrame(frame); } else if (!on) seen = false; }).observe(canvas);
  return {
    set(topic) { state.scene = topic.scene; state.colors = topic.colors; draw(); },
    here(on) { state.wantHere = on ? 1 : 0; },
  };
  };
})();
