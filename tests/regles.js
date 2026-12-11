/* Tests du moteur de règles : node tests/regles.js */
'use strict';
const assert = require('assert');
const R = require('../js/rules.js');
const V = n => R.RANKS.indexOf(n);
const C = (...l) => l.map(x => { const [n, s = 0] = x.split('-'); return R.cardFromId(V(n) + '-' + s); });

// Situation de jeu fabriquée à la main
function partie(mains, opts = {}) {
  const g = R.createGame({ mode: opts.mode || 'classic' });
  mains.forEach((m, i) => g.players.push({ id: 'p' + i, name: 'J' + i, hand: [] }));
  R.startGame(g);
  g.phase = 'playing'; g.turn = 0;
  mains.forEach((m, i) => { g.players[i].hand = C(...m); });
  Object.assign(g.options, opts.options || {});
  return g;
}
const ids = (...l) => C(...l).map(c => c.id);

/* ---------- Paquet ---------- */
const noms = o => R.values(o).map(r => R.RANKS[r]).join(' ');
for (const n of [32, 40, 54]) { const d = R.makeDeck({ deck: n }); assert.strictEqual(d.length, n); assert.strictEqual(new Set(d.map(c => c.id)).size, n); }
assert.strictEqual(noms({ deck: 32, jokerSeven: true }), '8 9 10 V D R A');
assert.strictEqual(noms({ deck: 40, jokerSeven: true }), '6 8 9 10 V D R A 2');
assert.strictEqual(noms({ deck: 54, jokerSeven: false }), '3 4 5 6 7 8 9 10 V D R A 2');
assert.strictEqual(R.topName({ deck: 32 }), 'l\'As');
assert.strictEqual(R.topName({ deck: 54 }), 'le 2');

/* ---------- Le joker n'a pas de valeur à lui ---------- */
let g = partie([['7', '6', '8'], ['8-1', '9', 'A']]);
assert(!R.play(g, 0, ids('7')).ok, 'un 7 seul sans valeur choisie est refusé');
assert(!R.play(g, 0, ids('7'), R.SEVEN).ok, 'un 7 ne peut pas valoir 7');
assert(R.play(g, 0, ids('7'), V('R')).ok, 'un 7 peut valoir un Roi');
assert.strictEqual(g.trick.rank, V('R'));

g = partie([['7', '6', '8'], ['8-1', '9', 'A']]);
assert(R.play(g, 0, ids('7'), V('6')).ok, 'un 7 peut valoir un 6');
assert(R.play(g, 1, ids('8-1')).ok, 'un 8 bat un 6');

g = partie([['7', '6', '8'], ['8-1', '9', 'A']]);
assert(R.play(g, 0, ids('7', '6')).ok, 'un 7 accompagné prend la valeur de l\'autre carte');
assert.strictEqual(g.trick.rank, V('6'));

g = partie([['7', '6', '8'], ['8-1', '9', 'A']]);
assert(R.play(g, 0, ids('7'), V('2')).ok);
assert.strictEqual(g.turn, 0, 'un 7 qui vaut 2 fait BOOM');
assert.strictEqual(g.trick.count, 0);

/* ---------- 32 cartes : l'As fait BOOM, et il n'y a pas de 2 ---------- */
g = partie([['A', '8', '7'], ['9', 'R', 'A-1']], { options: { deck: 32 } });
assert(!R.play(g, 0, ids('7'), V('2')).ok, 'à 32 cartes, un joker ne peut pas valoir 2');
assert(R.play(g, 0, ids('A')).ok);
assert.strictEqual(g.trick.count, 0, 'à 32 cartes, l\'As ferme le pli');

/* ---------- 54 cartes : vrais jokers, 7 ordinaire ---------- */
g = partie([['JOKER-0', '7', 'A', '3'], ['JOKER-1', 'D', '4']], { options: { deck: 54, jokerSeven: false } });
assert(R.play(g, 0, ids('7')).ok, 'à 54 cartes, un 7 se joue comme un 7');
assert(!R.play(g, 1, ids('JOKER-1')).ok, 'une carte Joker seule doit prendre une valeur');
assert(R.play(g, 1, ids('JOKER-1'), V('A')).ok);
g = partie([['JOKER-0', 'D', '3'], ['4', '5']], { options: { deck: 54, jokerSeven: false } });
assert(R.play(g, 0, ids('D', 'JOKER-0')).ok, 'Dame + Joker = paire de Dames');
assert.strictEqual(g.trick.rank, V('D'));
g = partie([['JOKER-0', 'JOKER-1', '3'], ['4', '5']], { options: { deck: 54, jokerSeven: false, noJokers: true } });
assert(!R.play(g, 0, ids('JOKER-0', '3')).ok, 'jokers interdits : plus de combinaison');
assert(R.play(g, 0, ids('JOKER-0', 'JOKER-1')).ok, 'jokers interdits : la plus faible des cartes');
assert(R.play(g, 1, ids('4')).ok === false && g.trick.count === 2);

