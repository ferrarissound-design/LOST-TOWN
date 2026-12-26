// Hand-lettered stencil, laid out in quarter-cell pixels to preserve the chips at any scale.
const glyph = {
  L: [
    '1100000',
    '1100000',
    '1100000',
    '1100000',
    '1100000',
    '1100000',
    '1100000',
    '1100000',
    '1100000',
    '1111111',
    '1111111',
  ],
  O: [
    '0111110',
    '1111111',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1100011',
    '1111111',
    '0111110',
  ],
  S: [
    '0111110',
    '1111111',
    '1100011',
    '1100000',
    '1110000',
    '0111110',
    '0000111',
    '0000011',
    '1100011',
    '1111111',
    '0111110',
  ],
  T: [
    '1111111',
    '1111111',
    '0011100',
    '0011100',
    '0011100',
    '0011100',
    '0011100',
    '0011100',
    '0011100',
    '0011100',
    '0011100',
  ],
  W: [
    '110000011',
    '110000011',
    '110000011',
    '110000011',
    '110010011',
    '110111011',
    '110111011',
    '110111011',
    '111111111',
    '111101111',
    '011101110',
  ],
  N: [
    '1100011',
    '1110011',
    '1110011',
    '1111011',
    '1111011',
    '1101111',
    '1101111',
    '1100111',
    '1100111',
    '1100011',
    '1100011',
  ],
}

export function letter(canvas) {
  let seed = 72
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  canvas.width = 276
  canvas.height = 48
  const ctx = canvas.getContext('2d')
  let x = 0
  for (const ch of 'LOST TOWN') {
    if (ch === ' ') {
      x += 16
      continue
    }
    glyph[ch].forEach((row, j) =>
      [...row].forEach((bit, i) => {
        if (bit === '0') return
        ctx.fillStyle = '#6d7c7f'
        ctx.fillRect(x + i * 4, j * 4 + 2, 4, 4)
        ctx.fillStyle = j > 8 ? '#d8dbcf' : '#f3f2df'
        ctx.fillRect(x + i * 4, j * 4, 4, 4)
      }),
    )
    x += glyph[ch][0].length * 4 + 4
  }
  ctx.globalCompositeOperation = 'source-atop'
  for (let i = 0; i < 1350; i++) {
    ctx.fillStyle = rand() < 0.28 ? '#303740' : '#829099'
    ctx.globalAlpha = 0.15 + rand() * 0.75
    ctx.fillRect(
      Math.floor(rand() * canvas.width),
      Math.floor(rand() * 46),
      rand() < 0.1 ? 3 : 1,
      rand() < 0.08 ? 2 : 1,
    )
  }
}

export function storm(canvas, time) {
  const w = 580,
    h = Math.round((w * innerHeight) / innerWidth)
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w
    canvas.height = h
  }
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  const beat = time % 14
  if (beat < 0.09 || (beat > 0.19 && beat < 0.48)) {
    ctx.fillStyle = 'rgba(185,240,255,' + 0.15 * (1 - beat * 2) + ')'
    ctx.fillRect(0, 0, w, h)
  }
  for (let i = 0; i < h * 0.55; i++) {
    const speed = 60 + (i % 7) * 20
    const x = ((i * 157.39 - ((time * speed * 0.22) % w) + w) % w) | 0
    const y = ((i * 173.78 + time * speed) % h) | 0
    ctx.fillStyle = x < w * 0.4 ? '#88bad422' : '#9ae0ff45'
    ctx.fillRect(x, y, 1, 3)
    if (i % 3 === 0) ctx.fillRect(x - 1, y + 3, 1, 3)
  }
}
