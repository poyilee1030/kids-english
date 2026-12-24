// 所有圖都是自己畫的點陣圖,不使用任何遊戲的官方素材。

/** 固定種子的亂數:方塊紋理每次長得一樣。 */
function noise(seed) {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return (list) => list[Math.floor(next() * list.length)];
}

function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw((x, y, color, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  });
  return canvas.toDataURL();
}

const GRASS = ['#6abf4b', '#6abf4b', '#5aad3d', '#7ccc5a'];
const DIRT = ['#94673d', '#94673d', '#94673d', '#7f5531', '#a5764a'];
const LEAF = ['#4a9a36', '#4a9a36', '#3d822d', '#5bb044'];
const BARK = ['#85592f', '#85592f', '#643f20'];
const FAR = ['#7fcf8f', '#7fcf8f', '#74c485'];

/** 地面方塊:上面三格草、下面泥土。 */
export function groundUrl() {
  const pick = noise(7);
  return paint(16, 16, (dot) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const grass = y < 3 || (y === 3 && x % 3 !== 1) || (y === 4 && x % 5 === 0);
        dot(x, y, pick(grass ? GRASS : DIRT));
      }
    }
  });
}

/** 首頁背景:遠方的方塊山、兩側的草地台階和樹。中間留空給按鈕。 */
export function sceneUrl(width, height) {
  const pick = noise(11);
  const BLOCK = 8;
  const columns = Math.ceil(width / BLOCK);
  return paint(width, height, (dot) => {
    const fill = (x0, y0, w, h, colors) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) dot(x, y, pick(colors));
    };
    for (let c = 0; c < columns; c++) {
      const blocks = Math.round(4.5 + 1.6 * Math.sin(c * 0.75) + 1.3 * Math.sin(c * 0.31 + 2));
      fill(c * BLOCK, height - blocks * BLOCK, BLOCK, blocks * BLOCK, FAR);
    }
    const near = (c) => Math.round(3.6 * Math.abs((2 * (c + 0.5)) / columns - 1) ** 2.2);
    for (let c = 0; c < columns; c++) {
      const top = height - near(c) * BLOCK;
      fill(c * BLOCK, top, BLOCK, height - top, DIRT);
      if (near(c)) fill(c * BLOCK, top, BLOCK, 3, GRASS);
    }
    for (const c of [1, columns - 3]) {
      const x = c * BLOCK;
      const top = height - near(c) * BLOCK;
      fill(x + 2, top - 14, 4, 14, BARK);
      fill(x - 8, top - 30, 24, 16, LEAF);
      fill(x - 4, top - 37, 16, 7, LEAF);
    }
  });
}

const GLYPHS = {
  A: ['...XX...', '..XXXX..', '.XX..XX.', 'XX....XX', 'XX....XX', 'XXXXXXXX', 'XX....XX', 'XX....XX', 'XX....XX'],
  B: ['XXXXXX..', 'XX...XX.', 'XX...XX.', 'XXXXXX..', 'XX...XX.', 'XX....XX', 'XX....XX', 'XX...XX.', 'XXXXXX..'],
  C: ['..XXXX..', '.XX..XX.', 'XX....XX', 'XX......', 'XX......', 'XX......', 'XX....XX', '.XX..XX.', '..XXXX..'],
};

/** 標題用的字母方塊。colors = [亮邊, 面, 面的雜點, 暗邊] */
export function letterBlockUrl(letter, [light, face, speck, dark]) {
  const pick = noise(letter.charCodeAt(0));
  return paint(16, 16, (dot) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const edge = y === 15 || x === 15 ? dark : y === 0 || x === 0 ? light : null;
        dot(x, y, edge ?? pick([face, face, face, speck]));
      }
    }
    for (const [offset, color] of [[1, dark], [0, '#fffaf0']]) {
      GLYPHS[letter].forEach((row, y) => [...row].forEach((c, x) => c === 'X' && dot(x + 4 + offset, y + 3 + offset, color)));
    }
  });
}

