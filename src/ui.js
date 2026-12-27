import { clock, items, objective, prompt, endings } from './game.js'
import { minutes, remaining, SHORT } from './loop.js'
import { warning } from './tape.js'
import { names } from './dinos.js'
import { map } from './map.js'
import { buildings } from './world.js'
export const $ = (id) => document.getElementById(id)
const paths = {
  sound:
    'M2 9H6V7H9V5H12V19H9V17H6V15H2Z M15 8H17V10H19V14H17V16H15V14H17V10H15Z M18 5H20V7H22V17H20V19H18V17H20V7H18Z',
  mute: 'M2 9H6V7H9V5H12V19H9V17H6V15H2Z M15 8H17V10H19V8H21V10H19V14H21V16H19V14H17V16H15V14H17V10H15Z',
  full: 'M2 3H10V6H5V10H2Z M14 3H22V10H19V6H14Z M2 14H5V18H10V21H2Z M19 14H22V21H14V18H19Z',
  bag: 'M8 2H16V5H19V7H21V21H3V7H5V5H8Z M10 4V6H14V4Z M6 12V18H8V14H16V18H18V12Z',
  map: 'M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22Z M5 7V18L8 17V6Z M10 6V17L14 19V8Z M16 8V19L19 17V6Z',
  pause: 'M5 4H10V20H5Z M14 4H19V20H14Z',
  light: 'M6 2H18V6L15 10V22H9V10L6 6Z M8 4V6H16V4Z M11 12V15H13V12Z',
  hp: 'M2 5H4V3H10V5H14V3H20V5H22V13H20V15H18V17H16V19H14V21H10V19H8V17H6V15H4V13H2Z',
  stamina: 'M12 1H20L14 10H21L6 24L10 14H3Z',
  hunger: 'M3 12L10 4H14L21 12V19H3Z M9 14V19H15V14Z',
  battery: 'M1 6H21V9H23V15H21V18H1Z M4 9V15H18V9Z',
  close: 'M5 3L12 10L19 3L21 5L14 12L21 19L19 21L12 14L5 21L3 19L10 12L3 5Z',
}
const icon = (id) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${paths[id]}"/></svg>`
const control = (action, title, id = action) =>
  `<button data-action="${action}" aria-label="${title}" title="${title}">${icon(id)}</button>`
const bars = {
  hp: ['体力', '#ff7966'],
  stamina: ['スタミナ', '#7ae6cd'],
  hunger: ['満腹度', '#ffce68'],
  battery: ['電池', '#b0cbec'],
}
export function initHUD() {
  $('meters').innerHTML = Object.entries(bars)
    .map(
      ([key, [label, color]]) =>
        `<div style="color:${color}" title="${label}">${icon(key)}<span><i id="${key}"></i></span></div>`,
    )
    .join('')
  $('tools').innerHTML =
    control('light', '懐中電灯 (F)') +
    control('bag', '持ち物 (I)') +
    control('map', '地図 (M)') +
    control('pause', 'メニュー (Esc)')
}
export function quick(settings) {
  $('quick').innerHTML =
    control('sound', settings.sound ? '消音' : '音を出す', settings.sound ? 'sound' : 'mute') +
    (document.fullscreenEnabled ? control('full', '全画面の切り替え') : '')
}
export const escapeText = (t) =>
  String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const button = (action, label) =>
  `<button data-action="${escapeText(action).replaceAll('"', '&quot;')}">${escapeText(label)}</button>`
