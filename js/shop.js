/* ============================================================
 *  La boutique « Au bon candidat » : le personnage essaie ses
 *  articles dans un isoloir, les rayons sont exposés en 3D à côté
 *  (ou dessous, sur un écran en hauteur).
 *    Shop.open({ name, avatar, save(name, avatar) → bool })
 * ============================================================ */
(function (root) {
  'use strict';
  const P = root.Pixel, AV = root.Avatar, SC = root.Scene, SFX = root.SFX, PE = root.Perso, GL = root.PS1GL;
  const G = GL.Geo, RGB = GL.hexToRgb;
  const $ = id => document.getElementById(id);

  // Les rayons et les réglages d'avatar (Avatar.OPTIONS) qu'on y trouve
  const RAYONS = [
    { id: 'acc', label: 'ACCESSOIRES', keys: ['acc'] },
    { id: 'hair', label: 'COIFFURE', keys: ['hair', 'hairColor'] },
    { id: 'outfit', label: 'TENUES', keys: ['outfit', 'shirt'] },
    { id: 'face', label: 'TÊTE', keys: ['face', 'skin'] },
    { id: 'look', label: 'REGARD', keys: ['eyes', 'nose'] },
    { id: 'mouth', label: 'BOUCHE', keys: ['mouth', 'beard'] },
    { id: 'bg', label: 'AFFICHE', keys: ['bg'] },
  ];
  const COLOR_NAMES = {
    skin: ['Porcelaine', 'Sable', 'Miel', 'Caramel', 'Noisette', 'Ébène'],
    hairColor: ['Noir', 'Châtain foncé', 'Châtain', 'Blond', 'Blond polaire', 'Roux', 'Gris', 'Rose', 'Bleu', 'Vert'],
    shirt: ['Bleu', 'Rouge', 'Vert', 'Orange', 'Violet', 'Bleu nuit', 'Blanc', 'Turquoise', 'Rouille'],
    bg: ['Jaune', 'Bleu ciel', 'Rose', 'Bleu glacier', 'Vert pomme', 'Pêche', 'Gris', 'Corail', 'Menthe'],
  };
  const PRICES = ['49,3 €', '2 promesses', '1 pot-de-vin', '300 voix', 'sur note de frais', '1 enveloppe', '12 parrainages', 'payé par le contribuable', '3 amendements', '1 emploi fictif', '-20 % de popularité'];
  const OFFABLE = ['acc', 'beard'];           // un second clic repose l'article
  const CELL_W = 0.62, CELL_H = 0.8, POT_W = 0.4, POT_H = 0.46, TOP = 0.42;
  const BOOTH = { x0: -1.8, x1: 1.15, h: 3.2 };
  const FOV = 32 * Math.PI / 180, WALL_Z = -1.5;

  let E = null, st = null;                    // st : boutique ouverte
  const tex = {}, meshes = {};
  const N = o => E.node(o);
  const mesh = (k, f) => meshes[k] || (meshes[k] = E.mesh(f()));
  const canvasTex = (k, c, rep) => tex[k] || (tex[k] = E.texture(c(), rep));
  const box = (...a) => PE.box(...a);
  const cyl = (r, h, col, y, rTop = r, seg = 8) => N({ mesh: mesh(['c', r, h, col, rTop, seg].join(), () => G.cyl(r, h, seg, col, rTop)), pos: [0, y, 0] });
  const quad = (w, h, t, x, y, z, o = {}) => N(Object.assign({ mesh: mesh(`q${w},${h}`, () => G.quad(w, h)), tex: t, pos: [x, y, z], unlit: true }, o));
  const plate = (text, style, h, x, y, z) => {
    const c = P.plateCanvas(text, style);
    return quad(h * c.width / c.height, h, canvasTex('p' + style + text, () => c), x, y, z);
  };
  const ease = t => 1 - Math.pow(1 - t, 3);
  const isColor = k => !!AV.OPTIONS[k].colors;
  const nameOf = (k, v) => (COLOR_NAMES[k] || AV.OPTIONS[k].styles || [])[v] || AV.OPTIONS[k].label + ' ' + (v + 1);
  const priceOf = (k, v) => OFFABLE.includes(k) && !v ? 'GRATUIT' : PRICES[(AV.KEYS.indexOf(k) * 5 + v * 7) % PRICES.length];

  /* ---------- Textures ---------- */
  function wallTex() {
    return canvasTex('wall', () => {
      const [c, x] = P.mk(32, 32);
      x.fillStyle = '#26326e'; x.fillRect(0, 0, 32, 32);
      x.fillStyle = '#2d3b80'; x.fillRect(0, 0, 16, 32);
      x.fillStyle = '#c9a24a';
      for (const [a, b] of [[7, 7], [23, 23]]) { x.fillRect(a, b - 2, 2, 6); x.fillRect(a - 2, b, 6, 2); }
      return c;
    }, true);
  }
  function floorTex() {
    return canvasTex('floor', () => {
      const [c, x] = P.mk(16, 16);
      x.fillStyle = '#d8cdb8'; x.fillRect(0, 0, 16, 16);
      x.fillStyle = '#7d2230'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8);
      return c;
    }, true);
  }
  function posterTex(k, bg, fg, lines) {
    return canvasTex('poster' + k, () => {
      const [c, x] = P.mk(64, 64);
      x.fillStyle = '#f4efe2'; x.fillRect(0, 0, 64, 64);
      x.fillStyle = bg; x.fillRect(2, 2, 60, 60);
      lines.forEach(([t, s], i) => P.drawText(x, t, Math.floor((64 - P.textWidth(t, s)) / 2), 14 + i * 20, fg, s));
      return c;
    });
  }

  /* ---------- Isoloir ---------- */
  // Rideau plissé d'une unité de large, accroché en x = 0 et tiré vers `dir`
  function curtain(dir, col) {
    return N({ unlit: true, mesh: mesh('curtain' + dir + col, () => {
      const g = { pos: [], nor: [], uv: [], col: [] }, n = 10, c = RGB(col);
      for (let i = 0; i < n; i++) {
        const xa = dir * i / n, xb = dir * (i + 1) / n, za = i % 2 ? 0.06 : -0.02, zb = i % 2 ? -0.02 : 0.06;
        const [l, r] = dir > 0 ? [[xa, za], [xb, zb]] : [[xb, zb], [xa, za]];
        const s = (i % 2) === (dir > 0 ? 0 : 1) ? 1 : 0.72;
        for (const p of [[l, 0], [r, 0], [r, 1], [l, 0], [r, 1], [l, 1]]) { g.pos.push(p[0][0], p[1], p[0][1]); g.nor.push(0, 0, 1); g.uv.push(0, 0); g.col.push(...c.map(v => v * s * (0.75 + 0.25 * p[1]))); }
      }
      return g;
    }) });
  }
  const CUR = { y: 0.62, h: 1.98, open: 0.2, shut: 0.9, x: 0.9, z: 0.1 };
  function buildBooth() {
    const metal = '#93a5c2', dark = '#5a6885';
    const back = N({ mesh: mesh('boothback', () => G.grid(1.8, 2.5, 1, 1, 6, 6, (u, v) => { const k = 1 - 0.75 * Math.hypot(u - 0.5, (v - 0.58) * 0.9); return [k, k, k]; })), pos: [0, 1.36, -0.92], unlit: true });
    const left = curtain(1, '#2f4fae'), right = curtain(-1, '#c5202f');
    const ballot = box(0.2, 0.02, 0.14, '#ffffff', -1.45, 2, 0.1, { visible: false });
    const g = N({ children: [
      box(2.1, 0.12, 1.3, '#6b4228', 0, 0.06, -0.35), box(1.5, 0.02, 1.0, '#a3182c', 0, 0.13, -0.3),
      back,
      box(0.08, 2.55, 1.05, metal, -0.94, 1.39, -0.42), box(0.08, 2.55, 1.05, metal, 0.94, 1.39, -0.42),
      box(1.96, 0.08, 1.05, dark, 0, 2.68, -0.42), box(1.96, 0.04, 0.04, '#d9c27a', 0, 2.6, 0.1),
      // enseigne tricolore
      box(2.0, 0.42, 0.1, '#1a2353', 0, 2.93, 0.06),
      box(0.12, 0.42, 0.12, '#2f4fae', -0.94, 2.93, 0.06), box(0.12, 0.42, 0.12, '#f4f1ea', -0.82, 2.93, 0.06), box(0.12, 0.42, 0.12, '#c5202f', -0.7, 2.93, 0.06),
      plate('ISOLOIR', 'gold', 0.3, 0.2, 2.93, 0.13),
      left, right,
      // l'urne, sur sa petite table
      box(0.62, 0.06, 0.5, '#8a5a33', -1.45, 0.75, -0.1), ...[-1, 1].map(s => box(0.06, 0.72, 0.4, '#5e3a1e', -1.45 + s * 0.24, 0.36, -0.1)),
      box(0.46, 0.06, 0.4, '#3a3a4c', -1.45, 0.81, -0.1), box(0.46, 0.06, 0.4, '#3a3a4c', -1.45, 1.27, -0.1), box(0.2, 0.02, 0.06, '#0c0c12', -1.45, 1.31, -0.05),
      ...[[-0.08, 0.86, 0.3], [0.07, 0.88, -0.4], [0, 0.91, 0.9]].map(([x, y, r]) => box(0.2, 0.02, 0.14, '#ffffff', -1.45 + x, y, -0.1, { rot: [0, r, 0] })),
      box(0.44, 0.42, 0.38, '#cfe6ff', -1.45, 1.04, -0.1, { tint: [1, 1, 1, 0.35] }),
      plate('VOTEZ', 'paper', 0.13, -1.45, 1.06, 0.12),
      ballot,
    ] });
    left.pos = [-CUR.x, CUR.y, CUR.z]; right.pos = [CUR.x, CUR.y, CUR.z];
    return { g, back, left, right, ballot };
  }
  function setCurtain(k) { // 0 : ouvert, 1 : fermé
    const w = CUR.open + (CUR.shut - CUR.open) * k;
    st.booth.left.scl = [w, CUR.h, 1]; st.booth.right.scl = [w, CUR.h, 1];
  }

  /* ---------- Personnage ---------- */
  function refreshChar(mood) {
    const a = st.draft;
    const head = PE.head(a, mood || null, { seed: 1 });
    head.pos = [0, 1.23 + head.top, 0.02];
    const body = PE.body(a, null, 1, true);
    body.pos = [0, 0, 0.3];
    st.head = head;
    st.char.children = [body, head];
    st.booth.back.tint = [...RGB(AV.color(a, 'bg')), 1];
  }
  const REACTIONS = ['joy', 'smug', 'shock', 'happy', 'joy', 'worried'];
  function react(m) {
    st.head.setMood(m || REACTIONS[Math.floor(Math.random() * REACTIONS.length)]);
    clearTimeout(st.moodTimer);
    const s = st;
    s.moodTimer = setTimeout(() => { if (st === s) s.head.setMood(null); }, 1100);
  }

  /* ---------- Articles ---------- */
  const MANNEQUIN = '#e6dfd2', HS = 0.52;
  const stand = h => [cyl(0.12, 0.04, '#4e331c', 0.02), cyl(0.035, h, '#6b4a2a', h / 2)];
  const bare = (o = {}) => Object.assign({}, st.draft, { hair: 0, acc: 0, beard: 0, nose: 0 }, o);
  function headOn(a, opts, extra) {
    const h = PE.head(a, null, Object.assign({ still: true }, opts));
    h.scl = [HS, HS, HS]; h.pos = [0, 0.1 + h.top * HS, 0];
    if (extra) h.inner.children.push(extra(h));
    return N({ children: [...stand(0.14), h] });
  }
  const vox = (a, part, u, o) => N(Object.assign({ mesh: PE.voxels(part + JSON.stringify([a[part === 'yeux' ? 'eyes' : part === 'bouche' ? 'mouth' : part === 'barbe' ? 'beard' : 'acc'], a.skin, a.hairColor, part === 'yeux' || part === 'bouche' ? a.hair + '.' + a.beard : '']), AV.pixels(a, part)), scl: [u, u, u], unlit: true }, o));
  // Un masque couleur peau, avec un seul élément du visage dessus
  const mask = (a, part, u = 0.016) => N({ children: [
    ...stand(0.14), box(0.5, 0.4, 0.06, AV.color(a, 'skin'), 0, 0.34, 0), vox(a, part, u, { pos: [0, 0.34, 0.04] }),
  ] });
  const none = () => N({ children: [...stand(0.14), N({ pos: [0, 0.34, 0], children: [1, -1].map(s => box(0.42, 0.08, 0.08, '#d61e2e', 0, 0, 0, { rot: [0, 0, s * Math.PI / 4] })) })] });

  const MAKE = {
    hair: v => headOn(Object.assign({}, st.draft, { hair: v, acc: 0 }), { only: ['base', 'hair'], blank: MANNEQUIN }),
    face: v => headOn(Object.assign({}, st.draft, { face: v, hair: 0, acc: 0, beard: 0 }), {}),
    acc(v) {
      const name = AV.OPTIONS.acc.styles[v], a = bare({ acc: v, face: 0 });
      if (!v) return none();
      if (name === 'Cigare') {
        const h = PE.head(a, null, { only: ['acc'], still: true }), p = h.inner.children[0].pos;
        h.inner.children = h.inner.children.slice(0, 2);
        h.scl = [1.9, 1.9, 1.9]; h.pos = [-p[0] * 1.9, 0.32 - p[1] * 1.9, -p[2] * 1.9];
        return N({ children: [...stand(0.22), h] });
      }
      if (AV.pixels(a, 'lunettes').length) {
        const px = AV.pixels(a, 'lunettes'), xs = px.map(p => p[0]), ys = px.map(p => p[1]), sh = AV.SHAPES[0], u = PE.U;
        const cx = ((Math.min(...xs) + Math.max(...xs) + 1) / 2 - 24) * u, cy = (Math.min(...ys) + Math.max(...ys) + 1) / 2;
        return headOn(a, { only: ['base'], blank: MANNEQUIN }, h => vox(a, 'lunettes', u, { pos: [cx, h.top - (cy - sh.y0) * u, 0.32] }));
      }
      return headOn(a, { only: ['base', 'ears', 'acc'].filter(p => p !== 'ears' || name === 'Boucles d\'oreilles'), blank: name === 'Boucles d\'oreilles' ? AV.color(a, 'skin') : MANNEQUIN });
    },
    outfit: v => { const b = PE.bust(Object.assign({}, st.draft, { outfit: v })); b.scl = [0.55, 0.55, 0.55]; return b; },
    eyes: v => mask(bare({ eyes: v, hair: st.draft.hair, beard: st.draft.beard, acc: 0 }), 'yeux', 0.019),
    mouth: v => mask(bare({ mouth: v }), 'bouche', 0.022),
    nose(v) {
      const h = PE.head(bare({ nose: v }), null, { only: ['nose'], still: true }), n = h.inner.children[0], k = 2.1;
      h.scl = [k, k, k]; h.pos = [-n.pos[0] * k, 0.34 - n.pos[1] * k, -n.pos[2] * k];
      return N({ children: [...stand(0.14), box(0.5, 0.4, 0.06, AV.shade(AV.color(st.draft, 'skin'), 0.8), 0, 0.34, -0.06), h] });
    },
    beard(v) {
      if (!v) return N({ children: [ // « Aucune » : un rasoir
        ...stand(0.12), N({ pos: [0, 0.32, 0], rot: [0, 0, 0.35], children: [box(0.07, 0.36, 0.07, '#2f4fae', 0, -0.05, 0), box(0.3, 0.1, 0.1, '#dfe6ee', 0, 0.17, 0.03), box(0.28, 0.02, 0.11, '#5a6885', 0, 0.2, 0.04)] }),
      ] });
      return mask(Object.assign(bare({ beard: v, face: 0 }), { hair: 1 }), 'barbe', 0.0165);
    },
    skin: v => jar(AV.OPTIONS.skin.colors[v]),
    hairColor: v => bottle(AV.OPTIONS.hairColor.colors[v]),
    shirt: v => roll(AV.OPTIONS.shirt.colors[v]),
    bg(v) { // une affiche de campagne encadrée, avec la tête du candidat
      const c = P.mk(48, 48); AV.draw(c[1], Object.assign({}, st.draft, { bg: v }));
      const k = 'bgframe' + v;
      if (tex[k]) E.updateTexture(tex[k], c[0]); else tex[k] = E.texture(c[0]);
      return N({ children: [box(0.54, 0.6, 0.05, '#c9a24a', 0, 0.33, -0.04), quad(0.46, 0.46, tex[k], 0, 0.37, 0), box(0.46, 0.07, 0.02, '#f4f1ea', 0, 0.1, -0.01)] });
    },
  };
  const jar = col => N({ children: [cyl(0.13, 0.2, col, 0.1), cyl(0.14, 0.07, '#f4f1ea', 0.235)] });
  const bottle = col => N({ children: [box(0.18, 0.24, 0.12, col, 0, 0.12, 0), box(0.12, 0.08, 0.01, '#f4f1ea', 0, 0.13, 0.065), cyl(0.04, 0.09, '#22222c', 0.28, 0.03, 6)] });
  const roll = col => N({ children: [cyl(0.12, 0.3, col, 0.16, 0.12, 10), cyl(0.03, 0.35, '#d8c49a', 0.175, 0.03, 6), box(0.16, 0.26, 0.02, AV.shade(col, 0.85), 0.06, 0.16, 0.11)] });

  /* ---------- Rayonnage ---------- */
  const groupsOf = r => r.keys.map(k => ({ key: k, color: isColor(k) && k !== 'bg', n: (AV.OPTIONS[k].colors || AV.OPTIONS[k].styles).length }));
  // Dimensions du meuble pour `cols` articles par étagère, agrandi `k` fois
  function shelfSize(r, cols, k) {
    const w = cols * CELL_W * k, pots = Math.floor(w / (POT_W * k));
    let h = TOP + 0.12;
    const groups = groupsOf(r).map(g => {
      // rangées équilibrées : jamais un article tout seul sur son étagère
      const rows = Math.ceil(g.n / (g.color ? pots : cols)), per = Math.ceil(g.n / rows);
      h += rows * (g.color ? POT_H : CELL_H) * k;
      return Object.assign({ per, rows }, g);
    });
    return { w, h, k, cols, groups };
  }
  // Choisit la disposition qui montre tout le plus gros possible
  function layout() {
    const r = RAYONS[st.rayon], view = $('shop-view'), W = view.clientWidth || 1, H = view.clientHeight || 1;
    let best = null;
    for (const stacked of [false, true]) for (let cols = 3; cols <= 11; cols++) for (const k of [1, 1.2, 1.4, 1.6]) {
      const z = shelfSize(r, cols, k), bw = BOOTH.x1 - BOOTH.x0;
      const w = stacked ? Math.max(bw, z.w + 0.2) : bw + 0.3 + z.w + 0.2;
      const h = stacked ? BOOTH.h + z.h : Math.max(BOOTH.h, z.h);
      const s = Math.min(W / w, H / h) * 0.96, score = s * Math.pow(k, 0.7);
      if (!best || score > best.score * 1.001) best = { score, s, stacked, z, w, h };
    }
    const { stacked, z, w, h } = best;
    const mid = (BOOTH.x0 + BOOTH.x1) / 2;
    best.floor = stacked ? -z.h : 0;
    best.sx = stacked ? mid : BOOTH.x1 + 0.4 + z.w / 2;  // axe du meuble
    best.cx = stacked ? mid : BOOTH.x0 + w / 2;
    best.cy = best.floor + h / 2;
    return best;
  }
  function buildShelf() {
    const L = st.layout, z = L.z, r = RAYONS[st.rayon];
    const wood = '#8a5a33', dark = '#5e3a1e', ch = [];
    const W = z.w + 0.2, depth = 0.62;
    ch.push(N({ mesh: mesh(`sb${W},${z.h}`, () => G.grid(W, z.h, 1, 1, 4, 4, (u, v) => { const k = 0.75 + v * 0.45; return [0.42 * k, 0.3 * k, 0.24 * k]; })), pos: [0, z.h / 2, -depth], unlit: true }));
    for (const s of [-1, 1]) ch.push(box(0.1, z.h, depth, dark, s * W / 2, z.h / 2, -depth / 2));
    ch.push(box(W, 0.12, depth, wood, 0, 0.06, -depth / 2));
    // fronton
    const top = z.h - TOP / 2;
    ch.push(box(W + 0.1, TOP, 0.16, '#1a2353', 0, top, -0.06), box(W + 0.1, 0.04, 0.18, '#f2c94c', 0, top - TOP / 2 + 0.02, -0.06), plate('RAYON ' + r.label, 'gold', 0.27, 0, top + 0.02, 0.03));
    st.items = [];
    let y = z.h - TOP;
    for (const g of z.groups) {
      const cw = g.color ? POT_W * z.k : CELL_W * z.k, rh = g.color ? POT_H * z.k : CELL_H * z.k;
      for (let row = 0; row < g.rows; row++) {
        y -= rh;
        const py = y + 0.06;                                // dessus de la planche
        ch.push(box(W, 0.12, depth, wood, 0, y, -depth / 2));
        const count = Math.min(g.per, g.n - row * g.per);
        for (let i = 0; i < count; i++) {
          const v = row * g.per + i, x = (i - (count - 1) / 2) * cw;
          const model = MAKE[g.key](v);
          const spin = N({ children: [model] });
          const disc = cyl(g.color ? 0.17 : 0.26, 0.03, '#ffe27a', 0.015, g.color ? 0.17 : 0.26, 12);
          disc.unlit = true;
          const glow = quad(cw / z.k * 0.96, rh / z.k * 0.82, null, 0, rh / z.k * 0.42, -depth / z.k * 0.5, { tint: [1, 0.86, 0.35, 0.4] });
          ch.push(N({ pos: [x, py, -depth * 0.46], scl: [z.k, z.k, z.k], children: [glow, disc, spin] }));
          st.items.push({ key: g.key, v, x, y: py + rh * 0.4, r: cw * 0.5, h: rh * 0.46, spin, disc, glow, size: 1, turn: 0 });
        }
      }
    }
    st.shelf.children = ch;
  }
  function relayout(jump) {
    const key = [st.rayon, $('shop-view').clientWidth, $('shop-view').clientHeight, innerHeight].join();
    if (st.layoutKey === key) return;
    st.layoutKey = key;
    const L = st.layout = layout();
    const view = $('shop-view').getBoundingClientRect(), cv = E.canvas.getBoundingClientRect();
    // caméra de face : 1 m dans le plan z = 0 mesure exactement L.s pixels
    const d = cv.height / 2 / (L.s * Math.tan(FOV / 2));
    const vx = view.left + view.width / 2 - cv.width / 2, vy = view.top + view.height / 2 - cv.height / 2;
    st.camTo = [L.cx - vx / L.s, L.cy + vy / L.s, d];
    if (jump || !st.cam) st.cam = [st.camTo[0], st.camTo[1], d * 1.35];
    st.floor.pos = [0, L.floor, 0];
    st.ledge.visible = L.stacked;
    st.ledge.pos = [L.sx, -0.02, 0];
    st.ledge.scl = [Math.max(L.w, 3) + 0.4, 1, 1];
    buildShelf();
  }

  /* ---------- Essayages ---------- */
  function apply(change, quick) {
    st.draft = AV.sanitize(Object.assign({}, st.draft, change));
    renderTabs();
    if (quick) { refreshChar(); buildShelf(); return; }
    buildShelf();
    // le rideau se ferme, on se change, le rideau se rouvre
    SFX.throw();
    st.curtain = { t0: performance.now(), from: st.curtainK, done: false };
  }
  function pick(it) {
    const on = st.draft[it.key] === it.v;
    if (on && !(OFFABLE.includes(it.key) && it.v)) { SFX.move(); react(); return; }
    const v = on ? 0 : it.v;
    SFX.ok();
    apply({ [it.key]: v }, isColor(it.key));
    st.cursor = { key: it.key, v };
    st.tipUntil = performance.now() + 2200;
  }
  function random() {
    SFX.blip();
    apply(AV.random(), false);
    react('shock');
  }
  function setRayon(i, sound = true) {
    if (i === st.rayon) return;
    st.rayon = i; st.hover = null; st.cursor = null;
    if (sound) SFX.throw();
    renderTabs();
    relayout();
    st.slide = performance.now();
  }
  function step(d) {
    if (!st.items.length) return;
    const c = st.cursor || { key: st.items[0].key, v: st.draft[st.items[0].key] };
    const i = st.items.findIndex(x => x.key === c.key && x.v === c.v);
    const it = st.items[(i + d + st.items.length) % st.items.length];
    st.cursor = { key: it.key, v: it.v };
    if (st.draft[it.key] !== it.v) pick(it); else { SFX.move(); st.tipUntil = performance.now() + 2200; }
  }

  function renderTabs() {
    $('shop-tabs').innerHTML = RAYONS.map((r, i) => `<button class="btn small shop-tab ${i === st.rayon ? 'on' : ''}" data-r="${i}" aria-pressed="${i === st.rayon}">${r.label}</button>`).join('');
  }

  /* ---------- Chaque image ---------- */
  const itemWorld = it => [st.shelf.pos[0] + it.x, st.shelf.pos[1] + it.y, -0.3];
  const pxPerM = () => st.layout.s * st.camTo[2] / (st.cam[2] + 0.3);
  function itemAt(px, py) {
    let best = null, bd = 1;
    const s = pxPerM();
    for (const it of st.items) {
      const p = E.project(itemWorld(it));
      const d = Math.max(Math.abs(px - p.x) / (it.r * s), Math.abs(py - p.y) / (it.h * s));
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }
  function onChar(px, py) {
    const a = E.project([-0.9, 2.5, -0.3]), b = E.project([0.9, 0.1, -0.3]);
    return px > a.x && px < b.x && py > a.y && py < b.y;
  }
  function frame(t) {
    const now = performance.now(), dt = Math.min(0.1, (now - st.last) / 1000);
    st.last = now;
    E.fog = { color: [0.05, 0.05, 0.12], near: 60, far: 90 };
    E.clear = [0.05, 0.05, 0.12]; E.ambient = 0.6; E.global = [1.06, 1.04, 1];
    relayout();
    const L = st.layout, f = 1 - Math.pow(0.002, dt);

    // rideau
    if (st.curtain) {
      const c = st.curtain, k = (now - c.t0);
      if (k < 190) st.curtainK = c.from + (1 - c.from) * ease(k / 190);
      else {
        if (!c.done) { c.done = true; refreshChar(); react(); SFX.blip(); }
        st.curtainK = 1 - ease(Math.min(1, Math.max(0, (k - 260) / 340)));
        if (k > 600) st.curtain = null;
      }
    }
    setCurtain(st.curtainK);

    // meuble qui glisse en changeant de rayon
    const sl = 1 - ease(Math.min(1, (now - st.slide) / 420));
    st.shelf.pos = [L.sx + (L.stacked ? 0 : sl * 9), L.floor - (L.stacked ? sl * 5 : 0), 0.3];

    // personnage : se balance doucement, ou suit le doigt
    if (!st.drag) st.spin += (Math.round(st.spin / (Math.PI * 2)) * Math.PI * 2 - st.spin) * (now - st.dragEnd > 1500 ? f * 0.5 : 0);
    st.char.rot = [0, st.spin + Math.sin(t * 0.8) * 0.22, 0];

    // articles
    for (const it of st.items) {
      const on = st.draft[it.key] === it.v, hov = st.hover && st.hover.key === it.key && st.hover.v === it.v;
      it.disc.visible = it.glow.visible = on;
      it.size += ((hov ? 1.16 : 1) - it.size) * f;
      it.spin.scl = [it.size, it.size, it.size];
      it.spin.rot = [0, on || hov ? Math.sin(t * 2.2) * 0.6 : 0, 0];
      it.spin.pos = [0, hov ? Math.abs(Math.sin(t * 6)) * 0.03 : 0, 0];
    }

    // caméra
    st.cam = st.cam.map((v, i) => v + (st.camTo[i] - v) * f);
    st.mx += (st.tx - st.mx) * f * 0.6; st.my += (st.ty - st.my) * f * 0.6;
    const [x, y, d] = st.cam;
    Object.assign(E.camera, { pos: [x + st.mx * 0.5 + Math.sin(t * 0.5) * 0.06, y - st.my * 0.25, d], target: [x, y, 0], fov: FOV, shake: 0 });
    tip(now);
  }
  function tip(now) {
    const el = $('shop-tip');
    let it = st.hover;
    if (!it && st.cursor && now < st.tipUntil) it = st.items.find(x => x.key === st.cursor.key && x.v === st.cursor.v);
    else if (it) it = st.items.find(x => x.key === it.key && x.v === it.v);
    const key = it ? it.key + it.v + (st.draft[it.key] === it.v) : '';
    if (key !== st.tipKey) {
      st.tipKey = key;
      el.classList.toggle('show', !!it);
      if (it) el.innerHTML = `<i>${AV.OPTIONS[it.key].label.toUpperCase()}</i><b>${nameOf(it.key, it.v)}</b><span>${st.draft[it.key] === it.v ? 'PORTÉ' : priceOf(it.key, it.v)}</span>`;
    }
    if (!it || !E.view) return;
    const p = E.project(itemWorld(it)), v = $('shop-view').getBoundingClientRect(), half = el.offsetWidth / 2, h = el.offsetHeight;
    let top = p.y - v.top - it.h * pxPerM() - h - 4;
    if (top < 2) top = p.y - v.top + it.h * pxPerM() + 4;
    el.style.left = Math.round(Math.max(half + 6, Math.min(v.width - half - 6, p.x - v.left))) + 'px';
    el.style.top = Math.round(Math.max(2, Math.min(v.height - h - 2, top))) + 'px';
  }

  /* ---------- Ouverture et fermeture ---------- */
  function buildWorld() {
    st.booth = buildBooth();
    st.char = N({ pos: [0, 0.5, -0.56], scl: [0.92, 0.92, 0.92] });
    st.shelf = N({});
    const wall = N({ mesh: mesh('shopwall', () => G.grid(40, 20, 40, 20, 1, 1, (u, v) => { const k = 0.55 + 0.45 * Math.sin(Math.min(1, Math.max(0, v)) * Math.PI); return [k, k, k]; })), tex: wallTex(), pos: [2, 0, WALL_Z], unlit: true });
    st.floor = N({ children: [
      N({ mesh: mesh('shopfloor', () => G.grid(40, 12, 40, 12, 1, 1, () => [0.8, 0.8, 0.8])), tex: floorTex(), pos: [2, 0, WALL_Z + 6], rot: [-Math.PI / 2, 0, 0], unlit: true }),
      box(40, 0.22, 0.06, '#5e3a1e', 2, 0.11, WALL_Z + 0.03),
    ] });
    st.ledge = N({ children: [box(1, 0.06, 1.65, '#6b4228', 0, 0, -0.6), box(1, 0.04, 0.04, '#f2c94c', 0, 0.01, 0.23)] });
    const posters = [
      quad(0.9, 0.9, posterTex('a', '#c5202f', '#ffffff', [['SOLDES', 1], ['-49.3', 2]]), -2.1, 2.2, WALL_Z + 0.02, { rot: [0, 0, 0.05] }),
    ];
    st.root = N({ children: [wall, st.floor, st.ledge, ...posters, st.booth.g, st.char, st.shelf] });
  }

  function open(o) {
    E = SC.state.E;
    if (st) close();
    st = {
      opts: o, draft: AV.sanitize(o.avatar), rayon: 0, items: [], hover: null, cursor: null, tipUntil: 0, tipKey: '',
      curtain: null, curtainK: 1, slide: performance.now(), spin: 0, drag: null, dragEnd: 0,
      tx: 0, ty: 0, mx: 0, my: 0, last: performance.now(), saving: false,
    };
    document.body.classList.add('shopping');
    $('shop').classList.add('show');
    $('shop-name').value = o.name;
    renderTabs();
    buildWorld();
    relayout(true);
    refreshChar();
    // le rideau est fermé, puis s'ouvre sur le personnage
    st.curtain = { t0: performance.now() + 250, from: 1, done: false };
    const fine = root.matchMedia && root.matchMedia('(pointer: fine)').matches;
    SC.setStage({ root: st.root, pixel: Math.min(innerWidth, innerHeight) < 600 ? 1.4 : 2, maxW: 760, frame });
    if (fine || !o.name) setTimeout(() => { if (st) $('shop-name').focus(); }, 60);
  }
  function close() {
    if (!st) return;
    clearTimeout(st.moodTimer);
    if (SC.state.stage && SC.state.stage.root === st.root) SC.setStage(null);
    st = null;
    $('shop').classList.remove('show');
    $('shop-tip').classList.remove('show');
    document.body.classList.remove('shopping');
    $('shop-name').blur();
  }
  function save() {
    if (!st || st.saving) return;
    if (!st.opts.save($('shop-name').value, st.draft)) { $('shop-name').focus(); return; }
    // a voté ! le bulletin tombe dans l'urne avant de refermer
    const s = st, b = st.booth.ballot, t0 = performance.now();
    s.saving = true;
    react('joy');
    b.visible = true;
    b.update = () => { const k = Math.min(1, (performance.now() - t0) / 450); b.pos = [-1.45, 2.1 - k * k * 1.1, -0.05]; b.rot = [k * 1.4, k * 2, 0]; b.visible = k < 1; };
    setTimeout(() => SFX.stamp(), 430);
    setTimeout(() => { if (st === s) close(); }, 800);
  }
  function cancel() { if (st && !st.saving) { SFX.cancel(); close(); } }

  /* ---------- Souris, doigt, clavier ---------- */
  function bind() {
    const view = $('shop-view');
    $('btn-shop-random').onclick = () => { if (st && !st.saving) random(); };
    $('btn-shop-cancel').onclick = cancel;
    $('btn-shop-save').onclick = save;
    $('shop-name').addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
    $('shop-tabs').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b && st) setRayon(Number(b.dataset.r)); });
    view.addEventListener('pointerdown', e => {
      if (!st || st.saving) return;
      if (document.activeElement) document.activeElement.blur();
      st.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, spin: st.spin, char: onChar(e.clientX, e.clientY), moved: false };
      try { view.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    view.addEventListener('pointermove', e => {
      if (!st) return;
      const g = st.drag;
      if (g && g.id === e.pointerId) {
        if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) g.moved = true;
        if (g.char && g.moved) st.spin = g.spin + (e.clientX - g.x) * 0.012;
      }
      if (e.pointerType === 'mouse') {
        st.tx = e.clientX / innerWidth - 0.5; st.ty = e.clientY / innerHeight - 0.5;
        const h = g && g.moved ? null : itemAt(e.clientX, e.clientY);
        if (h && (!st.hover || st.hover.key !== h.key || st.hover.v !== h.v)) SFX.move();
        st.hover = h;
        view.style.cursor = h || onChar(e.clientX, e.clientY) ? 'pointer' : '';
      }
    });
    view.addEventListener('pointerup', e => {
      if (!st || !st.drag || st.drag.id !== e.pointerId) return;
      const g = st.drag;
      st.drag = null; st.dragEnd = performance.now();
      if (g.moved || st.saving) return;
      const it = itemAt(e.clientX, e.clientY);
      if (it) pick(it); else if (onChar(e.clientX, e.clientY)) { SFX.blip(); react(); }
    });
    view.addEventListener('pointercancel', () => { if (st) { st.drag = null; st.dragEnd = performance.now(); } });
    view.addEventListener('pointerleave', () => { if (st) st.hover = null; });
    document.addEventListener('keydown', e => {
      if (!st || st.saving) return;
      if (e.key === 'Escape') { e.stopPropagation(); cancel(); return; }
      if (e.target.tagName === 'INPUT') return;
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], r = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!d && !r) return;
      e.preventDefault(); e.stopPropagation();
      if (d) step(d); else setRayon((st.rayon + r + RAYONS.length) % RAYONS.length);
    }, true);
  }
  bind();

  root.Shop = { open, close, isOpen: () => !!st, current: () => st && { avatar: st.draft, name: $('shop-name').value } };
})(typeof window !== 'undefined' ? window : globalThis);
