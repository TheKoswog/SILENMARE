const T=require('three'),assert=require('node:assert/strict')
const bundle=require('esbuild').buildSync({stdin:{contents:"export {lightning} from './weather/bolt.js';export {thunderPlayer} from './audio/soundscape.js'",resolveDir:require('node:path').resolve('src')},bundle:true,write:false,target:'es2020',platform:'node',external:['three'],loader:{'.ogg':'binary'}})
const mod={exports:{}}
new Function('module','require',bundle.outputFiles[0].text)(mod,require)
const api=mod.exports
let seed=219
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const camera=new T.PerspectiveCamera(48,1.7,.15,8400)
camera.position.set(23,13,24);camera.lookAt(0,0,0);camera.updateMatrixWorld()
const U={storm:{value:.8},strike:{value:new T.Vector3()},ship:{value:new T.Vector3()},shock:{value:0},flash:{value:0}}
const runs=[],types=[],takes=[]
const param={setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}}
function node(){return {connect(x){return x},gain:param,delayTime:param,frequency:param,pan:param,playbackRate:param,Q:param,start(t,offset){takes.push(this.buffer+'-'+offset)}}}
const play=api.thunderPlayer({decodeAudioData(b){return {then:cb=>cb(b.byteLength)}},createDelay:node,createBufferSource:node,createBiquadFilter:node,createGain:node,createStereoPanner:node,currentTime:0},node())
const tick=api.lightning(new T.Scene(),U,Math.random,(d,p,k)=>{types.push(k);play(d,p,k)})
let prev=0
for(let i=0;i<18000;i++){
 U.storm.value=.72+.27*Math.sin(i*.013)
 tick(i/10,camera)
 if(U.flash.value>.16&&prev<.01)runs.push(i/10)
 prev=U.flash.value
}
const gaps=runs.slice(1).map((x,i)=>x-runs[i])
assert(Math.min(...gaps)>=26.99)
assert(new Set(types).size===5)
assert(takes.every((x,i)=>!takes.slice(Math.max(0,i-3),i).includes(x)))
console.log(runs.length,Math.min(...gaps),Math.max(...gaps),new Set(types),new Set(takes).size)

function probe(looking,near,reduced=false){
 const view=camera.clone()
 view.position.set(-32,9,0)
 view.lookAt(looking?0:-76,3,-7)
 view.updateMatrixWorld()
 global.matchMedia=()=>({matches:reduced})
 let event
 const test=api.lightning(new T.Scene(),U,()=>.31,(distance,pan,kind,roll)=>event={distance,pan,kind,roll})
 const start=near?126:25
 U.storm.value=.9
 test(start,view)
 const {x,y,z:dose}=U.exposure.value,peak=U.flash.value
 assert.equal(U.exposure.value.w,0)
 assert.equal(event,undefined)
 view.rotateY(.27)
 view.updateMatrixWorld()
 test(start+.001,view)
 assert.equal(U.exposure.value.x,x)
 assert.equal(U.exposure.value.y,y)
 assert.equal(event,undefined)
 const delay=near?Math.hypot(U.strike.value.x,U.strike.value.z)/343:(740+.31*1360)/343
 test(start+delay-.0001,view)
 assert.equal(event,undefined)
 test(start+delay+.0001,view)
 assert(event&&Math.abs(event.distance/343-delay)<.00001)
 assert(Math.abs(event.pan)<=1&&event.roll>0)
 assert.equal(event.kind,near?'close':'sheet')
 test(start+3.61,view)
 assert(U.flash.value===0&&U.shock.value===0&&U.exposure.value.w>3.2)
 return {dose,peak}
}
const direct=probe(true,true),away=probe(false,true),far=probe(true,false),soft=probe(true,true,true)
assert(direct.dose>.65&&away.dose<direct.dose*.22&&far.dose<.1)
assert(soft.dose<direct.dose*.2&&soft.peak<.35)
console.log('Exposure and thunder timing OK',{direct,away,far,soft})