const pair = (key, txt) => `<div><b>${key}</b><span>${txt}</span></div>`
const pad = (num) => ('0' + num).slice(-2)
function change(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value
}
function locationLabel(s) {
  const place = buildings.find((b) => b.id === s.player.room)?.name
  return '第' + s.memory.loop + '周　' + minutes(clock(s)) + '　' + (place || '三枝市')
}
export function showSave(s) {
  document.querySelector('#menu [data-action=load]').disabled = !s
  change('saved', s ? locationLabel(s) : '')
}
export function hud(s, threat) {
  const p = s.player
  for (const key in bars) $(key).style.width = Math.ceil(p[key]) + '%'
  change('clock', locationLabel(s))
  change('goal', objective(s))
  change(
    'status',
    [
      threat,
      p.driving
        ? '燃料 ' + Math.ceil(s.cars[p.car].fuel) + '%'
        : p.hidden
          ? '潜伏中'
          : p.crouch
            ? 'しゃがみ'
            : p.wind
              ? '息切れ'
              : '',
      p.armor ? '防護 ' + p.armor : '',
    ]
      .filter(Boolean)
      .join('　'),
  )
  const action = prompt(s)
  $('touch').querySelector('[data-action="interact"]').classList.toggle('ready', !!action)
  change('prompt', action)
  $('tools').firstChild.classList.toggle('active', p.light)
  $('touch').lastElementChild.classList.toggle('active', p.crouch)
}
const guide = `<div class="instructions">
  ${pair('移動', 'WASD・方向キー ／ 左スティック')}
  ${pair('調べる', 'E ／ 調べる　建物・物資・会話・車・茂み')}
  ${pair('走る・屈む', 'Shift 長押し・C で切替 ／ 右下のボタン')}
  ${pair('持ち物・地図', 'I・M ／ 右上のバッグ・地図')}
  ${pair('ライト・中断', 'F・Esc ／ 右上のライト・一時停止')}
  </div>
  <p>黄色の矢印を追って三つの波形を集めよう。緑や赤の印は生存者。話しかけて学校へ避難させよう。</p>
  <p>走る音や車の音は恐竜を呼ぶ。屈んで近づき、茂みや室内に隠れよう。空き缶を投げて陽動し、角材で道を塞げる。出口は下に歩いても出られる。電池はコンビニで入手し、持ち物から使う。</p>
  <p>街の寿命は一日（標準30分・短縮12分）。最初の周回は自宅前で90秒間、襲われずに操作を試せる。中断メニューでセーブや時間の巻き戻しができる。調査記録と連絡先は周回を越えて残る。</p>`

const observations = {
  rex: '近づくと地面が揺れる。大きく顎を開く瞬間に走って間合いを外す。',
  raptor: '仲間と挟み撃ちにする。逃げ道を確保してから空き缶で群れを誘導しよう。',
  trike: '普段は温厚。すぐそばで走ったり、車の音を立てたりすると突進する。',
  brachio: '長い首が目印の草食恐竜。車の音に驚いて遠ざかる。',
  ptera: '翼竜は壁を越えて追ってくる。建物の中へ逃げ込もう。',
  compy: '小さな体で集団行動する。大型の捕食者から逃げる習性がある。',
}
const volume = (label, id, n) =>
  `<label class="mix">${label}<input type="range" aria-label="${label}" data-volume="${id}" min="0" max="100" value="${Number(n)}"><output>${Number(n)}%</output></label>`
