const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const entry=buildSync({stdin:{resolveDir:require('node:path').resolve('src'),contents:`
 export {undertow} from './encounters/undertow.js'
 export {hullBeam,railTop} from './ship/hull-profile.js'
 export {undertowField,vortexMotion,drawdown,breaches,diveLight} from './encounters/vortex.js'
 export {Scene,Group,PerspectiveCamera,Vector3,Matrix4} from 'three'
`},platform:'node',format:'cjs',target:'node20',bundle:true,write:false,loader:{'.ogg':'binary'}})
const api={}
new Function('module','require','document',entry.outputFiles[0].text)(api,require,
 {body:{classList:{add(){},remove(){}}}})
const {Scene,Group,undertow,undertowField,vortexMotion,drawdown,breaches}=api.exports
const {hullBeam,railTop}=api.exports
const scene=new Scene(),boat=new Group()
const clock={classList:{toggle(name,on){assert.equal(name,'urgent');clock.urgent=on}}}
const overlay={classList:{toggle(){}},style:{setProperty(){}},querySelector(s){return s==='#helmCountdown'?clock:{}}}
const pull=undertow(scene,{undertowField,breaches,vortexMotion},overlay)
// Late keydown on the same frame as a timeout must never spend both
// lives. Exercise every pull, including the two fast ones at the end.
for(const fps of [18,60,144]){
 const dial=pull.dial
 for(const fault of ['early','late','none'])for(let target=0;target<5;target++){
  dial.reset()
  dial.advance(.1);dial.press()
  assert.equal(dial.errors,0)
  let failedAt,openedAt
  for(let frame=2;frame<=fps*14&&!dial.result;frame++){
   const time=frame/fps
   dial.advance(time)
   if(dial.hits!==target){
    if(dial.ready)dial.press()
    continue
   }
   if(!dial.errors&&fault==='early'&&dial.fill>.84)dial.press()
   if(dial.errors&&!failedAt){
    failedAt=time
    dial.press()
    assert.equal(dial.errors,1)
    assert.equal(dial.result,null)
    assert.equal(dial.hits,target)
   }
   if(!dial.errors)continue
   if(!dial.ready){
    if(!openedAt)dial.press()
   }else{
    openedAt??=time
    assert(time-failedAt>=1.49)
    if(fault!=='none'&&time-openedAt>.37)dial.press()
   }
  }
  assert(openedAt)
  if(fault==='none'){
   assert.equal(dial.result,'caught')
   assert.equal(dial.errors,2)
   assert(dial.elapsed-openedAt>=.53)
  }else{
   assert.equal(dial.result,'escaped')
   assert.equal(dial.errors,1)
   assert.equal(dial.hits,5)
  }
 }
 dial.reset()
 const windows=[]
 for(let frame=1;frame<fps*11&&!dial.result;frame++){
  dial.advance(frame/fps)
  if(dial.ready){
   const hits=dial.hits
   windows.push(dial.elapsed)
   dial.press();dial.press()
   assert.equal(dial.hits,hits+1)
   assert.equal(dial.errors,0)
  }
 }
 assert.equal(dial.result,'escaped')
 assert(windows[1]-windows[0]>windows[3]-windows[2])
 assert(windows[3]-windows[2]>windows[4]-windows[3])
}
const local=new api.exports.Vector3(),hull=new api.exports.Matrix4()
function checkHull(p,arm){
 const x=Math.abs(p.x),y=p.y,z=p.z
 if(x>3.48||z< -24||z>10.1||y< -3||y>10.45)return
 const inside=(x<hullBeam(z,y)&&y<railTop(z)||y>2.36&&(x<2.64&&z> -15.7&&z< -14.3&&y<7.3||
  z> .68&&z<7.31&&x<2.53&&y<6.31||z>3.5&&z<4.3&&x<1.15||
  z> -12&&z<-.27&&x<.39&&y<5.8+.12*(-z-.7)||z>9.74&&Math.abs(p.x+1.67)<.1&&y<5.55||
  z> -21.51&&z< -21.3&&x<.092&&y<5.39))
 if(inside)throw Error('Ship penetration arm '+arm+' at '+undertowField.value.w+' s '+p.toArray())
}

