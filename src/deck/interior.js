import * as T from 'three'

// Each inventory unit gets a separate, supported package. These are
// transport cases only. Opening a deck locker still reveals the actual goods.
const wrapping={
 coffee:'Canvas',parts:'Dunnage',cable:'Dunnage',rope:'Canvas',
 oil:'Transit',fuel:'Transit',water:'Dunnage',med:'Packet',
 tools:'Transit',battery:'Transit',food:'Packet'
}
const floor=2.474
// Keep the timber runners below the stiffeners and inside both ram tracks.
// The middle row turns a quarter turn to interlock with the outer two.
function plan(capacity){
 const rows=capacity<=20?[3,4,3]:capacity<=24?[4,4,4]:capacity<=28?[5,4,5]:[4,4,4]
 const layers=Math.ceil(capacity/rows.reduce((a,b)=>a+b,0))
 const height=.636/layers,slots=[]
 let z=-1.11
 for(const cols of rows){
  const width=2.54/cols,depth=capacity<=20?(cols===3?.696:.828):.74
  for(let layer=0;layer<layers;layer++){
   for(let col=0;col<cols;col++){
    slots.push({x:(col-(cols-1)*.5)*width,y:floor+layer*height,z:z+depth*.5,
     width:width-.024,depth:depth-.026,height,turn:cols>3,layer})
   }
  }
  z+=depth
 }
 return slots
}

// Darken only contact edges that have a neighbour. Tall stacks also
// shade the lids of lower boxes next to them. Recomputed on load changes.
function contacts(slot,slots){
 const sides=[0,0,0,0]
 for(const s of slots){
  if(s.y<slot.y)continue
  const dx=s.x-slot.x,dz=s.z-slot.z
  const gapX=Math.abs(dx)-(slot.width+s.width)/2
  const gapZ=Math.abs(dz)-(slot.depth+s.depth)/2
  const strength=s.y>slot.y?1:.28
  if(gapX>0&&gapX<.04&&gapZ<0)sides[dx>0?0:1]=strength
  if(gapZ>0&&gapZ<.04&&gapX<0)sides[dz>0?2:3]=strength
 }
 return sides
}

// Blender stores the finish and edge mask in the two UV channels. Sample
// grain in package space, lighting in hold space, so neither swims at sea.
function surfaces(U){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.15})
 m.onBeforeCompile=shader=>{
  shader.uniforms.fibre=U.tex
  const vary=`varying vec3 packPoint, bayPoint, bayNormal;
varying vec2 finishData;
varying vec4 sideGap, blocked;
`
  shader.vertexShader='attribute vec4 neighbours;\n'+vary+shader.vertexShader.replace('#include <begin_vertex>',`
#include <begin_vertex>
packPoint=position+vec3(instanceMatrix[3].x,0.,instanceMatrix[3].z)*.47;
bayPoint=(instanceMatrix*vec4(position,1.)).xyz;
bayNormal=normalize(mat3(instanceMatrix)*normal);
vec2 extent=abs(instanceMatrix[0].xz)*.404+abs(instanceMatrix[2].xz)*.308;
vec2 rel=bayPoint.xz-instanceMatrix[3].xz;
sideGap=extent.xxyy-vec4(rel.x,-rel.x,rel.y,-rel.y);
blocked=neighbours;
finishData=uv;`)
  shader.fragmentShader=vary+'uniform sampler2D fibre;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
#include <color_fragment>
vec2 grain=packPoint.xz+packPoint.y*vec2(.43,1.34);
vec3 dust=texture2D(fibre,grain*.74).rgb;
float rub=texture2D(fibre,grain*.099).r;
float kind=finishData.x;
float bevel=1.-finishData.y;
float gloss=.54, metal=.34;
vec3 base=diffuseColor.rgb;
if(kind>.5 && kind<1.5){
 float growth=texture2D(fibre,vec2(grain.x*.038,grain.y*.63+.024*rub)).r;
 base*=.59+.54*growth+.18*rub;
 gloss=.78;metal=0.;
}else if(kind>1.5 && kind<2.5){
 base*=.84+.22*rub-.21*bevel;
 gloss=.88;metal=0.;
}else if(kind>2.5 && kind<3.5){
 float chip=smoothstep(.62,.88,dust.g*.57+.35*rub+.22*bevel);
 base=mix(base,vec3(.26,.194,.135),chip);
 gloss=.41;metal=.44;
}else if(kind>3.5){
 base*=.66+.28*rub+.14*dust.g;
 gloss=.94;metal=0.;
}
float foot=smoothstep(.0,.087,packPoint.y);
float ao=(.37+.63*foot)*(.56+.44*smoothstep(2.48,3.06,bayPoint.y));
float edgeShade=dot(blocked,exp(-max(sideGap,vec4(0.))*14.));
ao*=exp(-.66*edgeShade);
ao*=1.-.18*smoothstep(.96,1.25,abs(bayPoint.x));
diffuseColor.rgb=base*(.79+.25*dust.r+.12*rub);`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(gloss+.2*(dust.b-.5),.27,1.);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=metal;')
   .replace('#include <opaque_fragment>',`
// Short throw from the caged lamps. The two pools follow the hull
// without adding a pair of point lights to every material in the scene.
vec3 lamp=vec3(sign(bayPoint.x)*1.51,3.055,.18)-bayPoint;
float falloff=1./(.21+dot(lamp,lamp));
float facing=max(0.,dot(normalize(bayNormal),normalize(lamp)));
vec3 ambient=vec3(.042,.059,.083)+vec3(1.,.54,.23)*(.133+.30*facing)*falloff;
outgoingLight=ao*(outgoingLight+diffuseColor.rgb*ambient);
#include <opaque_fragment>`)
 }
 return m
}

