// 所有圖都是自己畫的 16×16 點陣圖,不使用任何遊戲的官方素材。
// 一列 8 個字 = 左半邊,右半邊自動鏡射;一列 16 個字 = 完整一列。'.' 是透明。

const K = '#2b2326';
const W = '#fffaf0';

export const SPRITES = {
  pig: {
    colors: { p: '#f4a6ae', d: '#e07f8c', n: '#8f3f4d', k: K, w: W },
    rows: [
      '........', '.dd.....', '.dpd....', '.dpppppp', '.ppppppp', '.ppppppp', '.pwkpppp', '.pwkpppp',
      '.ppppppp', '.pppdddd', '.pppdnnd', '.pppdnnd', '.pppdddd', '.ppppppp', '..pppppp', '........',
    ],
  },
  cow: {
    colors: { b: '#4a4241', w: W, h: '#d8c49a', m: '#eeb1a4', n: '#8f4f48', k: K },
    rows: [
      '..h.....', '.hh.....', '.hbbbbbw', 'bbbbbbww', 'bbbbbbww', '.bbbbbww', '.bwkbbww', '.bwkbbww',
      '.bbbbbww', '.bbbmmmm', '.bbmmmmm', '.bbmnnmm', '.bbmnnmm', '.bbmmmmm', '..bmmmmm', '........',
    ],
  },
  sheep: {
    colors: { w: W, g: '#d9d2c5', f: '#e2b48f', e: '#c98f68', k: K, p: '#d9737f' },
    rows: [
      '........', '...wwgww', '..wwwwww', '.wgwwwgw', '.wwwwwww', '.wwwffff', 'eewwffff', 'eewfwkff',
      '.wwfwkff', '.gwfffff', '.wwffffp', '.wwwfffp', '.wgwwfff', '.wwwwwgw', '..wwgwww', '...ww.ww',
    ],
  },
  cat: {
    colors: { o: '#f2a24c', d: '#c96f26', w: W, k: K, p: '#f3a3a8', g: '#3f9b57' },
    rows: [
      '.o......', '.oo.....', '.opo....', '.oppoooo', '.oooodod', '.oooodod', '.ooooooo', '.oogkooo',
      '.oogkooo', '.ooooooo', 'ddowwwwp', '.oowwwwk', 'ddowwkkw', '.ooowwww', '..oooooo', '........',
    ],
  },
  dog: {
    colors: { t: '#dcae6e', b: '#8a5a33', w: W, k: K, r: '#e5606b' },
    rows: [
      '........', '...ttttt', '..tttttt', '.btttttt', 'bbbttttt', 'bbbttttt', 'bbbtkktt', 'bbbtkktt',
      'bbbttttt', 'bbbttwww', 'bbbtwwkk', '.bbtwwkk', '...twwwk', '...twkkk', '....wwrr', '......rr',
    ],
  },
  egg: {
    colors: { e: '#fbeccb', s: '#e3c893', h: W },
    rows: [
      '................', '......eeee......', '.....eeeeee.....', '....ehheeeee....',
      '....hhheeeee....', '...ehheeeeeee...', '...eheeeeesee...', '..eeeeeeeeeeee..',
      '..eeeseeeeeeee..', '..eeeeeeeeeees..', '..eeeeeeeseees..', '..eeseeeeeeees..',
      '..eeeeeeeeeess..', '...eeeeeeesss...', '....eessssss....', '................',
    ],
  },
  chicken: {
    colors: { w: W, g: '#d9d2c5', r: '#dc3f3f', y: '#f7b92e', o: '#d98a12', k: K },
    rows: [
      '.......r', '.....r.r', '.....rrr', '...wwwww', '..wwwwww', '..wwwwww', '..wkkwww', '..wkkwww',
      '..wwwyyy', '..wwwooo', '..wwwwrr', '..wwwwrr', '.gwwwwww', '.ggwwwww', '..ggwwww', '....yy..',
    ],
  },
  tree: {
    colors: { l: '#58a83f', m: '#3d822d', t: '#85592f', u: '#643f20' },
    rows: [
      '....llllllml....', '..llllmlllllll..', '.lllmlllllmllll.', '.lmllllmlllllml.',
      'llllllllllmlllll', 'lllmllllmlllllml', 'lmllllmllllmllll', 'llllmllllllllmll',
      '.mlllllmllmlllm.', '..mmlmmmmmlmmm..', '......ttut......', '......tutt......',
      '......tttu......', '......uttt......', '......ttut......', '.....tttttt.....',
    ],
  },
  apple: {
    colors: { r: '#dd3b33', d: '#a92727', h: '#ff9c8c', s: '#6d4526', l: '#58a83f' },
    rows: [
      '................', '.........s......', '........s.lll...', '........sllll...',
      '...rrrr.srrrr...', '..rrrrrrsrrrrr..', '.rrhhrrrrrrrrrr.', '.rhhrrrrrrrrrrr.',
      '.rhrrrrrrrrrrrd.', '.rrrrrrrrrrrrrd.', '.rrrrrrrrrrrrrd.', '..rrrrrrrrrrrd..',
      '..rrrrrrrrrrdd..', '...rrrrrrrrdd...', '....rrr..ddd....', '................',
    ],
  },
  sun: {
    colors: { y: '#ffd640', o: '#f59a1b', k: K, p: '#f98f5f' },
    rows: [
      '.......o', '.oo....o', '.oo.....', '....yyyy', '...yyyyy', '...yyyyy', '...yykyy', 'oo.yykyy',
      'oo.pyyyy', '...pykyy', '...yyykk', '...yyyyy', '....yyyy', '.oo.....', '.oo....o', '.......o',
    ],
  },

  // ── 孵出來的夥伴(原創) ──
  mossy: {
    colors: { g: '#7cc24f', d: '#4f9433', l: '#c5e86c', k: K, w: W, p: '#f3a3a8' },
    rows: [
      '......ll', '....llld', '.....l.d', '.......d', '...ggggg', '..gggggg', '.ggggggg', '.ggwkggg',
      '.ggkkggg', '.gpggggg', '.gggggkk', '.dggllll', '..dgllll', '..dgglll', '..ddgggg', '..ddd...',
    ],
  },
  bloop: {
    colors: { b: '#4fb4e8', d: '#2b86bd', l: '#b9e6fa', k: K, w: W },
    rows: [
      '.......b', '......bb', '......bb', '.....bbb', '....bbbb', '...bbbww', '..bbbwww', '..bbwwkk',
      '.bbbwwkk', '.bbbbwww', '.blbbbww', '.blbbbbb', '.bbbbbkk', '.dbbbbbb', '..dddbbb', '....dddd',
    ],
  },
  pebble: {
    colors: { s: '#9aa0a8', d: '#6d737d', c: '#a66ee0', l: '#d8b5ff', k: K, w: W },
    rows: [
      '........', '...l....', '..lc..l.', '..cc.lc.', '..ccscc.', '.sssssss', '.ssssdss', 'ssswkkss',
      'ssskkkss', 'sdssssss', 'ssssskkk', 'dsssssss', 'ddssdsss', '.ddsssss', '.dddddss', '.dd..ddd',
    ],
  },
  ember: {
    colors: { r: '#e8553a', o: '#ff9d2e', y: '#ffe05a', d: '#a83322', k: K, w: W },
    rows: [
      '.......o', '...o..oo', '...oo.oy', '....oooy', '...ooyyy', '..rrrrrr', '.rrrrrrr', '.rrwkrrr',
      '.rrkkrrr', '.rrrrrrr', '.rrrrkkk', 'rrrryyyy', 'd.rryyyy', '..rrryyy', '..drrrrr', '..ddd...',
    ],
  },
  puff: {
    colors: { w: W, g: '#cfe0ee', k: K, p: '#f7a9b8', b: '#9cc4e4' },
    rows: [
      '........', '........', '....www.', '...wwwww', '..wwwwww', '.wwwwwww', 'wwwwwwww', 'wwwwkwww',
      'wwwwkwww', 'wwppwwkw', 'gwwwwwwk', '.gwwwwww', '..ggwwgg', '....gg..', '...b..b.', '........',
    ],
  },
  twig: {
    colors: { a: '#8a5a33', b: '#c98d52', c: '#f1d2a0', l: '#7cc24f', k: K, w: W },
    rows: [
      'l.a.....', '.aa.l...', '..a.a...', '..aaa...', '...a....', '...bbbbb', 'bb.bbbbb', '.bbbbbbb',
      '..bwkbbb', '..bkkbbb', '..bbbccc', '...bcckk', '...bcccc', '....bbbb', '...bbccc', '...aa...',
    ],
  },
  zizzy: {
    colors: { v: '#8d62d6', d: '#6440a5', y: '#ffd640', l: '#cdb2f5', k: K, w: W },
    rows: [
      '.yy.....', '..yy....', '.yy.....', '..yy....', '...vvvvv', '..vvvvvv', '..vwwvvv', '..vwkvvv',
      '..vwkvvv', '..vvvvvv', '..vvvkwk', 'y.vvvvvv', 'yydvllyl', '..dvlyyl', '..dvvvyy', '...dd...',
    ],
  },
  chilly: {
    colors: { b: '#3f6fa8', i: '#a8e4f2', w: W, y: '#f7b92e', k: K, l: '#e3f8fc' },
    rows: [
      '.......i', '.....i.i', '.....iii', '...bbbbb', '..bbbbbb', '..bbwwww', '..bwkkww', '..bwkkww',
      '..bwwwwy', '..bbwwyy', '.bbiiiii', 'bbblilii', 'b.bwwwww', '..bwwwww', '..bbwwww', '...yyy..',
    ],
  },
};

