import * as T from 'three'
import {pressure} from './pressure.js'
import {hatchLeaves} from './deck-layout.js'

const {smoothstep,clamp}=T.MathUtils
const opening=2.36,closing=2.74,stagger=.19

// Two eyes per leaf. The cylinder stays on its pin, the chrome rod follows
// the moving clevis. Both parts overlap inside the cylinder over the full stroke.
function hydraulics(part,deck,leaf){
 const pairs=[-1,1].map(s=>{
  const x=s*1.398
  const cylinder=part('Ram',deck,x,2.554,leaf.hinge-leaf.side*.31)
  const rod=part('RamRod',deck,x,0,0)
  return {cylinder,rod}
 })
 const v=new T.Vector3(),Y=new T.Vector3(0,1,0)
 return pivot=>{
  for(const {cylinder,rod} of pairs){
   rod.position.set(cylinder.position.x,-.148,-leaf.side*.79)
    .applyQuaternion(pivot.quaternion).add(pivot.position)
   v.subVectors(rod.position,cylinder.position)
   rod.scale.y=(v.length()-.49)/.536
   cylinder.quaternion.setFromUnitVectors(Y,v.normalize())
   rod.quaternion.setFromUnitVectors(Y,v.negate())
  }
 }
}

function plate(pivot,leaf){
 const c=document.createElement('canvas')
 c.width=160;c.height=96
 const ctx=c.getContext('2d')
 ctx.fillStyle='#233238';ctx.fillRect(0,0,160,96)
 ctx.strokeStyle='#908568';ctx.lineWidth=3;ctx.strokeRect(5,5,150,86)
 ctx.fillStyle='#eadbb4';ctx.font='bold 77px Bahnschrift, monospace'
 ctx.textAlign='center';ctx.fillText('0'+leaf.number,80,75)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const tag=new T.Mesh(new T.PlaneGeometry(.43,.258),new T.MeshStandardMaterial({map,roughness:.6}))
 tag.position.set(0,-.184,-leaf.side*.855)
 tag.rotation.x=Math.PI/2
 if(leaf.side>0)tag.rotateZ(Math.PI)
 pivot.add(tag)
 // The original GLB did not stencil its aftermost cover.
 if(leaf.number===1){
  const top=tag.clone()
  top.position.set(-1.22,.094,-.753)
  top.rotation.set(-Math.PI/2,0,Math.PI/2)
  pivot.add(top)
 }
}

export function hatchControl(hatches,deck,U){
 const angles=new Float32Array(6)
 U.hatchAngles={value:angles}
 const leaves=[],seal=pressure(deck,U)
 const center=()=>hatchLeaves[current*2].hinge-1.506
 let current=-1,cursor=0,travel=0,rate=0,wait=0,delivered=false
 function install(part){
  for(const leaf of hatchLeaves){
   const i=leaf.number-1,pivot=hatches[i]
   if(i%2===0)part('Well',deck,0,2.423,leaf.hinge-1.506)
   part('Stiffener',pivot,0,-.105,-leaf.side*.753)
   plate(pivot,leaf)
   const drive=hydraulics(part,deck,leaf)
   drive(pivot)
   leaves.push({pivot,drive,leaf})
  }
 }
 function blocked(row){return (row>>1)===current}
 function receive(){delivered=true}
 function update(dt,hauling,bays,sound){
  seal.update(dt)
  if(current<0&&(hauling||delivered)){
   for(let j=0;j<3;j++){
    const pair=(cursor+j)%3
    if(bays.some(b=>b.bin.visible&&(b.row>>1)===pair))continue
    current=pair;cursor=(pair+1)%3
    sound?.hatch?.(true)
    break
   }
  }
  if(current<0)return
  // Even a 10x practice winch completes the stroke. An actual cancellation
  // reverses from the current position, without crediting any cargo.
  if(delivered){wait=2.94;delivered=false}
  const open=hauling||wait>0
  if(travel>=1)wait=Math.max(0,wait-dt)
  const goal=open?1/opening:-1/closing
  rate+=(goal-rate)*(1-Math.exp(-dt*11))
  const before=travel
  travel=clamp(travel+dt*rate,0,1)
  if(before<.118&&travel>=.118)seal.vent(center(),true,sound)
  if(before>=.118&&travel<.118)seal.vent(center(),false,sound)
  if(travel>=1||travel<=0)rate=0
  for(let j=0;j<2;j++){
   const i=current*2+j,{pivot,leaf,drive}=leaves[i]
   const u=smoothstep(travel,j*stagger/2,1-(1-j)*stagger/2)
   const angle=leaf.side*u*(i===0 ? .92 : 1.34)
   angles[i]=pivot.rotation.x=angle
   pivot.position.z=leaf.hinge-leaf.side*.155*(1-Math.cos(angle))
   drive(pivot)
  }
  if(!open&&travel===0){
   current=-1
   sound?.hatch?.(false)
  }
 }
 return {install,receive,update,blocked,get closed(){return current<0},
  get center(){return center()},get travel(){return travel}}
}
