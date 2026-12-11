/* ============================================================
 *  THE WORST PRESIDENT — moteur de règles (pur, sans DOM ni réseau)
 *  Utilisable dans le navigateur (window.Rules) et dans Node.
 * ============================================================ */
(function (root) {
  'use strict';

  // Toutes les valeurs possibles, de la plus faible à la plus forte. Chaque paquet n'en utilise
  // qu'une partie. L'indice 0 est la vraie carte Joker (paquet de 54).
  const RANKS = ['JOKER', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R', 'A', '2'];
  const REAL_JOKER = 0, SEVEN = RANKS.indexOf('7'), VALET = RANKS.indexOf('V');
  // Les paquets : de la valeur `from` à la valeur `to`, plus d'éventuelles cartes Joker
  const DECKS = {
    32: { from: '7', to: 'A', jokers: 0 },
    40: { from: '6', to: '2', jokers: 0 },
    54: { from: '3', to: '2', jokers: 2 },
  };
  const SUITS = ['♣', '♦', '♥', '♠'];
  const MAX_PLAYERS = 6;

  const DEFAULT_OPTIONS = {
    deck: 40,            // 32, 40 ou 54 cartes
    mode: 'classic',     // 'classic' | 'modified' (décrets, révolution, coups d'État…)
    twoCloses: true,     // la carte la plus forte (2, ou As à 32 cartes) ferme le pli
    fourCloses: true,    // 4 cartes de même valeur à la suite ferment le pli
    equalAllowed: true,  // même valeur autorisée → « … ou rien »
    botLevel: 'normal',  // niveau des bots (voir BOT_LEVELS)
    exchange: true,      // échanges automatiques entre les rôles
    jokerSeven: true,    // le 7 est un joker
  };

  /* ---------- Contenu du mode modifié ---------- */
  const DECREES = [
    { id: 'noTwoClose', label: 'Les 2 ne ferment plus le pli', label32: 'Les As ne ferment plus le pli', apply: o => { o.twoCloses = false; } },
    { id: 'noFourClose', label: 'Les carrés ne ferment plus le pli', apply: o => { o.fourCloses = false; } },
    { id: 'noEqual', label: 'Fini le « … ou rien »', apply: o => { o.equalAllowed = false; } },
    { id: 'reverse', label: 'Le sens du jeu est inversé', apply: (o, g) => { g.dir = -1; } },
    { id: 'silence', label: 'Silence dans l\'hémicycle : chat coupé', apply: o => { o.silence = true; } },
    { id: 'noJoker', label: 'Les jokers sont interdits', apply: o => { o.jokerSeven = false; o.noJokers = true; } },
    { id: 'noRevolution', label: 'Toute révolution est interdite', apply: o => { o.noRevolution = true; } },
  ];
  const PROMISES = [
    { id: 'first', label: 'Je finirai Président' },
    { id: 'top2', label: 'Je finirai dans les 2 premiers' },
    { id: 'notlast', label: 'Je ne finirai pas Trou du cul' },
    { id: 'last', label: 'Je finirai Trou du cul, assumé' },
  ];
  const SPEECHES = [
    'Mes chers compatriotes, j\'ai gagné. Point.',
    'Je remercie ma mère, mon chat et surtout le 2 de pique.',
    'Je ne suis pas le pire. Je suis le moins meilleur.',
    'Mes adversaires ont été formidables. Formidablement nuls.',
    'Les promesses n\'engagent que ceux qui les écoutent.',
    'Ce mandat sera placé sous le signe de la modestie. La mienne.',
    'Je serai le président de tous les joueurs. Surtout de moi.',
    'Aux perdants je dis : continuez, ça me fait gagner.',
    'J\'ai triché ? Non. J\'ai optimisé.',
    'Mon programme : garder mes 2 et prendre vos meilleures cartes.',
    'Je ne lâcherai rien. Surtout pas mes As.',
    'L\'avenir appartient à ceux qui posent des carrés.',
    'Je déclare l\'état d\'urgence ludique.',
    'Votez pour moi. Ah, c\'est déjà fait.',
    'Le peuple a parlé. Le peuple a eu tort, mais il a parlé.',
    'Je promets moins de promesses.',
  ];

  /* ---------- Cartes ---------- */
  // Tout ce qui suit reçoit les options `o` de la partie (o.deck, o.jokerSeven, o.noJokers)
  const deckOf = o => DECKS[o && o.deck] || DECKS[40];
  function makeDeck(o) {
    const d = deckOf(o), deck = [];
    for (let r = RANKS.indexOf(d.from); r <= RANKS.indexOf(d.to); r++)
      for (let s = 0; s < SUITS.length; s++) deck.push({ id: r + '-' + s, r, s });
    for (let s = 0; s < d.jokers; s++) deck.push({ id: REAL_JOKER + '-' + s, r: REAL_JOKER, s });
    return deck;
  }
  // Cette valeur est-elle un joker ?
  function isWild(o, r) { return (r === REAL_JOKER && !o.noJokers) || (r === SEVEN && !!o.jokerSeven); }
  // Valeurs jouables du paquet, de la plus faible à la plus forte (jokers exclus)
  function values(o) {
    const d = deckOf(o), out = [];
    for (let r = RANKS.indexOf(d.from); r <= RANKS.indexOf(d.to); r++) if (!isWild(o, r)) out.push(r);
    return out;
  }
  // La carte la plus forte, celle qui fait BOOM : le 2, ou l'As à 32 cartes
  function top(o) { return RANKS.indexOf(deckOf(o).to); }
  function topName(o) { return RANKS[top(o)] === 'A' ? 'l\'As' : 'le ' + RANKS[top(o)]; }
  function decreeLabel(id, o) { const d = DECREES.find(x => x.id === id); return (RANKS[top(o)] === 'A' && d.label32) || d.label; }
  function cardFromId(id) {
    const [r, s] = String(id).split('-').map(Number);
    return { id, r, s };
  }
  // Trie une main, les jokers rangés à part, tout à droite
  function sortHand(hand, o) {
    const v = c => (isWild(o, c.r) ? RANKS.length + c.r : c.r);
    return hand.sort((a, b) => v(a) - v(b) || a.s - b.s);
  }
  function sortHands(g) { g.players.forEach(p => sortHand(p.hand, g.options)); }
  function shuffle(arr, rnd = Math.random) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function label(c) { return c.r === REAL_JOKER ? 'JOKER' : RANKS[c.r] + SUITS[c.s]; }
  function pick(arr, k, rnd = Math.random) { return shuffle(arr.slice(), rnd).slice(0, k); }

  /* ---------- Rôles ---------- */
  function roleNames(n) {
    if (n <= 2) return ['Président', 'Trou du cul'];
    if (n === 3) return ['Président', 'Neutre', 'Trou du cul'];
    const names = ['Président', 'Vice-président'];
    for (let i = 0; i < n - 4; i++) names.push('Neutre');
    names.push('Vice-trou du cul', 'Trou du cul');
    return names;
  }

  /* ---------- État ---------- */
  function createGame(options) {
    const base = Object.assign({}, DEFAULT_OPTIONS, options || {});
    return {
      phase: 'lobby',              // lobby | campaign | playing | roundEnd | summary
      baseOptions: base,           // réglages du salon
      options: Object.assign({}, base), // réglages effectifs de la manche (décret compris)
      players: [],
      round: 0,
      turn: -1,
      dir: 1,
      trick: null,
      finishOrder: [],
      lastResults: null,
      prevRoles: null,
      exchanges: [],
      campaign: null,
      decree: null,
      revolution: false,
      speech: null, speechBy: -1, speechChoices: null,
      summary: null,
      log: [],
      events: [], evSeq: 0,
      version: 0,
    };
  }
  const isModified = g => g.baseOptions.mode === 'modified';

  function addLog(g, text) { g.log.push(text); if (g.log.length > 60) g.log.shift(); }
  function pushEvent(g, e) { e.id = ++g.evSeq; g.events.push(e); if (g.events.length > 30) g.events.shift(); }
  function pop(g, p, d) { const pl = g.players[p]; if (pl) pl.pop = Math.max(0, Math.min(100, (pl.pop == null ? 50 : pl.pop) + d)); }
  function blankStats() { return { mandates: 0, worst: 0, scandals: 0, kept: 0, broken: 0, coups: 0, destit: 0, booms: 0 }; }

  function activePlayers(g) {
    return g.players.map((p, i) => i).filter(i => g.players[i].hand.length > 0 && g.players[i].rank == null);
  }
  function nextActive(g, from) {
    const n = g.players.length, d = g.dir || 1;
    for (let k = 1; k <= n; k++) {
      const i = (((from + d * k) % n) + n) % n;
      if (g.players[i].hand.length > 0 && g.players[i].rank == null) return i;
    }
    return -1;
  }
  function newTrick() { return { count: 0, rank: -1, plays: [], streak: 0, forced: null, passes: 0, last: -1 }; }

  /* ---------- Partie ---------- */
  function startGame(g, rnd = Math.random) {
    g.round = 0; g.lastResults = null; g.prevRoles = null; g.summary = null;
    g.players.forEach(p => { p.role = null; p.rank = null; p.pop = 50; p.stats = blankStats(); p.promise = null; });
    return startRound(g, rnd);
  }

  function startRound(g, rnd = Math.random) {
    const n = g.players.length;
    if (n < 2) throw new Error('Il faut au moins 2 joueurs.');
    if (n > MAX_PLAYERS) throw new Error('6 joueurs maximum.');
    g.round += 1;
    g.finishOrder = [];
    g.trick = newTrick();
    g.dir = 1;
    g.revolution = false;
    g.options = Object.assign({}, g.baseOptions);
    g.decree = null;
    g.exchanges = [];
    g.campaign = null;
    g.speech = null; g.speechBy = -1; g.speechChoices = null;
    g.playsInRound = 0;
    g.played = [];
    g.leakAt = isModified(g) ? 3 + Math.floor(rnd() * 8) : -1;
    g.leakDone = false;
    g.players.forEach(p => {
      p.hand = []; p.rank = null; p.promise = null;
      if (p.pop == null) p.pop = 50;
      if (!p.stats) p.stats = blankStats();
    });
    const deck = shuffle(makeDeck(g.options), rnd);
    const start = g.round % n;
    deck.forEach((c, k) => g.players[(start + k) % n].hand.push(c));
    sortHands(g);
    addLog(g, `— Manche ${g.round} —`);
    pushEvent(g, { type: 'roundStart', round: g.round });

    const prev = g.lastResults;
    g.prevRoles = prev && prev.length === n ? { pres: prev[0].p, trou: prev[n - 1].p } : null;

    if (g.options.exchange && g.prevRoles) {
      // Échanges automatiques : les « bas » donnent leurs meilleures cartes, les « hauts » leurs pires.
      // Les jokers n'ont pas de valeur : ils ne sont jamais échangés.
      const pairs = n >= 4
        ? [{ high: prev[0].p, low: prev[n - 1].p, count: 2 }, { high: prev[1].p, low: prev[n - 2].p, count: 1 }]
        : [{ high: prev[0].p, low: prev[n - 1].p, count: 1 }];
      const moves = [];
      for (const pr of pairs) {
        const valued = p => g.players[p].hand.filter(c => !isJoker(g, c));
        const lowHand = valued(pr.low), highHand = valued(pr.high);
        const k = Math.min(pr.count, lowHand.length, highHand.length); // petites mains à 32 cartes
        if (!k) continue;
        moves.push({ from: pr.low, to: pr.high, cards: lowHand.slice(lowHand.length - k) });
        moves.push({ from: pr.high, to: pr.low, cards: highHand.slice(0, k) });
      }
      for (const m of moves) {
        const h = g.players[m.from].hand;
        m.cards.forEach(c => h.splice(h.indexOf(c), 1));
      }
      for (const m of moves) {
        g.players[m.to].hand.push(...m.cards);
        g.exchanges.push({ from: m.from, to: m.to, cards: m.cards.map(c => c.id) });
      }
      sortHands(g);
      addLog(g, 'Échanges : le Trou du cul et le Vice-trou donnent leurs meilleures cartes, le Président et le Vice-président leurs pires.');
      g.turn = g.prevRoles.trou;
    } else {
      const low = values(g.options)[0];
      g.turn = g.players.findIndex(p => p.hand.some(c => c.r === low && c.s === 0));
      if (g.turn < 0) g.turn = 0;
    }

    if (isModified(g)) {
      const pres = g.prevRoles ? g.prevRoles.pres : -1;
      g.campaign = {
        promises: {},
        decreeBy: pres,
        decreeChoices: pres >= 0 ? pick(DECREES.map(d => d.id), 3, rnd) : null,
        decree: null,
      };
      g.phase = 'campaign';
      addLog(g, 'Campagne électorale : chacun fait sa promesse' + (pres >= 0 ? `, ${g.players[pres].name} signe un décret.` : '.'));
    } else {
      startPlaying(g);
    }
    g.version++;
    return g;
  }

  function startPlaying(g) {
    g.phase = 'playing';
    sortHands(g); // un décret a pu désactiver les jokers
    const first = g.players[g.turn];
    if (g.prevRoles && g.options.exchange) addLog(g, `${first.name} (Trou du cul) commence.`);
    else addLog(g, `${first.name} a le ${RANKS[values(g.options)[0]]}♣ et commence.`);
  }

  /* ---------- Campagne (mode modifié) ---------- */
  function promise(g, p, id) {
    if (g.phase !== 'campaign') return err('Pas de campagne en cours.');
    if (!PROMISES.some(x => x.id === id)) return err('Promesse inconnue.');
    if (g.campaign.promises[p]) return err('Promesse déjà faite.');
    g.campaign.promises[p] = id;
    g.players[p].promise = id;
    tryEndCampaign(g);
    g.version++;
    return ok();
  }
  function chooseDecree(g, p, id) {
    if (g.phase !== 'campaign') return err('Pas de campagne en cours.');
    const c = g.campaign;
    if (c.decreeBy !== p || c.decree) return err('Ce n\'est pas à toi de signer un décret.');
    if (!c.decreeChoices.includes(id)) return err('Décret inconnu.');
    c.decree = id;
    tryEndCampaign(g);
    g.version++;
    return ok();
  }
  function campaignPending(g) {
    if (g.phase !== 'campaign') return [];
    const c = g.campaign, out = [];
    g.players.forEach((_, i) => {
      if (!c.promises[i]) out.push(i);
      else if (c.decreeBy === i && !c.decree) out.push(i);
    });
    return out;
  }
  function tryEndCampaign(g) {
    if (campaignPending(g).length) return;
    const c = g.campaign;
    if (c.decree) {
      const d = DECREES.find(x => x.id === c.decree);
      d.apply(g.options, g);
      const text = decreeLabel(d.id, g.options);
      g.decree = { id: d.id, label: text, by: c.decreeBy };
      addLog(g, `Décret de ${g.players[c.decreeBy].name} : ${text}.`);
      pushEvent(g, { type: 'decree', p: c.decreeBy, id: d.id, label: text });
    }
    pushEvent(g, { type: 'campaignEnd' });
    startPlaying(g);
  }
  function autoCampaign(g, p, rnd = Math.random) {
    if (g.phase !== 'campaign') return;
    const c = g.campaign;
    if (!c.promises[p]) {
      const w = [0.25, 0.35, 0.3, 0.1];
      let x = rnd(), k = 0;
      while (k < w.length - 1 && x > w[k]) { x -= w[k]; k++; }
      promise(g, p, PROMISES[k].id);
    }
    if (g.phase === 'campaign' && c.decreeBy === p && !c.decree) chooseDecree(g, p, c.decreeChoices[Math.floor(rnd() * c.decreeChoices.length)]);
  }

  /* ---------- Validation d'un coup ---------- */
  function isJoker(g, c) { return isWild(g.options || {}, c.r); }

  // Valeur effective (les jokers prennent la valeur des autres cartes, ou `as` s'il n'y a que des jokers)
  function effectiveRank(g, cards, as) {
    const normals = cards.filter(c => !isJoker(g, c));
    if (normals.length) {
      const r = normals[0].r;
      if (!normals.every(c => c.r === r)) return { error: 'Les cartes doivent avoir la même valeur (sauf les jokers).' };
      return { r };
    }
    // que des jokers : il faut choisir une valeur du paquet
    if (values(g.options).includes(as)) return { r: as };
    return { error: 'Choisis la valeur de ton joker.' };
  }
  function stronger(g, a, b) { return g.revolution ? a < b : a > b; }

  function checkPlay(g, p, cards, as) {
    if (g.phase !== 'playing') return 'La partie n\'est pas en cours.';
    if (g.turn !== p) return 'Ce n\'est pas ton tour.';
    if (!cards.length) return 'Sélectionne au moins une carte.';
    if (cards.length > 4) return 'Maximum 4 cartes.';
    const eff = effectiveRank(g, cards, as);
    if (eff.error) return eff.error;
    const r = eff.r;
    const t = g.trick;
    if (t.count === 0) return null;
    if (cards.length !== t.count) return `Il faut jouer ${t.count} carte(s).`;
    if (t.forced != null) return r === t.forced ? null : `${RANKS[t.forced]} ou rien !`;
    if (stronger(g, r, t.rank)) return null;
    if (r === t.rank && g.options.equalAllowed) return null;
    const word = g.revolution ? 'plus faible (révolution !)' : 'plus forte';
    return `Il faut une valeur ${word}${g.options.equalAllowed ? ' ou égale' : ''}.`;
  }

  function play(g, p, cardIds, as) {
    const hand = g.players[p] && g.players[p].hand;
    if (!hand) return err('Joueur inconnu.');
    if (!Array.isArray(cardIds) || new Set(cardIds).size !== cardIds.length) return err('Cartes invalides.');
    const cards = cardIds.map(id => hand.find(c => c.id === id));
    if (cards.some(c => !c)) return err('Tu n\'as pas ces cartes.');
    const e = checkPlay(g, p, cards, as);
    if (e) return err(e);

    const t = g.trick;
    const r = effectiveRank(g, cards, as).r;
    const usedJoker = cards.some(c => isJoker(g, c));
    const equal = t.count > 0 && r === t.rank;
    for (const c of cards) hand.splice(hand.indexOf(c), 1);
    t.streak = equal ? t.streak + cards.length : cards.length;
    t.count = cards.length;
    t.rank = r;
    t.plays.push({ p, cards: cards.map(c => c.id), as: r });
    t.last = p;
    t.passes = 0;
    if (equal && g.options.equalAllowed) t.forced = r;
    g.playsInRound = (g.playsInRound || 0) + 1;
    addLog(g, `${g.players[p].name} joue ${cards.map(c => isJoker(g, c) ? label(c) + '→' + RANKS[r] : label(c)).join(' ')}${equal ? ` — ${RANKS[r]} ou rien !` : ''}`);
    const ev = { type: 'play', p, cards: cards.map(c => c.id), as: r, joker: usedJoker, equal: equal && g.options.equalAllowed, next: -1 };
    pushEvent(g, ev);
    (g.played = g.played || []).push(...ev.cards); // cartes vues de tous, pour les bots

    // Révolution : un carré posé d'un coup inverse la force des cartes
    if (isModified(g) && cards.length === 4 && !g.options.noRevolution) {
      g.revolution = !g.revolution;
      pop(g, p, 6);
      addLog(g, g.revolution ? `RÉVOLUTION de ${g.players[p].name} : les cartes faibles deviennent fortes !` : `Contre-révolution de ${g.players[p].name} : retour à l'ordre normal.`);
      pushEvent(g, { type: 'revolution', p, on: g.revolution });
    }

    if (hand.length === 0) {
      g.players[p].rank = g.finishOrder.length;
      g.finishOrder.push(p);
      if (g.finishOrder.length === 1) pop(g, p, 8);
      addLog(g, `${g.players[p].name} n'a plus de cartes (${g.finishOrder.length}${g.finishOrder.length === 1 ? 'er' : 'e'}).`);
      pushEvent(g, { type: 'finish', p, place: g.finishOrder.length });
    }

    maybeLeak(g, p);
    if (checkRoundEnd(g)) { g.version++; return ok(); }

    let reason = '';
    if (g.options.twoCloses && r === top(g.options)) reason = 'two';
    else if (g.options.fourCloses && t.streak >= 4) reason = 'four';
    if (reason) {
      addLog(g, reason === 'two' ? `BOOM : ${topName(g.options)} ferme le pli.` : `Carré : pli fermé (les quatre ${RANKS[r]} sont tombés).`);
      if (reason === 'two') { pop(g, p, 5); g.players[p].stats && g.players[p].stats.booms++; } else pop(g, p, 4);
      closeTrick(g, p);
      pushEvent(g, { type: 'close', reason, leader: g.turn, by: p });
    } else {
      g.turn = nextActive(g, p);
      ev.next = g.turn;
    }
    g.version++;
    return ok();
  }

  function maybeLeak(g, justPlayed) {
    if (!isModified(g) || g.leakDone || g.playsInRound < g.leakAt) return;
    const cands = activePlayers(g).filter(i => g.players[i].hand.length >= 2);
    if (!cands.length) return;
    const v = cands[Math.floor(Math.random() * cands.length)];
    const hand = g.players[v].hand;
    const card = hand[Math.floor(Math.random() * hand.length)];
    g.leakDone = true;
    pop(g, v, -5);
    g.players[v].stats.scandals++;
    addLog(g, `FUITE : ${g.players[v].name} cache un ${label(card)} dans sa manche !`);
    pushEvent(g, { type: 'leak', p: v, card: card.id });
    void justPlayed;
  }

  function pass(g, p) {
    if (g.phase !== 'playing') return err('La partie n\'est pas en cours.');
    if (g.turn !== p) return err('Ce n\'est pas ton tour.');
    const t = g.trick;
    if (t.count === 0) return err('Tu ouvres le pli, tu dois jouer.');
    t.passes += 1;
    pop(g, p, -1);
    addLog(g, `${g.players[p].name} passe.`);
    pushEvent(g, { type: 'pass', p });
    const act = activePlayers(g);
    const needed = act.length - (act.includes(t.last) ? 1 : 0);
    if (t.passes >= needed) {
      addLog(g, `Tout le monde passe : pli pour ${g.players[t.last].name}.`);
      const winner = t.last;
      pop(g, winner, 2);
      closeTrick(g, winner);
      pushEvent(g, { type: 'close', reason: 'pass', leader: g.turn, by: winner });
    } else {
      g.turn = nextActive(g, p);
    }
    g.version++;
    return ok();
  }

  function closeTrick(g, leader) {
    g.trick = newTrick();
    const pl = g.players[leader];
    g.turn = (pl.hand.length > 0 && pl.rank == null) ? leader : nextActive(g, leader);
  }

  function promiseKept(id, place, n) {
    if (id === 'first') return place === 0;
    if (id === 'top2') return place <= 1;
    if (id === 'notlast') return place < n - 1;
    if (id === 'last') return place === n - 1;
    return false;
  }

  function checkRoundEnd(g) {
    const act = activePlayers(g);
    if (act.length > 1) return false;
    if (act.length === 1) { g.players[act[0]].rank = g.finishOrder.length; g.finishOrder.push(act[0]); }
    const n = g.players.length;
    let order = g.finishOrder.slice();
    const flags = {};
    const pr = g.prevRoles;
    if (isModified(g) && pr && pr.pres !== pr.trou) {
      if (order[0] === pr.trou) {
        // Coup d'État : l'ancien Trou du cul gagne → l'ancien Président tombe tout en bas
        order = order.filter(x => x !== pr.pres).concat(pr.pres);
        flags[pr.trou] = 'coup'; flags[pr.pres] = 'victim';
        g.players[pr.trou].stats.coups++;
        pop(g, pr.trou, 15); pop(g, pr.pres, -15);
        addLog(g, `COUP D'ÉTAT ! ${g.players[pr.trou].name} renverse ${g.players[pr.pres].name}.`);
        pushEvent(g, { type: 'coup', p: pr.trou, victim: pr.pres });
      } else if (order[n - 1] === pr.pres) {
        flags[pr.pres] = 'destit';
        g.players[pr.pres].stats.destit++; g.players[pr.pres].stats.scandals++;
        pop(g, pr.pres, -15);
        addLog(g, `${g.players[pr.pres].name} est DESTITUÉ !`);
        pushEvent(g, { type: 'destitution', p: pr.pres });
      }
    }
    order.forEach((p, i) => { g.players[p].rank = i; });
    g.finishOrder = order;
    const names = roleNames(n);
    g.players.forEach(pl => { pl.role = names[pl.rank]; });
    g.players[order[0]].stats.mandates++;
    g.players[order[n - 1]].stats.worst++;
    pop(g, order[n - 1], -6);

    g.lastResults = order.map((p, i) => {
      const pl = g.players[p];
      const res = { p, name: pl.name, role: names[i], flag: flags[p] || null };
      if (isModified(g) && pl.promise) {
        const kept = promiseKept(pl.promise, i, n);
        res.promise = { label: PROMISES.find(x => x.id === pl.promise).label, kept };
        if (kept) { pl.stats.kept++; pop(g, p, 6); } else { pl.stats.broken++; pop(g, p, -10); }
      }
      return res;
    });
    if (isModified(g)) {
      g.speechBy = order[0];
      g.speechChoices = pick(SPEECHES, 3);
    }
    g.phase = 'roundEnd';
    g.turn = -1;
    addLog(g, `Fin de la manche ${g.round} : ${g.players[order[0]].name} est Président !`);
    pushEvent(g, { type: 'roundEnd', round: g.round });
    return true;
  }

  function giveSpeech(g, p, idx) {
    if (g.phase !== 'roundEnd' || g.speechBy !== p || g.speech || !g.speechChoices) return err('Pas de discours à faire.');
    const text = g.speechChoices[idx];
    if (!text) return err('Discours inconnu.');
    g.speech = { p, text };
    addLog(g, `${g.players[p].name} : « ${text} »`);
    pushEvent(g, { type: 'speech', p, text });
    g.version++;
    return ok();
  }

  /* ---------- Fin de partie : bilan de mandat ---------- */
  function endGame(g) {
    const ps = g.players.map((pl, i) => ({ p: i, name: pl.name, pop: pl.pop == null ? 50 : pl.pop, stats: Object.assign(blankStats(), pl.stats || {}) }));
    const best = (key, dir = 1) => {
      let top = null;
      for (const x of ps) {
        const v = key(x);
        if (top == null || dir * v > dir * key(top)) top = x;
      }
      return top;
    };
    const titles = [];
    if (g.round > 0) {
      const worst = best(x => x.stats.worst * 1000 - x.pop);
      titles.push({ id: 'worst', p: worst.p, title: 'THE WORST PRESIDENT', why: `${worst.stats.worst} fois Trou du cul` });
      const bestPres = best(x => x.stats.mandates * 1000 + x.pop);
      titles.push({ id: 'best', p: bestPres.p, title: 'Président à vie', why: `${bestPres.stats.mandates} mandat(s)` });
      if (isModified(g)) {
        const popu = best(x => x.pop);
        titles.push({ id: 'pop', p: popu.p, title: 'Chouchou des sondages', why: `${popu.pop} % de popularité` });
        const scand = best(x => x.stats.scandals * 100 + x.stats.broken);
        if (scand.stats.scandals + scand.stats.broken > 0) titles.push({ id: 'scandal', p: scand.p, title: 'Roi du scandale', why: `${scand.stats.scandals} scandale(s), ${scand.stats.broken} promesse(s) rompue(s)` });
      }
    }
    g.summary = { rounds: g.round, players: ps, titles, mode: g.baseOptions.mode };
    g.phase = 'summary';
    g.turn = -1;
    pushEvent(g, { type: 'summary' });
    g.version++;
    return ok();
  }

  /* ---------- Bots ---------- */
  // Aucun niveau ne triche : un bot ne regarde jamais la main des autres.
  const BOT_LEVELS = [
    { id: 'easy', label: 'Facile' },
    { id: 'normal', label: 'Normal' },
    { id: 'hard', label: 'Difficile', sims: 30, ms: 120, slip: 0.08, recall: 0.93 },
    { id: 'expert', label: 'Impitoyable', sims: 200, ms: 350 },
  ];
  function botMove(g, p) {
    const id = g.players[p].level || g.baseOptions.botLevel, lv = BOT_LEVELS.find(l => l.id === id);
    if (id === 'easy') return easyMove(g, p);
    if (lv && lv.slip && Math.random() < lv.slip) return basicMove(g, p); // un moment d'inattention
    return lv && lv.sims ? thinkMove(g, p, lv) : basicMove(g, p);
  }

  // Tous les coups raisonnables du joueur p
  function legalMoves(g, p) {
    const hand = g.players[p].hand, groups = {}, jokers = [], out = [];
    for (const c of hand) { if (isJoker(g, c)) jokers.push(c); else (groups[c.r] = groups[c.r] || []).push(c); }
    const t = g.trick, vals = values(g.options);
    const push = (cs, as) => { if (!checkPlay(g, p, cs, as)) out.push({ type: 'play', cards: cs.map(c => c.id), as }); };
    for (const k of t.count ? [t.count] : [1, 2, 3, 4]) {
      for (const r of Object.keys(groups).map(Number)) {
        const own = Math.min(k, groups[r].length), j = k - own;
        if (j <= jokers.length) push(groups[r].slice(0, own).concat(jokers.slice(0, j)));
      }
      if (jokers.length >= k) {
        // joker(s) seul(s) : la plus forte valeur permise, ou la plus économe
        const cs = jokers.slice(0, k), can = vals.filter(r => !checkPlay(g, p, cs, r));
        [...new Set([can[0], can[can.length - 1]])].forEach(r => { if (r != null) push(cs, r); });
      }
    }
    if (t.count) out.push({ type: 'pass' });
    return out;
  }

  // Facile : joue un peu au hasard, gâche ses bonnes cartes et passe pour un rien
  function easyMove(g, p, rnd = Math.random) {
    const ms = legalMoves(g, p), plays = ms.filter(m => m.type === 'play');
    if (!plays.length || (g.trick.count && rnd() < 0.3)) return g.trick.count ? { type: 'pass' } : plays[0];
    return plays[Math.floor(rnd() * plays.length)];
  }

  // Difficile et Impitoyable : pour chaque coup possible, imagine des mains plausibles pour les
  // autres (d'après les cartes encore inconnues), joue la fin de la manche, et garde le meilleur.
  function thinkMove(g, p, lv) {
    let moves = legalMoves(g, p);
    if (moves.length <= 1) return moves[0] || basicMove(g, p);
    const hand = g.players[p].hand;
    if (hand.length <= 4) { const all = moves.find(m => m.cards && m.cards.length === hand.length); if (all) return all; } // je finis !
    if (!g.trick.count && moves.length > 12) {
      // à l'ouverture d'un pli avec une grosse main : sans joker, groupes entiers ou cartes seules
      const slim = moves.filter(m => m.cards.every(id => !isJoker(g, cardFromId(id))));
      if (slim.length > 2) moves = slim.slice(0, 26);
    }
    const mine = new Set(hand.map(c => c.id)), seen = new Set((g.played || []).filter(() => !lv.recall || Math.random() < lv.recall)); // Difficile a la mémoire qui flanche
    const unknown = makeDeck(g.options).filter(c => !mine.has(c.id) && !seen.has(c.id));
    const n = g.players.length;
    let cands = moves.map(m => ({ m, sum: 0, k: 0 }));
    const until = Date.now() + lv.ms;
    for (let s = 0; s < lv.sims; s++) {
      const pool = shuffle(unknown.slice());
      const hands = g.players.map((pl, i) => i === p ? null : pool.splice(0, pl.hand.length));
      for (const c of cands) {
        const sim = {
          phase: 'playing', baseOptions: g.baseOptions, options: g.options, round: g.round, turn: g.turn, dir: g.dir,
          revolution: g.revolution, prevRoles: g.prevRoles, finishOrder: g.finishOrder.slice(), leakDone: true, leakAt: 1e9, playsInRound: 0, played: [],
          trick: Object.assign({}, g.trick, { plays: [] }), log: [], events: [], evSeq: 0, version: 0,
          players: g.players.map((pl, i) => ({ name: '', hand: (i === p ? hand : hands[i]).slice(), rank: pl.rank, pop: 50, stats: blankStats(), promise: null })),
        };
        let m = c.m, turns = 0;
        while (sim.phase === 'playing' && turns++ < 500) {
          const who = sim.turn;
          const r = m.type === 'play' ? play(sim, who, m.cards, m.as) : pass(sim, who);
          if (!r.ok) break;
          if (sim.players[p].rank != null && !isModified(g)) break; // j'ai fini : la suite ne change rien
          if (sim.phase === 'playing') m = basicMove(sim, sim.turn);
        }
        const rank = sim.players[p].rank;
        c.sum += rank == null ? 0 : 1 - rank / (n - 1);
        c.k++;
        if (Date.now() > until && c.k > 1) break;
      }
      cands.sort((a, b) => b.sum / (b.k || 1) - a.sum / (a.k || 1));
      if (s >= 3 && s % 4 === 3 && cands.length > 3) cands = cands.slice(0, Math.max(3, Math.ceil(cands.length / 2)));
      if (Date.now() > until) break;
    }
    return cands[0].m;
  }

  // Normal : joue sa plus petite carte possible, garde ses jokers et sa carte forte
  function basicMove(g, p) {
    const hand = g.players[p].hand;
    const groups = {}, jokers = [];
    for (const c of hand) { if (isJoker(g, c)) jokers.push(c); else (groups[c.r] = groups[c.r] || []).push(c); }
    const strength = r => g.revolution ? -r : r;
    const vals = values(g.options), TOP = top(g.options);
    const ranks = Object.keys(groups).map(Number).sort((a, b) => strength(a) - strength(b));
    const ids = cs => cs.map(c => c.id);
    const t = g.trick;
    if (t.count === 0) {
      // plus que des jokers : on en fait la carte la plus forte
      if (!ranks.length) return { type: 'play', cards: ids(jokers.slice(0, 4)), as: g.revolution && !g.options.twoCloses ? vals[0] : TOP };
      const nonTwo = ranks.filter(r => r !== TOP);
      const r = nonTwo.length ? nonTwo[0] : ranks[0];
      return { type: 'play', cards: ids(groups[r]) };
    }
    const ok = (cs, as) => !checkPlay(g, p, cs, as);
    const plain = ranks.filter(r => groups[r].length >= t.count && ok(groups[r].slice(0, t.count)));
    if (plain.length) {
      const exact = plain.filter(r => groups[r].length === t.count);
      const r = (exact.length ? exact : plain)[0];
      if (r === TOP && hand.length > 4 && Math.random() < 0.6) return { type: 'pass' };
      return { type: 'play', cards: ids(groups[r].slice(0, t.count)) };
    }
    if (jokers.length && (hand.length <= 5 || Math.random() < 0.3)) {
      for (const r of ranks) {
        if (strength(r) < strength(VALET) && hand.length > 4) continue; // pas de joker sur une petite carte
        const need = t.count - groups[r].length;
        if (need > 0 && need <= jokers.length) {
          const cs = groups[r].concat(jokers.slice(0, need));
          if (ok(cs)) return { type: 'play', cards: ids(cs) };
        }
      }
      if (jokers.length >= t.count) {
        const cs = jokers.slice(0, t.count);
        if (ok(cs, TOP)) return { type: 'play', cards: ids(cs), as: TOP };
        for (const r of vals) if (ok(cs, r)) return { type: 'play', cards: ids(cs), as: r };
      }
    }
    return { type: 'pass' };
  }

  /* ---------- Vue envoyée à un joueur ---------- */
  function viewFor(g, me) {
    const t = g.trick || newTrick();
    const c = g.campaign;
    const myEx = g.exchanges.filter(e => e.from === me || e.to === me);
    const gave = myEx.find(e => e.from === me), got = myEx.find(e => e.to === me);
    const promLabel = id => (PROMISES.find(x => x.id === id) || {}).label || null;
    return {
      phase: g.phase,
      round: g.round,
      me,
      mode: g.baseOptions.mode,
      options: g.options,
      baseOptions: g.baseOptions,
      turn: g.turn,
      dir: g.dir,
      revolution: !!g.revolution,
      decree: g.decree,
      version: g.version,
      hand: me >= 0 && g.players[me] ? g.players[me].hand.map(c => c.id) : [],
      players: g.players.map((p, i) => ({
        name: p.name, avatar: p.avatar || null, bot: !!p.bot, level: p.bot ? p.level || g.baseOptions.botLevel : null, connected: p.connected !== false,
        count: p.hand.length, role: p.role || null, rank: p.rank, host: i === 0,
        pop: p.pop == null ? 50 : p.pop,
        promise: g.phase !== 'campaign' || i === me ? promLabel(p.promise) : (p.promise ? '…' : null),
      })),
      trick: { count: t.count, rank: t.rank, forced: t.forced, last: t.last, plays: t.plays.slice(-6) },
      finishOrder: g.finishOrder.slice(),
      results: g.phase === 'roundEnd' ? g.lastResults : null,
      exchange: gave || got ? { gave: gave ? gave.cards : [], to: gave ? gave.to : -1, got: got ? got.cards : [], from: got ? got.from : -1 } : null,
      campaign: g.phase === 'campaign' ? {
        needPromise: !c.promises[me],
        decreeChoices: c.decreeBy === me && !c.decree ? c.decreeChoices.map(id => ({ id, label: decreeLabel(id, g.options) })) : null,
        decreeBy: c.decreeBy,
        pending: campaignPending(g),
      } : null,
      promises: PROMISES.map(x => ({ id: x.id, label: x.label })),
      speech: g.speech,
      speechChoices: g.phase === 'roundEnd' && g.speechBy === me && !g.speech ? g.speechChoices : null,
      speechBy: g.speechBy,
      summary: g.phase === 'summary' ? g.summary : null,
      events: (g.events || []).slice(-15),
      log: g.log.slice(-30),
    };
  }

  function ok() { return { ok: true }; }
  function err(msg) { return { ok: false, error: msg }; }

  const Rules = {
    RANKS, SUITS, DECKS, REAL_JOKER, SEVEN, MAX_PLAYERS,
    isWild, values, top, topName, decreeLabel, DEFAULT_OPTIONS, DECREES, PROMISES, SPEECHES,
    makeDeck, cardFromId, sortHand, shuffle, label, roleNames,
    createGame, newTrick, startGame, startRound, promise, chooseDecree, autoCampaign, campaignPending,
    BOT_LEVELS, legalMoves, isJoker, effectiveRank, checkPlay, play, pass, giveSpeech, endGame,
    activePlayers, nextActive, botMove, viewFor,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
  else root.Rules = Rules;
})(typeof window !== 'undefined' ? window : globalThis);
