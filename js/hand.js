/* ============================================================
 *  Curseur : main humaine low-poly façon PS1
 *  Dessinée en 32×32 (polygones à plat + contour pixel), couleur de
 *  peau et manche reprises de l'avatar du joueur.
 * ============================================================ */
(function (root) {
  'use strict';
  const SIZE = 32;

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(Math.min(255, Math.max(0, v * f))));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }

  // Doigts : base, angle (degrés, 0 = vers le haut), longueurs des phalanges, largeur
  const FINGERS = {
    index:  { base: [11, 16], ang: -10, len: [5, 4, 3.5], w: 3.4 },
    middle: { base: [15, 15.3], ang: -2, len: [5.5, 4.5, 3.5], w: 3.4 },
    ring:   { base: [18.8, 16], ang: 6, len: [5, 4, 3], w: 3.2 },
    pinky:  { base: [22.2, 17.6], ang: 15, len: [4, 3, 2.5], w: 2.8 },
    thumb:  { base: [10.2, 23.5], ang: -58, len: [4.5, 4], w: 3.6 },
  };
  const POSES = {
    point: { index: 0, middle: 1, ring: 1, pinky: 1, thumb: 0.55, spread: 1 },
    open:  { index: 0, middle: 0, ring: 0, pinky: 0, thumb: 0, spread: 1.45 },
    grab:  { index: 1, middle: 1, ring: 1, pinky: 1, thumb: 0.8, spread: 0.8 },
  };

  function poly(ctx, pts, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }

  // Segment épais entre deux points (quad)
  function seg(ctx, a, b, w0, w1, color) {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    poly(ctx, [
      [a[0] + nx * w0 / 2, a[1] + ny * w0 / 2], [b[0] + nx * w1 / 2, b[1] + ny * w1 / 2],
      [b[0] - nx * w1 / 2, b[1] - ny * w1 / 2], [a[0] - nx * w0 / 2, a[1] - ny * w0 / 2],
    ], color);
    // bout arrondi
    ctx.beginPath(); ctx.arc(b[0], b[1], w1 / 2, 0, Math.PI * 2); ctx.fill();
  }

  function render(skin, sleeve, poseName) {
    const [c, ctx] = (root.Pixel ? root.Pixel.mk(SIZE, SIZE) : (() => { const cc = document.createElement('canvas'); cc.width = cc.height = SIZE; return [cc, cc.getContext('2d')]; })());
    const pose = POSES[poseName];
    const light = shade(skin, 1.1), mid = skin, dark = shade(skin, 0.82), deep = shade(skin, 0.68);
    let hot = [10, 2];

    // avant-bras + manche
    poly(ctx, [[12, 28], [21.5, 28], [23, 33], [10.5, 33]], dark);
    poly(ctx, [[10.8, 30.5], [23, 30.5], [24, 33], [10, 33]], sleeve);
    ctx.fillStyle = shade(sleeve, 1.25); ctx.fillRect(11, 30, 12, 1);

    // doigts repliés derrière la paume, dessinés d'abord
    const drawFinger = (name, f) => {
      const curl = pose[name];
      let ang = f.ang * pose.spread * Math.PI / 180;
      let p = f.base.slice();
      const pts = [p];
      f.len.forEach((l, k) => {
        const factor = 1 - curl * (k === 0 ? 0.55 : 0.95);
        ang += curl * (name === 'thumb' ? 0.9 : 0.25);
        const q = [p[0] + Math.sin(ang) * l * factor, p[1] - Math.cos(ang) * l * factor];
        pts.push(q); p = q;
      });
      for (let k = 0; k < pts.length - 1; k++) {
        const col = curl > 0.5 ? (k === 0 ? dark : deep) : (k === 0 ? mid : k === 1 ? light : mid);
        const w0 = f.w * (1 - k * 0.08), w1 = f.w * (1 - (k + 1) * 0.08);
        if (Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]) > 0.3) seg(ctx, pts[k], pts[k + 1], w0, w1, col);
      }
      // ongle
      if (curl < 0.3 && name !== 'thumb') {
        const t = pts[pts.length - 1];
        ctx.fillStyle = '#f3d6c6';
        ctx.fillRect(Math.round(t[0] - 1), Math.round(t[1] - 0.5), 2, 2);
      }
      if (name === 'index') hot = pts[pts.length - 1];
      return pts;
    };
    ['pinky', 'ring', 'middle', 'index'].forEach(n => { if (pose[n] > 0.5) drawFinger(n, FINGERS[n]); });

    // paume (deux facettes : éclairée / ombrée, façon low-poly)
    poly(ctx, [[9.3, 16.5], [16, 15], [16.5, 29.5], [12, 29.5], [9, 24.5]], mid);
    poly(ctx, [[16, 15], [24.2, 17.2], [24, 25], [21, 29.5], [16.5, 29.5]], dark);
    // tendons / jointures
    ctx.fillStyle = light; [[11, 17], [15, 16], [19, 17]].forEach(([x, y]) => ctx.fillRect(x, y, 2, 1));

    ['pinky', 'ring', 'middle', 'index'].forEach(n => { if (pose[n] <= 0.5) drawFinger(n, FINGERS[n]); });
    drawFinger('thumb', FINGERS.thumb);
    if (pose.index > 0.5) hot = [11, 13];

    // seuillage alpha + contour pixel (look sprite)
    const d = ctx.getImageData(0, 0, SIZE, SIZE);
    const A = (x, y) => (x < 0 || y < 0 || x >= SIZE || y >= SIZE) ? 0 : d.data[(y * SIZE + x) * 4 + 3];
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] >= 110 ? 255 : 0;
    const out = new Uint8ClampedArray(d.data);
    const outline = [42, 22, 14];
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (A(x, y)) continue;
      if (A(x - 1, y) || A(x + 1, y) || A(x, y - 1) || A(x, y + 1)) {
        const i = (y * SIZE + x) * 4;
        out[i] = outline[0]; out[i + 1] = outline[1]; out[i + 2] = outline[2]; out[i + 3] = 255;
      }
    }
    d.data.set(out);
    ctx.putImageData(d, 0, 0);
    return { canvas: c, hot };
  }

  /* ---------- Curseur ---------- */
  let el = null, imgs = {}, state = 'point', hotspot = [10, 2];
  const SCALE = 2;

  function setSkin(skin, sleeve) {
    imgs = {};
    for (const p of Object.keys(POSES)) {
      const r = render(skin || '#e0ac69', sleeve || '#2e86de', p);
      imgs[p] = { url: r.canvas.toDataURL(), hot: r.hot };
    }
    apply();
  }
  function apply() {
    if (!el || !imgs[state]) return;
    const im = el.querySelector('img');
    if (im.dataset.pose !== state) { im.src = imgs[state].url; im.dataset.pose = state; }
    hotspot = imgs.point.hot;
  }
  function setState(s) { if (s !== state) { state = s; apply(); } }

  function init() {
    if (!window.matchMedia || !matchMedia('(pointer: fine)').matches) return false;
    el = document.getElementById('hand-cursor');
    if (!el) return false;
    el.innerHTML = '<div class="hc-inner"><img alt="" draggable="false"></div>';
    document.body.classList.add('use-hand-cursor');
    if (!imgs.point) setSkin();
    let shown = false, down = false, overCard = false;
    document.addEventListener('mousemove', e => {
      el.style.transform = `translate(${e.clientX - hotspot[0] * SCALE}px, ${e.clientY - hotspot[1] * SCALE}px)`;
      if (!shown) { el.classList.add('on'); shown = true; }
      const t = e.target;
      el.classList.toggle('hidden', !!(t.closest && t.closest('input, textarea')));
      overCard = !!(t.closest && t.closest('#hand .card, .picker .mini'));
      if (!down) setState(overCard ? 'open' : 'point');
    }, { passive: true });
    document.addEventListener('mousedown', () => { down = true; setState('grab'); });
    document.addEventListener('mouseup', () => { down = false; setState(overCard ? 'open' : 'point'); });
    document.addEventListener('mouseleave', () => { el.classList.remove('on'); shown = false; });
    return true;
  }

  function throwAnim() {
    if (!el) return;
    setState('grab');
    el.classList.remove('throw'); void el.offsetWidth; el.classList.add('throw');
    setTimeout(() => setState('open'), 160);
    setTimeout(() => { el.classList.remove('throw'); setState('point'); }, 520);
  }

  root.Hand = { init, setSkin, throw: throwAnim, render };
})(typeof window !== 'undefined' ? window : globalThis);
