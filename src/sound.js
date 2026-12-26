// Short synthesis envelopes and filtered noise. The context starts on a user gesture.
let ctx,master,noise,wind
export function unlock(enabled){
  if(!window.AudioContext)return
  if(!ctx){
    ctx=new AudioContext()
    master=ctx.createGain()
    master.connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    wind=ctx.createGain()
    wind.gain.value=0
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    source.buffer=noise;source.loop=true
    filter.frequency.value=690
    source.connect(filter).connect(wind).connect(master)
    source.start()
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  master.gain.value=enabled?.55:0
}
export function ambience(level){
  if(wind)wind.gain.setTargetAtTime(level,ctx.currentTime,.4)
}
function hit(type,start,end,length,volume,delay=0){
  const time=ctx.currentTime+delay
  const gain=ctx.createGain()
  let node,pitch
  if(type==='noise'){
    node=ctx.createBufferSource()
    node.buffer=noise
    const filter=ctx.createBiquadFilter()
    node.connect(filter).connect(gain)
    pitch=filter.frequency
  }else{
    node=ctx.createOscillator()
    node.type=type;node.connect(gain)
    pitch=node.frequency
  }
  pitch.setValueAtTime(start,time)
  pitch.exponentialRampToValueAtTime(end,time+length)
  gain.gain.setValueAtTime(.0001,time)
  gain.gain.exponentialRampToValueAtTime(volume,time+Math.min(.08,length*.15))
  gain.gain.exponentialRampToValueAtTime(.0001,time+length)
  gain.connect(master)
  node.start(time);node.stop(time+length)
}
export function sound(id){
  if(!master?.gain.value)return
  switch(id){
    case 'tick':hit('square',620,400,.06,.075);break
    case 'pickup':hit('triangle',510,1230,.23,.2);break
    case 'step':hit('noise',640,95,.21,.37);break
    case 'quake':hit('sine',88,25,1,.65);hit('noise',170,50,.76,.9);break
    case 'hurt':hit('noise',2000,78,.6,.8);hit('triangle',180,21,.45,.51);break
    case 'door':hit('noise',680,55,.52,.81);hit('triangle',107,50,.3,.25,.17);break
    case 'car':hit('sawtooth',37,80,.83,.13);break
    case 'roar':
      for(let i=0;i<5;i++)hit('triangle',110+i*3,33+i*2,2.3,.17,.13+i*.028)
      hit('noise',620,120,1.9,.6,.12)
      break
    case 'radio':hit('noise',4500,300,.36,.31);break
    case 'lure':for(let i=0;i<3;i++)hit('square',1900,709,.13,.1-i*.03,i*.15);break
    case 'scan':hit('sine',170,987,.7,.23);hit('noise',200,2900,.6,.25);break
    case 'end':case 'rewind':
      hit('noise',180,3900,1.9,.68)
      hit('sine',720,50,1.6,.35)
      hit('sine',80,48,2,.43,.35)
  }
}
