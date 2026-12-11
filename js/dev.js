/* ============================================================
 *  Menu de développement (touche F2)
 *  Chargé par app.js uniquement en local : le site public ne
 *  télécharge jamais ce fichier.
 * ============================================================ */
(function () {
  'use strict';
  const A = window.__twpDev, R = window.Rules, SC = window.Scene, PX = window.Pixel, AV = window.Avatar;
  const { S, DEV, FX, DLG, esc, toast } = A;
  const ROLES = ['Président', 'Vice-président', 'Neutre', 'Vice-trou du cul', 'Trou du cul'];
  const SAVE = 'twp-dev-save2', CONF = 'twp-dev';
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };
  const conf = { open: false, tab: 'partie', n: 4, mode: 'classic', deck: 40, bots: 'normal', noboot: false, resume: false, side: 'left' };
  try { Object.assign(conf, JSON.parse(ls.get(CONF) || '{}')); } catch (e) { /* ignore */ }

  /* ---------- Fenêtre ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #dev-tab { position: fixed; left: 0; top: 45%; z-index: 9000; font: 11px var(--f-title); color: #000; background: #7cff6b; border: 2px solid #05072a; border-left: 0; border-radius: 0 5px 5px 0; padding: 8px 5px; cursor: pointer; writing-mode: vertical-rl; }
  #dev { position: fixed; top: 8px; bottom: 8px; width: min(372px, 94vw); z-index: 9001; display: none; flex-direction: column; font: 11px/1.45 var(--f-body); color: #eafbe6; background: rgba(6,20,10,.95); border: 2px solid #7cff6b; border-radius: 6px; box-shadow: 0 0 0 2px #05072a, 6px 6px 0 rgba(0,0,0,.5); }
  #dev.on { display: flex; } #dev.left { left: 8px; } #dev.right { right: 8px; }
  #dev .dh { display: flex; align-items: center; gap: 6px; padding: 7px 8px; background: #7cff6b; color: #031; }
  #dev .dh b { flex: 1; }
  #dev .dtabs { display: flex; border-bottom: 2px solid #2b6b2b; }
  #dev .dtabs button { flex: 1; border: 0; background: none; color: #9fdc97; font: inherit; padding: 8px 4px; cursor: pointer; }
  #dev .dtabs button.on { background: #17401c; color: #fff; }
  #dev .db { flex: 1; overflow-y: auto; padding: 8px; }
  #dev .di { border-top: 2px solid #2b6b2b; padding: 6px 8px; color: #9fdc97; white-space: pre-wrap; max-height: 92px; overflow: auto; }
  #dev h4 { margin: 12px 0 5px; font: inherit; color: #f2c94c; border-bottom: 1px solid #2b6b2b; }
  #dev h4:first-child { margin-top: 0; }
  #dev .g { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-bottom: 5px; }
  #dev .b { font: inherit; color: #eafbe6; background: #17401c; border: 1px solid #4f9f4f; border-radius: 3px; padding: 5px 7px; cursor: pointer; }
  #dev .b:hover { background: #2b6b2b; color: #fff; }
  #dev .b.on { background: #7cff6b; color: #031; }
  #dev .b.r { border-color: #e0334a; }
  #dev .p { margin: 4px 0; color: #9fdc97; }
  #dev .line { display: flex; align-items: center; gap: 4px; margin: 3px 0; }
  #dev .line span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #dev .cards { display: grid; grid-template-columns: repeat(10, 1fr); gap: 2px; }
  #dev .cards button { padding: 0; border: 2px solid transparent; background: none; cursor: pointer; opacity: .45; line-height: 0; }
  #dev .cards button.mine { border-color: #7cff6b; opacity: 1; }
  #dev .cards button.gone { opacity: .12; }
  #dev .cards img { width: 100%; }
  #dev .hands img { width: 26px; }`;
  document.head.appendChild(css);

  const tab = document.createElement('button');
  tab.id = 'dev-tab'; tab.textContent = 'DEV'; tab.title = 'Menu dev (F2)';
  const box = document.createElement('div');
  box.id = 'dev';
  box.innerHTML = '<div class="dh"><b>MENU DEV · F2</b><button class="b" data-a="side" title="Changer de côté">◀▶</button><button class="b" data-a="toggle" title="Fermer">✕</button></div><div class="dtabs"></div><div class="db"></div><div class="di"></div>';
  document.body.append(tab, box);
  const $d = s => box.querySelector(s);
  const $ = id => document.getElementById(id);

  /* ---------- Outils ---------- */
  const host = () => S.isHost && S.game;
  const inGame = () => S.view && S.view.phase !== 'lobby';
  function need(test, msg) { if (!test) toast('DEV : ' + msg); return !!test; }
  const needView = () => need(inGame(), 'lance d\'abord une partie (onglet PARTIE).');
  const needGame = () => needView() && need(host(), 'réservé à l\'hôte.');
  const needPlay = () => needGame() && need(S.game.phase === 'playing', 'seulement pendant une manche.');
  const push = () => { S.game.version++; A.hostBroadcast(); };
  const others = list => R.shuffle(S.game.players.map((_, i) => i).filter(i => !list.includes(i)));
  const closeDlg = () => { DLG.type = null; $('dlg').classList.remove('show'); };
  const setModified = g => { g.baseOptions.mode = 'modified'; g.options.mode = 'modified'; };

  /* ---------- Partie ---------- */
  function skipBoot() {
    if (!S.name) S.name = 'Testeur';
    if (!S.booted) A.finishBoot();
  }
  // Partie locale : aucun réseau, des bots à la place des autres joueurs
  function localGame(g) {
    skipBoot();
    A.cleanup();
    A.closeEditor();
    S.isHost = true; S.code = 'LOCAL'; S.game = g;
    A.hostBroadcast();
  }
  function quick() {
    const g = R.createGame({ deck: conf.deck, botLevel: conf.bots, jokerSeven: conf.deck !== 54, mode: conf.mode, room: window.Rooms.saved(), flag: window.Flag.saved() });
    const names = ['Robotine', 'Bip-Boup', 'HAL', 'Wall-E', 'Marvin', 'Jarvis'].filter(x => x !== S.name);
    g.players.push({ id: 'host', name: S.name || 'Testeur', avatar: AV.sanitize(S.avatar), hand: [], connected: true });
    for (let i = 1; i < conf.n; i++) g.players.push({ id: 'bot-' + i, name: names[i], avatar: AV.random(), bot: true, hand: [], connected: true });
    localGame(g); // passe par le salon, comme une vraie partie
    R.startGame(g);
    A.roundStarted();
    push();
  }
  function snapshot() { if (host() && S.game.phase !== 'lobby') ls.set(SAVE, JSON.stringify(S.game)); }
  function restore() {
    let g = null;
    try { g = JSON.parse(ls.get(SAVE)); } catch (e) { /* ignore */ }
    if (!need(g && g.players, 'aucune sauvegarde.')) return;
    g.players.forEach((p, i) => { if (i) { p.bot = true; p.replaced = false; p.connected = true; } });
    localGame(g);
  }
  function secondPlayer() {
    if (!need(S.isHost && S.peer, 'crée d\'abord un vrai salon (pas une partie rapide).')) return;
    const u = new URL(location.href);
    u.search = '?devjoin=Testeur' + Math.floor(Math.random() * 90 + 10);
    u.hash = S.code;
    window.open(u.href, '_blank');
  }

  /* ---------- Manche ---------- */
  // Amène la partie en phase de jeu, quelle que soit la phase actuelle
  function toPlaying() {
    const g = S.game;
    if (g.phase === 'roundEnd') R.startRound(g);
    while (g.phase === 'campaign') R.autoCampaign(g, R.campaignPending(g)[0]);
    push();
    return need(g.phase === 'playing', 'la partie est terminée, relance-en une.');
  }
  // Termine la manche dans l'ordre donné : le vrai moteur joue le dernier coup
  function endRound(order) {
    if (!toPlaying()) return;
    const g = S.game;
    closeDlg();
    const pen = order[order.length - 2], last = order[order.length - 1];
    g.finishOrder = order.slice(0, -2);
    g.players.forEach((p, i) => { p.hand = []; const k = g.finishOrder.indexOf(i); p.rank = k < 0 ? null : k; });
    const [low, next] = R.values(g.options).map(r => r + '-0');
    g.players[pen].hand = [R.cardFromId(low)];
    g.players[last].hand = [R.cardFromId(next)];
    g.trick = R.newTrick();
    g.turn = pen;
    const r = R.play(g, pen, [low]);
    if (!r.ok) toast('DEV : ' + r.error);
    push();
  }
  // Coup d'État et destitution : on attribue d'abord les anciens rôles voulus
  function drama(kind, pres, trou) {
    const g = S.game, n = g.players.length;
    if (kind === 'dest' && !need(n > 2, 'il faut au moins 3 joueurs pour une destitution.')) return;
    if (!toPlaying()) return;
    setModified(g);
    const mid = others([pres, trou]), names = R.roleNames(n);
    g.prevRoles = { pres, trou };
    [pres, ...mid, trou].forEach((p, i) => { g.players[p].role = names[i]; });
    push();
    endRound(kind === 'coup' ? [trou, ...mid, pres] : [...mid, trou, pres]);
  }

  /* ---------- Cartes ---------- */
  const allCards = () => R.makeDeck(S.game.options).map(c => c.id);
  const ownerOf = id => S.game.players.findIndex(p => p.hand.some(c => c.id === id));
  // Compose ma main. Une carte prise à un autre lui est échangée contre une des miennes
  // (ou une carte hors jeu), pour que personne ne se retrouve sans carte par accident.
  function setMyHand(wanted) {
    const deck = allCards(), ids = wanted.filter(id => deck.includes(id)); // seulement des cartes de ce paquet
    const g = S.game, me = g.players[0];
    if (!need(me.rank == null, 'tu as déjà fini cette manche.') || !need(ids.length, 'il te faut au moins une carte.')) return;
    const spare = me.hand.map(c => c.id).filter(id => !ids.includes(id))
      .concat(allCards().filter(id => ownerOf(id) < 0 && !ids.includes(id)));
    const hand = [];
    for (const id of ids) {
      const o = ownerOf(id);
      if (o > 0) {
        const h = g.players[o].hand, back = spare.shift();
        if (!back && h.length === 1) continue; // sa dernière carte : on la lui laisse
        h.splice(h.findIndex(c => c.id === id), 1);
        if (back) h.push(R.cardFromId(back));
      }
      hand.push(R.cardFromId(id));
    }
    if (!hand.length) return;
    me.hand = hand;
    g.players.forEach(p => R.sortHand(p.hand, g.options));
    push();
  }
  function toggleCard(id) {
    const h = S.game.players[0].hand.map(c => c.id);
    setMyHand(h.includes(id) ? h.filter(x => x !== id) : h.concat(id));
  }
  const rk = n => R.RANKS.indexOf(n);
  const four = n => [0, 1, 2, 3].map(s => rk(n) + '-' + s);
  const PRESETS = {
    'Les 4 jokers': [...four('7'), rk('6') + '-0', rk('10') + '-0'],
    'Les quatre 2': [...four('2'), rk('6') + '-0', rk('10') + '-0'],
    'Carré de Rois': [...four('R'), rk('6') + '-0', rk('10') + '-0'],
    '3 Dames + joker': [...four('D').slice(0, 3), rk('7') + '-0', rk('6') + '-0'],
    'Que des 6': four('6'),
    'Juste un 2 (je finis)': [rk('2') + '-0'],
  };

  /* ---------- Mises en scène ---------- */
  function fx(...events) {
    if (DLG.type === 'exchange') closeDlg();
    $('overlay-results').classList.remove('show');
    events.forEach(e => FX.queue.push(e));
    A.runQueue();
  }
  let paradeT;
  function parade(role) {
    const ov = $('overlay-results');
    ov.classList.add('show');
    $('results-stage').style.display = '';
    $('results-final').style.display = 'none';
    A.showRole({ p: S.view.me, name: S.view.players[S.view.me].name, role }, S.view);
    clearTimeout(paradeT);
    paradeT = setTimeout(() => { ov.classList.remove('show'); if (inGame()) A.render(); }, 2600);
  }
  function scenes() {
    const v = S.view, n = v ? v.players.length : 2, me = v ? v.me : 0, o = (me + 1) % n;
    const any = list => list[Math.floor(Math.random() * list.length)];
    const play = (p, x) => Object.assign({ type: 'play', p, cards: [rk('R') + '-0'], as: rk('R') }, x);
    const mid = [...Array(n).keys()].filter(i => i !== me && i !== o), names = R.roleNames(n);
    const roles = order => { const r = []; order.forEach((p, i) => { r[p] = names[i]; }); return r; };
    const BOT = roles([o, ...mid, me]), MOI = roles([me, ...mid, o]);
    const pass = (before, after) => () => fx({ type: 'passation', before, after });
    return {
      'Cartes': {
        'Carte lancée (bot)': () => fx(play(o)),
        'Carte lancée (moi)': () => fx(play(me)),
        'Joker': () => fx(play(o, { cards: [rk('7') + '-0'], as: rk('D'), joker: true })),
        '… ou rien': () => fx(play(o), play(me, { cards: [rk('R') + '-1'], equal: true })),
        'Passe': () => fx({ type: 'pass', p: o }),
        'Bombe (2)': () => fx(play(o, { cards: [rk('2') + '-0'], as: rk('2') }), { type: 'close', reason: 'two', by: o }),
        'Tampon (carré)': () => fx(play(o, { cards: four('R') }), { type: 'close', reason: 'four', by: o }),
        'Marteau (pli gagné)': () => fx(play(o), { type: 'close', reason: 'pass', by: o }),
        'Premier arrivé': () => fx({ type: 'finish', p: o, place: 1 }),
      },
      'Passation de pouvoir': {
        'Premier mandat : moi': pass([], MOI), 'Premier mandat : bot': pass([], BOT),
        'Moi → bot': pass(MOI, BOT), 'Bot → moi': pass(BOT, MOI),
        'Réélu : moi': pass(MOI, MOI), 'Réélu : bot': pass(BOT, BOT),
      },
      'Grands événements': {
        'Révolution': () => fx({ type: 'revolution', p: o, on: true }),
        'Contre-révolution': () => fx({ type: 'revolution', p: o, on: false }),
        'Coup d\'État : je tire': () => fx({ type: 'coup', p: me, victim: o }),
        'Coup d\'État : je meurs': () => fx({ type: 'coup', p: o, victim: me }),
        'Destitution': () => { fx({ type: 'destitution', p: o }); setTimeout(() => SC.resetPortrait(), 5000); },
        'Fuite presse': () => fx({ type: 'leak', p: o, card: rk('2') + '-3' }),
        'Décret': () => fx({ type: 'decree', p: o, label: any(R.DECREES).label }),
        'Discours': () => fx({ type: 'speech', p: o, text: any(R.SPEECHES) }),
        'Intro de manche': () => fx({ type: 'roundStart', round: v.round }),
      },
      'Défilé des rôles': Object.fromEntries(ROLES.map(r => [r, () => parade(r)])),
      'Mon bureau': Object.fromEntries([...ROLES, 'Candidat'].map(r => [r, () => SC.setMyRole(r === 'Candidat' ? null : r, true)])),
    };
  }

  /* ---------- Onglets ---------- */
  const btn = (a, label, on, cls = '') => `<button class="b ${on ? 'on' : ''} ${cls}" data-a="${esc(a)}">${esc(label)}</button>`;
  const g_ = (...b) => `<div class="g">${b.join('')}</div>`;
  const NOGAME = '<p class="p">Lance d\'abord une partie (onglet PARTIE). Il faut être l\'hôte.</p>';

  function tabPartie() {
    return `<h4>Partie rapide (sans réseau)</h4>
      ${g_('Joueurs', ...[2, 3, 4, 5, 6].map(n => btn('n:' + n, n, conf.n === n)))}
      ${g_('Mode', btn('mode:classic', 'Classique', conf.mode === 'classic'), btn('mode:modified', 'Modifiée', conf.mode === 'modified'))}
      ${g_('Paquet', ...[32, 40, 54].map(d => btn('deck:' + d, d + ' cartes', conf.deck === d)))}
      ${g_('Bots', ...R.BOT_LEVELS.map(l => btn('bots:' + l.id, l.label, conf.bots === l.id)))}
      ${g_(btn('quick', '▶ LANCER LA PARTIE', true))}
      <h4>Décor de la salle</h4>
      ${g_(...window.Rooms.names(true).map(r => btn('room:' + r.id, r.label, SC.state.room === r.id)))}
      <h4>État de la partie</h4>
      ${g_(btn('save', 'Sauver'), btn('restore', 'Recharger'), btn('copy', 'Copier l\'état (JSON)'))}
      <p class="p">Recharger remet tout comme à la sauvegarde, même après un F5.</p>
      <h4>Au chargement de la page</h4>
      ${g_(btn('noboot', 'Sauter l\'allumage', conf.noboot), btn('resume', 'Reprendre la partie après F5', conf.resume))}
      <h4>Multijoueur</h4>
      ${g_(btn('second', 'Ouvrir un 2e joueur (nouvel onglet)'))}
      <p class="p">Pour un vrai salon, créé avec « Créer un salon ».</p>`;
  }
  function tabManche() {
    if (!host() || !inGame()) return NOGAME;
    const g = S.game;
    return `<h4>Vitesse</h4>
      ${g_(btn('paused', 'Bots en pause', DEV.paused), btn('auto', 'Jouer à ma place', DEV.auto), btn('turbo', 'Turbo', DEV.turbo), btn('step', 'Jouer 1 coup'))}
      <h4>Finir la manche tout de suite</h4>
      ${g.players.map((p, i) => `<div class="line"><span>${esc(p.name)}${i ? '' : ' (toi)'}${p.role ? ' · ' + esc(p.role) : ''}</span>${btn('first:' + i, 'Président')}${btn('last:' + i, 'Trou du cul')}</div>`).join('')}
      <h4>Coups de théâtre (passe en mode modifié)</h4>
      ${g_(btn('drama:coup:1:0', 'Coup d\'État : je gagne', 0, 'r'), btn('drama:coup:0:1', 'Coup d\'État : je tombe', 0, 'r'), btn('drama:dest:0:1', 'Je suis destitué', 0, 'r'), btn('drama:dest:1:0', 'Un bot est destitué', 0, 'r'))}
      <h4>Enchaîner</h4>
      ${g_(btn('next', 'Manche suivante'), btn('end', 'Bilan de mandat'))}
      <h4>Règles de cette manche</h4>
      ${g_(btn('revo', 'Révolution', g.revolution), btn('dir', 'Sens inversé', g.dir === -1), btn('leak', 'Fuite au prochain coup'))}
      ${g_(...[['jokerSeven', '7 joker'], ['twoCloses', 'BOOM'], ['fourCloses', 'Carré ferme'], ['equalAllowed', '… ou rien']].map(([k, l]) => btn('opt:' + k, l, g.options[k])))}
      <h4>Ma popularité</h4>
      ${g_(...[0, 25, 50, 75, 100].map(x => btn('pop:' + x, x + ' %', g.players[0].pop === x)))}`;
  }
  function tabCartes() {
    if (!host() || !inGame()) return NOGAME;
    const g = S.game;
    if (g.phase !== 'playing') return '<p class="p">Disponible pendant une manche.</p>';
    const ranks = [...new Set(R.makeDeck(g.options).map(c => c.r))].filter(r => r !== R.REAL_JOKER);
    const cell = (r, s) => {
      const id = r + '-' + s, o = ownerOf(id);
      return `<button data-a="card:${id}" class="${o === 0 ? 'mine' : o < 0 ? 'gone' : ''}" title="${esc(R.label(R.cardFromId(id)) + ' : ' + (o < 0 ? 'hors jeu' : g.players[o].name))}"><img src="${PX.cardURL(id)}" alt=""></button>`;
    };
    return `<h4>Ma main (clique pour ajouter ou retirer)</h4>
      <div class="cards" style="grid-template-columns:repeat(${ranks.length},1fr)">${R.SUITS.map((_, s) => ranks.map(r => cell(r, s)).join('')).join('')}${R.DECKS[g.options.deck].jokers ? cell(R.REAL_JOKER, 0) + cell(R.REAL_JOKER, 1) : ''}</div>
      <p class="p">Cadre vert : à toi. Très pâle : hors jeu. Si tu prends une carte à un bot, il en reçoit une autre.</p>
      <h4>Mains toutes prêtes</h4>
      ${g_(...Object.keys(PRESETS).map(k => btn('preset:' + k, k)))}
      <h4>Table</h4>
      ${g_(btn('myturn', 'C\'est mon tour', g.turn === 0), btn('clear', 'Vider le pli'))}
      <h4>Mains des autres</h4>
      <div class="hands">${g.players.map((p, i) => i ? `<div class="p">${esc(p.name)} (${p.hand.length})</div><div class="g">${p.hand.map(c => `<img src="${PX.cardURL(c.id)}" alt="${esc(R.label(c))}">`).join('')}</div>` : '').join('')}</div>`;
  }
  function tabScenes() {
    if (!inGame()) return '<p class="p">Lance d\'abord une partie (onglet PARTIE).</p>';
    return '<p class="p">Rejoue une animation sans rien changer à la partie.</p>' + Object.entries(scenes()).map(([t, l]) =>
      `<h4>${esc(t)}</h4>${g_(...Object.keys(l).map(k => btn('fx:' + t + '|' + k, k)))}`).join('');
  }
  const TABS = { partie: ['PARTIE', tabPartie], manche: ['MANCHE', tabManche], cartes: ['CARTES', tabCartes], scenes: ['SCÈNES', tabScenes] };

  /* ---------- Affichage ---------- */
  let lastHTML = '';
  function draw() {
    tab.style.display = conf.open ? 'none' : '';
    box.className = conf.side + (conf.open ? ' on' : '');
    if (!conf.open) return;
    if (!TABS[conf.tab]) conf.tab = 'partie';
    const html = TABS[conf.tab][1]();
    if (html !== lastHTML) {
      lastHTML = html;
      $d('.dtabs').innerHTML = Object.entries(TABS).map(([k, [l]]) => `<button data-a="tab:${k}" class="${k === conf.tab ? 'on' : ''}">${l}</button>`).join('');
      $d('.db').innerHTML = html;
    }
    const t = infoText();
    if ($d('.di').textContent !== t) $d('.di').textContent = t;
  }
  let frames = 0, fps = 0, fpsT = performance.now();
  (function count() {
    const t = performance.now();
    frames++;
    if (t - fpsT > 1000) { fps = Math.round(frames * 1000 / (t - fpsT)); frames = 0; fpsT = t; }
    requestAnimationFrame(count);
  })();
  function infoText() {
    const v = S.view;
    let t = fps + ' images/s · ' + (!v ? 'pas de partie' : `${S.isHost ? (S.peer ? 'hôte' : 'partie locale') : 'invité'} · ${v.phase} · manche ${v.round}`);
    if (v && v.phase === 'playing' && v.turn >= 0) {
      t += `\nTour : ${v.players[v.turn].name} · pli : ${v.trick.count ? v.trick.count + '× ' + R.RANKS[v.trick.rank] : 'vide'}${v.trick.forced != null ? ' (ou rien)' : ''}${v.revolution ? ' · RÉVOLUTION' : ''}`;
      t += '\nCartes : ' + v.players.map(p => p.name + ' ' + p.count).join(', ');
    }
    if (FX.running) t += '\nAnimation en cours, ' + FX.queue.length + ' en attente';
    return t;
  }

  /* ---------- Actions ---------- */
  const ACT = {
    toggle() { conf.open = !conf.open; },
    side() { conf.side = conf.side === 'left' ? 'right' : 'left'; },
    tab(x) { conf.tab = x; lastHTML = ''; $d('.db').scrollTop = 0; },
    n(x) { conf.n = Number(x); },
    mode(x) { conf.mode = x; },
    deck(x) { conf.deck = Number(x); },
    bots(x) { conf.bots = x; },
    noboot() { conf.noboot = !conf.noboot; },
    resume() { conf.resume = !conf.resume; if (conf.resume) conf.noboot = true; },
    room(x) {
      if (!S.has3D) return;
      window.Rooms.save(x);
      if (host()) { S.game.baseOptions.room = x; push(); } else SC.setRoom(x);
    },
    quick, restore, second: secondPlayer,
    save() { if (needGame()) { snapshot(); toast('DEV : partie sauvée.'); } },
    copy() {
      if (!need(S.view, 'pas de partie.')) return;
      const txt = JSON.stringify(host() ? S.game : S.view, null, 1);
      navigator.clipboard.writeText(txt).then(() => toast('DEV : état copié.'), () => { console.log(txt); toast('DEV : copie refusée, état affiché dans la console (F12).'); });
    },
    paused() { DEV.paused = !DEV.paused; A.scheduleBots(); },
    auto() { DEV.auto = !DEV.auto; A.scheduleBots(); },
    turbo() { DEV.turbo = !DEV.turbo; },
    step() {
      if (!needPlay()) return;
      const g = S.game, p = g.turn, m = R.botMove(g, p);
      const r = m.type === 'play' ? R.play(g, p, m.cards, m.as) : R.pass(g, p);
      if (!r.ok) toast('DEV : ' + r.error);
      push();
    },
    first(x) { if (needGame()) endRound([Number(x), ...others([Number(x)])]); },
    last(x) { if (needGame()) endRound([...others([Number(x)]), Number(x)]); },
    drama(x) { if (needGame()) { const [kind, pres, trou] = x.split(':'); drama(kind, Number(pres), Number(trou)); } },
    next() {
      if (!needGame()) return;
      const g = S.game;
      if (g.phase !== 'roundEnd') endRound(others([]));
      if (g.phase !== 'roundEnd') return;
      R.startRound(g);
      A.roundStarted();
      push();
    },
    end() { if (needGame() && need(S.game.phase !== 'summary', 'déjà fait.')) { R.endGame(S.game); push(); } },
    revo() { if (needPlay()) { S.game.revolution = !S.game.revolution; push(); } },
    dir() { if (needPlay()) { S.game.dir = S.game.dir === -1 ? 1 : -1; push(); } },
    leak() { if (needPlay()) { setModified(S.game); S.game.leakDone = false; S.game.leakAt = 0; toast('DEV : fuite au prochain coup.'); push(); } },
    opt(x) { if (needPlay()) { const g = S.game; g.options[x] = !g.options[x]; g.players.forEach(p => R.sortHand(p.hand, g.options)); push(); } },
    pop(x) { if (needGame()) { S.game.players[0].pop = Number(x); push(); } },
    card(x) { if (needPlay()) toggleCard(x); },
    preset(x) { if (needPlay()) setMyHand(PRESETS[x]); },
    myturn() { if (needPlay() && need(S.game.players[0].rank == null, 'tu as déjà fini.')) { S.game.turn = 0; push(); } },
    clear() { if (needPlay()) { S.game.trick = R.newTrick(); push(); } },
    fx(x) { if (needView()) { const [t, n] = x.split('|'); scenes()[t][n](); } },
  };
  function act(a) {
    const i = a.indexOf(':');
    ACT[i < 0 ? a : a.slice(0, i)](i < 0 ? '' : a.slice(i + 1));
    ls.set(CONF, JSON.stringify(conf));
    draw();
  }

  tab.onclick = () => { act('toggle'); tab.blur(); };
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    b.blur(); // sinon Entrée relancerait le bouton au lieu de jouer
    act(b.dataset.a);
  });
  window.addEventListener('keydown', e => {
    if (e.key !== 'F2') return;
    e.preventDefault(); e.stopPropagation();
    act('toggle');
  }, true);
  window.addEventListener('beforeunload', () => { if (conf.resume) snapshot(); });
  setInterval(draw, 500);
  draw();

  /* ---------- Au chargement ---------- */
  const join = new URLSearchParams(location.search).get('devjoin');
  if (join) {
    // onglet « 2e joueur » : pseudo et visage à part, connexion directe au salon
    const code = location.hash.replace('#', '').toUpperCase();
    S.name = join.slice(0, 16);
    S.avatar = AV.random();
    skipBoot();
    if (code) A.joinRoom(code);
  } else if (conf.resume && ls.get(SAVE)) restore();
  else if (conf.noboot) skipBoot();
})();
