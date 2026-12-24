/** 地面方塊:上面三格草、下面泥土。固定亂數種子,每次長得一樣。 */
export function groundUrl() {
  const colors = { g: '#6abf4b', G: '#5aad3d', h: '#7ccc5a', d: '#94673d', D: '#7f5531', e: '#a5764a' };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 16;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const grass = y < 3 || (y === 3 && x % 3 !== 1) || (y === 4 && x % 5 === 0);
      ctx.fillStyle = colors[pick(grass ? 'ggGh' : 'dddDe')];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas.toDataURL();
}
