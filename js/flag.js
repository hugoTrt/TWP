/* ============================================================
 *  Le drapeau de la présidence, dessiné par l'hôte dans le salon.
 *  Un drapeau = une chaîne de 24 × 16 chiffres hexadécimaux, ligne
 *  par ligne : chaque chiffre est un numéro de couleur de PALETTE.
 *    Flag.sanitize(x), Flag.draw(canvas, drapeau), Flag.sash(drapeau)
 *    Flag.open({ flag, save(drapeau) })  ouvre l'atelier
 * ============================================================ */
(function (root) {
  'use strict';
  const W = 24, H = 16, N = W * H, KEY = 'twp-flag';
  // Ne jamais changer l'ordre : les drapeaux enregistrés s'y réfèrent.
  const PALETTE = ['#fbf7ee', '#111018', '#8a909c', '#1b2a6b', '#2f6fd6', '#6cc8f0', '#c0172f', '#ff7a2e', '#e8b923', '#fff2a8', '#27ae60', '#14532d', '#7a35c9', '#f07ab8', '#8a5a33', '#4a2c17'];
  const NAMES = ['Blanc', 'Noir', 'Gris', 'Bleu nuit', 'Bleu', 'Bleu ciel', 'Rouge', 'Orange', 'Or', 'Crème', 'Vert', 'Vert sapin', 'Violet', 'Rose', 'Marron', 'Chocolat'];
  const hex = v => v.toString(16);
  const make = f => { let s = ''; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) s += hex(f(x, y)); return s; };

  // Le drapeau d'origine du jeu
  const DEFAULT = make((x, y) => (x >= 10 && x < 14 && y >= 4 && y < 8) || (x >= 11 && x < 13 && y >= 2 && y < 10) || (x >= 8 && x < 16 && y >= 5 && y < 7) ? 8 : y >= 12 ? 6 : 3);

  /* ---------- Modèles : chaque pixel prend la couleur 0, 1 ou 2 ---------- */
  const PATTERNS = [
    ['Uni', () => 0],
    ['Bandes verticales', x => Math.floor(x / 8)],
    ['Bandes horizontales', (x, y) => y < 5 ? 0 : y < 11 ? 1 : 2],
    ['Diagonale', (x, y) => { const k = x / W + (H - 1 - y) / H; return k < 0.78 ? 0 : k < 1.18 ? 1 : 2; }],
    ['Croix nordique', (x, y) => { const m = Math.min(Math.abs(x - 8.5), Math.abs(y - 7.5)); return m < 1 ? 2 : m < 2 ? 1 : 0; }],
    ['Croix de travers', (x, y) => { const k = x * 15 / 23, m = Math.min(Math.abs(k - y), Math.abs(15 - k - y)); return m < 1 ? 2 : m < 2.2 ? 1 : 0; }],
    ['Disque', (x, y) => { const r = Math.hypot(x - 11.5, y - 7.5); return r < 4.6 ? 1 : r < 6 ? 2 : 0; }],
    ['Triangle', (x, y) => x < 11 - Math.abs(y - 7.5) * 1.3 ? 0 : y < 8 ? 1 : 2],
    ['Losange', (x, y) => { const k = Math.abs(x - 11.5) / 11 + Math.abs(y - 7.5) / 7; return k < 0.5 ? 2 : k <= 1 ? 1 : 0; }],
    ['Canton et rayures', (x, y) => x < 10 && y < 8 ? 0 : (y >> 1) % 2 ? 2 : 1],
    ['Soleil levant', (x, y) => { const dx = x - 11.5, dy = y - 7.5; return Math.hypot(dx, dy) < 3.6 ? 2 : Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 16 + 0.5) % 2; }],
    ['Damier', (x, y) => ((x >> 2) + (y >> 2)) % 2],
  ];

  /* ---------- Emblèmes (une seule couleur) ---------- */
  const EMBLEMS = [
    ['Étoile', ['.....#.....', '.....#.....', '....###....', '....###....', '###########', '.#########.', '...#####...', '...#####...', '..###.###..', '..##...##..', '.#.......#.']],
    ['Couronne', ['#....#....#', '##..###..##', '##..###..##', '###########', '###########', '##.##.##.##', '###########', '###########']],
    ['Tête de mort', ['..#######..', '.#########.', '###########', '##..###..##', '##..###..##', '#####.#####', '.####.####.', '..#######..', '..#.#.#.#..', '..#.#.#.#..']],
    ['Poing levé', ['...##.##.##', '...##.##.##', '##.##.##.##', '##.##.##.##', '##.########', '##.........', '###########', '.##########', '..########.', '..#######..', '..#######..']],
    ['Cœur', ['.###...###.', '#####.#####', '###########', '###########', '###########', '.#########.', '..#######..', '...#####...', '....###....', '.....#.....']],
    ['Pique', ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '###########', '.###.#.###.', '.....#.....', '....###....', '..#######..']],
    ['Le trou', ['...#####...', '..#######..', '.###...###.', '###.....###', '##.......##', '##.......##', '##.......##', '###.....###', '.###...###.', '..#######..', '...#####...']],
    ['HT Project', ['......##......', '.....##.......', '.....##.#.....', '....##.###....', '....##.###....', '...#####.##...', '...#.###..##..', '..##.##..###..', '.##..#...####.', '.#..##..##.##.', '##.##...#...##']],
  ];

  /* ---------- Utilitaires ---------- */
  const valid = f => typeof f === 'string' && f.length === N && /^[0-9a-f]+$/.test(f);
  const sanitize = f => valid(f) ? f : DEFAULT;
  const at = (f, i) => PALETTE[parseInt(f[i], 16)];
  // turned : drapeau à l'envers (pendant une révolution)
  function draw(canvas, flag, turned) {
    const f = sanitize(flag), ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    for (let i = 0; i < N; i++) { const y = Math.floor(i / W); ctx.fillStyle = at(f, i); ctx.fillRect(i % W, turned ? H - 1 - y : y, 1, 1); }
    return canvas;
  }
  const url = flag => draw(document.createElement('canvas'), flag).toDataURL();
  // Les trois couleurs de l'écharpe présidentielle : les plus présentes sur le drapeau
  function sash(flag) {
    const f = sanitize(flag);
    if (f === DEFAULT) return ['#2347a8', '#ffffff', '#d61e2e'];
    const n = new Array(16).fill(0);
    for (const c of f) n[parseInt(c, 16)]++;
    const top = n.map((k, i) => [k, i]).filter(e => e[0]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(e => PALETTE[e[1]]);
    if (top.length === 1) return [top[0], top[0] === PALETTE[0] ? '#e8b923' : PALETTE[0], top[0]];
    return top.length === 2 ? [top[0], top[1], top[0]] : top;
  }
  function saved() { let v = null; try { v = localStorage.getItem(KEY); } catch (e) { /* ignore */ } return sanitize(v); }
  function store(f) { try { localStorage.setItem(KEY, f); } catch (e) { /* ignore */ } }

  const Flag = root.Flag = { W, H, PALETTE, DEFAULT, valid, sanitize, draw, url, sash, saved, store, current: saved() };
  if (typeof document === 'undefined') return;

  /* ============================================================
   *  L'atelier
   * ============================================================ */
  const $ = id => document.getElementById(id);
  const sfx = k => root.SFX && root.SFX[k]();
  // px : couleurs des pixels ; slots : les 3 couleurs en main, `slot` est celle du crayon
  let ed = null;
  const patternFlag = f => make((x, y) => ed.slots[f(x, y)]);

  function open(o) {
    const f = sanitize(o.flag);
    ed = { save: o.save, px: [...f].map(c => parseInt(c, 16)), slots: [3, 0, 6], slot: 0, tool: 'pen', mirror: false, undo: [], hover: null, last: null };
    $('overlay-flag').classList.add('show');
    $('overlay-flag').querySelector('.dialog').scrollTop = 0;
    renderTools(); renderModels(); paint();
    sfx('ok');
  }
  function close() { ed = null; $('overlay-flag').classList.remove('show'); }
  const flagOf = () => ed.px.map(hex).join('');
  function remember() { ed.undo.push(ed.px.slice()); if (ed.undo.length > 60) ed.undo.shift(); }
  function setAll(flag) { remember(); ed.px = [...flag].map(c => parseInt(c, 16)); paint(); }

  /* ---------- Dessin ---------- */
  function put(x, y, c) {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    ed.px[y * W + x] = c;
    if (ed.mirror) ed.px[y * W + W - 1 - x] = c;
  }
  function line(a, b) {
    const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
    for (let i = 0; i <= n; i++) put(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n), ed.slots[ed.slot]);
  }
  function fill(x, y) {
    const c = ed.slots[ed.slot], from = ed.px[y * W + x], todo = [[x, y]];
    if (from === c) return;
    while (todo.length) {
      const [i, j] = todo.pop();
      if (i < 0 || j < 0 || i >= W || j >= H || ed.px[j * W + i] !== from) continue;
      ed.px[j * W + i] = c;
      todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
    }
  }
  // Pixels d'un emblème centré sur la case (x, y), à cheval sur le bord si besoin
  function emblemAt(k, x, y) {
    const rows = EMBLEMS[k][1], w = rows[0].length, x0 = x - (w >> 1), y0 = y - (rows.length >> 1), out = [];
    rows.forEach((r, j) => { for (let i = 0; i < w; i++) if (r[i] === '#') out.push([x0 + i, y0 + j]); });
    return out;
  }
  const isEmblem = () => typeof ed.tool === 'number';
  function paint() {
    const cv = $('flag-canvas'), S = 10;
    cv.width = W * S; cv.height = H * S;
    const ctx = cv.getContext('2d');
    ed.px.forEach((c, i) => { ctx.fillStyle = PALETTE[c]; ctx.fillRect(i % W * S, Math.floor(i / W) * S, S, S); });
    // aperçu de l'emblème, ou case visée
    if (ed.hover) {
      const [x, y] = ed.hover;
      if (isEmblem()) {
        ctx.fillStyle = PALETTE[ed.slots[ed.slot]]; ctx.globalAlpha = 0.8;
        emblemAt(ed.tool, x, y).forEach(([i, j]) => ctx.fillRect(i * S, j * S, S, S));
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = '#000'; ctx.strokeRect(x * S + 0.5, y * S + 0.5, S - 1, S - 1);
        ctx.strokeStyle = '#fff'; ctx.strokeRect(x * S + 1.5, y * S + 1.5, S - 3, S - 3);
      }
    }
    $('flag-undo').disabled = !ed.undo.length;
  }
  function undo() { if (!ed || !ed.undo.length) return; ed.px = ed.undo.pop(); sfx('cancel'); paint(); }
  function random() {
    const pool = PALETTE.map((_, i) => i);
    ed.slots = [0, 1, 2].map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    remember();
    ed.px = [...patternFlag(PATTERNS[1 + Math.floor(Math.random() * (PATTERNS.length - 1))][1])].map(c => parseInt(c, 16));
    if (Math.random() < 0.65) {
      const c = pool[Math.floor(Math.random() * pool.length)];
      emblemAt(Math.floor(Math.random() * EMBLEMS.length), 12, 8).forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < W && y < H) ed.px[y * W + x] = c; });
    }
    ed.slot = 0;
    sfx('blip');
    renderTools(); renderModels(); paint();
  }

  /* ---------- Outils, couleurs, modèles ---------- */
  function renderTools() {
    $('flag-slots').innerHTML = ed.slots.map((c, i) => `<button class="flag-slot ${i === ed.slot ? 'on' : ''}" data-slot="${i}" style="background:${PALETTE[c]}" aria-label="Couleur ${i + 1} : ${NAMES[c]}" aria-pressed="${i === ed.slot}"></button>`).join('');
    $('flag-palette').innerHTML = PALETTE.map((c, i) => `<button class="swatch ${i === ed.slots[ed.slot] ? 'on' : ''}" data-col="${i}" style="background:${c}" title="${NAMES[i]}" aria-label="${NAMES[i]}"></button>`).join('');
    document.querySelectorAll('#overlay-flag [data-tool]').forEach(b => { const on = b.dataset.tool === ed.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('flag-mirror').classList.toggle('on', ed.mirror);
    $('flag-mirror').setAttribute('aria-pressed', ed.mirror);
    const ink = PALETTE[ed.slots[ed.slot]];
    const n = parseInt(ink.slice(1), 16), light = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 130;
    $('flag-emblems').innerHTML = EMBLEMS.map(([name, rows], k) => {
      const w = rows[0].length, h = rows.length, d = rows.map((r, y) => [...r].map((c, x) => c === '#' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('');
      return `<button class="flag-emb ${ed.tool === k ? 'on' : ''}" data-emb="${k}" title="${name}" aria-label="${name}" style="background:${light ? '#1a2353' : '#cfd5ff'}"><svg viewBox="${(w - 14) / 2} ${(h - 12) / 2} 14 12" shape-rendering="crispEdges"><path d="${d}" fill="${ink}"/></svg></button>`;
    }).join('');
  }
  function renderModels() {
    $('flag-models').innerHTML = [['Drapeau d\'origine', DEFAULT], ...PATTERNS.map(([name, f]) => [name, patternFlag(f)])].map(([name, f], i) =>
      `<button class="flag-model" data-model="${i - 1}" title="${name}" aria-label="${name}"><img src="${url(f)}" alt=""></button>`).join('');
  }
  function setTool(t) { ed.tool = t; sfx('move'); renderTools(); paint(); }

  function bind() {
    const cv = $('flag-canvas');
    const cell = e => { const r = cv.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * W), Math.floor((e.clientY - r.top) / r.height * H)].map((v, i) => Math.max(0, Math.min((i ? H : W) - 1, v))); };
    cv.addEventListener('pointerdown', e => {
      if (!ed || e.button) return;
      e.preventDefault();
      const [x, y] = cell(e);
      remember();
      if (isEmblem()) { emblemAt(ed.tool, x, y).forEach(([i, j]) => put(i, j, ed.slots[ed.slot])); sfx('stamp'); }
      else if (ed.tool === 'fill') { fill(x, y); if (ed.mirror) fill(W - 1 - x, y); sfx('land'); }
      else {
        ed.last = [x, y]; line(ed.last, ed.last); sfx('type');
        try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      }
      paint();
    });
    cv.addEventListener('pointermove', e => {
      if (!ed) return;
      const c = cell(e);
      if (e.pointerType === 'mouse') ed.hover = c;
      if (ed.last) { line(ed.last, c); ed.last = c; }
      paint();
    });
    const up = () => { if (ed) ed.last = null; };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (ed) { ed.hover = null; paint(); } });

    $('overlay-flag').addEventListener('click', e => {
      if (!ed) return;
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.slot) { ed.slot = Number(d.slot); sfx('move'); renderTools(); }
      else if (d.col) { ed.slots[ed.slot] = Number(d.col); sfx('move'); renderTools(); renderModels(); }
      else if (d.tool) setTool(d.tool);
      else if (d.emb) setTool(Number(d.emb));
      else if (d.model) { const i = Number(d.model); setAll(i < 0 ? DEFAULT : patternFlag(PATTERNS[i][1])); sfx('ok'); }
      else if (b.id === 'flag-mirror') { ed.mirror = !ed.mirror; sfx('move'); renderTools(); }
      else if (b.id === 'flag-undo') undo();
      else if (b.id === 'flag-random') random();
      else if (b.id === 'flag-cancel') { sfx('cancel'); close(); }
      else if (b.id === 'flag-save') { const f = flagOf(), save = ed.save; close(); save(f); }
    });
    document.addEventListener('keydown', e => {
      if (!ed) return;
      if (e.key === 'Escape') { e.stopPropagation(); sfx('cancel'); close(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    }, true);
  }
  bind();
  Object.assign(Flag, { open, close });
})(typeof window !== 'undefined' ? window : globalThis);
