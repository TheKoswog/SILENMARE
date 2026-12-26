const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict')
const artifact=require('./artifact.cjs')

// Isolate the actual effects bus from the music, sea and crew tracks.
const script=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:`
 import {soundscape} from './audio/soundscape.js'
 window.checkCues=async()=>{
  const rate=44100,ctx=new OfflineAudioContext(2,rate*6,rate)
  const effects=ctx.createGain()
  effects.gain.value=.48
  effects.connect(ctx.destination)
  const mix=soundscape(ctx,ctx.createGain(),effects)
  await mix.ready
  const cues=['hit','hit','danger','hit','hit','free']
  const starts=[.10,1.07,2,3.32,4.16,4.94]
  const pauses=starts.map((at,i)=>ctx.suspend(at).then(()=>{
   mix.escapeCue(cues[i],[1,2,1,3,4,5][i])
   return ctx.resume()
  }))
  const out=await ctx.startRendering()
  await Promise.all(pauses)
  const channels=[out.getChannelData(0),out.getChannelData(1)]
  const stats=starts.map((at,i)=>{
   let peak=0,body=0,tail=0
   for(const ch of channels){
    for(let n=Math.floor(at*rate);n<Math.floor((starts[i+1]||6)*rate);n++){
     peak=Math.max(peak,Math.abs(ch[n]))
     if(n<(at+.15)*rate)body+=ch[n]**2
     if(n>=(at+.23)*rate)tail+=ch[n]**2
    }
   }
   return {peak,body,tail}
  })
  const bytes=new Uint8Array(out.length*4),view=new DataView(bytes.buffer)
  for(let n=0;n<out.length;n++){
   for(let c=0;c<2;c++)view.setInt16(n*4+c*2,32767*channels[c][n],true)
  }
  let raw=''
  for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return {stats,pcm:btoa(raw)}
 }`},bundle:true,write:false,loader:{'.ogg':'binary'}}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  await page.addScriptTag({content:script})
  const {stats,pcm}=await page.evaluate(()=>window.checkCues())
  console.log(stats)
  for(const cue of stats)assert(cue.peak<1&&cue.body>1)
  assert(stats[5].tail>stats[0].tail+1)
  const data=Buffer.from(pcm,'base64'),header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(data.length+36,4);header.write('WAVEfmt ',8)
  header.writeUInt32LE(16,16);header.writeUInt16LE(1,20);header.writeUInt16LE(2,22)
  header.writeUInt32LE(44100,24);header.writeUInt32LE(176400,28)
  header.writeUInt16LE(4,32);header.writeUInt16LE(16,34)
  header.write('data',36);header.writeUInt32LE(data.length,40)
  require('node:fs').writeFileSync(artifact('silenmare-escape.wav'),Buffer.concat([header,data]))
 }finally{await browser.close()}
})()