// Walk the indexed triangles from the gum seam. Both corneas must
// share the skin's topology, even if a separate eye would look aligned.
let socketsVerified=false
function checkSockets({index,attributes:{pigment,position}}){
 const neighbours=Array.from({length:position.count},()=>[])
 for(let i=0;i<index.count;i+=3){
  const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
  neighbours[a].push(b,c)
  neighbours[b].push(a,c)
  neighbours[c].push(a,b)
 }
 const connected=new Set([0]),eyes=new Set(),corneas=new Set()
 for(const i of connected){
  for(const j of neighbours[i])connected.add(j)
  if(pigment.getX(i)<0){
   eyes.add(Math.sign(position.getZ(i)))
   corneas.add(i)
  }
 }
 assert.deepEqual(eyes,new Set([-1,1]),'Eye pairs must be on opposite cheeks')
 let count=0
 while(corneas.size){
  count++
  const todo=[corneas.values().next().value]
  for(const i of todo)if(corneas.delete(i))todo.push(...neighbours[i])
 }
 assert.equal(count,4,'Each eye must have its own cornea joined to the mantle')
 socketsVerified=true
}

// Count turns in the ship's own cross-section so a camera angle or a
// raised, open loop cannot pass for a grip on both sides of the ship.
let wrapped=false,loaded=0
function checkWinding(position,arm){
 const centre=new api.exports.Vector3()
 let previous,angle=0,port=0,starboard=0,keel=0,top=0
 const rows=position.count/21
 for(let i=(rows-1)/4;i<rows;i++){
  centre.set(0,0,0)
  for(let j=0;j<20;j++){
   local.fromBufferAttribute(position,i*21+j).applyMatrix4(hull)
   centre.add(local)
   const x=Math.abs(local.x),z=local.z,y=local.y
   if(Math.abs(y)<2.35&&x-hullBeam(z,y)<.15){
    if(local.x<0)port++
    else starboard++
   }
   if(y< -2.99&&y> -3.15&&x<1.1)keel++
   if(x<hullBeam(z,2.36)&&Math.abs(y-railTop(z))<.15)top++
  }
  centre.multiplyScalar(.05)
  const a=Math.atan2(centre.y-1,centre.x)
  if(previous!==undefined)angle+=Math.atan2(Math.sin(a-previous),Math.cos(a-previous))
  previous=a
 }
 if(port>=5&&starboard>=5&&keel>=5&&top>=5){
  if(arm===7&&Math.abs(angle)>3.85*Math.PI)wrapped=true
  loaded|=1<<(arm-6)
 }
}

