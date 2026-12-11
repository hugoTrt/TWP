/* ============================================================
 *  Scène 3D : salle, tapis vert brodé, bureaux selon le rôle,
 *  adversaires, cartes lancées et effets.
 * ============================================================ */
(function (root) {
  'use strict';
  const P = root.Pixel, G = root.PS1GL.Geo;

  const S = {
    E: null, rootNode: null, seatsNode: null, pileNode: null, fxNode: null, myDeskNode: null, portraitTex: null,
    tex: {}, meshes: {}, cardTex: {}, seats: [], heads: {}, pile: [], tweens: [], felt: null, feltTurn: 0, built: [], cam: null, ceremony: false, mode: 'menu', myRole: undefined,
    t0: performance.now(), onFrame: null, revolution: 0, revoTarget: 0, running: false,
  };

  // Une carte posée pour une autre valeur que la sienne est forcément un joker
  const isWildAs = (id, as) => Number(id.split('-')[0]) !== as;
  const TABLE_Y = 0.81;
  const MY_Z = 2.4, MY_Y = 0.08;    // mon bureau, un peu relevé pour rester visible
  const CARD_W = 0.3, CARD_D = 0.42;

  function tex(name, repeat) {
    const k = name + (repeat ? ':r' : '');
    if (!S.tex[k]) S.tex[k] = S.E.texture(P.textures[name](), repeat);
    return S.tex[k];
  }
  function canvasTex(key, canvas, repeat) {
    if (!S.tex[key]) S.tex[key] = S.E.texture(canvas, repeat);
    return S.tex[key];
  }
  function mesh(key, build) { if (!S.meshes[key]) S.meshes[key] = S.E.mesh(build()); return S.meshes[key]; }
  function N(o) { return S.E.node(o); }
  const deg = d => d * Math.PI / 180;

  /* ---------- Bureaux (du plus miteux au plus luxueux) ---------- */
  function box(w, h, d, color, x, y, z, extra = {}) {
    return N(Object.assign({ mesh: mesh(`b${w},${h},${d},${color},${extra.rep || 1}`, () => G.box(w, h, d, color, { rep: extra.rep || 1 })), pos: [x, y, z] }, extra));
  }
  function cyl(r, h, color, x, y, z, extra = {}) {
    return N(Object.assign({ mesh: mesh(`c${r},${h},${color},${extra.rTop},${extra.seg || 8}`, () => G.cyl(r, h, extra.seg || 8, color, extra.rTop == null ? null : extra.rTop)), pos: [x, y, z] }, extra));
  }
  function plate(text, style, x, y, z, w) {
    const c = P.plateCanvas(text, style);
    const h = w * c.height / c.width;
    return N({ mesh: mesh(`q${w},${h}`, () => G.quad(w, h)), tex: canvasTex('plate:' + style + text, c), pos: [x, y, z], rot: [deg(-12), 0, 0] });
  }
  function papers(x, z, n, y) {
    const g = N({ pos: [x, y, z] });
    for (let i = 0; i < n; i++) g.children.push(N({ mesh: mesh('paper', () => G.plane(0.2, 0.26)), tex: tex('paper'), pos: [i * 0.01, i * 0.006, -i * 0.01], rot: [0, (i % 3 - 1) * 0.12, 0] }));
    return g;
  }

  /* ---------- Drapeau de la présidence ---------- */
  // Le tissu est une chaîne de bandes verticales articulées : l'ondulation part de la hampe (x = 0).
  function flagCloth(w, h, amp = 0.5) {
    const n = 6, d = w / n;
    let next = null;
    for (let i = n - 1; i >= 0; i--) {
      const m = mesh(`fl${w},${h},${i}`, () => ({
        pos: [0, 0, 0, d, 0, 0, d, h, 0, 0, 0, 0, d, h, 0, 0, h, 0], nor: [0, 1, 2, 3, 4, 5].flatMap(() => [0, 0, 1]),
        uv: [i / n, 1, (i + 1) / n, 1, (i + 1) / n, 0, i / n, 1, (i + 1) / n, 0, i / n, 0], col: new Array(18).fill(1),
      }));
      next = N({ mesh: m, tex: S.tex.pflag, pos: [i ? d : 0, 0, 0], children: next ? [next] : [],
        update: (t, node) => {
          node.rot = [0, Math.cos(t * 2.6 - i * 1.1) * amp * (i ? 1 : 0.5), 0];
          node.tex = S.revolution > 0.5 ? S.tex.pflagR : S.tex.pflag;   // révolution : drapeau à l'envers
        } });
    }
    return next;
  }
  function setFlag(flag) {
    for (const [key, turned] of [['pflag', false], ['pflagR', true]]) {
      const c = root.Flag.draw(document.createElement('canvas'), flag, turned);
      if (S.tex[key]) S.E.updateTexture(S.tex[key], c); else S.tex[key] = S.E.texture(c);
    }
    S.seatsKey = null; // l'écharpe du Président change aussi
  }

  const DESK_LABEL = {
    'Président': ['PRÉSIDENT', 'gold'], 'Vice-président': ['VICE-PRÉSIDENT', 'silver'],
    'Neutre': ['CITOYEN', 'wood'], 'Vice-trou du cul': ['VICE-T.D.C.', 'paper'], 'Trou du cul': ['T.D.C.', 'cardboard'],
  };

  function buildDesk(role) {
    const d = N({ name: 'desk' });
    const add = n => (d.children.push(n), n);
    const H = 0.78;
    const [label, style] = DESK_LABEL[role] || ['CANDIDAT', 'wood'];
    if (role === 'Président') {
      add(box(1.7, 0.07, 0.8, '#ffffff', 0, H, 0, { tex: tex('mahogany', true), rep: 3 }));
      add(box(1.72, 0.025, 0.025, '#e2b94a', 0, H + 0.035, 0.4));
      add(box(1.72, 0.025, 0.025, '#e2b94a', 0, H - 0.03, 0.4));
      add(box(0.46, H - 0.04, 0.76, '#ffffff', -0.6, (H - 0.04) / 2, 0, { tex: tex('mahogany', true), rep: 2 }));
      add(box(0.46, H - 0.04, 0.76, '#ffffff', 0.6, (H - 0.04) / 2, 0, { tex: tex('mahogany', true), rep: 2 }));
      for (const x of [-0.6, 0.6]) for (const y of [0.2, 0.45]) add(box(0.06, 0.03, 0.02, '#f0c75a', x, y, 0.39));
      add(box(0.75, 0.008, 0.4, '#ffffff', 0, H + 0.04, 0.05, { tex: tex('leather', true) }));
      // lampe de banquier
      add(cyl(0.08, 0.03, '#c9a24a', -0.62, H + 0.05, -0.15));
      add(box(0.02, 0.25, 0.02, '#c9a24a', -0.62, H + 0.18, -0.15));
      add(box(0.32, 0.07, 0.13, '#1f7a3a', -0.62, H + 0.3, -0.1, { rot: [deg(-15), 0, 0] }));
      add(box(0.3, 0.01, 0.11, '#fff2a8', -0.62, H + 0.262, -0.09, { unlit: true }));
      // drapeau
      add(cyl(0.05, 0.03, '#c9a24a', 0.66, H + 0.05, -0.2));
      add(cyl(0.015, 0.8, '#d9d9d9', 0.66, H + 0.45, -0.2));
      const cloth = flagCloth(0.51, 0.34, 0.35);
      add(N({ pos: [0.67, H + 0.5, -0.2], children: [cloth] }));
      // téléphone rouge
      add(box(0.16, 0.05, 0.12, '#b3122e', 0.35, H + 0.06, -0.1));
      add(box(0.18, 0.035, 0.04, '#d11a38', 0.35, H + 0.1, -0.1));
      // encrier doré
      add(cyl(0.04, 0.05, '#e2b94a', -0.32, H + 0.065, -0.2, { seg: 6 }));
      add(plate(label, style, 0, H + 0.1, 0.3, 0.42));
    } else if (role === 'Vice-président') {
      add(box(1.6, 0.06, 0.75, '#ffffff', 0, H, 0, { tex: tex('wood', true), rep: 3 }));
      for (const x of [-0.74, 0.74]) for (const z of [-0.32, 0.32]) add(box(0.07, H - 0.03, 0.07, '#4e2a16', x, (H - 0.03) / 2, z));
      add(box(1.4, 0.12, 0.05, '#5e331e', 0, H - 0.1, 0.33));
      add(cyl(0.07, 0.03, '#9aa0a8', -0.6, H + 0.045, -0.15));
      add(box(0.02, 0.28, 0.02, '#9aa0a8', -0.6, H + 0.19, -0.15));
      add(cyl(0.12, 0.1, '#e8dcb0', -0.6, H + 0.36, -0.15, { rTop: 0.06 }));
      add(cyl(0.035, 0.08, '#2b2b2b', 0.5, H + 0.07, -0.2, { seg: 6 }));
      add(papers(0.25, 0.0, 3, H + 0.035));
      add(plate(label, style, 0, H + 0.1, 0.27, 0.48));
    } else if (role === 'Vice-trou du cul') {
      // table pliante bancale
      const top = add(box(1.3, 0.03, 0.6, '#ffffff', 0, H - 0.05, 0, { tex: tex('lightwood', true), rot: [0, 0, deg(2.5)] }));
      void top;
      add(box(0.03, 0.9, 0.03, '#7a7f86', -0.4, 0.36, 0, { rot: [0, 0, deg(28)] }));
      add(box(0.03, 0.9, 0.03, '#7a7f86', -0.4, 0.36, 0, { rot: [0, 0, deg(-28)] }));
      add(box(0.03, 0.9, 0.03, '#7a7f86', 0.4, 0.36, 0, { rot: [0, 0, deg(28)] }));
      add(box(0.03, 0.9, 0.03, '#7a7f86', 0.4, 0.36, 0, { rot: [0, 0, deg(-28)] }));
      add(cyl(0.05, 0.09, '#d9d2c3', 0.45, H + 0.02, -0.1, { seg: 6 }));          // mug fêlé
      add(box(0.005, 0.07, 0.003, '#4a3b2a', 0.47, H + 0.02, -0.05));
      add(papers(-0.3, 0.05, 1, H - 0.03));
      add(box(0.15, 0.012, 0.012, '#e8c860', 0.1, H - 0.025, 0.05, { rot: [0, 0.6, 0] }));  // crayon
      add(plate(label, style, -0.05, H + 0.03, 0.26, 0.4));
    } else if (role === 'Trou du cul') {
      // des cartons en guise de bureau
      add(box(0.7, 0.42, 0.55, '#ffffff', -0.32, 0.21, 0, { tex: tex('cardboard', true), rot: [0, deg(4), 0] }));
      add(box(0.62, 0.36, 0.5, '#ffffff', 0.36, 0.18, 0.02, { tex: tex('cardboard', true), rot: [0, deg(-6), 0] }));
      add(box(1.2, 0.3, 0.52, '#ffffff', 0.02, 0.58, 0, { tex: tex('cardboard', true), rot: [0, deg(-2), deg(1.5)] }));
      // bougie
      add(cyl(0.03, 0.12, '#efe9d8', -0.45, 0.79, -0.1, { seg: 6 }));
      add(N({ mesh: mesh('flame', () => G.box(0.025, 0.05, 0.025, '#ffb32b')), pos: [-0.45, 0.88, -0.1], unlit: true, update: (t, n) => { const k = 0.8 + Math.random() * 0.5; n.scl = [k, 0.8 + Math.random() * 0.6, k]; } }));
      // canette écrasée, boules de papier
      add(cyl(0.035, 0.06, '#b0b5bb', 0.38, 0.76, -0.08, { rot: [0, 0, deg(80)], seg: 6 }));
      for (const [x, z] of [[0.1, 0.12], [0.22, -0.15], [-0.15, 0.15]]) add(box(0.05, 0.05, 0.05, '#e8e2d2', x, 0.755, z, { rot: [0.5, x * 9, 0.3] }));
      // mouches
      for (let i = 0; i < 3; i++) {
        add(N({ mesh: mesh('fly', () => G.box(0.025, 0.012, 0.018, '#111111')), pos: [0, 0.9, 0], update: (t, n) => {
          const a = t * (2.4 + i * 0.7) + i * 2.1;
          n.pos = [Math.cos(a) * (0.25 + i * 0.06), 0.92 + Math.sin(t * 6 + i) * 0.05, Math.sin(a) * 0.2];
        } }));
      }
      add(plate(label, style, 0, 0.8, 0.28, 0.32));
    } else {
      // bureau métallique de base (Neutre / candidat)
      add(box(1.5, 0.05, 0.7, '#ffffff', 0, H, 0, { tex: tex('metal', true), rep: 2 }));
      add(box(0.42, H - 0.03, 0.66, '#7d8288', 0.52, (H - 0.03) / 2, 0));
      add(box(0.05, H - 0.03, 0.05, '#6d7278', -0.7, (H - 0.03) / 2, 0.3));
      add(box(0.05, H - 0.03, 0.05, '#6d7278', -0.7, (H - 0.03) / 2, -0.3));
      // vieux moniteur cathodique
      add(box(0.42, 0.34, 0.36, '#d8cfb4', -0.42, H + 0.2, -0.12));
      add(N({ mesh: mesh('screen', () => G.quad(0.32, 0.24, '#2a4fa8')), pos: [-0.42, H + 0.21, 0.065], unlit: true, update: (t, n) => { const f = 0.85 + Math.sin(t * 9) * 0.05; n.tint = [f, f, f, 1]; } }));
      add(cyl(0.045, 0.09, '#c0392b', 0.45, H + 0.07, -0.15, { seg: 6 }));
      add(papers(0.1, 0.05, 2, H + 0.03));
      add(plate(label, style, 0.05, H + 0.09, 0.25, 0.36));
    }
    return d;
  }

  /* ---------- Salle ---------- */
  // Change de décor (voir js/room.js)
  function setRoom(id) {
    const d = root.Rooms.build(id, S.E);
    S.room = id; S.decor = d;
    S.lamp = d.lamp;
    S.decorNode.children = [...d.node, d.lamp];
    S.E.fog = d.fog; S.E.clear = d.fog.color; S.E.ambient = d.ambient;
  }
  function buildRoom() {
    const E = S.E;
    const r = N();
    // table
    r.children.push(N({ mesh: E.mesh(G.cyl(0.45, 0.72, 8, '#3a1d10')), pos: [0, 0.36, 0] }));
    r.children.push(N({ mesh: E.mesh(G.cyl(1, 0.12, 22, '#ffffff')), tex: tex('mahogany', true), pos: [0, 0.72, 0], scl: [2.38, 1, 1.66] }));
    S.felt = N({ mesh: E.mesh(G.disc(2.22, 1.52, 24)), tex: canvasTex('felt', P.feltCanvas()), pos: [0, TABLE_Y, 0] });
    r.children.push(S.felt);
    // portrait officiel du Président au mur (il peut tomber en cas de destitution)
    S.portrait = N({ mesh: E.mesh(G.quad(1.1, 1.1)), pos: [0, 0.05, 0.05], tex: null });
    S.portraitGroup = N({ pos: [0, 2.7, -6.42], children: [
      N({ mesh: E.mesh(G.box(1.3, 1.5, 0.08, '#c9a24a')) }),
      S.portrait,
      N({ mesh: E.mesh(G.quad(1.1, 0.15, '#2a1a0a')), pos: [0, -0.62, 0.05] }),
    ] });
    r.children.push(S.portraitGroup);
    return r;
  }

  /* ---------- Cartes ---------- */
  function cardTexture(id, jokerAs) {
    const key = jokerAs != null ? id + '>' + jokerAs : id === 'back' ? id : P.cardKey(id);
    if (!S.cardTex[key]) S.cardTex[key] = S.E.texture(jokerAs != null ? P.jokerCanvas(id, jokerAs) : (id === 'back' ? P.backCanvas() : P.cardCanvas(id)));
    return S.cardTex[key];
  }
  function cardNode(id, jokerAs) {
    return N({ mesh: mesh('card', () => G.plane(CARD_W, CARD_D)), tex: cardTexture(id, jokerAs), name: 'card:' + id });
  }
  function seeded(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  }
  function pose(play, k) {
    const r = seeded(play.cards.join(','));
    return { x: (r() - 0.5) * 0.7, z: (r() - 0.5) * 0.4 - 0.05, ry: (r() - 0.5) * 1.0, y: TABLE_Y + 0.004 + k * 0.004 };
  }
  function cardTargets(play, k) {
    const p = pose(play, k);
    const n = play.cards.length;
    return play.cards.map((id, i) => {
      const off = (i - (n - 1) / 2) * 0.2;
      return { pos: [p.x + Math.cos(p.ry) * off, p.y + i * 0.0015, p.z - Math.sin(p.ry) * off], rot: [0, p.ry, 0] };
    });
  }

  // Construit le tas à partir de l'état (sans animation)
  function setPile(plays, jokerOn) {
    S.pileNode.children = [];
    S.pile = [];
    plays.slice(-6).forEach((pl, k) => addPlay(pl, k, jokerOn, true));
  }
  function addPlay(pl, k, jokerOn, revealed) {
    const tg = cardTargets(pl, k);
    const nodes = pl.cards.map((id, i) => {
      const isJ = jokerOn && isWildAs(id, pl.as);
      const n = cardNode(id, isJ && revealed ? pl.as : null);
      n.pos = tg[i].pos.slice(); n.rot = tg[i].rot.slice();
      S.pileNode.children.push(n);
      return n;
    });
    const entry = { play: pl, nodes };
    S.pile.push(entry);
    // les anciens plis s'assombrissent
    S.pile.forEach((e, idx) => { const age = S.pile.length - 1 - idx; e.nodes.forEach(n => { const f = Math.max(0.45, 1 - age * 0.12); n.tint = [f, f, f, 1]; }); });
    return entry;
  }

  /* ---------- Animations ---------- */
  // abort (facultatif) : dès qu'il renvoie vrai, l'animation saute à sa fin
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function tween(dur, step, abort) {
    return new Promise(res => S.tweens.push({ t0: performance.now(), dur, step, res, abort }));
  }
  const ease = t => 1 - Math.pow(1 - t, 3);

  // Lance un pli : depuis des points écran (ma main) ou depuis le siège d'un joueur
  async function throwPlay(pl, from, opts = {}) {
    const k = Math.min(S.pile.length, 5);
    const entry = addPlay(pl, k, opts.jokerOn, !pl.joker);
    const tg = cardTargets(pl, k);
    const dur = opts.fast ? 260 : 520;
    const anims = entry.nodes.map((n, i) => {
      let start;
      if (from.screen && from.screen[i]) start = S.E.unproject(from.screen[i].x, from.screen[i].y, 1.4);
      else start = seatWorld(from.seat).slice();
      const end = tg[i].pos, endRot = tg[i].rot;
      const spin = (Math.random() < 0.5 ? -1 : 1) * (Math.PI * 2 + Math.random() * Math.PI);
      n.pos = start.slice(); n.rot = [1.1, endRot[1] - spin, 0];
      n.scl = [0.8, 0.8, 0.8];
      return new Promise(r => setTimeout(r, i * (opts.fast ? 30 : 80))).then(() => tween(dur, t => {
        const e = ease(t);
        n.pos = [start[0] + (end[0] - start[0]) * e, start[1] + (end[1] - start[1]) * e + Math.sin(Math.PI * t) * 0.55, start[2] + (end[2] - start[2]) * e];
        n.rot = [1.1 * (1 - e), endRot[1] - spin * (1 - e), Math.sin(t * Math.PI) * 0.3];
        const s = 0.8 + 0.2 * e + Math.sin(Math.PI * t) * 0.15;
        n.scl = [s, s, s];
      }));
    });
    await Promise.all(anims);
    shake(0.035, 160);
    return entry;
  }

  // Le 7 joker « glitche » puis révèle sa nouvelle valeur
  async function revealJoker(entry, as, fast) {
    const js = entry.play.cards.map((id, i) => ({ id, n: entry.nodes[i] })).filter(x => isWildAs(x.id, as));
    const base = js.map(x => x.n.pos.slice());
    await tween(fast ? 150 : 480, t => {
      js.forEach((x, i) => {
        x.n.pos = [base[i][0] + (Math.random() - 0.5) * 0.06, base[i][1] + Math.random() * 0.03, base[i][2] + (Math.random() - 0.5) * 0.06];
        x.n.tex = Math.random() < 0.5 ? cardTexture(x.id) : cardTexture(x.id, as);
        x.n.tint = [0.6 + Math.random(), 0.4 + Math.random() * 0.4, 1.4, 1];
      });
      S.E.global = [1 + Math.random() * 0.3, 0.8, 1.2];
      void t;
    });
    js.forEach((x, i) => { x.n.pos = base[i]; x.n.tex = cardTexture(x.id, as); x.n.tint = [1, 1, 1, 1]; });
    entry.play.joker = false;
    S.E.global = [1, 1, 1];
  }

  async function clearPile(reason, byP, fast) {
    const nodes = S.pileNode.children.slice();
    const dur = fast ? 250 : 700;
    if (reason === 'two') {
      shake(0.12, 500);
      const vel = nodes.map(() => { const a = Math.random() * Math.PI * 2, s = 2.2 + Math.random() * 2.5; return [Math.cos(a) * s, 2 + Math.random() * 2.5, Math.sin(a) * s, (Math.random() - 0.5) * 20]; });
      const start = nodes.map(n => n.pos.slice());
      await tween(dur, t => {
        nodes.forEach((n, i) => {
          const v = vel[i], tt = t * dur / 1000;
          n.pos = [start[i][0] + v[0] * tt, start[i][1] + v[1] * tt - 4.9 * tt * tt, start[i][2] + v[2] * tt];
          n.rot = [v[3] * tt, n.rot[1] + v[3] * 0.02, v[3] * tt * 0.7];
          n.tint = [1.6, 1.2, 0.8, 1 - t];
        });
        S.E.global = [1 + (1 - t) * 0.6, 1 + (1 - t) * 0.3, 1];
      });
      S.E.global = [1, 1, 1];
    } else if (reason === 'four') {
      const start = nodes.map(n => n.pos.slice());
      await tween(dur, t => {
        nodes.forEach((n, i) => {
          n.pos = [start[i][0] * (1 - t), start[i][1] + Math.sin(t * Math.PI) * 0.4 - t * 0.2, start[i][2] * (1 - t)];
          n.rot = [0, n.rot[1] + 0.3, 0];
          const s = 1 - t * 0.8; n.scl = [s, s, s];
          n.tint = [1, 1, 1, 1 - t];
        });
      });
    } else {
      const target = seatWorld(byP);
      const start = nodes.map(n => n.pos.slice());
      await tween(dur, t => {
        const e = t * t;
        nodes.forEach((n, i) => {
          n.pos = [start[i][0] + (target[0] - start[i][0]) * e, start[i][1] + (target[1] - start[i][1]) * e + Math.sin(t * Math.PI) * 0.2, start[i][2] + (target[2] - start[i][2]) * e];
          const s = 1 - e * 0.7; n.scl = [s, s, s];
          n.tint = [1, 1, 1, 1 - e * 0.8];
        });
      });
    }
    S.pileNode.children = [];
    S.pile = [];
  }

  /* ---------- Accessoires de mise en scène ---------- */
  function lerp3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function addFx(n) { S.fxNode.children.push(n); return n; }
  function delFx(n) { S.E.remove(S.fxNode, n); }
  const PILE = () => [0, TABLE_Y + 0.02, -0.05];

  // Bombe lancée sur la table quand un 2 ferme le pli
  async function bomb(byP, fast) {
    const start = seatWorld(byP), end = [0.05, TABLE_Y + 0.13, -0.05];
    const spark = N({ mesh: mesh('spark', () => G.box(0.05, 0.05, 0.05, '#ffcc33')), pos: [0, 0.2, 0], unlit: true,
      update: (t, n) => { const k = 0.6 + Math.random() * 0.9; n.scl = [k, k, k]; n.tint = [1, 0.6 + Math.random() * 0.4, 0.2, 1]; } });
    const b = addFx(N({ pos: start.slice(), scl: [1.7, 1.7, 1.7], children: [
      N({ mesh: mesh('bombA', () => G.cyl(0.13, 0.12, 8, '#2a2a3a', 0.1)), pos: [0, 0.03, 0] }),
      N({ mesh: mesh('bombB', () => G.cyl(0.1, 0.06, 8, '#2a2a3a', 0.05)), pos: [0, 0.12, 0] }),
      N({ mesh: mesh('bombC', () => G.cyl(0.1, 0.06, 8, '#2a2a3a', 0.13)), pos: [0, -0.06, 0], rot: [Math.PI, 0, 0] }),
      N({ mesh: mesh('fuse', () => G.box(0.02, 0.08, 0.02, '#8a5a33')), pos: [0, 0.17, 0] }),
      spark,
    ] }));
    await tween(fast ? 200 : 520, t => {
      const e = ease(t);
      b.pos = lerp3(start, end, e); b.pos[1] += Math.sin(Math.PI * t) * 0.7;
      b.rot = [t * 6, t * 4, 0];
    });
    b.rot = [0, 0, 0];
    shake(0.04, 120);
    if (!fast) await tween(420, t => { const k = 1.7 * (1 + Math.sin(t * 40) * 0.08 * t); b.scl = [k, k, k]; });
    delFx(b);
    // explosion
    const ex = addFx(N({ mesh: mesh('expl', () => G.box(1, 1, 1, '#ffb030')), pos: end.slice(), unlit: true, tint: [1, 1, 1, 0.95] }));
    const ex2 = addFx(N({ mesh: mesh('expl2', () => G.box(1, 1, 1, '#fff2b0')), pos: end.slice(), rot: [0.6, 0.6, 0], unlit: true, tint: [1, 1, 1, 0.95] }));
    shake(0.16, 550);
    await tween(fast ? 200 : 450, t => {
      const s1 = 0.2 + t * 1.8, s2 = 0.15 + t * 1.2;
      ex.scl = [s1, s1 * 0.8, s1]; ex.rot = [t * 2, t * 3, 0]; ex.tint = [1, 1 - t * 0.5, 0.5, 1 - t];
      ex2.scl = [s2, s2, s2]; ex2.tint = [1, 1, 1, 1 - t];
      S.E.global = [1 + (1 - t) * 0.8, 1 + (1 - t) * 0.5, 1 + (1 - t) * 0.2];
    });
    delFx(ex); delFx(ex2);
    S.E.global = [1, 1, 1];
    scorch();
  }
  function scorch() {
    const d = addFx(N({ mesh: mesh('scorch', () => G.disc(0.45, 0.35, 10, '#111111')), pos: [0.05, TABLE_Y + 0.003, -0.05], tint: [1, 1, 1, 0.7] }));
    tween(3500, t => { d.tint = [1, 1, 1, 0.7 * (1 - t)]; }).then(() => delFx(d));
  }

  // Tampon géant qui écrase le pli lors d'un carré
  async function stamp(fast) {
    const top = [0, 2.6, -0.05], down = [0, TABLE_Y + 0.22, -0.05];
    const st = addFx(N({ pos: top.slice(), children: [
      N({ mesh: mesh('stH', () => G.cyl(0.07, 0.35, 8, '#8a5a33')), pos: [0, 0.3, 0] }),
      N({ mesh: mesh('stK', () => G.cyl(0.15, 0.1, 8, '#5e3a1e')), pos: [0, 0.5, 0] }),
      N({ mesh: mesh('stB', () => G.box(0.7, 0.12, 0.5, '#8a909c')), pos: [0, 0.07, 0] }),
      N({ mesh: mesh('stR', () => G.box(0.66, 0.05, 0.46, '#d61e2e')), pos: [0, -0.02, 0] }),
    ] }));
    await tween(fast ? 150 : 320, t => { st.pos = lerp3(top, down, t * t); });
    shake(0.09, 250);
    const ink = addFx(N({ mesh: mesh('ink', () => G.plane(0.66, 0.46)), tex: canvasTex('ink', P.plateCanvas('CARRÉ !', 'ink')), pos: [0, TABLE_Y + 0.004, -0.05], tint: [1, 1, 1, 0.9] }));
    if (!fast) await tween(160, t => { st.scl = [1 + t * 0.1, 1 - t * 0.15, 1 + t * 0.1]; });
    await tween(fast ? 150 : 380, t => { st.scl = [1, 1, 1]; st.pos = lerp3(down, top, ease(t)); });
    delFx(st);
    tween(3000, t => { ink.tint = [1, 1, 1, 0.9 * (1 - t)]; }).then(() => delFx(ink));
  }

  // « … ou rien ! » : le joueur p tape du poing sur la table, les cartes sautent,
  // et le joueur visé (next) panique. La promesse se résout au moment de l'impact.
  async function fistSlam(p, next, colors, fast) {
    const s = S.seats[p] || { x: 0, z: 2.6 }, l = Math.hypot(s.x, s.z) || 1;
    const dx = s.x / l, dz = s.z / l, skin = colors.skin, cloth = colors.cloth;
    const end = [dx * 0.62, TABLE_Y + 0.15, dz * 0.5 - 0.05];
    const fist = addFx(N({ pos: end, rot: [0, Math.atan2(dx, dz), 0], scl: [1.25, 1.25, 1.25], children: [
      box(0.32, 0.24, 0.3, skin, 0, 0, 0),
      ...[-0.12, -0.04, 0.04, 0.12].map(x => box(0.07, 0.17, 0.08, skin, x, 0.03, -0.17)),
      box(0.08, 0.1, 0.22, skin, -0.19, 0.02, -0.04),
      box(0.3, 0.22, 0.1, '#f4f1ea', 0, 0.02, 0.2), box(0.33, 0.27, 0.8, cloth, 0, 0.06, 0.62),
    ] }));
    await tween(fast ? 90 : 170, t => {
      const e = t * t;
      fist.pos = [end[0] + dx * 0.35 * (1 - e), end[1] + 1.1 * (1 - e), end[2] + dz * 0.35 * (1 - e)];
      fist.rot = [0.7 * (1 - e), Math.atan2(dx, dz), 0];
    });
    fist.rot = [0, Math.atan2(dx, dz), 0];
    shake(0.11, 260);
    const target = S.built[next];
    if (target) {
      const was = target.mood;
      target.head.setMood('shock');
      setTimeout(() => { if (S.built[next] === target) target.head.setMood(was); }, 1500);
    }
    // la suite se joue sans bloquer : les cartes retombent, le poing se retire
    const cards = S.pileNode.children.map(n => ({ n, y: n.pos[1], r: n.rot.slice(), k: 0.12 + Math.random() * 0.16, w: (Math.random() - 0.5) * 0.8 }));
    tween(fast ? 150 : 380, t => cards.forEach(c => {
      const h = Math.sin(t * Math.PI);
      c.n.pos[1] = c.y + h * c.k;
      c.n.rot = [c.r[0] + h * c.w, c.r[1], c.r[2] + h * c.w];
    })).then(() => wait(fast ? 60 : 420)).then(() => tween(fast ? 100 : 260, t => {
      fist.pos = [end[0] + dx * t * 1.6, end[1] + t * 0.7, end[2] + dz * t * 1.6];
    })).then(() => delFx(fist));
  }

  // Marteau de juge : « adjugé ! » quand tout le monde passe
  async function gavel(fast) {
    const base = [0.55, TABLE_Y + 0.02, 0.1];
    const g = addFx(N({ pos: base, rot: [0, -0.5, 0], children: [
      N({ mesh: mesh('gvBlock', () => G.cyl(0.13, 0.04, 8, '#5e3a1e')), pos: [0, 0.02, 0] }),
      N({ pos: [0.35, 0.05, 0], name: 'arm', children: [
        N({ mesh: mesh('gvHandle', () => G.box(0.42, 0.04, 0.04, '#8a5a33')), pos: [0.15, 0, 0] }),
        N({ mesh: mesh('gvHead', () => G.cyl(0.07, 0.22, 8, '#5e3a1e')), pos: [-0.08, 0, 0], rot: [Math.PI / 2, 0, 0] }),
      ] }),
    ] }));
    const arm = g.children[1];
    const hits = fast ? 1 : 2;
    for (let i = 0; i < hits; i++) {
      await tween(140, t => { arm.rot = [0, 0, -0.9 * (1 - t)]; arm.pos = [0.35 - 0.15 * t, 0.05 + 0.25 * (1 - t), 0]; });
      shake(0.03, 90);
      await tween(160, t => { arm.rot = [0, 0, -0.9 * t]; arm.pos = [0.2 + 0.15 * t, 0.05 + 0.25 * t, 0]; });
    }
    delFx(g);
  }

  // Coup d'État : le tireur sort un pistolet et abat le Président
  async function coup(shooter, victim, fast) {
    const from = seatWorld(shooter), to = seatWorld(victim);
    let gun = null;
    const meShooter = S.seats[shooter] && S.seats[shooter].me;
    if (!meShooter) {
      const dir = [to[0] - from[0], to[2] - from[2]];
      const yaw = Math.atan2(dir[0], dir[1]);
      const gp = [from[0] + Math.sin(yaw) * 0.45, from[1] - 0.15, from[2] + Math.cos(yaw) * 0.45];
      gun = addFx(N({ pos: gp, rot: [0, yaw, 0], scl: [0.01, 0.01, 0.01], children: [
        N({ mesh: mesh('gunBarrel', () => G.box(0.08, 0.08, 0.42, '#2a2a3a')), pos: [0, 0.05, 0.1] }),
        N({ mesh: mesh('gunGrip', () => G.box(0.07, 0.2, 0.09, '#3a2a1a')), pos: [0, -0.07, -0.06], rot: [0.3, 0, 0] }),
        N({ mesh: mesh('gunSight', () => G.box(0.02, 0.03, 0.03, '#111111')), pos: [0, 0.1, 0.27] }),
      ] }));
      await tween(fast ? 100 : 350, t => { const k = ease(t) * 1.6; gun.scl = [k, k, k]; });
      if (!fast) await new Promise(r => setTimeout(r, 300));
      // tir
      const tip = [gp[0] + Math.sin(yaw) * 0.55, gp[1] + 0.08, gp[2] + Math.cos(yaw) * 0.55];
      const flash = addFx(N({ mesh: mesh('muzzle', () => G.box(0.2, 0.2, 0.2, '#fff06a')), pos: tip, unlit: true, rot: [0.7, 0.7, 0] }));
      const dx = to[0] - tip[0], dy = to[1] - tip[1], dz = to[2] - tip[2];
      const L = Math.hypot(dx, dy, dz);
      const tracer = addFx(N({ mesh: mesh('tracer', () => G.box(0.025, 0.025, 1, '#ffe680')), unlit: true,
        pos: [tip[0] + dx / 2, tip[1] + dy / 2, tip[2] + dz / 2], rot: [-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0], scl: [1, 1, L] }));
      shake(0.08, 200);
      await tween(120, t => { gun.rot = [-0.5 * (1 - t), yaw, 0]; });
      delFx(flash); delFx(tracer);
    }
    // la victime s'effondre
    const head = S.heads[victim];
    if (head) {
      const p0 = head.pos.slice();
      await tween(fast ? 200 : 650, t => {
        const e = ease(t);
        head.rot = [0, 0, e * 1.45];
        head.pos = [p0[0] + e * 0.2, p0[1] - e * 0.55, p0[2]];
        head.setTint([1 + (1 - t) * 0.8, 1 - t * 0.5, 1 - t * 0.5, 1]);
      });
    } else if (!meShooter) await new Promise(r => setTimeout(r, fast ? 100 : 400));
    if (gun) { await tween(250, t => { const k = 1.6 * (1 - t); gun.scl = [k, k, k]; }); delFx(gun); }
  }

  // Destitution : le portrait officiel se décroche et s'écrase
  async function portraitFall(fast) {
    const g = S.portraitGroup;
    await tween(fast ? 150 : 250, t => { g.rot = [0, 0, Math.sin(t * Math.PI * 4) * 0.12]; });
    await tween(fast ? 250 : 650, t => {
      const e = t * t;
      g.pos = [0, 2.7 - e * 2.05, -6.42 + e * 0.35];
      g.rot = [e * 1.25, 0, e * 0.25];
    });
    shake(0.05, 160);
  }
  function resetPortrait() { S.portraitGroup.pos = [0, 2.7, -6.42]; S.portraitGroup.rot = [0, 0, 0]; }

  function shake(amount, ms) {
    S.E.camera.shake = amount;
    clearTimeout(S.shakeT);
    S.shakeT = setTimeout(() => { S.E.camera.shake = 0; }, ms);
  }

  /* ---------- Sièges / adversaires ---------- */
  // me = mon index ; on place les autres sur l'arc opposé
  function seatLayout(n, me) {
    const out = {};
    const others = [];
    for (let k = 1; k < n; k++) others.push((me + k) % n);
    const m = others.length;
    others.forEach((p, i) => {
      const spread = m >= 5 ? 56 : m === 4 ? 52 : 44;
      const a = m === 1 ? 0 : deg(-spread + (2 * spread * i) / (m - 1));
      const x = Math.sin(a) * 3.4, z = -Math.cos(a) * 2.9;
      out[p] = { x, z, ry: Math.atan2(-x, -z) };
    });
    out[me] = { x: 0, z: 2.6, ry: 0, me: true };
    return out;
  }

  function seatWorld(p) {
    const s = S.seats[p];
    if (!s) return [0, 1.2, 2.4];
    if (s.me) return [0, 1.3, 2.4];
    return [s.x, 1.6, s.z];
  }

  // players : [{name, role, avatarSvg, count, connected}] ; me : mon index
  function setPlayers(players, me) {
    if (S.ceremony) return; // la passation de pouvoir gère les sièges elle-même
    const key = players.map(p => [p.role, p.count, p.avKey, p.connected].join('|')).join('/') + '#' + me;
    if (key === S.seatsKey) return;
    const layout = seatLayout(players.length, me);
    S.seatsKey = key;
    S.seatsNode.children = [];
    S.seats = [];
    S.heads = {};
    S.built = [];
    players.forEach((p, i) => {
      const L = layout[i];
      S.seats[i] = L;
      if (L.me) return;
      const b = buildSeat(p, L);
      S.built[i] = b;
      S.heads[i] = b.head;
      S.seatsNode.children.push(b.g);
    });
  }

  // Un joueur assis : bureau de son rôle, chaise, corps, tête, cartes (et couronne pour le Président)
  function buildSeat(p, L) {
    const g = N({ pos: [L.x, 0, L.z], rot: [0, L.ry, 0] });
    const desk = buildDesk(p.role);
    desk.scl = [0.8, 0.8, 0.8];
    desk.pos = [0, 0, 0.25];
    g.children.push(desk);
    // chaise
    g.children.push(N({ mesh: mesh('chairback', () => G.box(0.7, 1.2, 0.1, '#3b1f14')), pos: [0, 1.0, -0.5] }));
    // corps et tête 3D (voir js/perso.js)
    const seed = Math.abs(L.x * 3.1 + L.z);
    g.children.push(root.Perso.body(p.avatar, p.role, seed));
    const head = root.Perso.head(p.avatar, p.mood, { seed, ry: L.ry, at: [L.x, 0, L.z] });
    head.pos = [0, CHIN_Y + head.top, HEAD_Z];
    if (p.connected === false) head.setTint([0.45, 0.45, 0.45, 1]);
    g.children.push(head);
    let crown = null;
    if (p.role === 'Président') {
      crown = crownNode();
      head.wear(crown);
    }
    // éventail de dos de cartes tenu en main
    const fan = N({ pos: [0, 0.98, 0.05], rot: [deg(-20), 0, 0], scl: [1.3, 1.3, 1.3] });
    const cnt = Math.min(p.count, 9);
    for (let c = 0; c < cnt; c++) {
      const a = (c - (cnt - 1) / 2) * 0.16;
      fan.children.push(N({ mesh: mesh('mini', () => G.quad(0.13, 0.18)), tex: cardTexture('back'), pos: [Math.sin(a) * 0.12, Math.cos(a) * 0.05, c * 0.002], rot: [0, 0, -a] }));
    }
    g.children.push(fan);
    return { g, desk, head, crown, mood: p.mood };
  }

  /* ---------- Passation de pouvoir ---------- */
  const CHIN_Y = 1.23, HEAD_Z = -0.28;
  const smooth = t => t * t * (3 - 2 * t);

  function crownNode() {
    const c = N({ name: 'crown', children: [N({ mesh: mesh('crownBase', () => G.cyl(0.2, 0.1, 10, '#f2c94c', 0.23)) })] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a);
      c.children.push(N({ mesh: mesh('crownSpike', () => G.cyl(0.08, 0.19, 4, '#ffe27a', 0.01)), pos: [x * 0.18, 0.13, z * 0.18] }));
      const gem = i % 2 ? '#e0203a' : '#3a7bff';
      c.children.push(N({ mesh: mesh('gem' + gem, () => G.box(0.06, 0.06, 0.06, gem)), pos: [x * 0.21, 0, z * 0.21], rot: [0, -a, 0], unlit: true }));
    }
    return c;
  }

  // Le bureau d'un siège s'enfonce dans le sol, celui du nouveau rôle en sort
  async function swapDesk(seat, role, T) {
    const old = seat.desk;
    await T(380, t => { old.pos = [Math.sin(t * 50) * 0.03, -t * t * 1.5, 0.25]; old.rot = [0, 0, Math.sin(t * 30) * 0.05]; });
    S.E.remove(seat.g, old);
    const d = seat.desk = buildDesk(role);
    d.pos = [0, -1.5, 0.25]; d.scl = [0.8, 0.8, 0.8];
    seat.g.children.push(d);
    await T(620, t => {
      const e = ease(t), s = 0.8 * (1 + Math.sin(t * Math.PI) * 0.12);
      d.pos = [0, -1.5 * (1 - e) + Math.sin(t * Math.PI) * 0.18, 0.25];
      d.scl = [s, s, s];
    });
    d.pos = [0, 0, 0.25]; d.scl = [0.8, 0.8, 0.8];
    shake(0.06, 180);
  }

  // o : { before, after (listes comme setPlayers), me, old (-1 si aucun), next, stop(), beat(nom) }
  // Si stop() devient vrai, toutes les étapes filent à leur fin et l'état final est posé.
  async function passation(o) {
    if (S.ceremony) return;
    const { before, after, me, old, next } = o;
    const stop = o.stop || (() => false);
    const beat = n => { if (o.beat && !stop()) o.beat(n); };
    const T = (dur, step) => tween(dur, step, stop);
    const props = [], fog = S.E.fog;
    const prop = n => { props.push(n); return addFx(n); };

    S.seatsKey = null;
    setPlayers(before, me);           // on repart des anciens rôles (et d'une tête bien droite)
    S.ceremony = true;
    try {
      // mon propre siège, vu de l'extérieur le temps de la cérémonie
      const L = p => (p === me ? { x: 0, z: 2.9, ry: Math.PI } : S.seats[p]);
      S.built[me] = buildSeat(before[me], L(me));
      S.seatsNode.children.push(S.built[me].g);
      S.myDeskNode.visible = false;
      S.built.forEach(b => { if (b && b.crown) b.crown.visible = false; });

      const narrow = S.E.width / S.E.height < 1;
      const D = narrow ? 3.2 : 2.9, fov = deg(narrow ? 66 : 50);
      const crownAt = (p, dy = 0) => { const s = L(p); const h = S.built[p].head; return [s.x + Math.sin(s.ry) * HEAD_Z, CHIN_Y + h.top + h.crownY + dy, s.z + Math.cos(s.ry) * HEAD_Z]; };
      // plan face au siège p : d = recul, side = décalage latéral
      const shot = (p, d = D, side = 0) => {
        const s = L(p), l = Math.hypot(s.x, s.z), ux = -s.x / l, uz = -s.z / l;
        return { pos: [s.x + ux * d - uz * side, 2.0, s.z + uz * d + ux * side], target: [s.x, 1.32, s.z], fov };
      };
      const look = c => { const d = [0, 1, 2].map(i => c.target[i] - c.pos[i]); return { yaw: Math.atan2(d[0], d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; };

      // un peu plus de lumière pour la cérémonie
      S.E.global = S.decor.cine;
      S.E.fog = { color: fog.color, near: Math.max(6, fog.near), far: Math.max(20, fog.far) };

      const crown = prop(crownNode());
      let cam0, p0;

      /* 1. D'où vient la couronne ? */
      if (old >= 0 && old !== next) {
        // l'ancien Président doit la rendre, et son bureau avec
        p0 = crownAt(old);
        crown.pos = p0.slice();
        beat('lift');
        await T(1100, t => {
          S.cam = shot(old, D * (1.25 - 0.25 * smooth(t)));
          crown.pos = [p0[0] + (Math.random() - 0.5) * 0.04 * t, p0[1], p0[2] + (Math.random() - 0.5) * 0.04 * t];
        });
        const oldHead = S.built[old];
        oldHead.head.setMood('sad');
        await T(650, t => { crown.pos = [p0[0], p0[1] + ease(t) * 0.5, p0[2]]; crown.rot = [0, t * 5, 0]; });
        beat('fall');
        await swapDesk(oldHead, after[old].role, T);
        await T(300, () => {});
        cam0 = shot(old); p0 = [p0[0], p0[1] + 0.5, p0[2]];
      } else if (old === next) {
        // réélu : elle n'a pas bougé
        p0 = crownAt(next);
        crown.pos = p0.slice();
        cam0 = shot(next, D * 1.3);
        beat('again');
        await T(1300, t => { S.cam = shot(next, D * (1.3 - 0.3 * smooth(t))); });
      } else {
        // premier mandat : elle descend du plafond
        const s = L(next), l = Math.hypot(s.x, s.z), ux = s.x / l, uz = s.z / l;
        cam0 = { pos: [-ux * 1.9, 1.7, -uz * 1.9], target: [ux * 0.6, 2.15, uz * 0.6], fov };
        S.cam = cam0;
        beat('descend');
        await T(1700, t => {
          crown.pos = [ux * 0.6, 4.6 - ease(t) * 2.3, uz * 0.6];
          crown.rot = [0, t * 9, 0];
        });
        p0 = [ux * 0.6, 2.3, uz * 0.6];
      }

      /* 2. La caméra vole jusqu'au nouveau Président */
      const cam1 = shot(next), p1 = crownAt(next, 0.65);
      const a = look(cam0), b = look(cam1);
      let dyaw = b.yaw - a.yaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); // par le plus court chemin
      if (old !== next) beat('fly');
      await T(old === next ? 500 : 1800, t => {
        const e = smooth(t), q = 1 - e;
        const pos = [0, 1, 2].map(i => q * q * cam0.pos[i] + 2 * q * e * (i === 1 ? 2.5 : 0) + e * e * cam1.pos[i]);
        if (old === next) { pos[0] = cam1.pos[0]; pos[2] = cam1.pos[2]; pos[1] = 2; }
        const yaw = a.yaw + dyaw * e, pitch = a.pitch + (b.pitch - a.pitch) * e;
        S.cam = { pos, fov, target: [pos[0] + Math.sin(yaw) * Math.cos(pitch), pos[1] + Math.sin(pitch), pos[2] + Math.cos(yaw) * Math.cos(pitch)] };
        crown.pos = lerp3(p0, p1, e);
        crown.pos[1] += Math.sin(Math.PI * e) * (old === next ? 0.1 : 0.6);
        crown.rot = [Math.sin(t * Math.PI) * 0.4, t * 12, 0];
      });

      /* 3. Le bureau se transforme dans un rai de lumière */
      const seat = S.built[next], sl = L(next);
      const beam = prop(N({ mesh: mesh('beam', () => G.cyl(0.95, 5, 10, '#ffe9a0', 0.3, false)), pos: [sl.x, 2.5, sl.z], unlit: true, tint: [1, 1, 1, 0.01] }));
      let spin = crown.rot[1];
      crown.update = () => { spin += 0.03; crown.rot = [0, spin, 0]; };
      await T(350, t => { S.cam = shot(next); beam.tint = [1, 1, 1, 0.01 + t * 0.14]; });
      if (before[next].role !== after[next].role) {
        beat('desk');
        await swapDesk(seat, after[next].role, T);
        await T(200, () => {});
      }

      /* 4. Couronnement */
      const top = crownAt(next, 0.65), rest = crownAt(next);
      await T(420, t => { crown.pos = lerp3(top, rest, t * t); });
      beat('crown');
      shake(0.08, 220);
      seat.head.setMood('joy');
      await T(320, t => {
        crown.pos = [rest[0], rest[1] + Math.abs(Math.sin(t * Math.PI * 2)) * 0.14 * (1 - t), rest[2]];
        seat.head.scl = [1 + Math.sin(t * Math.PI) * 0.15, 1 - Math.sin(t * Math.PI) * 0.18, 1];
      });
      seat.head.scl = [1, 1, 1];

      /* 5. Confettis */
      beat('hail');
      const colors = ['#ffd700', '#ff4d6d', '#4dd2ff', '#7cff6b', '#ffffff', '#b46bff'];
      const bits = colors.flatMap(col => Array.from({ length: 10 }, () => {
        const x = sl.x + (Math.random() - 0.5) * 3, z = sl.z + (Math.random() - 0.5) * 2.2;
        const y = 2.9 + Math.random() * 2.6, v = 1.1 + Math.random() * 0.8, w = Math.random() * 6;
        return { x, y, z, v, w, n: prop(N({ mesh: mesh('cfl' + col, () => G.box(0.05, 0.012, 0.04, col)), pos: [x, y, z], unlit: true })) };
      }));
      await T(3000, t => {
        const s = t * 3;
        bits.forEach(k => {
          k.n.pos = [k.x + Math.sin(s * 2 + k.w) * 0.12, Math.max(0.05, k.y - k.v * s), k.z];
          k.n.rot = [s * 3 + k.w, s * 2, k.w];
        });
        S.cam = shot(next, D * (1 + 0.12 * smooth(t)), Math.sin(smooth(t) * Math.PI) * 0.7);
      });
    } finally {
      props.forEach(delFx);
      S.cam = null;
      S.E.global = [1, 1, 1];
      S.E.fog = S.decor.fog;
      S.ceremony = false;
      S.myDeskNode.visible = S.mode === 'game';
      S.seatsKey = null;
      if (S.mode === 'game') setPlayers(after, me);
    }
  }

  async function setMyRole(role, animate) {
    if (role === S.myRole && S.myDesk) return;
    S.myRole = role;
    const E = S.E;
    const old = S.myDesk;
    const d = buildDesk(role);
    d.pos = [0, MY_Y, MY_Z];
    d.scl = [1.05, 1.05, 1.05];
    if (old && animate) {
      await tween(300, t => { old.pos = [0, MY_Y - t * 1.2, MY_Z]; });
    }
    if (old) E.remove(S.myDeskNode, old);
    S.myDesk = d;
    S.myDeskNode.children.push(d);
    if (animate) {
      await tween(450, t => { const e = ease(t); d.pos = [0, MY_Y + (1 - e) * 1.5 + Math.sin(t * Math.PI) * 0.05, MY_Z]; });
      shake(0.04, 150);
    }
  }

  function setPortrait(avatar) {
    const key = avatar ? JSON.stringify(avatar) : '';
    if (key === S.portraitKey) return;
    S.portraitKey = key;
    if (!avatar) { S.portrait.tex = null; S.portrait.tint = [0.15, 0.12, 0.1, 1]; return; }
    P.avatarCanvas(avatar, 'smug', c => {
      if (!S.portraitTex) S.portraitTex = S.E.texture(c); else S.E.updateTexture(S.portraitTex, c);
      S.portrait.tex = S.portraitTex;
      S.portrait.tint = [1, 1, 1, 1];
    });
  }

  function setMode(mode) {
    S.mode = mode;
    S.seatsNode.visible = mode === 'game';
    S.myDeskNode.visible = mode === 'game';
    S.pileNode.visible = mode === 'game';
    if (mode !== 'game') { S.pileNode.children = []; S.pile = []; }
  }
  function setRevolution(on) { S.revoTarget = on ? 1 : 0; }

  function cameraFor(t) {
    const c = S.E.camera;
    const aspect = S.E.width / S.E.height;
    if (S.lamp) S.lamp.visible = aspect >= 1 && !S.cam;
    if (S.cam) { Object.assign(c, { pos: S.cam.pos, target: S.cam.target, fov: S.cam.fov }); return; }
    if (S.mode === 'game') {
      const portrait = aspect < 1;
      c.fov = deg(portrait ? 72 : 52);
      c.pos = portrait ? [0, 3.1, 4.6] : [0, 2.35, 3.75];
      c.target = portrait ? [0, 0.35, -0.3] : [0, 0.98, -0.15];
    } else {
      const a = t * 0.12;
      c.fov = deg(aspect < 1 ? 75 : 55);
      c.pos = [Math.sin(a) * 4.4, 3.1, Math.cos(a) * 4.4];
      c.target = [0, 0.7, 0];
    }
  }

  function frame() {
    if (!S.running) return;
    const now = performance.now();
    const t = (now - S.t0) / 1000;
    S.tweens = S.tweens.filter(tw => {
      const k = tw.abort && tw.abort() ? 1 : Math.min(1, (now - tw.t0) / tw.dur);
      tw.step(k);
      if (k >= 1) { tw.res(); return false; }
      return true;
    });
    S.revolution += (S.revoTarget - S.revolution) * 0.08;
    // pendant une révolution, le tapis (et son logo) se retourne : le monde à l'envers
    if (S.felt) S.felt.rot = [0, Math.PI * S.revolution, 0];
    if (S.revolution > 0.01 && !S.tweens.length) S.E.global = [1 + 0.35 * S.revolution, 1 - 0.3 * S.revolution, 1 - 0.3 * S.revolution];
    // un autre décor (la boutique) occupe l'écran à la place de la salle
    if (S.stage) { S.stage.frame(t); S.E.render(t); requestAnimationFrame(frame); return; }
    cameraFor(t);
    S.E.render(t);
    if (S.onFrame) S.onFrame();
    requestAnimationFrame(frame);
  }

  function init(canvas) {
    const E = root.PS1GL.create(canvas, { pixel: 3, maxW: 460 });
    if (!E) return false;
    S.E = E;
    root.Perso.init(E);
    setFlag(root.Flag.current);
    S.rootNode = N();
    E.root = S.rootNode;
    S.decorNode = N();
    S.tableNode = buildRoom();
    S.rootNode.children.push(S.decorNode, S.tableNode);
    setRoom(root.Rooms.saved());
    S.myDeskNode = N(); S.seatsNode = N(); S.pileNode = N(); S.fxNode = N();
    S.rootNode.children.push(S.myDeskNode, S.seatsNode, S.pileNode, S.fxNode);
    setPortrait(null);
    setMode('menu');
    S.running = true;
    requestAnimationFrame(frame);
    return true;
  }

  // Confie l'écran à un autre décor { root, pixel, maxW, frame(t) } ; null pour revenir à la salle
  function setStage(stage) {
    const E = S.E;
    S.stage = stage;
    E.root = stage ? stage.root : S.rootNode;
    E.pixel = stage ? stage.pixel : 3;
    E.maxW = stage ? stage.maxW : 460;
    if (!stage) { E.fog = S.decor.fog; E.clear = S.decor.fog.color; E.ambient = S.decor.ambient; E.global = [1, 1, 1]; }
  }

  // Photo d'un décor pour le sélecteur du salon
  function snapshotRoom(id) {
    const E = S.E;
    if (!E) return null;
    const save = { root: E.root, cam: JSON.parse(JSON.stringify(E.camera)), global: E.global, fog: E.fog, clear: E.clear, ambient: E.ambient };
    const d = root.Rooms.build(id, E);
    E.root = N({ children: [...d.node, S.tableNode] });
    Object.assign(E.camera, { pos: [0, 2.3, 5.2], target: [0, 1.15, -2], fov: deg(48), shake: 0 });
    E.global = [1.15, 1.15, 1.15]; E.fog = d.fog; E.clear = d.fog.color; E.ambient = d.ambient;
    E.render(1);
    const src = E.canvas;
    let cw = src.width, ch = Math.round(cw * 9 / 16);
    if (ch > src.height) { ch = src.height; cw = Math.round(ch * 16 / 9); }
    const [c, ctx] = P.mk(160, 90);
    ctx.drawImage(src, (src.width - cw) / 2, (src.height - ch) / 2, cw, ch, 0, 0, 160, 90);
    E.root = save.root; Object.assign(E.camera, save.cam); E.global = save.global; E.fog = save.fog; E.clear = save.clear; E.ambient = save.ambient;
    return c.toDataURL();
  }

  // Photo d'un bureau pour le livre des règles
  function snapshotDesk(role) {
    const E = S.E;
    if (!E) return null;
    const save = { root: E.root, cam: JSON.parse(JSON.stringify(E.camera)), global: E.global, fog: E.fog };
    E.root = N({ children: [N({ mesh: mesh('snapfloor', () => G.plane(8, 8, '#ffffff', 4)), tex: tex('floor', true) }), buildDesk(role)] });
    Object.assign(E.camera, { pos: [1.25, 1.55, 1.85], target: [0, 0.62, 0], fov: deg(42), shake: 0 });
    E.global = [1, 1, 1];
    E.fog = { color: E.fog.color, near: 20, far: 40 };
    E.render(1);
    const src = E.canvas, w = src.width, h = src.height;
    let cw = w, ch = Math.round(w * 2 / 3);
    if (ch > h) { ch = h; cw = Math.round(h * 1.5); }
    const [c, ctx] = P.mk(150, 100);
    ctx.drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, 150, 100);
    E.root = save.root; Object.assign(E.camera, save.cam); E.global = save.global; E.fog = save.fog;
    return c.toDataURL();
  }

  function seatScreen(p, dy = 0) {
    const w = seatWorld(p);
    return S.E.project([w[0], w[1] + dy, w[2]]);
  }
  function pileScreen() { return S.E.project([0, TABLE_Y, -0.05]); }

  root.Scene = {
    init, setMode, setPlayers, setMyRole, setPortrait, setPile, throwPlay, revealJoker, clearPile,
    setRevolution, shake, seatScreen, pileScreen, buildDesk, snapshotDesk, snapshotRoom, state: S,
    setRoom, setStage, setFlag, bomb, stamp, gavel, fistSlam, coup, portraitFall, resetPortrait, passation,
    set onFrame(f) { S.onFrame = f; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
