/* ============================================================
 *  Décors de la salle : sol, murs, éclairage et mobilier.
 *  Chaque décor est construit à la demande par Rooms.build().
 *  La lumière est « cuite » dans les couleurs des sommets, comme
 *  sur les consoles 32 bits.
 * ============================================================ */
(function (root) {
  'use strict';
  const P = root.Pixel, G = root.PS1GL.Geo;
  const KEY = 'twp-room';
  const W = 14, H = 6, Z0 = 0.25;       // salle de 14 × 14 m (centrée en z = 0,25), 6 m de haut
  const BACK = -6.6, SIDE = 6.95;       // plans des murs du fond et des côtés
  const HALF = Math.PI / 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- Outils de construction ---------- */
  let E = null;
  const meshes = {}, texs = {};
  const N = o => E.node(o);
  const mesh = (k, f) => meshes[k] || (meshes[k] = E.mesh(f()));
  const tex = (k, w, h, draw) => {
    if (!texs[k]) { const [c, ctx] = P.mk(w, h); draw(ctx, P.rng(k), w, h); texs[k] = E.texture(c); }
    return texs[k];
  };
  const box = (w, h, d, col, x, y, z, o = {}) => N(Object.assign({ mesh: mesh(`b${w},${h},${d},${col}`, () => G.box(w, h, d, col)), pos: [x, y, z] }, o));
  const cyl = (r, h, col, x, y, z, o = {}) => N(Object.assign({ mesh: mesh(`c${r},${h},${col},${o.rTop},${o.seg}`, () => G.cyl(r, h, o.seg || 8, col, o.rTop == null ? null : o.rTop)), pos: [x, y, z] }, o));
  const quad = (w, h, t, x, y, z, ry = 0, o = {}) => N(Object.assign({ mesh: mesh(`q${w},${h}`, () => G.quad(w, h)), tex: t, pos: [x, y, z], rot: [0, ry, 0], unlit: true }, o));
  const disc = (rx, rz, col, y) => N({ mesh: mesh(`d${rx},${rz},${col}`, () => G.disc(rx, rz, 28, col)), pos: [0, y, 0] });
  // Tapis en anneaux jointifs : des disques empilés se battraient pour la profondeur
  // bands : [[rx, rz, couleur], …] du bord vers le centre
  const rug = (id, bands, y = 0.03) => bands.map(([rx, rz, col], i) => N({
    mesh: mesh('rug:' + id + i, () => {
      const next = bands[i + 1], rgb = root.PS1GL.hexToRgb(col);
      const g = { pos: [], nor: [], uv: [], col: [] };
      const put = (a, x, z) => { g.pos.push(Math.cos(a) * x, 0, Math.sin(a) * z); g.nor.push(0, 1, 0); g.uv.push(0, 0); g.col.push(...rgb); };
      const [ix, iz] = next || [0, 0];
      for (let k = 0; k < 28; k++) {
        const a = k / 28 * Math.PI * 2, b = (k + 1) / 28 * Math.PI * 2;
        put(a, ix, iz); put(b, rx, rz); put(a, rx, rz);
        if (next) { put(a, ix, iz); put(b, ix, iz); put(b, rx, rz); }
      }
      return g;
    }), pos: [0, y, 0],
  }));
  const group = (x, y, z, ry, children) => N({ pos: [x, y, z], rot: [0, ry, 0], children });
  const speckle = (ctx, r, w, h, n, cols) => { for (let i = 0; i < n; i++) { ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1, 1); } };

  // Sol et quatre murs, avec lumière cuite
  // o : { name, floor, wall, floorLight(x, z), wallLight(y, bord) } → [r, v, b]
  function shell(o) {
    const f = N({ mesh: mesh('floor:' + o.name, () => G.grid(W, W, W, W, 1, 1, (u, v) => o.floorLight((u - 0.5) * W, (0.5 - v) * W))), tex: o.floor, rot: [-HALF, 0, 0], pos: [0, 0, Z0], unlit: true });
    const wm = mesh('wall:' + o.name, () => G.grid(W, H, W / 2, 1, 2, 6, (u, v) => o.wallLight(v * H, Math.min(u, 1 - u) * W)));
    const wall = (x, z, ry) => N({ mesh: wm, tex: o.wall, pos: [x, H / 2, z], rot: [0, ry, 0], unlit: true });
    return [f, wall(0, BACK, 0), wall(-SIDE, Z0, HALF), wall(SIDE, Z0, -HALF), wall(0, 7.1, Math.PI)];
  }
  const halo = (x, z, r) => Math.exp(-(x * x * 0.7 + z * z) / (r * r));
  // Les deux murs latéraux, en miroir : f(x, orientation, signe)
  const sides = f => [f(-SIDE, HALF, -1), f(SIDE, -HALF, 1)].flat();

  /* ============================================================
   *  1. LE PALAIS — salon doré, parquet, grandes fenêtres au crépuscule
   * ============================================================ */
  function palais() {
    const floor = tex('pal-floor', 32, 32, (c, r) => {
      const cols = ['#a9713d', '#b07743', '#a46d3b', '#ab743f'];
      const shade = Array.from({ length: 16 }, () => cols[Math.floor(r() * cols.length)]);
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const left = x < 16, k = (y + (left ? x : 31 - x)) & 31;   // point de Hongrie
        c.fillStyle = k % 4 === 0 || x === 0 || x === 16 ? '#8a5a30' : shade[(k >> 2) + (left ? 0 : 8)];
        c.fillRect(x, y, 1, 1);
      }
    });
    const GOLD = '#d9b04c', GOLD2 = '#9c7424', IV = '#ece1c8', IV2 = '#cdbf9f', BLUE = '#24476e', BLUE2 = '#2d5680';
    const wall = tex('pal-wall', 64, 192, c => {
      const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      R(IV, 0, 0, 64, 192);
      // corniche
      R(IV2, 0, 14, 64, 2); R(GOLD, 0, 16, 64, 2); for (let x = 2; x < 64; x += 8) { R(IV2, x, 6, 4, 7); } R(GOLD, 0, 3, 64, 1);
      // panneau de soie bleue encadré d'or
      R(GOLD2, 6, 25, 52, 124); R(GOLD, 7, 26, 50, 122); R(IV2, 9, 28, 46, 118); R(GOLD, 10, 29, 44, 116); R(BLUE, 11, 30, 42, 114);
      for (let y = 0; y < 10; y++) for (let x = 0; x < 4; x++) {     // motif damassé
        const px = 14 + x * 10 + (y % 2) * 5, py = 33 + y * 11;
        if (px > 48) continue;
        R(BLUE2, px + 2, py, 1, 7); R(BLUE2, px + 1, py + 1, 3, 5); R(BLUE2, px, py + 2, 5, 2);
      }
      for (const [x, y] of [[7, 26], [53, 26], [7, 144], [53, 144]]) R('#f4d886', x, y, 4, 4);
      // soubassement
      R(IV2, 0, 154, 64, 1); R(GOLD, 0, 155, 64, 2); R('#ddd0b2', 0, 157, 64, 35);
      R(IV2, 8, 162, 48, 20); R(IV, 9, 163, 46, 18); R(GOLD2, 0, 187, 64, 1); R('#8c6a45', 0, 188, 64, 4);
    });
    const win = tex('pal-win', 64, 128, (c, r) => {
      const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      // ciel de crépuscule
      ['#27306e', '#3d3a82', '#654591', '#a0548c', '#d9706f', '#f0a05e', '#f7cf7c'].forEach((col, i, l) => {
        R(col, 10, 6 + i * 16, 44, 16);
        if (i) P.dither(c, 10, 2 + i * 16, 44, 8, l[i], 0.5);
      });
      for (let i = 0; i < 14; i++) R('#fff', 11 + Math.floor(r() * 42), 8 + Math.floor(r() * 30), 1, 1);
      // la ville et sa tour
      for (let x = 10; x < 54;) { const w = 3 + Math.floor(r() * 5), h = 8 + Math.floor(r() * 12); R('#2a2145', x, 118 - h, w, h); if (r() < 0.7) R('#ffd977', x + 1, 120 - h, 1, 1); x += w; }
      for (let y = 0; y < 54; y++) { const w = 1 + Math.floor(Math.pow(y / 54, 2.6) * 9); R('#2a2145', 38 - w, 64 + y, 1, 1); R('#2a2145', 38 + w, 64 + y, 1, 1); if (y < 22 || y % 7 < 2) R('#2a2145', 38 - w, 64 + y, w * 2, 1); }
      // croisillons et cadre
      R('#f3ead4', 31, 6, 2, 112); for (const y of [34, 62, 90]) R('#f3ead4', 10, y, 44, 1);
      R('#f3ead4', 8, 4, 48, 3); R('#f3ead4', 8, 117, 48, 4); R('#d9b04c', 6, 121, 52, 2);
      // rideaux rouges retenus par une embrasse
      for (let y = 0; y < 124; y++) {
        const w = y < 78 ? 18 - Math.floor(y / 9) : 10 + Math.floor((y - 78) / 10);
        for (let x = 0; x < w; x++) { const col = ['#8c1526', '#a81c31', '#b92740', '#7a1020'][(x + (y >> 4)) & 3]; R(col, x, y, 1, 1); R(col, 63 - x, y, 1, 1); }
      }
      R('#d9b04c', 0, 76, 11, 4); R('#d9b04c', 53, 76, 11, 4); R('#8c1526', 0, 0, 64, 9); R('#d9b04c', 0, 9, 64, 2); for (let x = 1; x < 64; x += 4) R('#d9b04c', x, 11, 2, 2);
    });

    const column = (x, z) => group(x, 0, z, 0, [
      box(0.72, 0.3, 0.72, '#cbbd9c', 0, 0.15, 0), cyl(0.31, 0.1, '#d9b04c', 0, 0.35, 0, { seg: 10 }),
      cyl(0.25, 4.9, '#efe6d0', 0, 2.85, 0, { seg: 10, rTop: 0.22 }), cyl(0.24, 0.3, '#d9b04c', 0, 5.4, 0, { seg: 10, rTop: 0.36 }), box(0.8, 0.5, 0.8, '#cbbd9c', 0, 5.75, 0),
    ]);
    const tree = (x, z) => group(x, 0, z, 0, [
      cyl(0.2, 0.4, '#b98a3a', 0, 0.2, 0, { rTop: 0.28 }), cyl(0.035, 0.7, '#5d3b1f', 0, 0.7, 0, { seg: 5 }),
      cyl(0.36, 0.35, '#2f6b33', 0, 1.1, 0, { seg: 7, rTop: 0.42 }), cyl(0.42, 0.35, '#3a7d3c', 0, 1.45, 0, { seg: 7, rTop: 0.2 }),
      cyl(0.24, 0.45, '#2f6b33', 0, 1.8, 0, { seg: 7, rTop: 0.02 }),
    ]);
    const bust = (x, z, ry) => group(x, 0, z, ry, [
      box(0.5, 1.1, 0.5, '#7d2a33', 0, 0.55, 0), box(0.6, 0.1, 0.6, '#d9b04c', 0, 1.13, 0), cyl(0.12, 0.18, '#e9e4d8', 0, 1.26, 0, { seg: 6 }),
      box(0.5, 0.22, 0.28, '#e9e4d8', 0, 1.42, 0), box(0.26, 0.34, 0.28, '#f4f0e6', 0, 1.68, 0), box(0.07, 0.1, 0.07, '#e0dac9', 0, 1.66, 0.16), box(0.3, 0.08, 0.31, '#d6cfbd', 0, 1.86, -0.01),
    ]);
    const sconce = (x, z, ry) => group(x, 2.3, z, ry, [
      box(0.1, 0.4, 0.06, '#d9b04c', 0, 0, 0.03), box(0.4, 0.05, 0.05, '#d9b04c', 0, -0.05, 0.12),
      ...[-0.17, 0.17].map(d => box(0.07, 0.16, 0.07, '#fff0b8', d, 0.07, 0.12, { unlit: true })),
    ]);
    const flame = (x, s) => N({ mesh: mesh('pal-flame', () => G.cyl(0.14, 0.5, 5, '#ff9a2e', 0.02)), pos: [x, 0.3, 0.14], unlit: true,
      update: (t, n) => { const k = s * (0.8 + Math.sin(t * 9 + x * 20) * 0.15 + Math.random() * 0.15); n.scl = [s, k, s]; n.pos[1] = 0.1 + 0.25 * k; n.tint = [1, 0.75 + Math.random() * 0.35, 0.8, 1]; } });
    const fireplace = group(0, 0, BACK, 0, [
      box(2.5, 1.42, 0.06, '#e6e0d2', 0, 0.71, 0.02), box(1.5, 1.02, 0.02, '#140c0a', 0, 0.51, 0.06),
      box(0.45, 1.4, 0.4, '#f2ede0', -1, 0.7, 0.2), box(0.45, 1.4, 0.4, '#f2ede0', 1, 0.7, 0.2), box(1.6, 0.36, 0.4, '#f2ede0', 0, 1.22, 0.2),
      box(2.8, 0.12, 0.55, '#d8d0bd', 0, 1.46, 0.24), box(1.1, 0.12, 0.18, '#4a2a18', 0, 0.1, 0.16),
      flame(-0.3, 0.9), flame(0, 1.25), flame(0.3, 1),
      box(0.14, 0.34, 0.14, '#d9b04c', -1.1, 1.69, 0.25), box(0.14, 0.34, 0.14, '#d9b04c', 1.1, 1.69, 0.25),
    ]);

    const warm = (l, w = 1) => [l, l * (1 - 0.06 * w), l * (1 - 0.18 * w)];
    return {
      node: [
        ...shell({ name: 'palais', floor, wall,
          floorLight: (x, z) => warm(0.42 + 0.62 * halo(x, z, 4.4), 1),
          wallLight: (y, e) => warm((0.62 + 0.32 * Math.exp(-Math.pow((y - 2.3) / 1.7, 2))) * (0.75 + 0.25 * Math.min(1, e / 2)), 0.7) }),
        // tapis bordeaux à galons dorés
        ...rug('pal', [[4.15, 3.45, '#c99a44'], [4.03, 3.33, '#5c0f1e'], [3.78, 3.08, '#c99a44'], [3.7, 3, '#7a1628']]),
        ...[-5, 5].map(x => quad(2.2, 4.4, win, x, 2.75, BACK + 0.04)),
        ...sides((x, ry, s) => [-3.4, 0.6, 4.4].map(z => quad(2.2, 4.4, win, x - s * 0.04, 2.75, z, ry))),
        ...[-6.5, -3.45, 3.45, 6.5].map(x => column(x, BACK + 0.45)),
        ...sides((x, ry, s) => [column(x - s * 0.45, -1.4), column(x - s * 0.45, 2.5)]),
        fireplace, sconce(-1.75, BACK + 0.04, 0), sconce(1.75, BACK + 0.04, 0),
        bust(-2.6, BACK + 0.6, 0.25), bust(2.6, BACK + 0.6, -0.25),
        tree(-5.75, -5.6), tree(5.75, -5.6), tree(-6.2, -2.1), tree(6.2, -2.1), tree(-6.2, 3.4), tree(6.2, 3.4),
      ],
      // lustre à bougies
      lamp: N({ pos: [0, 3.5, 0], children: [
        cyl(0.62, 0.07, '#d9b04c', 0, 0, 0, { seg: 12 }), cyl(0.34, 0.07, '#e8c565', 0, 0.28, 0, { seg: 10 }), cyl(0.1, 0.5, '#b98a3a', 0, 0.12, 0, { seg: 6, rTop: 0.05 }), box(0.03, 2.4, 0.03, '#b98a3a', 0, 1.4, 0),
        ...Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return box(0.06, 0.16, 0.06, '#fff2bd', Math.cos(a) * 0.56, 0.12, Math.sin(a) * 0.56, { unlit: true }); }),
      ] }),
      fog: { color: [0.13, 0.085, 0.07], near: 8, far: 24 }, ambient: 0.62, cine: [1.08, 1.05, 1],
    };
  }

  /* ============================================================
   *  2. LA SALLE DE CRISE — bunker, écrans géants, voyants qui clignotent
   * ============================================================ */
  function crise() {
    const floor = tex('cri-floor', 32, 32, (c, r) => {
      c.fillStyle = '#39485c'; c.fillRect(0, 0, 32, 32);
      speckle(c, r, 32, 32, 130, ['#42536a', '#313e51', '#3d4d62']);
      c.fillStyle = '#1b2533'; c.fillRect(0, 0, 32, 1); c.fillRect(0, 0, 1, 32);
      c.fillStyle = '#52657e'; c.fillRect(1, 1, 31, 1); c.fillRect(1, 1, 1, 31);
      for (const [x, y] of [[3, 3], [28, 3], [3, 28], [28, 28]]) { c.fillStyle = '#1b2533'; c.fillRect(x, y, 2, 2); }
    });
    const wall = tex('cri-wall', 64, 192, (c, r) => {
      const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      R('#4c5a6b', 0, 0, 64, 192); speckle(c, r, 64, 192, 700, ['#536274', '#455263', '#4a5868']);
      R('#2c3642', 0, 0, 1, 192); R('#62728a', 1, 0, 1, 192);
      for (const y of [40, 84, 128]) { R('#2c3642', 0, y, 64, 1); R('#62728a', 0, y + 1, 64, 1); }
      for (const y of [46, 90, 134]) for (const x of [5, 57]) { R('#2c3642', x, y, 3, 3); R('#7d8ea6', x, y, 1, 1); }
      // bande lumineuse et bande de danger
      R('#0d2836', 0, 106, 64, 8); R('#4fe3ff', 0, 108, 64, 3); R('#b8f6ff', 0, 109, 64, 1);
      R('#12161c', 0, 158, 64, 10); for (let x = -10; x < 64; x += 16) for (let k = 0; k < 10; k++) R('#e0b62c', x + k, 167 - k, 8, 1);
      R('#2e3947', 0, 168, 64, 24); R('#3a4757', 4, 173, 56, 14); for (let x = 8; x < 56; x += 5) R('#222b36', x, 176, 2, 8);
      // tuyaux
      R('#7a4a2e', 0, 22, 64, 5); R('#9c6642', 0, 23, 64, 1); R('#66727f', 0, 30, 64, 4); R('#8897a6', 0, 31, 64, 1); R('#4f2f1c', 30, 20, 5, 9);
    });
    const map = tex('cri-map', 144, 72, (c, r) => {
      c.fillStyle = '#04121c'; c.fillRect(0, 0, 144, 72);
      c.fillStyle = '#0a2a3a'; for (let x = 0; x < 144; x += 12) c.fillRect(x, 0, 1, 72); for (let y = 0; y < 72; y += 12) c.fillRect(0, y, 144, 1);
      const land = [[27, 20, 17, 9], [35, 29, 8, 6], [17, 14, 9, 5], [47, 9, 6, 4], [43, 50, 7, 12], [46, 43, 8, 6], [73, 19, 9, 6], [78, 14, 7, 5], [76, 38, 10, 8], [80, 47, 6, 9], [102, 19, 25, 9], [94, 28, 8, 6], [110, 30, 10, 6], [118, 38, 6, 4], [124, 52, 8, 5]];
      for (let y = 1; y < 72; y += 2) for (let x = 1; x < 144; x += 2)
        if (land.some(([a, b, w, h]) => ((x - a) / w) ** 2 + ((y - b) / h) ** 2 < 0.8 + r() * 0.35)) { c.fillStyle = r() < 0.2 ? '#7dffd0' : '#2fb88a'; c.fillRect(x, y, 1, 1); c.fillRect(x + 1, y, 1, 1); }
      // trajectoires de missiles
      const arc = (x0, y0, x1, y1, h) => { for (let i = 0; i <= 40; i++) { const t = i / 40; if (i % 3 === 2) continue; c.fillStyle = '#ff5a4a'; c.fillRect(Math.round(lerp(x0, x1, t)), Math.round(lerp(y0, y1, t) - Math.sin(Math.PI * t) * h), 1, 1); } };
      arc(30, 22, 74, 18, 14); arc(74, 18, 108, 24, 12); arc(44, 46, 76, 38, 10);
      P.drawText(c, 'NIVEAU D\'ALERTE : APERO', 4, 63, '#ffcf4a');
      c.fillStyle = '#1f5f74'; c.fillRect(0, 0, 144, 1); c.fillRect(0, 71, 144, 1); c.fillRect(0, 0, 1, 72); c.fillRect(143, 0, 1, 72);
    });
    const graph = tex('cri-graph', 72, 72, (c, r) => {
      c.fillStyle = '#140a12'; c.fillRect(0, 0, 72, 72);
      P.drawText(c, 'SONDAGES', 6, 5, '#ff8a7a');
      let y = 18; c.fillStyle = '#ff4a4a';
      for (let x = 4; x < 68; x++) { const ny = Math.min(60, y + (r() - 0.35) * 4); c.fillRect(x, Math.round(Math.min(y, ny)), 1, Math.max(2, Math.abs(Math.round(ny - y)))); y = ny; }
      c.fillStyle = '#5a2a3a'; c.fillRect(4, 64, 64, 1); c.fillRect(4, 16, 1, 49);
    });
    const rack = tex('cri-rack', 24, 64, (c, r) => {
      c.fillStyle = '#161c25'; c.fillRect(0, 0, 24, 64);
      for (let y = 2; y < 62; y += 6) { c.fillStyle = '#242e3b'; c.fillRect(2, y, 20, 5); for (let x = 4; x < 21; x += 3) if (r() < 0.65) { c.fillStyle = ['#4dff88', '#ffcf4a', '#ff4a4a', '#4fe3ff'][Math.floor(r() * 4)]; c.fillRect(x, y + 2, 1, 1); } }
    });
    const blink = (x, y, z, col, sp) => box(0.1, 0.1, 0.04, col, x, y, z, { unlit: true, update: (t, n) => { const k = Math.sin(t * sp + x * 3) > 0 ? 1 : 0.2; n.tint = [k, k, k, 1]; } });
    const frame = (w, h, x, y) => box(w + 0.24, h + 0.24, 0.12, '#1a222c', x, y, BACK + 0.08);
    const racks = sides((x, ry, s) => [-5.2, -4.2, -3.2, -0.6, 0.4, 3.4, 4.4].map(z => group(x - s * 0.36, 0, z, ry, [
      box(0.9, 2.2, 0.66, '#1c242f', 0, 1.1, 0), quad(0.8, 2.1, rack, 0, 1.12, 0.335),
      blink(-0.3, 2.28, 0.1, '#4dff88', 3 + z), blink(0.3, 2.28, 0.1, '#ff4a4a', 4.3 - z),
    ])));
    const console_ = (x, z, ry) => group(x, 0, z, ry, [
      box(1.5, 0.75, 0.6, '#2a3543', 0, 0.38, 0), box(1.5, 0.06, 0.7, '#3d4c5e', 0, 0.78, 0.04), box(0.6, 0.42, 0.3, '#39465a', -0.35, 1.05, -0.05),
      N({ mesh: mesh('cri-scr', () => G.quad(0.48, 0.3, '#2fb88a')), pos: [-0.35, 1.06, 0.11], unlit: true, update: (t, n) => { const k = 0.85 + Math.sin(t * 11) * 0.08; n.tint = [k, k, k, 1]; } }),
      ...[0.1, 0.25, 0.4, 0.55].map((d, i) => blink(d, 0.83, 0.2, ['#ff4a4a', '#ffcf4a', '#4dff88', '#4fe3ff'][i], 2 + i * 1.3)),
    ]);
    const beacon = (x, z) => group(x, 4, z, 0, [
      box(0.3, 0.1, 0.3, '#222b36', 0, 0.2, 0),
      cyl(0.13, 0.24, '#ff3030', 0, 0, 0, { seg: 8, unlit: true, update: (t, n) => { const k = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4 + x)); n.tint = [k, k, k, 1]; } }),
    ]);

    const cold = l => [l * 0.82, l * 0.95, l * 1.1];
    return {
      node: [
        ...shell({ name: 'crise', floor, wall,
          floorLight: (x, z) => cold(0.42 + 0.85 * halo(x, z, 4)),
          wallLight: (y, e) => cold((0.5 + 0.45 * Math.exp(-Math.pow((y - 2.6) / 1.4, 2))) * (0.75 + 0.25 * Math.min(1, e / 2))) }),
        // dalle ronde rétroéclairée
        ...rug('cri', [[3.96, 3.21, '#4fe3ff'], [3.84, 3.09, '#1c2836'], [3.42, 2.67, '#3d526b'], [3.34, 2.59, '#202e3f']]).map((n, i) => {
          if (i === 0) { n.unlit = true; n.update = time => { const k = 0.8 + Math.sin(time * 1.6) * 0.15; n.tint = [k, k, k, 1]; }; }
          return n;
        }),
        frame(4.2, 2.1, -3.6, 2.5), quad(4.2, 2.1, map, -3.6, 2.5, BACK + 0.16), frame(2.1, 2.1, 2.6, 2.5), quad(2.1, 2.1, graph, 2.6, 2.5, BACK + 0.16), frame(2.1, 2.1, 5.1, 2.5), quad(2.1, 2.1, graph, 5.1, 2.5, BACK + 0.16, 0, { tint: [0.6, 1.2, 1.6, 1] }),
        ...[[-4.7, 2.9], [-3.1, 3], [-1.9, 2.7]].map(([x, y], i) => blink(x, y, BACK + 0.2, '#ff5a4a', 3 + i)),
        ...racks, console_(-4.4, BACK + 0.6, 0), console_(-2.6, BACK + 0.6, 0), console_(2.6, BACK + 0.6, 0), console_(4.4, BACK + 0.6, 0),
        beacon(-6.3, -6), beacon(6.3, -6),
      ],
      lamp: N({ pos: [0, 3.6, 0], children: [cyl(1.1, 0.1, '#2a3543', 0, 0.08, 0, { seg: 14 }), cyl(1, 0.06, '#d8f6ff', 0, 0, 0, { seg: 14, unlit: true }), box(0.05, 2.2, 0.05, '#2a3543', 0, 1.2, 0)] }),
      fog: { color: [0.03, 0.055, 0.09], near: 7, far: 22 }, ambient: 0.55, cine: [1.15, 1.15, 1.15],
    };
  }

  /* ============================================================
   *  3. LE CASINO — néons, velours et machines à sous
   * ============================================================ */
  function casino() {
    const floor = tex('cas-floor', 32, 32, (c, r) => {
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const w = ((x >> 4) + (y >> 4)) % 2 === 0;
        c.fillStyle = w ? (r() < 0.12 ? '#c9b8d8' : '#dccbe8') : (r() < 0.12 ? '#34184a' : '#28123c');
        c.fillRect(x, y, 1, 1);
      }
    });
    const wall = tex('cas-wall', 64, 192, c => {
      const R = (col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
      const fold = ['#3a0a36', '#541049', '#75175f', '#931f72', '#75175f', '#541049', '#3f0c3a', '#2b0729'];   // plis du velours
      for (let x = 0; x < 64; x++) R(fold[x >> 1 & 7], x, 0, 1, 192);
      R('#2b0729', 0, 0, 64, 8); R('#e7b94a', 0, 8, 64, 2); for (let x = 0; x < 64; x += 8) { R('#b92d8c', x, 10, 8, 10); R('#931f72', x + 1, 20, 6, 4); R('#e7b94a', x + 2, 24, 4, 2); }
      R('#e7b94a', 0, 160, 64, 2); R('#1b0a22', 0, 162, 64, 30); R('#2a1233', 4, 167, 56, 20); R('#e7b94a', 0, 189, 64, 1);
    });
    const neon = (k, w, h, draw) => tex('neon-' + k, w, h, draw);
    const glow = (c, t, x, y, col, s) => P.drawText(c, t, x, y, col, s);
    const sign = neon('sign', 112, 34, c => {
      c.fillStyle = '#ff4fc3'; c.fillRect(0, 0, 112, 2); c.fillRect(0, 32, 112, 2); c.fillRect(0, 0, 2, 34); c.fillRect(110, 0, 2, 34);
      c.fillStyle = '#ffd1f0'; c.fillRect(1, 1, 110, 1); c.fillRect(1, 32, 110, 1);
      const t = 'LE PALACE', w = P.textWidth(t, 2);
      glow(c, t, Math.round(56 - w / 2), 10, '#58f0ff', 2);
    });
    const suit = (s, col) => neon('suit' + s, 22, 22, c => { P.drawSuit(c, s, 1, 1, 3, col); P.drawSuit(c, s, 8, 8, 1, '#ffffff'); });
    const slotS = tex('cas-slot', 32, 24, c => {
      c.fillStyle = '#120818'; c.fillRect(0, 0, 32, 24);
      for (let i = 0; i < 3; i++) { c.fillStyle = '#fff6df'; c.fillRect(2 + i * 10, 4, 8, 16); P.drawText(c, '7', 4 + i * 10, 8, '#d61e2e'); }
      c.fillStyle = '#ffcf4a'; c.fillRect(0, 12, 2, 1); c.fillRect(30, 12, 2, 1);
    });
    const hue = ['#ff4fc3', '#58f0ff', '#ffcf4a'];
    const slot = (x, z, ry, i) => group(x, 0, z, ry, [
      box(0.8, 0.9, 0.7, '#8c1530', 0, 0.45, 0), box(0.8, 0.75, 0.5, '#b01c3c', 0, 1.25, -0.08), box(0.84, 0.06, 0.74, '#e7b94a', 0, 0.9, 0.02),
      quad(0.62, 0.46, slotS, 0, 1.28, 0.18), box(0.72, 0.28, 0.4, hue[i % 3], 0, 1.76, -0.08, { unlit: true, update: (t, n) => { const k = 0.55 + 0.45 * Math.sin(t * 3 + i * 2); n.tint = [k, k, k, 1]; } }),
      box(0.05, 0.4, 0.05, '#c9c9d4', 0.46, 1.2, 0), box(0.11, 0.11, 0.11, '#ff3b3b', 0.46, 1.43, 0),
    ]);
    const buzz = (t, n) => { const k = Math.sin(t * 40) > 0.97 || Math.sin(t * 0.9) > 0.995 ? 0.35 : 1; n.tint = [k, k, k, 1]; };
    const bottles = y => Array.from({ length: 22 }, (_, i) => box(0.11, 0.24 + (i * 7 % 3) * 0.06, 0.11, ['#58f0ff', '#ff4fc3', '#ffcf4a', '#7cff6b', '#ff8a4a'][(i * 3) % 5], -2.9 + i * 0.28, y + 0.14, 0.2, { unlit: true, tint: [0.75, 0.75, 0.75, 1] }));
    const bar = group(0, 0, BACK, 0, [
      box(6.6, 1.05, 0.5, '#4a1626', 0, 0.52, 0.95), box(6.8, 0.08, 0.7, '#e7b94a', 0, 1.08, 0.95), box(6.6, 0.04, 0.02, '#ff4fc3', 0, 0.12, 1.22, { unlit: true }),
      ...[1.35, 1.85].map(y => box(6.4, 0.05, 0.3, '#2a1233', 0, y, 0.18)), ...bottles(1.37), ...bottles(1.87),
    ]);

    const mag = (l, y = 0) => [l * 1.05, l * 0.82, l * (1.08 + y)];
    return {
      node: [
        ...shell({ name: 'casino', floor, wall,
          floorLight: (x, z) => { const a = halo(x, z, 4.2), p = Math.exp(-Math.pow((Math.abs(x) - 6) / 2, 2)); return [0.3 + a * 0.5 + p * 0.45, 0.22 + a * 0.5 + p * 0.1, 0.4 + a * 0.5 + p * 0.45]; },
          wallLight: (y, e) => mag((0.55 + 0.6 * Math.exp(-Math.pow((y - 2.4) / 1.5, 2))) * (0.75 + 0.25 * Math.min(1, e / 2))) }),
        // tapis violet cerclé d'or
        ...rug('cas', [[4.1, 3.4, '#e7b94a'], [3.98, 3.28, '#3d1161'], [3.62, 2.92, '#ff4fc3'], [3.54, 2.84, '#571a86']]),
        bar, quad(3.4, 1.03, sign, -4.6, 3, BACK + 0.12, 0, { update: buzz }), quad(3.4, 1.03, sign, 4.6, 3, BACK + 0.12, 0, { update: buzz }),
        ...sides((x, ry, s) => [-5.4, -4.4, -3.4, -2.4, -0.4, 0.6, 1.6, 4.2, 5.2].map((z, i) => slot(x - s * 0.42, z, ry, i))),
        ...sides((x, ry, s) => [-4.6, -2.2, 0.2, 2.6, 5].map((z, i) => quad(0.9, 0.9, suit(i % 4, i % 2 ? '#ff4fc3' : '#58f0ff'), x - s * 0.08, 2.9, z, ry, { update: i === 1 ? buzz : null }))),
      ],
      lamp: N({ pos: [0, 3.5, 0], children: [cyl(0.75, 0.14, '#e7b94a', 0, 0.1, 0, { seg: 12 }), cyl(0.68, 0.08, '#ffd1f0', 0, 0, 0, { seg: 12, unlit: true }), cyl(0.3, 0.2, '#58f0ff', 0, -0.12, 0, { seg: 8, rTop: 0.45, unlit: true }), box(0.03, 2.2, 0.03, '#e7b94a', 0, 1.2, 0)] }),
      fog: { color: [0.08, 0.025, 0.11], near: 8, far: 24 }, ambient: 0.6, cine: [1.1, 1.08, 1.1],
    };
  }

  /* ============================================================
   *  4. LE CHALET — la pièce d'origine
   * ============================================================ */
  function chalet() {
    if (!texs.ch1) { texs.ch1 = E.texture(P.textures.floor(), true); texs.ch2 = E.texture(P.textures.wall(), true); texs.ch3 = E.texture(P.textures.flag()); }
    const wall = (x, z, ry) => N({ mesh: mesh('ch-wall', () => G.quad(24, 6, '#ffffff', 12, 2)), tex: texs.ch2, pos: [x, 3, z], rot: [0, ry, 0] });
    return {
      node: [
        N({ mesh: mesh('ch-floor', () => G.plane(30, 30, '#ffffff', 15)), tex: texs.ch1 }),
        wall(0, -6.5, 0), wall(-7, 0, HALF), wall(7, 0, -HALF), wall(0, 7, Math.PI), disc(3.6, 2.8, '#5a1018', 0.03),
        ...[-2.4, 2.4].map(x => quad(0.9, 2.4, texs.ch3, x, 3, -6.4, 0, { unlit: false })),
      ],
      lamp: N({ pos: [0, 3.5, 0], children: [cyl(0.7, 0.3, '#e8d48a', 0, 0, 0, { seg: 10, rTop: 0.25, unlit: true }), box(0.03, 2, 0.03, '#222222', 0, 1.1, 0)] }),
      fog: { color: [0.04, 0.035, 0.07], near: 4, far: 14 }, ambient: 0.5, cine: [1.3, 1.25, 1.15],
    };
  }

  const LIST = { palais: ['Le palais', palais], crise: ['La salle de crise', crise], casino: ['Le casino', casino], chalet: ['Le chalet (ancien)', chalet, true] }; // true : menu dev seulement
  root.Rooms = {
    DEFAULT: 'palais',
    // Décors proposés dans le salon (tous, avec all = true)
    names: all => Object.entries(LIST).filter(([, r]) => all || !r[2]).map(([id, [label]]) => ({ id, label })),
    has: id => Object.keys(LIST).includes(id),
    saved() { let v = null; try { v = localStorage.getItem(KEY); } catch (e) { /* ignore */ } return this.has(v) ? v : this.DEFAULT; },
    save(id) { try { localStorage.setItem(KEY, id); } catch (e) { /* ignore */ } },
    // Renvoie { node: [nœuds], lamp, fog, ambient, cine }
    build(id, engine) { E = engine; return LIST[this.has(id) ? id : this.DEFAULT][1](); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
