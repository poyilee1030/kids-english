// 寫字母:照筆順描。座標:頂線 15、中線 50、底線 95,寬 0–100。
// 每個字母是一串 SVG path,一條就是一筆,方向就是下筆的方向。

const BOWL = 'M70 58 C58 42 26 46 26 73 C26 100 60 102 70 84'; // a d g q 的圓
export const GLYPHS = {
  A: ['M50 15 L20 95', 'M50 15 L80 95', 'M31 65 L69 65'],
  B: ['M28 15 V95', 'M28 15 H48 C76 15 76 53 48 53 H28', 'M28 53 H50 C82 53 82 95 50 95 H28'],
  C: ['M78 32 C62 8 22 10 22 55 C22 100 62 102 78 78'],
  D: ['M28 15 V95', 'M28 15 H42 C88 15 88 95 42 95 H28'],
  E: ['M30 15 V95', 'M30 15 H74', 'M30 55 H66', 'M30 95 H74'],
  F: ['M32 15 V95', 'M32 15 H76', 'M32 55 H66'],
  G: ['M78 32 C62 8 22 10 22 55 C22 104 78 104 78 60 H54'],
  H: ['M25 15 V95', 'M75 15 V95', 'M25 55 H75'],
  I: ['M50 15 V95', 'M34 15 H66', 'M34 95 H66'],
  J: ['M62 15 V72 C62 102 26 102 26 74', 'M44 15 H80'],
  K: ['M28 15 V95', 'M74 15 L28 58', 'M42 45 L76 95'],
  L: ['M30 15 V95 H74'],
  M: ['M20 15 V95', 'M20 15 L50 70 L80 15', 'M80 15 V95'],
  N: ['M24 15 V95', 'M24 15 L76 95', 'M76 15 V95'],
  O: ['M50 15 C8 15 8 95 50 95 C92 95 92 15 50 15'],
  P: ['M30 15 V95', 'M30 15 H50 C82 15 82 57 50 57 H30'],
  Q: ['M50 15 C8 15 8 95 50 95 C92 95 92 15 50 15', 'M56 72 L80 100'],
  R: ['M30 15 V95', 'M30 15 H50 C82 15 82 57 50 57 H30', 'M48 57 L78 95'],
  S: ['M74 30 C66 8 26 10 28 34 C30 56 74 52 74 75 C74 100 30 102 24 78'],
  T: ['M50 15 V95', 'M20 15 H80'],
  U: ['M24 15 V65 C24 105 76 105 76 65 V15'],
  V: ['M20 15 L50 95 L80 15'],
  W: ['M12 15 L32 95 L50 35 L68 95 L88 15'],
  X: ['M24 15 L76 95', 'M76 15 L24 95'],
  Y: ['M22 15 L50 55', 'M78 15 L50 55 V95'],
  Z: ['M24 15 H76 L24 95 H76'],
  a: [BOWL, 'M70 50 V95'],
  b: ['M30 15 V95', 'M30 62 C42 44 74 46 74 73 C74 100 42 102 30 84'],
  c: ['M70 60 C58 42 26 46 26 73 C26 100 58 102 70 86'],
  d: [BOWL, 'M70 15 V95'],
  e: ['M28 72 H72 C72 42 28 42 28 73 C28 102 62 102 72 86'],
  f: ['M68 24 C60 8 44 14 44 32 V95', 'M28 50 H62'],
  g: [BOWL, 'M70 50 V104 C70 126 38 126 30 112'],
  h: ['M30 15 V95', 'M30 66 C40 44 70 44 70 68 V95'],
  i: ['M50 50 V95', 'M50 28 l0 1'],
  j: ['M56 50 V104 C56 124 36 124 30 112', 'M56 28 l0 1'],
  k: ['M32 15 V95', 'M66 50 L32 76', 'M44 67 L70 95'],
  l: ['M50 15 V95'],
  m: ['M18 50 V95', 'M18 64 C24 46 50 44 50 66 V95', 'M50 64 C56 46 82 44 82 66 V95'],
  n: ['M30 50 V95', 'M30 66 C40 44 70 44 70 68 V95'],
  o: ['M50 50 C18 50 18 95 50 95 C82 95 82 50 50 50'],
  p: ['M30 50 V121', 'M30 62 C42 44 74 46 74 73 C74 100 42 102 30 84'],
  q: [BOWL, 'M70 50 V121'],
  r: ['M36 50 V95', 'M36 68 C42 52 54 46 68 52'],
  s: ['M68 60 C60 44 32 48 34 62 C36 76 68 70 68 83 C68 100 36 100 30 86'],
  t: ['M48 25 V80 C48 96 62 98 70 90', 'M30 50 H68'],
  u: ['M28 50 V76 C28 102 70 100 70 74', 'M70 50 V95'],
  v: ['M26 50 L50 95 L74 50'],
  w: ['M14 50 L32 95 L50 58 L68 95 L86 50'],
  x: ['M28 50 L72 95', 'M72 50 L28 95'],
  y: ['M26 50 L50 92', 'M74 50 L38 121'],
  z: ['M28 50 H72 L28 95 H72'],
};

