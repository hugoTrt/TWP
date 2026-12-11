/* ============================================================
 *  Livre des règles illustré
 * ============================================================ */
(function (root) {
  'use strict';
  let page = 0, built = false, deskShots = {};
  const $ = id => document.getElementById(id);
  const c = (id, small) => `<img class="c${small ? ' s' : ''}" src="${root.Pixel.cardURL(id, { joker: true })}" alt="">`;
  const back = () => `<img class="c" src="${root.Pixel.backURL()}" alt="">`;
  const joker = (id, as) => `<img class="c" src="${root.Pixel.jokerURL(id, as)}" alt="">`;
  const ic = (n, px = 2) => root.Icons ? root.Icons.svg(n, px) : '';
  const badge = (r, cls) => `<span class="badge ${cls}">${r}</span>`;
  const desk = role => deskShots[role] ? `<div class="fig"><img class="desk" src="${deskShots[role]}" alt="">${role || 'Candidat'}</div>` : '';

  function pages() {
    const D = (root.Rules && root.Rules.DECREES) || [];
    return [
      { t: 'BIENVENUE, CANDIDAT', h: `
        <p>Dans <b>THE WORST PRESIDENT</b>, le but est simple : <b>te débarrasser de toutes tes cartes</b> avant les autres.</p>
        <p>Le premier qui y arrive devient <b>Président</b>. Le dernier hérite du titre le moins glorieux de la République : <b>Trou du cul</b>. Et la manche suivante, il paie.</p>
        <div class="ill">${badge('Président', 'r-pres')}${badge('Vice-président', 'r-vp')}${badge('Neutre', 'r-neutre')}${badge('Vice-trou du cul', 'r-vt')}${badge('Trou du cul', 'r-trou')}
          <div class="cap">Les rôles, du plus prestigieux au plus honteux</div></div>
        <p>De 2 à 6 joueurs, avec des <b>bots</b> pour compléter (facile, normal, difficile ou impitoyable ; aucun ne triche). L'hôte choisit la <b>version classique</b> ou la <b>version modifiée</b>, avec décrets, révolutions et coups d'État.</p>` },
      { t: 'LES CARTES', h: `
        <p>L'hôte choisit un paquet de <b>32</b>, <b>40</b> ou <b>54 cartes</b>. Les couleurs ne comptent pas, seule la valeur compte. À 40 cartes :</p>
        <div class="ill">${['4-2', '6-1', '7-0', '8-3', '9-2', '10-1', '11-0', '12-3', '13-2'].map(x => c(x, true)).join('<span class="arr">‹</span>')}
          <div class="cap">6 &lt; 8 &lt; 9 &lt; 10 &lt; Valet &lt; Dame &lt; Roi &lt; As &lt; 2</div></div>
        <ul>
          <li><b>32 cartes</b> : du 8 à l'<b>As</b>, qui devient la plus forte. Les 7 sont les jokers.</li>
          <li><b>40 cartes</b> : du 6 au <b>2</b>. Les 7 sont les jokers.</li>
          <li><b>54 cartes</b> : du 3 au <b>2</b>, avec deux vraies cartes <b>Joker</b>. Le 7 redevient une carte normale.</li>
        </ul>
        <p>Un <b>joker</b> n'a pas de valeur à lui : il prend <b>celle que tu veux</b> (voir plus loin).</p>
        <div class="ill">${c('5-1')}${c('0-1')}${c('0-0')}${back()}<div class="cap">Le 7 joker, les deux Jokers du paquet de 54, et le dos des cartes</div></div>` },
      { t: 'JOUER UN PLI', h: `
        <ol>
          <li>À la 1<sup>re</sup> manche, celui qui a le <b>trèfle le plus faible</b> commence (6♣ à 40 cartes).</li>
          <li>Il pose <b>1, 2, 3 ou 4 cartes de même valeur</b>.</li>
          <li>Chacun son tour, il faut poser <b>le même nombre</b> de cartes d'une valeur <b>plus forte</b>, ou <b>passer</b>.</li>
          <li>Quand tout le monde a passé, le dernier à avoir joué ramasse le pli et relance.</li>
        </ol>
        <div class="ill">${c('6-0')}${c('6-2')}<span class="arr">▶</span>${c('8-1')}${c('8-3')}<span class="arr">▶</span><span class="arr">?</span>
          <div class="cap">Une paire de 8, puis une paire de 10… à toi : une paire plus forte, ou tu passes</div></div>` },
      { t: '« … OU RIEN ! »', h: `
        <p>Si tu poses <b>la même valeur</b> que le joueur précédent, le suivant n'a plus le choix : il doit poser cette valeur, <b>ou passer</b>.</p>
        <div class="ill">${c('7-0')}<span class="arr">▶</span>${c('7-2')}<span class="arr">▶</span>${c('7-3')}<span class="arr">ou</span><span class="arr">PASSE</span>
          <div class="cap">9 sur 9 : « 9 ou rien ! »</div></div>` },
      { t: 'FERMER LE PLI', h: `
        <p><b>BOOM !</b> Poser un ou plusieurs <b>2</b> (ou <b>As</b> à 32 cartes) ferme le pli immédiatement : une bombe est lancée sur la table, et c'est toi qui relances.</p>
        <div class="ill">${c('13-3')}<span class="arr">=</span>${ic('bomb', 4)}${ic('boom', 4)}</div>
        <p><b>CARRÉ !</b> Quand les 4 cartes d'une même valeur ont été posées à la suite, le pli se ferme aussi.</p>
        <div class="ill">${c('11-0')}${c('11-1')}<span class="arr">+</span>${c('11-2')}${c('11-3')}<div class="cap">Deux paires de Rois à la suite = pli fermé, et un grand coup de tampon</div></div>
        <p>Quand tout le monde passe, le marteau du juge tombe : <b>adjugé</b> au dernier qui a joué.</p>` },
      { t: 'LES JOKERS', h: `
        <p>Les jokers sont les <b>7</b>, ou les deux cartes <b>Joker</b> à 54 cartes. Un joker ne vaut rien tout seul : il prend la valeur que tu veux. Posé <b>avec d'autres cartes</b>, il prend la leur.</p>
        <div class="ill">${c('10-1')}<span class="arr">+</span>${c('5-0')}<span class="arr">=</span>${c('10-1')}${joker('5-0', 10)}<div class="cap">Une Dame + un 7 = une paire de Dames</div></div>
        <p>Si tu ne sélectionnes <b>que des jokers</b>, une fenêtre apparaît avec des <b>mini-cartes</b> : clique celle dont tu veux prendre la valeur, y compris un 2 pour faire BOOM.</p>
        <div class="ill">${['4-0', '6-0', '7-0', '8-0', '9-0', '10-0', '11-0', '12-0', '13-0'].map(x => c(x, true)).join('')}<div class="cap">Le choix de valeur en mini-cartes</div></div>
        <p>La carte la plus forte, elle, n'est jamais un joker.</p>` },
      { t: 'RÔLES ET BUREAUX', h: `
        <p>Ton bureau, là où tu poses tes cartes, change selon ton rôle : du <b>bureau présidentiel</b> en acajou aux <b>cartons</b> du Trou du cul.</p>
        <div class="ill">${desk('Président')}${desk('Vice-président')}${desk('Neutre')}${desk('Vice-trou du cul')}${desk('Trou du cul')}</div>
        <p>À 3 joueurs : Président, Neutre et Trou du cul. À 2 : Président et Trou du cul.</p>` },
      { t: 'LES ÉCHANGES', h: `
        <p>Au début de chaque nouvelle manche, les échanges se font <b>automatiquement</b> :</p>
        <ul>
          <li>le <b>Trou du cul</b> donne ses <b>2 meilleures</b> cartes au Président ;</li>
          <li>le <b>Président</b> lui rend ses <b>2 pires</b> ;</li>
          <li>le <b>Vice-trou du cul</b> donne sa <b>meilleure</b> carte au Vice-président ;</li>
          <li>le <b>Vice-président</b> lui rend sa <b>pire</b>.</li>
        </ul>
        <div class="ill">${badge('Trou du cul', 'r-trou')}<span class="arr">▶</span>${c('13-1', true)}${c('12-2', true)}<span class="arr">▶</span>${badge('Président', 'r-pres')}
          <div class="cap">À 2 ou 3 joueurs, on n'échange qu'une carte</div></div>
        <p>Les <b>jokers</b> n'ont pas de valeur : ils ne s'échangent jamais. Une fenêtre te montre les cartes que tu as données. Le <b>Trou du cul</b> ouvre la manche.</p>` },
      { t: 'COMMANDES', h: `
        <ul>
          <li><b>Clic</b> sur une carte : la sélectionner. Les 7 (jokers) se combinent avec n'importe quelle valeur.</li>
          <li><b>Double-clic</b> : sélectionne les cartes de cette valeur et les <b>lance</b> directement si le coup est valide.</li>
          <li><b>JOUER</b> ou <kbd>Entrée</kbd> : lancer la sélection sur la table. <b>PASSER</b> ou <kbd>P</kbd> : passer.</li>
          <li>Le bouton <b>?</b> ouvre ce livre à tout moment.</li>
        </ul>
        <p>La fenêtre <b>PLI EN COURS</b> (en haut à droite) montre en clair les cartes posées, qui les a jouées et ce qu'il faut battre.</p>
        <p>Si tu te déconnectes, reviens avec <b>le même pseudo</b> : tu retrouves ta place. En attendant, l'hôte peut te remplacer par un bot.</p>` },
      { t: 'VERSION MODIFIÉE', h: `
        <p>La version modifiée ajoute tout ce qui fait un <b>vrai</b> mauvais président :</p>
        <ul>
          <li>${ic('scroll')} <b>Campagne</b> : promesses électorales et décret présidentiel ;</li>
          <li>${ic('fist')} <b>Révolution</b> : l'ordre des cartes s'inverse ;</li>
          <li>${ic('gun')} <b>Coup d'État</b> et ${ic('stamp')} <b>Destitution</b> ;</li>
          <li>${ic('newspaper')} <b>Fuites dans la presse</b> et <b>sondages de popularité</b> ;</li>
          <li>${ic('mic')} <b>Discours de victoire</b> et ${ic('trophy')} <b>bilan de mandat</b>.</li>
        </ul>` },
      { t: 'CAMPAGNE : PROMESSES ET DÉCRETS', h: `
        <p>Avant chaque manche, chaque joueur fait une <b>promesse</b> : finir Président, finir dans les 2 premiers, ne pas finir Trou du cul… ou finir Trou du cul, assumé.</p>
        <p>Promesse tenue : <b>+ popularité</b>. Promesse rompue : tampon <span class="mini-stamp">MENTEUR</span> et la popularité s'effondre.</p>
        <p>Le Président en place signe un <b>décret</b> parmi trois au hasard. Il ne vaut que pour cette manche :</p>
        <ul>${D.map(d => `<li>${d.label}</li>`).join('')}</ul>` },
      { t: 'RÉVOLUTION !', h: `
        <p>Poser un <b>carré d'un seul coup</b> (4 cartes de même valeur) déclenche une <b>RÉVOLUTION</b> : la foule lève le poing, le tapis se retourne, et jusqu'à la fin de la manche les cartes faibles deviennent fortes.</p>
        <div class="ill">${c('7-0')}${c('7-1')}${c('7-2')}${c('7-3')}<div class="cap">2 &lt; As &lt; Roi &lt; … &lt; 8 &lt; 6 pendant la révolution</div></div>
        <p>Un autre carré déclenche la <b>contre-révolution</b>. Le 2 garde son pouvoir de fermer le pli.</p>` },
      { t: 'COUP D\'ÉTAT ET DESTITUTION', h: `
        <p>${ic('gun', 3)} <b>Coup d'État</b> : si le Trou du cul de la manche précédente finit <b>premier</b>, il sort son pistolet, l'écran se couvre de sang, et l'ancien Président tombe directement <b>Trou du cul</b>.</p>
        <p>${ic('stamp', 3)} <b>Destitution</b> : si le Président finit <b>dernier</b>, son portrait officiel se décroche du mur et un tampon DESTITUÉ s'abat sur lui (ça compte comme un scandale).</p>
        <div class="ill"><span class="mini-stamp">DESTITUÉ</span><span class="mini-stamp good">COUP D'ÉTAT</span></div>` },
      { t: 'FUITES ET SONDAGES', h: `
        <p>${ic('newspaper', 3)} Une fois par manche, au hasard, un journal tourne vers l'écran et révèle <b>une carte</b> de la main d'un joueur, puis un bandeau <b>BREAKING NEWS</b> passe.</p>
        <p>Chaque joueur a une <b>jauge de popularité</b> :</p>
        <ul>
          <li>elle <b>monte</b> quand tu fais BOOM, que tu ramasses un pli, que tu finis premier, que tu tiens ta promesse ou que tu lances une révolution ;</li>
          <li>elle <b>baisse</b> quand tu passes, que tu finis dernier, que tu mens ou qu'une fuite te vise.</li>
        </ul>` },
      { t: 'DISCOURS ET BILAN', h: `
        <p>${ic('mic', 3)} À la fin de chaque manche, le nouveau Président choisit son <b>discours de victoire</b> parmi trois phrases toutes plus creuses les unes que les autres. Tout le monde le lit.</p>
        <p>${ic('trophy', 3)} Quand l'hôte termine la partie, place au <b>bilan de mandat</b> : mandats, scandales, promesses tenues, popularité… et le titre suprême :</p>
        <div class="ill"><div class="award worst"><b>THE WORST PRESIDENT</b><span>celui qui a été le plus souvent Trou du cul</span></div></div>` },
    ];
  }

  function render() {
    const ps = pages();
    page = Math.max(0, Math.min(ps.length - 1, page));
    const p = ps[page];
    $('book-page').innerHTML = `<h2>${p.t}</h2>${p.h}`;
    $('book-page').scrollTop = 0;
    $('book-page-no').textContent = `${page + 1}/${ps.length}`;
    $('book-dots').innerHTML = ps.map((_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('');
    $('btn-book-prev').disabled = page === 0;
    $('btn-book-next').disabled = page === ps.length - 1;
  }

  function open(i) {
    if (!built) {
      built = true;
      if (root.Scene && root.Scene.snapshotDesk) {
        for (const r of ['Président', 'Vice-président', 'Neutre', 'Vice-trou du cul', 'Trou du cul']) {
          try { deskShots[r] = root.Scene.snapshotDesk(r); } catch (e) { /* pas de 3D */ }
        }
      }
      $('btn-book-prev').onclick = () => { page--; render(); root.SFX && root.SFX.move(); };
      $('btn-book-next').onclick = () => { page++; render(); root.SFX && root.SFX.move(); };
      $('btn-book-close').onclick = close;
      $('overlay-book').addEventListener('click', e => { if (e.target.id === 'overlay-book') close(); });
      document.addEventListener('keydown', e => {
        if (!$('overlay-book').classList.contains('show')) return;
        if (e.key === 'ArrowRight') $('btn-book-next').click();
        if (e.key === 'ArrowLeft') $('btn-book-prev').click();
        if (e.key === 'Escape') close();
      });
    }
    if (typeof i === 'number') page = i;
    render();
    $('overlay-book').classList.add('show');
    root.SFX && root.SFX.ok();
  }
  function close() { $('overlay-book').classList.remove('show'); root.SFX && root.SFX.cancel(); }

  // pages de départ utiles
  root.Book = { open, close, PAGE_MODIFIED: 9 };
})(typeof window !== 'undefined' ? window : globalThis);