// Inspect every deformed vertex and cup centre, including the spans
// between knots. Coils may pass ABOVE the teeth, never up through them.
function checkArms(){
 const root=scene.getObjectByName('Leviathan')
 if(!root.visible)return
 const mantle=root.getObjectByName('Mantle')
 if(!socketsVerified&&mantle.visible)checkSockets(mantle.geometry)
 if(mantle.visible){
  const trunk=root.getObjectByName('Trunk'),fins=root.getObjectByName('Fins')
  assert.equal(trunk.material.uniforms.bones.value.length,57)
  assert.equal(fins.material,trunk.material)
  const collar=mantle.geometry.attributes.position.array
  const neck=trunk.geometry.attributes.position.array
  for(let i=0;i<193*3;i++)assert.equal(neck[i],collar[17*193*3+i],'Disconnected neck ring')
 }
 hull.copy(boat.matrixWorld).invert().multiply(root.matrixWorld)
 const jaw=root.children.find(m=>m.isGroup)
 const limit=23.5*jaw.scale.x,lip=17.2*jaw.scale.x
 let arm=-1
 for(const part of root.children){
  if(!part.isMesh||part.name==='Mantle')continue
  arm++
  if(!part.visible)continue
  const cups=part.isInstancedMesh
  const data=cups?part.instanceMatrix:part.geometry.attributes.position
  if(!cups&&arm>=6&&pull.outcome==='caught'&&(!wrapped||loaded!==7))checkWinding(data,arm)
  for(let i=0;i<(cups?part.count:data.count);i++){
   const j=cups?i*16+12:i*3
   const x=data.array[j],y=data.array[j+1],z=data.array[j+2]
   checkHull(local.set(x,y,z).applyMatrix4(hull),arm)
   if(!cups&&(arm<6||i<13*21||pull.outcome==='escaped'))assert(x*x+z*z>limit*limit,'Arm inside mantle at '+undertowField.value.w+' arm '+arm)
   if(x*x+z*z<lip*lip){
    const height=y-jaw.position.y-Math.tan(jaw.rotation.z)*x
    assert(height>4.65,'Coil below tips of teeth at '+undertowField.value.w+' s ('+height+')')
   }
  }
 }
}
for(const fps of [18,60,144])for(const orbit of [-1,1]){
 for(const [speed,rudder,outcome,distance=63,straighten=true,attempt='timed'] of [
  [11,orbit,'escaped'],[11,-orbit,'caught'],[11,0,'caught'],[1,orbit,'caught'],
  [11,orbit,'caught',63,false],[11,orbit,'escaped',15],[11,orbit,'escaped',0],
  [11,orbit,'caught',63,true,'none'],[11,orbit,'caught',63,true,'interrupt']]){
  wrapped=false;loaded=0
  const initialYaw=!distance&&orbit<0?Math.PI:0
  const startD=-6.9*Math.cos(initialYaw)
  pull.start({x:0,z:0},orbit*distance,startD,initialYaw)
  if(!distance){
   // With no radial vector the initial course sets the side of the eye.
   assert.equal(vortexMotion.value.x,1)
  }else assert.equal(vortexMotion.value.x,orbit)
  const initial=pull.step(0,{yaw:initialYaw,v:speed,turn:0,running:true,quiet:true})
  assert(Math.hypot(initial.x-orbit*distance,initial.d-startD)<1e-6)
  assert(pull.opening&&pull.radius>=44)
  const side=vortexMotion.value.x
  const struck=[false,false]
  let yaw=initialYaw,hits=0,losses=0,helm=0,turn=0,cue=Infinity,firstHit=0,closed=false
  let snag=Infinity,release=Infinity,way=0
  const camera=new api.exports.PerspectiveCamera(50,16/9,.1,800)
  const offset=new api.exports.Vector3(),previous=new api.exports.Vector3()
  for(let i=1;i<fps*46&&pull.active;i++){
   const time=i/fps
   if(pull.straighten&&straighten)cue=Math.min(cue,time)
   const command=time>9&&time<cue+.45?(distance?rudder:side):0
   helm+=(command-helm)*(1-Math.exp(-3.7/fps))
   turn+=(helm-turn)*(1-Math.exp(-1.58/fps))
   yaw-=turn*.123/fps
   if(pull.snared)snag=Math.min(snag,time)
   const {dial}=pull
   if(dial.active&&attempt!=='none'){
    if(dial.ready&&(attempt==='timed'||dial.hits<4))dial.press()
   }
   const move=pull.step(1/fps,{yaw,v:speed,turn,running:true,quiet:true})
   if(time<8.59)assert(pull.opening&&!pull.snared)
   if(time>8.61)assert(!pull.opening)
   if(time<14.79)assert.notEqual(pull.outcome,'caught')
   assert.equal(clock.hidden,!!(pull.opening||pull.snared||pull.outcome))
   if(!clock.hidden){
    const left=parseFloat(clock.textContent)
    assert(left>0&&left<=12.3)
    assert.equal(clock.urgent,left<=2)
    if(!rudder||rudder===-orbit)assert(Math.abs(left-(14.8-time))<.101)
   }
   if(pull.outcome==='escaped'){
    assert(time-snag>=8-1/fps-1e-6)
    assert.equal(dial.hits,5)
    release=Math.min(release,time)
    const elapsed=time-release
    assert(pull.way>=way&&pull.way<=1)
    if(elapsed<.3)assert(pull.way<.25)
    if(elapsed>4.2)assert.equal(pull.way,1)
    way=pull.way
    // Follow a moving target across the azimuth seam, checking the
    // return to normal camera motion after the three cinematic cuts.
    const cx=orbit*54,cz=-elapsed*speed,az=yaw+orbit*(Math.PI+.55+.06*(elapsed-2))
    camera.position.set(cx+45*Math.sin(az),14,cz+45*Math.cos(az))
    camera.lookAt(cx,2.57,cz)
    pull.camera(camera,cx,cz,0,yaw)
    offset.set(camera.position.x-cx,camera.position.y,camera.position.z-cz)
    assert(Number.isFinite(offset.length()))
    if(elapsed>6.52)assert(offset.distanceTo(previous)*fps<16,'Abrupt chase camera movement')
    previous.copy(offset)
    if(elapsed>3.7&&elapsed<4.1)assert(vortexMotion.value.z>.95&&undertowField.value.z>.8)
    if(elapsed>=6.46)assert.equal(drawdown(undertowField.value.x,undertowField.value.y),0)
    if(fps===18&&pull.active){
     boat.position.addScaledVector(new api.exports.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),speed*pull.way/fps)
     boat.updateMatrixWorld()
     pull.draw(boat,1/fps,()=>{})
     checkArms()
     for(const j of [0,1]){
      if(Math.abs(elapsed-1.16-j*.93)>.031)continue
      const p=breaches.value[6+j]
      const hit=boat.worldToLocal(new api.exports.Vector3(p.x,0,p.y))
      assert(p.z>1&&(j?-1:1)*hit.x>6,'Arm did not strike outside hull')
      assert(hit.z>-24&&hit.z<-3,'Strike must land alongside the ship')
      struck[j]=true
     }
    }
   }
   if(move?.lost){
    losses++
    assert.equal(outcome,'caught')
    assert.equal(pull.active,false)
    assert.equal(pull.step(1/fps,{yaw,v:speed,turn,running:true,quiet:true}),undefined)
   }
   if(move?.yaw!==undefined){
    yaw=move.yaw
    hits+=Number(!!move.hit)
    if(move.hit&&!firstHit&&pull.outcome==='caught')firstHit=time
    if(pull.opening)assert(pull.radius>=42)
    assert(Number.isFinite(move.x+move.d+yaw))
    if(fps===18&&speed===11){
     boat.position.set(move.x,(1-pull.lift)*drawdown(move.x,-move.d)+pull.sink,-move.d)
     boat.rotation.set(pull.trim,yaw,pull.list,'YXZ')
     boat.updateMatrixWorld()
     pull.draw(boat,1/fps,()=>{})
     if(time<4.6){
      const animal=scene.getObjectByName('Leviathan')
      assert(!animal.visible,'Underwater mesh must appear only in the refraction pass')
      if(time>1&&time<3.3)assert.equal(api.exports.diveLight.value,1)
      if(Math.abs(time-1.63)<.029){
       const head=boat.worldToLocal(animal.position.clone())
       assert(Math.abs(head.x)<3.5&&head.z>-24&&head.z<10&&head.y< -10,'Head must cross under the keel')
      }
     }else assert.equal(api.exports.diveLight.value,0)
     checkArms()
     if(firstHit){
      const root=scene.getObjectByName('Leviathan')
      if(time-firstHit<3.61)assert(root.children[9].visible||time-firstHit<.1,'Released stern too early')
      const gum=root.children[0].children[0].geometry.attributes.position
      if(gum.getX(7*385)<1.6)closed=true
     }
    }
   }
  }
  assert.equal(pull.outcome,outcome==='caught'?'lost':'escaped')
  if(fps===18&&outcome==='escaped')assert.deepEqual(struck,[true,true])
  assert.equal(pull.way,1)
  if(attempt!=='timed'){
   assert(Number.isFinite(snag))
   assert.equal(pull.dial.hits,attempt==='none'?0:4)
  }
  assert.equal(hits,outcome==='escaped'?1:3)
  assert.equal(losses,outcome==='escaped'?0:1)
  if(fps===18&&speed===11&&outcome==='caught'){
   assert(wrapped,'Middle arm did not wrap twice against the hull')
   assert.equal(loaded,7,'Each wrist must press against both sides, the rail and keel')
   assert(closed,'Jaw never closed')
  }
  assert(!pull.active&&overlay.hidden&&undertowField.value.z===0)
 }
}
assert(socketsVerified,'No visible mantle during the encounter')
console.log('54 trials including both currents, close entry, helm lock, timed escape, missed strikes, drawdown, attached eyes, hull clearance and jaw closure OK')
