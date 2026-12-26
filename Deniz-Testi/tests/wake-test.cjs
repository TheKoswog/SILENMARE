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
function sample(x,z,heading,width=5){
 const cell=144/768,center=U.wakeCenter.value
 const target=U.foamMap.value.renderTarget,float=target.texture.type===T.HalfFloatType
 const count=Math.ceil(width/cell)
 const a=Math.round(384+(x-center.x)/cell),b=Math.round(384+(z-center.y)/cell)
 const data=new (float?Uint16Array:Uint8Array)(count*2*4)
 renderer.readRenderTargetPixels(target,a-(heading?0:count),b-(heading?count:0),heading?1:2*count,heading?2*count:1,data)
 let area=0,offset=0
 for(let i=0;i<2*count;i++){
  const raw=data[4*i+2],value=float?T.DataUtils.fromHalfFloat(raw):raw/255
  area+=value*cell;offset+=value*(i-count+.5)*cell*cell
 }
 return {area,center:offset/Math.max(.001,area)}
}
window.probe=()=>{
 // Simulate a saturated last port texel with the ship stationary.
 U.slapMap.value.image.data[0]=255
 for(let i=0;i<12;i++)wake(0,0,0,0,i/40)
 const leak=sample(0,33,false)
 U.slapMap.value.image.data[0]=0;U.slapMap.value.needsUpdate=true
 const track=[]
 for(let i=0;i<=170;i++){
  const z=200-i/40*cruise
  U.loading.value.set(i%2,1-i%2)
  wake(0,z,0,cruise,1+i/40)
  if(i>=120&&i%5===0)track.push(sample(0,z+31,false))
 }
 const stern=200-170/40*cruise
 U.drive.value.y=1
 // A sharp course change must not drag the existing track sideways.
 for(let i=1;i<=12;i++)wake(-i/40*cruise,stern,Math.PI/2,cruise,1+(170+i)/40)
 const old=sample(0,stern+31,false)
 for(let i=13;i<=110;i++)wake(-i/40*cruise,stern,Math.PI/2,cruise,1+(170+i)/40)
 const cross=sample(-110/40*cruise+21,stern,true)
 // Drop anchor at speed. The braking impulse yaws the hull, but the
 // previously deposited foam must fade at its original coordinates.
 const x=-110/40*cruise
 let anchored,settled
 for(let i=1;i<=200;i++){
  const age=i/40
  U.anchorWake.value.set(0,Math.exp(-age*4.2),1)
  wake(x,stern,Math.PI/2+.17*(1-Math.exp(-age*5)),0,1+(280+i)/40)
  if(i===20)anchored=sample(x+21,stern,true)
 }
 settled=sample(x+21,stern,true)
 return {leak,track,old,cross,anchored,settled}
}
`},bundle:true,write:false}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const p=await browser.newPage(),errors=[]
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.addScriptTag({content:body})
  const {leak,track,old,cross,anchored,settled}=await p.evaluate(()=>probe())
  assert.deepEqual(errors,[])
  console.log({leak,maxOffset:Math.max(...track.map(s=>Math.abs(s.center))),old,cross,anchored,settled})
  assert.equal(leak.area,0)
  assert(anchored.area>cross.area*.45&&anchored.area<cross.area)
  assert(Math.abs(anchored.center-cross.center)<.25)
  assert(settled.area<cross.area*.1)
  // Successive patches at the same distance astern should not fade in unison.
  const areas=track.map(s=>s.area)
  assert(Math.max(...areas)>Math.min(...areas)*1.12)
  for(const s of [...track,old,cross])assert(s.area>.32&&Math.abs(s.center)<.45)
 }finally{await browser.close()}
})()