// 原創的小怪獸,16×16。一列 8 個字 = 左半邊,右半邊自動鏡射;'.' 是透明。
export const BUDDIES = {
  mossy: {
    colors: { g: '#7cc24f', d: '#4f9433', l: '#c5e86c', k: '#2b2326', w: '#fffaf0', p: '#f3a3a8' },
    rows: [
      '......ll', '....llld', '.....l.d', '.......d', '...ggggg', '..gggggg', '.ggggggg', '.ggwkggg',
      '.ggkkggg', '.gpggggg', '.gggggkk', '.dggllll', '..dgllll', '..dgglll', '..ddgggg', '..ddd...',
    ],
  },
  bloop: {
    colors: { b: '#4fb4e8', d: '#2b86bd', l: '#b9e6fa', k: '#2b2326', w: '#fffaf0' },
    rows: [
      '.......b', '......bb', '......bb', '.....bbb', '....bbbb', '...bbbww', '..bbbwww', '..bbwwkk',
      '.bbbwwkk', '.bbbbwww', '.blbbbww', '.blbbbbb', '.bbbbbkk', '.dbbbbbb', '..dddbbb', '....dddd',
    ],
  },
  ember: {
    colors: { r: '#e8553a', o: '#ff9d2e', y: '#ffe05a', d: '#a83322', k: '#2b2326', w: '#fffaf0' },
    rows: [
      '.......o', '...o..oo', '...oo.oy', '....oooy', '...ooyyy', '..rrrrrr', '.rrrrrrr', '.rrwkrrr',
      '.rrkkrrr', '.rrrrrrr', '.rrrrkkk', 'rrrryyyy', 'd.rryyyy', '..rrryyy', '..drrrrr', '..ddd...',
    ],
  },
  zizzy: {
    colors: { v: '#8d62d6', d: '#6440a5', y: '#ffd640', l: '#cdb2f5', k: '#2b2326', w: '#fffaf0' },
    rows: [
      '.yy.....', '..yy....', '.yy.....', '..yy....', '...vvvvv', '..vvvvvv', '..vwwvvv', '..vwkvvv',
      '..vwkvvv', '..vvvvvv', '..vvvkwk', 'y.vvvvvv', 'yydvllyl', '..dvlyyl', '..dvvvyy', '...dd...',
    ],
  },
};

// 全破才收服得到的怪獸,依收服順序。
export const MONSTERS = {
  pebble: {
    colors: { s: '#9aa0a8', d: '#6d737d', c: '#a66ee0', l: '#d8b5ff', k: '#2b2326', w: '#fffaf0' },
    rows: [
      '........', '...l....', '..lc..l.', '..cc.lc.', '..ccscc.', '.sssssss', '.ssssdss', 'ssswkkss',
      'ssskkkss', 'sdssssss', 'ssssskkk', 'dsssssss', 'ddssdsss', '.ddsssss', '.dddddss', '.dd..ddd',
    ],
  },
  puff: {
    colors: { w: '#fffaf0', g: '#cfe0ee', k: '#2b2326', p: '#f7a9b8', b: '#9cc4e4' },
    rows: [
      '........', '........', '....www.', '...wwwww', '..wwwwww', '.wwwwwww', 'wwwwwwww', 'wwwwkwww',
      'wwwwkwww', 'wwppwwkw', 'gwwwwwwk', '.gwwwwww', '..ggwwgg', '....gg..', '...b..b.', '........',
    ],
  },
  twig: {
    colors: { a: '#8a5a33', b: '#c98d52', c: '#f1d2a0', l: '#7cc24f', k: '#2b2326', w: '#fffaf0' },
    rows: [
      'l.a.....', '.aa.l...', '..a.a...', '..aaa...', '...a....', '...bbbbb', 'bb.bbbbb', '.bbbbbbb',
      '..bwkbbb', '..bkkbbb', '..bbbccc', '...bcckk', '...bcccc', '....bbbb', '...bbccc', '...aa...',
    ],
  },
  chilly: {
    colors: { b: '#3f6fa8', i: '#a8e4f2', w: '#fffaf0', y: '#f7b92e', k: '#2b2326', l: '#e3f8fc' },
    rows: [
      '.......i', '.....i.i', '.....iii', '...bbbbb', '..bbbbbb', '..bbwwww', '..bwkkww', '..bwkkww',
      '..bwwwwy', '..bbwwyy', '.bbiiiii', 'bbblilii', 'b.bwwwww', '..bwwwww', '..bbwwww', '...yyy..',
    ],
  },
};

