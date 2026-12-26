import * as T from 'three'

// Decode the two-channel height used by both incoming rain and spray.
export const surfaceGLSL=`
uniform sampler2D heightField;
uniform vec2 fieldOrigin;
float surfaceHeight(vec2 xz){
 vec2 rg=texture2D(heightField,(xz-fieldOrigin)/320.+.5).rg;
 return (dot(rg,vec2(1.,1./255.))-.5)*24.;
}
`
// Shared by the breaking sheets and the droplets leaving their lips.
// Evaluate the deck lights at the moving vertices, before rasterisation.
export const sprayLight=surfaceGLSL+`
uniform vec4 deckLights[8];
uniform vec4 runningLights[4];
uniform vec3 lampColor[8];
uniform sampler2D deckEdge;
uniform mat4 toDeck;
uniform bool deckPass;
varying vec3 sprayTint;
// The waterline narrows below the flared bow. As a droplet rises and
// moves aft, test it against the rolled, pitched hull at its NEW station.
float outsideHull(vec3 world){
 vec3 q=(toDeck*vec4(world,1.)).xyz;
 if(q.z< -24.||q.z>10.)return 1.;
 vec2 rail=texture2D(deckEdge,vec2((q.z+24.)/34.,.5)).rg;
 float below=2.32+rail.g*(255./200.)-q.y;
 float clearance=abs(q.x)-rail.r*(255./80.);
 return mix(smoothstep(.035,.29,clearance),1.,smoothstep(.12,1.05,below));
}
vec3 sprayColor(vec3 point){
 vec3 light=vec3(.013,.035,.074)*lightMix.z+vec3(.72,.81,.87)*lightMix.x+vec3(.39,.26,.19)*lightMix.y;
 for(int i=0;i<8;i++){
  vec3 d=deckLights[i].xyz-point;
  float d2=dot(d,d);
  light+=lampColor[i]*deckLights[i].w*(1.-smoothstep(25.,145.,d2))*.65/(d2+4.);
 }
 vec3 fore=runningLights[1].xyz-point;
 light+=vec3(1.,.73,.43)*runningLights[1].w*.56/(dot(fore,fore)+3.);
 return pow(light+flash*.68,vec3(.4545));
}`