export function holdInterior(deck,scene,U){
 const hold=new T.Group()
 hold.name='Hold interior'
 deck.add(hold);hold.visible=false
 const material=surfaces(U),batches=new Map()
 for(const type of new Set(Object.values(wrapping))){
  const geometry=scene.getObjectByName(type).geometry
  geometry.computeBoundingBox()
  const offset=geometry.boundingBox.getCenter(new T.Vector3())
  geometry.translate(-offset.x,-geometry.boundingBox.min.y,-offset.z)
  geometry.setAttribute('neighbours',new T.InstancedBufferAttribute(new Float32Array(34*4),4))
  const batch=new T.InstancedMesh(geometry,material,34)
  batch.name=type;batch.castShadow=batch.receiveShadow=true
  batch.userData.size=geometry.boundingBox.getSize(new T.Vector3())
  hold.add(batch);batches.set(type,batch)
 }
 const bulb=new T.MeshBasicMaterial({color:0xffda94})
 const lens=new T.BoxGeometry(.055,.07,.42)
 const halo=new T.Mesh(new T.PlaneGeometry(1.16,.82),new T.ShaderMaterial({
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;
   void main(){
    vec2 p=abs(v-.5);p.x=max(0.,p.x-.11);
    gl_FragColor=vec4(1.,.59,.22,.31*exp(-dot(p,p)*39.));
   }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false
 }))
 for(const side of [-1,1]){
  const lit=new T.Mesh(lens,bulb)
  lit.position.set(side*1.535,3.055,.18)
  hold.add(lit)
  const glow=halo.clone()
  glow.position.set(side*1.477,3.055,.18)
  glow.rotation.set(-.61,-side*Math.PI/2,0,'YXZ')
  hold.add(glow)
 }
 const wash=new T.Mesh(new T.PlaneGeometry(2.97,2.6),new T.ShaderMaterial({
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;
  void main(){
   vec2 q=vec2(min(v.x,1.-v.x)*3.8,(v.y-.43)*2.5);
   gl_FragColor=vec4(.96,.54,.23,.24*exp(-3.4*dot(q,q)));
  }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false
 }))
 wash.rotation.x=-Math.PI/2;wash.position.y=floor
 hold.add(wash)
 const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.ShaderMaterial({
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 v;
   void main(){
    vec2 p=abs(v-.5);
    gl_FragColor=vec4(.017,.012,.009,.83*(1.-smoothstep(.34,.5,max(p.x,p.y))));
   }`,transparent:true,depthWrite:false
 }),14)
 shadows.name='Stack shadows';shadows.renderOrder=2
 hold.add(shadows)
 const m=new T.Matrix4(),scale=new T.Vector3(),tint=new T.Color()
 function fill(center,items,capacity){
  hold.position.z=center
  hold.visible=true
  const slots=plan(capacity).slice(0,items.length)
  shadows.count=0
  for(const b of batches.values())b.count=0
  for(const [i,id] of items.entries()){
   const {x,y,z,width,depth,height,turn,layer}=slots[i]
   const batch=batches.get(wrapping[id]),size=batch.userData.size
   const angle=(turn?Math.PI/2:0)+(i%3===1?Math.PI:0)
   scale.set((turn?depth:width)/size.x,height/size.y,(turn?width:depth)/size.z)
   m.makeRotationY(angle).scale(scale).setPosition(x,y,z)
   batch.setMatrixAt(batch.count,m)
   batch.geometry.attributes.neighbours.setXYZW(batch.count,...contacts(slots[i],slots))
   const shade=.93+.08*Math.sin(i*2.53+center)
   batch.setColorAt(batch.count++,tint.setRGB(shade,shade*.984,shade*.96))
   if(!layer){
    m.makeScale(width+.15,1,depth+.15).setPosition(x,floor+.002,z)
    shadows.setMatrixAt(shadows.count++,m)
   }
  }
  for(const b of [...batches.values(),shadows]){
   b.visible=b.count>0
   if(!b.visible)continue
   b.instanceMatrix.needsUpdate=true
   if(b.instanceColor){
    b.instanceColor.needsUpdate=true
    b.geometry.attributes.neighbours.needsUpdate=true
   }
   b.computeBoundingSphere()
  }
 }
 return {fill,close(){hold.visible=false}}
}