export function panel(page, s, settings) {
  const on = (a) => (a ? 'オン' : 'オフ')
  switch (page) {
    case 'help':
      return ['遊び方', guide]
    case 'settings':
      return [
        '設定',
        button('duration', '次の周回　' + (settings.duration === SHORT ? '12分（短縮）' : '30分（標準）')) +
          button('sound', 'サウンド　' + on(settings.sound)) +
          volume('効果音', 'effects', settings.effects) +
          volume('環境音', 'environment', settings.environment) +
          button('crt', 'CRT フィルター　' + on(settings.crt)) +
          button('shake', '画面の揺れ　' + on(settings.shake)) +
          (document.fullscreenEnabled ? button('full', '全画面の切り替え') : ''),
      ]
    case 'conflict':
      return [
        'セーブが更新されました',
        '<p>別のタブの進行を保護するため、このタブでは保存できません。読み込みやタイトルへの移動で、このタブの未保存の進行は失われます。</p>' +
          button('back', '戻る') +
          button('load', '最新のセーブを読み込む') +
          button('discard', '保存せずにタイトルへ'),
      ]
    case 'discard':
      return [
        '保存できません',
        '<p>今回の進行状況を保存せずにタイトルへ戻りますか？</p>' +
          button('back', 'やめる') +
          button('discard', '保存せずに戻る'),
      ]
    case 'overwrite':
      return [
        '最初から始めますか？',
        '<p>セーブは一つです。新しい街を始めると、前の記録を上書きします。</p>' +
          button('start', '始める') +
          button('back', 'やめる'),
      ]
    case 'pause':
      return [
        '一時停止　残り ' + minutes(remaining(s)),
        '<p id="saveConflict" class="objective" hidden>別のタブでセーブが更新されました。このタブでは保存を停止しています。</p>' +
          button('back', 'ゲームに戻る') +
          button('records', '調査記録') +
          button('save', 'セーブ') +
          button('rewind', '時間を巻き戻す') +
          button('help', '遊び方') +
          button('settings', '設定') +
          button('return', 'セーブしてタイトルへ'),
      ]
    case 'map':
      return ['三枝市　市街図', map(s) + '<p class="objective">' + escapeText(objective(s)) + '</p>']
    case 'bag': {
      const list = Object.entries(s.inventory).filter(([, n]) => n > 0)
      return [
        '持ち物',
        `<div class="summary">${Object.entries(bars)
          .map(([k, [l]]) => l + ' ' + Math.ceil(s.player[k]))
          .join('　')}</div>` +
          (list.length
            ? list
                .map(
                  ([k, n]) =>
                    `<button class="item" data-action="use:${k}"><b>${items[k].name} × ${Number(n)}</b><span>${items[k].desc}</span></button>`,
                )
                .join('')
            : '<p>何も持っていない。</p>'),
      ]
    }
    case 'records': {
      const notes = Object.values(s.memory.records)
      const ends = Object.entries(endings).map(([key, value]) =>
        s.memory.endings.includes(key) ? value.title : '？？？',
      )
      return [
        '調査記録',
        `<div class="summary">第${s.memory.loop}周　波形 ${s.anomalies.filter((a) => a.scanned).length}/3　避難 ${s.npcs.filter((n) => n.rescued).length}/4</div>` +
          (notes.length
            ? notes.map((n) => '<p>' + escapeText(n) + '</p>').join('')
            : '<p>まだ記録はない。公園の光を調べよう。</p>') +
          '<h3>生き物の記録　' +
          Object.keys(s.memory.sightings).length +
          ' / 6</h3>' +
          Object.entries(names)
            .filter(([k]) => s.memory.sightings[k])
            .map(([k, name]) => '<p><strong>' + name + '</strong><br>' + observations[k] + '</p>')
            .join('') +
          '<h3>結末　' +
          s.memory.endings.length +
          ' / 5</h3>' +
          ends.join('<br>'),
      ]
    }
    case 'dialog':
      return [
        s.dialog.title,
        (s.dialog.tape ? signal(s.dialog.tape) : '') +
          '<p>' +
          escapeText(s.dialog.text) +
          '</p>' +
          s.dialog.choices.map((a) => button(a.action, a.label)).join(''),
      ]
  }
}
export function showPanel(page, s, settings) {
  $('shade').hidden = !page
  if (!page) return
  const [heading, html] = panel(page, s, settings)
  $('panel').innerHTML =
    '<header><h2>' + escapeText(heading) + '</h2>' + control('back', '閉じる', 'close') + '</header>' + html
  $('panel').scrollTop = 0
}
function signal(mode) {
  const label = mode === 'tape' ? 'PLAY　01' : mode === 'dial' ? 'LINE　017' : 'PA　FM'
  return `<div class="signal" aria-hidden="true"><span>${label}</span><div>${Array.from({ length: 48 }, (_, i) => `<i style="height:${16 + Math.round(Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.3)) * 84)}%;animation-delay:-${(i * 37) % 400}ms"></i>`).join('')}</div></div>`
}

export function showStory(ending) {
  $('story').hidden = false
  $('story').className = ending ? ending.id : 'intro'
  if (!ending) {
    $('story').innerHTML = `<article><b>1996.08.17　22:16　／　三枝市</b>
      <h2>留守番電話</h2>
      ${signal('tape')}
      <p class="recording">${warning.replace('。', '。<br>')}</p>
      <p>録音の日付は、明日だった。<br>一分後、町じゅうの防災無線が鳴り、<br>窓の向こうの隣町が、森に変わった。</p>
      ${button('begin', '外へ出る')}</article>`
    return
  }
  const report = ending.report ? `<div class="result">${escapeText(ending.report)}</div>` : ''
  const advice = ending.advice ? `<div class="advice">${escapeText(ending.advice)}</div>` : ''
  $('story').innerHTML =
    `<article><b>LOST TOWN　／　END ${pad(Object.keys(endings).indexOf(ending.id) + 1)}</b>
    <h2>${escapeText(ending.title)}</h2>${report}
    <p>${escapeText(ending.text)}</p>${advice}
    ${button('again', '記録を引き継いで巻き戻す') + button('return', 'タイトルへ')}</article>`
}
