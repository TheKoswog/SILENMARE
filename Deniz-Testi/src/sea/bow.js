import * as T from 'three'
import {sprayLight} from './impacts.js'

// One instanced draw per emitter. Stretch the volume along its velocity
// relative to the hull, not the camera. Birth and flight are in world space.
export function waterJets(parent,U,drain=false){
 const count=drain?2400:1500
 const g=new T.InstancedBufferGeometry().copy(new T.SphereGeometry(1,6,4))
 function buffer(name,n){
  const a=new T.InstancedBufferAttribute(new Float32Array(count*n),n).setUsage(T.DynamicDrawUsage)
  g.setAttribute(name,a)
  return a
 }
 const origin=buffer('origin',4),speed=buffer('speed',3),relative=buffer('relative',3),shape=buffer('shape',4)
 const mat=new T.ShaderMaterial({
  uniforms:U,defines:drain?{DRAIN:1}:{},transparent:true,depthWrite:false,
  vertexShader:`
   uniform float t,flash,storm;
   uniform vec3 lightMix;
   attribute vec4 origin,shape;
   attribute vec3 speed,relative;
   varying vec3 face,viewRay;
   varying float alpha,air;
   ${sprayLight}
   void main(){
    float a=t-origin.w;
    if(a<0.||a>=shape.z||deckPass){gl_Position=vec4(2.,2.,2.,1.);return;}
    float age=a/shape.z;
    vec3 accel=vec3(.34+.76*storm,-4.905,-.21*storm);
    accel.xz-=speed.xz*(.055+.13*shape.w);
    vec3 center=origin.xyz+speed*a+accel*a*a;
    vec3 flow=relative+2.*a*accel;
    float radius=shape.x,extent=shape.y;
    #ifdef DRAIN
     // The jet accelerates and necks down. Thin, aerated filaments
     // separate into individual beads as they fall.
     float broken=smoothstep(.15,.56,a+.26*shape.w);
     radius*=inversesqrt(1.+3.5*a);
     extent*=1.+a*2.3-1.06*broken;
     air=.11+.38*broken+.23*shape.w;
     alpha=.53-.14*broken;
    #else
     air=.38+.48*shape.w;
     alpha=(.56-.29*age)*outsideHull(center);
     radius*=1.-.38*age;
     extent*=1.-.55*age;
    #endif
    vec3 axis=normalize(flow+vec3(.0001));
    vec3 side=normalize(cross(axis,abs(axis.z)<.96?vec3(0.,0.,1.):vec3(0.,1.,0.)));
    vec3 radial=position.x*side+position.z*cross(side,axis);
    vec3 p=center+radial*radius*(1.+.24*position.y)+axis*extent*position.y;
    alpha*=(1.-smoothstep(.63,1.,age))*smoothstep(-.07,.09,p.y-surfaceHeight(p.xz));
    face=radial+axis*position.y*radius/max(radius,extent);
    viewRay=cameraPosition-p;
    sprayTint=alpha>.001?sprayColor(center):vec3(0.);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   varying vec3 face,viewRay,sprayTint;
   varying float alpha,air;
   void main(){
    vec3 n=normalize(face),v=normalize(viewRay);
    vec3 r=reflect(-v,n);
    float rim=pow(1.-max(0.,dot(n,v)),3.);
    float sky=smoothstep(-.1,.83,r.y);
    float spec=pow(max(0.,dot(r,vec3(-.53,.75,-.394))),28.);
    vec3 water=mix(vec3(.09,.19,.21),vec3(.72,.84,.87),air);
    vec3 color=water+(.18+.34*rim)*sky+spec*.74;
    gl_FragColor=vec4(sprayTint*color,alpha*(.76+.36*sky+.2*spec));
   }`
 })
 const jets=new T.Mesh(g,mat)
 jets.visible=false;jets.frustumCulled=false;jets.renderOrder=drain?3:1
 parent.add(jets)
 let head=0,changed=false,until=-1
 g.instanceCount=0
 function emit(p,v,flow,age,radius,length,life,air){
  const birth=U.t.value-age
  origin.setXYZW(head,p.x,p.y,p.z,birth)
  speed.setXYZ(head,v.x,v.y,v.z)
  relative.setXYZ(head,flow.x,flow.y,flow.z)
  shape.setXYZW(head,radius,length,life,air)
  until=Math.max(until,birth+life)
  g.instanceCount=Math.max(g.instanceCount,head+1)
  head=(head+1)%count;changed=true
 }
 function update(){
  jets.visible=U.t.value<until
  if(changed)origin.needsUpdate=speed.needsUpdate=relative.needsUpdate=shape.needsUpdate=true
  changed=false
 }
 return {emit,update}
}

