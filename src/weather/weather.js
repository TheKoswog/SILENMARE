import * as T from 'three'
import {floodGLSL} from '../ship/worklights.js'
import {surfaceGLSL} from '../sea/impacts.js'
import {rainContacts,dropMotion} from './rain.js'

export function flurries(scene,U,rand){
 const count=66500,g=new T.BufferGeometry(),positions=new Float32Array(count*3)
 // Group snow and rain once. Preserve the random stream used by the rest of the scene.
 // Keep the near layer intact. A 64 m outer cube needs (64/79)^3 as many drops.
 let dry=0,wetStart=count
 for(let i=0;i<count;i++){
  const x=Math.fround(rand()),y=Math.fround(rand()),z=Math.fround(rand())
  const wet=x*67.11%1>=.28
  if(wet&&y*361.03%1>=.29&&i>=count*(64/79)**3)continue
  const at=(wet?--wetStart:dry++)*3
  positions[at]=x;positions[at+1]=y;positions[at+2]=z
 }
 positions.copyWithin(dry*3,wetStart*3)
 const total=dry+count-wetStart
 g.setAttribute('position',new T.BufferAttribute(positions.subarray(0,total*3),3))
 const m=new T.ShaderMaterial({uniforms:U,depthWrite:false,transparent:true,
 vertexShader:floodGLSL+surfaceGLSL+`
 uniform vec4 deckLights[8];
 uniform vec3 lampColor[8];
 uniform mat4 toDeck;
 uniform highp sampler3D airNoise;
 uniform float fall,rainSpeed,gustPower,snowfall;uniform vec3 ship;
 uniform float t,storm,rain,screenH,squall,sprayWind,extinction;uniform vec2 drift,windRate;uniform float shear;
 ${dropMotion}
 varying float alpha,seed,blur,wet,streak,flutter;
 varying vec3 lamp;
 varying vec2 axis;
 void main(){
  seed=fract(position.z*517.87+position.y*183.45);
  wet=gl_VertexID<${dry}?0.:1.;
  // Select drops independently of diameter so drizzle has occasional
  // heavy drops and downpours keep their fine spray.
  float chance=fract(position.x*91.73+position.z*237.18);
  float density=smoothstep(chance*.82,chance*.82+.18,.24+.58*rain+.35*squall);
  if(wet>.5&&density<.004){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
  float wind=windRate.x;
  vec3 speed=vec3(wind*(.76+seed*.34),-.55-seed*.79,windRate.y);
  float phase=seed*311.+t*(.64+.59*seed);
  vec3 offset=vec3(drift.x*(.76+seed*.34),speed.y*t,drift.y);
  if(wet>.5){
   speed=dropVelocity(seed);
   offset.xz=(drift*3.6+vec2(3.,-.7)*(sprayWind-t))*windDrag(seed);
   offset.y=-fallRate(seed)*fall;
   // Small eddies bend the path. Differentiate the same oscillation for
   // the streak direction, keeping the tip tangent to its trajectory.
   vec2 rate=vec2(1.8,1.27)*(.64+.59*seed);
   vec2 bend=phase*vec2(1.8,1.27)+position.xy*31.;
   float sway=.06+.23*(1.-seed);
   offset.xz+=sway*sin(bend);
   speed.xz+=sway*rate*cos(bend);
  }
  else{
   float gust=.59*t+position.y*8.;
   // Horizontal entrainment lags the rain while light flakes accelerate in a gust.
   offset.xz+=drift*(.62+.45*seed);
   speed.xz+=windRate*(.62+.45*seed);
   offset+=vec3(.32*sin(phase)+.53*sin(gust),.16*sin(phase*1.14),.34*cos(phase));
   speed.x+=.32*cos(phase)*(.64+.59*seed)+.31*cos(gust);
   speed.z-=.34*sin(phase)*(.64+.59*seed);
  }
  flutter=.5+.5*sin(phase*3.42);

  // Reuse part of the far field around the vessel. World-space wrapping
  // keeps drops moving with the wind while the camera orbits or zooms out.
  float outer=step(.29,fract(position.y*361.03));
  float extent=mix(31.,mix(79.,64.,wet),outer);
  bool aboard=outer>.5&&fract(position.z*37.49)<.34;
  vec3 centre=cameraPosition;
  vec3 span=vec3(extent);
  if(aboard){
   centre=vec3(ship.x-6.9*sin(ship.y),6.,ship.z-6.9*cos(ship.y));
   span=vec3(43.,18.,43.);
  }
  vec3 cell=mod(position.yzx*span+offset-centre+span*.5,span)-span*.5;
  float eddy=0.;
  if(wet<.5){
    vec3 air=centre+cell-vec3(drift.x*2.,.43*t,drift.y*2.);
    vec2 flow=textureLod(airNoise,air*vec3(.026,.046,.026),0.).ba-.5;
    float strength=(.31+.84*gustPower)*(.45+storm);
    cell+=vec3(flow.y,flow.x*.63,-flow.y*.43+flow.x)*strength;
    speed+=vec3(flow.y,flow.x,-flow.y*.63)*strength*1.7;
    eddy=strength*flow.x;
  }
  vec3 w=cell+(centre-cameraPosition);
  vec3 view=mat3(viewMatrix)*w;
  float dist=length(w);
  gl_Position=projectionMatrix*vec4(view,1.);
  // Reject invisible particles before lamp and streak calculations.
  if((wet>.5?rain:snowfall)<=0.||dist<=1.4||(!aboard&&dist>=extent*.51)||
     w.y+cameraPosition.y< -9.||view.z>=0.||any(greaterThan(abs(gl_Position.xy),vec2(gl_Position.w)))){
   gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
  }
  lamp=vec3(0.);
  vec3 world=cameraPosition+w;
  float clearance=world.y;
  if(world.y<9.&&all(lessThan(abs(world.xz-fieldOrigin),vec2(159.)))){
   clearance-=surfaceHeight(world.xz);
  }
  if(aboard||distance(world.xz,ship.xz)<29.){
   // Keep the particle volume outside the moving wheelhouse, including
   // when the camera looks sideways from the helm.
   vec3 cabin=(toDeck*vec4(world,1.)).xyz;
   if(cabin.y>5.1&&cabin.y<7.22&&abs(cabin.x)<2.05&&cabin.z<5.77&&
      cabin.z>1.48-.2*(cabin.y-5.99)+max(0.,abs(cabin.x)-1.63)){
    gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
   }
   for(int i=0;i<8;i++){
    vec3 delta=world-deckLights[i].xyz;
    lamp+=lampColor[i]*deckLights[i].w/(1.+dot(delta,delta));
   }
   for(int i=0;i<4;i++){
    lamp+=floodTint(i)*floodAt(i,world-floodOrigin[i].xyz);
   }
  }
  float gleam=min(1.,max(lamp.r,lamp.b)*.57);
  float size=(.014+seed*seed*.036)*(.78+.39*flutter)*(.91+.18*gustPower);
  blur=1.-smoothstep(.9,4.2,dist);
  vec2 sv=apparentMotion(speed,view);
  if(wet>.5)size=exposure(seed)*max(1.1,length(sv))*.5*projectionMatrix[1][1];
  size*=1.+.16*gleam;
  axis=normalize(sv+vec2(.001));
  gl_PointSize=clamp((size+.027*blur)*screenH/max(1.,-view.z),mix(1.65,1.25,wet),mix(8.5,31.,wet));
  streak=gl_PointSize;
  float fade=aboard?(1.-smoothstep(11.,21.5,length(cell.xz)))*(1.-smoothstep(2.,9.,abs(cell.y))):
                    1.-smoothstep(extent*.32,extent*.51,dist);
  // At long range only backlit drops should resolve against the sea.
  // Otherwise the upper edge of the ship-centred layer reads as a box.
  if(aboard){
   float contrast=mix(.37,.024,smoothstep(20.,52.,dist));
   fade*=mix(contrast,1.,gleam)*(1.-smoothstep(51.,112.,dist));
  }
  alpha=(.57+.51*seed)*smoothstep(1.4,4.6,dist)*fade;
  // The final metre of rain is resolved by the surface contact layer.
  alpha*=smoothstep(-.05+.16*wet,.37+1.09*wet,clearance)*(.82+.18*sin(phase));
  if(wet>.5){
   vec2 air=world.xz-3.6*drift-vec2(3.,-.7)*(sprayWind-t);
   vec2 noise=textureLod(airNoise,vec3(air*.016,world.y*.009+t*.024),0.).rg;
   float curtain=clamp(.87+dot(noise-.5,vec2(.88,.49))*(.46+squall),.27,1.48);
   alpha*=density*curtain*sqrt(rain)*(.46+.44*squall)*(.79+.38*seed);
  }else alpha*=(.77+.39*flutter)*snowfall*clamp(.83+eddy*2.13,.12,1.59);
  alpha*=1.+gleam*.65;
  alpha*=exp(-extinction*dist*.71);
  alpha*=smoothstep(.03,.37,storm+.15-position.x*.16);
 }`,
 fragmentShader:`
 uniform float flash,storm,frontLight,t;uniform vec3 lightMix;
 uniform sampler2D winterPlate;
 varying float alpha,seed,blur,wet,streak,flutter;
 varying vec3 lamp;
 varying vec2 axis;
 void main(){
  vec2 p=gl_PointCoord-vec2(.5);p.y=-p.y;
  vec2 xy=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
  float a;
  if(wet>.5){
   // Pixel-filtered bright head and a fainter taper along the exposure.
   float head=smoothstep(-.48,.34,xy.x);
   float width=(.52+.29*seed+.78*blur)*(.69+.31*head);
   float across=abs(xy.y)*streak;
   float core=1.-smoothstep(.0,width+.29,across);
   float haze=1.-smoothstep(.0,2.1*width,across);
   a=(.76*core+.24*haze)*(.30+.68*head)
     *smoothstep(-.5,-.13,xy.x)*(1.-smoothstep(.24,.49,xy.x));
  }else{
   xy.y*=(1.+storm*.24+seed*.17)*(1.+.56*flutter+.38*seed);
   a=1.-smoothstep(.064,.51,length(xy));
  }
  if(wet<.5&&streak>3.){
   float angle=seed*28.+t*(.6+seed*1.78);
   vec2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*xy;
   vec2 tile=vec2(step(.5,fract(seed*2.)),step(.5,seed));
   float flake=textureLod(winterPlate,(tile+clamp(rot+.5,.03,.97))*.5,clamp(log2(92./streak),0.,5.)).b;
   a*=.77+.52*flake*smoothstep(3.,7.,streak)*(1.-blur*.68);
  }
  vec3 ambient=vec3(.81,.9,1.)*dot(lightMix,vec3(1.,.74,mix(.66,.43,wet)));
  vec3 lit=1.2*lamp/(vec3(1.1)+lamp);
  // Backlit spray stays bright. Keep ordinary rain translucent against the sea.
  a*=1.-.58*frontLight*wet*(1.-smoothstep(.05,.43,lit.r+flash));
  gl_FragColor=vec4(ambient+lit+flash,clamp(a*alpha*(1.-.67*blur),0.,.95));
 }`})
 const flakes=new T.Points(g,m)
 flakes.add(rainContacts(U))
 flakes.onBeforeRender=()=>{
  const rain=U.rain.value,first=U.snowfall.value>.001?0:dry
  g.setDrawRange(first,(rain>.001?total:dry)-first)
 }
 flakes.frustumCulled=false;flakes.renderOrder=4;scene.add(flakes)
 return flakes
}

