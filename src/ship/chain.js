import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
// Only overdrive speeds need extra payout time.
export const dropSeconds=speed=>1+.75*T.MathUtils.smoothstep(Math.abs(speed)*1.94384,22,33)

// Two falls run through the head block. The bridle pays out only as the
// block descends. Re-use the same geometry for both sides and every haul.
export function cargoLine(scene,boat,{jib,block,rotate}){
 const V=T.Vector3,up=new V(0,1,0),smooth=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp
 const n=16,temp=new T.Object3D(),parts=[]
 for(let i=0;i<3;i++){
  const points=[]
  for(let j=0;j<=20;j++){
   const a=2*Math.PI*(i/3+j/10)
   points.push(new V(.012*Math.cos(a),j/20-.5,.012*Math.sin(a)))
  }
  const strand=new T.TubeGeometry(new T.CatmullRomCurve3(points),20,.016,5)
  const color=new T.Color([0xcbb487,0x776650,0xb49d72][i])
  const colors=new Float32Array(strand.attributes.position.count*3)
  for(let j=0;j<colors.length;j+=3)color.toArray(colors,j)
  strand.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(strand)
 }
 const ropes=new T.InstancedMesh(mergeGeometries(parts),
  new T.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.66}),4*n)
 ropes.name='Vinç palangası';ropes.frustumCulled=false;scene.add(ropes)
 const clamps=new T.InstancedMesh(mergeGeometries([
  new T.TorusGeometry(.078,.023,7,16).translate(0,.048,0),
  new T.CylinderGeometry(.059,.069,.091,8).translate(0,-.037,0)
 ]),new T.MeshStandardMaterial({color:0xda8b29,roughness:.41,metalness:.43}),2)
 clamps.visible=false;clamps.frustumCulled=false;clamps.name='Yük kilitleri';scene.add(clamps)
 const p=new V(),q=new V(),delta=new V(),head=new V(),tip=new V(),eye=new V()
 const local=[new V(),new V()],ends=[new V(),new V()],releaseEyes=[new V(),new V()],bounds=new T.Box3()
 const rest=new V(),goal=new V(),offset=new V(),released=new V()
 let last=null,attach=null,elapsed=0,yaw=0,lift=0,paid=0,rewind=0,returnFrom=0,swivel=0
 const motion={side:0,tension:0,latch:false,paid:0}
 function rig(object){
  elapsed=0;last=object
  boat.worldToLocal(p.copy(object.position))
  motion.side=p.x<0?-1:1
  object.worldToLocal(boat.localToWorld(p.set(motion.side*2.9,4,clamp(p.z,-12,7))))
  attach=object
  if(object.name==='wreck'){
   const sign=p.x>0?1:-1
   attach=object.children[sign>0?1:0]
   for(let i=0;i<2;i++)local[i].set(sign*3.6,5.84,sign*3.7+(i-.5)*1.9)
  }else{
   if(!object.geometry.boundingBox)object.geometry.computeBoundingBox()
   bounds.copy(object.geometry.boundingBox)
   const big=object.name==='container',drum=object.name==='drum'
   const face=object.localToWorld(q.set(0,1,0)).y>=object.position.y?1:-1
   const y=face>0?bounds.max.y:bounds.min.y
   for(let i=0;i<2;i++){
    const s=i?1:-1
    if(big)local[i].set((p.x>0?1:-1)*object.userData.lockX,y,s*1.13)
    else if(drum)local[i].set(.449*s,object.userData.axisY+face*.295,0)
    else local[i].set(.338*s,y,p.z>0?.48:-.48)
   }
  }
 }
 function strand(a,b,sag,swing,width){
  p.copy(a)
  for(let i=1;i<=n;i++){
   const f=i/n,bow=4*f*(1-f)
   q.lerpVectors(a,b,f)
   q.y-=sag*bow
   q.x+=swing*bow;q.z+=.45*swing*bow
   delta.subVectors(q,p)
   temp.position.lerpVectors(q,p,.5)
   temp.scale.set(width,delta.length()+.005,width)
   temp.quaternion.setFromUnitVectors(up,delta.normalize())
   temp.updateMatrix();ropes.setMatrixAt(ropes.count++,temp.matrix)
   p.copy(q)
  }
 }
 let connected=false
 return (object,dt,time,duration=10)=>{
  motion.latch=false
  if(last&&last!==object){
   last.userData.tension=0;last=null;connected=false
   boat.worldToLocal(released.copy(block.position))
   for(let i=0;i<2;i++)boat.worldToLocal(releaseEyes[i].copy(ends[i]))
   returnFrom=paid;rewind=0
  }
  let targetYaw=0,targetLift=0,tension=0
  if(object){
   if(last!==object)rig(object)
   elapsed=time??elapsed+dt
   for(let i=0;i<2;i++)attach.localToWorld(ends[i].copy(local[i]))
   goal.lerpVectors(ends[0],ends[1],.5)
   const heavy=object.name==='container'||object.name==='wreck'
   goal.y=Math.max(ends[0].y,ends[1].y)+(heavy?1.49:.93)
   boat.worldToLocal(p.copy(goal))
   const reach=Math.hypot(p.x,p.z+.601)
   targetYaw=clamp(Math.atan2(-p.x,-p.z-.601),-1.6,1.6)
   targetLift=clamp(Math.acos(clamp((reach-.25)/10.95,0,1))-.089,.03,.76)
   // Short upgraded hauls compress the lowering phase, not the motor speed.
   const land=Math.min(2.45,duration*.36)
   paid=smooth(elapsed,land*.17,land)
   if(!connected&&elapsed>=land){connected=true;motion.latch=true}
   const bite=smooth(elapsed,land,land+Math.min(.61,duration*.15))
   tension=bite*(.87+.13*Math.sin(5.2*elapsed))
   object.userData.tension=tension
   goal.y+=tension*(heavy?.48:.31)
  }else{
   rewind=Math.min(1,rewind+dt/1.09)
   paid=returnFrom*(1-smooth(rewind,0,1))
   if(paid>0){boat.localToWorld(goal.copy(released));goal.y+=Math.sin(rewind*Math.PI)*1.22}
   if(rewind<.64){targetYaw=yaw;targetLift=lift}
  }
  const slew=(v,to,rate)=>v+clamp((to-v)*(1-Math.exp(-dt*4.4)),-rate*dt,rate*dt)
  yaw=slew(yaw,targetYaw,.84)
  // Stay under the mast stays until clear of the centreline.
  lift=slew(lift,Math.min(targetLift,.014+.78*smooth(Math.abs(yaw),.17,.57)),.49)
  rotate(yaw,lift)
  head.set(0,.97,-10.908).applyMatrix4(jib.matrixWorld)
  rest.copy(head);rest.y-=1.634
  block.position.copy(rest)
  if(paid>0){
   block.position.lerp(goal,object?paid:1-smooth(rewind,0,1))
   if(object)block.position.y+=Math.sin(Math.PI*paid)*.64
  }
  const slack=paid*(1-tension)
  const sway=.083*slack*Math.sin(elapsed*4.5)
  block.position.x+=sway
  delta.subVectors(head,block.position).normalize()
  block.quaternion.setFromUnitVectors(up,delta)
  swivel+=dt*(yaw-swivel)*3
  block.rotateY(boat.rotation.y+swivel)
  block.updateMatrixWorld()
  ropes.count=0
  for(let i=0;i<2;i++){
   const side=i?1:-1
   offset.set(side*.123,.97,-10.908).applyMatrix4(jib.matrixWorld)
   tip.set(side*.123,.147,0).applyMatrix4(block.matrixWorld)
   strand(offset,tip,Math.min(.66,tip.distanceTo(offset)*.074)*slack,sway,.96)
  }
  const spread=smooth(paid,.12,.98)
  clamps.visible=spread>.005
  if(clamps.visible){
   tip.set(0,-.58,0).applyMatrix4(block.matrixWorld)
   for(let i=0;i<2;i++){
    if(object)eye.copy(ends[i])
    else{
     boat.localToWorld(eye.copy(releaseEyes[i]))
     offset.set((i-.5)*.31,-1.17,0).applyMatrix4(block.matrixWorld)
     eye.lerp(offset,smooth(rewind,0,.54))
    }
    eye.lerp(tip,1-spread)
    strand(tip,eye,.21*spread*(1-tension),sway*.53,.86)
    temp.position.copy(eye);temp.scale.setScalar(spread)
    temp.quaternion.setFromUnitVectors(up,delta.subVectors(tip,eye).normalize())
    temp.updateMatrix();clamps.setMatrixAt(i,temp.matrix)
   }
   clamps.instanceMatrix.needsUpdate=true
  }
  ropes.instanceMatrix.needsUpdate=true
  motion.tension=tension;motion.paid=paid
  return motion
 }
}

