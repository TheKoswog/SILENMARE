const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const source=buildSync({stdin:{resolveDir:process.cwd(),contents:`
 export {coffeeSurface} from './src/ship/bridge-coffee.js'
 export {Group,Color} from 'three'
`},bundle:true,platform:'node',write:false}).outputFiles[0].text
const api={}
new Function('module','require',source)(api,require)
const T=api.exports
for(const fps of [18,60,144]){
 const ship=new T.Group(),mug=new T.Group(),light=new T.Color('white')
 ship.add(mug)
 const update=api.exports.coffeeSurface(mug)
 const {slope,wave,level}=mug.getObjectByName('Coffee / surface').material.uniforms
 function advance(seconds){
  for(let i=0;i<Math.round(seconds*fps);i++){
   update(1/fps,1,light)
   const high=level.value+.037*slope.value.length()+.00105+.0017*wave.value.length()
   assert(high<.113,'Liquid crossed the mug rim')
  }
 }
 ship.rotation.z=.19
 advance(2)
 assert(Math.abs(slope.value.x+Math.tan(.19))<.002)
 const held=slope.value.clone()
 ship.rotation.z=0
 update(0,1,light)
 assert(slope.value.equals(held))
 advance(.17)
 assert(slope.value.x>0,'Liquid should continue past level before settling')
 advance(2)
 assert(slope.value.length()<.001)
 for(let i=0;i<Math.round(.08*fps);i++){
  mug.position.x+=.55/fps
  advance(1/fps)
 }
 assert(slope.value.x<-.01)
 mug.rotation.x=.61
 advance(2)
 assert(slope.value.y<-.56)
 mug.rotation.x=0
 advance(2)
 assert(Math.abs(level.value-.097)<1e-6)
 assert(slope.value.length()<.001)
}
console.log('Coffee follows roll, hand acceleration and sip, stays inside rim and settles at 18, 60 and 144 fps.')
