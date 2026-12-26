// All actors anchor at the centre of their footprint.
function blit(ctx, rows, colors, x, y) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const color = colors[row[i]]
      if (color) {
        ctx.fillStyle = color
        ctx.fillRect(x + i, y + j, 1, 1)
      }
    }
  })
}
function shadow(c, x, y, w, h) {
  c.fillStyle = '#03081499'
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  c.fill()
}
const front = [
  '   ######   ',
  '  #hhhHHh#  ',
  ' #hhHHHHhh# ',
  ' #hhhhhhhd# ',
  ' #hdhffhfd# ',
  ' #df#ff#fs# ',
  '  #sffffs#  ',
  '   #ssss#   ',
  '  #LLmmLL#  ',
  ' #LmddddmL# ',
  ' #m#LLmL#m# ',
  '#Lm#mLmL#dm#',
  '#md#mmmL#dm#',
  '#fd#mmmm#df#',
  ' ##mLLLmm## ',
  '  #mmmmmd#  ',
  '  #ddddd##  ',
]
const back = [
  '   ######   ',
  '  #hhhHHh#  ',
  ' #hhHHHHhh# ',
  ' #hhhhhhhd# ',
  ' #hdhhhhdd# ',
  ' #dhhhhddd# ',
  '  #dhddd##  ',
  '   ######   ',
  '  #LLLLLL#  ',
  ' #LmLmmLmL# ',
  ' #m######m# ',
  '#Lm#HHhh#dm#',
  '#md#dhhd#dm#',
  '#fd#HHHh#df#',
  ' ###dhhd### ',
  '  #######d# ',
  '  #mmmmm##  ',
]
const side = [
  '   ######   ',
  '  #hhHHhh#  ',
  ' #hhHHHHhh# ',
  ' #hhhhhhdd# ',
  ' #dhhhdfsf# ',
  ' #ddhdfsf## ',
  '  #dddsfff# ',
  '   ####ss#  ',
  '  #LLLLmm#  ',
  ' #mmLLLmd#  ',
  '####mLLm#L# ',
  '#Hh#mLLm#m# ',
  '#dh#mmmm#dd#',
  '#Hh#dmmmd#f#',
  '#dh##ffs#d# ',
  ' ##mm##md#  ',
  '  #ddddd##  ',
]
const coats = [
  ['#ffeb89', '#ffb629', '#ad5626'],
  ['#fffafa', '#9addeb', '#466d8e'],
  ['#ffb395', '#f15a58', '#76324d'],
  ['#96f4ba', '#4aaf99', '#30586d'],
  ['#d7bdff', '#9080ba', '#514573'],
]
export function human(c, p, t, index = 0) {
  if (p.driving) return
  c.save()
  c.translate(Math.round(p.x), Math.round(p.y))
  shadow(c, 0, 0, 9, 3)
  if (p.hidden) c.globalAlpha = 0.4
  const { x, y } = p.facing || { x: 0, y: 1 }
  if (x < 0) c.scale(-1, 1)
  const [L, m, d] = coats[index % coats.length]
  const color = { L, m, d, '#': '#070f1c', H: '#775445', h: '#432f31', f: '#ffdfaa', s: '#d58461' }
  const stride = p.moving ? Math.round(Math.sin(t * (p.running ? 21 : 13)) * 2) : 0
  for (let i = -1; i <= 1; i += 2) {
    const kick = Math.abs(x) > 0.6 ? stride * i : 0
    const lift = Math.max(0, stride * i)
    c.fillStyle = color['#']
    c.fillRect(i * 2 - 2 + kick, -9 - lift, 4, 9)
    c.fillStyle = '#39536b'
    c.fillRect(i * 2 - 1 + kick, -8 - lift, 2, 5)
    c.fillStyle = '#b58456'
    c.fillRect(i * 2 - 1 + kick, -2 - lift, 3, 1)
  }
  if (p.crouch || p.hidden) c.scale(1, 0.74)
  if (Math.abs(stride) === 2) c.translate(0, -1)
  blit(c, Math.abs(x) > 0.6 ? side : y < 0 ? back : front, color, -6, -24)
  if (p.light && !p.hidden && y >= 0) {
    c.fillStyle = '#16232e'
    c.fillRect(4, -13, 5, 4)
    c.fillStyle = '#fff7c8'
    c.fillRect(8, -12, 2, 2)
  }
  c.restore()
}

export function vehicle(c, car, active) {
  c.save()
  c.translate(Math.round(car.x), Math.round(car.y))
  if (car.facing.x < 0) c.scale(-1, 1)
  const r = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const black = '#08111d',
    metal = '#aac3c2',
    white = '#e1e9d6',
    base = '#597386',
    red = '#ff5235'
  const side = Math.abs(car.facing.x) > 0.55
  const w = side ? 23 : 14
  shadow(c, 0, 3, w + 3, 7)
  for (const i of [-1, 1]) {
    const dx = (w - 7) * i
    r(dx - 4, -3, 8, 9, black)
    if (side) r(dx - 2, -1, 4, 5, base)
  }
  r(-w - 1, -11, w * 2 + 2, 13, black)
  r(-w, -13, w * 2, 11, base)
  r(-w, -10, w * 2, 5, metal)
  r(-w, -13, w * 2, 4, white)
  r(-w + 4, -19, w * 2 - 10, 7, black)
  r(-w + 6, -22, w * 2 - 14, 4, metal)
  r(-w + 7, -23, w * 2 - 16, 3, white)
  r(-w + 5, -19, w * 2 - 12, 6, '#1b374a')
  r(-w + 6, -19, w * 2 - 14, 2, '#376679')
  if (side) {
    r(-4, -20, 2, 8, black)
    r(8, -20, 2, 8, metal)
    r(-4, -9, 1, 7, base)
    r(-2, -8, 4, 1, black)
    r(-w, -9, 4, 3, red)
    r(w - 4, -9, 4, 3, active ? '#fff6a7' : metal)
  } else {
    r(-12, -9, 24, 6, black)
    r(-4, -6, 8, 4, white)
    for (const x of [-12, 6]) r(x, -9, 6, 3, car.facing.y < 0 ? red : '#fff6cd')
  }
  r(-w, 0, w * 2, 1, base)
  c.restore()
}

