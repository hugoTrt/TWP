/* ============================================================
 *  Graphismes pixel (police, cartes, tapis brodé, textures)
 *  Tout est dessiné à la main dans des <canvas> basse résolution.
 * ============================================================ */
(function (root) {
  'use strict';

  /* ---------- Police pixel 5×7 ---------- */
  const G = {
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
    J: ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    7: ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    '-': ['.....', '.....', '.....', '.###.', '.....', '.....', '.....'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.....', '..#..'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    "'": ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
    ':': ['.....', '..#..', '.....', '.....', '.....', '..#..', '.....'],
    '/': ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '#....'],
    '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
  };
  const ACCENT = { 'É': 'E', 'È': 'E', 'Ê': 'E', 'À': 'A', 'Â': 'A', 'Ç': 'C', 'Ô': 'O', 'Û': 'U', 'Ù': 'U', 'Î': 'I', 'Ï': 'I' };

  function norm(ch) {
    const up = ch.toUpperCase();
    if (G[up]) return { g: up, acc: false };
    if (ACCENT[up]) return { g: ACCENT[up], acc: up === 'É' || up === 'È' || up === 'Ê' };
    return { g: ' ', acc: false };
  }
  function textWidth(str, scale = 1) { return str.length ? (str.length * 6 - 1) * scale : 0; }
  function drawText(ctx, str, x, y, color, scale = 1) {
    ctx.fillStyle = color;
    let cx = x;
    for (const ch of str) {
      const { g, acc } = norm(ch);
      const rows = G[g];
      for (let ry = 0; ry < 7; ry++)
        for (let rx = 0; rx < 5; rx++)
          if (rows[ry][rx] === '#') ctx.fillRect(cx + rx * scale, y + ry * scale, scale, scale);
      if (acc) ctx.fillRect(cx + 2 * scale, y - 2 * scale, scale * 2, scale);
      cx += 6 * scale;
    }
  }

  /* ---------- Couleurs (enseignes) en 7×7 ---------- */
  const SUIT_BMP = [
    ['..###..', '..###..', '##.#.##', '#######', '##.#.##', '...#...', '..###..'], // ♣
    ['...#...', '..###..', '.#####.', '#######', '.#####.', '..###..', '...#...'], // ♦
    ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'], // ♥
    ['...#...', '..###..', '.#####.', '#######', '#######', '.#.#.#.', '..###..'], // ♠
  ];
  const RED = '#c0172f', BLACK = '#18162a';
  const suitColor = s => (s === 1 || s === 2 ? RED : BLACK);

  function drawBmp(ctx, rows, x, y, color, scale = 1) {
    ctx.fillStyle = color;
    rows.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) if (row[rx] === '#') ctx.fillRect(x + rx * scale, y + ry * scale, scale, scale);
    });
  }
  function drawSuit(ctx, s, x, y, scale = 1, color) { drawBmp(ctx, SUIT_BMP[s], x, y, color || suitColor(s), scale); }

  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return [c, ctx];
  }
  // Petit générateur pseudo-aléatoire reproductible
  function rng(seed) {
    let h = 2166136261;
    for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function dither(ctx, x, y, w, h, color, level) {
    // remplit une zone en tramage ordonné (level 0..1)
    ctx.fillStyle = color;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++)
      if (BAYER[((y + j) & 3) * 4 + ((x + i) & 3)] / 16 < level) ctx.fillRect(x + i, y + j, 1, 1);
  }

  /* ---------- Cartes ---------- */
  const CW = 40, CH = 56;
  const RANKS = root.Rules.RANKS;

  function cardBase(ctx, paper = '#efe4cc') {
    ctx.fillStyle = '#2a1d14'; ctx.fillRect(0, 0, CW, CH);
    ctx.fillStyle = paper; ctx.fillRect(1, 1, CW - 2, CH - 2);
    // coins arrondis façon pixel
    ctx.clearRect(0, 0, 1, 1); ctx.clearRect(CW - 1, 0, 1, 1); ctx.clearRect(0, CH - 1, 1, 1); ctx.clearRect(CW - 1, CH - 1, 1, 1);
    // liseré intérieur
    ctx.fillStyle = '#b08d57';
    ctx.fillRect(3, 3, CW - 6, 1); ctx.fillRect(3, CH - 4, CW - 6, 1); ctx.fillRect(3, 3, 1, CH - 6); ctx.fillRect(CW - 4, 3, 1, CH - 6);
  }

  function corners(ctx, r, s, color) {
    const txt = RANKS[r];
    const w = textWidth(txt);
    ctx.fillStyle = '#efe4cc'; ctx.fillRect(2, 2, Math.max(w, 7) + 3, 17);
    drawText(ctx, txt, 4, 4, color);
    drawSuit(ctx, s, 4 + Math.floor((w - 7) / 2) < 3 ? 3 : 4, 12, 1, color);
    // coin opposé (tourné à 180°)
    ctx.save(); ctx.translate(CW, CH); ctx.rotate(Math.PI);
    ctx.fillStyle = '#efe4cc'; ctx.fillRect(2, 2, Math.max(w, 7) + 3, 17);
    drawText(ctx, txt, 4, 4, color);
    drawSuit(ctx, s, 4, 12, 1, color);
    ctx.restore();
  }

  function medallion(ctx, cx, cy, rad, fill, ring) {
    for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= rad - 1.2) { ctx.fillStyle = fill; ctx.fillRect(cx + x, cy + y, 1, 1); }
      else if (d <= rad + 0.3) { ctx.fillStyle = ring; ctx.fillRect(cx + x, cy + y, 1, 1); }
    }
  }

  // Portraits pixel des figures (Valet, Dame, Roi) — style « gouvernement »
  function portrait(ctx, r, s) {
    const col = suitColor(s);
    const x = 9, y = 14;  // zone 22×28
    const skin = '#f0b98d', skinD = '#c98a62';
    // costume
    ctx.fillStyle = RANKS[r] === 'V' ? '#22243a' : (RANKS[r] === 'D' ? col : '#2d2a5a');
    ctx.fillRect(x + 2, y + 18, 18, 10);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 9, y + 18, 4, 6);         // col de chemise
    // cou + tête
    ctx.fillStyle = skinD; ctx.fillRect(x + 9, y + 15, 4, 3);
    ctx.fillStyle = skin; ctx.fillRect(x + 6, y + 6, 10, 10);
    ctx.fillRect(x + 5, y + 8, 1, 5); ctx.fillRect(x + 16, y + 8, 1, 5);
    // yeux + bouche
    ctx.fillStyle = '#1b1b1b'; ctx.fillRect(x + 8, y + 10, 2, 1); ctx.fillRect(x + 12, y + 10, 2, 1);
    ctx.fillStyle = '#8a2b2b'; ctx.fillRect(x + 9, y + 13, 4, 1);
    if (RANKS[r] === 'V') {          // Valet : garde du corps, lunettes noires, oreillette
      ctx.fillStyle = '#3b2a1e'; ctx.fillRect(x + 6, y + 5, 10, 2);
      ctx.fillStyle = '#111'; ctx.fillRect(x + 7, y + 9, 3, 2); ctx.fillRect(x + 12, y + 9, 3, 2); ctx.fillRect(x + 10, y + 9, 2, 1);
      ctx.fillStyle = '#ddd'; ctx.fillRect(x + 17, y + 10, 1, 4);
      ctx.fillStyle = col; ctx.fillRect(x + 10, y + 20, 2, 6);            // cravate
    } else if (RANKS[r] === 'D') {   // Dame : chignon + collier de perles
      ctx.fillStyle = '#6b3a1e'; ctx.fillRect(x + 5, y + 4, 12, 3); ctx.fillRect(x + 4, y + 6, 2, 7); ctx.fillRect(x + 16, y + 6, 2, 7); ctx.fillRect(x + 8, y + 1, 6, 4);
      ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) ctx.fillRect(x + 7 + i * 2, y + 19, 1, 1);
      ctx.fillStyle = '#e8a0b0'; ctx.fillRect(x + 7, y + 12, 1, 1); ctx.fillRect(x + 14, y + 12, 1, 1);
    } else {                // Roi : couronne + écharpe présidentielle
      ctx.fillStyle = '#e8b923'; ctx.fillRect(x + 6, y + 3, 10, 3); ctx.fillRect(x + 6, y + 1, 1, 2); ctx.fillRect(x + 10, y, 2, 3); ctx.fillRect(x + 15, y + 1, 1, 2);
      ctx.fillStyle = col; ctx.fillRect(x + 10, y + 4, 2, 1);
      ctx.fillStyle = '#ddd'; ctx.fillRect(x + 6, y + 13, 10, 3);          // barbe grise
      ctx.fillStyle = '#8a2b2b'; ctx.fillRect(x + 9, y + 13, 4, 1);
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i < 3 ? '#2347a8' : i < 6 ? '#fff' : '#c0172f'; ctx.fillRect(x + 4 + i, y + 19 + Math.floor(i * 0.9), 2, 2); }
    }
  }

  const STAR = ['..#..', '..#..', '#####', '.###.', '##.##'];
  function star(ctx, x, y, color) { ctx.fillStyle = color; STAR.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') ctx.fillRect(x + i, y + j, 1, 1); }); }
  // La vraie carte Joker (paquet de 54) : un bouffon, rouge ou bleu
  function drawRealJoker(ctx, s) {
    const A = s ? '#c0172f' : '#2347a8', B = s ? '#f2c94c' : '#8e5bd6', GOLD = '#ffd54a';
    const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    cardBase(ctx);
    R('#1c1438', 4, 4, CW - 8, CH - 8);
    dither(ctx, 4, 4, CW - 8, CH - 8, s ? '#4a1430' : '#1d2a60', 0.45);
    // bonnet à trois grelots
    R(A, 10, 15, 5, 7); R(A, 7, 13, 5, 4); R(A, 5, 16, 4, 4); R(GOLD, 5, 20, 3, 3);
    R(B, 25, 15, 5, 7); R(B, 28, 13, 5, 4); R(B, 31, 16, 4, 4); R(GOLD, 32, 20, 3, 3);
    R(B, 15, 11, 5, 10); R(A, 20, 11, 5, 10); R(GOLD, 18, 7, 4, 4);
    R(GOLD, 12, 21, 16, 2);
    // visage
    R('#f5cfa0', 13, 23, 14, 10); R('#f5cfa0', 15, 33, 10, 2); R('#d9a878', 25, 24, 2, 9);
    R('#fff', 15, 25, 3, 3); R('#fff', 22, 25, 3, 3); R('#1b1b1b', 16, 26, 2, 2); R('#1b1b1b', 22, 26, 2, 2);
    R('#1b1b1b', 15, 24, 3, 1); R('#1b1b1b', 22, 24, 3, 1); R('#e0303f', 19, 28, 2, 2);
    R('#7a1622', 15, 31, 10, 2); R('#7a1622', 14, 30, 1, 2); R('#7a1622', 25, 30, 1, 2); R('#fff', 16, 31, 8, 1);
    // collerette
    for (let i = 0; i < 5; i++) { R(i % 2 ? A : B, 10 + i * 4, 35, 4, 3); R(i % 2 ? A : B, 11 + i * 4, 38, 2, 2); }
    drawText(ctx, 'JOKER', Math.round(20 - textWidth('JOKER') / 2), 44, '#000'); drawText(ctx, 'JOKER', Math.round(20 - textWidth('JOKER') / 2) - 1, 43, GOLD);
    R('#efe4cc', 2, 2, 9, 9); star(ctx, 4, 4, A);
    R('#efe4cc', CW - 11, CH - 11, 9, 9); star(ctx, CW - 9, CH - 9, A);
  }

  function drawCard(ctx, r, s, opts = {}) {
    const col = suitColor(s);
    const v = RANKS[r];
    if (v === 'JOKER') { drawRealJoker(ctx, s); return; }
    if (v === '7' && opts.joker !== false) {
      // Le 7, joker : fond pourpre, grelots de bouffon
      cardBase(ctx, '#efe4cc');
      ctx.fillStyle = '#3c1663'; ctx.fillRect(4, 4, CW - 8, CH - 8);
      dither(ctx, 4, 4, CW - 8, CH - 8, '#5a2490', 0.35);
      const rr = rng('7-' + s);
      ctx.fillStyle = '#ffe680';
      for (let i = 0; i < 14; i++) ctx.fillRect(5 + Math.floor(rr() * (CW - 10)), 5 + Math.floor(rr() * (CH - 10)), 1, 1);
      // bonnet de bouffon
      ctx.fillStyle = '#c0172f'; ctx.fillRect(12, 11, 6, 3); ctx.fillRect(10, 9, 3, 3);
      ctx.fillStyle = '#2f6fe0'; ctx.fillRect(22, 11, 6, 3); ctx.fillRect(27, 9, 3, 3);
      ctx.fillStyle = '#ffd54a'; ctx.fillRect(9, 8, 2, 2); ctx.fillRect(29, 8, 2, 2); ctx.fillRect(18, 10, 4, 4);
      drawText(ctx, '7', 14, 18, '#7a4a00', 3); drawText(ctx, '7', 13, 17, '#ffd54a', 3);
      ctx.fillStyle = '#ffd54a';
      [[13, 43], [20, 45], [27, 43]].forEach(([bx, by]) => ctx.fillRect(bx - 1, by - 1, 3, 3));
      ctx.fillStyle = '#c0172f'; ctx.fillRect(14, 41, 12, 1);
      corners(ctx, r, s, col);
      return;
    }
    if (v === '2') {
      // Le 2, carte suprême : fond or et couronne
      cardBase(ctx, '#efe4cc');
      ctx.fillStyle = '#f2c94c'; ctx.fillRect(4, 4, CW - 8, CH - 8);
      dither(ctx, 4, 4, CW - 8, CH - 8, '#d9a62a', 0.4);
      ctx.fillStyle = '#7a560a';
      ctx.fillRect(13, 10, 14, 4); ctx.fillRect(13, 7, 2, 3); ctx.fillRect(19, 6, 2, 4); ctx.fillRect(25, 7, 2, 3);
      ctx.fillStyle = '#c0172f'; ctx.fillRect(19, 11, 2, 2);
      drawText(ctx, '2', 14, 18, '#5a0a10', 3); drawText(ctx, '2', 13, 17, col === RED ? '#c0172f' : '#18162a', 3);
      drawSuit(ctx, s, 16, 42, 1, col);
      corners(ctx, r, s, col);
      return;
    }
    cardBase(ctx);
    corners(ctx, r, s, col);
    if (v === 'V' || v === 'D' || v === 'R') {
      ctx.fillStyle = v === 'D' ? '#f6dfe3' : '#e3e6f2';
      ctx.fillRect(8, 13, 24, 30);
      portrait(ctx, r, s);
      ctx.fillStyle = '#b08d57'; ctx.fillRect(8, 13, 24, 1); ctx.fillRect(8, 42, 24, 1);
    } else if (v === 'A') {
      // As : grande couleur entourée de lauriers
      medallion(ctx, 20, 28, 13, '#f7efd9', '#b08d57');
      ctx.fillStyle = '#3f7a2c';
      for (let a = 0; a < 12; a++) {
        const ang = Math.PI * 0.65 + a * 0.15;
        ctx.fillRect(Math.round(20 + Math.cos(ang) * 11), Math.round(28 + Math.sin(ang) * 11), 2, 1);
        ctx.fillRect(Math.round(20 - Math.cos(ang) * 11), Math.round(28 + Math.sin(ang) * 11), 2, 1);
      }
      drawSuit(ctx, s, 10, 18, 3);
    } else {
      // 6 à 10 : médaillon avec couleur et chiffre
      medallion(ctx, 20, 28, 12, s === 1 || s === 2 ? '#f9dde0' : '#dfe1ee', '#b08d57');
      drawSuit(ctx, s, 13, 19, 2);
      const t = RANKS[r];
      const w = textWidth(t);
      ctx.fillStyle = '#efe4cc'; ctx.fillRect(20 - Math.ceil(w / 2) - 2, 35, w + 4, 9);
      drawText(ctx, t, 20 - Math.ceil(w / 2), 36, col);
    }
  }

  function drawBack(ctx) {
    ctx.fillStyle = '#2a1d14'; ctx.fillRect(0, 0, CW, CH);
    ctx.fillStyle = '#1a2353'; ctx.fillRect(1, 1, CW - 2, CH - 2);
    ctx.clearRect(0, 0, 1, 1); ctx.clearRect(CW - 1, 0, 1, 1); ctx.clearRect(0, CH - 1, 1, 1); ctx.clearRect(CW - 1, CH - 1, 1, 1);
    // treillis de losanges dorés
    for (let y = 3; y < CH - 3; y++) for (let x = 3; x < CW - 3; x++) {
      if (((x + y) % 6 === 0) || ((x - y + 120) % 6 === 0)) { ctx.fillStyle = '#7a6430'; ctx.fillRect(x, y, 1, 1); }
    }
    ctx.fillStyle = '#c9a54a'; ctx.fillRect(3, 3, CW - 6, 1); ctx.fillRect(3, CH - 4, CW - 6, 1); ctx.fillRect(3, 3, 1, CH - 6); ctx.fillRect(CW - 4, 3, 1, CH - 6);
    medallion(ctx, 20, 28, 11, '#1a2353', '#e0bf5e');
    drawText(ctx, 'TWP', 12, 25, '#e0bf5e');
    ctx.fillStyle = '#e0bf5e'; ctx.fillRect(19, 19, 2, 2); ctx.fillRect(19, 35, 2, 2);
  }

  // Un joker révélé (7 ou vraie carte Joker) : il affiche la valeur qu'il a prise
  function drawJoker(ctx, r, s, as) {
    cardBase(ctx);
    ctx.fillStyle = '#3c1663'; ctx.fillRect(4, 4, CW - 8, CH - 8);
    dither(ctx, 4, 4, CW - 8, CH - 8, '#7a2fc2', 0.5);
    const t = RANKS[as];
    const w = textWidth(t, 3);
    drawText(ctx, t, 21 - w / 2, 15, '#1b0a33', 3); drawText(ctx, t, 20 - w / 2, 14, '#fff', 3);
    if (RANKS[r] === 'JOKER') star(ctx, 6, 6, '#ffd54a');
    else { drawText(ctx, '7', 6, 6, '#ffd54a'); drawSuit(ctx, s, 6, 15, 1, '#ffd54a'); }
    ctx.fillStyle = '#ffd54a';
    [[13, 44], [20, 46], [27, 44]].forEach(([bx, by]) => ctx.fillRect(bx - 1, by - 1, 3, 3));
    ctx.fillStyle = '#c0172f'; ctx.fillRect(14, 42, 12, 1);
  }

  const cache = {};
  // Le 7 est-il un joker en ce moment ? (dépend du paquet et des décrets)
  let seven = true;
  function setSeven(on) { seven = !!on; }
  function cardKey(id, opts = {}) { return 'c' + id + (id.startsWith(root.Rules.SEVEN + '-') && !(opts.joker == null ? seven : opts.joker) ? 'n' : ''); }
  function cardCanvas(id, opts = {}) {
    const key = cardKey(id, opts);
    if (cache[key]) return cache[key];
    const [c, ctx] = mk(CW, CH);
    const [r, s] = String(id).split('-').map(Number);
    drawCard(ctx, r, s, { joker: !key.endsWith('n') });
    return (cache[key] = c);
  }
  function backCanvas() {
    if (cache.back) return cache.back;
    const [c, ctx] = mk(CW, CH);
    drawBack(ctx);
    return (cache.back = c);
  }
  function jokerCanvas(id, as) {
    const key = 'j' + id + '>' + as;
    if (cache[key]) return cache[key];
    const [c, ctx] = mk(CW, CH);
    const [r, s] = String(id).split('-').map(Number);
    drawJoker(ctx, r, s, as);
    return (cache[key] = c);
  }
  const urls = {};
  function url(canvas, key) { return urls[key] || (urls[key] = canvas.toDataURL()); }
  function cardURL(id, opts = {}) { return url(cardCanvas(id, opts), cardKey(id, opts)); }
  function backURL() { return url(backCanvas(), 'back'); }
  function jokerURL(id, as) { return url(jokerCanvas(id, as), 'j' + id + '>' + as); }

  /* ---------- Logo (le même sur le tapis et à l'écran titre) ---------- */
  const LOGO_W = 220, LOGO_H = 98;
  function logoMask() {
    if (cache.logoMask) return cache.logoMask;
    const [c, ctx] = mk(LOGO_W, LOGO_H);
    const W = '#fff';
    // couronne
    const crown = ['.#.....##.....#.', '#.#...#..#...#.#', '#..#.#....#.#..#', '#...#......#...#', '#..............#', '#......##......#', '#.....#..#.....#', '#......##......#', '################', '#..............#', '################'];
    crown.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') { ctx.fillStyle = W; ctx.fillRect(94 + x * 2, 2 + y * 2, 2, 2); } });
    // étoiles
    const star = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '#.....#'];
    [[12, 30], [LOGO_W - 26, 30]].forEach(([sx, sy]) => star.forEach((row, y) => { for (let x = 0; x < 7; x++) if (row[x] === '#') { ctx.fillStyle = W; ctx.fillRect(sx + x * 2, sy + y * 2, 2, 2); } }));
    drawText(ctx, 'THE WORST', Math.floor((LOGO_W - textWidth('THE WORST', 3)) / 2), 28, W, 3);
    drawText(ctx, 'PRESIDENT', Math.floor((LOGO_W - textWidth('PRESIDENT', 4)) / 2), 56, W, 4);
    // filet et losange
    ctx.fillStyle = W;
    ctx.fillRect(24, 90, 78, 2); ctx.fillRect(LOGO_W - 102, 90, 78, 2);
    for (let i = 0; i < 5; i++) ctx.fillRect(110 - i, 87 + i, 1 + i * 2, 1), ctx.fillRect(110 - i, 95 - i, 1 + i * 2, 1);
    return (cache.logoMask = c);
  }
  // style : 'felt' (broderie dorée sur moquette) ou 'menu' (relief doré)
  function logoCanvas(style) {
    const key = 'logo:' + style;
    if (cache[key]) return cache[key];
    const m = logoMask();
    const md = m.getContext('2d').getImageData(0, 0, LOGO_W, LOGO_H).data;
    const on = (x, y) => x >= 0 && y >= 0 && x < LOGO_W && y < LOGO_H && md[(y * LOGO_W + x) * 4 + 3] > 0;
    const pad = 4;
    const [c, ctx] = mk(LOGO_W + pad * 2, LOGO_H + pad * 2);
    const rr = rng('logo' + style);
    for (let y = -pad; y < LOGO_H + pad; y++) for (let x = -pad; x < LOGO_W + pad; x++) {
      const X = x + pad, Y = y + pad;
      if (on(x, y)) {
        let col;
        if (style === 'felt') {
          col = (x + y) % 2 ? '#e2cf86' : '#c4ad62';
          if (rr() < 0.08) col = '#1d6a3a';               // fil usé
          else if (rr() < 0.05) col = '#9c8a4e';
        } else {
          const t = y / LOGO_H;
          col = t < 0.33 ? '#fff2a8' : t < 0.55 ? '#f2c94c' : t < 0.8 ? '#d9a62a' : '#b8860b';
          if (!on(x, y - 1)) col = '#fffbe0';               // arête éclairée
        }
        ctx.fillStyle = col; ctx.fillRect(X, Y, 1, 1);
      } else {
        const near = on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1);
        const shadow = on(x - 2, y - 2) || on(x - 1, y - 1);
        if (style === 'felt') {
          if (shadow) { ctx.fillStyle = 'rgba(8,40,20,.7)'; ctx.fillRect(X, Y, 1, 1); }
        } else if (near) { ctx.fillStyle = '#1a0a00'; ctx.fillRect(X, Y, 1, 1); }
        else if (shadow) { ctx.fillStyle = '#7a0f18'; ctx.fillRect(X, Y, 1, 1); }
      }
    }
    return (cache[key] = c);
  }
  function logoURL(style) { return url(logoCanvas(style), 'logo:' + style); }

  /* ---------- Tapis vert avec le titre brodé ---------- */
  function feltCanvas() {
    if (cache.felt) return cache.felt;
    const W = 352, H = 240;
    const [c, ctx] = mk(W, H);
    const rr = rng('felt');
    ctx.fillStyle = '#1d6a3a'; ctx.fillRect(0, 0, W, H);
    // texture de moquette : fibres
    for (let i = 0; i < W * H * 0.35; i++) {
      const x = Math.floor(rr() * W), y = Math.floor(rr() * H);
      ctx.fillStyle = rr() < 0.5 ? '#1a6234' : '#227642';
      ctx.fillRect(x, y, 1, 1);
    }
    // trame en diagonale
    for (let y = 0; y < H; y++) for (let x = (y % 8); x < W; x += 8) { ctx.fillStyle = 'rgba(0,0,0,.06)'; ctx.fillRect(x, y, 1, 1); }
    // usure / taches
    for (let k = 0; k < 7; k++) {
      const cx = rr() * W, cy = rr() * H, rad = 6 + rr() * 14;
      for (let y = -rad; y < rad; y++) for (let x = -rad; x < rad; x++)
        if (x * x + y * y < rad * rad && rr() < 0.45) { ctx.fillStyle = k % 3 ? '#185a31' : '#2a7a49'; ctx.fillRect(Math.floor(cx + x), Math.floor(cy + y), 1, 1); }
    }
    // double liseré cousu
    const stitch = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      for (let i = 0; i < w; i += 4) { ctx.fillRect(x + i, y, 2, 1); ctx.fillRect(x + i, y + h, 2, 1); }
      for (let j = 0; j < h; j += 4) { ctx.fillRect(x, y + j, 1, 2); ctx.fillRect(x + w, y + j, 1, 2); }
    };
    stitch(18, 14, W - 36, H - 28, '#d6c27a');
    stitch(24, 20, W - 48, H - 40, '#3f9a5c');
    // logo brodé (le même que celui de l'écran titre)
    const lg = logoCanvas('felt');
    ctx.drawImage(lg, Math.floor((W - lg.width) / 2), Math.floor((H - lg.height) / 2) - 6);
    return (cache.felt = c);
  }

  /* ---------- Textures diverses ---------- */
  function noiseTex(key, w, h, base, cols, density, grainDir) {
    if (cache[key]) return cache[key];
    const [c, ctx] = mk(w, h);
    const rr = rng(key);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    if (grainDir) {
      for (let y = 0; y < h; y++) {
        const off = Math.sin(y * 0.4) * 2;
        for (let x = 0; x < w; x++) {
          const v = Math.sin((x + off) * 0.9 + Math.sin(y * 0.13) * 3);
          if (v > 0.6) { ctx.fillStyle = cols[0]; ctx.fillRect(x, y, 1, 1); }
          else if (rr() < density) { ctx.fillStyle = cols[1 + Math.floor(rr() * (cols.length - 1))]; ctx.fillRect(x, y, 1, 1); }
        }
      }
    } else {
      for (let i = 0; i < w * h * density; i++) {
        ctx.fillStyle = cols[Math.floor(rr() * cols.length)];
        ctx.fillRect(Math.floor(rr() * w), Math.floor(rr() * h), 1, 1);
      }
    }
    return (cache[key] = c);
  }
  const textures = {
    wood: () => noiseTex('wood', 32, 32, '#6b3a22', ['#58301b', '#7a4529', '#5e331e'], 0.15, true),
    mahogany: () => noiseTex('mahogany', 32, 32, '#4a170f', ['#3a110b', '#5a2015', '#431510'], 0.15, true),
    lightwood: () => noiseTex('lightwood', 32, 32, '#b89462', ['#a3804f', '#c7a473', '#ad8a58'], 0.12, true),
    cardboard: () => {
      if (cache.cardboard) return cache.cardboard;
      const c = noiseTex('cardboard0', 32, 32, '#a77b4c', ['#9a6f42', '#b2875a', '#8f673d'], 0.3);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#c9b38a'; ctx.fillRect(0, 13, 32, 5);                  // scotch
      ctx.fillStyle = '#6e4a2a'; for (let x = 0; x < 32; x += 3) ctx.fillRect(x, 3, 1, 1);
      return (cache.cardboard = c);
    },
    metal: () => noiseTex('metal', 16, 16, '#8b9096', ['#7d8288', '#989da3'], 0.25),
    floor: () => {
      if (cache.floor) return cache.floor;
      const [c, ctx] = mk(32, 32);
      const rr = rng('floor');
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const chk = ((x >> 3) + (y >> 3)) % 2;
        ctx.fillStyle = chk ? '#4a1f24' : '#3a171c';
        if (rr() < 0.15) ctx.fillStyle = chk ? '#552429' : '#2f1216';
        ctx.fillRect(x, y, 1, 1);
      }
      return (cache.floor = c);
    },
    wall: () => {
      if (cache.wall) return cache.wall;
      const [c, ctx] = mk(32, 64);
      const rr = rng('wall');
      ctx.fillStyle = '#2d1a14'; ctx.fillRect(0, 0, 32, 64);
      ctx.fillStyle = '#3c241b'; ctx.fillRect(3, 6, 26, 24); ctx.fillRect(3, 36, 26, 22);
      ctx.fillStyle = '#1e110d'; ctx.fillRect(3, 30, 26, 1); ctx.fillRect(3, 58, 26, 1); ctx.fillRect(29, 6, 1, 24); ctx.fillRect(29, 36, 1, 22);
      ctx.fillStyle = '#b08d57'; ctx.fillRect(0, 33, 32, 1);
      for (let i = 0; i < 90; i++) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(Math.floor(rr() * 32), Math.floor(rr() * 64), 1, 1); }
      return (cache.wall = c);
    },
    leather: () => noiseTex('leather', 16, 16, '#1f4a2c', ['#1a3f25', '#245533'], 0.4),
    paper: () => {
      if (cache.paper) return cache.paper;
      const [c, ctx] = mk(16, 20);
      ctx.fillStyle = '#ece6d6'; ctx.fillRect(0, 0, 16, 20);
      ctx.fillStyle = '#8a8fa8'; for (let y = 3; y < 18; y += 3) ctx.fillRect(2, y, 8 + (y % 5), 1);
      return (cache.paper = c);
    },
    // drapeau d'origine (celui de la présidence est dessiné par js/flag.js)
    flag: () => {
      if (cache.flag) return cache.flag;
      const [c, ctx] = mk(24, 16);
      ctx.fillStyle = '#1b2a6b'; ctx.fillRect(0, 0, 24, 16);
      ctx.fillStyle = '#c0172f'; ctx.fillRect(0, 12, 24, 4);
      ctx.fillStyle = '#e8b923'; ctx.fillRect(10, 4, 4, 4); ctx.fillRect(11, 2, 2, 8); ctx.fillRect(8, 5, 8, 2);
      return (cache.flag = c);
    },
  };

  // Plaque nominative (laiton, bois…)
  function plateCanvas(text, style = 'gold') {
    const key = 'plate:' + style + ':' + text;
    if (cache[key]) return cache[key];
    const w = Math.max(32, textWidth(text) + 10), h = 13;
    const [c, ctx] = mk(w, h);
    const S = {
      gold: ['#7a5a12', '#e2bd4f', '#3b2a05'],
      silver: ['#5d6470', '#d7dde6', '#22262d'],
      wood: ['#3c2413', '#8a5a33', '#f1dcb0'],
      paper: ['#b9b2a0', '#f2eee2', '#2b2b6b'],
      cardboard: ['#6e4a2a', '#b88d5a', '#2a1a0a'],
      ink: ['#b3122e', 'rgba(0,0,0,0)', '#d61e2e'],
    }[style] || ['#333', '#888', '#fff'];
    ctx.fillStyle = S[0]; ctx.fillRect(0, 0, w, h);
    if (style === 'ink') ctx.clearRect(1, 1, w - 2, h - 2);
    else { ctx.fillStyle = S[1]; ctx.fillRect(1, 1, w - 2, h - 2); }
    if (style === 'gold' || style === 'silver') { ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(1, 1, w - 2, 1); }
    const rr = rng(key);
    drawText(ctx, text, Math.floor((w - textWidth(text)) / 2), 3, S[2]);
    if (style === 'paper' || style === 'cardboard') {
      // écriture « à la main » : on décale quelques pixels
      for (let i = 0; i < 12; i++) { ctx.fillStyle = S[0]; ctx.fillRect(Math.floor(rr() * w), Math.floor(rr() * h), 1, 1); }
    }
    return (cache[key] = c);
  }

  /* ---------- Avatars en pixels ---------- */
  // Avatar (objet) + humeur → canvas 48 × 48, mis en cache
  const avc = {}, avu = {};
  function avatarKey(a, mood) { return JSON.stringify(a) + '|' + (mood || ''); }
  function avatarCanvas(a, mood, cb) {
    const key = avatarKey(a, mood);
    if (!avc[key]) { const [c, ctx] = mk(48, 48); root.Avatar.draw(ctx, a, mood); avc[key] = c; }
    if (cb) cb(avc[key], key);
    return avc[key];
  }
  function avatarURL(a, mood, cb) {
    const key = avatarKey(a, mood);
    if (!avu[key]) avu[key] = avatarCanvas(a, mood).toDataURL();
    if (cb) cb(avu[key], key);
    return avu[key];
  }

  root.Pixel = {
    CW, CH, RANKS, drawText, textWidth, drawSuit, suitColor, rng, dither, mk,
    setSeven, cardKey, cardCanvas, backCanvas, jokerCanvas, cardURL, backURL, jokerURL,
    feltCanvas, plateCanvas, logoCanvas, logoURL, textures, avatarCanvas, avatarURL, avatarKey,
  };
})(typeof window !== 'undefined' ? window : globalThis);
