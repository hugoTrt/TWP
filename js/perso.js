/* ============================================================
 *  Personnages 3D low-poly : tête sculptée selon l'avatar, visage
 *  plaqué dessus, cheveux, couvre-chef, buste habillé, bras.
 * ============================================================ */
(function (root) {
  'use strict';
  const P = root.Pixel, AV = root.Avatar, G = root.PS1GL.Geo, RGB = root.PS1GL.hexToRgb;
  const U = 0.026;             // taille d'un pixel de visage, en mètres
  let E = null;
  const meshes = {}, texs = {};
  const N = o => E.node(o);
  const mesh = (k, f) => meshes[k] || (meshes[k] = E.mesh(f()));

  /* ---------- Volumes ---------- */
  // Contour octogonal (devant = +z)
  const OCT = [[0.6, 1], [1, 0.5], [1, -0.5], [0.6, -1], [-0.6, -1], [-1, -0.5], [-1, 0.5], [-0.6, 1]];
  // Empile des anneaux octogonaux, du haut vers le bas : { y, w, d, x?, z? } (demi-largeur, demi-profondeur)
  // uv(x, y, z) facultatif ; col : couleur ; la lumière est cuite par face.
  function loft(rings, col, uv) {
    const g = { pos: [], nor: [], uv: [], col: [] }, base = RGB(col);
    const pt = (r, i) => { const [a, b] = OCT[(i + 8) % 8]; return [(r.x || 0) + a * r.w, r.y, (r.z || 0) + b * r.d]; };
    const tri = (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(...n) || 1;
      const [nx, ny, nz] = n.map(v => v / l);
      const s = Math.min(1.15, 0.72 + nz * 0.22 + ny * 0.2 - nx * 0.1);
      for (const p of [a, b, c]) {
        g.pos.push(...p); g.nor.push(nx, ny, nz); g.col.push(...base.map(v => v * s));
        g.uv.push(...(uv ? uv(p, nz) : [0, 0]));
      }
    };
    const mid = r => [r.x || 0, r.y, r.z || 0];
    for (let i = 0; i < 8; i++) {
      const top = rings[0], bot = rings[rings.length - 1];
      tri(mid(top), pt(top, i), pt(top, i + 1));
      tri(mid(bot), pt(bot, i + 1), pt(bot, i));
      for (let k = 0; k < rings.length - 1; k++) {
        const a = pt(rings[k], i), b = pt(rings[k], i + 1), c = pt(rings[k + 1], i + 1), d = pt(rings[k + 1], i);
        tri(a, c, b); tri(a, d, c);
      }
    }
    return g;
  }
  const solid = (k, rings, col, o = {}) => N(Object.assign({ mesh: mesh('L' + k + col, () => loft(rings(), col)), unlit: true }, o));
  const ball = (r, col, x, y, z, o = {}) => solid(`ball${r}`, () => [[0.98, 0.25], [0.6, 0.8], [0, 1], [-0.6, 0.8], [-0.98, 0.25]].map(([y2, w]) => ({ y: y2 * r, w: w * r, d: w * r })), col, Object.assign({ pos: [x, y, z] }, o));
  // Boîte ombrée (même lumière cuite que les anneaux)
  const box = (w, h, d, col, x, y, z, o = {}) => N(Object.assign({ mesh: mesh(`B${w},${h},${d},${col}`, () => {
    const s = f => RGB(col).map(v => Math.min(1, v * f));
    return G.box(w, h, d, col, { faces: [s(0.74), s(0.84), s(1.08), s(0.5), s(0.96), s(0.55)] });
  }), pos: [x, y, z], unlit: true }, o));
  // Membre : boîte tendue entre deux points
  function limb(a, b, th, col) {
    const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d);
    return box(th, th, 1, col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { rot: [-Math.atan2(d[1], Math.hypot(d[0], d[2])), Math.atan2(d[0], d[2]), 0], scl: [1, 1, L] });
  }

  /* ---------- Textures ---------- */
  function faceTex(a, mood, blink) {
    const k = 'f' + JSON.stringify(a) + (mood || '') + (blink ? '!' : '');
    if (!texs[k]) { const [c, ctx] = P.mk(48, 48); AV.face(ctx, a, mood, blink); texs[k] = E.texture(c); }
    return texs[k];
  }
  function torsoTex(a, role) {
    const r = role === 'Président' || role === 'Trou du cul' ? role : '';
    const k = 't' + [a.shirt, a.outfit, a.skin, r, r === 'Président' && root.Flag.current].join();
    if (!texs[k]) { const [c, ctx] = P.mk(32, 32); AV.torso(ctx, a, r); texs[k] = E.texture(c); }
    return texs[k];
  }

  /* ---------- Tête ---------- */
  // Renvoie un nœud « head » dont l'origine est le centre de la tête.
  //   head.face       nœud qui porte la texture du visage
  //   head.top        hauteur du sommet (pour poser une couronne)
  //   head.setMood(m) change d'humeur
  //   head.setTint(t) teinte toute la tête
  // Pour la boutique : opts.only (liste de 'base', 'ears', 'nose', 'hair', 'acc') ne garde que ces
  // morceaux ; opts.blank (couleur) remplace le visage par un mannequin ; opts.still fige la tête.
  function head(av, mood, opts = {}) {
    const a = AV.sanitize(av);
    const sh = AV.SHAPES[a.face], skin = AV.color(a, 'skin'), hc = AV.hairColorOf(a), cloth = AV.color(a, 'shirt');
    const hair = AV.style(a, 'hair'), acc = AV.style(a, 'acc'), noseT = AV.style(a, 'nose');
    const H = (sh.y1 - sh.y0 + 1) * U, HT = H / 2;
    const yAt = t => HT - t * H;                             // hauteur à t (0 = sommet, 1 = menton)
    const wAt = t => AV.halfWidth(sh, t) * U;                // demi-largeur à t
    const dAt = t => wAt(t) * 0.55 + 0.135 * Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 3), 0.5); // demi-profondeur
    const pyAt = py => yAt((py - sh.y0) / (sh.y1 - sh.y0 + 1)); // hauteur d'une ligne de pixels du portrait
    const T = [0, 0.05, 0.16, 0.34, 0.55, 0.74, 0.88, 0.97, 1];
    const ring = (t, grow = 1, dz = 0, gd = grow) => ({ y: yAt(t), w: wAt(t) * grow, d: dAt(t) * gd, z: dz });

    const out = N({ name: 'head' }), inner = N({});
    out.children.push(inner);
    let part = 'base';
    const add = n => { n.part = part; inner.children.push(n); return n; };

    // derrière : peau unie ; sur les côtés : bord du visage (peau, barbe), pour ne pas étirer les yeux
    const uv = (p, nz) => nz < -0.25 ? [24 / 48, (sh.y0 + 2) / 48]
      : nz < 0.3 ? [4.5 / 48, (sh.y0 + (HT - p[1]) / U) / 48]
      : [(24 + p[0] / U) / 48, (sh.y0 + (HT - p[1]) / U) / 48];
    const face = add(N({ mesh: mesh('head' + a.face, () => loft(T.map(t => ring(t)), '#ffffff', uv)), tex: faceTex(a, mood), unlit: true }));

    // oreilles, nez
    part = 'ears';
    const ey = pyAt(26), ew = wAt(0.5);
    if (hair !== 'Long' && hair !== 'Perruque') for (const s of [-1, 1]) add(box(0.06, 0.15, 0.1, AV.shade(skin, 0.92), s * (ew + 0.015), ey, -0.02));
    part = 'nose';
    const nz = dAt(0.6), ny = pyAt(28.5);
    if (noseT === 'Petit') add(box(0.07, 0.08, 0.06, AV.shade(skin, 0.9), 0, ny, nz + 0.02));
    if (noseT === 'Patate') add(ball(0.085, AV.mix(skin, '#ff6a5a', 0.2), 0, ny, nz + 0.04));
    if (noseT === 'Rougeaud') add(ball(0.09, AV.mix(skin, '#e8202c', 0.72), 0, ny, nz + 0.045));
    if (noseT === 'Long') add(solid('nose', () => [{ y: 0.12, w: 0.02, d: 0.02 }, { y: -0.04, w: 0.04, d: 0.09, z: 0.07 }, { y: -0.07, w: 0.035, d: 0.06, z: 0.05 }], AV.shade(skin, 1.02), { pos: [0, ny, nz + 0.01] }));
    if (noseT === 'Retroussé') add(solid('nose2', () => [{ y: 0.08, w: 0.03, d: 0.02 }, { y: 0, w: 0.045, d: 0.05, z: 0.05 }, { y: -0.05, w: 0.04, d: 0.02 }], AV.shade(skin, 0.97), { pos: [0, ny, nz] }));

    /* Cheveux */
    part = 'hair';
    const hat = acc === 'Casquette' || acc === 'Bonnet' || acc === 'Haut-de-forme';
    const line = 5.5 / (sh.y1 - sh.y0 + 1);                  // implantation des cheveux
    const K = [hair, a.face].join('-');
    const cap = (g = 1.1) => add(solid('cap' + K + g, () => [{ y: HT + 0.07, w: wAt(0.1) * 0.5, d: dAt(0.1) * 0.6, z: -0.02 }, { y: HT + 0.045, w: wAt(0.1) * 0.85, d: dAt(0.12) * 0.9, z: -0.015 }, { y: HT - 0.02, w: wAt(0.16) * g, d: dAt(0.18) * g, z: -0.015 }, ring(line * 0.6, g, -0.012), ring(line, g, -0.012)], hc));
    const shell = (to, w = 1.1) => add(solid('shell' + K + to + w, () => [0.06, line, 0.4, 0.6, 0.8, 1.05].filter(t => t < to).concat(to).map(t => ({ y: yAt(t), w: wAt(Math.min(t, 0.8)) * w, d: dAt(Math.min(t, 0.75)) * 0.72, z: -dAt(0.4) * 0.42 })), hc));
    const hairD = AV.shade(hc, 0.85), hairH = AV.mix(hc, '#ffffff', 0.15);
    const top = HT + 0.05;
    if (hair === 'Dégarni') { add(solid('bald' + K, () => [0.34, 0.5, 0.68].map(t => ({ y: yAt(t), w: wAt(t) * 1.12, d: dAt(t) * 0.75, z: -dAt(0.4) * 0.4 })), hc)); if (!hat) for (const x of [-0.12, 0, 0.12]) add(box(0.05, 0.025, 0.34, hc, x, HT - 0.005, 0, { rot: [0.1, 0.35, 0] })); }
    else if (hair === 'Crête') { if (!hat) for (let i = 0; i < 5; i++) add(box(0.09, 0.3 - Math.abs(i - 1.5) * 0.03, 0.13, i % 2 ? hairD : hc, 0, HT + 0.1 - i * i * 0.012, 0.16 - i * 0.11, { rot: [-0.25 * i + 0.3, 0, 0] })); }
    else if (hair !== 'Chauve') {
      if (!hat) cap();
      shell({ 'Long': 1.35, 'Perruque': 1.05, 'Afro': 0.6, 'Bouclé': 0.8 }[hair] || 0.66, hair === 'Long' ? 1.2 : 1.1);
      const fz = dAt(line) - 0.005;
      if (hair === 'Long') for (const s of [-1, 1]) add(box(0.09, H * 0.95, 0.2, hairD, s * (ew + 0.04), -0.1, -0.02, { rot: [0, 0, s * 0.06] }));
      if (!hat) {
        if (hair === 'Court') for (const [x, w] of [[-0.17, 0.12], [-0.03, 0.14], [0.13, 0.13]]) add(box(w, 0.06, 0.06, hairD, x, yAt(line) - 0.01, fz));
        if (hair === 'Mèche') { add(box(0.4, 0.15, 0.08, hairH, -0.08, yAt(line) + 0.005, fz + 0.015, { rot: [0.1, 0, 0.28] })); add(box(0.2, 0.1, 0.08, hairD, 0.17, yAt(line) + 0.05, fz, { rot: [0, 0, -0.3] })); }
        if (hair === 'Chignon') add(ball(0.15, hairD, 0, top + 0.1, -0.06));
        if (hair === 'Afro') add(solid('afro' + a.face, () => [[0.36, 0.45], [0.28, 0.95], [0.1, 1.28], [-0.1, 1.3], [-0.3, 1.15], [-0.42, 0.8]].map(([y, k]) => ({ y: HT - 0.02 + y, w: 0.33 * k, d: 0.25 * k, z: -0.1 })), hc));
        if (hair === 'Bouclé') [[-0.3, 0.02, 0], [0.3, 0.02, 0], [-0.22, 0.07, 0.13], [0, 0.11, 0.15], [0.22, 0.07, 0.13], [-0.12, 0.15, -0.05], [0.13, 0.15, -0.06], [-0.3, -0.16, -0.1], [0.3, -0.16, -0.1], [0, 0.08, -0.24]].forEach(([x, y, z], i) => add(ball(0.12, i % 2 ? hairD : hc, x, HT + y - 0.04, z)));
        if (hair === 'Banane') { add(solid('quiff', () => [{ y: 0.16, w: 0.2, d: 0.1, z: 0.1 }, { y: 0.1, w: 0.29, d: 0.2, z: 0.06 }, { y: 0, w: 0.31, d: 0.23, z: 0.03 }, { y: -0.06, w: 0.28, d: 0.17, z: 0.04 }], hairH, { pos: [0.02, HT + 0.02, 0.04], rot: [0.12, 0, -0.1] })); }
        if (hair === 'Perruque') add(ball(0.2, hairH, 0, HT + 0.04, 0.02, { scl: [1.5, 0.8, 1.2] }));
      }
      if (hair === 'Perruque') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(N({ mesh: mesh('roll' + (i % 2), () => G.cyl(0.085, 0.24, 7, i % 2 ? '#d8d0c0' : '#f4efe4')), pos: [s * (ew + 0.05), HT * 0.45 - i * 0.16, -0.06], rot: [Math.PI / 2, 0, 0], unlit: true }));
    }

    /* Couvre-chefs et bijoux */
    part = 'acc';
    const c2 = AV.shade(cloth, 0.62);
    const dome = (k, g, up) => add(solid('dome' + k + a.face, () => [{ y: HT + up, w: wAt(0.3) * 0.5, d: dAt(0.3) * 0.5 }, { y: HT + up * 0.65, w: wAt(0.3) * 0.84, d: dAt(0.3) * 0.84 }, { y: HT - 0.03, w: wAt(0.3) * g, d: dAt(0.3) * g }, { y: yAt(line), w: wAt(0.3) * g, d: dAt(0.3) * g }].map(r => Object.assign({ z: -0.01 }, r)), cloth));
    if (acc === 'Casquette') { dome('c', 1.16, 0.12); add(box(0.46, 0.035, 0.3, c2, 0, yAt(line) + 0.02, dAt(0.3) + 0.14, { rot: [0.18, 0, 0] })); add(box(0.16, 0.12, 0.02, '#ffffff', 0, yAt(line * 0.4) + 0.02, dAt(0.3) * 1.16)); add(box(0.08, 0.06, 0.02, '#d61e2e', 0, yAt(line * 0.4) + 0.02, dAt(0.3) * 1.16 + 0.015)); }
    if (acc === 'Bonnet') { dome('b', 1.16, 0.18); add(solid('rim' + a.face, () => [line * 0.7, line * 1.35].map(t => ({ y: yAt(t), w: wAt(0.3) * 1.2, d: dAt(0.3) * 1.2, z: -0.01 })), c2)); add(ball(0.1, '#f4f1ea', 0, HT + 0.24, 0)); }
    if (acc === 'Haut-de-forme') { const y = yAt(line * 0.8); add(N({ mesh: mesh('brim', () => G.cyl(0.46, 0.04, 12, '#22222c')), pos: [0, y, 0], unlit: true })); add(solid('tophat', () => [{ y: 0.5, w: 0.3, d: 0.28 }, { y: 0, w: 0.28, d: 0.27 }], '#2c2c38', { pos: [0, y, 0] })); add(solid('ribbon', () => [{ y: 0.12, w: 0.295, d: 0.285 }, { y: 0.02, w: 0.295, d: 0.285 }], '#b3122e', { pos: [0, y, 0] })); }
    if (acc === 'Couronne') { const y = HT + 0.02; add(solid('crownB' + a.face, () => [{ y: 0.07, w: 0.27, d: 0.24 }, { y: -0.04, w: 0.25, d: 0.22 }], '#f4c430', { pos: [0, y, 0] })); for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2 + Math.PI / 6; add(N({ mesh: mesh('spike', () => G.cyl(0.07, 0.17, 4, '#ffe27a', 0.01)), pos: [Math.cos(t) * 0.22, y + 0.15, Math.sin(t) * 0.2], unlit: true })); } add(box(0.06, 0.06, 0.03, '#e0203a', 0, y + 0.015, 0.235)); }
    if (acc === 'Bandeau') { add(solid('band' + a.face, () => [ring(0.16, 1.13), ring(0.28, 1.1)], '#e0303f')); for (const r of [0.3, -0.35]) add(box(0.24, 0.07, 0.03, '#a31626', 0.3, yAt(0.26) - 0.04, -0.12, { rot: [0, 0.4, -0.5 + r] })); }
    if (acc === 'Boucles d\'oreilles') for (const s of [-1, 1]) add(box(0.05, 0.1, 0.05, '#f4c430', s * (ew + 0.03), ey - 0.13, -0.01));
    if (acc === 'Cigare') {
      add(box(0.05, 0.05, 0.22, '#6e4122', 0.12, pyAt(34.5), dAt(0.82) + 0.1, { rot: [0, 0.5, 0] }));
      add(box(0.06, 0.06, 0.03, '#ff7a2e', 0.175, pyAt(34.5), dAt(0.82) + 0.2, { rot: [0, 0.5, 0], update: (t, n) => { const k = 0.75 + Math.sin(t * 3) * 0.25; n.tint = [k, k, k, 1]; } }));
      for (let i = 0; i < 3; i++) add(N({ mesh: mesh('puff', () => G.box(0.07, 0.07, 0.07, '#d8d8de')), unlit: true, pos: [0, 0, 0], tint: [1, 1, 1, 0.5], update: (t, n) => { const k = (t * 0.35 + i / 3) % 1; n.pos = [0.18 + Math.sin(t * 1.5 + i) * 0.05, pyAt(34.5) + k * 0.6, dAt(0.82) + 0.22]; n.rot = [t, t, 0]; const s = 0.5 + k; n.scl = [s, s, s]; n.tint = [1, 1, 1, 0.5 * (1 - k)]; } }));
    }

    /* Vie : clignement, respiration, humeur */
    const seed = opts.seed || 0;
    let m = mood, open = face.tex, shut = null;
    if (opts.only) inner.children = inner.children.filter(n => opts.only.includes(n.part));
    if (opts.blank) { face.tex = null; face.tint = [...RGB(opts.blank), 1]; }
    out.inner = inner;
    out.face = face;
    out.top = HT;
    // hauteur où poser la couronne présidentielle, par-dessus les cheveux et les chapeaux
    out.crownY = HT + ({ 'Haut-de-forme': 0.5, 'Couronne': 0.24, 'Bonnet': 0.36, 'Casquette': 0.17 }[acc] || { 'Afro': 0.36, 'Crête': 0.2, 'Banane': 0.2, 'Chignon': 0.32, 'Bouclé': 0.2, 'Perruque': 0.24 }[hair] || 0.1);
    out.wear = n => { n.pos = [0, out.crownY, 0]; inner.children.push(n); };
    out.setMood = x => { m = x; open = faceTex(a, x); shut = null; face.tex = open; };
    out.setTint = t => inner.children.forEach(n => { n.tint = t; });
    inner.update = t => {
      const k = (t * 0.9 + seed * 1.37) % 3.9;
      if (k < 0.11) { if (!shut) shut = faceTex(a, m, true); face.tex = shut; } else face.tex = open;
      // la tête se tourne à moitié vers la caméra
      let yaw = 0;
      if (opts.ry != null) {
        const c = E.camera.pos, w = opts.at;
        const want = Math.atan2(c[0] - w[0], c[2] - w[2]) - opts.ry;
        yaw = Math.max(-0.75, Math.min(0.75, Math.atan2(Math.sin(want), Math.cos(want)) * 0.8));
      }
      const s = t + seed * 2.1;
      let pitch = Math.sin(s * 1.1) * 0.025, roll = Math.sin(s * 0.7) * 0.03, y = Math.sin(s * 1.6) * 0.006;
      yaw += Math.sin(s * 0.5) * 0.07;
      if (m === 'joy') { y += Math.abs(Math.sin(s * 5)) * 0.05; roll += Math.sin(s * 5) * 0.08; }
      else if (m === 'sad') { pitch += 0.22; y -= 0.02; }
      else if (m === 'worried' || m === 'shock') { yaw += Math.sin(t * 38) * 0.03; }
      else if (m === 'smug') { pitch -= 0.1; roll += 0.08; }
      else if (m === 'focus') { pitch += 0.1; }
      inner.rot = [pitch, yaw, roll];
      inner.pos = [0, y, 0];
    };
    if (opts.still) inner.update = null;
    return out;
  }

  /* ---------- Corps assis (repère du siège : +z vers la table) ---------- */
  // stand : corps debout, pour la cabine d'essayage (semelles à y = -0,4)
  function body(av, role, seed = 0, stand = false) {
    const a = AV.sanitize(av), cloth = AV.color(a, 'shirt'), skin = AV.color(a, 'skin');
    const sleeve = AV.style(a, 'outfit') === 'T-shirt' || AV.style(a, 'outfit') === 'Hawaïenne' ? skin : AV.shade(cloth, 0.9);
    const Z = -0.3;
    const uv = (p, nz) => nz < 0 ? [0.03, 0.4] : [0.5 + p[0] / 0.8, (1.24 - p[1]) / 0.72];
    const g = N({ children: [
      N({ mesh: mesh('torso', () => loft([{ y: 1.24, w: 0.13, d: 0.1 }, { y: 1.2, w: 0.27, d: 0.15 }, { y: 1.12, w: 0.37, d: 0.19 }, { y: 0.92, w: 0.35, d: 0.2 }, { y: 0.55, w: 0.29, d: 0.19 }], '#ffffff', uv)), tex: torsoTex(a, role), pos: [0, 0, Z], unlit: true }),
      box(0.17, 0.16, 0.16, AV.shade(skin, 0.72), 0, 1.26, Z),
    ] });
    for (const s of [-1, 1]) {
      const sh = [s * 0.36, 1.08, Z], el = stand ? [s * 0.45, 0.83, Z + 0.02] : [s * 0.43, 0.82, Z + 0.14], ha = stand ? [s * 0.43, 0.6, Z + 0.1] : [s * 0.15, 0.94, 0.0];
      g.children.push(limb(sh, el, 0.17, AV.shade(cloth, 0.9)), limb(el, ha, 0.13, sleeve), box(0.12, 0.13, 0.12, skin, ha[0], ha[1], ha[2] + 0.02));
    }
    if (stand) {
      const o = AV.style(a, 'outfit'), shorts = o === 'Hawaïenne';
      const pants = shorts ? '#d8c49a' : o === 'T-shirt' || o === 'Col roulé' ? '#34507e' : AV.shade(cloth, 0.5);
      g.children.push(box(0.56, 0.2, 0.34, pants, 0, 0.5, Z));
      for (const s of [-1, 1]) g.children.push(
        box(0.24, 0.36, 0.28, pants, s * 0.15, 0.28, Z),
        box(0.2, 0.42, 0.22, shorts ? skin : pants, s * 0.15, -0.1, Z),
        box(0.22, 0.12, 0.38, shorts ? '#8a5a33' : '#1c1a22', s * 0.15, -0.34, Z + 0.06));
    }
    g.update = t => { g.scl = [1, 1 + Math.sin(t * 1.6 + seed * 2.1) * 0.006, 1]; };
    return g;
  }

  // Vêtement seul, sur un buste de couturière (pied à y = 0)
  function bust(av) {
    const a = AV.sanitize(av), k = AV.style(a, 'outfit');
    const b = body(a, null);
    b.update = null;
    const bare = k === 'T-shirt' || k === 'Hawaïenne';
    const sleeves = [-1, 1].map(s => limb([s * 0.36, 1.08, -0.3], [s * 0.46, bare ? 0.92 : 0.66, -0.26], 0.17, AV.shade(AV.color(a, 'shirt'), 0.9)));
    const neck = box(0.17, 0.16, 0.16, '#e8e2d6', 0, 1.26, -0.3);
    b.children = [b.children[0], neck, ...sleeves];
    b.pos = [0, -0.4, 0.3];
    return N({ children: [b, box(0.05, 0.3, 0.05, '#6b4a2a', 0, 0.1, 0), box(0.3, 0.04, 0.3, '#4e331c', 0, 0.02, 0)] });
  }
  // Pixels [[x, y, couleur], …] → relief : un petit cube par pixel (1 pixel = 1 unité, centré)
  function voxels(key, px, depth = 2) {
    return mesh('vox' + key, () => {
      const g = { pos: [], nor: [], uv: [], col: [] }, at = new Set(px.map(([x, y]) => x + ',' + y));
      const xs = px.map(p => p[0]), ys = px.map(p => p[1]), z = depth / 2;
      const cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2, cy = (Math.min(...ys) + Math.max(...ys) + 1) / 2;
      const quad = (a, b, c, d, n, col) => { for (const p of [a, b, c, a, c, d]) { g.pos.push(...p); g.nor.push(...n); g.uv.push(0, 0); g.col.push(...col); } };
      px.forEach(([x, y, c]) => {
        const rgb = RGB(c.length > 4 ? c : '#' + [...c.slice(1)].map(v => v + v).join('')), s = f => rgb.map(v => v * f);
        const x0 = x - cx, x1 = x0 + 1, y1 = cy - y, y0 = y1 - 1;
        quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], s(1));
        quad([x1, y0, -z], [x0, y0, -z], [x0, y1, -z], [x1, y1, -z], [0, 0, -1], s(0.6));
        if (!at.has((x + 1) + ',' + y)) quad([x1, y0, z], [x1, y0, -z], [x1, y1, -z], [x1, y1, z], [1, 0, 0], s(0.7));
        if (!at.has((x - 1) + ',' + y)) quad([x0, y0, -z], [x0, y0, z], [x0, y1, z], [x0, y1, -z], [-1, 0, 0], s(0.8));
        if (!at.has(x + ',' + (y - 1))) quad([x0, y1, z], [x1, y1, z], [x1, y1, -z], [x0, y1, -z], [0, 1, 0], s(1.1));
        if (!at.has(x + ',' + (y + 1))) quad([x0, y0, -z], [x1, y0, -z], [x1, y0, z], [x0, y0, z], [0, -1, 0], s(0.5));
      });
      return g;
    });
  }

  root.Perso = { init(engine) { E = engine; }, head, body, bust, voxels, ball, box, U };
})(typeof window !== 'undefined' ? window : globalThis);