export function crate(c, x, y, radio = false) {
  const colors = {
    '#': '#0d1724',
    a: '#d38c43',
    b: '#855032',
    l: '#ffe594',
    s: '#616b7c',
    k: '#dcebe1',
    g: '#6bf8d7',
  }
  shadow(c, x, y, 11, 3)
  blit(
    c,
    radio
      ? [
          '             s ',
          '            s  ',
          '           s   ',
          ' ############# ',
          '#kkkkkkkkkkkkk#',
          '#s###########s#',
          '#s#sssss#ggg#s#',
          '#s######s###ss#',
          '#s#sssss#k#k#s#',
          '#s###########s#',
          ' ############# ',
        ]
      : [
          '  ############ ',
          ' #llaallaaall# ',
          '#aaaaaaaaaaaaa#',
          '#bbb#lllll#bbb#',
          '#bbb#kkkkk#bbb#',
          '#aaaaaaaaaaaaa#',
          '#bbaabbbbbbaab#',
          '#bbbaabbbaabbb#',
          '#bbbbbaaaabbbb#',
          '#bbbbbbbbbbbbb#',
          ' ############# ',
        ],
    colors,
    x - 7,
    y - 11,
  )
}
export function barricade(c, b) {
  c.save()
  c.translate(Math.round(b.x), Math.round(b.y))
  shadow(c, 0, 0, 17, 4)
  for (const x of [-11, 8]) {
    c.fillStyle = '#432826'
    c.fillRect(x, -16, 4, 17)
    c.fillStyle = '#c2874e'
    c.fillRect(x, -16, 2, 17)
  }
  for (let i = 0; i < Math.ceil(b.hp); i++) {
    c.fillStyle = '#55382d'
    c.fillRect(-15, -6 - i * 5, 30, 5)
    c.fillStyle = '#d59b4e'
    c.fillRect(-15, -6 - i * 5, 30, 3)
    c.fillStyle = '#171719'
    for (const x of [-10, 9]) c.fillRect(x, -5 - i * 5, 1, 1)
  }
  c.restore()
}

// The corded intercom uses a red handset. At home the tape deck is visible.
export function telephone(c, point, lab, lit) {
  const { x, y } = point
  const colors = {
    '#': '#091928',
    d: '#5a6677',
    b: '#78878a',
    k: '#bbbbb2',
    l: '#fffceb',
    h: lab ? '#aa3835' : '#dfdace',
    f: lab ? '#ff7864' : '#fffde4',
    r: lit ? '#ff502d' : '#632523',
    g: '#7fd8ae',
  }
  blit(
    c,
    [
      '  #################  ',
      ' #hffhh###########d# ',
      ' #ffhhh#kkkkkkkkkkd# ',
      ' #ffhhh#k########kd# ',
      ' #hhhhh#k#gggg#rrkd# ',
      ' ##hhd##k########kd# ',
      '  #fhd#bkkkkkkkkkkd# ',
      '  #fhd#bkddkddkddkd# ',
      '  #fhd#bkkkkkkkkkkd# ',
      ' ##hhd#bkddkddkddkd# ',
      ' #fhhhh#kkkkkkkkkkd# ',
      ' #ffhhh#kddkddkddkd# ',
      ' #hhhhh#kkkkkkkkkkd# ',
      ' ##ddd##bbbbbbbbbbd# ',
      '  #################  ',
    ],
    colors,
    x - 10,
    y - 28,
  )
  if (!lab)
    blit(
      c,
      [
        ' ######### ',
        '#kkkkkkkkk#',
        '#k#######k#',
        '#k#l###l#k#',
        '#k#######k#',
        '#kkkkkkkkk#',
        '#krrkdkkdk#',
        '#bbbbbbbbb#',
        ' ######### ',
      ],
      colors,
      x - 19,
      y - 23,
    )
  blit(
    c,
    ['#      ##', '##    #  ', '  #   #  ', ' #   #   ', '  # #    ', '   #     '],
    colors,
    x - 6,
    y - 14,
  )
}

export function emptyCan(c, x, y, spin) {
  if (!spin) shadow(c, x, y, 4, 1)
  c.save()
  c.translate(x, y)
  if (spin) c.rotate(spin)
  blit(
    c,
    [' ####### ', '#lhaaahl#', '#lhllahl#', '#lhaadhl#', ' ####### '],
    { '#': '#182236', a: '#dd4424', h: '#e9bd7e', d: '#6a272d', l: '#fff8c7' },
    -4,
    -5,
  )
  c.restore()
}
