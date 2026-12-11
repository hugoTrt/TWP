/* ============================================================
 *  THE WORST PRESIDENT — réseau (PeerJS / WebRTC) + interface
 *  L'hôte fait tourner la partie dans son navigateur et envoie
 *  à chaque joueur uniquement ce qu'il a le droit de voir.
 * ============================================================ */
(function () {
  'use strict';
  const R = window.Rules, AV = window.Avatar, PX = window.Pixel, SC = window.Scene, SFX = window.SFX, IC = window.Icons;
  const PREFIX = 'twp-fr-v1-';
  const MAX_PLAYERS = R.MAX_PLAYERS;
  const BOT_NAMES = ['Robotine', 'Bip-Boup', 'HAL', 'Wall-E', 'Marvin', 'R2', 'Jarvis', 'Bender'];
  const $ = id => document.getElementById(id);
  const wait = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- État local ---------- */
  const S = {
    isHost: false, peer: null, hostConn: null, conns: new Map(),
    game: null, chat: [], view: null,
    name: '', avatar: null, code: '',
    selected: new Set(), jokerAs: -1,
    botTimer: null, botHoldUntil: 0, campaignTimer: null,
    leaving: false, has3D: false, booted: false,
    newCards: new Set(),
    held: null, // rôles d'avant la fin de manche, affichés en 3D jusqu'à la passation de pouvoir
  };
  // Réglages du menu de développement (js/dev.js, chargé seulement en local)
  const DEV = { paused: false, auto: false, turbo: false };
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };

  /* ============================================================
   *  HÔTE
   * ============================================================ */
  function randomCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)];
    return s;
  }

  function createRoom(attempt = 0) {
    S.isHost = true;
    S.code = randomCode();
    busy(true, 'Création du salon…');
    const peer = new Peer(PREFIX + S.code, { debug: 1 });
    S.peer = peer;
    peer.on('open', () => {
      busy(false);
      S.game = R.createGame({ room: window.Rooms.saved(), flag: window.Flag.saved(), ...deckOptions(store.get('twp-deck')), botLevel: R.BOT_LEVELS.some(l => l.id === store.get('twp-bots')) ? store.get('twp-bots') : 'normal' });
      S.game.players.push({ id: 'host', name: S.name, avatar: AV.sanitize(S.avatar), hand: [], connected: true });
      location.hash = S.code;
      SFX.ok();
      hostBroadcast();
    });
    peer.on('connection', conn => {
      conn.on('open', () => S.conns.set(conn.peer, conn));
      conn.on('data', msg => hostHandle(conn.peer, msg));
      conn.on('close', () => hostDisconnect(conn.peer));
      conn.on('error', () => hostDisconnect(conn.peer));
    });
    peer.on('error', e => {
      if (e.type === 'unavailable-id' && attempt < 5) { peer.destroy(); createRoom(attempt + 1); return; }
      busy(false);
      if (!S.game) { toast('Impossible de créer le salon : ' + (e.type || e.message)); S.isHost = false; goHome(); }
      else if (e.type !== 'peer-unavailable') toast('Erreur réseau : ' + (e.type || e.message));
    });
    peer.on('disconnected', () => { if (!S.leaving) setTimeout(() => { try { peer.reconnect(); } catch (e) { /* ignore */ } }, 1500); });
  }

  // Réglages liés à un paquet : à 54 cartes, les vrais jokers remplacent le 7
  function deckOptions(d) { const deck = R.DECKS[d] ? Number(d) : R.DEFAULT_OPTIONS.deck; return { deck, jokerSeven: deck !== 54 }; }

  function seatOf(peerId) { return peerId === 'host' ? 0 : S.game.players.findIndex(p => p.id === peerId); }
  function hostSend(peerId, msg) {
    const c = S.conns.get(peerId);
    if (c && c.open) { try { c.send(msg); } catch (e) { /* ignore */ } }
  }

  function hostHandle(peerId, msg) {
    if (!msg || typeof msg !== 'object') return;
    const g = S.game;
    if (msg.t === 'join') {
      const name = String(msg.name || '').trim().slice(0, 16) || 'Joueur';
      const back = g.players.findIndex(p => (!p.bot || p.replaced) && p.connected === false && p.name.toLowerCase() === name.toLowerCase());
      if (back > 0) {
        const p = g.players[back];
        p.id = peerId; p.connected = true; p.avatar = AV.sanitize(msg.avatar);
        if (p.replaced) { p.bot = false; p.replaced = false; }
        addSys(`${p.name} est de retour.`);
        hostBroadcast();
        return;
      }
      if (g.phase !== 'lobby') { hostSend(peerId, { t: 'fatal', msg: 'La partie a déjà commencé. Reconnecte-toi avec le même pseudo si tu y étais.' }); return; }
      if (g.players.length >= MAX_PLAYERS) { hostSend(peerId, { t: 'fatal', msg: 'Le salon est plein (6 joueurs max).' }); return; }
      if (g.players.some(p => p.name.toLowerCase() === name.toLowerCase())) { hostSend(peerId, { t: 'fatal', msg: 'Ce pseudo est déjà pris dans ce salon.' }); return; }
      g.players.push({ id: peerId, name, avatar: AV.sanitize(msg.avatar), hand: [], connected: true });
      addSys(`${name} a rejoint le salon.`);
      hostBroadcast();
      return;
    }
    const seat = seatOf(peerId);
    if (seat < 0) return;
    hostAction(seat, msg);
  }

  function hostDisconnect(peerId) {
    S.conns.delete(peerId);
    const g = S.game;
    if (!g) return;
    const i = g.players.findIndex(p => p.id === peerId);
    if (i <= 0) return;
    const p = g.players[i];
    if (g.phase === 'lobby') { g.players.splice(i, 1); addSys(`${p.name} a quitté le salon.`); }
    else { p.connected = false; addSys(`${p.name} s'est déconnecté.`); }
    hostBroadcast();
  }

  function hostAction(seat, msg) {
    const g = S.game;
    const host = seat === 0;
    let res = { ok: true };
    switch (msg.t) {
      case 'play': res = R.play(g, seat, msg.cards, msg.as); break;
      case 'pass': res = R.pass(g, seat); break;
      case 'promise': res = R.promise(g, seat, msg.id); break;
      case 'decree': res = R.chooseDecree(g, seat, msg.id); break;
      case 'speech': res = R.giveSpeech(g, seat, msg.idx); break;
      case 'chat': {
        if (g.options && g.options.silence && g.phase === 'playing') { res = { ok: false, error: 'Silence dans l\'hémicycle ! (décret)' }; break; }
        const text = String(msg.text || '').trim().slice(0, 140);
        if (text) { S.chat.push({ name: g.players[seat].name, text }); if (S.chat.length > 40) S.chat.shift(); }
        break;
      }
      case 'profile': {
        const p = g.players[seat];
        p.avatar = AV.sanitize(msg.avatar);
        const name = String(msg.name || '').trim().slice(0, 16);
        if (name && name !== p.name) {
          if (g.phase !== 'lobby') res = { ok: false, error: 'Avatar mis à jour. Le pseudo ne peut changer que dans le salon.' };
          else if (g.players.some((q, i) => i !== seat && q.name.toLowerCase() === name.toLowerCase())) res = { ok: false, error: 'Pseudo déjà pris. Avatar mis à jour quand même.' };
          else p.name = name;
        }
        if (!res.ok) { notify(seat, res.error); res = { ok: true }; }
        break;
      }
      // ---- réservé à l'hôte ----
      case 'start':
        if (!host || g.phase !== 'lobby') return;
        if (g.players.length < 2) { res = { ok: false, error: 'Il faut au moins 2 joueurs (ajoute un bot !).' }; break; }
        R.startGame(g);
        roundStarted();
        break;
      case 'next':
        if (!host || g.phase !== 'roundEnd') return;
        R.startRound(g);
        roundStarted();
        break;
      case 'endGame':
        if (!host || (g.phase !== 'roundEnd' && g.phase !== 'playing' && g.phase !== 'campaign')) return;
        R.endGame(g);
        break;
      case 'toLobby':
        if (!host) return;
        g.phase = 'lobby'; g.round = 0; g.lastResults = null; g.turn = -1; g.trick = null; g.summary = null; g.decree = null; g.revolution = false;
        g.options = Object.assign({}, g.baseOptions);
        g.players = g.players.filter((p, i) => i === 0 || (p.connected !== false && !p.replaced));
        g.players.forEach(p => { p.hand = []; p.role = null; p.rank = null; p.promise = null; });
        break;
      case 'addBot':
        if (!host || g.phase !== 'lobby' || g.players.length >= MAX_PLAYERS) return;
        {
          const used = new Set(g.players.map(p => p.name));
          const name = BOT_NAMES.find(n => !used.has(n)) || ('Bot ' + g.players.length);
          g.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name, avatar: AV.random(), bot: true, level: g.baseOptions.botLevel, hand: [], connected: true });
        }
        break;
      case 'botLevel': // pour un bot (msg.seat), ou pour tous
        if (!host || g.phase !== 'lobby' || !R.BOT_LEVELS.some(l => l.id === msg.value)) return;
        if (msg.seat == null) { g.baseOptions.botLevel = g.options.botLevel = msg.value; g.players.forEach(p => { if (p.bot) p.level = msg.value; }); }
        else if (g.players[msg.seat] && g.players[msg.seat].bot) g.players[msg.seat].level = msg.value;
        else return;
        break;
      case 'kick':
        if (!host || g.phase !== 'lobby' || !(msg.seat > 0)) return;
        {
          const p = g.players[msg.seat];
          if (!p) return;
          g.players.splice(msg.seat, 1);
          if (!p.bot) hostSend(p.id, { t: 'fatal', msg: 'Tu as été retiré du salon par l\'hôte.' });
        }
        break;
      case 'replace':
        if (!host || !(msg.seat > 0)) return;
        {
          const p = g.players[msg.seat];
          if (!p || p.connected !== false) return;
          p.bot = true; p.replaced = true;
          addSys(`${p.name} est remplacé par un bot (il reprendra sa place en se reconnectant).`);
        }
        break;
      case 'option':
        if (!host || g.phase !== 'lobby') return;
        if (msg.key === 'room') { if (!window.Rooms.has(msg.value)) return; g.baseOptions.room = msg.value; }
        else if (msg.key === 'flag') { if (!window.Flag.valid(msg.value)) return; g.baseOptions.flag = msg.value; }
        else if (msg.key === 'deck') { if (!R.DECKS[msg.value]) return; Object.assign(g.baseOptions, deckOptions(msg.value)); }
        else if (msg.key === 'mode') g.baseOptions.mode = msg.value === 'modified' ? 'modified' : 'classic';
        else if (msg.key in R.DEFAULT_OPTIONS) g.baseOptions[msg.key] = !!msg.value;
        else return;
        g.options = Object.assign({}, g.baseOptions);
        break;
      default: return;
    }
    if (!res.ok) { notify(seat, res.error); return; }
    hostBroadcast();
  }

  function notify(seat, text) {
    if (seat === 0) { toast(text); SFX.error(); }
    else hostSend(S.game.players[seat].id, { t: 'error', msg: text });
  }

  function roundStarted() {
    S.botHoldUntil = Date.now() + 4600;
    clearTimeout(S.campaignTimer);
    if (S.game.phase === 'campaign') {
      // les humains qui traînent se voient attribuer un choix au hasard
      S.campaignTimer = setTimeout(() => {
        const g = S.game;
        if (g && g.phase === 'campaign') { R.campaignPending(g).forEach(p => R.autoCampaign(g, p)); hostBroadcast(); }
      }, 50000);
    }
  }

  function addSys(text) { S.chat.push({ name: null, text }); if (S.chat.length > 40) S.chat.shift(); }

  function hostBroadcast() {
    const g = S.game;
    // « … ou rien ! » : les bots laissent à tout le monde le temps de lire le bandeau
    const last = g.events.filter(e => e.type === 'play').pop();
    if (last && last.equal && last.next >= 0 && last.id !== S.lastRien) { S.lastRien = last.id; S.botHoldUntil = Math.max(S.botHoldUntil, Date.now() + 2300); }
    g.players.forEach((p, i) => {
      const view = R.viewFor(g, i);
      view.code = S.code;
      view.chat = S.chat.slice(-30);
      if (i === 0) receiveView(view);
      else if (!p.bot || p.replaced) hostSend(p.id, { t: 'state', view });
    });
    scheduleBots();
  }

  function scheduleBots() {
    const g = S.game;
    if (S.botTimer || !g || DEV.paused) return;
    const isBot = i => g.players[i].bot || (DEV.auto && i === 0);
    let actor = -1, kind = '';
    if (g.phase === 'campaign') {
      const pend = R.campaignPending(g).filter(isBot);
      if (pend.length) { actor = pend[0]; kind = 'campaign'; }
    } else if (g.phase === 'playing' && g.turn >= 0 && isBot(g.turn)) {
      actor = g.turn; kind = 'move';
    } else if (g.phase === 'roundEnd' && g.speechBy >= 0 && isBot(g.speechBy) && !g.speech) {
      actor = g.speechBy; kind = 'speech';
    }
    if (actor < 0) return;
    const delay = DEV.turbo ? 120 : { campaign: 600, move: 950 + Math.random() * 500, speech: 1800 }[kind];
    S.botTimer = setTimeout(() => {
      S.botTimer = null;
      if (S.game !== g || DEV.paused) return;
      if (kind === 'campaign') R.autoCampaign(g, actor);
      else if (kind === 'speech') { if (g.phase === 'roundEnd' && !g.speech) R.giveSpeech(g, actor, Math.floor(Math.random() * 3)); }
      else if (g.phase === 'playing' && g.turn === actor && isBot(actor)) {
        const m = R.botMove(g, actor);
        const r = m.type === 'play' ? R.play(g, actor, m.cards, m.as) : R.pass(g, actor);
        if (!r.ok) R.pass(g, actor);
      }
      hostBroadcast();
    }, (DEV.turbo ? 0 : Math.max(0, S.botHoldUntil - Date.now())) + delay);
  }

  /* ============================================================
   *  CLIENT
   * ============================================================ */
  function joinRoom(code) {
    S.isHost = false;
    S.code = code;
    busy(true, 'Connexion au salon ' + code + '…');
    if (S.peer) { try { S.peer.destroy(); } catch (e) { /* ignore */ } }
    const peer = new Peer({ debug: 1 });
    S.peer = peer;
    let opened = false;
    const timeout = setTimeout(() => { if (!opened) { busy(false); toast('Le salon ne répond pas. Vérifie le code.'); } }, 15000);
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + code, { reliable: true });
      S.hostConn = conn;
      conn.on('open', () => {
        opened = true; clearTimeout(timeout); busy(false);
        location.hash = code;
        conn.send({ t: 'join', name: S.name, avatar: S.avatar });
        SFX.ok();
      });
      conn.on('data', onHostMessage);
      conn.on('close', () => { if (!S.leaving && conn === S.hostConn) lostConnection('La connexion avec l\'hôte a été perdue.'); });
    });
    peer.on('error', e => {
      clearTimeout(timeout); busy(false);
      if (e.type === 'peer-unavailable') {
        if (S.view) lostConnection('L\'hôte n\'est plus joignable.');
        else { toast('Salon « ' + code + ' » introuvable.'); SFX.error(); }
      } else if (!opened) toast('Erreur de connexion : ' + (e.type || e.message));
    });
  }

  function onHostMessage(msg) {
    if (!msg) return;
    if (msg.t === 'state') receiveView(msg.view);
    else if (msg.t === 'error') { toast(msg.msg); SFX.error(); }
    else if (msg.t === 'fatal') { S.leaving = true; toast(msg.msg, 5000); cleanup(); goHome(); setTimeout(() => { S.leaving = false; }, 300); }
  }

  function lostConnection(text) { $('dc-msg').textContent = text; $('overlay-dc').classList.add('show'); }

  function send(msg) {
    if (S.isHost) hostAction(0, msg);
    else if (S.hostConn && S.hostConn.open) S.hostConn.send(msg);
    else toast('Pas connecté à l\'hôte.');
  }

  function applyRoom(id) { if (S.has3D && window.Rooms.has(id) && SC.state.room !== id) SC.setRoom(id); }

  // Le drapeau dessiné par l'hôte : bureau et écharpe du Président
  function applyFlag(f) {
    f = window.Flag.sanitize(f);
    if (f === window.Flag.current && applyFlag.done) return;
    applyFlag.done = true;
    window.Flag.current = f;
    if (S.has3D) SC.setFlag(f);
  }

  function cleanup() {
    window.Flag.close();
    applyFlag(window.Flag.saved());
    applyRoom(window.Rooms.saved());
    clearTimeout(S.botTimer); S.botTimer = null; clearTimeout(S.campaignTimer);
    try { if (S.peer) S.peer.destroy(); } catch (e) { /* ignore */ }
    S.peer = null; S.hostConn = null; S.conns.clear(); S.game = null; S.view = null; S.chat = [];
    S.selected.clear();
    lastHandKey = '';
    S.held = null;
    resetFx();
    closeDialog();
    ['overlay-results', 'overlay-intro', 'overlay-summary', 'overlay-dc'].forEach(id => $(id).classList.remove('show'));
    history.replaceState(null, '', location.pathname + location.search);
  }

  function leave() {
    S.leaving = true;
    cleanup();
    goHome();
    setTimeout(() => { S.leaving = false; }, 300);
  }

  /* ============================================================
   *  ÉCRANS
   * ============================================================ */
  function show(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + name));
    if (S.has3D) SC.setMode(name === 'game' ? 'game' : 'menu');
  }
  function goHome() { show('home'); renderHome(); }

  let toastTimer;
  function toast(text, ms = 2800, html) {
    const t = $('toast');
    if (html) t.innerHTML = text; else t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }
  function busy(on, text) {
    document.body.classList.toggle('busy', on);
    if (on && text) toast(text, 15000); else if (!on) $('toast').classList.remove('show');
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // Avatar pixelisé en <img>
  function avImg(a, mood, cls = 'sm', extra = '') {
    if (!a) return `<span class="pix-av ${cls}" ${extra}></span>`;
    const key = PX.avatarKey(a, mood);
    const url = PX.avatarURL(a, mood, (u, k) => {
      document.querySelectorAll('img[data-avk]').forEach(im => { if (im.dataset.avk === k) im.src = u; });
    });
    return `<span class="pix-av ${cls}" ${extra}><img data-avk="${esc(key)}" ${url ? `src="${url}"` : ''} alt=""></span>`;
  }
  function cardImg(id, cls = '') { return `<img class="${cls}" src="${PX.cardURL(id)}" alt="">`; }

  function roleClass(role) {
    return { 'Président': 'r-pres', 'Vice-président': 'r-vp', 'Vice-trou du cul': 'r-vt', 'Trou du cul': 'r-trou' }[role] || (role ? 'r-neutre' : '');
  }
  const ROLE_MOOD = { 'Président': 'smug', 'Vice-président': 'happy', 'Neutre': 'meh', 'Vice-trou du cul': 'worried', 'Trou du cul': 'sad' };
  const ROLE_MOOD_END = { 'Président': 'joy', 'Vice-président': 'happy', 'Neutre': 'meh', 'Vice-trou du cul': 'worried', 'Trou du cul': 'sad' };
  function moodOf(p, i, v) {
    if (v.phase === 'playing' && p.rank != null) return 'joy';
    if (v.phase === 'roundEnd' && p.role) return ROLE_MOOD_END[p.role];
    if (p.role) return ROLE_MOOD[p.role];
    if (v.phase === 'playing' && v.turn === i) return 'focus';
    return null;
  }
  const place = n => n + (n === 1 ? 'er' : 'e');

  /* ---------- Démarrage ---------- */
  function boot() {
    show('boot');
    let step = 0;
    const skip = () => { if (step === 1) finishBoot(); };
    const start = () => {
      if (step) { skip(); return; }
      step = 1;
      SFX.unlock(); SFX.boot();
      $('boot-power').style.display = 'none';
      $('boot-logo').classList.add('on');
      setTimeout(() => {
        if (S.booted) return;
        $('boot-logo').classList.remove('on');
        $('boot-mem').classList.add('on');
        setTimeout(() => {
          if (S.booted) return;
          SFX.memcard();
          $('boot-mem-body').innerHTML = S.name
            ? `${avImg(S.avatar, 'happy', 'md')}<span>Profil trouvé : <b>${esc(S.name)}</b></span>`
            : 'Aucune sauvegarde. Création d\'un nouveau profil…';
          setTimeout(finishBoot, 1100);
        }, 900);
      }, 4700);
    };
    $('screen-boot').addEventListener('click', start);
    document.addEventListener('keydown', function k(e) { if (!S.booted && $('screen-boot').classList.contains('active')) { e.preventDefault(); start(); } else document.removeEventListener('keydown', k); });
    $('screen-boot').addEventListener('touchstart', start, { passive: true });
  }
  function finishBoot() {
    if (S.booted) return;
    S.booted = true;
    goHome();
    const hashCode = location.hash.replace('#', '').toUpperCase();
    if (hashCode) $('in-code').value = hashCode;
    if (!S.name) setTimeout(() => { if (!S.name && !editorOpen()) openEditor(); }, 300);
    const first = document.querySelector('#home-menu .mi');
    if (first) first.focus();
  }

  /* ---------- Accueil ---------- */
  function renderHome() {
    if (!$('logo-img').src) $('logo-img').src = PX.logoURL('menu');
    $('home-avatar').innerHTML = avImg(S.avatar, null, '', 'style="width:100%;height:100%"');
    $('home-name').textContent = S.name || 'SANS NOM';
  }

  /* ---------- Réception d'un état ---------- */
  let lastHandKey = '';
  let lastTurnMine = false;
  function receiveView(v) {
    const prev = S.view;
    S.view = v;
    PX.setSeven(v.options.jokerSeven);
    applyFlag(v.baseOptions.flag);
    applyRoom(v.baseOptions.room); // la salle choisie par l'hôte vaut pour tout le monde
    const hand = new Set(v.hand);
    [...S.selected].forEach(id => { if (!hand.has(id)) S.selected.delete(id); });
    if (prev && prev.phase !== v.phase) S.selected.clear();
    if (v.phase !== 'roundEnd') S.held = null;
    else if (prev && prev.phase !== 'roundEnd' && prev.phase !== 'lobby' && FX.lastEv != null) S.held = prev.players.map(p => p.role);
    if (prev && prev.round !== v.round) { S.newCards = new Set(v.exchange ? v.exchange.got : []); lastHandKey = ''; }
    render();
    if (v.phase !== 'lobby') { leaveShop(); ingestEvents(v); }
    else {
      resetFx();
      // dès le salon, on se cale sur le dernier événement connu : sinon l'intro de la manche 1 est avalée
      const evs = v.events || [];
      FX.lastEv = evs.length ? evs[evs.length - 1].id : 0;
    }
    const mine = v.phase === 'playing' && v.turn === v.me;
    document.title = mine ? '▶ À toi ! — THE WORST PRESIDENT' : 'THE WORST PRESIDENT';
    if (mine && !lastTurnMine) SFX.blip();
    if (!mine) S.turnPhrase = null;
    lastTurnMine = mine;
  }

  function render() {
    const v = S.view;
    if (!v) return;
    if (v.phase === 'lobby') { show('lobby'); renderLobby(v); }
    else { if (!$('screen-game').classList.contains('active')) show('game'); renderGame(v); }
  }

  /* ---------- Salon ---------- */
  const OPTION_LABELS = {
    jokerSeven: o => o.deck === 54 ? 'Le 7 est aussi un joker' : 'Le 7 est un joker',
    twoCloses: o => `${R.topName(o).replace(/^l/, 'L')} ferme le pli (BOOM)`,
    fourCloses: () => 'Le carré ferme le pli',
    equalAllowed: () => '« … ou rien » (valeur égale)',
    exchange: () => 'Échanges entre les rôles',
  };
  // Étiquette de niveau d'un bot ; l'hôte clique dessus pour passer au niveau suivant
  function levelChip(level, seat, host) {
    const l = R.BOT_LEVELS.find(x => x.id === level) || R.BOT_LEVELS[1];
    return `<button class="lv-chip lv-${l.id}" ${host ? `data-botlv="${seat}" title="Changer le niveau de ce bot"` : 'disabled'}>${l.label.toUpperCase()}</button>`;
  }
  // Choix de la salle : une photo de chaque décor (prise une seule fois)
  function renderRoomPick(v, host) {
    const box = $('room-pick');
    if (!S.has3D) { box.style.display = 'none'; return; }
    if (!box.children.length) {
      box.innerHTML = window.Rooms.names().map(r => {
        let shot = null;
        try { shot = SC.snapshotRoom(r.id); } catch (e) { console.warn('photo de salle', e); }
        return `<button class="room-card" data-room="${r.id}"><img ${shot ? `src="${shot}"` : ''} alt=""><span>${esc(r.label.toUpperCase())}</span></button>`;
      }).join('');
    }
    box.querySelectorAll('.room-card').forEach(b => {
      const on = b.dataset.room === SC.state.room;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
      b.disabled = !host;
    });
  }
  function renderLobby(v) {
    const host = v.me === 0;
    $('lobby-code').textContent = v.code;
    $('lobby-players').innerHTML = v.players.map((p, i) => `
      <li class="${i === v.me ? 'is-me' : ''}">${avImg(p.avatar, null, 'md')}
        <span class="nm">${nameHTML(p)}${p.host ? '<span class="tag">HÔTE</span>' : ''}${i === v.me ? '<span class="tag">TOI</span>' : ''}</span>
        ${p.bot ? levelChip(p.level, i, host) : ''}
        ${host && i > 0 ? `<button class="btn small ghost" data-kick="${i}">✕</button>` : ''}
      </li>`).join('') + `<li class="muted small">${v.players.length}/${MAX_PLAYERS} joueurs</li>`;
    $('btn-add-bot').style.display = host ? '' : 'none';
    $('btn-add-bot').disabled = v.players.length >= MAX_PLAYERS;
    // niveau de tous les bots : rien n'est allumé s'ils ont des niveaux différents
    const lvs = v.players.filter(p => p.bot).map(p => p.level), all = lvs.length ? (lvs.every(l => l === lvs[0]) ? lvs[0] : null) : v.baseOptions.botLevel;
    $('bot-pick').innerHTML = '<span>NIVEAU DES BOTS</span>' + R.BOT_LEVELS.map(l => `<button class="deck-btn ${l.id === all ? 'on' : ''}" data-botall="${l.id}" aria-pressed="${l.id === all}" ${host ? '' : 'disabled'}>${l.label.toUpperCase()}</button>`).join('');
    document.querySelectorAll('.mode-card').forEach(b => { b.classList.toggle('on', b.dataset.mode === v.baseOptions.mode); b.disabled = !host; });
    const o = v.baseOptions, vals = R.values(o);
    document.querySelectorAll('#deck-pick [data-deck]').forEach(b => { const on = Number(b.dataset.deck) === o.deck; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.disabled = !host; });
    const jok = [o.deck === 54 ? 'les 2 cartes Joker' : '', o.jokerSeven ? 'les 7' : ''].filter(Boolean).join(' et ');
    $('deck-info').textContent = `${vals.map(r => R.RANKS[r]).join(' < ')}${jok ? ' · joker : ' + jok : ''}`;
    renderRoomPick(v, host);
    if ($('lobby-flag').dataset.flag !== window.Flag.current) { $('lobby-flag').dataset.flag = window.Flag.current; $('lobby-flag').src = window.Flag.url(window.Flag.current); }
    $('btn-flag').style.display = host ? '' : 'none';
    $('flag-host-only').style.display = host ? 'none' : '';
    $('lobby-options').innerHTML = Object.keys(OPTION_LABELS).map(k => `
      <div class="opt ${host ? '' : 'disabled'}" data-opt="${k}"><span>${OPTION_LABELS[k](v.baseOptions)}</span>
      <span class="tog ${v.baseOptions[k] ? 'on' : 'off'}">${v.baseOptions[k] ? 'ON' : 'OFF'}</span></div>`).join('');
    $('btn-start').style.display = host ? '' : 'none';
    $('btn-start').disabled = v.players.length < 2;
    $('lobby-wait').style.display = host ? 'none' : '';
  }

  /* ---------- Table ---------- */
  // Les nouveaux rôles restent secrets en 3D tant que la passation n'a pas eu lieu
  function shownView(v) {
    return S.held ? withRoles(v, S.held) : v;
  }
  function withRoles(v, roles) {
    return Object.assign({}, v, { phase: 'held', players: v.players.map((p, i) => Object.assign({}, p, { role: roles[i] || null })) });
  }
  // Joueurs au format attendu par la scène 3D
  function scenePlayers(v) {
    return v.players.map((p, i) => {
      const mood = moodOf(p, i, v);
      return { name: p.name, role: p.role, count: p.count, avatar: p.avatar, mood, avKey: PX.avatarKey(p.avatar, mood), connected: p.connected,
        shirt: p.avatar ? AV.OPTIONS.shirt.colors[p.avatar.shirt] : '#2e86de' };
    });
  }

  function renderGame(v) {
    const sv = shownView(v);
    const me = sv.players[v.me];
    const myTurn = v.phase === 'playing' && v.turn === v.me;
    $('game-code').textContent = v.code;
    $('game-round').textContent = `MANCHE ${v.round}`;
    $('game-mode').textContent = v.mode === 'modified' ? 'MODIFIÉE' : 'CLASSIQUE';
    $('chip-decree').innerHTML = v.decree ? IC.svg('scroll', 1) + ' ' + esc(v.decree.label) : '';
    $('chip-revo').classList.toggle('on', v.revolution);

    // 3D : adversaires, bureau, portrait officiel
    if (S.has3D) {
      SC.setPlayers(scenePlayers(sv), v.me);
      if (!SC.state.myDesk) SC.setMyRole(me.role, false);
      const pres = sv.players.find(p => p.role === 'Président');
      SC.setPortrait(pres ? pres.avatar : null);
    }
    renderTags(sv);

    // ma fiche
    $('my-tag').innerHTML = `${avImg(me.avatar, moodOf(me, v.me, sv), 'md')}
      <div><div class="nm">${nameHTML(me)}</div>${me.role ? `<span class="badge ${roleClass(me.role)}">${esc(me.role)}</span>` : ''}
      ${v.mode === 'modified' ? `<div class="popbar" title="Popularité"><i style="width:${me.pop}%"></i></div>` : ''}
      ${me.promise && v.mode === 'modified' ? `<div class="small muted">« ${esc(me.promise)} »</div>` : ''}</div>`;

    // fenêtre lisible du pli en cours
    renderTrickPanel(v);
    const t = v.trick;

    // bannière
    let banner = '';
    if (v.phase === 'playing') {
      if (me.rank != null) banner = `TU AS FINI ${place(me.rank + 1).toUpperCase()} !`;
      else if (myTurn) { if (!S.turnPhrase) S.turnPhrase = say('myturn'); banner = '▶ ' + S.turnPhrase; }
      else if (v.turn >= 0) banner = `${esc(v.players[v.turn].name)} réfléchit…`;
    }
    $('banner').innerHTML = banner;
    $('banner').classList.toggle('mine', myTurn);

    // main en éventail
    const handEl = $('hand');
    const handKey = v.options.jokerSeven + v.hand.join(',') + '|' + [...S.selected].join(',') + '|' + [...S.newCards].join(',');
    if (handKey !== lastHandKey) {
      lastHandKey = handKey;
      const fan = fanLayout(v.hand.length);
      handEl.style.height = fan.height;
      handEl.innerHTML = v.hand.map((id, i) =>
        `<div class="card ${S.selected.has(id) ? 'sel' : ''} ${S.newCards.has(id) ? 'new' : ''}" data-id="${id}" style="${fan.items[i]}">${cardImg(id)}</div>`).join('');
    }
    handEl.classList.toggle('active', myTurn);

    // sélecteur de valeur du joker (mini-cartes)
    const selCards = [...S.selected].map(R.cardFromId);
    renderPicker(v, myTurn, selCards);
    const playErr = myTurn ? localCheck(v, selCards) : 'Pas ton tour';
    $('btn-play').disabled = !!playErr;
    $('btn-pass').disabled = !myTurn || t.count === 0;
    if (myTurn && S.selected.size && playErr) $('banner').innerHTML = `<span class="muted">${esc(playErr)}</span>`;

    // journal
    $('log').innerHTML = v.log.map(l => `<li>${esc(l)}</li>`).join('') +
      ((v.chat || []).length ? '<li class="divider">DISCUSSION</li>' + v.chat.slice(-12).map(c => c.name ? `<li class="chat"><b>${esc(c.name)} :</b> ${esc(c.text)}</li>` : `<li class="info">${esc(c.text)}</li>`).join('') : '');
    $('log').scrollTop = $('log').scrollHeight;

    // fenêtres liées à la phase
    if (v.phase !== 'roundEnd') { $('overlay-results').classList.remove('show'); FX.resultsShown = false; }
    else if (FX.resultsShown === 'final') showFinalResults();
    if (v.phase !== 'summary') $('overlay-summary').classList.remove('show');
    else if (!FX.running) showSummary();
    updateDialogs(v);
  }

  // Étiquettes des adversaires (placées à chaque image sur leur avatar 3D)
  function renderTags(v) {
    const box = $('tags');
    const html = [];
    v.players.forEach((p, i) => {
      if (i === v.me) return;
      const cls = ['otag', v.phase === 'playing' && v.turn === i ? 'turn' : '', p.rank != null && v.phase === 'playing' ? 'done' : '', p.connected ? '' : 'off'].join(' ');
      html.push(`<div class="${cls}" data-seat="${i}">
        <div class="on">${nameHTML(p)}</div>
        <div class="oc">${p.count} carte${p.count > 1 ? 's' : ''}${p.rank != null && v.phase === 'playing' ? ' · ' + IC.svg('flag', 1) + ' ' + place(p.rank + 1) : ''}</div>
        ${p.role ? `<span class="badge ${roleClass(p.role)}">${esc(p.role)}</span>` : ''}
        ${v.mode === 'modified' ? `<div class="popbar"><i style="width:${p.pop}%"></i></div>` : ''}
        ${v.mode === 'modified' && p.promise ? `<div class="prom">« ${esc(p.promise)} »</div>` : ''}
        ${!p.connected ? `<div class="small" style="color:#ff8a8a">déconnecté</div>${v.me === 0 && !p.bot ? `<button class="btn small" data-replace="${i}">BOT</button>` : ''}` : ''}
      </div>`);
    });
    box.innerHTML = html.join('');
    placeTags();
  }
  function placeTags() {
    if (!S.has3D || !S.view) return;
    document.querySelectorAll('#tags .otag').forEach(el => {
      const p = Number(el.dataset.seat);
      const pos = SC.seatScreen(p, 0.6);
      const half = el.offsetWidth / 2;
      el.style.left = Math.max(half + 4, Math.min(innerWidth - half - 4, pos.x)) + 'px';
      el.style.top = Math.max(pos.y, topLimit() + el.offsetHeight) + 'px';
    });
  }

  let topLimitCache = 0, topLimitT = 0;
  function topLimit() {
    const now = performance.now();
    if (now - topLimitT > 500) { topLimitT = now; const tb = document.querySelector('.topbar'); topLimitCache = tb ? tb.getBoundingClientRect().bottom + 4 : 48; }
    return topLimitCache;
  }

  // Position des cartes dans l'éventail
  function fanLayout(n) {
    const hand = $('hand');
    const cs = getComputedStyle(document.documentElement);
    const w = parseFloat(cs.getPropertyValue('--card-w')) || 80;
    const h = parseFloat(cs.getPropertyValue('--card-h')) || 112;
    const width = hand.clientWidth || Math.min(window.innerWidth, 900);
    const avail = Math.max(width - w - 24, 40);
    // trop de cartes pour l'écran (54 cartes sur téléphone) : deux rangées
    const many = n > 1 && avail / (n - 1) < 16;
    document.documentElement.style.setProperty('--hand-extra', many ? Math.round(h * 0.62) + 'px' : '0px');
    if (many) {
      const half = Math.ceil(n / 2), up = fanLayout(half), down = fanLayout(n - half);
      document.documentElement.style.setProperty('--hand-extra', Math.round(h * 0.62) + 'px');
      const lift = s => s.replace(/bottom:([\d.]+)px/, (m, x) => `bottom:${(Number(x) + h * 0.62).toFixed(1)}px`);
      return { height: (parseFloat(up.height) + h * 0.62).toFixed(1) + 'px', items: up.items.map(lift).concat(down.items.map(s => s.replace(/z-index:(\d+)/, (m, z) => `z-index:${Number(z) + half}`))) };
    }
    const spacing = n > 1 ? Math.min(w * 0.6, avail / (n - 1)) : 0;
    const radius = Math.max(h * 4.2, spacing * (n - 1) / 0.72); // grande main : arc plus plat
    hand.style.setProperty('--pivot', (radius / h * 100).toFixed(0) + '%');
    const step = spacing / radius;
    const drop = radius * (1 - Math.cos(step * Math.max(n - 1, 0) / 2));
    const items = [];
    for (let i = 0; i < n; i++) items.push(`--a:${((i - (n - 1) / 2) * step).toFixed(4)}rad;bottom:${(drop + 6).toFixed(1)}px;z-index:${i + 1}`);
    return { height: n ? (h + drop + 34).toFixed(1) + 'px' : '', items };
  }

  function onlyJokers(v, cards) { return cards.length > 0 && cards.every(c => R.isJoker(v, c)); }
  function fakeGame(v) {
    return { phase: v.phase, turn: v.turn, options: v.options, revolution: v.revolution, trick: { count: v.trick.count, rank: v.trick.rank, forced: v.trick.forced } };
  }
  function localCheck(v, cards) { return R.checkPlay(fakeGame(v), v.me, cards, onlyJokers(v, cards) ? S.jokerAs : undefined); }

  function renderPicker(v, myTurn, selCards) {
    const box = $('picker');
    if (!myTurn || !onlyJokers(v, selCards)) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const valid = R.values(v.options).filter(r => !R.checkPlay(fakeGame(v), v.me, selCards, r));
    if (!valid.includes(S.jokerAs)) S.jokerAs = valid[0];
    if (!valid.length) { box.style.display = 'none'; return; }
    const suit = selCards[0].s;
    box.style.display = '';
    box.innerHTML = `<span class="pk-label">TON JOKER VAUT :</span>` + valid.map(r =>
      `<button class="mini ${r === S.jokerAs ? 'on' : ''}" data-as="${r}" title="${R.RANKS[r]}">${cardImg(r + '-' + suit)}</button>`).join('');
  }

  /* ---------- Jouer ---------- */
  function throwSelected() {
    if (!S.selected.size || $('btn-play').disabled) return;
    const v = S.view;
    FX.throwFrom = {};
    S.selected.forEach(id => {
      const el = document.querySelector(`#hand .card[data-id="${id}"]`);
      if (el) { const r = el.getBoundingClientRect(); FX.throwFrom[id] = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    });
    window.Hand && window.Hand.throw();
    SFX.throw();
    const cards = [...S.selected];
    const msg = { t: 'play', cards };
    if (onlyJokers(v, cards.map(R.cardFromId))) msg.as = S.jokerAs;
    S.selected.clear();
    S.newCards.clear();
    send(msg);
  }

  function onCardClick(id) {
    const v = S.view;
    if (!v || v.phase !== 'playing') return;
    SFX.move();
    if (S.selected.has(id)) { S.selected.delete(id); render(); return; }
    const c = R.cardFromId(id);
    const wild = x => R.isJoker(v, x);
    if (!wild(c) && [...S.selected].map(R.cardFromId).some(x => !wild(x) && x.r !== c.r)) S.selected.clear();
    if (S.selected.size >= 4) S.selected.clear();
    S.selected.add(id);
    render();
  }
  function onCardDblClick(id) {
    const v = S.view;
    if (!v || v.phase !== 'playing') return;
    const r = R.cardFromId(id).r;
    let same = v.hand.filter(x => R.cardFromId(x).r === r);
    if (v.trick.count > 0) same = same.slice(0, v.trick.count);
    S.selected = new Set(same);
    render();
    const cards = same.map(R.cardFromId);
    if (v.turn === v.me && !onlyJokers(v, cards) && !localCheck(v, cards)) throwSelected();
  }

  /* ============================================================
   *  DIALOGUES (échange, campagne)
   * ============================================================ */
  const DLG = { type: null, exchangeRound: 0, introBusy: false };
  function openDialog(html, type) {
    DLG.type = type;
    $('dlg-box').innerHTML = html;
    $('dlg').classList.add('show');
  }
  function closeDialog() { DLG.type = null; $('dlg').classList.remove('show'); }

  function showExchangeDialog(v) {
    const ex = v.exchange;
    if (!ex || !ex.gave.length) return;
    DLG.exchangeRound = v.round;
    const to = v.players[ex.to] ? v.players[ex.to].name : '?';
    const me = v.players[v.me];
    const why = me.role === 'Président' || me.role === 'Vice-président'
      ? `En tant que ${me.role}, tu donnes ta${ex.gave.length > 1 ? ' ou tes' : ''} pire${ex.gave.length > 1 ? 's' : ''} carte${ex.gave.length > 1 ? 's' : ''}.`
      : `En tant que ${me.role}, tu donnes ta${ex.gave.length > 1 ? ' ou tes' : ''} meilleure${ex.gave.length > 1 ? 's' : ''} carte${ex.gave.length > 1 ? 's' : ''}.`;
    openDialog(`<div class="win-title">ÉCHANGE</div>
      <p>${esc(why)}</p>
      <p>Tu donnes à <b>${esc(to)}</b> :</p>
      <div class="cards">${ex.gave.map(id => cardImg(id)).join('')}</div>
      <div class="ok-row"><button class="btn primary" id="dlg-ok">OK</button></div>`, 'exchange');
    SFX.ok();
    $('dlg-ok').onclick = () => { SFX.ok(); closeDialog(); if (S.view) updateDialogs(S.view); };
    $('dlg-ok').focus();
  }

  function updateDialogs(v) {
    if (DLG.introBusy || DLG.type === 'exchange') return;
    if (v.phase === 'campaign' && v.campaign) {
      const c = v.campaign;
      let body = '';
      if (c.needPromise) {
        body = `<p>Fais ta promesse électorale :</p><div class="menu-list">${v.promises.map(p => `<button class="mi" data-promise="${p.id}">${esc(p.label)}</button>`).join('')}</div>`;
      } else if (c.decreeChoices) {
        body = `<p>${IC.svg('scroll', 2)} Monsieur le Président, signez votre <b>décret</b> pour cette manche :</p><div class="menu-list">${c.decreeChoices.map(d => `<button class="mi" data-decree="${d.id}">${esc(d.label)}</button>`).join('')}</div>`;
      } else {
        const names = c.pending.map(p => v.players[p].name);
        body = `<p>Promesse enregistrée. En attente des autres candidats…</p><p class="pending">${names.map(esc).join(', ')}</p>`;
      }
      const html = `<div class="win-title">CAMPAGNE ÉLECTORALE</div>${body}`;
      if (DLG.type !== 'campaign' || $('dlg-box').dataset.key !== html) {
        openDialog(html, 'campaign');
        $('dlg-box').dataset.key = html;
        const first = $('dlg-box').querySelector('.mi');
        if (first) first.focus();
      }
    } else if (DLG.type === 'campaign') {
      closeDialog();
    }
  }

  /* ============================================================
   *  ANIMATIONS (file d'événements envoyée par l'hôte)
   * ============================================================ */
  const FX = { queue: [], running: false, lastEv: null, throwFrom: null, resultsShown: false, skip: false };

  function resetFx() {
    FX.queue = []; FX.lastEv = null; FX.skip = true; FX.resultsShown = false;
    if (S.has3D) { SC.setPile([]); SC.setRevolution(false); }
    $('overlay-intro').classList.remove('show');
    $('speech').classList.remove('on');
    $('ticker').classList.remove('on');
    DLG.introBusy = false;
  }

  function ingestEvents(v) {
    const evs = v.events || [];
    if (FX.lastEv == null) {
      FX.lastEv = evs.length ? evs[evs.length - 1].id : 0;
      syncScene(v);
      if (v.phase === 'roundEnd') showFinalResults();
      if (v.phase === 'summary') showSummary();
      return;
    }
    for (const e of evs) if (e.id > FX.lastEv) { FX.queue.push(e); FX.lastEv = e.id; }
    runQueue();
  }

  async function runQueue() {
    if (FX.running) return;
    FX.running = true;
    while (FX.queue.length) {
      const e = FX.queue.shift();
      const fast = DEV.turbo || FX.queue.length > 3 || document.hidden;
      try { await handleEvent(e, fast); } catch (err) { console.warn('fx', err); }
    }
    FX.running = false;
    if (S.view && S.view.phase !== 'lobby') {
      syncScene(S.view);
      if (S.view.phase === 'summary') showSummary();
    }
  }

  function syncScene(v) {
    if (!S.has3D) return;
    const plays = (v.trick && v.trick.plays) || [];
    const cur = SC.state.pile.map(e => e.play.cards.join(','));
    const want = plays.map(p => p.cards.join(','));
    if (cur.slice(-want.length).join('|') !== want.join('|') || (!want.length && cur.length)) SC.setPile(plays, true);
    SC.setRevolution(v.revolution);
    const me = v.players[v.me];
    if (me) SC.setMyRole(me.role, false);
  }

  /* ---------- Phrases : plusieurs versions par situation ---------- */
  const PH = {
    boom: ['BOOM ! PLI FERMÉ', 'KABOOM !', '{top} A PARLÉ', 'DÉFLAGRATION !', 'PLI PULVÉRISÉ', 'ET {top} FAIT BOUM !', 'TOUT LE MONDE À TERRE !'],
    carre: ['CARRÉ ! TAMPONNÉ', 'VALIDÉ PAR LE CONSEIL', 'QUATRE À LA SUITE !', 'CARRÉ D\'AS… OU PRESQUE', 'LOI ADOPTÉE À L\'UNANIMITÉ', 'APPROUVÉ, CLASSÉ, FERMÉ'],
    ourien: ['{r} OU RIEN !', '{r} OU LA PORTE !', '{r}, SINON RIEN', 'C\'EST {r} OU TU PASSES', 'PAS DE {r}, PAS DE CHOCOLAT', 'MOTION {r} OU RIEN'],
    joker: ['JOKER → {r}', 'LE {j} SE DÉGUISE EN {r}', 'TRANSFORMATION : {r}', 'FAKE NEWS : C\'EST UN {r}', 'BUG DANS LA MATRICE → {r}', '{j}… EUH NON, {r} !'],
    pass: ['JE PASSE', 'SANS MOI', 'JE M\'ABSTIENS', 'PAS POUR MOI', 'NO COMMENT', 'JOKER… EUH NON', 'PASSE !', 'JE RÉFLÉCHIS… NON'],
    trick: ['ADJUGÉ À {n} !', 'PLI POUR {n}', '{n} RAMASSE TOUT', 'VENDU À {n} !', 'LA SÉANCE EST LEVÉE : {n}', '{n} EMPORTE LE MORCEAU'],
    first: ['{n} TERMINE 1ER !', '{n} A VIDÉ SES POCHES', 'PREMIER ARRIVÉ : {n}', '{n} FILE À L\'ÉLYSÉE', '{n} EST DÉJÀ EN VACANCES'],
    finish: ['{n} TERMINE {p}', '{n} SORT DU JEU ({p})', '{n} RANGE SES CARTES ({p})', 'PLUS DE CARTES POUR {n} ({p})'],
    revoOn: ['RÉVOLUTION !', 'LE PEUPLE SE SOULÈVE !', 'À BAS LES RICHES !', 'LE MONDE À L\'ENVERS !', 'PRENEZ LA BASTILLE !'],
    revoOff: ['CONTRE-RÉVOLUTION !', 'RETOUR À L\'ORDRE', 'LA RESTAURATION !', 'FIN DE LA RÉCRÉ'],
    leak: ['LE PETIT TRICHEUR', 'LA GAZETTE DU TAPIS', 'L\'ÉCHO DES PLIS', 'LE CANARD DÉCHAÎNÉ', 'FRANCE CARTES'],
    leakHead: ['FUITE !', 'SCANDALE !', 'RÉVÉLATIONS !', 'EXCLUSIF !', 'LE DOSSIER QUI FAIT PEUR'],
    decree: ['DÉCRET PRÉSIDENTIEL', 'ORDONNANCE N°{k}', 'LOI D\'URGENCE', 'ARRÊTÉ DU JOUR', 'CIRCULAIRE OFFICIELLE'],
    coup: ['COUP D\'ÉTAT !', 'ASSASSINAT POLITIQUE !', 'LE PALAIS EST TOMBÉ !', 'PUTSCH !', 'RENVERSÉ !'],
    coupSub: ['{a} prend le pouvoir', '{a} renverse {b}', '{b} n\'a rien vu venir', 'Adieu {b}, bonjour {a}'],
    destit: ['DESTITUÉ !', 'VIRÉ !', 'MANDAT RÉVOQUÉ', 'À LA PORTE !', 'IMPEACHMENT !'],
    cerFirst: ['La couronne cherche une tête…', 'Le trône est vide. Plus pour longtemps.', 'Le peuple a voté. Le peuple regrette déjà.', 'Fumée blanche au-dessus du tapis…', 'Un pays, une couronne, zéro programme'],
    cerOld: ['{a} rend la couronne… à contrecœur', '{a} vide ses tiroirs', 'C\'est fini pour {a}', 'Merci {a}. Enfin, merci…', '{a} cherche un avocat', 'On change les serrures, {a}'],
    cerFly: ['La couronne change de tête', 'Passation de pouvoir', 'Qui veut la couronne ?', 'Le pouvoir n\'attend pas'],
    cerAgain: ['{b} s\'accroche au trône', '{b} refuse de partir', 'Encore {b} ?!', 'Jamais deux sans trois, {b} ?'],
    cerDesk: ['Livraison d\'acajou en cours', 'Le bureau présidentiel s\'installe', 'Aux frais du contribuable', 'Le téléphone rouge est branché'],
    cerHail: ['Vive le Président {b} !', 'Longue vie à {b} !', '{b}, Président de la République du Tapis', 'Mesdames, messieurs : {b} !', '{b} jure de faire de son pire'],
    go: ['C\'EST PARTI !', 'À VOS CARTES !', 'QUE LE PIRE GAGNE !', 'OUVERTURE DU SCRUTIN !', 'LA SÉANCE EST OUVERTE !'],
    myturn: ['À TOI DE JOUER !', 'LE PEUPLE T\'ATTEND !', 'À TOI, CANDIDAT !', 'TON TOUR, MONSIEUR LE…', 'ALLEZ, ON T\'ATTEND !'],
    role_pres: ['Le peuple s\'incline', 'Élu à 99,9 %', 'Champagne au palais', 'Le trône est à toi'],
    role_vp: ['Pas loin du trône', 'Toujours le bras droit', 'Le meilleur des seconds'],
    role_neutre: ['Ni chaud ni froid… bof', 'Personne ne te remarque', 'Le centre mou'],
    role_vt: ['Il pleut sur ta manche', 'Ça sent le roussi', 'Presque le fond'],
    role_trou: ['Même les mouches ont pitié', 'Bienvenue au sous-sol', 'Ça sent pas très bon', 'Le fond du panier'],
  };
  function say(key, vars = {}) {
    const list = PH[key] || [key];
    let t = list[Math.floor(Math.random() * list.length)];
    for (const k in vars) t = t.split('{' + k + '}').join(vars[k]);
    return t;
  }

  function nameHTML(p, name) {
    return (p && p.bot ? IC.svg('robot', 1, { cls: 'ico' }) + ' ' : '') + esc(name != null ? name : (p ? p.name : '?'));
  }

  /* ---------- Fenêtre du pli en cours ---------- */
  function renderTrickPanel(v) {
    const box = $('trick-panel');
    const t = v.trick;
    if (v.phase === 'campaign') { box.innerHTML = `<div class="win-title">${IC.svg('scroll', 1)} CAMPAGNE ÉLECTORALE</div>`; box.classList.add('on'); return; }
    if (v.phase !== 'playing') { box.classList.remove('on'); return; }
    box.classList.add('on');
    let head;
    if (t.count === 0) head = v.turn === v.me ? 'Nouveau pli : à <b>toi</b> d\'ouvrir' : `Nouveau pli : à <b>${nameHTML(v.players[v.turn])}</b>`;
    else head = `Il faut : <b>${t.count}× ${R.RANKS[t.rank]}</b>${t.forced != null ? '' : ' ou mieux'}`;
    const tags = [];
    if (t.forced != null) tags.push(`<span class="pt-tag ou">${IC.svg('padlock', 1)} ${R.RANKS[t.forced]} OU RIEN</span>`);
    if (v.revolution) tags.push(`<span class="pt-tag revo">${IC.svg('fist', 1)} RÉVOLUTION</span>`);
    if (v.dir === -1) tags.push('<span class="pt-tag">↺ SENS INVERSE</span>');
    const rows = t.plays.slice(-5).reverse().map((pl, i) => {
      const p = v.players[pl.p] || {};
      const cards = pl.cards.map(id => {
        const c = R.cardFromId(id);
        const jok = c.r !== pl.as;
        return `<img class="pc" src="${jok ? PX.jokerURL(id, pl.as) : PX.cardURL(id)}" alt="">`;
      }).join('');
      return `<div class="pt-row ${i === 0 ? 'last' : ''}">${avImg(p.avatar, null, 'sm')}<span class="pt-name">${nameHTML(p)}</span><span class="pt-cards">${cards}</span></div>`;
    }).join('');
    box.innerHTML = `<div class="win-title">PLI EN COURS</div><div class="pt-head">${head}</div>${tags.length ? `<div class="pt-tags">${tags.join('')}</div>` : ''}${rows || '<div class="muted pt-empty">Aucune carte sur la table.</div>'}`;
  }

  /* ---------- Mises en scène plein écran ---------- */
  function overlay(cls, html, ms) {
    const d = document.createElement('div');
    d.className = 'scene-fx ' + cls;
    d.innerHTML = html || '';
    $('fx-layer').appendChild(d);
    if (ms) setTimeout(() => d.remove(), ms);
    return d;
  }
  // Le sang coule depuis le haut de l'écran
  function bloodScreen(ms = 3200) {
    let drips = '';
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * 100 + Math.random() * 3, w = 1.5 + Math.random() * 3, l = 20 + Math.random() * 70, d = Math.random() * 0.8;
      drips += `<i style="left:${x}%;width:${w}%;--l:${l}vh;--d:${d}s"></i>`;
    }
    overlay('blood', `<div class="blood-top"></div>${drips}`, ms);
  }
  // L'écran se fissure (quand c'est toi qu'on vise)
  function crackScreen(ms = 2600) {
    const cx = 50 + (Math.random() - 0.5) * 20, cy = 45;
    let lines = '';
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + Math.random() * 0.3;
      let x = cx, y = cy, pts = `${x},${y}`;
      for (let k = 0; k < 4; k++) { x += Math.cos(a + (Math.random() - 0.5) * 0.6) * (8 + Math.random() * 10); y += Math.sin(a + (Math.random() - 0.5) * 0.6) * (8 + Math.random() * 10); pts += ` ${x.toFixed(1)},${y.toFixed(1)}`; }
      lines += `<polyline points="${pts}" />`;
    }
    overlay('crack', `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><g fill="none" stroke="#fff" stroke-width=".45">${lines}</g><circle cx="${cx}" cy="${cy}" r="2.2" fill="#000" stroke="#fff" stroke-width=".4"/></svg>`, ms);
  }
  // Mon pistolet sort du bas de l'écran
  function myGun(ms = 1800) {
    overlay('my-gun', `<div class="gun-wrap">${IC.svg('gun', 12)}<div class="muzzle">${IC.svg('boom', 6)}</div></div><div class="bang">BANG !</div>`, ms);
  }
  // Journal qui tourne vers l'écran
  function newspaper(e) {
    const v = S.view;
    const nm = v.players[e.p] ? v.players[e.p].name : '?';
    const c = R.cardFromId(e.card);
    overlay('news', `<div class="paper">
      <div class="np-title">${esc(say('leak'))}</div>
      <div class="np-date">Édition spéciale · Manche ${v.round}</div>
      <div class="np-head">${esc(say('leakHead'))}</div>
      <div class="np-body"><img src="${PX.cardURL(e.card)}" alt=""><div><b>${esc(nm)}</b> cache un <b>${R.label(c)}</b> dans sa manche. Sa popularité s'effondre.</div></div>
    </div>`, 3000);
  }
  // Parchemin du décret qui se déroule + sceau de cire
  function decreeScroll(e) {
    const v = S.view;
    const nm = v.players[e.p] ? v.players[e.p].name : '?';
    overlay('decree', `<div class="parch"><div class="roll top"></div>
      <div class="pc-body"><div class="pc-title">${esc(say('decree', { k: 100 + Math.floor(Math.random() * 900) }))}</div>
      <div class="pc-text">« ${esc(e.label)} »</div><div class="pc-sign">Signé : ${esc(nm)}, Président</div>
      <div class="seal">TWP</div></div><div class="roll bottom"></div></div>`, 3200);
  }
  // La foule lève le poing
  function fists(ms = 2600) {
    let h = '';
    for (let i = 0; i < 16; i++) h += `<span style="left:${i * 6.4}%;--d:${(Math.random() * 0.5).toFixed(2)}s;--h:${(10 + Math.random() * 16).toFixed(1)}vh">${IC.svg('fist', 5, { pal: { S: ['#e0ac69', '#8d5524', '#f5cfa0', '#c68642'][i % 4] } })}</span>`;
    overlay('fists', `<div class="red-wash"></div>${h}`, ms);
  }
  // Bandeau « … ou rien ! » : la tête du joueur surgit en travers de l'écran et lance son ultimatum
  function cutIn(p, rank, card, next) {
    const v = S.view, pl = v.players[p] || {}, av = AV.sanitize(pl.avatar);
    const txt = say('ourien', { r: rank });
    const sub = next === v.me ? `À toi : joue un ${rank} ou passe` : next >= 0 ? `${v.players[next].name} : un ${rank} ou tu passes` : '';
    overlay('cutin' + (next === v.me ? ' for-me' : ''), `<div class="ci-band" style="--bg:${AV.OPTIONS.bg.colors[av.bg]}">
      <div class="ci-lines"></div>
      <div class="ci-face"><img src="${PX.avatarURL(av, 'focus')}" alt=""></div>
      <div class="ci-txt"><b class="${txt.length > 18 ? 'xl' : txt.length > 14 ? 'long' : ''}">${esc(txt)}</b><span>${esc(sub)}</span></div>
      <img class="ci-card" src="${PX.cardURL(card)}" alt="">
    </div>`, 2300);
  }
  function glitchScreen(ms = 700) {
    document.body.classList.remove('glitch'); void document.body.offsetWidth;
    document.body.classList.add('glitch');
    setTimeout(() => document.body.classList.remove('glitch'), ms);
  }
  function checkered(text) {
    overlay('checkered', `<div class="ck-flag">${IC.svg('flag', 6)}</div><div class="ck-text">${esc(text)}</div>`, 1600);
  }
  // Tampon « DESTITUÉ » qui s'abat sur l'avatar
  function destitStamp(p) {
    const v = S.view;
    let pos;
    if (p === v.me) { const r = $('my-tag').getBoundingClientRect(); pos = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    else if (S.has3D) pos = SC.seatScreen(p, 0);
    else pos = { x: innerWidth / 2, y: innerHeight / 2 };
    const d = overlay('destit', `<div class="ds-stamp">${IC.svg('stamp', 6)}</div><div class="ds-ink">${esc(say('destit'))}</div>`, 2400);
    d.style.setProperty('--x', pos.x + 'px'); d.style.setProperty('--y', pos.y + 'px');
  }

  async function handleEvent(e, fast) {
    const v = S.view;
    if (!v) return;
    const name = i => (v.players[i] ? v.players[i].name : '?');
    switch (e.type) {
      case 'play': {
        if (e.p !== v.me) SFX.throw();
        let entry = null;
        if (S.has3D) {
          const from = e.p === v.me && FX.throwFrom ? { screen: e.cards.map(id => FX.throwFrom[id]).filter(Boolean) } : { seat: e.p };
          if (from.screen && from.screen.length !== e.cards.length) delete from.screen;
          entry = await SC.throwPlay({ p: e.p, cards: e.cards, as: e.as, joker: e.joker }, from.screen ? from : { seat: e.p }, { fast, jokerOn: true });
        } else await wait(fast ? 50 : 300);
        FX.throwFrom = null;
        SFX.land();
        if (e.joker) {
          SFX.glitch(); glitchScreen();
          const jk = e.cards.map(R.cardFromId).find(c => c.r !== e.as);
          textFx(say('joker', { r: R.RANKS[e.as], j: jk ? R.RANKS[jk.r] : 'JOKER' }), 'fx-glitch', 1300);
          if (entry) await SC.revealJoker(entry, e.as, fast); else await wait(400);
        }
        if (e.equal) { // … ou rien !
          // si ce coup ferme aussi le pli (carré), l'ultimatum n'a plus de sens : on laisse la place au tampon
          const next = e.next == null ? (v.turn !== e.p ? v.turn : -1) : e.next;
          if (e.next !== -1) {
            const av = AV.sanitize(v.players[e.p] && v.players[e.p].avatar);
            if (S.has3D) await SC.fistSlam(e.p, next, { skin: AV.OPTIONS.skin.colors[av.skin], cloth: AV.OPTIONS.shirt.colors[av.shirt] }, fast);
            SFX.ourien();
            await wait(fast ? 0 : 140); // le temps de voir le coup de poing
            cutIn(e.p, R.RANKS[e.as], e.as + '-' + R.cardFromId(e.cards[0]).s, next);
            await wait(fast ? 200 : 1900);
          }
        } else await wait(fast ? 30 : 120);
        break;
      }
      case 'pass':
        SFX.pass();
        bubble(e.p, say('pass'));
        await wait(fast ? 60 : 280);
        break;
      case 'close':
        if (e.reason === 'two') {
          if (S.has3D) { SFX.throw(); await SC.bomb(e.by, fast); }
          SFX.boom(); flash('#fff3c4');
          textFx(say('boom', { top: R.topName(v.options).toUpperCase() }), 'fx-boom', 1400);
          burst(S.has3D ? SC.pileScreen() : null, 30, ['#ffd23f', '#ff6a00', '#ff2d2d', '#fff']);
          if (S.has3D) await SC.clearPile('two', e.by, fast); else await wait(300);
        } else if (e.reason === 'four') {
          if (S.has3D) await SC.stamp(fast);
          SFX.stamp(); SFX.carre();
          textFx(say('carre'), 'fx-slam', 1400);
          if (S.has3D) await SC.clearPile('four', e.by, fast); else await wait(300);
        } else {
          if (S.has3D && !fast) { const g = SC.gavel(fast); setTimeout(() => SFX.stamp(), 140); setTimeout(() => SFX.stamp(), 440); await g; }
          if (!fast) textFx(say('trick', { n: name(e.by) }), 'fx-small', 1200);
          if (S.has3D) await SC.clearPile('pass', e.by, fast); else await wait(300);
        }
        await wait(fast ? 30 : 150);
        break;
      case 'finish':
        SFX.finish();
        checkered(e.place === 1 ? say('first', { n: name(e.p) }) : say('finish', { n: name(e.p), p: place(e.place) }));
        await wait(fast ? 150 : 700);
        break;
      case 'revolution':
        SFX.revolution(); flash(e.on ? '#ff2020' : '#ffffff');
        if (e.on) fists();
        textFx(say(e.on ? 'revoOn' : 'revoOff'), 'fx-revo', 1700);
        if (S.has3D) { SC.setRevolution(e.on); SC.shake(0.1, 700); }
        await wait(fast ? 200 : 1300);
        break;
      case 'leak':
        SFX.news(); newspaper(e);
        await wait(fast ? 200 : 2600);
        showTicker(e);
        break;
      case 'decree':
        SFX.fanfare(); decreeScroll(e);
        setTimeout(() => SFX.stamp(), 1300);
        await wait(fast ? 300 : 2900);
        break;
      case 'coup': {
        // assassinat politique : l'ancien Trou du cul abat le Président
        SFX.coup();
        if (e.p === v.me) myGun();
        bloodScreen();
        if (e.victim === v.me) setTimeout(crackScreen, 450);
        setTimeout(() => SFX.boom(), e.p === v.me ? 350 : 650);
        if (S.has3D) await SC.coup(e.p, e.victim, fast); else await wait(900);
        stamp(say('coup'), say('coupSub', { a: name(e.p), b: name(e.victim) }));
        await wait(fast ? 300 : 1900);
        break;
      }
      case 'destitution':
        if (S.has3D) { const f = SC.portraitFall(fast); setTimeout(() => SFX.land(), 500); await f; }
        SFX.stamp(); destitStamp(e.p);
        await wait(fast ? 300 : 2000);
        break;
      case 'roundEnd':
        await wait(400);
        if (S.has3D) SC.setRevolution(false);
        await resultsSequence();
        break;
      case 'speech': showSpeech(e.p, e.text); break;
      case 'roundStart':
        if (S.has3D) { SC.setPile([]); SC.resetPortrait(); }
        S.selected.clear();
        await introSequence(e.round, fast);
        break;
      case 'summary': showSummary(); break;
      case 'passation': await ceremony(e); break; // menu dev
    }
  }

  function textFx(text, cls, dur = 1100) {
    const pos = S.has3D ? SC.pileScreen() : { x: innerWidth / 2, y: innerHeight / 2 };
    const d = document.createElement('div');
    d.className = 'fx-text ' + cls;
    d.textContent = text;
    d.dataset.text = text;
    d.style.left = pos.x + 'px';
    d.style.top = Math.max(120, pos.y - 20) + 'px';
    $('fx-layer').appendChild(d);
    setTimeout(() => d.remove(), dur);
  }
  function flash(color) {
    const f = document.createElement('div');
    f.className = 'flash'; f.style.background = color;
    $('fx-layer').appendChild(f);
    setTimeout(() => f.remove(), 520);
  }
  function burst(pos, n, colors) {
    pos = pos || { x: innerWidth / 2, y: innerHeight / 2 };
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'spark';
      const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 180;
      s.style.cssText = `left:${pos.x}px;top:${pos.y}px;background:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px`;
      $('fx-layer').appendChild(s);
      setTimeout(() => s.remove(), 850);
    }
  }
  function bubble(p, text) {
    const v = S.view;
    let pos;
    if (p === v.me) { const r = $('my-tag').getBoundingClientRect(); pos = { x: r.left + r.width / 2, y: r.top - 4 }; }
    else if (S.has3D) pos = SC.seatScreen(p, 0.9);
    else pos = { x: innerWidth / 2, y: 120 };
    const b = document.createElement('div');
    b.className = 'bubble'; b.textContent = text;
    b.style.left = pos.x + 'px'; b.style.top = pos.y + 'px';
    $('fx-layer').appendChild(b);
    setTimeout(() => b.remove(), 1400);
  }
  function stamp(title, sub, kind) {
    const d = document.createElement('div');
    d.className = 'stamp';
    if (kind === 'decree') { d.style.color = '#f2c94c'; d.style.borderColor = '#f2c94c'; d.style.transform = 'translate(-50%,-50%) rotate(-4deg)'; }
    d.innerHTML = `${esc(title)}<small>${esc(sub)}</small>`;
    $('fx-layer').appendChild(d);
    setTimeout(() => d.remove(), 1900);
  }
  function showTicker(e) {
    const v = S.view;
    SFX.news();
    const nm = v.players[e.p] ? v.players[e.p].name : '?';
    const c = R.cardFromId(e.card);
    $('ticker-text').innerHTML = `FUITE : ${esc(nm)} cache ${cardImg(e.card)} (${R.label(c)}) dans sa manche ! ■ Le scandale éclabousse sa popularité ■`;
    const tk = $('ticker');
    tk.classList.remove('on'); void tk.offsetWidth; tk.classList.add('on');
    const t = $('ticker-text'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(showTicker.t);
    showTicker.t = setTimeout(() => tk.classList.remove('on'), 6500);
  }

  // Discours du Président : boîte de dialogue qui s'écrit lettre par lettre
  function showSpeech(p, text) {
    const v = S.view;
    const pl = v.players[p] || {};
    const el = $('speech');
    el.innerHTML = `${avImg(pl.avatar, 'smug', 'md')}<div><div class="sp-name">${esc(pl.name || '?')} — DISCOURS DE VICTOIRE</div><div class="sp-text" id="sp-text"></div></div><span class="sp-more">▼</span>`;
    el.classList.add('on');
    let i = 0;
    clearInterval(showSpeech.iv); clearTimeout(showSpeech.t);
    showSpeech.iv = setInterval(() => {
      i++;
      $('sp-text').textContent = '« ' + text.slice(0, i) + (i >= text.length ? ' »' : '');
      if (i % 2) SFX.type();
      if (i >= text.length) { clearInterval(showSpeech.iv); showSpeech.t = setTimeout(() => el.classList.remove('on'), 5000); }
    }, 38);
    el.onclick = () => { clearInterval(showSpeech.iv); el.classList.remove('on'); };
  }

  /* ---------- Défilé des rôles ---------- */
  const ROLE_FX = {
    'Président':        { cls: 'rf-pres',  title: 'PRÉSIDENT !',     sub: 'pres', sfx: 'fanfare' },
    'Vice-président':   { cls: 'rf-vp',    title: 'VICE-PRÉSIDENT',  sub: 'vp', sfx: 'good' },
    'Neutre':           { cls: 'rf-neutre', title: 'NEUTRE',         sub: 'neutre', sfx: 'meh' },
    'Vice-trou du cul': { cls: 'rf-vt',    title: 'VICE-T.D.C.',     sub: 'vt', sfx: 'rain' },
    'Trou du cul':      { cls: 'rf-trou',  title: 'TROU DU CUL',     sub: 'trou', sfx: 'sad' },
  };
  async function resultsSequence() {
    const v = S.view;
    if (!v || v.phase !== 'roundEnd' || !v.results) return;
    FX.skip = false;
    FX.resultsShown = 'sequence';
    $('overlay-results').classList.add('show');
    $('results-stage').style.display = '';
    $('results-final').style.display = 'none';
    for (const r of [...v.results].reverse()) {
      if (FX.skip || DEV.turbo || !S.view || S.view.phase !== 'roundEnd') break;
      showRole(r, v);
      for (let t = 0; t < 24 && !FX.skip; t++) await wait(100);
    }
    await ceremony();
    if (S.view && S.view.phase === 'roundEnd') showFinalResults();
  }

  /* ---------- Passation de pouvoir ---------- */
  // test (menu dev) : { before, after } = rôles par siège, pour rejouer la scène n'importe quand
  async function ceremony(test) {
    const v = S.view;
    const gone = () => !S.view || (test ? S.view.phase === 'lobby' : S.view.phase !== 'roundEnd');
    if (S.has3D && !document.hidden && !gone() && (test || (v.results && !DEV.turbo))) {
      const before = test ? withRoles(v, test.before) : shownView(v);
      const after = test ? withRoles(v, test.after) : v;
      const next = test ? test.after.indexOf('Président') : v.results[0].p, old = before.players.findIndex(p => p.role === 'Président');
      const vars = { a: old >= 0 ? v.players[old].name : '', b: v.players[next].name };
      const line = key => { $('cine-text').textContent = say(key, vars); };
      const beats = {
        descend() { line('cerFirst'); SFX.crownUp(); },
        lift() { line('cerOld'); SFX.crownUp(); },
        fall() { SFX.deskSwap(); },
        again() { line('cerAgain'); SFX.blip(); },
        fly() { line('cerFly'); SFX.whoosh(); },
        desk() { line('cerDesk'); SFX.deskSwap(); },
        crown() { SFX.stamp(); flash('#fff3c4'); },
        hail() { line('cerHail'); SFX.hymn(); },
      };
      FX.skip = false;
      $('cine-text').textContent = '';
      $('overlay-results').classList.remove('show');
      document.body.classList.add('ceremony');
      try {
        await SC.passation({ before: scenePlayers(before), after: scenePlayers(after), me: v.me, old, next,
          stop: () => FX.skip || gone(), beat: n => beats[n] && beats[n]() });
      } catch (err) { console.warn('passation', err); }
      document.body.classList.remove('ceremony');
    }
    if (!test) S.held = null;
    if (S.view && S.view.phase !== 'lobby') renderGame(S.view);
  }

  function showRole(r, v) {
    const p = v.players[r.p] || {};
    const f = ROLE_FX[r.role] || ROLE_FX['Neutre'];
    SFX[f.sfx]();
    $('results-stage-inner').innerHTML = `<div class="${f.cls}"><div class="rc-fx"></div><div class="role-card">
      <div class="rc-av">
        <div class="rc-face rc-before">${avImg(p.avatar, null, '', 'style="width:100%;height:100%"')}</div>
        <div class="rc-face rc-after">${avImg(p.avatar, ROLE_MOOD_END[r.role], '', 'style="width:100%;height:100%"')}</div>
      </div>
      <div class="rc-name">${nameHTML(p, r.name)}${r.p === v.me ? ' (TOI)' : ''}</div>
      <div class="rc-role">${[...f.title].map((ch, i) => `<span style="--i:${i}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`).join('')}</div>
      <div class="rc-sub">${esc(say('role_' + f.sub))}</div>
    </div></div>`;
    const fx = $('results-stage-inner').querySelector('.rc-fx');
    const av = $('results-stage-inner').querySelector('.rc-av');
    if (f.cls === 'rf-pres') {
      const colors = ['#ffd700', '#ff4d6d', '#4dd2ff', '#7cff6b', '#ffffff', '#b46bff'];
      for (let i = 0; i < 90; i++) {
        const c = document.createElement('i');
        c.className = 'confetti';
        c.style.cssText = `--x:${Math.random() * 100}%;--dx:${(Math.random() - 0.5) * 160}px;--rot:${Math.random() * 720}deg;--d:${Math.random() * 0.6}s;--t:${1.4 + Math.random() * 1.2}s;background:${colors[i % colors.length]}`;
        fx.appendChild(c);
      }
      av.insertAdjacentHTML('beforeend', `<div class="crown-drop">${IC.svg('crown', 5)}</div>`);
    } else if (f.cls === 'rf-vp') {
      for (let i = 0; i < 14; i++) fx.insertAdjacentHTML('beforeend', `<span class="star" style="--x:${Math.random() * 100}%;--y:${Math.random() * 70}%;--d:${Math.random()}s">${IC.svg('star', 3)}</span>`);
    } else if (f.cls === 'rf-neutre') {
      fx.insertAdjacentHTML('beforeend', `<div class="tumble">${IC.svg('tumble', 5)}</div><div class="cricket">cri… cri…</div>`);
    } else if (f.cls === 'rf-vt') {
      let drops = '';
      for (let i = 0; i < 22; i++) drops += `<i style="--x:${10 + Math.random() * 80}%;--d:${Math.random() * 0.8}s"></i>`;
      av.insertAdjacentHTML('beforeend', `<div class="cloud">${IC.svg('cloud', 6)}</div><div class="rain">${drops}</div>`);
    } else if (f.cls === 'rf-trou') {
      for (let i = 0; i < 5; i++) av.insertAdjacentHTML('beforeend', `<span class="fly" style="--d:${-i * 0.37}s;--r:${100 + i * 10}px;--s:${0.9 + (i % 3) * 0.25}s">${IC.svg('fly', 3)}</span>`);
      av.insertAdjacentHTML('beforeend', [1, 2, 3].map(k => `<span class="stink s${k}">${IC.svg('stink', 3)}</span>`).join(''));
    }
  }

  function showFinalResults() {
    const v = S.view;
    if (!v || !v.results) return;
    FX.resultsShown = 'final';
    $('overlay-results').classList.add('show');
    $('results-stage').style.display = 'none';
    $('results-final').style.display = '';
    $('results').innerHTML = v.results.map(r => {
      const p = v.players[r.p] || {};
      const flag = r.flag === 'coup' ? '<span class="mini-stamp good">COUP D\'ÉTAT</span>' : r.flag === 'destit' ? '<span class="mini-stamp">DESTITUÉ</span>' : r.flag === 'victim' ? '<span class="mini-stamp">RENVERSÉ</span>' : '';
      const prom = r.promise ? `<div class="pr ${r.promise.kept ? 'kept' : 'broken'}">« ${esc(r.promise.label)} » ${r.promise.kept ? '✔ promesse tenue' : '<span class="mini-stamp">MENTEUR</span>'}</div>` : '';
      return `<li class="${r.p === v.me ? 'is-me' : ''}">${avImg(p.avatar, ROLE_MOOD_END[r.role], 'md')}<span class="rn">${nameHTML(p, r.name)}</span>${flag}<span class="badge ${roleClass(r.role)}">${esc(r.role)}</span>${prom}</li>`;
    }).join('');
    // discours à choisir
    if (v.speechChoices) {
      $('speech-pick').innerHTML = `<p class="muted">${IC.svg('mic', 2)} Choisis ton discours de victoire :</p><div class="menu-list">${v.speechChoices.map((s, i) => `<button class="mi" data-speech="${i}">« ${esc(s)} »</button>`).join('')}</div>`;
    } else if (v.mode === 'modified' && !v.speech && v.speechBy >= 0) {
      $('speech-pick').innerHTML = `<p class="muted">${IC.svg('mic', 2)} ${esc(v.players[v.speechBy].name)} prépare son discours…</p>`;
    } else $('speech-pick').innerHTML = '';
    const host = v.me === 0;
    $('btn-next').style.display = host ? '' : 'none';
    $('btn-end').style.display = host ? '' : 'none';
    $('results-wait').style.display = host ? 'none' : '';
  }

  /* ---------- Bilan de mandat ---------- */
  function showSummary() {
    const v = S.view;
    if (!v || !v.summary) return;
    const sm = v.summary;
    const P = i => v.players[i] || {};
    const award = t => `<div class="award ${t.id === 'worst' ? 'worst' : ''}">${avImg(P(t.p).avatar, t.id === 'worst' ? 'sad' : 'joy', t.id === 'worst' ? 'big' : 'md')}<b>${esc(t.title)}</b><span>${esc(P(t.p).name || '')}</span><span class="small muted">${esc(t.why)}</span></div>`;
    const mod = sm.mode === 'modified';
    $('summary-body').innerHTML = `<p class="muted">${sm.rounds} manche${sm.rounds > 1 ? 's' : ''} jouée${sm.rounds > 1 ? 's' : ''}.</p>
      <div class="awards">${sm.titles.map(award).join('')}</div>
      <table class="stats"><tr><th>JOUEUR</th><th>MANDATS</th><th>T.D.C.</th>${mod ? '<th>SCANDALES</th><th>PROMESSES</th><th>POP.</th>' : ''}<th>BOOM</th></tr>
      ${sm.players.map(x => `<tr><td>${esc(x.name)}</td><td>${x.stats.mandates}</td><td>${x.stats.worst}</td>${mod ? `<td>${x.stats.scandals}</td><td>${x.stats.kept}✔ / ${x.stats.broken}✘</td><td>${x.pop}%</td>` : ''}<td>${x.stats.booms}</td></tr>`).join('')}
      </table>`;
    $('overlay-summary').classList.add('show');
    $('overlay-results').classList.remove('show');
    const host = v.me === 0;
    $('btn-summary-lobby').style.display = host ? '' : 'none';
    $('summary-wait').style.display = host ? 'none' : '';
  }

  /* ---------- Intro de manche ---------- */
  async function introSequence(round, fast) {
    const v = S.view;
    if (!v) return;
    const me = v.players[v.me];
    if (fast) {
      if (S.has3D) SC.setMyRole(me.role, false);
      if (v.exchange && v.round === round) showExchangeDialog(v);
      return;
    }
    DLG.introBusy = true;
    closeDialog();
    const ov = $('overlay-intro');
    $('intro-title').textContent = `MANCHE ${round}`;
    $('intro-players').innerHTML = v.players.map((p, i) => {
      const mood = p.role ? ROLE_MOOD[p.role] : 'focus';
      return `<div class="ip" style="--i:${i}">
        <div class="ip-av">
          <div class="ip-face ip-before">${avImg(p.avatar, null, '', 'style="width:100%;height:100%"')}</div>
          <div class="ip-face ip-after">${avImg(p.avatar, mood, '', 'style="width:100%;height:100%"')}</div>
          ${p.role === 'Président' ? `<span class="ip-crown">${IC.svg('crown', 2)}</span>` : ''}
          ${p.role === 'Trou du cul' ? `<span class="ip-fly">${IC.svg('fly', 2)}</span>` : ''}
        </div>
        <div class="ip-name">${nameHTML(p)}</div>
        ${p.role ? `<span class="badge ${roleClass(p.role)}">${esc(p.role)}</span>` : '<span class="badge r-neutre">CANDIDAT</span>'}
      </div>`;
    }).join('');
    $('intro-count').innerHTML = '';
    ov.classList.remove('morph');
    ov.classList.add('show');
    await wait(700);
    ov.classList.add('morph');
    SFX.stamp();
    if (S.has3D) SC.setMyRole(me.role, true);
    await wait(900);
    for (const n of ['3', '2', '1']) {
      $('intro-count').innerHTML = `<span class="cd">${n}</span>`;
      SFX.count();
      await wait(560);
    }
    $('intro-count').innerHTML = `<span class="cd go">${esc(say('go'))}</span>`;
    SFX.go();
    burst($('intro-count').getBoundingClientRect ? (() => { const r = $('intro-count').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })() : null, 30, ['#f2c94c', '#fff', '#7cff6b', '#4dd2ff']);
    await wait(750);
    ov.classList.remove('show');
    DLG.introBusy = false;
    const nv = S.view;
    if (nv && nv.exchange && nv.round === round && DLG.exchangeRound !== round) showExchangeDialog(nv);
    if (nv) updateDialogs(nv);
  }

  /* ============================================================
   *  PROFIL : éditeur de personnage (« carte mémoire »)
   * ============================================================ */
  let draft = null;
  function openEditor() {
    SFX.ok();
    if (S.has3D && window.Shop) {
      try { window.Shop.open({ name: S.name, avatar: S.avatar, save: saveProfile }); return; }
      catch (e) { console.warn('Boutique indisponible', e); window.Shop.close(); }
    }
    draft = Object.assign({}, S.avatar);
    $('in-name').value = S.name;
    renderEditor();
    $('overlay-avatar').classList.add('show');
    setTimeout(() => $('in-name').focus(), 60);
  }
  const editorOpen = () => $('overlay-avatar').classList.contains('show') || !!(window.Shop && window.Shop.isOpen());
  function closeEditor() {
    $('overlay-avatar').classList.remove('show');
    if (window.Shop) window.Shop.close();
  }
  // La partie démarre pendant qu'on fait ses courses : on garde le look et on file à table
  function leaveShop() {
    if (!window.Shop || !window.Shop.isOpen()) return;
    const d = window.Shop.current();
    window.Shop.close();
    saveProfile(S.name, d.avatar);
    toast('La partie commence ! Ton look est sauvegardé.');
  }
  // Renvoie false si le pseudo manque
  function saveProfile(name, avatar) {
    const n = name.trim().slice(0, 16);
    if (!n) { toast('Il te faut un pseudo !'); SFX.error(); return false; }
    S.name = n;
    S.avatar = AV.sanitize(avatar);
    store.set('twp-name', S.name);
    store.set('twp-avatar', JSON.stringify(S.avatar));
    applySkin();
    renderHome();
    SFX.memcard();
    toast(IC.svg('floppy', 2) + ' Sauvegardé sur la carte mémoire.', 2800, true);
    if (S.view) send({ t: 'profile', name: S.name, avatar: S.avatar });
    return true;
  }
  function renderEditor() {
    $('av-preview').innerHTML = avImg(draft, null, '', 'style="width:100%;height:100%"');
    $('av-rows').innerHTML = AV.KEYS.map(k => {
      const o = AV.OPTIONS[k];
      if (o.colors) {
        return `<div><div class="av-label">${o.label.toUpperCase()}</div><div class="swatches">${o.colors.map((c, i) =>
          `<button class="swatch ${draft[k] === i ? 'on' : ''}" style="background:${c}" data-k="${k}" data-v="${i}" aria-label="${o.label} ${i + 1}"></button>`).join('')}</div></div>`;
      }
      return `<div><div class="av-label">${o.label.toUpperCase()}</div><div class="stepper">
        <button class="btn small" data-k="${k}" data-step="-1">◀</button><span>${o.styles[draft[k]]}</span><button class="btn small" data-k="${k}" data-step="1">▶</button></div></div>`;
    }).join('');
  }
  function applySkin() {
    if (!window.Hand) return;
    const a = AV.sanitize(S.avatar);
    window.Hand.setSkin(AV.OPTIONS.skin.colors[a.skin], AV.OPTIONS.shirt.colors[a.shirt]);
  }

  /* ============================================================
   *  ÉVÉNEMENTS
   * ============================================================ */
  function bind() {
    const codeIn = $('in-code');
    S.name = store.get('twp-name') || store.get('president-name') || '';
    try { S.avatar = JSON.parse(store.get('twp-avatar') || store.get('president-avatar')); } catch (e) { S.avatar = null; }
    S.avatar = S.avatar ? AV.sanitize(S.avatar) : AV.random();
    applySkin();

    const needName = () => { if (!S.name) { toast('Crée d\'abord ton personnage !'); openEditor(); return false; } return true; };
    $('btn-create').onclick = () => { if (needName()) { SFX.ok(); createRoom(); } };
    $('btn-join').onclick = () => {
      if (!needName()) return;
      const code = codeIn.value.trim().toUpperCase();
      if (code.length < 4) { toast('Entre le code du salon.'); SFX.error(); codeIn.focus(); return; }
      joinRoom(code);
    };
    codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join').click(); });
    codeIn.addEventListener('input', () => { codeIn.value = codeIn.value.toUpperCase(); });
    $('btn-edit-profile').onclick = openEditor;
    $('home-avatar').onclick = openEditor;
    $('btn-edit-profile-lobby').onclick = openEditor;
    const openBook = i => window.Book && window.Book.open(i);
    $('btn-rules-home').onclick = () => openBook(0);
    $('btn-book').onclick = () => openBook(S.view && S.view.mode === 'modified' && S.view.phase === 'campaign' ? 10 : undefined);
    document.querySelectorAll('[data-book]').forEach(b => { b.onclick = () => openBook(Number(b.dataset.book)); });

    // Navigation clavier dans les menus
    document.addEventListener('keydown', e => {
      const list = [...document.querySelectorAll('.screen.active .mi, #dlg.show .mi, #results-final .mi')].filter(x => x.offsetParent);
      if (!list.length || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      if (e.target.tagName === 'INPUT') return;
      const i = list.indexOf(document.activeElement);
      const n = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
      list[n].focus();
      SFX.move();
      e.preventDefault();
    });

    // Éditeur
    $('av-rows').addEventListener('click', e => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      const k = b.dataset.k;
      const n = (AV.OPTIONS[k].colors || AV.OPTIONS[k].styles).length;
      if (b.dataset.step) draft[k] = (draft[k] + Number(b.dataset.step) + n) % n;
      else draft[k] = Number(b.dataset.v);
      SFX.move();
      renderEditor();
    });
    $('btn-av-random').onclick = () => { draft = AV.random(); SFX.blip(); renderEditor(); };
    $('btn-av-cancel').onclick = () => { $('overlay-avatar').classList.remove('show'); SFX.cancel(); };
    $('in-name').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-av-save').click(); });
    $('btn-av-save').onclick = () => {
      if (saveProfile($('in-name').value, draft)) $('overlay-avatar').classList.remove('show');
      else $('in-name').focus();
    };

    // Salon
    $('btn-copy').onclick = async () => {
      const url = location.origin + location.pathname + '#' + S.code;
      try { await navigator.clipboard.writeText(url); toast('Lien copié ! Envoie-le à tes potes.'); SFX.ok(); }
      catch (e) { prompt('Copie ce lien :', url); }
    };
    $('btn-add-bot').onclick = () => { SFX.blip(); send({ t: 'addBot' }); };
    $('btn-start').onclick = () => { SFX.ok(); send({ t: 'start' }); };
    $('btn-leave-lobby').onclick = () => { if (confirmLeave()) leave(); };
    $('btn-leave').onclick = () => { if (confirmLeave()) leave(); };
    $('lobby-players').addEventListener('click', e => {
      const b = e.target.closest('[data-botlv]');
      if (!b || !S.view) return;
      const seat = Number(b.dataset.botlv), i = R.BOT_LEVELS.findIndex(l => l.id === S.view.players[seat].level);
      SFX.move();
      send({ t: 'botLevel', seat, value: R.BOT_LEVELS[(i + 1) % R.BOT_LEVELS.length].id });
    });
    $('bot-pick').addEventListener('click', e => {
      const b = e.target.closest('[data-botall]');
      if (!b || !S.view || S.view.me !== 0) return;
      SFX.ok();
      store.set('twp-bots', b.dataset.botall); // retenu pour la prochaine fois
      send({ t: 'botLevel', value: b.dataset.botall });
    });
    $('lobby-players').addEventListener('click', e => { const b = e.target.closest('[data-kick]'); if (b) send({ t: 'kick', seat: Number(b.dataset.kick) }); });
    $('lobby-options').addEventListener('click', e => {
      const o = e.target.closest('[data-opt]');
      if (!o || !S.view || S.view.me !== 0) return;
      SFX.move();
      send({ t: 'option', key: o.dataset.opt, value: !S.view.baseOptions[o.dataset.opt] });
    });
    $('deck-pick').addEventListener('click', e => {
      const b = e.target.closest('[data-deck]');
      if (!b || !S.view || S.view.me !== 0) return;
      SFX.ok();
      store.set('twp-deck', b.dataset.deck); // retenu pour la prochaine fois
      send({ t: 'option', key: 'deck', value: Number(b.dataset.deck) });
    });
    $('room-pick').addEventListener('click', e => {
      const b = e.target.closest('[data-room]');
      if (!b || !S.view || S.view.me !== 0) return;
      SFX.ok();
      window.Rooms.save(b.dataset.room); // retenu pour la prochaine fois
      send({ t: 'option', key: 'room', value: b.dataset.room });
    });
    $('btn-flag').onclick = () => {
      if (!S.view || S.view.me !== 0) return;
      window.Flag.open({ flag: S.view.baseOptions.flag, save(f) {
        SFX.fanfare();
        window.Flag.store(f); // retenu pour la prochaine fois
        send({ t: 'option', key: 'flag', value: f });
        toast('Le nouveau drapeau est hissé !');
      } });
    };
    $('mode-pick').addEventListener('click', e => {
      const b = e.target.closest('[data-mode]');
      if (!b || !S.view || S.view.me !== 0) return;
      SFX.ok();
      send({ t: 'option', key: 'mode', value: b.dataset.mode });
    });
    $('tags').addEventListener('click', e => { const b = e.target.closest('[data-replace]'); if (b) send({ t: 'replace', seat: Number(b.dataset.replace) }); });

    // Main
    const hand = $('hand');
    hand.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) onCardClick(c.dataset.id); });
    hand.addEventListener('dblclick', e => { const c = e.target.closest('.card'); if (c) onCardDblClick(c.dataset.id); });
    $('picker').addEventListener('click', e => {
      const b = e.target.closest('[data-as]');
      if (b) { S.jokerAs = Number(b.dataset.as); SFX.move(); render(); }
    });
    $('btn-play').onclick = () => throwSelected();
    $('btn-pass').onclick = () => { S.selected.clear(); send({ t: 'pass' }); };

    // Dialogues
    $('dlg-box').addEventListener('click', e => {
      const p = e.target.closest('[data-promise]'), d = e.target.closest('[data-decree]');
      if (p) { SFX.ok(); send({ t: 'promise', id: p.dataset.promise }); }
      if (d) { SFX.fanfare(); send({ t: 'decree', id: d.dataset.decree }); }
    });
    $('results-final').addEventListener('click', e => {
      const s = e.target.closest('[data-speech]');
      if (s) { SFX.ok(); send({ t: 'speech', idx: Number(s.dataset.speech) }); }
    });
    $('btn-next').onclick = () => { SFX.ok(); send({ t: 'next' }); };
    $('btn-end').onclick = () => { if (confirm('Terminer la partie et afficher le bilan de mandat ?')) send({ t: 'endGame' }); };
    $('btn-summary-lobby').onclick = () => send({ t: 'toLobby' });
    $('btn-skip').onclick = () => { FX.skip = true; };
    $('btn-cine-skip').onclick = () => { FX.skip = true; };

    // Journal / chat / son
    $('chat-form').addEventListener('submit', e => {
      e.preventDefault();
      const t = $('chat-in').value.trim();
      if (t) send({ t: 'chat', text: t });
      $('chat-in').value = '';
    });
    $('btn-toggle-side').onclick = () => $('side').classList.toggle('open');
    const muteLabel = () => { $('btn-mute').innerHTML = IC.svg(SFX.isMuted() ? 'mute' : 'speaker', 2) + (SFX.isMuted() ? ' OFF' : ' ON'); };
    $('btn-mute').onclick = () => { SFX.setMuted(!SFX.isMuted()); muteLabel(); };
    muteLabel();

    $('btn-reconnect').onclick = () => { $('overlay-dc').classList.remove('show'); S.view = null; resetFx(); joinRoom(S.code); };
    $('btn-dc-home').onclick = () => { $('overlay-dc').classList.remove('show'); leave(); };

    // Raccourcis : Entrée = jouer, P = passer (Entrée ou Échap pour sauter la passation)
    document.addEventListener('keydown', e => {
      if (document.body.classList.contains('ceremony') && (e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); FX.skip = true; return; }
      if (e.target.tagName === 'INPUT') return;
      if (!S.view || S.view.phase !== 'playing' || DLG.type) return;
      if (e.key === 'Enter' && !$('btn-play').disabled) { e.preventDefault(); $('btn-play').click(); }
      if ((e.key === 'p' || e.key === 'P') && !$('btn-pass').disabled) $('btn-pass').click();
    });
    window.addEventListener('resize', () => { lastHandKey = ''; if (S.view && S.view.phase !== 'lobby') render(); });
    window.addEventListener('beforeunload', e => {
      if (S.isHost && S.peer && S.game && S.game.phase !== 'lobby') { e.preventDefault(); e.returnValue = ''; }
    });
  }

  function confirmLeave() {
    if (S.isHost && S.peer && S.game && S.game.players.length > 1) return confirm('Tu es l\'hôte : si tu quittes, la partie s\'arrête pour tout le monde. Quitter ?');
    return true;
  }

  /* ---------- Lancement ---------- */
  window.__twpView = () => S.view; // pratique pour déboguer dans la console
  window.__twpFx = (e, fast) => handleEvent(e, !!fast); // rejoue une mise en scène (débogage)
  bind();
  try { S.has3D = SC.init($('gl')); } catch (e) { console.warn('3D indisponible', e); S.has3D = false; }
  if (S.has3D) SC.onFrame = placeTags;
  applyFlag(window.Flag.saved());
  if (window.Hand) window.Hand.init();
  if (typeof Peer === 'undefined') setTimeout(() => toast('Impossible de charger PeerJS (connexion internet ?).', 8000), 500);
  boot();

  // Menu de développement : uniquement sur localhost ou le réseau local, jamais sur le site public
  if (/^(localhost$|127\.\d|\[::1\]|10\.\d|192\.168\.\d|172\.(1[6-9]|2\d|3[01])\.\d)/.test(location.hostname) || location.protocol === 'file:') {
    window.__twpDev = { S, DEV, FX, DLG, toast, esc, cleanup, joinRoom, finishBoot, hostBroadcast, roundStarted, scheduleBots, runQueue, render, showRole, closeEditor };
    const s = document.createElement('script');
    s.src = 'js/dev.js';
    document.body.appendChild(s);
  }
})();
