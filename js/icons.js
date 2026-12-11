/* ============================================================
 *  Icônes pixel en SVG (aucun émoji dans le jeu)
 *  Chaque icône est une grille de caractères → palette de couleurs.
 * ============================================================ */
(function (root) {
  'use strict';
  const PAL = {
    K: '#111018', W: '#ffffff', Y: '#f2c94c', y: '#a77b12', R: '#d61e2e', r: '#7a0f18',
    G: '#8a909c', g: '#3a3a4c', N: '#8a5a33', n: '#5e3a1e', O: '#ff8a1c', E: '#7cbf3a', e: '#3f7a2c',
    B: '#2f4fae', b: '#1a2353', C: '#bcd2e8', S: '#e0ac69', P: '#efe0b0', p: '#c9b27a', V: '#8a3cff',
  };
  const I = {
    crown: [
      '................', '.K.....KK.....K.', 'KYK...KYYK...KYK', 'KYYK.KYYYYK.KYYK', 'KYYYKYYYYYYKYYYK',
      'KYYYYYYRRYYYYYYK', 'KYYYYYRWRRYYYYYK', 'KYYYYYYRRYYYYYYK', 'KyyyyyyyyyyyyyyK', 'KYYYYYYYYYYYYYYK', 'KKKKKKKKKKKKKKKK'],
    fly: [
      '..CC....CC..', '.CWWC..CWWC.', '.CWWWCCWWWC.', '..CCKKKKCC..', '...KRKKRK...',
      '...KKKKKK...', '..K.KKKK.K..', '.K..KKKK..K.', '....K..K....'],
    cloud: [
      '.....GGGG.......', '...GGCCCCGG.....', '..GCCCCCCCCGGG..', '.GCCCCCCCCCCCCG.', 'GCCCCCCCCCCCCCCG',
      'GCCCCCCCCCCCCCCG', '.GgggggggggggggG.', '..GGGGGGGGGGGG..'],
    bomb: [
      '..........O.Y...', '.........Y.O....', '........K.Y.....', '.......K........', '......KK........',
      '.....KGGK.......', '...KKKKKKKK.....', '..KgggggggKK....', '.KgWWgggggggK...', '.KgWgggggggggK..',
      'KggggggggggggK..', 'KggggggggggggK..', 'KggggggggggggK..', '.KggggggggggK...', '..KKggggggKK....', '....KKKKKK......'],
    stamp: [
      '.....KKKKKK.....', '....KNNNNNNK....', '....KNnnnnNK....', '.....KNNNNK.....', '......KNNK......',
      '......KNNK......', '......KNNK......', '...KKKKKKKKKK...', '..KGGGGGGGGGGK..', '..KKKKKKKKKKKK..',
      '.KRRRRRRRRRRRRK.', '.KRrrrrrrrrrrRK.', '.KKKKKKKKKKKKKK.'],
    gun: [
      '..............K.', '.KKKKKKKKKKKKKKK', '.KgggggggggggggK', '.KgGGGGGGGGGGGgK', '.KKKKKKKKKKKKKKK',
      '...KggKK.K......', '...KggKKK.......', '..KggK..........', '..KggK..........', '.KggK...........', '.KKKK...........'],
    scroll: [
      '..KKKKKKKKKKKK..', '.KPPPPPPPPPPPPK.', 'KpKPPPPPPPPPPKpK', 'KpKPnnnnnnnnPKpK', 'KpKPPPPPPPPPPKpK',
      'KpKPnnnnnnPPPKpK', 'KpKPPPPPPPPPPKpK', 'KpKPnnnnnnnnPKpK', 'KpKPPPPPPPRRPKpK', 'KpKPPPPPPRRRRKpK',
      '.KPPPPPPPPPRRPK.', '..KKKKKKKKKKKK..'],
    fist: [
      '..KKKKKKK...', '.KSSKSSKSK..', '.KSSKSSKSSK.', 'KSSSKSSKSSK.', 'KSSSSSSSSSK.', 'KSKKKKKSSSK.',
      'KSSSSSKSSSK.', '.KSSSSSSSK..', '.KSSSSSSSK..', '..KSSSSSK...', '..KRRRRRK...', '..KRRRRRK...', '..KKKKKKK...'],
    newspaper: [
      'KKKKKKKKKKKKKKK.', 'KWWWWWWWWWWWWWK.', 'KWgggggggggggWK.', 'KWWWWWWWWWWWWWK.', 'KWGGGGWWgggggWK.',
      'KWGGGGWWWWWWWWK.', 'KWGGGGWWgggggWK.', 'KWWWWWWWWWWWWWK.', 'KWgggggggggggWK.', 'KWWWWWWWWWWWWWKK', 'KKKKKKKKKKKKKKKK'],
    mic: [
      '...KKKK...', '..KgWggK..', '..KggggK..', '..KgggWK..', '..KggggK..', '...KKKK...', '....KK....',
      '..K.KK.K..', '...KKKK...', '....KK....', '....KK....', '..KKKKKK..'],
    trophy: [
      'KKKKKKKKKKKKKK', 'KYKYYYYYYYYKYK', 'KYKYYWYYYYYKYK', '.KKYYWYYYYYKK.', '...KYYYYYYK...', '....KYYYYK....',
      '.....KYYK.....', '......KK......', '......YY......', '....KKKKKK....', '....KyyyyK....', '...KKKKKKKK...'],
    star: ['....K....', '...KYK...', 'KKKKYKKKK', 'KYYYWYYYK', '.KYYYYYK.', '..KYYYK..', '.KYYKYYK.', 'KYK...KYK', 'KK.....KK'],
    tumble: [
      '...NNNNN....', '.NN.n..NN...', 'N..n.N.n.N..', 'N.N..n...nN.', 'Nn..N.NN..N.', '.N.n..n.nN..',
      'N..NN..N..N.', '.NN..n..NN..', '...NNNNN....'],
    robot: [
      '....KK......', '....KR......', '.KKKKKKKKK..', '.KGGGGGGGK..', '.KGCKGCKGK..', '.KGGGGGGGK..',
      '.KGKKKKKGK..', '.KGGGGGGGK..', '.KKKKKKKKK..', '..KGK.KGK...', '..KKK.KKK...'],
    floppy: [
      'KKKKKKKKKKK.', 'KBBWWWWWBBKK', 'KBBWWWWWBBBK', 'KBBWWWWWBBBK', 'KBBBBBBBBBBK', 'KBBBBBBBBBBK',
      'KBBgggggBBBK', 'KBBgKKggBBBK', 'KBBgKKggBBBK', 'KBBgggggBBBK', 'KKKKKKKKKKKK'],
    gavel: [
      '....KKKKKK......', '...KNNNNNNK.....', '...KNnnnnNK.....', '...KNNNNNNK.....', '....KKKKKK......',
      '......KNK.......', '.......KNK......', '........KNK.....', '.........KNK....', '..........KNK...', '...........KNK..', '............KK..'],
    padlock: [
      '...KKKKKK...', '..KggggggK..', '.KgK....KgK.', '.KgK....KgK.', 'KKKKKKKKKKKK', 'KYYYYYYYYYYK',
      'KYyyyKKyyyYK', 'KYyyyKKyyyYK', 'KYyyyyKyyyYK', 'KYyyyyyyyyYK', 'KYYYYYYYYYYK', 'KKKKKKKKKKKK'],
    boom: [
      '.....O....O.....', '..O..OO..OO..O..', '...OOYOOOOYOO...', '..OOYYYYYYYYOO..', 'OOOYYYWWWWYYYOOO',
      '.OYYYWWWWWWYYYO.', '..OYYWWWWWWYYO..', '.OOYYWWWWWWYYOO.', 'OOYYYWWWWWWYYYOO', '..OOYYWWWWYYOO..',
      '...OYYYYYYYYO...', '..OOOYOOOOYOOO..', '.O...OO..OO...O.', '......O..O......'],
    stink: ['..E.', '.E..', '..E.', '...E', '..E.', '.E..', '..E.', '...E'],
    card: ['KKKKKKKKKK', 'KWWWWWWWWK', 'KWRRWRRWWK', 'KWRRRRRWWK', 'KWWRRRWWWK', 'KWWWRWWWWK', 'KWWWWWWWWK', 'KWWWWWWRWK', 'KKKKKKKKKK'],
    speaker: ['...K....', '..KK.K..', 'KKGK..K.', 'KGGK.K.K', 'KGGK.K.K', 'KKGK..K.', '..KK.K..', '...K....'],
    mute: ['...K....', '..KK....', 'KKGK.K.K', 'KGGK..K.', 'KGGK..K.', 'KKGK.K.K', '..KK....', '...K....'],
    chat: ['KKKKKKKKKK', 'KWWWWWWWWK', 'KWKKWKKWWK', 'KWWWWWWWWK', 'KWKKKKWWWK', 'KWWWWWWWWK', 'KKKWKKKKKK', '..KK......', '.K........'],
    flag: [
      'KKKKKKKKKKKKKK', 'KWWKKWWKKWWKKK', 'KWWKKWWKKWWKKK', 'KKKWWKKWWKKWWK', 'KKKWWKKWWKKWWK', 'KWWKKWWKKWWKKK',
      'KWWKKWWKKWWKKK', 'KKKKKKKKKKKKKK', 'KN............', 'KN............', 'KN............', 'KN............', 'KN............', 'KK............'],
    skull: [
      '..KKKKKK..', '.KWWWWWWK.', 'KWWWWWWWWK', 'KWKKWWKKWK', 'KWKKWWKKWK', 'KWWWKKWWWK', '.KWWWWWWK.', '..KWKWKK..', '..KKKKKK..'],
    drop: ['..K..', '.KRK.', '.KRK.', 'KRRRK', 'KRWRK', 'KRRRK', '.KKK.'],
  };

  function svg(name, px = 2, opts = {}) {
    const rows = I[name];
    if (!rows) return '';
    const pal = Object.assign({}, PAL, opts.pal || {});
    const h = rows.length, w = Math.max(...rows.map(r => r.length));
    let rects = '';
    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        if (ch === '.' || !pal[ch]) { x++; continue; }
        let x2 = x;
        while (x2 < row.length && row[x2] === ch) x2++;
        rects += `<rect x="${x}" y="${y}" width="${x2 - x}" height="1" fill="${pal[ch]}"/>`;
        x = x2;
      }
    });
    const cls = opts.cls ? ` class="${opts.cls}"` : '';
    const st = opts.style ? ` style="${opts.style}"` : '';
    return `<svg${cls}${st} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * px}" height="${h * px}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  }
  function dataURL(name, px = 2, opts) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(name, px, opts)); }

  root.Icons = { svg, dataURL, names: Object.keys(I) };
})(typeof window !== 'undefined' ? window : globalThis);
