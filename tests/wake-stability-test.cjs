const {chromium}=require('playwright')
const {buildSync}=require('esbuild')
const assert=require('node:assert/strict')
const body=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:`
import * as T from 'three'
import {wakeField} from './sea/wake.js'
import {cruise} from './ship/machinery.js'
const renderer=new T.WebGLRenderer()
function texture(data,w=1,h=1){
 const tex=new T.DataTexture(data,w,h)
 tex.magFilter=tex.minFilter=T.LinearFilter
 tex.needsUpdate=true
 return {value:tex}
}
let seed=57
const tex=texture(Uint8Array.from({length:256**2*4},()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>24)),256,256)
tex.value.wrapS=tex.value.wrapT=T.RepeatWrapping
const U={slapMap:texture(new Uint8Array(4)),contactLine:texture(new Uint8Array(4)),foamMap:{},tex,
 anchorWake:{value:new T.Vector3()},drive:{value:new T.Vector2()},loading:{value:new T.Vector2()}}
const wake=wakeField(renderer,U)
// A single hull impact followed by a stationary vessel. Alternate a 40 Hz
// frame with a 30 Hz frame and measure residual grid-scale wave energy.
window.probe=()=>{
 const energy=()=>{
  const target=U.foamMap.value.renderTarget,n=256
  const fp=target.texture.type===T.HalfFloatType
  const data=new (fp?Uint16Array:Uint8Array)(n*n*4)
  renderer.readRenderTargetPixels(target,256,256,n,n,data)
  const sample=i=>3*((fp?T.DataUtils.fromHalfFloat(data[4*i]):data[4*i]/255)-U.rest.value)
  let peak=0,sq=0
  for(let i=n+1;i<n*n;i++){
   const h=sample(i)
   peak=Math.max(peak,Math.abs(h))
   if(i%n)sq+=(h-sample(i-1))**2+(h-sample(i-n))**2
  }
  return {peak,rms:Math.sqrt(sq/(n*n))}
 }
 let clock=0
 U.slapMap.value.image.data[0]=255
 U.slapMap.value.needsUpdate=true
 wake(0,0,0,0,clock)
 for(let i=0;i<5;i++)wake(0,0,0,0,clock+=1/60)
 U.slapMap.value.image.data.fill(0);U.slapMap.value.needsUpdate=true
 const impulse=energy()
 for(let i=0;i<140;i++)wake(0,0,0,0,clock+=i%2?1/30:1/40)
 const jitter=energy()
 for(let i=0;i<60;i++)wake(0,0,0,0,clock+=1/60)
 return {impulse,jitter,settled:energy()}
}
`},bundle:true,write:false}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage(),errors=[]
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addScriptTag({content:body})
  const result=await p.evaluate(()=>probe())
  assert.deepEqual(errors,[])
  console.log(result)
  assert(result.impulse.peak>.015)
  assert(result.jitter.rms<result.impulse.rms*.36,'Frame jitter amplified the wave field')
  assert(result.settled.peak<.01,'A resting hull should not excite new waves')
 }finally{await browser.close()}
})()
