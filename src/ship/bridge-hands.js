import {skinMaterial,forearm} from './bridge-arm.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import port from '../../assets/models/hands/left.glb' with {type:'bytes'}
import starboard from '../../assets/models/hands/right.glb' with {type:'bytes'}

const V=T.Vector3,Q=T.Quaternion,smooth=T.MathUtils.smoothstep

// WebXR generic-hand supplies independent world-space joints. Preserve the
// inverse bind matrices and rebuild chains so that each knuckle carries its tip.
async function rig(bytes,side,skin,U){
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer,'')
 const bones={},palm=new T.Group(),root=new T.Group()
 scene.traverse(o=>{
  if(o.isBone)bones[o.name]=o
  if(o.isSkinnedMesh){o.frustumCulled=false}
 })
 palm.add(scene)
 scene.applyMatrix4(new T.Matrix4().makeBasis(new V(0,0,side),new V(0,-1,0),new V(side,0,0)).invert())
 scene.position.sub(bones.wrist.getWorldPosition(new V()))
 palm.updateMatrixWorld(true)
 const joints=[]
 for(const [i,name] of ['thumb','index-finger','middle-finger','ring-finger','pinky-finger'].entries()){
  let parent=bones.wrist
  for(const [k,segment] of ['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'].entries()){
   const joint=bones[name+'-'+segment]
   if(!joint)continue
   parent.attach(joint)
   const axis=new V(1,0,0).applyQuaternion(parent.getWorldQuaternion(new Q()).invert())
   const close=new V(0,0,side).applyQuaternion(parent.getWorldQuaternion(new Q()).invert())
   if(k<4)joints.push({joint,axis,close,i,k,rest:joint.quaternion.clone()})
   parent=joint
  }
 }
 const turn=new Q(),tip=bones['index-finger-tip']
 // The thumb crosses from the side of the palm. Fit its three actual
 // phalanges separately in the palm frame, preserving each segment length.
 const thumb=joints.filter(j=>!j.i)
 const thumbBase=bones.wrist.getWorldQuaternion(new Q())
 function opposition(directions){
  const parent=thumbBase.clone(),delta=new Q()
  return thumb.map(({joint,rest},j)=>{
   const dir=joint.children[0].position.clone().normalize().applyQuaternion(rest).applyQuaternion(parent)
   const [x,y,z]=directions[j]
   delta.setFromUnitVectors(dir,new V(side*x,y,z).normalize())
   const q=parent.clone().invert().multiply(delta).multiply(parent).multiply(rest)
   parent.multiply(q)
   return q
  })
 }
 const relaxed=opposition([[-12,25,-16],[-4,26,-19],[2,11,-9]])
 const point=opposition([[-8,23,-20],[2,24,-22],[5,9,-11]])
 const wrapped=opposition([[-9,18,-25],[6,23,-24],[9,11,-3]])
 const cup=opposition([[-10,23,-21],[1,30,-16],[2,14,-6]])
 const fingers=joints.filter(j=>j.i)
 function curl(grip,reach,mug){
  const pose=mug?cup:grip?wrapped:point
  for(let j=0;j<thumb.length;j++)thumb[j].joint.quaternion.copy(relaxed[j]).slerp(pose[j],reach)
  for(const {joint,axis,close,i,k,rest} of fingers){
   let bend
   if(mug)bend=[.01,.74,1.46,.94][k]*[0,.72,.835,1.00,1.02][i]*(.59+.41*reach)
   else if(grip)bend=[.01,.52,1.39,.88][k]*[0,1.03,1.08,1.01,.82][i]*(.42+.58*reach)
   else if(i===1)bend=[0,.21,.31,.08][k]*(1-reach)+[0,-.055,.122,.047][k]*reach
   else bend=[.012,.57,1.02,.57][k]*(.63+.094*i)*(.67+.33*reach)
   joint.quaternion.copy(rest).premultiply(turn.setFromAxisAngle(axis,-bend))
   if(k===0&&i>1)joint.quaternion.premultiply(turn.setFromAxisAngle(close,reach*(i-1)*(mug?.060:.033)))
  }
 }
 const updateArm=forearm(palm,side,skin,U)
 root.add(palm)
 root.visible=false
 const leverPitch=new Q().setFromAxisAngle(new V(1,0,0),.22)
 const fwd=new V(),cross=new V(),up=new V(),mat=new T.Matrix4(),offset=new V()
 function place(target,grip,reach,mug,orientation){
  curl(grip,reach,mug)
  if(mug){
   fwd.set(.09,-.025,-1).applyQuaternion(mug.quaternion)
   up.set(-1,0,-.09).applyQuaternion(mug.quaternion)
  }else if(grip){
   fwd.set(orientation?-.085:.09,-.06,-1)
   up.set(-side*.12,1,-.06)
  }else{
   fwd.set(side*(-.25+.31*reach),.315+.17*reach,-1)
   up.set(side*(.51-.41*reach),1,.42)
  }
  if(orientation){fwd.applyQuaternion(orientation);up.applyQuaternion(orientation)}
  else if(grip&&!mug){fwd.applyQuaternion(leverPitch);up.applyQuaternion(leverPitch)}
  fwd.normalize();cross.crossVectors(fwd,up).normalize();up.crossVectors(cross,fwd)
  palm.quaternion.setFromRotationMatrix(mat.makeBasis(cross,fwd,up))
  if(mug){
   // The left thumb sits above the handle and the curled fingers below.
   offset.set(-.128,.064,.125).applyQuaternion(mug.quaternion)
   palm.position.copy(mug.position).add(offset)
  }else if(grip){
   palm.position.copy(target)
   if(orientation)palm.position.add(offset.set(.012,.040,.092).applyQuaternion(orientation))
   else palm.position.add(offset.set(-.015,.041,.094).applyQuaternion(leverPitch))
  }else{
   palm.worldToLocal(tip.getWorldPosition(offset))
   palm.position.copy(target).sub(offset.applyQuaternion(palm.quaternion))
  }
  const r=1-reach
  palm.position.x+=r*side*.065+side*.023*Math.sin(r*Math.PI)
  // Clear the wooden counter before extending the fingers.
  palm.position.y+=.027*Math.sin(r*Math.PI)-r*r*(mug?.48:.62)
  palm.position.z+=r*(2-r)*.33
  updateArm()
 }
 return {root,place,side}
}