const CRACKS = [
  ['................', '................', '................', '................', '................', '................',
    '......k.........', '......kk........', '.......k........', '......kk........'],
  ['................', '................', '................', '................', '................', '..........k.....',
    '......k..kk.....', '......kk.k......', '...kk..kkk......', '....kkkk.kk.....', '..........k.....'],
];

export function pixelRows(id) {
  return SPRITES[id].rows.map((r) => (r.length === 8 ? r + [...r].reverse().join('') : r));
}

function draw(rows, colors) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '.') return;
    ctx.fillStyle = colors[c];
    ctx.fillRect(x, y, 1, 1);
  }));
  return canvas.toDataURL();
}

const cache = new Map();
export function spriteUrl(id) {
  if (!cache.has(id)) cache.set(id, draw(pixelRows(id), SPRITES[id].colors));
  return cache.get(id);
}

export function crackUrl(stage) {
  const key = `crack${stage}`;
  if (!cache.has(key)) cache.set(key, draw(CRACKS[stage], { k: '#6b4a2a' }));
  return cache.get(key);
}

/** 地面方塊:上面三格草、下面泥土。固定亂數種子,每次長得一樣。 */
export function groundUrl() {
  if (!cache.has('ground')) {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const rows = Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) =>
      (y < 3 || (y === 3 && x % 3 !== 1) || (y === 4 && x % 5 === 0) ? pick('ggGh') : pick('dddDe'))).join(''));
    cache.set('ground', draw(rows, { g: '#6abf4b', G: '#5aad3d', h: '#7ccc5a', d: '#94673d', D: '#7f5531', e: '#a5764a' }));
  }
  return cache.get('ground');
}
