# 🃏 THE WORST PRESIDENT

Le jeu du Président (« trou du cul ») en ligne, entre potes, façon console 32 bits des années 90 : 3D low-poly qui tremble, pixels, tramage, menus bleus et main humaine en guise de curseur.

- De 2 à 6 joueurs, et des bots pour compléter, sur quatre niveaux réglables bot par bot : facile, normal, difficile, impitoyable. Les bots ne trichent pas : les meilleurs simulent la fin de la manche à partir des cartes encore inconnues.
- Le site est **100 % statique** : il s'héberge gratuitement sur **GitHub Pages**, sans serveur.
- Connexion **pair-à-pair (WebRTC)** grâce à [PeerJS](https://peerjs.com/). Chaque joueur ne reçoit que sa propre main.

> C'est l'hôte (celui qui crée le salon) qui fait tourner la partie : s'il ferme son onglet, la partie s'arrête.

## Mettre en ligne sur GitHub Pages

1. Crée un dépôt sur GitHub, par exemple `the-worst-president`.
2. Mets le contenu de ce dossier **à la racine** du dépôt :
   ```bash
   git init
   git add .
   git commit -m "THE WORST PRESIDENT"
   git branch -M main
   git remote add origin https://github.com/<ton-pseudo>/the-worst-president.git
   git push -u origin main
   ```
3. Sur GitHub, va dans **Settings → Pages → Build and deployment**. Choisis **Deploy from a branch**, la branche `main` et le dossier `/ (root)`, puis **Save**.
4. Au bout d'une minute, le jeu est en ligne : `https://<ton-pseudo>.github.io/the-worst-president/`.

## Jouer

1. **Allume la console** (clic) : logo du studio, puis lecture de la carte mémoire.
2. **Boutique (mon perso)** : crée ton personnage (pseudo, forme de tête, peau, coiffure, yeux, nez, bouche, barbe, accessoire, tenue, fond). Il se change dans un isoloir, et les articles sont exposés en 3D dans les rayons : clique dessus pour les essayer. Il est sauvegardé dans ton navigateur, et ta main-curseur prend sa couleur de peau.
3. **Créer un salon**, puis **Copier le lien** et envoie-le à tes potes. Ils peuvent aussi taper le code à 5 caractères.
4. L'hôte choisit la **version classique** ou la **version modifiée**, la **salle** (palais, salle de crise ou casino), règle les options et lance la partie.

Le bouton **?** ouvre le **livre des règles** illustré, à tout moment.

**Commandes**
- Clic sur une carte : la sélectionner. Les 7 (jokers) se combinent avec n'importe quelle valeur.
- Double-clic : sélectionne la valeur et **lance** les cartes directement.
- `Entrée` pour jouer, `P` pour passer. Les flèches permettent de naviguer dans les menus.
- Si tu ne sélectionnes que des 7, des **mini-cartes** te laissent choisir la valeur du joker.
- La fenêtre **PLI EN COURS** montre en clair les cartes posées et ce qu'il faut battre.

## Règles

- Trois paquets au choix :
  - **32 cartes** : `8 < 9 < 10 < V < D < R < A`, jokers = les 7, et c'est l'As qui fait BOOM ;
  - **40 cartes** : `6 < 8 < 9 < 10 < V < D < R < A < 2`, jokers = les 7 ;
  - **54 cartes** : `3 < 4 < … < A < 2`, jokers = les deux vraies cartes Joker (le 7 redevient normal, sauf option).
- 1re manche : celui qui a le trèfle le plus faible commence ; ensuite, le Trou du cul.
- On pose 1 à 4 cartes de même valeur ; les suivants posent le même nombre de cartes de valeur plus forte, ou passent.
- **« … ou rien ! »** : poser la même valeur oblige le suivant à suivre.
- **Le 2 ferme le pli** (BOOM), et le **carré** aussi.
- **Les jokers** : un joker prend n'importe quelle valeur, et ne s'échange jamais entre les rôles. Posé avec d'autres cartes, il prend leur valeur. Posé seul, tu choisis sa valeur avec des mini-cartes. Le 2 reste toujours la carte la plus forte.
- Rôles : Président, Vice-président, Neutre, Vice-trou du cul, Trou du cul.
- **Échanges automatiques** : le Trou du cul donne ses 2 meilleures cartes et le Président ses 2 pires. Le Vice-trou donne sa meilleure carte et le Vice-président sa pire. Une fenêtre montre ce que tu as donné. Le Trou du cul commence.

### Version modifiée

- **Campagne** : avant chaque manche, chacun fait une **promesse électorale**. Le Président signe un **décret** qui ne vaut que pour la manche (les 2 ne ferment plus, sens inversé, chat coupé…).
- **Révolution** : poser un carré d'un coup inverse la force des cartes.
- **Coup d'État** : si le Trou du cul finit premier, l'ancien Président tombe tout en bas.
- **Destitution** : si le Président finit dernier, il est destitué.
- **Fuites** : une carte d'un joueur est révélée dans un bandeau BREAKING NEWS.
- **Popularité** : une jauge par joueur, qui monte et descend selon ses actions.
- **Discours de victoire** du Président, écrit lettre par lettre.
- **Bilan de mandat** en fin de partie, avec le titre suprême : **THE WORST PRESIDENT**.

## Ce qu'il y a à l'écran

- Une salle en 3D (décor « palais » : parquet, fenêtres au crépuscule, cheminée), avec le **tapis vert** où « THE WORST PRESIDENT » est brodé, et le portrait officiel du Président au mur.
- **Ton bureau** (là où sont tes cartes) et ceux des autres changent selon le rôle : bureau présidentiel en acajou avec drapeau et téléphone rouge, bureau en bois, bureau métallique avec vieux moniteur, table pliante bancale… jusqu'aux cartons avec une bougie et des mouches pour le Trou du cul.
- Les cartes sont **lancées en 3D** sur la table, et chaque situation a sa mise en scène (avec des phrases différentes à chaque fois) :
  - un 2 ferme le pli : une **bombe** est lancée sur la table et explose ;
  - un carré : un **tampon géant** s'abat sur le pli ;
  - tout le monde passe : le **marteau du juge** tombe, « adjugé » ;
  - un joker : la carte et l'écran **glitchent** ;
  - « … ou rien » : le joueur **tape du poing** sur la table et sa tête surgit en travers de l'écran ;
  - révolution : la foule lève le poing, l'écran rougit et le **tapis se retourne** ;
  - coup d'État : le joueur sort un **pistolet** et abat le Président, le sang coule sur l'écran (l'écran se fissure si c'est toi la cible) ;
  - destitution : le **portrait officiel tombe** du mur, tampon DESTITUÉ ;
  - fuite : un **journal tourne** vers l'écran ;
  - décret : un **parchemin** se déroule, sceau de cire.
- **Fin de manche** : défilé des rôles avec visages et effets (confettis, pluie, mouches…), puis **passation de pouvoir** en 3D : l'ancien Président rend la couronne et son bureau, la caméra vole jusqu'au nouveau, qui est couronné sous les confettis (bouton PASSER, `Entrée` ou `Échap` pour sauter). Le Président garde sa couronne pendant la manche.
- **Début de manche** : les visages changent selon le rôle, puis 3, 2, 1… C'EST PARTI !
- Les sons sont synthétisés en direct (bouton SON pour couper).

## Structure

```
index.html       écrans et fenêtres
css/style.css    interface façon console 32 bits
js/icons.js      icônes pixel en SVG
fonts/           police TWP Pixel (TTF + WOFF)
tools/           générateur de la police
tests/           tests du moteur de règles (`node tests/regles.js`)
js/rules.js      moteur de règles (sans DOM, testable sous Node)
js/ps1gl.js      mini moteur 3D WebGL « PS1 » (sommets qui tremblent, textures affines, tramage)
js/room.js       décors de la salle (palais, salle de crise, casino, chalet)
js/scene.js      salle, table, bureaux, adversaires, cartes lancées
js/pixel.js      police pixel, cartes, tapis brodé, textures
js/avatar.js     avatars personnalisables, dessinés en pixels
js/flag.js       drapeau de la présidence : atelier de dessin de l'hôte
js/shop.js       boutique 3D : isoloir, rayons, essayages
js/perso.js      personnages 3D (tête, cheveux, chapeaux, buste)
js/hand.js       curseur main humaine
js/audio.js      sons synthétisés
js/book.js       livre des règles illustré
js/app.js        réseau PeerJS + interface
js/dev.js        menu de développement (touche F2, en local seulement : jamais chargé sur le site public)
```

Aucune librairie 3D externe, aucun émoji : toutes les icônes sont des dessins SVG en pixels (`js/icons.js`). Seul PeerJS est chargé depuis un CDN.

La police **TWP Pixel** (`fonts/`) a été dessinée pixel par pixel pour le jeu, accents français compris. Pour la modifier : édite les glyphes dans `tools/build_font.py`, puis lance `python3 tools/build_font.py` (nécessite `pip install fonttools`).

## Si la connexion ne passe pas

WebRTC passe à travers la plupart des box et de la 4G. Sur certains réseaux fermés (Wi-Fi d'école ou d'entreprise), la connexion peut échouer : essaie en partage de connexion.
