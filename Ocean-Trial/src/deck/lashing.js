import * as T from 'three'

// The clevises and seizings stay fixed. The upper turns follow the load,
// with a height correction between the splice and the chafing strip.
function weights(g){
 if(g.hasAttribute('skinIndex'))return
 const p=g.getAttribute('position')
 const indices=new Uint16Array(4*p.count),weights=new Float32Array(4*p.count)
 for(let i=0;i<p.count;i++){
  const follow=T.MathUtils.smoothstep(p.getY(i),.232,.843)
  indices[i*4+1]=1
  weights[i*4]=1-follow;weights[i*4+1]=follow
 }
 g.setAttribute('skinIndex',new T.BufferAttribute(indices,4))
 g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
}

export function tieDown(bin,scene,material,index){
 const fixed=new T.Bone(),cargo=new T.Bone()
 fixed.name='Deck fastening';cargo.name='Secured load'
 fixed.add(cargo);bin.add(fixed)
 const line=scene.getObjectByName('HawserX').geometry
 weights(line)
 const tip=new T.Bone()
 cargo.add(tip)
 const rope=new T.SkinnedMesh(line,material)
 rope.name='Cross lashing'
 rope.castShadow=rope.receiveShadow=true
 rope.frustumCulled=false
 // Blender authored the paths directly in the rest frame of the pallet.
 rope.bind(new T.Skeleton([fixed,tip],[new T.Matrix4(),new T.Matrix4()]),new T.Matrix4())
 bin.add(rope)
 let roll=0,pitch=0,vr=0,vp=0
 function atHeight(y){
  tip.position.y=y-.865
 }
 function reset(){
  roll=pitch=vr=vp=0
  cargo.rotation.set(0,0,0);cargo.position.set(0,0,0)
 }
 function move(dt,force,settle){
  const high=tip.position.y>-.06
  const frequency=(high?6.75:8.65)+.31*(index%4)
  const mass=high?1:.68
  // A restrained pallet rolls about its foot. Short substeps
  // keep the tie-down stable at low frame rates and during a crash stop.
  const steps=Math.max(1,Math.ceil(dt*100)),h=dt/steps
  for(let j=0;j<steps;j++){
   vr+=((mass*force.roll-roll)*frequency*frequency-1.28*frequency*vr)*h
   vp+=((mass*force.pitch-pitch)*frequency*frequency-1.31*frequency*vp)*h
   roll=T.MathUtils.clamp(roll+h*vr,-.027,.027)
   pitch=T.MathUtils.clamp(pitch+h*vp,-.021,.021)
  }
  cargo.rotation.set(pitch,0,roll)
  cargo.position.y=settle+.58*Math.abs(roll)+.57*Math.abs(pitch)
 }
 return {cargo,atHeight,reset,move}
}

export function loadForces(boat,U){
 const force={pitch:0,roll:0}
 let lastPitch=boat.rotation.x,lastRoll=boat.rotation.z,warm=false
 const limit=x=>T.MathUtils.clamp(x,-.57,.57)
 return dt=>{
  if(!dt)return force
  const {x,z}=boat.rotation
  const pitchRate=warm?limit((x-lastPitch)/dt):0
  const rollRate=warm?limit((z-lastRoll)/dt):0
  lastPitch=x;lastRoll=z;warm=true
  const {x:thrust,y:helm}=U.drive.value
  const underway=Math.min(1,Math.abs(U.vel.value))
  const gain=.47+.53*underway
  force.roll=gain*(.117*z-.056*rollRate)+.016*helm*underway
  force.pitch=gain*(.098*x-.048*pitchRate)-.0027*thrust
  return force
 }
}
