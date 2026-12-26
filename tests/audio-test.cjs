const artifact=require('./artifact.cjs')
const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const page=await b.newPage()
 const script=require('esbuild').buildSync({stdin:{contents:`
 import {soundscape} from './audio/soundscape.js'
 import {waterLoop} from './audio/water-audio.js'
 import surge from '../assets/audio/vhf13-maelstrom.ogg'
 import {spectrum} from './sea/water.js'
 window.renderAudio=async()=>{
  const rate=44100,len=15,ctx=new OfflineAudioContext(2,len*rate,rate)
  const master=ctx.createGain(),limiter=ctx.createDynamicsCompressor()
  limiter.threshold.value=-13;limiter.ratio.value=5;limiter.attack.value=.004
  master.connect(limiter).connect(ctx.destination)
  master.gain.value=.42
  master.gain.setValueAtTime(.42,len-.65)
  master.gain.linearRampToValueAtTime(0,len-.03)
  // At the wrap, the sample immediately before the loop head should
  // match the previous sample of the original lead-in in both channels.
  const water=await ctx.decodeAudioData(surge.slice().buffer)
  const loop=waterLoop(ctx,water,3.25)
  let seam=0
  for(let ch=0;ch<water.numberOfChannels;ch++){
   const samples=loop.getChannelData(ch),src=water.getChannelData(ch)
   const offset=src.length-samples.length
   seam=Math.max(seam,Math.abs(samples[0]-src[offset]),Math.abs(samples.at(-1)-src[offset-1]))
  }
  let hits=0,breakers=0,duplicates=0,previous=-1
  const mix=soundscape(ctx,master)
  await mix.ready
  const old=ctx.createBufferSource.bind(ctx)
  ctx.createBufferSource=()=>{const src=old();const start=src.start.bind(src)
   src.start=(...args)=>{
    const bow=args[2]===3.75
    if(bow||src.buffer.duration>37){
     if(bow)breakers++
     if(args[0]===previous)duplicates++
     previous=args[0];hits++
    }
    start(...args)
   }
   return src
  }
  let z=0,y=0,trim=0,vy=0,vp=0
  const dt=.04
  const frames=[]
  for(let i=0;i<len/dt;i++){
   const t=i*dt,v=Math.min(8.2,1.8+1.19*t),rain=Math.min(1,t/10),storm=.49+.48*rain
   z-=v*dt
   spectrum.update(t,storm)
   let h=(x,w)=>spectrum.height(x,z+w)
   const level=(h(0,-14)+h(0,7)+3*h(0,0))/5
   vy+=((level-y)*13-vy*5.3)*dt; y+=vy*dt
   vp+=(((h(0,-14)-h(0,7))/24-trim)*10.4-vp*4.3)*dt;trim+=vp*dt
   const left=h(-1.75,-20.5)-y-20.5*trim,right=h(1.75,-20.5)-y-20.5*trim
   const load=a=>Math.min(1,Math.max(0,.23+a-.12*vy))
   frames.push({dt,t,v,acceleration:v<8.2?1.19:0,impact:Math.max(0,(left+right)/2),roll:.06,vr:.044,vp,az:-1.65+t*.22,storm,rain,zoom:34,shock:0,runoff:0,squall:rain*.78,bank:0,port:load(left),starboard:load(right)})
  }
  // The same crest crosses both the stem and a side station together.
  const crest=frames.find((f,i)=>f.t>.3&&f.impact>.5&&frames[i-1].impact<f.impact)
  if(crest)crest.slaps={x:.95,y:.7,z:0}
  mix(frames[0])
  const pauses=frames.slice(1).map(f=>ctx.suspend(f.t).then(()=>{mix(f);return ctx.resume()}))
  const out=await ctx.startRendering()
  await Promise.all(pauses)
  const bytes=new Uint8Array(out.length*4),view=new DataView(bytes.buffer)
  let peak=0,energy=0,stereo=0
  const l=out.getChannelData(0),r=out.getChannelData(1)
  for(let i=0;i<l.length;i++){
   peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
   energy+=l[i]*l[i]+r[i]*r[i]
   stereo+=(l[i]-r[i])**2
   view.setInt16(4*i,32767*l[i],true);view.setInt16(4*i+2,32767*r[i],true)
  }
  let raw=''
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return {data:btoa(raw),peak,hits,breakers,duplicates,seam,rms:10*Math.log10(energy/(2*l.length)),stereo:stereo/energy}
 }`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.ogg':'binary'}}).outputFiles[0].text
 await page.addScriptTag({content:script})
 const {data,...stats}=await page.evaluate(()=>window.renderAudio())
 console.log(stats)
 assert(stats.peak<1&&stats.rms>-40&&stats.stereo>.01&&stats.hits>1)
 assert(stats.seam<.0001&&stats.breakers>0&&stats.duplicates===0)
 const pcm=Buffer.from(data,'base64'),header=Buffer.alloc(44)
 header.write('RIFF');header.writeUInt32LE(36+pcm.length,4);header.write('WAVEfmt ',8)
 header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
 header.writeUInt32LE(44100,24);header.writeUInt32LE(176400,28);header.writeUInt16LE(4,32)
 header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
 fs.writeFileSync(artifact('silenmare-seyir.wav'),Buffer.concat([header,pcm]))
 }finally{await b.close()}
})()