// 第 1–9 關的獎品,依關卡順序;最後一關的獎品是怪獸。一列 16 個字 = 完整一列。
export const PRIZES = {
  pickaxe: {
    colors: { s: '#d3dce4', d: '#7f8c99', h: '#9a6638', u: '#5f3c20' },
    rows: [
      '................', '....ddddd.......', '...dsssssdd.hh..', '....dddssssdhh..',
      '.......ddsssd...', '.........hsssd..', '........hhudssd.', '.......hhu.dssd.',
      '......hhu...dsd.', '.....hhu....dsd.', '....hhu.....dsd.', '...hhu.......d..',
      '..hhu...........', '.hhu............', '.hu.............', '................',
    ],
  },
  berry: {
    colors: { b: '#4f6fd8', l: '#a9bbf7', d: '#3550a8', g: '#58a83f', y: '#ffe58a' },
    rows: [
      '........', '.......g', '...ggg.g', '....gggg', '....dggg', '...dbbgg', '..dbbbbb', '.dblbbbb',
      '.dblbbbb', '.dbbbbbb', '.dbbbybb', '.dbybbbb', '..dbbbyb', '...dbbbb', '....dddd', '........',
    ],
  },
  torch: {
    colors: { r: '#e8553a', o: '#ff9d2e', y: '#ffe05a', d: '#3a2b20', h: '#9a6638', u: '#6d4526' },
    rows: [
      '........', '.......r', '......rr', '......ro', '.....roo', '.....roy', '....rooy', '....royy',
      '.....oyy', '......dd', '......hu', '......hu', '......hu', '......hu', '......hu', '........',
    ],
  },
  candy: {
    colors: { p: '#f27bb5', w: '#fffaf0', d: '#b8467e' },
    rows: [
      '........', '........', '........', '......dd', '....ddpp', 'pp.dpppw', 'pppdppww', 'dppdpwwp',
      '.ppdwwpp', 'dppdwppp', 'pppdpppw', 'pp.dppww', '....ddwp', '......dd', '........', '........',
    ],
  },
  gem: {
    colors: { a: '#5fe0e6', l: '#d6fcff', d: '#2aa5b0', k: '#17747f' },
    rows: [
      '........', '........', '...kkkkk', '..klllaa', '.kllaaaa', 'klaaadaa', 'kdddkddd', '.kaadaaa',
      '..kaadaa', '...kaada', '....kaad', '.....kad', '......kd', '.......k', '........', '........',
    ],
  },
  cookie: {
    colors: { c: '#dda562', d: '#a96a2b', k: '#5b3620' },
    rows: [
      '........', '.....ddd', '...ddccc', '..dccccc', '.dcckccc', '.dccccck', 'dccccccc', 'dckccccc',
      'dccccckc', 'dccckccc', 'dccccccc', '.dccccck', '.dckcccc', '..dccccc', '...ddccc', '.....ddd',
    ],
  },
  potion: {
    colors: { g: '#e3f5fb', p: '#c04fd0', l: '#efb0f7', k: '#a5764a', o: '#4d6f80' },
    rows: [
      '......kk', '......kk', '.....ooo', '......og', '......og', '......og', '.....ogg', '....oggg',
      '...opppp', '..oplppp', '..oplppp', '..oppplp', '..oppppp', '...opppp', '....oooo', '........',
    ],
  },
  cupcake: {
    colors: { c: '#ffd1e3', p: '#f59ac0', r: '#dc3f3f', w: '#e8b060', e: '#b97c30' },
    rows: [
      '.......r', '......rr', '......rr', '.....ccc', '....cccp', '...cpccc', '..cccccc', '.ccpcccc',
      '.cccccpc', '.ppppppp', '..wewewe', '..wewewe', '..wewewe', '...ewewe', '...ewewe', '........',
    ],
  },
  chest: {
    colors: { b: '#a8713a', l: '#c98f50', d: '#5f3a1a', y: '#ffd640', k: '#3a2b20' },
    rows: [
      '........', '........', 'dddddddd', 'dlllllll', 'dbbbbbbb', 'dbbbbbbb', 'ddddddyy', 'dlllllyk',
      'dbbbbbyy', 'dbbbbbbb', 'dbbbbbbb', 'dbbbbbbb', 'dbbbbbbb', 'dddddddd', '........', '........',
    ],
  },
};

/** 一列 8 個字的補上鏡射的右半邊。 */
export const fullRows = (rows) => rows.map((row) => (row.length === 8 ? row + [...row].reverse().join('') : row));

export function spriteUrl({ colors, rows }) {
  return paint(16, 16, (dot) => fullRows(rows).forEach((row, y) =>
    [...row].forEach((c, x) => c !== '.' && dot(x, y, colors[c]))));
}
