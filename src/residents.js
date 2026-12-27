import { pathTo } from './routes.js'
import { isDanger } from './dinos.js'
import { building, distance, grant, move, noise, sound, toast } from './survival.js'

// Each route starts on the pavement, visits a cache outside a shop or service
// building, then returns home. The delay before leaving varies by resident.
const residents = [
  {
    id: 'clerk',
    name: '直人',
    job: '夜勤の店員',
    base: 'store',
    line: '「いつもなら、もう新聞が届く頃なのに。空き缶を投げると、あいつら音の方へ走るんだ」',
    message: '裏口が破られた。誰か応答して！',
    note: '直人のポケベルは 0410。学校の放送で呼び出せる。',
    gift: { food: 2, lure: 2 },
    cache: 'battery',
    wait: 12,
    route: [
      [790, 719],
      [625, 719],
      [625, 499],
      [625, 719],
      [790, 719],
    ],
  },
  {
    id: 'tech',
    name: '環',
    job: '音響技師',
    base: 'lab',
    line: '「この声、明日の私だ。放送が始まる前に、学校で逆相の信号を送りたい。三つの波形、覚えられる？」',
    message: '受信機を止めなきゃ。',
    note: '環の逆相符号は 2217。三地点の波形を記録し、巻き戻した先で学校の放送設備を使う。',
    gift: { battery: 2 },
    cache: 'lure',
    wait: 48,
    route: [
      [1125, 279],
      [1295, 279],
      [1295, 499],
      [1295, 279],
      [1125, 279],
    ],
  },
  {
    id: 'nurse',
    name: '鈴',
    job: '看護師',
    base: 'hospital',
    line: '「救急車は動かない。でも歩ける人はいる。学校に救護所を作るわ。あなたも傷、見せて」',
    message: '担架を運ぶ手が足りない。助けてください！',
    note: '鈴の無線は 143.6 MHz。避難を知らせると応急処置を受けられる。',
    gift: { med: 2 },
    cache: 'water',
    wait: 24,
    route: [
      [1460, 499],
      [1630, 499],
      [1630, 719],
      [1630, 499],
      [1460, 499],
    ],
  },
  {
    id: 'officer',
    name: '新田',
    job: '駐在員',
    base: 'police',
    line: '「巡回中、東の森で電線が光るのを見た。森に電柱なんかないはずだ。危ないぞ、防護服を持っていけ」',
    message: 'こちら三枝中央。交番前の通りが危ない！',
    note: '新田の呼出符号は「三枝中央」。東の森の光が帰還の手掛かり。',
    gift: { armor: 1, board: 1 },
    cache: 'fuel',
    wait: 35,
    route: [
      [1120, 939],
      [1295, 939],
      [1295, 1159],
      [1295, 939],
      [1120, 939],
    ],
  },
]
const landmarks = ['school', 'lab', 'store', 'police', 'hospital', 'gas'].map(building)
const byId = (id) => residents.find((c) => c.id === id)

export function spawnResidents() {
  return residents.map(({ id, name, base, wait }) => {
    const home = building(base)
    return {
      id,
      name,
      x: home.x - 38,
      y: home.y + 18,
      state: 'wait',
      moving: false,
      facing: { x: 0, y: 1 },
      rescued: false,
      help: false,
      called: false,
      wait,
      index: 0,
      gathered: false,
      fear: 0,
      think: 0,
      stuck: 0,
      path: [],
    }
  })
}

function sense(s, n) {
  let nearest,
    radius = 96
  for (const d of s.dinos) {
    if (!isDanger(d)) continue
    const dist = distance(n, d)
    if (dist < radius) {
      radius = dist
      nearest = d
    }
  }
  if (!nearest) return
  const dx = n.x - nearest.x,
    dy = n.y - nearest.y
  if (n.fear <= 0) noise(s, n, 'scream', 85, 0.8)
  n.fear = 1.1
  n.detour = true
  n.escape = { x: dx / (radius || 1), y: radius ? dy / radius : 1 }
}