// A cast stockless anchor. The head pivots on the shank as the rode takes load.
function stockless(){
 const root=new T.Group(),head=new T.Group()
 root.name='Baş çapa'
 root.add(head);head.position.y=-1.02
 const iron=0x52616a,edge=0x93a1a1,dark=0x313d43,rust=0x925635
 const size=256,texels=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const grain=Math.sin(x*156.37+y*91.7)*5871.6
  const spots=Math.sin(.21*x+.06*y)+Math.sin(.33*y-.04*x)+.72*Math.sin(x*.063+y*.15)
  const oxide=T.MathUtils.smoothstep(spots+1.8*(grain-Math.floor(grain)),2.35,3.81)
  const base=169+82*(grain-Math.floor(grain))
  texels.set([base,base*(1-oxide*.63),base*(1-oxide*.84),255],(y*size+x)*4)
 }
 const metalMap=new T.DataTexture(texels,size,size)
 metalMap.wrapS=metalMap.wrapT=T.RepeatWrapping
 metalMap.generateMipmaps=true;metalMap.minFilter=T.LinearMipmapLinearFilter
 metalMap.magFilter=T.LinearFilter;metalMap.needsUpdate=true
 const metal=new T.MeshStandardMaterial({map:metalMap,bumpMap:metalMap,bumpScale:.0035,vertexColors:true,roughness:.44,metalness:.49})
 // Batch the moving head and shank separately, with worn edges and darker recesses.
 function casting(group,build){
  const parts=[]
  function part(g,c,x=0,y=0,z=0){
   if(g.index)g=g.toNonIndexed()
   g.translate(x,y,z)
   const pos=g.attributes.position,colors=new Float32Array(pos.count*3)
   const color=new T.Color(c)
   for(let i=0;i<pos.count;i++){
    g.attributes.uv.setXY(i,1.4*pos.getZ(i)+.76*pos.getX(i),1.4*pos.getY(i)-.34*pos.getX(i))
    const grain=Math.sin(45*pos.getX(i)+11*pos.getY(i)+26*pos.getZ(i))
    const shade=.91+.12*grain
    colors.set([color.r*shade,color.g*shade,color.b*shade],i*3)
   }
   g.setAttribute('color',new T.BufferAttribute(colors,3))
   parts.push(g)
  }
  function plate(points,depth,c,offset=0){
   const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)))
   const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.014,bevelSize:.012,bevelSegments:2})
   part(g.translate(0,0,-depth/2).rotateY(Math.PI/2),c,offset)
  }
  build(part,plate)
  const mesh=new T.Mesh(mergeGeometries(parts),metal)
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
 }
 casting(root,(part,plate)=>{
  part(new T.TorusGeometry(.105,.032,9,24).rotateY(Math.PI/2),edge,0,-.06)
  plate([[-.062,-.13],[.062,-.13],[.084,-.89],[.116,-1.01],[0,-1.13],[-.116,-1.01],[-.084,-.89]],.108,iron)
  for(const side of [-1,1]){
   part(new T.BoxGeometry(.022,.65,.04),edge,.068*side,-.55)
   part(new T.CylinderGeometry(.043,.043,.025,10).rotateZ(Math.PI/2),dark,side*.085,-.17)
  }
  part(new T.BoxGeometry(.16,.044,.16),rust,0,-.24)
 })
 casting(head,(part,plate)=>{
  plate([[-.42,.06],[-.32,-.13],[0,-.17],[.32,-.13],[.42,.06],[.26,.1],[-.26,.1]],.22,dark)
  part(new T.CylinderGeometry(.125,.125,.46,18).rotateX(Math.PI/2),iron)
  for(const s of [-1,1]){
   const cheek=[[.15,-.1],[.42,-.075],[.5,-.035],[.58,.08],[.64,.27],[.65,.38],[.56,.66],[.32,.32],[.305,.15],[.26,.105],[.16,.08]]
   plate(cheek.map(([z,y])=>[z*s,y]),.112,iron)
   plate([[.33,.005],[.45,.04],[.54,.53],[.4,.25]].map(([z,y])=>[s*z,y]),.042,edge,-.063)
   part(new T.BoxGeometry(.33,.11,.23).rotateX(-s*.22),iron,0,-.07,s*.36)
   part(new T.CylinderGeometry(.096,.096,.036,18).rotateZ(Math.PI/2),rust,s*.137)
   part(new T.CylinderGeometry(.069,.069,.046,8).rotateZ(Math.PI/2),edge,s*.164)
  }
 })
 return {root,head}
}