// A bow entering a wave ejects short clusters normal to the contact line.
// Leave the small mist and the foam remaining in the sea to their own solvers.
export function bowSpray(scene,U){
 const jets=waterJets(scene,U)
 const p=new T.Vector3(),v=new T.Vector3(),relative=new T.Vector3()
 let seed=619
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function sample(h,side,dt,x,y,z,nx,nz,advance,speed,pressure){
  // A climbing wave carries a fan of droplets above the lower bow sheet.
  const slam=T.MathUtils.smoothstep(h.rate,.54,3.55)*h.force
  const power=Math.min(1,pressure*(.47+.18*advance)+h.force*.41)
  h.volume=(h.volume||0)+dt*power*power*(75+104*slam)
  const fx=side*nz,fz=-side*nx
  while(h.volume>=1){
   h.volume--
   const a=rand()*dt,along=(rand()-.5)*.44-speed*a
   const push=.39+advance*.46+power*(.83+1.48*rand())
   const climb=(1.07+power*2.32+.39*T.MathUtils.clamp(h.rate,-1.6,4)+1.84*slam)*(.69+.54*rand())
   const back=speed*(.28+.47*rand())
   for(let j=0;j<4;j++){
    const scatter=rand(),out=.21+.27*rand()
    p.set(x+nx*out+fx*along,y+.09+.23*power+.1*rand(),z+nz*out+fz*along)
    const fan=push*(1.+slam*(.71-scatter))
    relative.set(nx*fan-fx*back+(rand()-.5)*scatter,climb+scatter*(rand()-.5)*1.9,
                 nz*fan-fz*back+(rand()-.5)*scatter)
    v.copy(relative);v.x+=fx*speed;v.z+=fz*speed
    jets.emit(p,v,relative,a,(.018+.064*(1-scatter))*(.64+.41*power),
     .055+.16*(1-scatter),.29+.31*rand()+.16*power+.32*slam,rand())
   }
  }
 }
 // Use the nine moving waterline probes at the transom. The jet leaves
 // the hull behind, so store the launch velocity in the world frame too.
 function wash(h,lateral,dt,wet,x,y,z,nx,nz,speed){
  const rpm=T.MathUtils.smoothstep(speed,2,11)
  const burst=T.MathUtils.smoothstep(h.rate,-.1,2.6)
  const phase=U.t.value*5.73-1.81*Math.abs(lateral)
  const upstream=Math.exp(-lateral*lateral*.61)
  const strength=rpm*wet*(.29+.44*burst+.22*(1+Math.sin(phase)))*(.51+.49*upstream)
  h.wash=(h.wash||0)+dt*strength*75
  while(h.wash>=1){
   h.wash--
   const age=rand()*dt,side=lateral+(rand()-.5)*.31
   const lateralSpeed=side*(.66+.53*rand())+U.drive.value.y*.6
   const out=.48+rand()*1.2+age*speed
   const back=speed*(.16+.31*rand())
   const rise=.78+(.68+1.6*rand())*strength
   const radius=.012+.035*rand()
   p.set(x+nx*out,y+.043+rand()*.105,z+nz*out)
   v.set(nx*back+nz*lateralSpeed,rise,nz*back-nx*lateralSpeed)
   v.x+=U.windRate.value.x*.27;v.z+=U.windRate.value.y*.27
   relative.set(v.x+nx*speed,v.y,v.z+nz*speed)
   jets.emit(p,v,relative,age,radius,.038+radius*1.66,.21+rise*.129,.6+.4*rand())
  }
 }
 return {sample,wash,update:jets.update}
}