function walk(n, vector, speed, dt) {
  n.facing = vector
  const length = speed * dt
  n.moving = move(n, vector.x * length, vector.y * length)
  n.stuck = n.moving ? 0 : n.stuck + dt
  if (n.stuck > 0.25) {
    // Sidestep a wall encountered while fleeing or returning from a detour.
    n.moving = move(n, -vector.y * length, vector.x * length)
  }
}

export function updateResidents(s, dt) {
  for (const n of s.npcs) {
    if (n.rescued) continue
    const person = byId(n.id)
    const near = !s.player.room && distance(n, s.player) < 130
    n.think -= dt
    n.fear -= dt
    if (n.think <= 0) {
      sense(s, n)
      n.think = near ? 0.2 : 0.6
    }
    n.help = n.fear > 0 || s.time > person.wait + 20
    if (n.help && !n.called && !s.toast && !s.player.room) {
      n.called = true
      sound(s, 'radio')
      // A call queued indoors may arrive long after the resident left their post.
      const site = landmarks.find((b) => distance(b, n) < 110)
      toast(s, n.name + '「' + person.message + '」' + (site ? '　' + site.name + '付近' : ''))
    }
    if (n.fear > 0) {
      n.state = 'flee'
      walk(n, n.escape, 46, dt)
      continue
    }
    if (near && distance(n, s.player) < 28) {
      n.moving = false
      n.state = 'wait'
      continue
    }
    if (n.wait > 0) {
      n.wait -= dt
      n.state = 'wait'
      n.moving = false
      continue
    }
    // Residents who were left alone eventually seek shelter by themselves.
    const evacuating = s.time > 210 + person.wait
    const school = building('school')
    const route = person.route
    const home = building(person.base)
    n.state = evacuating ? 'evacuate' : 'search'
    const [x, y] = evacuating
      ? [school.x - 60 + residents.indexOf(person) * 40, school.y + 18]
      : route[n.index] || [home.x - 38, home.y + 18]
    if (n.detour || n.stuck > 0.5 || (evacuating && !n.evacuating)) {
      n.path = pathTo(n, x, y)
      n.stuck = 0
      n.detour = false
      n.evacuating = evacuating
    }
    while (n.path.length && distance(n, n.path.at(-1)) < 0.2) n.path.pop()
    if (n.path.length) {
      const point = n.path.at(-1)
      const dist = distance(n, point)
      walk(n, { x: (point.x - n.x) / dist, y: (point.y - n.y) / dist }, Math.min(dist / dt, 32), dt)
      continue
    }
    const d = Math.hypot(x - n.x, y - n.y)
    if (d < 3) {
      n.moving = false
      if (evacuating) {
        n.state = 'shelter'
      } else if (n.index === route.length) {
        n.index = 0
        n.wait = person.wait
      } else {
        if (n.index === 2) {
          n.gathered = true
          n.state = 'gather'
          n.wait = 4
        }
        n.index++
      }
    } else {
      walk(n, { x: (x - n.x) / d, y: (y - n.y) / d }, evacuating ? 34 : 19, dt)
    }
  }
}

export function talk(s, n) {
  const person = byId(n.id)
  s.dialog = {
    title: person.name + '　' + person.job,
    text: person.line,
    choices: [
      { label: '学校へ避難させる', action: 'save:' + n.id },
      { label: 'あとで戻る', action: 'close' },
    ],
  }
}

export function rescue(s, n, broadcast = false) {
  if (!n || n.rescued) return
  const person = byId(n.id)
  n.rescued = true
  n.state = 'safe'
  n.help = n.moving = false
  s.memory.records[n.id] = person.note
  if (!broadcast) {
    const gift = { ...person.gift }
    if (n.gathered) gift[person.cache] = 1
    if (n.id === 'nurse') s.player.hp = 100
    grant(s, gift)
  }
}