export function chain(boat){
 const {root,head}=stockless()
 boat.add(root)
 const oval=new T.TorusGeometry(.068,.019,7,18).scale(1,1.54,1)
 const stud=new T.CylinderGeometry(.014,.014,.115,7).rotateZ(Math.PI/2)
 const links=new T.InstancedMesh(mergeGeometries([oval,stud]),
  new T.MeshStandardMaterial({color:0x788085,roughness:.4,metalness:.62}),140)
 links.name='Çapa zinciri'
 links.frustumCulled=false;boat.add(links)
 const link=new T.Object3D(),down=new T.Vector3(0,-1,0)
 const hawse=new T.Vector3(-2.07,1.93,-20.36),stowed=hawse.clone().add(new T.Vector3(-.19,-.036,0))
 const cast=new T.Vector3(),bed=cast.clone(),p=cast.clone(),q=cast.clone(),dir=cast.clone(),end=cast.clone(),tip=cast.clone()
 let paid=0,wasDown=false,wet=false,angle=0,turn=0
 return (dt,dropped,age,descent,entry,onEntry)=>{
  if(dropped&&!wasDown){
   // Capture the release point. Freeze the seabed contact after the fall.
   boat.localToWorld(cast.set(-3.1,0,-20.36))
   bed.copy(cast);bed.y=-10.7
   wet=false
  }
  wasDown=dropped
  const u=Math.min(1,age/descent)
  if(dropped&&paid<1){
   // The iron carries forward momentum while falling. Limit the trailing
   // distance so the individual links still meet on long, fast drops.
   boat.localToWorld(p.set(-3.1,0,-20.36))
   dir.subVectors(p,cast);dir.y=0
   dir.multiplyScalar(.32*u).clampLength(0,9)
   bed.set(p.x-dir.x,-10.7,p.z-dir.z)
  }
  if(dropped)paid=Math.max(paid,u*u*(1.37-.37*u))
  else paid=Math.max(0,paid-dt*.78)
  boat.worldToLocal(end.copy(bed))
  const slack=Math.sin(Math.PI*paid)
  // Water resistance carries the iron a short distance in the direction of travel.
  end.z-=entry*.14*slack
  end.lerp(stowed,1-paid)
  end.x-=.27*slack
  root.position.copy(end)
  const target=Math.atan2(end.z-stowed.z,Math.max(.5,stowed.y-end.y))
  angle+=(target-angle)*(1-Math.exp(-dt*10))
  turn+=((paid*(.33+.11*Math.sin(age*4)*slack)-turn)*(1-Math.exp(-dt*8)))
  root.rotation.set(-angle,-.34+turn,-.12*slack,'YXZ')
  head.rotation.z+=((-.23*slack+.55*paid**5)-head.rotation.z)*(1-Math.exp(-dt*12))
  if(dropped&&!wet&&paid>0){
   root.localToWorld(tip.set(0,-1.15,0))
   wet=onEntry(tip)
  }
  // Feed each link out of the hawse as the distance to the moving eye increases.
  const bend=paid*(.22+.62*slack+Math.max(0,end.x-hawse.x)*.55)
  const length=hawse.distanceTo(end)+.16*bend
  const pitch=.166
  links.count=Math.min(links.instanceMatrix.count,Math.round(length/pitch))
  links.visible=links.count>0
  p.copy(end)
  for(let i=0;i<links.count;i++){
   const f=(i+1)/links.count
   q.copy(end).lerp(hawse,f)
   q.x-=4*f*(1-f)*bend
   q.y-=4*f*(1-f)*slack*.2
   dir.subVectors(p,q).normalize()
   link.position.lerpVectors(p,q,.5)
   link.quaternion.setFromUnitVectors(down,dir)
   link.rotateY((i%2)*Math.PI/2+.26+slack*.18*Math.sin(i*.19-age*5))
   link.updateMatrix()
   links.setMatrixAt(i,link.matrix)
   p.copy(q)
  }
  if(links.visible)links.instanceMatrix.needsUpdate=true
 }
}