/* ---------- Jokers désactivés : le 7 redevient un 7, entre le 6 et le 8 ---------- */
g = partie([['6', '9', 'A'], ['7', '9-1', 'A-1'], ['8', '9-2', 'A-2']], { options: { jokerSeven: false } });
assert(R.play(g, 0, ids('6')).ok);
assert(R.play(g, 1, ids('7')).ok, 'sans joker, un 7 bat un 6');
assert(R.play(g, 2, ids('8')).ok, 'sans joker, un 8 bat un 7');

/* ---------- Le 6 est la plus faible, et la plus forte en révolution ---------- */
g = partie([['6', '8', '9'], ['6-1', '8-1', '9-1']]);
assert(R.play(g, 0, ids('8')).ok);
assert(!R.play(g, 1, ids('6-1')).ok, 'un 6 ne bat rien');
g = partie([['6', '8', '9'], ['6-1', '8-1', '9-1']], { mode: 'modified' });
g.revolution = true;
assert(R.play(g, 0, ids('8')).ok);
assert(R.play(g, 1, ids('6-1')).ok, 'en révolution, un 6 bat un 8');

/* ---------- Niveaux de bots : que des coups valides, et sans regarder les mains des autres ---------- */
for (const deck of [32, 40, 54]) for (const mode of ['classic', 'modified']) for (const n of [2, 3, 6]) {
  const p = R.createGame({ deck, mode, jokerSeven: deck !== 54 });
  for (let i = 0; i < n; i++) p.players.push({ name: 'B' + i, bot: true, hand: [], level: R.BOT_LEVELS[i % 4].id });
  R.startGame(p);
  while (p.phase === 'campaign') R.autoCampaign(p, R.campaignPending(p)[0]);
  for (let t = 0; p.phase === 'playing'; t++) {
    assert(t < 3000, 'partie sans fin');
    const w = p.turn, avant = JSON.stringify(p), mv = R.botMove(p, w);
    assert.strictEqual(JSON.stringify(p), avant, 'réfléchir ne doit rien changer à la partie');
    const r = mv.type === 'play' ? R.play(p, w, mv.cards, mv.as) : R.pass(p, w);
    assert(r.ok, p.players[w].level + ' : coup refusé, ' + r.error);
  }
}

/* ---------- Départ, tri, échanges, puis parties complètes entre bots ---------- */
let manches = 0;
for (const deck of [32, 40, 54]) for (const mode of ['classic', 'modified']) for (let n = 2; n <= 6; n++) for (let k = 0; k < 40; k++) {
  const p = R.createGame({ mode, deck, jokerSeven: k % 2 === 0 || deck !== 54 });
  for (let i = 0; i < n; i++) p.players.push({ id: 'b' + i, name: 'B' + i, bot: true, hand: [] });
  R.startGame(p);
  assert(p.players[p.turn].hand.some(c => R.label(c) === R.RANKS[R.values(p.options)[0]] + '♣'), 'le trèfle le plus faible commence');
  for (let m = 0; m < 4; m++) {
    if (m) {
      R.startRound(p);
      assert(p.exchanges.length > 0);
      p.exchanges.forEach(e => e.cards.forEach(id => assert(!R.isWild(p.baseOptions, R.cardFromId(id).r), 'joker échangé')));
    }
    assert.strictEqual(p.players.reduce((s, x) => s + x.hand.length, 0), deck);
    p.players.forEach(x => { const j = x.hand.map(c => R.isWild(p.options, c.r)); assert(j.indexOf(true) < 0 || j.slice(j.indexOf(true)).every(Boolean), 'jokers rangés à droite'); });
    while (p.phase === 'campaign') R.autoCampaign(p, R.campaignPending(p)[0]);
    let tours = 0;
    while (p.phase === 'playing') {
      assert(++tours < 3000, 'partie sans fin');
      const t = p.turn; if (p.players[t].hand.length === 0) throw new Error('joueur sans carte');
      const mv = R.botMove(p, t);
      const r = mv.type === 'play' ? R.play(p, t, mv.cards, mv.as) : R.pass(p, t);
      assert(r.ok, 'coup de bot refusé : ' + r.error + ' ' + JSON.stringify(mv));
    }
    assert.strictEqual(p.phase, 'roundEnd');
    assert.strictEqual(new Set(p.finishOrder).size, n);
    manches++;
  }
}
console.log('OK :', manches, 'manches de bots jouées, paquets de 32, 40 et 54 cartes vérifiés.');
