import { streets, avenues, buildings, W, H } from './world.js'
import { target } from './game.js'

export function map(s){
  const p=s.player
  const pos=p.room?buildings.find(b=>b.id===p.room):p
  const goal=target({...s,player:{...p,room:null}})
  const places=[...buildings,...s.anomalies.filter(a=>!a.room)]
  const dot=(a,color,r)=>'<circle cx="'+a.x+'" cy="'+a.y+'" r="'+r+'" fill="'+color+'" stroke="#02111e" stroke-width="6"/>'
  const group=(items,draw)=>items.map(draw).join('')
  return `<svg class="map" role="img" aria-label="三枝市の道路と現在地" viewBox="0 0 ${W} ${H}">
    <rect width="1920" height="1440" fill="#103236"/>
    <rect x="232" y="153" width="1456" height="1067" fill="#12202e"/>
    <g fill="#324654">
    ${group(avenues,x=>`<rect x="${x-23}" y="180" width="46" height="1030"/>`)}
    ${group(streets,y=>`<rect y="${y-23}" x="238" height="46" width="1440"/>`)}
    </g>
    ${group(places,b=>`<rect x="${b.x-(b.w||80)/2}" y="${b.y-(b.h||80)}" width="${b.w||80}" height="${b.h||80}" fill="${b.w?'#577888':'#398971'}"/>`)}
    ${group(places.filter(b=>!b.id.startsWith('house')),b=>`<text x="${b.x}" y="${b.y-54}" text-anchor="middle" font-size="48" font-weight="bold" fill="white" stroke="#09131e" stroke-width="13" paint-order="stroke">${b.id==='gas'?'給油所':b.name}</text>`)}
    ${group(s.cars,a=>dot(a,'#b4becb',16))}
    ${group(s.npcs.filter(n=>!n.rescued),n=>dot(n,'#79fadc',24))}
    ${goal?`<circle cx="${goal.x}" cy="${goal.y}" r="48" stroke="#ffd269" stroke-width="10" fill="none"/>`:''}
    ${dot(pos,'#ff6845',29)}
    </svg><div class="legend"><b style="color:#ff785c">● 現在地</b>　<b style="color:#ffd269">○ 目的地</b>　<b style="color:#79fadc">● 住民</b>　● 車</div>`
}