// Lens droplets refract the rendered scene and slide under gravity.
export function lensWeather(renderer,U){
 const scene=new T.Scene(),camera=new T.Camera(),size=new T.Vector2()
 let frame,captureAge=0
 const captured={value:null}
 const cap=32,geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2)
 geo.index=quad.index;geo.setAttribute('position',quad.attributes.position)
 const info=new T.InstancedBufferAttribute(new Float32Array(cap*4),4)
 const state=new T.InstancedBufferAttribute(new Float32Array(cap*4),4)
 geo.setAttribute('bead',info);geo.setAttribute('life',state)
 const mat=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,
 uniforms:{...U,captured,resolution:{value:size}},
 vertexShader:`
 attribute vec4 bead,life;
 uniform vec2 resolution;
 varying vec2 st;
 varying vec4 drop;
 varying float radius;
 void main(){
  drop=life;radius=bead.z;st=position.xy;
  gl_Position=vec4(2.*bead.xy-1.+st*bead.z*vec2(resolution.y/resolution.x,bead.w)*2.,0.,1.);
 }`,fragmentShader:`
 uniform sampler2D tex,captured;
 uniform vec2 resolution;
 uniform vec3 lightMix;
 uniform float flash;
 varying float radius;
 varying vec2 st;
 varying vec4 drop;
 void main(){
  vec2 q=st;
  float granules=texture2D(tex,st*.028+drop.z).r;
  float fleck=texture2D(tex,st*.084+drop.z).g;
  q.x+=.056*sin(q.y*5.+drop.z*25.);
  q.x*=1.+max(0.,q.y)*drop.w;
  if(drop.y>.5){
   float r=length(q)+.036*(granules-.5);
   if(r>.916)discard;
   vec2 uv=gl_FragCoord.xy/resolution;
   float h=sqrt(max(.002,.84-r*r));
   vec2 bend=radius*vec2(resolution.y/resolution.x,1.)*q;
   vec2 coord=uv-bend*(1.64+1.08/(.38+h))+vec2(0.,radius*.49);
   vec3 base=texture2D(captured,coord).rgb;
   vec3 glint=texture2D(captured,uv+vec2(0.,.038)).rgb;
   float rim=smoothstep(.53,.9,r);
   float highlight=pow(max(0.,dot(normalize(vec3(q,h)),normalize(vec3(-.23,-.72,.57)))),22.);
   vec3 col=base*(1.-.44*rim)+glint*(.17*rim+.64*highlight)+vec3(.18+flash*.32)*highlight;
   gl_FragColor=vec4(col,drop.x*(1.-smoothstep(.69,.917,r))*.82);
   return;
  }
  float r=length(q)+(granules-.4)*.43;
  float edge=1.-smoothstep(.59,.98,r);
  if(edge<.003)discard;
  float light=dot(lightMix,vec3(.98,.8,.37))+flash*.49;
  vec3 ice=vec3(.89,.94,1.)*light*(.57+.27*granules+.23*fleck);
  gl_FragColor=vec4(ice,edge*drop.x*(.12+.51*fleck));
 }`})
 const drops=new T.Mesh(geo,mat);drops.frustumCulled=false;scene.add(drops)
 const beads=[],rnd=Math.random
 let budget=.7
 return dt=>{
  const rain=U.rain.value,squall=U.squall.value
  captureAge+=dt
  const precipitation=rain+U.snowfall.value
  budget+=dt*(.53*precipitation+rain*(.89+4.1*squall)*U.rainSpeed.value)
  if(budget>=1){
   budget=-rnd()*.62
   const x=rnd(),y=.12+.86*rnd(),wet=rnd()*precipitation<rain
   if(x<.36||x>.64||y<.28||y>.67){
    const r=wet?.0049+.0107*rnd()**2:.004+.010*rnd()**2
    beads.push({x,y,r,wet,seed:rnd(),age:0,ttl:wet?1.1+2.9*rnd():1.65+2.3*rnd(),speed:0})
    if(wet&&r>.007)for(let i=0;i<3;i++){
     beads.push({x:x+.036*(rnd()-.5),y:y+.05*(rnd()-.5),r:.0017+.0022*rnd(),wet,seed:rnd(),age:0,ttl:.7+1.5*rnd(),speed:0})
    }
   }
  }
  let n=0,needsRefraction=false
  for(let i=beads.length-1;i>=0;i--){
   const b=beads[i];b.age+=dt
   const u=b.age/b.ttl
   if(u>=1||b.y<-.04||n>=cap){beads.splice(i,1);continue}
   if(b.wet)needsRefraction=true
   if(b.wet&&b.age>.2+.55*b.seed){
    const slide=(.17+.83*T.MathUtils.smoothstep(Math.sin(b.age*5+b.seed*17),-.65,.72))
    b.speed+=(slide*950*b.r*b.r-b.speed)*(1-Math.exp(-dt*6))
    b.y-=dt*b.speed
    b.x+=dt*b.speed*(.13*Math.sin(b.age*12)+.07)
   }
   info.setXYZW(n,b.x,b.y,b.r*(1-.34*u),1+b.speed*4.8)
   state.setXYZW(n,Math.min(1,b.age*14)*(1-T.MathUtils.smoothstep(u,.52,1)),b.wet?1:0,b.seed,b.speed*2.6)
   n++
  }
  if(!n)return
  geo.instanceCount=n;info.needsUpdate=state.needsUpdate=true
  renderer.getDrawingBufferSize(size)
  if(needsRefraction&&(!frame||frame.image.width!==size.x||frame.image.height!==size.y)){
   frame?.dispose()
   frame=new T.FramebufferTexture(size.x,size.y)
   frame.magFilter=frame.minFilter=T.LinearFilter
   captured.value=frame
   captureAge=1
  }
  // Only the tiny lens refractions reuse a frame. The sea and rain still render every frame.
  if(needsRefraction&&captureAge>=1/45){
   renderer.copyFramebufferToTexture(frame)
   captureAge=0
  }
  renderer.autoClear=false;renderer.render(scene,camera);renderer.autoClear=true
 }
}