const TOLERANCE = 13; // 離線多遠還算描到(字高是 80)
const FREE_TOLERANCE = 17; // 沒有線可以描的時候放寬一點
const MIN_MOVE = 2; // 比這還小的移動當成手抖,不拿來判斷方向
const STUCK_MS = 7000; // 停這麼久沒進展就給提示
const PEEK_MS = 3000; // 憑記憶寫之前,範例出現多久

/**
 * 一筆的描寫進度。points 是沿著筆畫、每隔 1 單位的點,at 是已經寫到第幾點。
 * 手指要先回到寫到的地方,而且順著筆畫的方向移動,進度才會往前。
 */
export function createTracer(points, tolerance = TOLERANCE, at = 0) {
  const ahead = tolerance + 1; // 一次最多往前看多遠:不能抄近路跳到終點
  const end = points.length - 1;
  const isDot = end <= tolerance; // i、j 的點沒有方向
  let last = null;
  let caughtUp = false; // 這次下筆後,手指到過寫到的地方了沒
  const near = (i, [x, y]) => Math.hypot(points[i][0] - x, points[i][1] - y) <= tolerance;
  const along = (i, [dx, dy]) => dx * (points[i][0] - points[i - 1][0]) + dy * (points[i][1] - points[i - 1][1]) > 0;
  /** direction 是手指移動的方向;剛下筆還沒有方向時是 null。 */
  const touch = (point, direction) => {
    caughtUp ||= near(at, point);
    if (!caughtUp) return;
    for (let i = Math.min(at + ahead, end); i > at; i--) {
      if (near(i, point) && (isDot || !direction || along(i, direction))) {
        at = i;
        return;
      }
    }
  };
  return {
    get at() { return at; },
    get done() { return at === end; },
    /** 手指移到 point;動得快時,把中間補起來。 */
    move(point) {
      if (!last) {
        last = point;
        touch(point, null);
        return;
      }
      const [dx, dy] = [point[0] - last[0], point[1] - last[1]];
      const distance = Math.hypot(dx, dy);
      if (distance < MIN_MOVE) return;
      const steps = Math.ceil(distance / 4);
      for (let s = 1; s <= steps; s++) touch([last[0] + (dx * s) / steps, last[1] + (dy * s) / steps], [dx, dy]);
      last = point;
    },
    /** 手離開:進度保留,下次可以接著寫。 */
    lift() {
      last = null;
      caughtUp = false;
    },
  };
}

function svg(tag, attributes) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

export function pointsAlong(path) {
  const length = path.getTotalLength();
  const n = Math.max(1, Math.round(length));
  return Array.from({ length: n + 1 }, (_, i) => {
    const { x, y } = path.getPointAtLength((length * i) / n);
    return [x, y];
  });
}

/** 右上角的小範例。 */
export function drawSample(sample, char, color) {
  sample.replaceChildren(...GLYPHS[char].map((d) => svg('path', { d, stroke: color })));
}

/**
 * 在 board(SVG)上寫一個字母;全部寫完呼叫 onDone。
 * stage 是 1–5(見 game.js 的 writeStage),要顯示哪些幫助由 CSS 依 data-stage 決定。
 * 回傳 { stop, peek }:peek 讓第 5 階段的範例再出現一次。
 */
