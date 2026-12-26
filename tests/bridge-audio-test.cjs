const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage()
  const contents=`
   import {cabinAudio} from './audio/bridge-sound.js'
   window.captain=async line=>{
    const ac=new OfflineAudioContext(2,48000*3,48000)
    const dest=ac.destination
    const clips=[]
    const decode=ac.decodeAudioData.bind(ac)
    ac.decodeAudioData=data=>{
     const ready=decode(data);clips.push(ready);return ready
    }
    const drive={opened:{value:{x:0,y:0}},slide:[0,0],speed:0,limit:0,reversal:0}
    const bus=cabinAudio(ac,{crew:dest,sea:dest,storm:dest,thunder:dest,motor:dest,deck:dest},drive)
    await Promise.all(clips)
    const U={rain:{value:0},squall:{value:0},gustPower:{value:.6}}
    const room={blower:0,hot:0,cold:0,time:0}
    if(line==='sip')bus.cup(line)
    else if(['hot','cold'].includes(line))bus.update(true,.05,U,0,0,true,room,true,line)
    else{
     room.restSound={id:line==='interrupt'?'sleep':line,elapsed:0}
     bus.update(true,.05,U,0,0,true,room,false)
     if(line==='interrupt')bus.update(false,.05,U,0,0,true,room,false)
    }
    const buffer=await ac.startRendering()
    const samples=buffer.getChannelData(0)
    return Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length)
   }
   window.takes=async()=>{
    const ac=new OfflineAudioContext(2,48000,48000),dest=ac.destination
    const pending=[],decode=ac.decodeAudioData.bind(ac)
    ac.decodeAudioData=data=>{const task=decode(data);pending.push(task);return task}
    const bus=cabinAudio(ac,{crew:dest,sea:dest,storm:dest,thunder:dest,motor:dest,deck:dest},{})
    const clips=await Promise.all(pending)
    const create=ac.createBufferSource.bind(ac),order=[]
    ac.createBufferSource=()=>{
     const src=create(),start=src.start.bind(src)
     src.start=(...args)=>{order.push(clips.indexOf(src.buffer));start(...args)}
     return src
    }
    for(let i=0;i<12;i++){bus.cup('sip');bus.cup('stop')}
    return order
   }
   window.room=async(inside,left,right,foley)=>{
    const ac=new OfflineAudioContext(2,48000,48000)
    const dest=ac.destination
    const drive={opened:{value:{x:left,y:right}},slide:[left,right],speed:0,limit:0,reversal:0}
    const bus=cabinAudio(ac,{sea:dest,storm:dest,thunder:dest,motor:dest,deck:dest},drive)
    if(!foley){
     const source=ac.createOscillator(),gain=ac.createGain()
     gain.gain.value=.15;source.frequency.value=5500
     source.connect(gain).connect(bus.exterior.sea);source.start()
    }else if(foley==='glass'){drive.limit++;bus.click('port')}
    else if(foley==='wiper'){drive.reversal++;drive.speed=1}
    const room={blower:foley==='fan'?1:0,hot:0,cold:0,time:0}
    bus.update(inside,.05,{rain:{value:0},squall:{value:0},gustPower:{value:.6}},0,0,true,room,true)
    const buffer=await ac.startRendering()
    return [0,1].map(channel=>{
     const data=buffer.getChannelData(channel).subarray(foley?0:32000)
     return Math.sqrt(data.reduce((sum,a)=>sum+a*a,0)/data.length)
    })
   }
  `
  await p.addScriptTag({content:buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents},bundle:true,loader:{'.ogg':'binary'},write:false}).outputFiles[0].text})
  const order=await p.evaluate(()=>window.takes())
  assert.equal(order.length,12)
  for(let i=0;i<12;i+=4)assert.equal(new Set(order.slice(i,i+4)).size,4)
  assert(order.every((id,i)=>id>=2&&id!==order[i-1]))
  for(const line of ['hot','cold','sip','drowse','sleep','rise','startle']){
   const rms=await p.evaluate(word=>window.captain(word),line)
   const [min,max]=line==='sleep'?[.002,.008]:line==='startle'?[.002,.009]:['rise','drowse'].includes(line)?[.014,.035]:[.006,.4]
   assert(rms>min&&rms<max,'Voice '+line+' RMS '+rms);console.log(line,rms)
  }
  assert(await p.evaluate(()=>window.captain('interrupt'))<.0001,'Interrupted sleep should be silent')
  const measure=(inside,left=0,right=0,foley)=>p.evaluate(a=>window.room(...a),[inside,left,right,foley])
  const outside=await measure(false),closed=await measure(true),open=await measure(true,1,1)
  const left=await measure(true,1,0,'draft'),right=await measure(true,0,1,'draft')
  const blade=await measure(true,0,0,'wiper'),glass=await measure(true,.5,0,'glass')
  const fan=await measure(true,0,0,'fan'),silent=await measure(false,0,0,'fan')
  console.log({outside,closed,open,left,right,blade,glass,fan,silent})
  assert(fan.every(v=>v>.002&&v<.007)&&silent.every(v=>v<.0001))
  assert(outside[0]>.08&&closed[0]<outside[0]*.06&&open[0]>closed[0]*5)
  assert(left[0]>.002&&left[0]>left[1]*2&&right[1]>right[0]*2)
  assert(blade[0]>.001&&glass[0]>.001)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

