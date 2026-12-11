/* ============================================================
 *  Avatars personnalisables, dessinés pixel par pixel (48 × 48)
 *  draw()  : portrait complet, pour l'interface
 *  face()  : visage « à plat », plaqué sur les têtes 3D
 *  torso() : vêtement, plaqué sur les bustes 3D
 * ============================================================ */
(function (root) {
  'use strict';

  // Les valeurs absentes d'un ancien profil valent 0 : n'ajouter des styles qu'en fin de liste.
  const OPTIONS = {
    face:  { label: 'Tête', styles: ['Ronde', 'Carrée', 'Longue', 'Poire', 'Pointue'] },
    skin:  { label: 'Peau', colors: ['#ffe0bd', '#f5cfa0', '#e0ac69', '#c68642', '#8d5524', '#5c3a1e'] },
    hair:  { label: 'Coiffure', styles: ['Chauve', 'Court', 'Mèche', 'Long', 'Crête', 'Afro', 'Chignon', 'Bouclé', 'Banane', 'Dégarni', 'Perruque'] },
    hairColor: { label: 'Couleur des cheveux', colors: ['#2b2422', '#4a2c17', '#8b5a2b', '#d4a253', '#eedc9a', '#b5452b', '#a0a4a8', '#e05fa0', '#3a7bd5', '#2ecc71'] },
    eyes:  { label: 'Yeux', styles: ['Normaux', 'Joyeux', 'Clin d\'œil', 'Fatigués', 'Étonnés', 'Méfiants'] },
    nose:  { label: 'Nez', styles: ['Petit', 'Patate', 'Long', 'Retroussé', 'Rougeaud'] },
    mouth: { label: 'Bouche', styles: ['Sourire', 'Rire', 'Neutre', 'Oh !', 'Langue', 'Moqueur', 'Dent en or'] },
    beard: { label: 'Pilosité', styles: ['Aucune', 'Barbe', 'Moustache', 'Bouc', 'Barbe de 3 jours', 'Guidon'] },
    acc:   { label: 'Accessoire', styles: ['Aucun', 'Lunettes', 'Lunettes de soleil', 'Casquette', 'Couronne', 'Bandeau', 'Boucles d\'oreilles', 'Bonnet', 'Monocle', 'Cigare', 'Haut-de-forme'] },
    outfit: { label: 'Style de tenue', styles: ['Costume', 'T-shirt', 'Col roulé', 'Hawaïenne', 'Militaire'] },
    shirt: { label: 'Couleur de tenue', colors: ['#2e86de', '#e74c3c', '#27ae60', '#f39c12', '#8e44ad', '#2c3e50', '#ecf0f1', '#16a085', '#d35400'] },
    bg:    { label: 'Fond', colors: ['#f6d365', '#a1c4fd', '#fbc2eb', '#c2e9fb', '#d4fc79', '#ffd8b1', '#cfd9df', '#ff9a9e', '#b8f2e6'] },
  };
  const KEYS = Object.keys(OPTIONS);
  const size = k => (OPTIONS[k].colors || OPTIONS[k].styles).length;
  const style = (a, k) => OPTIONS[k].styles[a[k]];
  const color = (a, k) => OPTIONS[k].colors[a[k]];

  function random() {
    const a = {}, r = n => Math.floor(Math.random() * n);
    KEYS.forEach(k => { a[k] = r(size(k)); });
    // des têtes crédibles la plupart du temps, improbables de temps en temps
    if (Math.random() < 0.75) a.hairColor = r(7);
    if (Math.random() < 0.35) a.acc = 0;
    if (Math.random() < 0.4) a.beard = 0;
    if (a.nose === 4 && Math.random() < 0.7) a.nose = r(4);   // les nez rouges, avec modération
    return a;
  }
  // Nettoie un avatar reçu du réseau (évite les valeurs bizarres)
  function sanitize(a) {
    const out = {};
    KEYS.forEach(k => {
      const v = a && Number.isInteger(a[k]) ? a[k] : 0;
      out[k] = Math.min(Math.max(v, 0), size(k) - 1);
    });
    return out;
  }

  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hex = c => '#' + c.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
  const shade = (h, f) => hex(rgb(h).map(v => v * f));
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };

  // Humeurs : remplacent temporairement yeux, sourcils et bouche
  const MOODS = {
    joy:     { eyes: 'Joyeux', mouth: 'Rire', brow: 'haut' },
    happy:   { eyes: 'Normaux', mouth: 'Sourire', brow: 'haut' },
    smug:    { eyes: 'Fatigués', mouth: 'Moqueur', brow: 'narquois' },
    meh:     { eyes: 'Fatigués', mouth: 'Neutre', brow: 'plat' },
    worried: { eyes: 'Étonnés', mouth: 'Grimace', brow: 'triste', sweat: true },
    sad:     { eyes: 'Tristes', mouth: 'Triste', brow: 'triste', tears: true },
    focus:   { eyes: 'Méfiants', mouth: 'Neutre', brow: 'fâché' },
    shock:   { eyes: 'Étonnés', mouth: 'Oh !', brow: 'haut' },
  };

  /* ---------- Calque de pixels ---------- */
  const SZ = 48;
  class Layer {
    constructor() { this.p = new Array(SZ * SZ).fill(null); }
    has(x, y) { return x >= 0 && y >= 0 && x < SZ && y < SZ && this.p[y * SZ + x] != null; }
    set(x, y, c) { if (x >= 0 && y >= 0 && x < SZ && y < SZ) this.p[y * SZ + x] = c; return this; }
    rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); return this; }
    mir(x, y, w, h, c) { return this.rect(x, y, w, h, c).rect(SZ - x - w, y, w, h, c); }   // avec son symétrique
    row(y, hw, c) { return this.rect(24 - hw, y, hw * 2, 1, c); }                           // ligne centrée
    ell(cx, cy, rx, ry, c) { for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, c); return this; }
    each(f) { for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) if (this.has(x, y)) f(x, y, this.p[y * SZ + x]); return this; }
    // Relief : bord haut-gauche éclairé, bord bas-droit dans l'ombre
    bevel(c, hi, lo) {
      const out = [];
      this.each((x, y, v) => {
        if (v !== c) return;
        if (!this.has(x + 1, y) || !this.has(x, y + 1) || !this.has(x + 2, y)) out.push([x, y, lo]);
        else if (!this.has(x - 1, y) || !this.has(x, y - 1)) out.push([x, y, hi]);
      });
      out.forEach(o => this.set(...o));
      return this;
    }
    outline(c) {
      const out = [];
      for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++)
        if (!this.has(x, y) && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) out.push([x, y, c]);
      out.forEach(o => this.set(...o));
      return this;
    }
    draw(ctx) { this.each((x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); }); }
  }
  function rng(seed) { let h = seed * 7919 + 17; return () => { h = (h * 16807) % 2147483647; return h / 2147483647; }; }

  /* ---------- Formes de tête ---------- */
  // y0, y1 : haut et bas ; a, b : demi-largeurs en haut et en bas ; n : 2 = rond, 10 = carré
  const SHAPES = [
    { y0: 11, y1: 38, a: 12.6, b: 12.2, n: 2.6 },
    { y0: 11, y1: 38, a: 11.8, b: 12.4, n: 8 },
    { y0: 8, y1: 40, a: 10.4, b: 10.2, n: 3.4 },
    { y0: 11, y1: 39, a: 9.4, b: 14, n: 4 },
    { y0: 10, y1: 40, a: 14.4, b: 6.6, n: 4.4 },
  ];
  // Demi-largeur de la tête à la hauteur t (0 = sommet, 1 = menton)
  function halfWidth(sh, t) {
    t = Math.min(0.985, Math.max(0.015, t));
    return (sh.a + (sh.b - sh.a) * t) * Math.pow(1 - Math.pow(Math.abs(2 * t - 1), sh.n), 0.45);
  }
  const hwAt = (sh, y) => Math.max(3, Math.round(halfWidth(sh, (y + 0.5 - sh.y0) / (sh.y1 - sh.y0 + 1))));

  const INK = '#241a1c', WHITE = '#fbf7ee', GOLD = '#f4c430';

  /* ---------- Traits du visage ---------- */
  function drawFeatures(L, a, mood, o) {
    const md = MOODS[mood] || null;
    const skin = color(a, 'skin'), sD = shade(skin, 0.78), sDD = shade(skin, 0.6), sH = mix(skin, '#ffffff', 0.3);
    const hc = hairColorOf(a), hairD = shade(hc, 0.72);
    const acc = style(a, 'acc'), beard = style(a, 'beard');
    // o.only : ne garder qu'un élément du visage (articles de la boutique)
    let kept = null;
    const done = part => { if (o.only) { if (part === o.only) kept = L.p.slice(); L.p.fill(null); } };

    // joues
    const blush = mix(skin, '#ff5a5a', 0.28);
    L.mir(13, 29, 3, 2, blush);

    done('joues');

    /* Yeux */
    const eyes = o.blink ? 'Fermés' : md ? md.eyes : style(a, 'eyes');
    const arc = x => [[0, 25], [1, 24], [2, 23], [3, 23], [4, 24], [5, 25]].forEach(([d, y]) => L.rect(x + d, y, 1, 2, INK));
    const eye = x => { L.rect(x, 22, 6, 5, WHITE).rect(x, 21, 6, 1, INK).rect(x + 2, 23, 3, 3, INK).set(x + 2, 23, WHITE).rect(x, 27, 6, 1, sD); };
    if (eyes === 'Fermés') L.mir(15, 24, 6, 1, INK);
    else if (eyes === 'Joyeux') { arc(15); arc(27); }
    else if (eyes === 'Clin d\'œil') { eye(15); arc(27); }
    else if (eyes === 'Fatigués') L.mir(15, 21, 6, 3, sD).mir(15, 24, 6, 1, INK).mir(15, 25, 6, 2, WHITE).rect(17, 25, 2, 2, INK).rect(29, 25, 2, 2, INK).mir(15, 28, 5, 1, sDD);
    else if (eyes === 'Étonnés') L.mir(14, 20, 8, 8, INK).mir(15, 21, 6, 6, WHITE).rect(17, 23, 2, 2, INK).rect(29, 23, 2, 2, INK);
    else if (eyes === 'Méfiants') L.mir(15, 23, 6, 1, INK).mir(15, 24, 6, 2, WHITE).rect(18, 24, 2, 2, INK).rect(28, 24, 2, 2, INK).mir(15, 26, 6, 1, sDD);
    else if (eyes === 'Tristes') {
      L.mir(15, 23, 6, 4, WHITE).rect(17, 24, 2, 3, INK).rect(29, 24, 2, 3, INK).mir(15, 23, 2, 1, sD).mir(19, 21, 2, 1, INK).mir(17, 22, 2, 1, INK).mir(15, 23, 2, 1, INK).mir(15, 27, 6, 1, sD);
    } else { eye(15); eye(27); }

    /* Sourcils */
    const bald = style(a, 'hair') === 'Chauve' && beard === 'Aucune';
    const dark = rgb(skin)[0] < 150;
    const bc = bald ? (dark ? shade(skin, 0.45) : sDD) : dark && rgb(hc)[0] < 90 ? '#17100e' : shade(hc, 0.8);
    let brow = md ? md.brow : eyes === 'Méfiants' ? 'fâché' : eyes === 'Étonnés' ? 'haut' : 'plat';
    const stroke = (x, ys) => ys.forEach((y, i) => L.rect(x + i, y, 1, 2, bc));
    const up = eyes === 'Étonnés' ? -2 : 0;
    if (brow === 'haut') { stroke(14, [18, 17, 16, 16, 16, 17, 17].map(y => y + up)); stroke(27, [17, 17, 16, 16, 16, 17, 18].map(y => y + up)); }
    else if (brow === 'fâché') { stroke(14, [17, 17, 18, 18, 19, 19, 20]); stroke(27, [20, 19, 19, 18, 18, 17, 17]); }
    else if (brow === 'triste') { stroke(14, [19, 19, 18, 18, 17, 16, 16].map(y => y + up)); stroke(27, [16, 16, 17, 18, 18, 19, 19].map(y => y + up)); }
    else if (brow === 'narquois') { stroke(14, [19, 19, 19, 19, 19, 19, 20]); stroke(27, [18, 17, 16, 15, 15, 15, 16]); }
    else { stroke(14, [18, 18, 18, 18, 18, 18, 18]); stroke(27, [18, 18, 18, 18, 18, 18, 18]); }

    done('yeux');

    /* Lunettes (sous le nez et les sourcils, sur les yeux) */
    if (acc === 'Lunettes') {
      const ring = x => L.rect(x, 20, 9, 1, INK).rect(x, 28, 9, 1, INK).rect(x, 21, 1, 7, INK).rect(x + 8, 21, 1, 7, INK).set(x + 1, 21, '#dff3ff').set(x + 2, 21, '#dff3ff').set(x + 1, 22, '#dff3ff');
      ring(13); ring(26); L.rect(22, 23, 4, 1, INK).mir(10, 23, 3, 1, INK);
    }
    if (acc === 'Lunettes de soleil') {
      L.mir(13, 20, 9, 2, '#0c0c12').mir(13, 22, 9, 4, '#15151f').mir(14, 26, 7, 1, '#15151f').rect(22, 21, 4, 1, '#0c0c12').mir(10, 21, 3, 1, '#0c0c12');
      [15, 28].forEach(x => L.set(x, 24, '#5b6a8a').set(x + 1, 23, '#8fa3c8').set(x + 2, 22, '#8fa3c8'));
    }
    if (acc === 'Monocle') {
      const x = 26;
      L.rect(x + 1, 19, 7, 1, GOLD).rect(x + 1, 28, 7, 1, GOLD).rect(x, 20, 1, 8, GOLD).rect(x + 8, 20, 1, 8, GOLD).set(x + 1, 20, '#fff').set(x + 2, 20, '#fff');
      for (let i = 0; i < 9; i++) L.set(x + 8 + (i >> 2), 28 + i, '#c99a1e');
    }

    done('lunettes');

    /* Barbe */
    const sh = SHAPES[a.face];
    const mask = (x, y) => Math.abs(x - 23.5) < (y > sh.y1 ? 0 : hwAt(sh, y)) || o.flat;
    if (beard === 'Barbe') {
      for (let y = 24; y < SZ; y++) for (let x = 0; x < SZ; x++) {
        const d = Math.abs(x - 23.5), w = hwAt(sh, Math.min(y, sh.y1));
        const inHead = mask(x, y) || mask(x, y - 2);
        const zone = y >= 31 || (y >= 29 && d > 7) || d > w - 2.5;
        if (inHead && zone && !(y < 33 && d < 4 && y < 31)) L.set(x, y, (x * 3 + y * 5) % 7 === 0 ? hairD : (x + y * 2) % 9 === 0 ? mix(hc, '#ffffff', 0.18) : hc);
      }
      L.mir(17, 30, 7, 2, hc).mir(16, 31, 4, 2, hc);
    }
    if (beard === 'Barbe de 3 jours') for (let y = 30; y <= sh.y1; y++) for (let x = 0; x < SZ; x++) if (mask(x, y) && (x + y) % 2 === 0 && !(y < 33 && Math.abs(x - 23.5) < 4)) L.set(x, y, mix(skin, '#2a2420', 0.42));
    if (beard === 'Bouc') L.mir(20, 37, 4, 4, hc).mir(21, 41, 3, 1, hairD).mir(18, 31, 6, 1, hc).mir(17, 32, 2, 3, hc);
    if (beard === 'Moustache' || beard === 'Guidon') {
      L.mir(18, 30, 6, 1, hc).mir(16, 31, 8, 2, hc).mir(15, 32, 4, 2, hairD);
      if (beard === 'Guidon') L.mir(12, 32, 4, 2, hc).mir(11, 29, 2, 4, hc).mir(12, 28, 2, 1, hc);
    }

    done('barbe');

    /* Nez (en 3D, c'est un volume à part) */
    const nose = style(a, 'nose');
    if (!o.flat) {
      if (nose === 'Petit') L.rect(23, 28, 3, 1, sD).rect(22, 29, 4, 1, sDD).set(23, 27, sH);
      if (nose === 'Patate' || nose === 'Rougeaud') {
        const c = nose === 'Rougeaud' ? mix(skin, '#e8202c', 0.7) : mix(skin, '#ff6a5a', 0.22);
        L.rect(21, 26, 6, 4, c).rect(22, 25, 4, 6, c).rect(22, 30, 4, 1, shade(c, 0.72)).rect(26, 27, 1, 3, shade(c, 0.8)).rect(22, 26, 2, 1, mix(c, '#ffffff', 0.5));
      }
      if (nose === 'Long') L.rect(23, 22, 2, 7, sH).rect(25, 22, 1, 8, sD).rect(21, 28, 6, 3, skin).rect(21, 28, 2, 1, sH).rect(21, 31, 6, 1, sDD).rect(26, 28, 1, 3, sD);
      if (nose === 'Retroussé') L.rect(22, 26, 4, 3, sH).rect(22, 29, 1, 2, sDD).rect(25, 29, 1, 2, sDD).rect(23, 29, 2, 1, sD);
    }

    done('nez');

    /* Bouche */
    const mouth = md ? md.mouth : style(a, 'mouth');
    const lower = mix(skin, '#c2473f', 0.45); // lèvre du bas
    const RED = '#7a1622', TONGUE = '#e8606a', lip = beard === 'Barbe' ? '#1a1012' : INK;
    if (mouth === 'Sourire') L.mir(17, 32, 2, 1, lip).mir(18, 33, 2, 1, lip).rect(19, 34, 10, 1, lip).rect(20, 35, 8, 1, lower);
    if (mouth === 'Rire') L.rect(17, 31, 14, 2, lip).rect(18, 32, 12, 5, RED).rect(20, 37, 8, 1, RED).rect(18, 32, 12, 2, WHITE).rect(20, 35, 8, 2, TONGUE).mir(17, 32, 1, 3, lip);
    if (mouth === 'Neutre') L.rect(19, 34, 10, 1, lip).rect(20, 35, 8, 1, lower);
    if (mouth === 'Oh !') L.rect(21, 32, 6, 6, lip).rect(22, 31, 4, 8, lip).rect(22, 33, 4, 4, RED).rect(22, 36, 4, 1, TONGUE);
    if (mouth === 'Langue') L.mir(17, 32, 2, 1, lip).rect(18, 33, 12, 1, lip).rect(23, 34, 5, 4, TONGUE).rect(24, 38, 3, 1, TONGUE).rect(25, 34, 1, 3, '#c43f4c');
    if (mouth === 'Triste') L.rect(20, 33, 8, 1, lip).mir(18, 34, 2, 1, lip).mir(17, 35, 2, 1, lip).rect(20, 34, 8, 1, lower);
    if (mouth === 'Grimace') { L.rect(17, 32, 14, 5, lip).rect(18, 33, 12, 3, WHITE).rect(18, 34, 12, 1, '#9a8f86'); for (let x = 20; x < 30; x += 3) L.rect(x, 33, 1, 3, '#9a8f86'); }
    if (mouth === 'Moqueur') L.rect(18, 35, 6, 1, lip).rect(24, 34, 3, 1, lip).rect(27, 33, 2, 1, lip).rect(29, 31, 1, 2, lip).rect(19, 36, 6, 1, lower).rect(25, 35, 3, 1, lower);
    if (mouth === 'Dent en or') L.rect(17, 32, 14, 1, lip).rect(18, 33, 12, 3, WHITE).rect(19, 36, 10, 1, lip).mir(17, 33, 1, 3, lip).rect(25, 33, 3, 3, GOLD).set(25, 33, '#fff6c0');

    done('bouche');

    if (acc === 'Cigare' && !o.flat) {
      L.rect(28, 33, 10, 3, '#6e4122').rect(28, 33, 10, 1, '#8f5a32').rect(31, 33, 1, 3, '#d8a13a').rect(38, 33, 2, 3, '#ff7a2e').set(39, 34, '#ffd35a');
      [[40, 30], [41, 28], [40, 26], [42, 24], [41, 22]].forEach(([x, y], i) => L.rect(x, y, 2, 1, i % 2 ? '#e6e6ea' : '#c8c8d0'));
    }
    if (md && md.tears) L.mir(14, 28, 2, 6, '#6fc3f5').mir(14, 32, 3, 3, '#6fc3f5').mir(14, 29, 1, 3, '#d8f2ff');
    if (md && md.sweat) L.rect(34, 13, 2, 2, '#8fd3ff').rect(33, 15, 4, 3, '#6fc3f5').rect(34, 18, 2, 1, '#6fc3f5').set(34, 15, '#e6f8ff');
    if (o.only) L.p = kept;
  }

  function hairColorOf(a) { return style(a, 'hair') === 'Perruque' ? '#ece6da' : color(a, 'hairColor'); }

  /* ---------- Portrait complet ---------- */
  function draw(ctx, a, mood) {
    a = sanitize(a);
    const sh = SHAPES[a.face], y0 = sh.y0;
    const skin = color(a, 'skin'), sD = shade(skin, 0.82), sH = mix(skin, '#ffffff', 0.28), line = shade(skin, 0.36);
    const hc = hairColorOf(a), hH = mix(hc, '#ffffff', 0.25), hD = shade(hc, 0.72), hLine = shade(hc, 0.4);
    const hair = style(a, 'hair'), acc = style(a, 'acc');
    const cloth = color(a, 'shirt'), bg = color(a, 'bg');
    const hw = y => hwAt(sh, Math.max(sh.y0, Math.min(sh.y1, y)));

    /* Fond : dégradé tramé */
    const bgD = shade(bg, 0.86);
    for (let y = 0; y < SZ; y++) for (let x = 0; x < SZ; x++) {
      const t = (y - 14) / 44 + (((x & 1) ^ (y & 1)) ? 0.12 : -0.12);
      ctx.fillStyle = t > 0.5 ? bgD : t > 0.2 ? mix(bg, bgD, 0.45) : bg;
      ctx.fillRect(x, y, 1, 1);
    }

    /* Cheveux, arrière */
    const back = new Layer();
    if (hair === 'Long') { for (let y = y0; y < 45; y++) back.row(y, hw(Math.min(y, 30)) + 4, hc); }
    if (hair === 'Afro') back.ell(23.5, 17, 20, 17, hc);
    if (hair === 'Chignon') back.ell(23.5, y0 - 5, 6, 5.5, hc);
    if (hair === 'Bouclé') [[9, 22], [10, 15], [15, 9], [23.5, 7], [32, 9], [37, 15], [38, 22], [10, 28], [37, 28]].forEach(([x, y]) => back.ell(x, y, 5, 5, hc));
    if (hair === 'Perruque') [[9, 18], [8, 25], [9, 32], [11, 39]].forEach(([x, y]) => { back.ell(x, y, 5, 4, hc); back.ell(47 - x, y, 5, 4, hc); });
    back.bevel(hc, hH, hD);
    if (hair === 'Perruque') [18, 25, 32, 39].forEach(y => back.mir(5, y, 8, 1, hD));
    if (hair === 'Long') for (let y = 20; y < 45; y++) back.mir(10, y, 1, 1, hD);
    back.outline(hLine).draw(ctx);

    /* Vêtement et cou */
    const body = new Layer();
    for (let y = 40; y < SZ; y++) body.row(y, Math.min(23, 12 + Math.round(Math.sqrt(y - 39) * 4)), cloth);
    body.bevel(cloth, mix(cloth, '#ffffff', 0.25), shade(cloth, 0.75));
    body.outline(shade(cloth, 0.35)).draw(ctx);
    const neck = new Layer();
    neck.rect(19, 35, 10, 8, sD).rect(19, 35, 10, 4, shade(skin, 0.68));
    neck.draw(ctx);
    const detail = new Layer();
    drawCollar(detail, a, cloth, skin);
    detail.draw(ctx);

    /* Oreilles et tête */
    const ears = new Layer(), ew = hw(26);
    ears.rect(24 - ew - 3, 23, 4, 6, skin).rect(24 + ew - 1, 23, 4, 6, skin).rect(24 - ew - 2, 25, 2, 3, sD).rect(24 + ew, 25, 2, 3, sD);
    if (hair !== 'Long' && hair !== 'Perruque') ears.outline(line).draw(ctx);
    const head = new Layer();
    for (let y = sh.y0; y <= sh.y1; y++) head.row(y, hw(y), skin);
    head.bevel(skin, sH, sD);
    head.each((x, y) => { if (y > sh.y1 - 2) head.set(x, y, sD); });
    if (hair === 'Chauve') head.rect(17, y0 + 2, 5, 2, '#fff6ea').rect(16, y0 + 4, 2, 2, mix(skin, '#ffffff', 0.5));
    head.outline(line);
    head.draw(ctx);
    const face = new Layer();
    drawFeatures(face, a, mood, {});
    face.draw(ctx);

    /* Cheveux, avant */
    const fr = new Layer();
    const cap = (from, to, extra = 1) => { for (let y = from; y <= to; y++) fr.row(y, hw(y) + extra, hc); };
    const burns = (from, to, w = 3) => { for (let y = from; y <= to; y++) { const h = hw(y) + 1; fr.rect(24 - h, y, w, 1, hc).rect(24 + h - w, y, w, 1, hc); } };
    const dome = () => { for (let k = 1; k <= 3; k++) fr.row(y0 - k, Math.max(4, hw(y0 + 2) - k * 2 + 1), hc); };
    const hat = acc === 'Casquette' || acc === 'Bonnet' || acc === 'Haut-de-forme';
    if (hair === 'Dégarni') { burns(20, 28, 3); fr.mir(24 - hw(24) - 3, 20, 3, 8, hc); if (!hat) [18, 22, 26].forEach(x => fr.rect(x, y0 - 1, 2, 1, hc).rect(x + 1, y0, 3, 1, hc)); }
    else if (hair !== 'Chauve' && hair !== 'Crête') {
      if (hat) burns(y0 + 6, 25);
      else {
        dome(); cap(y0, y0 + 3); burns(y0 + 4, 24, 3);
        if (hair === 'Court') for (let x = 24 - hw(y0 + 4); x < 24 + hw(y0 + 4); x++) fr.rect(x, y0 + 4, 1, [1, 2, 1, 0][(x >> 1) & 3], hc);
        if (hair === 'Mèche') for (let k = 0; k < 7; k++) fr.rect(24 - hw(y0 + 4), y0 + 4 + k, Math.max(2, 19 - k * 3), 1, hc);
        if (hair === 'Long') { cap(y0 + 4, y0 + 4); for (let k = 0; k < 4; k++) fr.mir(24 - hw(y0 + 5), y0 + 5 + k, Math.max(2, 9 - k * 2), 1, hc); burns(24, 33, 2); }
        if (hair === 'Chignon') fr.rect(24 - hw(y0 + 4), y0 + 4, hw(y0 + 4) * 2, 1, hc);
        if (hair === 'Afro' || hair === 'Bouclé') for (let x = 24 - hw(y0 + 5); x < 24 + hw(y0 + 5); x++) fr.rect(x, y0 + 4, 1, 1 + ((x >> 1) % 2), hc);
        if (hair === 'Banane') { fr.ell(21, y0 - 2, 13, 6, hc); fr.ell(31, y0 + 1, 7, 5, hc); fr.rect(12, y0 + 2, 24, 3, hc); }
        if (hair === 'Perruque') { fr.ell(23.5, y0 - 1, 14, 6, hc); }
      }
    }
    if (hair === 'Crête' && !hat) { for (let y = 1; y < y0 + 5; y++) fr.row(y, 2 + ((y % 3 === 0) ? 1 : 0) + (y > y0 - 3 ? 1 : 0), hc); }
    fr.bevel(hc, hH, hD);
    if (hair === 'Banane' && !hat) fr.rect(13, y0 - 4, 12, 1, hH).rect(16, y0 - 1, 14, 1, hD);
    if (hair === 'Perruque' && !hat) [y0 - 3, y0 + 1].forEach(y => fr.rect(13, y, 22, 1, hD));
    fr.outline(hLine).draw(ctx);

    /* Couvre-chefs et bijoux */
    const top = new Layer();
    const c1 = shade(cloth, 0.95), c2 = shade(cloth, 0.6);
    if (acc === 'Casquette') {
      for (let y = y0 - 4; y <= y0 + 5; y++) top.row(y, y < y0 - 1 ? hw(y0 + 3) - (y0 - 1 - y) * 2 + 1 : hw(y0 + 4) + 2, c1);
      top.bevel(c1, mix(c1, '#ffffff', 0.3), c2);
      top.rect(22, y0 + 5, 23, 3, c2).rect(22, y0 + 5, 22, 1, c1).rect(22, y0 - 5, 4, 1, c2).rect(20, y0 - 1, 8, 5, '#fff').rect(22, y0, 4, 3, '#d61e2e');
    }
    if (acc === 'Bonnet') {
      for (let y = y0 - 4; y <= y0 + 3; y++) top.row(y, y < y0 ? hw(y0 + 4) - (y0 - y) * 2 + 1 : hw(y0 + 4) + 1, c1);
      top.bevel(c1, mix(c1, '#ffffff', 0.3), c2);
      for (let y = y0 + 3; y <= y0 + 7; y++) for (let x = 24 - hw(y0 + 5) - 2; x < 24 + hw(y0 + 5) + 2; x++) top.set(x, y, x % 3 === 0 ? c2 : mix(c1, '#ffffff', 0.15));
      top.ell(23.5, y0 - 6, 4.5, 4.5, '#f4f1ea').rect(24, y0 - 4, 4, 2, '#cfc8bb');
    }
    if (acc === 'Haut-de-forme') top.rect(15, 0, 18, y0 + 2, '#22222c').rect(16, 0, 3, y0 + 2, '#3c3c4c').rect(15, y0 - 2, 18, 3, '#b3122e').rect(9, y0 + 2, 30, 3, '#22222c').rect(9, y0 + 2, 30, 1, '#3c3c4c');
    if (acc === 'Couronne') {
      top.rect(13, y0 - 2, 22, 5, GOLD);
      [[13, 4], [18, 3], [22, 4], [27, 3], [31, 4]].forEach(([x, w], i) => { const h = i % 2 ? 3 : 6; top.rect(x, y0 - 2 - h, w, h, GOLD); });
      top.bevel(GOLD, '#fff0a0', '#b8861a').rect(23, y0 - 1, 2, 2, '#e0203a').mir(16, y0 - 1, 2, 2, '#3a7bff');
    }
    if (acc === 'Bandeau') {
      for (let y = y0 + 3; y <= y0 + 6; y++) top.row(y, hw(y) + 1, y === y0 + 6 ? '#a31626' : '#e0303f');
      top.rect(24 + hw(y0 + 5), y0 + 4, 5, 2, '#e0303f').rect(26 + hw(y0 + 5), y0 + 6, 4, 4, '#a31626');
    }
    top.outline(acc === 'Couronne' ? '#6b4a08' : acc === 'Bandeau' ? '#5c0d16' : acc === 'Haut-de-forme' ? '#0c0c10' : shade(cloth, 0.28)).draw(ctx);
    if (acc === 'Boucles d\'oreilles') { const j = new Layer(); j.rect(24 - ew - 3, 29, 2, 4, GOLD).rect(24 + ew + 1, 29, 2, 4, GOLD).set(24 - ew - 3, 29, '#fff6c0').set(24 + ew + 1, 29, '#fff6c0').draw(ctx); }
  }

  function drawCollar(L, a, cloth, skin) {
    const o = style(a, 'outfit'), d = shade(cloth, 0.68);
    const tie = a.shirt === 1 || a.shirt === 8 ? '#22305e' : '#c0172f';
    if (o === 'Costume') {
      for (let y = 40; y < SZ; y++) { const w = Math.max(2, 7 - (y - 40)); L.row(y, w, WHITE).rect(24 - w - 1, y, 1, 1, d).rect(23 + w + 1, y, 1, 1, d); }
      L.rect(22, 41, 4, 2, tie).rect(23, 43, 2, 5, tie).rect(22, 45, 4, 3, tie).mir(18, 40, 4, 1, WHITE);
    } else if (o === 'T-shirt') { for (let y = 40; y < 44; y++) L.row(y, 7 - (y - 40), shade(skin, 0.82)); L.mir(16, 40, 1, 2, d).mir(18, 43, 2, 1, d).rect(20, 44, 8, 1, d); }
    else if (o === 'Col roulé') { L.rect(17, 38, 14, 6, cloth).rect(17, 40, 14, 1, d).rect(17, 43, 14, 1, d).mir(17, 38, 1, 6, d); }
    else if (o === 'Hawaïenne') {
      const fl = cloth === '#ecf0f1' ? ['#e05fa0', '#16a085'] : ['#fff2c9', '#ffd35a'];
      [[6, 45], [11, 43], [37, 44], [42, 46], [15, 46], [31, 46]].forEach(([x, y], i) => L.rect(x, y, 3, 1, fl[i % 2]).rect(x + 1, y - 1, 1, 3, fl[i % 2]).set(x + 1, y, '#e0303f'));
      for (let y = 40; y < 46; y++) L.row(y, Math.max(1, 6 - (y - 40)), shade(skin, 0.85));
      [[18, 42], [20, 44], [23, 46], [27, 44], [29, 42]].forEach(([x, y]) => L.rect(x, y, 2, 2, '#ff7ab8'));
    } else if (o === 'Militaire') {
      L.rect(17, 39, 14, 3, d).rect(23, 42, 2, 6, d).mir(4, 44, 8, 2, GOLD).mir(4, 46, 8, 1, '#a8801a');
      ['#e0303f', '#2e86de', '#27ae60'].forEach((c, i) => L.rect(30 + i * 3, 43, 2, 2, c).rect(30 + i * 3, 45, 2, 2, GOLD));
    }
  }

  /* ---------- Textures pour la 3D ---------- */
  // Visage à plat : tout le carré est en peau, sans contour ni cheveux
  function face(ctx, a, mood, blink) {
    a = sanitize(a);
    const skin = color(a, 'skin');
    ctx.fillStyle = skin; ctx.fillRect(0, 0, SZ, SZ);
    ctx.fillStyle = shade(skin, 0.9); ctx.fillRect(0, 36, SZ, 12);
    const L = new Layer();
    drawFeatures(L, a, mood, { flat: true, blink });
    L.draw(ctx);
  }
  // Pixels d'un seul élément du visage : 'yeux', 'lunettes', 'barbe' ou 'bouche' → [[x, y, couleur], …]
  function pixels(a, only) {
    const L = new Layer(), out = [];
    drawFeatures(L, sanitize(a), null, { only });
    L.each((x, y, c) => out.push([x, y, c]));
    return out;
  }
  // Buste (32 × 32). role : écharpe pour le Président, haillons pour le Trou du cul
  function torso(ctx, a, role) {
    a = sanitize(a);
    const cloth = color(a, 'shirt'), skin = color(a, 'skin'), d = shade(cloth, 0.7), o = style(a, 'outfit');
    const R = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const r = rng(a.shirt + a.outfit * 10 + 1);
    R(cloth, 0, 0, 32, 32); R(shade(cloth, 0.85), 0, 22, 32, 10);
    if (o === 'Costume') {
      const tie = a.shirt === 1 || a.shirt === 8 ? '#22305e' : '#c0172f';
      for (let y = 0; y < 20; y++) { const w = Math.max(0, 7 - y * 0.36); R(WHITE, Math.round(16 - w), y, Math.round(w * 2), 1); R(d, Math.round(16 - w) - 2, y, 2, 1); R(d, Math.round(16 + w), y, 2, 1); }
      R(tie, 14, 0, 4, 2); R(tie, 15, 2, 2, 5); R(tie, 14, 7, 4, 8); R(tie, 15, 15, 2, 2); R(d, 15, 21, 2, 11); R('#e8dcc0', 16, 24, 1, 1); R('#e8dcc0', 16, 28, 1, 1); R('#fff', 23, 9, 4, 2);
    } else if (o === 'T-shirt') { R(shade(skin, 0.85), 12, 0, 8, 3); R(d, 11, 3, 10, 1); R('#ffffff', 10, 11, 12, 9); R('#d61e2e', 13, 12, 6, 3); R('#d61e2e', 14, 15, 4, 2); R('#d61e2e', 15, 17, 2, 2); }
    else if (o === 'Col roulé') { R(d, 10, 0, 12, 3); for (let x = 2; x < 32; x += 4) R(shade(cloth, 0.9), x, 4, 1, 28); }
    else if (o === 'Hawaïenne') {
      const fl = cloth === '#ecf0f1' ? ['#e05fa0', '#16a085'] : ['#fff2c9', '#ffd35a'];
      for (let i = 0; i < 14; i++) { const x = Math.floor(r() * 28), y = Math.floor(r() * 28), c = fl[i % 2]; R(c, x, y + 1, 3, 1); R(c, x + 1, y, 1, 3); R('#e0303f', x + 1, y + 1, 1, 1); }
      for (let y = 0; y < 8; y++) R(shade(skin, 0.88), 13 + (y >> 1), y, 6 - (y >> 1) * 2 || 1, 1);
      R('#ff7ab8', 10, 1, 3, 3); R('#ffd35a', 11, 5, 3, 3); R('#ff7ab8', 14, 8, 4, 3); R('#ffd35a', 18, 5, 3, 3); R('#ff7ab8', 19, 1, 3, 3);
    } else { R(d, 11, 0, 10, 3); R(d, 15, 3, 2, 29); R(GOLD, 0, 1, 7, 2); R(GOLD, 25, 1, 7, 2); for (let y = 6; y < 30; y += 5) R(GOLD, 15, y, 2, 2); ['#e0303f', '#2e86de', '#27ae60', '#f4c430'].forEach((c, i) => { R(c, 20 + i * 3, 8, 2, 3); R(GOLD, 20 + i * 3, 11, 2, 2); }); R(d, 5, 10, 7, 1); R(d, 20, 18, 7, 1); R(d, 5, 18, 7, 1); }
    if (role === 'Président') {   // écharpe aux couleurs du drapeau de la présidence
      const s = root.Flag ? root.Flag.sash(root.Flag.current) : ['#2347a8', '#ffffff', '#d61e2e'];
      for (let y = 0; y < 32; y++) { const x = 2 + Math.round(y * 0.75); s.forEach((col, i) => R(col, x + i * 3, y, 3, 1)); }
    }
    if (role === 'Trou du cul') {
      R('#8a6a45', 4, 14, 6, 6); R('#8a6a45', 20, 21, 7, 6); R('#3a2a1c', 4, 14, 1, 1); R('#3a2a1c', 9, 19, 1, 1); R('#3a2a1c', 20, 21, 1, 1); R('#3a2a1c', 26, 26, 1, 1);
      for (let i = 0; i < 40; i++) R(i % 2 ? 'rgba(50,35,20,.55)' : 'rgba(90,110,40,.4)', Math.floor(r() * 32), Math.floor(r() * 32), 1 + (i % 2), 1);
    }
  }

  root.Avatar = { OPTIONS, KEYS, MOODS, SZ, SHAPES, random, sanitize, draw, face, torso, pixels, halfWidth, style, color, shade, mix, hairColorOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Avatar;
})(typeof window !== 'undefined' ? window : globalThis);