// Spindrift over open water. The emitters tile in world space, independent
// of camera motion. Only active breakers in the existing height field emit.
export function crestSpray(sea,U){
 const width=384,height=256
 const geometry=new T.BufferGeometry(),sites=new Float32Array(width*height*3)
 let seed=3821
 for(let i=0;i<sites.length;i++)sites[i]=(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
 geometry.setAttribute('position',new T.BufferAttribute(sites,3))
 // Each droplet has a fixed site and one RGBA8 texel. Write it only at
 // launch. A crest can travel several metres during a droplet's flight.
 const births=new T.WebGLRenderTarget(width,height,{depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 const cycle=`
  uniform float t;
  uniform vec3 ship;
  vec2 seed,grain,delta;
  float life,age,sec,radius,veil;
  ivec2 slot;
  void locate(){
   slot=ivec2(gl_VertexID%${width},gl_VertexID/${width});
   seed=position.xy;
   // Half the sites resolve individual drops near the hull. The rest
   // cover the incoming crests out to the edge of the foam history.
   veil=float(gl_VertexID&1);
   radius=mix(48.,126.,veil);
   delta=mod(2.*radius*seed-ship.xz,2.*radius)-radius;
   grain=fract(seed*vec2(73.39,157.13));
   life=.36+.42*grain.x+veil*(.32+.12*grain.x);
   age=fract(t/life+position.z);
   sec=life*age;
  }`
 const elapsed={value:0}
 const emit=new T.Points(geometry,new T.ShaderMaterial({
  uniforms:{...U,elapsed},depthWrite:false,depthTest:false,
  vertexShader:cycle+`
   uniform sampler2D heightField;
   uniform vec2 fieldOrigin;
   uniform float elapsed,storm;
   varying vec4 birth;
   void main(){
    locate();
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    if(elapsed>0.&&sec>=elapsed)return;
    gl_Position=vec4((vec2(slot)+.5)*2./vec2(${width}.,${height}.)-1.,0.,1.);
    birth=vec4(0.);
    if(elapsed==0.)return;
    vec2 q=mat2(cos(ship.y),sin(ship.y),-sin(ship.y),cos(ship.y))*delta;
    float gap=length(vec2(q.x,q.y-clamp(q.y,-24.,10.)));
    if(gap<6.||length(delta)>radius-1.||storm<.4)return;
    vec2 uv=(ship.xz+delta-fieldOrigin)/320.+.5;
    vec4 sea=texture2D(heightField,uv);
    if(sea.a<.07)return;
    vec2 decode=vec2(24.,24./255.);
    float h=dot(sea.rg,decode)-12.;
    // Sideways inclination tips the jet off the local breaking face.
    vec2 across=vec2(-.852,.523)/512.;
    float bank=dot(texture2D(heightField,uv-across).rg-texture2D(heightField,uv+across).rg,decode);
    // A collapsing lip sweeps forward faster than the underlying
    // swell. Look down its face to separate it from a flat foamy patch.
    vec2 stepUV=vec2(.523,.852)*(1.875/320.);
    float ahead=dot(texture2D(heightField,uv+stepUV).rg,decode)-12.;
    float behind=dot(texture2D(heightField,uv-stepUV).rg,decode)-12.;
    float curl=smoothstep(.14,.82,h-ahead)*smoothstep(.09,.64,h-.5*(ahead+behind));
    float energy=smoothstep(.07,.79,sea.a+.39*curl)*(.52+.48*curl)
                *smoothstep(-.32,1.34,h)*smoothstep(.4,.91,storm);
    birth=vec4(sea.rg,.5+.51*bank,energy*smoothstep(6.,9.,gap));
   }`,
  fragmentShader:`varying vec4 birth;
   void main(){gl_FragColor=birth;}`
 }))
 emit.frustumCulled=false
 const material=new T.ShaderMaterial({
  uniforms:{...U,births:{value:births.texture}},depthWrite:false,transparent:true,
  vertexShader:cycle+`
   uniform sampler2D births;
   uniform vec3 lightMix;
   uniform vec2 windRate;
   uniform float flash,screenH,extinction;
   ${sprayLight}
   varying float alpha,mist;
   varying vec2 axis,pattern;
   void main(){
    gl_Position=vec4(2.,2.,2.,1.);
    gl_PointSize=1.;
    locate();
    vec4 birth=texelFetch(births,slot,0);
    if(birth.a<.001)return;
    float range=length(delta);
    if(range>radius-2.)return;
    // Leave the whole hull and both bow sheets to the contact solver.
    vec2 local=mat2(cos(ship.y),sin(ship.y),-sin(ship.y),cos(ship.y))*delta;
    float offHull=length(vec2(local.x,local.y-clamp(local.y,-24.,10.)));
    if(offHull<6.)return;
    vec2 source=ship.xz+delta;
    float h=(dot(birth.rg,vec2(1.,1./255.))-.5)*24.;
    float energy=birth.a*smoothstep(6.,9.,offHull)*(1.-smoothstep(.72*radius,radius-2.,range));
    mist=mix(smoothstep(.43,.88,grain.y),1.,veil);
    pattern=seed;
    // Integrate linear air drag. Heavy drops follow a short arc while
    // atomised water peels off the lip and takes up the crosswind.
    vec2 launch=vec2(.523,.852)*(2.7+2.85*birth.a)+vec2(-.852,.523)*3.4*(birth.b-.5)+1.36*(grain-.5);
    float lift=life*(3.35+2.98*birth.a)*(1.-.12*veil);
    float drag=.24+mist*(1.4+.85*grain.y);
    vec3 terminal=vec3(windRate.x*4.8,-9.81/drag,windRate.y*4.8);
    vec3 initial=vec3(launch.x,lift,launch.y);
    float air=exp(-drag*sec);
    vec3 point=vec3(source.x,h-.025,source.y)+terminal*sec+(initial-terminal)*((1.-air)/drag);
    float clearance=point.y-surfaceHeight(point.xz);
    energy*=outsideHull(point)*smoothstep(-.08,.21,clearance);
    // Disperse the sheet when the water below it has rolled away.
    energy*=1.-mist*smoothstep(.76,2.25,clearance);
    if(energy<.002)return;
    vec4 v=viewMatrix*vec4(point,1.);
    vec3 velocity=mix(terminal,initial,air);
    vec2 path=(mat3(viewMatrix)*velocity).xy;
    axis=normalize(path+vec2(.0001));
    // Foreshorten a wisp when looking down the direction of flight.
    float projected=length(path)/max(.01,length(velocity));
    float diameter=mix(.041+.091*grain.x,(.82+3.33*age)*(1.+1.04*veil)*(.52+.48*projected),mist*mist);
    float size=screenH*diameter/max(1.,-v.z);
    gl_PointSize=clamp(size,1.,112.);
    alpha=energy*smoothstep(0.,.14,age)*(1.-smoothstep(.29,1.,age));
    alpha*=min(1.,size)*exp(-extinction*length(v.xyz)*.78);
    // Backlit spray over open water takes on the colour of the sea.
    // Reserve bright lit droplets for impacts against the hull.
    sprayTint=vec3(.14,.215,.27)*lightMix.x+vec3(.1,.15,.19)*lightMix.y+vec3(.035,.057,.081)*lightMix.z;
    sprayTint+=.19*flash;
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   varying vec3 sprayTint;
   varying float alpha,mist;
   varying vec2 axis,pattern;
   uniform sampler2D tex;
   void main(){
    vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.);
    float along=dot(q,axis);
    float across=dot(q,vec2(axis.y,-axis.x))*(1.32+mist*(.87-.65*along));
    float fade=max(0.,1.-along*along-across*across);
    // Stretch the fine spray along its flight path. Keep the pattern
    // with the droplet as it lifts from the crest and disperses.
    vec2 uv=vec2(along*2.1,across*4.4);
    vec3 curl=texture2D(tex,pattern+uv/256.).rgb-.5;
    vec2 fleck=texture2D(tex,pattern+(uv*3.9+2.7*curl.xy)/256.).rg-.5;
    float threads=smoothstep(-.26,.34,curl.z+.64*fleck.x+.48*fleck.y);
    float density=mix(.41,.23*(.12+.88*threads),mist);
    gl_FragColor=vec4(sprayTint,alpha*fade*fade*density);
   }`
 })
 const spray=new T.Points(geometry,material)
 spray.frustumCulled=false
 spray.renderOrder=1
 // Child of the sea so neither reflection pass draws the layer.
 sea.add(spray)
 const camera=new T.Camera()
 let last=-1
 return renderer=>{
  const now=U.t.value
  if(now===last)return
  const target=renderer.getRenderTarget(),clear=renderer.autoClear
  elapsed.value=last<0||now<last||now-last>.1?0:now-last
  renderer.setRenderTarget(births)
  // Preserve all still-flying particles. Start empty after a time jump.
  renderer.autoClear=false
  renderer.render(emit,camera)
  renderer.autoClear=clear
  renderer.setRenderTarget(target)
  last=now
 }
}

// A short memory of relative immersion at every hull station. Ascending
// water throws spray. Receding water leaves a decaying patch of foam.
export function hullImpacts(scene,U,bow){
 const pixels=new Uint8Array(256*4),pressure=new T.DataTexture(pixels,256,1)
 pressure.magFilter=pressure.minFilter=T.LinearFilter
 U.slapMap.value=pressure
 let seed=0x881abee
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const stations=[],smooth=T.MathUtils.smoothstep
 const count=9600,g=new T.BufferGeometry()
 const origins=new T.BufferAttribute(new Float32Array(3*count),3)
 const motion=new T.BufferAttribute(new Float32Array(4*count),4)
 const detail=new T.BufferAttribute(new Float32Array(2*count),2)
 g.setAttribute('position',origins);g.setAttribute('motion',motion);g.setAttribute('detail',detail)
 for(let i=0;i<count;i++)motion.setW(i,-10)
 const mat=new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
 vertexShader:`
 attribute vec4 motion;
 attribute vec2 detail;
 uniform float t,screenH,extinction,storm;
 uniform vec3 lightMix;
 uniform float flash;
 ${sprayLight}
 varying float alpha,grain;
 varying vec2 axis;
 void main(){
  float a=t-motion.w;
  grain=detail.y;
  // The finest fragments expand into wind-blown spray. Larger drops
  // retain the ballistic trajectory and fall back through the surface.
  float mist=1.-smoothstep(.04,.21,grain);
  float wind=(.37+storm)*(.61+1.92*mist);
  vec3 accel=vec3(wind,-4.905+1.83*mist,-wind*.39);
  vec3 p=position+motion.xyz*a+accel*a*a;
  vec4 v=viewMatrix*vec4(p,1.);
  vec2 travel=(mat3(viewMatrix)*(motion.xyz+2.*a*accel)).xy;
  axis=normalize(travel+vec2(.0001));
  float life=.46+.42*grain+.054*motion.y+mist*.51;
  float size=screenH*(detail.x+.009*length(travel)+mist*.74*max(0.,a))/max(1.,-v.z);
  alpha=step(0.,a)*(1.-smoothstep(.19,life,a))*exp(-extinction*length(v.xyz)*.44);
  alpha*=smoothstep(-.085,.09,p.y-surfaceHeight(p.xz))*min(1.,size*.73);
  if(alpha>0.)alpha*=deckPass?0.:outsideHull(p);
  sprayTint=alpha>0.?sprayColor(p):vec3(0.);
  gl_PointSize=clamp(size,1.3,26.+mist*48.);
  gl_Position=alpha>0.?projectionMatrix*v:vec4(2.,2.,2.,1.);
 }`,
 fragmentShader:`
 varying float alpha,grain;
 varying vec2 axis;
 varying vec3 sprayTint;
 void main(){
  vec2 q=(gl_PointCoord-.5)*vec2(2.,-2.);
  float tip=dot(q,axis);
  float width=dot(q,vec2(axis.y,-axis.x))*(1.14+grain*2.35-.36*tip);
  float falloff=max(0.,1.-tip*tip-width*width);
  float opacity=mix(.052,.21+.59*grain,smoothstep(.04,.21,grain));
  gl_FragColor=vec4(sprayTint*(.81+.29*grain),alpha*opacity*falloff);
 }`})
 const plume=new T.Points(g,mat)
 plume.frustumCulled=false;plume.renderOrder=2;scene.add(plume)
 let head=0,changed=false,hitTime=-10,hitStation=0,hitChannel=-1
 const peaks=new T.Vector3()
 function sample(id,channel,coord,dt,relative,wet,x,y,z,nx,nz,advance=0,speed=0){
  const h=stations[id]??={last:relative,rate:0,force:0,budget:0}
  const entry=smooth(advance,0,6)*wet
  if(dt>0){
   h.rate+=((relative-h.last)/dt-h.rate)*(1-Math.exp(-dt*11))
   const load=smooth(relative,-.84,.63)*smooth(h.rate,.39,2.83)*wet
   const age=U.t.value-hitTime
   const blow=channel===hitChannel&&age>=0&&age<1.2?
    (1-smooth(Math.abs(coord-hitStation),0,3.6+age*4))*Math.exp(-age*2.9):0
   h.force=Math.max(h.force*Math.exp(-dt*4.6),load,blow)
  }
  h.last=relative
  // Steady displacement creates spray without retriggering impact audio.
  const pressure=Math.min(1,h.force+.68*entry*smooth(relative,-1.6,.48))
  if(channel===2&&speed>2&&dt>0)bow.wash(h,coord,dt,wet,x,y,z,nx,nz,speed)
  if(pressure<.012)return
  if(channel!==2&&coord< -16&&dt>0)bow.sample(h,channel?1:-1,dt,x,y,z,nx,nz,advance,speed,pressure)
  h.budget+=dt*(340+335*entry)*pressure*pressure
  peaks.setComponent(channel,Math.max(h.force,peaks.getComponent(channel)))
  const center=channel===2?(coord+3)*42.5:(coord+25)*255/36
  const width=channel===2?31:6.1+pressure*3.8
  for(let j=Math.max(0,Math.floor(center-width));j<Math.min(256,center+width);j++){
   const value=pressure*(1-smooth(Math.abs(j-center),0,width))
   const k=j*4+channel
   pixels[k]=Math.max(pixels[k],Math.round(value*255))
  }
  while(h.budget>=1){
   h.budget--
   const along=(rand()-.5)*(.94-.53*entry),out=.14+rand()*.35,grain=rand()
   const push=(1.23+rand()*3.46)*pressure+advance*.41
   const drift=(rand()-.5)*2.1+(channel===0?-1:1)*advance*(.25+.57*rand())
   origins.setXYZ(head,x+nx*out+nz*along,y+.11+.29*entry,z+nz*out-nx*along)
   const rise=.86+(.62*Math.max(0,Math.min(3.3,h.rate))+1.56+rand()*3.67)*pressure
   motion.setXYZW(head,nx*push+nz*drift,rise,nz*push-nx*drift,U.t.value-rand()*Math.min(dt,.04))
   detail.setXY(head,(.029+.17*(1-grain)**3)*(.69+.68*pressure),grain)
   head=(head+1)%count;changed=true
  }
 }
 function strike(x,y,z,yaw,side,station){
  const nx=side*Math.cos(yaw),nz=-side*Math.sin(yaw)
  for(let i=0;i<1250;i++){
   const span=(rand()+rand()-1)*4,fan=(rand()-.5)*6,grain=rand()
   const out=3.32+.91*rand(),push=1.3+rand()*5.6
   origins.setXYZ(head,x+nx*out+nz*span,y+.13+rand()*.42,z+nz*out-nx*span)
   motion.setXYZW(head,nx*push+nz*fan,(3.7+rand()*7)*(1-.12*Math.abs(span)),nz*push-nx*fan,U.t.value+rand()*.13)
   detail.setXY(head,.052+.18*(1-grain)**2,grain)
   head=(head+1)%count
  }
  hitTime=U.t.value;hitStation=station;hitChannel=side>0?1:0
  origins.needsUpdate=motion.needsUpdate=detail.needsUpdate=true
 }
 function cargoSpray(x,y,z,velocity,scale){
  // Split the sheet into irregular jets, carrying some of the parcel's momentum.
  for(let j=0;j<19;j++){
   const a=j*2.4+rand()*.32,reach=.3+rand()*.95,rise=scale*(1.55+rand()*2.42)
   for(let i=0;i<32;i++){
    const grain=rand(),angle=a+.46*(rand()-.5),nx=Math.cos(angle),nz=Math.sin(angle)
    const push=(reach+.55*rand())*scale
    origins.setXYZ(head,x+.16*nx,y+rand()*.07,z+.16*nz)
    motion.setXYZW(head,nx*push+velocity.x*.12,rise*(1.07-.48*rand()),nz*push+velocity.z*.12,U.t.value+.108*rand())
    detail.setXY(head,(.01+.06*(1-grain)**3)*scale,grain)
    head=(head+1)%count
   }
  }
  origins.needsUpdate=motion.needsUpdate=detail.needsUpdate=true
 }
 return {sample,strike,cargoSpray,peaks,begin(){pixels.fill(0);peaks.set(0,0,0);changed=false},
  end(){bow.update();pressure.needsUpdate=true;if(changed)origins.needsUpdate=motion.needsUpdate=detail.needsUpdate=true}}
}