export function writeOn(board, sample, char, { color, stage, onDone }) {
  const free = stage >= 4; // 紙上沒有起點:從哪裡下筆,字就從哪裡開始
  const strokes = GLYPHS[char];
  const lines = [['top', 15], ['middle', 50], ['base', 95]].map(([name, y]) =>
    svg('line', { class: `line ${name}`, x1: -100, x2: 200, y1: y, y2: y }));
  const inks = strokes.map((d) => svg('path', { d, class: 'ink', stroke: color, visibility: 'hidden' }));
  const guide = svg('path', { class: 'guide' });
  const hint = svg('circle', { class: 'hint', r: 5 });
  const start = svg('g', { class: 'start' });
  const number = svg('text', { y: 3.6 });
  start.append(svg('circle', { r: 7 }), number);
  const glyph = svg('g', { class: 'glyph' });
  glyph.append(
    ...strokes.map((d) => svg('path', { d, class: 'ghost' })),
    ...strokes.map((d) => svg('path', { d, class: 'dots' })),
    ...inks, guide, hint, start,
  );
  const trail = svg('polyline', { class: 'trail' }); // 手指真正走過的地方
  board.replaceChildren(...lines, trail, glyph);
  drawSample(sample, char, color);

  let stroke = -1;
  let points;
  let tracer;
  let pointer = null;
  let touchedAt = 0; // 這次下筆之前寫到哪裡
  let frame = 0;
  let offset = [0, 0];
  let misses = 0;
  let progressAt = performance.now();
  let trailPoints = [];
  let peekTimer;

  /** 叫出(或收起)提示;還沒寫第一筆的話,字先擺回格線中間。 */
  function assist(on) {
    if (on && stroke === 0 && tracer.at === 0) {
      offset = [0, 0];
      glyph.removeAttribute('transform');
    }
    board.classList.toggle('assist', on);
  }

  const trace = (at) => createTracer(points, free ? FREE_TOLERANCE : TOLERANCE, at);

  function paint() {
    const ink = inks[stroke];
    ink.setAttribute('visibility', tracer.at > 0 ? 'visible' : 'hidden');
    ink.setAttribute('stroke-dasharray', tracer.done ? 'none' : `${tracer.at} 999`);
    start.setAttribute('transform', `translate(${points[tracer.at].join(' ')})`);
  }

  function clearTrail() {
    trailPoints = [];
    trail.setAttribute('points', '');
  }

  function nextStroke() {
    stroke++;
    pointer = null; // 每一筆都要重新下筆,上一筆剩下的移動不算
    misses = 0;
    progressAt = performance.now();
    assist(false);
    clearTrail();
    if (stroke === strokes.length) {
      stop();
      [guide, hint, start].forEach((n) => n.remove());
      board.classList.add('written');
      onDone();
      return;
    }
    points = pointsAlong(inks[stroke]);
    tracer = trace(0);
    guide.setAttribute('d', strokes[stroke]);
    number.textContent = stroke + 1;
    board.dataset.stroke = stroke;
    paint();
  }

  const toBoard = (x, y) => {
    const p = new DOMPoint(x, y).matrixTransform(board.getScreenCTM().inverse());
    return [p.x, p.y];
  };

  /** 沒有起點可看時,把整個字移到下筆的地方;左右不能超出紙,上下要在格線附近。 */
  function placeAt([x, y]) {
    const { left, right } = board.getBoundingClientRect();
    const box = glyph.getBBox();
    const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
    offset = [
      clamp(x - points[0][0], toBoard(left, 0)[0] + 8 - box.x, toBoard(right, 0)[0] - 8 - box.x - box.width),
      clamp(y - points[0][1], -10, 10),
    ];
    glyph.setAttribute('transform', `translate(${offset.join(' ')})`);
  }

  function follow(e) {
    // 快速移動時瀏覽器會把好幾點併成一次,拆開才跟得上。
    const moves = e.getCoalescedEvents?.() ?? [];
    for (const { clientX, clientY } of moves.length ? moves : [e]) {
      const [x, y] = toBoard(clientX, clientY);
      trailPoints.push(`${x},${y}`);
      const at = tracer.at;
      tracer.move([x - offset[0], y - offset[1]]);
      if (tracer.at > at) progressAt = performance.now();
      paint();
      if (tracer.done) {
        nextStroke();
        return;
      }
    }
    trail.setAttribute('points', trailPoints.join(' '));
  }

  board.onpointerdown = (e) => {
    e.preventDefault();
    // 一次只認一根手指;但 Apple Pencil 優先,手掌先碰到也沒關係。
    if (pointer !== null) {
      if (e.pointerType !== 'pen') return;
      tracer = trace(touchedAt); // 手掌畫到的不算
      paint();
    }
    pointer = e.pointerId;
    touchedAt = tracer.at;
    board.setPointerCapture(pointer);
    tracer.lift();
    clearTrail();
    if (free && stroke === 0 && tracer.at === 0 && !board.classList.contains('assist')) placeAt(toBoard(e.clientX, e.clientY));
    follow(e);
  };
  board.onpointermove = (e) => e.pointerId === pointer && follow(e);
  board.onpointerup = board.onpointercancel = (e) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    tracer.lift();
    clearTrail();
    // 沒有線可描時,下筆就會往前一點點;走不到一半就算沒寫好,重寫這一筆。
    if (stage >= 3 && tracer.at < (points.length - 1) / 2 && !board.classList.contains('assist')) {
      misses++;
      tracer = trace(0);
      paint();
      if (misses >= 2) assist(true);
    }
  };

  /** 每一格畫面:移動示範的圓點,並檢查是不是卡住了。 */
  function animate(now) {
    const part = Math.min(1, ((now % 2200) / 2200) * 1.25);
    const [x, y] = points[Math.round(tracer.at + (points.length - 1 - tracer.at) * part)];
    hint.setAttribute('cx', x);
    hint.setAttribute('cy', y);
    hint.setAttribute('visibility', pointer === null ? 'visible' : 'hidden');
    if (pointer === null && performance.now() - progressAt > STUCK_MS && !board.classList.contains('assist')) assist(true);
    frame = requestAnimationFrame(animate);
  }

  function peek() {
    clearTimeout(peekTimer);
    sample.classList.add('peek');
    progressAt = performance.now();
    peekTimer = setTimeout(() => sample.classList.remove('peek'), PEEK_MS);
  }

  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(peekTimer);
    sample.classList.remove('peek');
    board.onpointerdown = board.onpointermove = board.onpointerup = board.onpointercancel = null;
  }

  board.classList.remove('written');
  board.dataset.stage = sample.dataset.stage = stage;
  nextStroke();
  peek();
  frame = requestAnimationFrame(animate);
  return { stop, peek };
}
