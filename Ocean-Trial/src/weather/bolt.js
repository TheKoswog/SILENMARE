import * as T from 'three'

// Camera-facing tapered channels. Keep the discharge in world space after ignition.
export function lightning(scene,U,random,thunder){
 let born=-100,next=18+20*random(),echo=0,cloud=false
 let nearby=false,closeAt=68+65*random(),kind='',decay=10,amplitude=1,repeat=0
 const flare=new T.PointLight(0xe3efff,0,105,2)
 scene.add(flare)
 // xy is the point of strongest exposure on the retina, z its dose and
 // w simulation age. The afterimage stays in screen space as the camera turns.
 const eye=U.exposure={value:new T.Vector4(.5,.5,0,10)}
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 const projected=new T.Vector3()
 let spine=[]
 function expose(camera,distance){
  const night=U.lightMix?.value.z??1
  const dose=nearby ? .78+.22*night : cloud ? .034 : .18*Math.min(1,230/distance)
  let weight=0
  eye.value.set(.5,.5,0,0)
  for(const point of spine){
   if(point.y<.2||point.y>140)continue
   projected.copy(point).project(camera)
   const {x,y,z}=projected
   if(z< -1||z>1||!Number.isFinite(x+y))continue
   const visible=1-T.MathUtils.smoothstep(Math.max(Math.abs(x),Math.abs(y)),.74,1.05)
   const focus=visible/(1+.86*(x*x+y*y))
   if(focus>weight){
    weight=focus
    eye.value.set(.5+.5*x,.5+.5*y,0,0)
   }
  }
  eye.value.z=dose*(.064+.936*weight)*(reduced?.matches ? .18 : 1)
 }
 const pending=[]
 const m=new T.ShaderMaterial({
 uniforms:{extinction:U.extinction,brightness:{value:0},age:{value:1}},
 transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
 vertexShader:`
 attribute vec3 channel;attribute vec3 tangentLine;
 varying float altitude;
 varying vec3 line;
 void main(){
  line=channel;
  vec4 mv=modelViewMatrix*vec4(position,1.);
  vec2 tangent=normalize((modelViewMatrix*vec4(tangentLine,0.)).xy+vec2(.00001));
  mv.xy+=vec2(-tangent.y,tangent.x)*channel.x*channel.y*16.;
  altitude=position.y;
  gl_Position=projectionMatrix*mv;
 }`,
 fragmentShader:`
 uniform float extinction,brightness,age;varying float altitude;
 varying vec3 line;
 void main(){
  float x=abs(line.x);
  float width=max(.025,.56*fwidth(line.x));
  float core=1.-smoothstep(.01,.038+width,x);
  float glow=.41*exp(-x*10.)+.084*exp(-x*3.8);
  float power=exp(-extinction*.63/max(.001,gl_FragCoord.w))*brightness*line.z*(1.-smoothstep(68.,161.,altitude))*(.55+.45*smoothstep(.07,.156,line.y)+.35*exp(-age*27.))*mix(.63,1.,smoothstep(.01,.17,line.y));
  gl_FragColor=vec4((vec3(.985,.99,1.)*core+vec3(.86,.91,1.)*glow)*power,1.);
 }`})
 const channel=new T.Mesh(new T.BufferGeometry(),m)
 channel.frustumCulled=false;channel.renderOrder=2;scene.add(channel)
 function ignite(start,hit){
  const verts=[],meta=[],indices=[],tangents=[]
  const roughness=.24+.29*random()
  const branches=kind==='fork'?14+Math.floor(random()*14):kind==='single'?1+Math.floor(random()*4):6+Math.floor(random()*9)
  function segment(a,b,depth,level){
   let pts=[a]
   function divide(v,w,n){
    if(!n){pts.push(w);return}
    let p=v.clone().lerp(w,.5),span=v.distanceTo(w)
    p.x+=(random()-.5)*span*roughness;p.z+=(random()-.5)*span*roughness
    p.y+=(random()-.5)*span*.14
    divide(v,p,n-1);divide(p,w,n-1)
   }
   divide(a,b,depth)
   if(level===0)spine=pts
   let width=[.278,.119,.06][level]*(nearby?.29:1)
   pts.forEach((p,i)=>{
    let f=i/(pts.length-1),j=verts.length/3
    let taper=level?1.-f*.86:1.-f*.39
    let energy=(.89+.21*random())*(level?(.62/level)*(1.-f*f):1.)
    for(let side of [-1,1]){
     tangents.push(...pts[Math.min(pts.length-1,i+1)].clone().sub(pts[Math.max(i-1,0)]).normalize().toArray());verts.push(...p.toArray());meta.push(side,width*taper,energy)
    }
    if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
   })
   if(level<2){
    let count=level?Math.floor(random()*4):branches
    for(let i=0;i<count;i++){
     let q=pts[Math.floor((.15+random()*.77)*pts.length)]
     let len=(level?9:kind==='fork'?57:32)*(.34+.72*random())
     let end=q.clone().add(new T.Vector3((random()-.5)*1.6*len,-len,(random()-.5)*1.4*len))
     end.y=kind==="fork"&&level===0&&i===0?-.9:Math.max(end.y,2)
     segment(q,end,level?4:6,level+1)
    }
   }
  }
  segment(start,hit,kind==='single'?8:9,0)
  channel.geometry.dispose()
  channel.geometry=new T.BufferGeometry()
  channel.geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  channel.geometry.setAttribute('channel',new T.Float32BufferAttribute(meta,3))
  channel.geometry.setAttribute('tangentLine',new T.Float32BufferAttribute(tangents,3));channel.geometry.setIndex(indices)
 }
 return (t,camera)=>{
  if(U.clearSky?.value>.3)next=Math.max(next,t+12)
  if(t>=next){
   let dir=camera.getWorldDirection(new T.Vector3());dir.y=0;dir.normalize()
   const spread=(random()>.5?1:-1)*Math.atan(camera.aspect*.42)*(.38+.53*random())
   dir.applyAxisAngle(new T.Vector3(0,1,0),spread)
   const choices=['sheet','sheet','single','fork','horizon'].filter(x=>x!==kind)
   nearby=t>=closeAt&&U.storm.value>.57&&random()<.44
   kind=nearby?'close':choices[Math.floor(random()*choices.length)]
   cloud=kind==='sheet'
   let distance=cloud?740+random()*1360:kind==='horizon'?610+random()*410:205+random()*284
   const hit=camera.position.clone().addScaledVector(dir,distance)
   if(nearby){
    // Keep clear of the hull even when the camera looks along its axis.
    const {x,y:yaw,z}=U.ship.value
    const abeam=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw))
    const aft=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw))
    const side=dir.dot(abeam)>0?-1:1
    hit.set(x,0,z).addScaledVector(abeam,side*(7+random()*4)).addScaledVector(aft,-10+random()*7)
    distance=hit.distanceTo(new T.Vector3(x,0,z))
    closeAt=t+115+random()*125
    flare.position.copy(hit);flare.position.y=5
   }
   hit.y=cloud?62:-3.8;U.strike.value.copy(hit)
   spine=[]
   if(!cloud)ignite(hit.clone().add(new T.Vector3((random()-.5)*(nearby?14:kind==="horizon"?196:96),186,(random()-.5)*(nearby?11:58))),hit)
   expose(camera,distance)
   born=t
   next=t+27+random()*38+30*(1-U.storm.value)
   // The channel stretches hundreds of metres above a nearby strike.
   // Its upper sections arrive later than the sharp initial report.
   const summit=spine[0]
   const ship=U.ship.value
   const rollTime=summit?T.MathUtils.clamp((Math.hypot(summit.x-ship.x,summit.y,summit.z-ship.z)-distance)/343,.08,.86):.49
   pending.push({at:t+distance/343,distance,kind,rollTime,hit})
   decay=cloud?2.9+random()*2.8:6+random()*9
   amplitude=cloud?.26+random()*.22:nearby?1:kind==='horizon'?.37:.59+.32*random()
   echo=.19+random()*.17
   repeat=kind==='fork'?.23+random()*.21:0
  }
  let age=t-born
  eye.value.w=age
  for(let i=pending.length-1;i>=0;i--){
   const event=pending[i]
   if(t<event.at)continue
   // The player may have rotated towards the strike during the delay.
   const dir=projected.copy(event.hit).sub(camera.position).normalize()
   const right=camera.matrixWorld.elements
   const pan=dir.x*right[0]+dir.y*right[1]+dir.z*right[2]
   thunder(event.distance,pan,event.kind,event.rollTime)
   pending.splice(i,1)
  }
  const soft=reduced?.matches
  const second=!soft&&age>echo?repeat*Math.exp(-(age-echo)*18):0
  const shock=nearby&&age<2.5?Math.exp(-age*4.6):0
  U.shock.value=shock
  const peak=soft ? .26 : 1
  const pulse=age<2.5?amplitude*(.83*Math.exp(-age*decay*1.28)+.17*Math.exp(-age*3.6))+second:0
  flare.intensity=nearby?peak*1940*pulse:0
  if(!soft&&shock>.001){
   camera.rotateZ(.015*shock*Math.sin(age*57))
   camera.rotateX(.009*shock*Math.sin(age*81))
   camera.rotateY(.006*shock*Math.cos(age*69))
   camera.updateMatrixWorld()
  }
  channel.visible=!cloud&&age<.62
  m.uniforms.age.value=age
  m.uniforms.brightness.value=peak*((1.02+amplitude*.47)*Math.exp(-age*decay)+second*2.5)
  U.flash.value=peak*pulse
 }
}