export async function captainHands(U){
 const skin=skinMaterial(U)
 const [left,right]=await Promise.all([rig(port,-1,skin,U),rig(starboard,1,skin,U)])
 const root=new T.Group()
 root.add(left.root,right.root);root.name='Watch / hands'
 return {root,left,right}
}

export function interactions(helm,models,parts,controls,cue){
 const {left,right,root}=models,{Mug}=parts
 helm.add(root)
 const tilt=parts.Wheel.parent.quaternion.clone()
 const wrapWheel=new Q().setFromAxisAngle(new V(1,0,0),.72)
 const roll=new Q(),axle=new V(0,0,1)
 Mug.rotation.y=.53
 const origin=Mug.position.clone(),rest=Mug.quaternion.clone()
 const target=new V(),lip=new V(),angle=new T.Euler(),aim=new Q()
 let active,hand,button,age=0
 function reset(){
  if(active==='coffee'){
   Mug.position.copy(origin);Mug.quaternion.copy(rest);cue('stop')
  }
  left.root.visible=right.root.visible=false
  active=hand=button=null
 }
 function locate(){
  helm.worldToLocal(button.getWorldPosition(target))
  if(button.parent===parts.Keys)target.y-=.007
  if(active==='shaft'){
   // Clicking the pedestal still puts the hand on the moving grip.
   target.set(0,.108,0)
   helm.worldToLocal(parts.Lever.localToWorld(target))
  }
  if(active==='wheel'){
   const spoke=.89-parts.Wheel.rotation.z*.24
   roll.setFromAxisAngle(axle,-spoke).premultiply(tilt)
   target.set(0,.199*parts.Wheel.scale.y,0).applyQuaternion(roll).add(parts.Wheel.parent.position)
   roll.multiply(wrapWheel)
  }
  if(active.startsWith('vhf'))roll.copy(parts.Transceiver.quaternion)
  if(!['shaft','lever'].includes(active))target.z+=.002
 }
 function start(id){
  if(active==='coffee'||id==='focus')return
  const item=controls.find(o=>o.userData.action===(id==='shaft'?'lever':id))
  if(!item)return
  reset()
  button=item;active=id;age=0
  locate()
  hand=target.x<-.08?left:right
  hand.root.visible=true
  update(0)
 }
 function update(dt,pressed,look){
  if(!active)return
  const prev=age
  age+=dt
  if(active==='coffee'){
   if(age>=3.49){reset();return}
   for(const [time,sound] of [[.4,'lift'],[1.37,'sip'],[2.32,'breath'],[3.04,'set']])
    if(prev<time&&age>=time)cue(sound)
   const reach=smooth(age,0,.39)*(1-smooth(age,3.07,3.49))
   const lift=smooth(age,.4,1.34)*(1-smooth(age,2.16,3.04))
   const tilt=smooth(age,1.13,1.73)*(1-smooth(age,1.86,2.38))
   // Track the mouth in view space when looking down at the port desk.
   lip.set(-.021,-.17,-.257)
   if(look)lip.applyQuaternion(look)
   Mug.position.lerpVectors(origin,lip,lift)
   Mug.position.y+=.085*Math.sin(lift*Math.PI)
   Mug.position.z+=.061*Math.sin(lift*Math.PI)
   aim.setFromEuler(angle.set(.61*tilt,.53-.46*lift,-.065*tilt))
   Mug.quaternion.copy(aim)
   hand.place(null,true,reach,Mug)
   return
  }
  if(pressed===active)age=Math.min(age,.29)
  if(age>=.68){reset();return}
  locate()
  const reach=smooth(age,0,.235)*(1-smooth(age,.315,.68))
  hand.place(target,['lever','shaft','wheel'].includes(active),reach,null,active==='wheel'||active.startsWith('vhf')?roll:null)
 }
 return {start,reset,update,get active(){return active}}
}
