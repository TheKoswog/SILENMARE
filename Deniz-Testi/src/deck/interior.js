import * as T from 'three'

// The cutaway is shared by all three openings. Its 12 places are a visual
// sample of the manifest, never a second inventory. Leave the centre lane
// free for the last articles, clear of the cylinders and the end ladder.
const places=[0,3,8,11,1,2,9,10,7,4,6,5]
export function holdInterior(deck,loose,traveller){
 const hold=new T.Group()
 hold.name='Ambar içi'
 deck.add(hold);hold.visible=false
 const articles=[],materials=new Map()
 const bulb=new T.MeshBasicMaterial({color:0xffcd87})
 const lens=new T.BoxGeometry(.055,.07,.42)
 for(const side of [-1,1]){
  const lit=new T.Mesh(lens,bulb)
  lit.position.set(side*1.535,3.055,.18)
  hold.add(lit)
 }
 // Bake a small pool of warm light into the recess, without adding
 // shadow-casting lights to the rest of the ocean and ship.
 const wash=new T.Mesh(new T.PlaneGeometry(2.97,2.6),new T.ShaderMaterial({
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;
  void main(){
   vec2 q=vec2(min(v.x,1.-v.x)*2.8,(v.y-.43)*2.5);
   gl_FragColor=vec4(.92,.53,.21,.22*exp(-2.8*dot(q,q))+.021);
  }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false
 }))
 wash.rotation.x=-Math.PI/2;wash.position.y=2.475
 hold.add(wash)
 // A second, short-haul winch slides along the bottom chord. Measure
 // both ends in hold space, even while the main jib is slewing home.
 const wire=new T.InstancedMesh(new T.CylinderGeometry(.012,.012,1,7),
  new T.MeshStandardMaterial({color:0x8d8066,metalness:.26,roughness:.63}),places.length*2)
 wire.name='Askı halatları';wire.frustumCulled=false;wire.count=0;hold.add(wire)
 const anchor=new T.Vector3(),eye=new T.Vector3(),offset=new T.Vector3()
 const up=new T.Vector3(0,1,0),temp=new T.Object3D(),inverse=new T.Matrix4()
 let reach=8.97,target=reach,side=-1
 function carriage(dt){
  reach+=T.MathUtils.clamp(target-reach,-dt*2.92,dt*2.92)
  traveller.position.set(0,reach*.096-.289,-reach)
  traveller.updateWorldMatrix(true,false)
 }
 carriage(0)
 function sling(a,retract){
  const obj=a.obj
  for(const s of [-1,1]){
   anchor.set(s*.101,-.198,0).applyMatrix4(traveller.matrixWorld).applyMatrix4(inverse)
   eye.set(s*a.width*.31,a.height*.48,0).applyQuaternion(obj.quaternion).add(obj.position)
   eye.lerp(anchor,retract)
   offset.subVectors(eye,anchor)
   temp.position.lerpVectors(eye,anchor,.5)
   temp.scale.set(1,offset.length(),1)
   temp.quaternion.setFromUnitVectors(up,offset.normalize())
   temp.updateMatrix();wire.setMatrixAt(wire.count++,temp.matrix)
  }
 }
 function put(type,delay){
  const i=articles.length
  if(!loose[type]||i>=places.length)return
  const obj=loose[type].clone()
  if(!materials.has(obj.material)){
   const m=obj.material.clone()
   m.onBeforeCompile=obj.material.onBeforeCompile
   m.emissive.setHex(0xf2a45b);m.emissiveIntensity=.045
   materials.set(obj.material,m)
  }
  obj.material=materials.get(obj.material)
  const size=obj.geometry.boundingBox.getSize(new T.Vector3())
  const scale=Math.min(1.21,.604/size.x,.716/size.z,.613/size.y)
  obj.scale.setScalar(scale)
  obj.name='Ambardaki malzeme'
  const tile=places[i],base=2.476+scale*size.y*.5
  obj.position.set((tile%4-1.5)*.645,base,(Math.floor(tile/4)-1)*.776)
  obj.rotation.y=Math.sin(41*i)*.051
  obj.visible=delay==null
  hold.add(obj)
  articles.push({obj,base,delay,landed:delay==null,x:obj.position.x,
   height:size.y*scale,width:size.x*scale,age:0})
 }
 function open(center,stock,fraction,source){
  for(const a of articles)hold.remove(a.obj)
  articles.length=0
  target=-center-.851
  side=source&&deck.worldToLocal(offset.copy(source)).x>0?1:-1
  hold.position.z=center;hold.visible=true
  const n=Math.min(11,Math.ceil(12*fraction))
  for(let i=0;stock.length&&i<n;i++)put(stock[i%stock.length])
 }
 function receive(types,stock,fraction){
  if(!stock.length)return
  const after=Math.min(12,Math.max(articles.length+1,Math.ceil(12*fraction)))
  const incoming=types.length?types:stock
  const n=after-articles.length
  for(let i=0;i<n;i++)put(incoming[i%incoming.length],i*.36/Math.max(1,n-1))
 }
 function update(dt,control,sound){
  if(reach!==target)carriage(dt)
  if(control.closed){hold.visible=false;return}
  wire.count=0
  hold.updateWorldMatrix(true,false)
  traveller.updateWorldMatrix(true,false)
  inverse.copy(hold.matrixWorld).invert()
  let landed=false
  for(const a of articles){
   if(a.delay==null||control.travel<.997)continue
   a.age+=dt
   const elapsed=a.age-a.delay
   if(elapsed<0)continue
   const {obj,base}=a
   obj.visible=true
   // First lift above the rail, then swing in over the coaming. Ease off
   // the drum before the weight reaches the floor and recover the slings.
   const hoist=T.MathUtils.smoothstep(elapsed,0,.69)
   const swing=T.MathUtils.smootherstep(elapsed,.56,1.49)
   const u=T.MathUtils.clamp((elapsed-1.39)/.825,0,1)
   const after=Math.max(0,elapsed-2.215)
   const h=1-T.MathUtils.smoothstep(u,0,1)
   obj.position.x=T.MathUtils.lerp(side*3.93,a.x,swing)
   obj.position.y=base+1.82*h+.145*(1-u*u)-4.51*(1-hoist)+.04*Math.sin(23*after)*Math.exp(-after*8)
   obj.rotation.z=side*h*(.084*Math.cos(elapsed*5.1)+.119*Math.sin(swing*6.28))
   if(!a.landed&&u>=1){
    a.landed=true
    if(!landed)sound?.stowed?.(obj.position.x*.3)
    landed=true
   }
   if(after>.31){obj.position.y=base;a.delay=null}
   else sling(a,T.MathUtils.smoothstep(after,0,.307))
  }
  if(wire.count)wire.instanceMatrix.needsUpdate=true
 }
 return {open,receive,update}
}
