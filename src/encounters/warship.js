import * as T from 'three'
import {deckFire} from './kestrel-fire.js'
import {pressureLens,ignitionDelay} from './kestrel-pressure.js'
import orbitSound from '../../assets/audio/kestrel-orbit.ogg'
import pressureSound from '../../assets/audio/kestrel-pressure.ogg'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import packed from '../../assets/models/kestrel.glb.gz' with {type:'bytes'}
import score from '../../assets/audio/kestrel-score.ogg'
import hatchSound from '../../assets/audio/kestrel-hatch.ogg'
import launchSound from '../../assets/audio/kestrel-launch.ogg'
import climbSound from '../../assets/audio/kestrel-climb.ogg'
import {kestrelRadio} from './kestrel-radio.js'
import {kestrelLights,shieldLantern} from './kestrel-lights.js'
import passSound from '../../assets/audio/kestrel-pass.ogg'
import hitSound from '../../assets/audio/kestrel-impact.ogg'
import sinkSound from '../../assets/audio/kestrel-sink.ogg'
import {t} from '../i18n/i18n.js'

const {sin,cos,PI}=Math,V=T.Vector3
const smooth=T.MathUtils.smoothstep
const unlock=5.5,launch=8.55,hit=launch+6.1,finish=hit+9.3
export const exclusion=230

async function model(U,flare,warning){
 const bytes=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const {scene}=await new GLTFLoader().parseAsync(bytes,'')
 scene.name='VANTA / KESTREL 09'
 const coatings=new Set()
 scene.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=o.receiveShadow=true
  const m=o.material
  coatings.add(m)
  m.side=T.DoubleSide
  if(!m.emissive.getHex())m.emissive.copy(m.color).multiplyScalar(.045)
  if(m.name==='Port'||m.name==='Starboard')return shieldLantern(m,U.t)
  if(m.name==='Flood'||m.name==='Watch')return
  // Break up the freshly painted plating with fine vertical weather streaks.
  m.onBeforeCompile=s=>{
   s.uniforms.salt=U.tex;s.uniforms.flare=flare;s.uniforms.warning=warning
   s.uniforms.watchMix=U.lightMix
   s.uniforms.glazing={value:m.name==='Bridge'}
   s.vertexShader='varying vec3 plate;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplate=position; plate.z/=1.2; plate.y+=max(0.,plate.y-4.)/9.;')
   s.fragmentShader='uniform sampler2D salt; uniform float flare; uniform float warning; uniform vec3 watchMix; uniform bool glazing; varying vec3 plate;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec2 st=vec2(plate.z+plate.x,plate.y);
    float streak=texture2D(salt,st*vec2(.042,.002)).r;
    float saltStain=texture2D(salt,(st+.23*plate.xz)*.009).g;
    diffuseColor.rgb*=(.82+.17*streak+.17*saltStain);
    diffuseColor.rgb*=1.-.18*smoothstep(.69,.8,streak)*(1.-smoothstep(2.8,4.,plate.y));
    diffuseColor.rgb*=mix(.58,1.,smoothstep(.0,1.7,plate.y+streak*.25));
    float wash=texture2D(salt,st*vec2(.011,.023)).b;
    float rust=smoothstep(.54,.83,streak)*smoothstep(.35,.75,wash);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.184,.09,.05),rust*.39*(1.-smoothstep(2.4,5.,plate.y)));
    vec3 portDist=plate-vec3(.76,6.1,-14.3);
    vec3 indicator=vec3(abs(plate.x-.76)-.618,plate.y-5.651,plate.z+14.28);
    // Individual recessed lamps along the seal. Keep the glow off the rails.
    float lens=length(vec3(indicator.xy,mod(indicator.z,.18)-.09));
    totalEmissiveRadiance+=warning*vec3(1.,.28,.034)*(.44*exp(-32.*lens)+.78*(1.-smoothstep(.012,.024,lens)))*(1.-smoothstep(.48,.54,abs(indicator.z)));
    if((abs(plate.x)<3.1 && abs(plate.z+14.28)<2.61 && plate.y>5.55) ||
       (abs(plate.x)<.71 && abs(plate.y)<.15 && abs(plate.z+.76)<.79)){
     vec2 metalUV=plate.xz+.4*plate.y;
     vec3 pitting=texture2D(salt,metalUV*.29).rgb;
     float saltMark=texture2D(salt,metalUV*.019).r;
     float worn=smoothstep(.58,.84,pitting.b*.58+saltMark*.42);
     diffuseColor.rgb*=.80+.16*pitting.g+.084*saltMark;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.065,.035),worn*.16);
     totalEmissiveRadiance+=diffuseColor.rgb*(.08+.18*pitting.r);
    }
    totalEmissiveRadiance+=vec3(1.,.31,.07)*flare*(.1+diffuseColor.rgb)/(1.+dot(portDist,portDist)*.084);
    // Welds fade at distance so the plate pattern doesn't alias on the horizon.
    vec2 seam=vec2(plate.z*.19+plate.x*.14,plate.y*.62);
    vec2 pitch=max(fwidth(seam),vec2(.001));
    vec2 line=(1.-smoothstep(vec2(.0),pitch+.008,abs(fract(seam+.5)-.5)))*min(vec2(1.),.026/pitch);
    diffuseColor.rgb*=1.-.29*max(line.x,line.y);
    diffuseColor.rgb*=1.-.42*exp(-abs(plate.y-9.69)*3.5)*step(plate.y,9.69);
    diffuseColor.rgb*=1.-.27*exp(-abs(plate.y-4.11)*4.)*step(-11.,plate.z);
    // The three recessed sill lamps throw short pools onto each catwalk.
    if(plate.y>8.95 && plate.y<9.88 && abs(plate.x)>4.4){
     float along=abs(plate.z+3.45);
     vec3 sill=vec3(abs(plate.x)-5.57,plate.y-9.75,min(along,abs(along-2.51)));
     float spill=exp(-dot(sill,sill)*6.)*(1.-smoothstep(9.78,9.88,plate.y));
     totalEmissiveRadiance+=vec3(1.,.74,.46)*spill*(.08+diffuseColor.rgb);
    }
    if(plate.y>4. && plate.y<9.71){
     // Light spilling onto the bulkheads below the shielded work lamps.
     vec3 q=vec3(abs(plate.x),plate.y,plate.z);
     float lampZ=min(min(abs(q.z+1.3),abs(q.z+5.7)),min(abs(q.z-14.),abs(q.z-8.)));
     vec3 deckLight=vec3(q.x-5.87,q.y-5.12,lampZ);
     vec3 bridgeLight=q-vec3(2.62,9.55,-8.86);
     float lit=exp(-dot(deckLight,deckLight)*1.5)+.56*exp(-dot(bridgeLight,bridgeLight)*1.23);
     totalEmissiveRadiance+=lit*vec3(1.,.64,.32)*(.12+1.46*diffuseColor.rgb);
    }
    if(plate.y>10.02 && plate.y<11.45 && diffuseColor.b<.055){
     float glass=exp(-3.7*(plate.y-10.02))*smoothstep(.22,.76,saltStain);
     float sky=smoothstep(10.13,11.49,plate.y+.11*wash);
     totalEmissiveRadiance+=glass*vec3(.022,.075,.105)+sky*vec3(.017,.031,.045);
    }
    float dark=watchMix.z+.52*watchMix.y;
    if(dark>.001 && plate.y>1.){
     vec3 q=vec3(abs(plate.x),plate.y,plate.z);
     vec3 spill=vec3(0.);
     if(glazing && q.y<11.46){
      // Console light falls away up the sloped windows, between mullions.
      float pane=q.x>4.7 ? (q.z+3.45)/(1.+.08*(q.y-10.)) : plate.x/(.91+.074*(q.y-10.));
      float shade=.58+.42*sin(floor(pane)*4.75+q.x*.15);
      float edge=smoothstep(.015,.16,abs(fract(pane)-.5));
      float console=exp(-1.65*abs(q.y-10.39));
      spill+=vec3(.078,.32,.43)*shade*(.74+.26*edge)*(.24+console);
      spill+=vec3(.035,.068,.089)*smoothstep(10.6,11.48,q.y);
     }
     // Shielded warm floods over the side passageways, widening downwards.
     if(q.y<8. && q.x>4.){
      float dz=min(min(abs(q.z+1.3),abs(q.z+5.7)),min(abs(q.z-14.),abs(q.z-8.)));
      float down=max(0.,5.26-q.y);
      float beam=exp(-pow(dz/(.42+.64*down),2.)-.83*down);
      beam*=smoothstep(4.3,5.65,q.x)*(1.-smoothstep(5.25,5.53,q.y));
      float upper=min(min(abs(q.z-12.9),abs(q.z-6.4)),min(abs(q.z-1.4),abs(q.z+8.)));
      float fall=max(0.,7.39-q.y);
      beam+=.53*exp(-pow(upper/(.37+.52*fall),2.)-.67*fall)*(1.-smoothstep(7.35,7.58,q.y));
      spill+=vec3(1.,.58,.255)*beam*(.14+2.6*diffuseColor.rgb);
     }
     // Cool landing strip and forward guard lights on the non-slip deck.
     if(q.y>3.98 && q.y<5.3){
      float dy=abs(q.z-clamp(31.25-2.86*floor((31.25-q.z)/2.86+.5),19.81,31.25));
      float strip=exp(-.67*pow(abs(q.x-4.6),2.)-1.51*dy*dy);
      vec2 fore=vec2(q.x-4.26,q.z+24.);
      float forward=exp(-.29*dot(fore,fore));
      spill+=vec3(.48,.72,1.)*(strip+forward)*(.085+1.82*diffuseColor.rgb)*(1.-smoothstep(4.35,5.3,q.y));
     }
     if(q.y>9.6){
      vec3 nav=q-vec3(5.55,12.01,-6.);
      spill+=(plate.x<0.?vec3(1.,.024,.006):vec3(.012,.92,.28))*.56*exp(-dot(nav,nav)*1.12);
      float mast=exp(-.26*abs(q.y-12.)-.38*q.x-.28*abs(q.z+.8));
      spill+=vec3(.12,.20,.28)*mast*(.22+diffuseColor.rgb);
     }
     totalEmissiveRadiance+=spill*dark;
    }
   `)
  }
 })
 // A shared coverage mask keeps the far side of the hull from showing
 // through the near side, even on double-sided opaque materials.
 for(const m of coatings){
  const compile=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'|patrolFade'
  m.onBeforeCompile=function(s,renderer){
   compile.call(this,s,renderer)
   s.uniforms.patrolFade=U.patrolFade
   s.fragmentShader='uniform float patrolFade;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
    if(patrolFade<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>=patrolFade)discard;`)
  }
 }
 return scene
}

// Time is simulation time throughout, so trails, embers and the hull freeze together.
function effects(scene,noise,rocket,wind){
 const group=new T.Group()
 group.visible=false;scene.add(group)
 // Blender's Flight object is authored upright at the cell centre.
 const socket=rocket.position.clone()
 group.add(rocket)
 const fire=deckFire(group,wind)
 const pressure=pressureLens(group)
 const jet=new T.Mesh(new T.CylinderGeometry(.079,.18,2.35,20,1,true),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{cloud:noise,age:{value:0}},
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D cloud;uniform float age;varying vec2 st;
   void main(){
    float v=st.y;
    float f=texture2D(cloud,vec2(st.x*.038,v*.025+age*.31)).x;
    float pulse=.69+.31*sin(32.*v*v-4.*age+f*1.5);
    vec3 rgb=mix(vec3(1.,.19,.022),vec3(1.,.91,.72),smoothstep(.34,.92,v));
    gl_FragColor=vec4(rgb,(.4+f)*pulse*smoothstep(.07,.94,v+.26*(f-.5)));
   }`
 }))
 jet.name='KestrelExhaust'
 rocket.add(jet)
 const travel=f=>f*(.21+.79*smooth(f,0,.61))
 // One point batch for the exhaust, spray and embers.
 const count=2096,geo=new T.BufferGeometry()
 const capacity=count+12*18
 const xyz=new T.Float32BufferAttribute(new Float32Array(capacity*3),3)
 const tint=new T.Float32BufferAttribute(new Float32Array(capacity*4),4)
 const scale=new T.Float32BufferAttribute(new Float32Array(capacity),1)
 geo.setAttribute('position',xyz);geo.setAttribute('tint',tint);geo.setAttribute('diameter',scale)
 const sprites=new T.Points(geo,new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{pixels:{value:720},cloud:noise,clock:{value:0}},
  vertexShader:`attribute vec4 tint;attribute float diameter;uniform float pixels;varying vec4 c;varying float seed;
   void main(){c=tint;seed=fract(float(gl_VertexID)*.618034);vec4 v=modelViewMatrix*vec4(position,1.);
    gl_PointSize=clamp(diameter*pixels/max(1.,-v.z),1.,410.);
    gl_Position=projectionMatrix*v;}`,
  fragmentShader:`varying vec4 c;varying float seed;uniform sampler2D cloud;uniform float clock;
   void main(){
    vec2 p=2.*gl_PointCoord-1.;
    vec2 q=p*.012+vec2(seed,clock*.006);
    float f=texture2D(cloud,q).x*.58+texture2D(cloud,q*2.31).y*.29+texture2D(cloud,q*5.6).z*.13;
    float shape=1.-dot(p,p)+.76*(f-.5);
    float a=smoothstep(.025,.64,shape);
    float light=.73+.46*f-.29*p.y-.21*p.x;
    gl_FragColor=vec4(c.rgb*light,c.a*a);}`
 }))
 sprites.frustumCulled=false;sprites.renderOrder=4
 sprites.onBeforeRender=r=>{sprites.material.uniforms.pixels.value=r.domElement.height}
 group.add(sprites)
 // One batch of tumbling fragments. Disappear individually into the water.
 const fragments=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshBasicMaterial({color:0x231e1c}),44)
 fragments.frustumCulled=false
 const shard=new T.Object3D()
 group.add(fragments)
 // Short, velocity-aligned streaks under the longer-lived hot fragments.
 const sparks=new T.BufferGeometry()
 const lineCount=124+count-1760
 const tips=new T.Float32BufferAttribute(new Float32Array(lineCount*6),3)
 const energy=new T.Float32BufferAttribute(new Float32Array(lineCount*6),3)
 sparks.setAttribute('position',tips);sparks.setAttribute('color',energy)
 const streaks=new T.LineSegments(sparks,new T.LineBasicMaterial({
  vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending
 }))
 streaks.frustumCulled=false;streaks.renderOrder=5;group.add(streaks)
 const rng=Array.from({length:count},()=>[Math.random(),Math.random(),Math.random(),Math.random()])
 const path=new T.CubicBezierCurve3(),p=new V(),axis=new V(0,1,0),up=new V()
 // Keep each puff at its emission point even as the target rides over a wave.
 const history=[],shipRotation=new T.Quaternion(),drift=new V()

 function start(ship,impact,velocity){
  shipRotation.copy(ship.quaternion)
  ship.localToWorld(path.v0.copy(socket))
  drift.copy(velocity)
  path.v1.copy(path.v0);path.v1.y+=134
  path.v2.copy(impact).lerp(path.v0,.31);path.v2.y+=96
  path.v3.copy(impact)
 }
 // Carry the launcher motion through the first seconds of flight. Exhaust
 // samples use the same curve, but the wake of smoke stays in world space.
 function flightPoint(f,out){
  const seconds=f*(hit-launch)
  return path.getPoint(travel(f),out).addScaledVector(drift,seconds*(1-f)**3)
 }
 function draw(age,impact){
  const u=T.MathUtils.clamp((age-launch)/(hit-launch),0,1),after=age-hit
  sprites.material.uniforms.clock.value=age
  group.visible=true;rocket.visible=age>=unlock+.25&&after<0
  jet.visible=age>=launch&&after<0
  if(after<0)path.v3.copy(impact)
  flightPoint(u,rocket.position)
  // Follow the rolling deck until the missile has cleared the cell.
  const seated=1-smooth(age,launch,launch+.29)
  const depth=1.62-.73*smooth(age,unlock+1.62,launch-.24)
  rocket.position.addScaledVector(up.copy(axis).applyQuaternion(shipRotation),-depth*seated)
  rocket.quaternion.setFromUnitVectors(axis,path.getTangent(travel(u),up))
  if(seated>0)rocket.quaternion.slerp(shipRotation,seated)
  jet.material.uniforms.age.value=age
  jet.scale.y=(.97+.12*sin(age*89)+.09*cos(age*123))*(1-.73*smooth(u,.7,.95))
  jet.position.y=-1.411-1.175*jet.scale.y
  const burn=after-ignitionDelay
  pressure(after,path.v3)
  fire(after,path.v3,impact)
  fragments.count=0
  if(after>0&&after<4.6){
   for(let j=0;j<44;j++){
    const [a,b,c,d]=rng[j],f=burn-.1*a
    const y=path.v3.y+f*(5+b*14-5.6*f)
    if(f<0||y<0)continue
    shard.position.set(path.v3.x+(c-.5)*31*f,y,path.v3.z+(d-.5)*31*f)
    shard.rotation.set(f*15*a,f*12*c,f*8*d)
    shard.scale.set(.04+.13*d,.014+.022*c,.09+.25*a)
    shard.updateMatrix()
    fragments.setMatrixAt(fragments.count++,shard.matrix)
   }
   fragments.instanceMatrix.needsUpdate=true
  }

  let n=0,lines=0
  function emit(size,r,g,b,a){
   xyz.setXYZ(n,p.x,p.y,p.z);scale.setX(n,size);tint.setXYZW(n++,r,g,b,a)
  }
  // Vent from both sides of the seal before ignition. Reuse the spray pool.
  if(age>=unlock&&age<launch+.45){
   for(let i=0;i<86;i++){
    const [a,b,c,d]=rng[i]
    const life=age-unlock-.76-a*1.45
    if(life<0||life>1.28)continue
    p.set((i%2?1:-1)*(.58+life*.34),.054+life*(.32+.4*b),(c-.5)*1.34)
    p.applyQuaternion(shipRotation).add(path.v0).addScaledVector(drift,Math.max(0,age-launch))
    emit(.09+life*(.45+.3*d),.74,.78,.8,.23*smooth(life,0,.1)*(1-smooth(life,.16,1.28)))
   }
  }
  // Short, ragged smoke trails follow the first shards away from the flash.
  if(burn>0 && burn<1.38){
   for(let i=0;i<12;i++){
    const [a,b,c,d]=rng[i],life=burn-.1*a
    if(life<=0)continue
    for(let j=0;j<18;j++){
     const f=life*(.28+.72*j/17),lag=life-f
     const [u,v,w]=rng[18*i+j],scatter=.29+lag*1.24
     p.copy(path.v3)
     p.x+=(c-.5)*31*f+(u-.5)*scatter+lag*wind.value.x
     p.z+=(d-.5)*31*f+(v-.5)*scatter+lag*wind.value.y
     p.y+=f*(5+b*14-5.6*f)+lag*1.65+(w-.5)*scatter
     if(p.y<0)continue
     const tone=.13+.14*w+.16*lag
     emit(.27+.29*u+lag*2.14,tone,tone*.92,tone*.87,
       .52*smooth(life,0,.13)*(1-smooth(life,.36,1.29))*(1-smooth(lag,.08,.51)))
    }
   }
  }
  for(let i=0;i<count;i++){
   const [a,b,c,d]=rng[i],angle=a*2*PI
   if(i>=1634){
    // Uneven curtains of spray close to the surface. The coarser drops
    // fall in short streaks while the finer mist slows down and spreads.
    const life=after-.078-b*.23
    if(life<0||life>2.45)continue
    const bearing=angle+.24*sin(7*angle)
    const speed=(4.4+6.8*d)*(.85+.21*sin(bearing*5))
    const rate=4.7+5.3*c
    const radius=3.4+life*rate
    p.copy(path.v3);p.x+=cos(bearing)*radius;p.z+=sin(bearing)*radius
    p.y=life*(speed-4.9*life)
    if(p.y>0){
     const fade=1-smooth(life,.18,1.88)
     if(i<1760){
      const warm=Math.exp(-after*2.28)
      emit(.67+life*2.4,.47+warm,.55+.22*warm,.61-.25*warm,.134*fade)
     }else{
      const blur=Math.min(life,.016+.03*d),k=.29*fade
      tips.setXYZ(lines,p.x-cos(bearing)*rate*blur,p.y-(speed-9.8*life)*blur,p.z-sin(bearing)*rate*blur)
      energy.setXYZ(lines++,0,0,0)
      tips.setXYZ(lines,p.x,p.y,p.z)
      energy.setXYZ(lines++,k*.83,k*.96,k)
     }
    }
   }else if(i>=660&&i<850){
    // Rapid deck-level expansion of the exhaust cloud.
    const life=age-launch-b*.43
    if(life<0||life>4.3)continue
    p.copy(path.v0)
    const spread=(1-Math.exp(-life*2.7))*(1+c*6.8)
    p.x+=cos(angle)*spread+life*1.54;p.z+=sin(angle)*spread
    p.y+=life*(.45+1.21*d)-.33
    const ash=.43+.22*c+.07*d,hot=Math.exp(-life*6.2)
    emit((1.4+4.9*b+life*1.5)*smooth(life,0,.34),ash+hot,ash+hot*.3,ash*.95,.73*(1-smooth(life,.2,4.3)))
   }else if(i<196||i>=850){
    const f=(i<196?i:i-654)/980,life=age-launch-f*(hit-launch)
    if(life<0||life>3.6)continue
    if(!history[i]){
     history[i]=flightPoint(f,new V()).addScaledVector(path.getTangent(travel(f)),-1.64)
    }
    p.copy(history[i])
    const w=.027+life*(.19+.34*b)
    p.x+=w*cos(angle)*b+life*(.93+.24*sin(35*f));p.z+=w*sin(angle)*b;p.y+=life*(.1+c)
    const fog=.62+.18*d
    const fade=1-smooth(after,0,.84)*(1-smooth(1-f,0,.29))
    emit((.36+.4*smooth(life,0,.13)+life*.96)*(.93+c*.24),fog,fog+.014,fog+.024,
     .38*fade*smooth(life,.014,.085)*(1-smooth(life,.18,3.1))*(1-.53*smooth(f,.7,.96)))
   }else if(i<320){
    const life=burn-a*.23
    if(life<0||life>2.65)continue
    const vx=(b-.5)*51,vz=(d-.5)*51,vy=c*27-2,reach=life/(1+life*.76)
    p.copy(path.v3);p.x+=reach*vx;p.z+=reach*vz;p.y+=reach*vy-4.9*life*life
    if(p.y<=0)continue
    const heat=(1-smooth(life,.08,.56+.83*d))*(.3+.65*a)
    emit(.032+b*.096,1,.51,.11,heat)
    if(heat>0){
     const blur=Math.min(life,.047*heat/(1+life))
     tips.setXYZ(lines,p.x-vx*blur,p.y-(vy-9.8*life)*blur,p.z-vz*blur)
     energy.setXYZ(lines++,0,0,0)
     tips.setXYZ(lines,p.x,p.y,p.z)
     energy.setXYZ(lines++,heat,.57*heat,.18*heat)
    }
   }else{
    // Buoyant flecks of burning paint lofted from the listing deck.
    const life=burn-b*2.38
    if(life<0||life>2.16)continue
    const radius=1.2+c*3.3+life*.65
    p.copy(impact)
    p.x+=radius*cos(angle)+life*wind.value.x*1.9+.27*sin(life*5+angle)
    p.z+=radius*sin(angle)+life*wind.value.y*1.9+.33*cos(life*4+angle)
    p.y+=life*(3+6*d)-life*life*.72
    const glow=(1-smooth(life,.32,2.16))*(1-smooth(after,2.42,3.33))
    if(glow>0&&p.y>0)emit(.027+.07*c,1,.43+.39*d,.07,glow)
   }
  }
  sparks.setDrawRange(0,lines)
  if(lines)tips.needsUpdate=energy.needsUpdate=true
  geo.setDrawRange(0,n);xyz.needsUpdate=tint.needsUpdate=scale.needsUpdate=true
  return rocket.position
 }
 return {start,draw,group,origin:path.v0}
}

// The reveal, engine pass and impact share the simulation clock. When paused
// or muted, release the sources and resume at the current shot offset.
function soundtrack(ac,bus,music){
 const tracks=[
  {data:score,start:0,gain:1.8,score:true},
  {data:orbitSound,start:0,gain:1.47},
  {data:hatchSound,start:unlock,gain:.92},
  {data:launchSound,start:launch,gain:.83},
  {data:climbSound,start:launch+.55,gain:1.08,pan:[-.33,.38]},
  {data:passSound,start:hit-1.72,gain:.76,pan:[.38,-.09]},
  {data:pressureSound,start:hit,gain:1.21},
  {data:hitSound,start:hit+ignitionDelay,gain:.94},
  {data:sinkSound,start:hit+1.45,gain:.84}
 ]
 for(const track of tracks){
  ac.decodeAudioData(track.data.slice().buffer).then(b=>track.buffer=b)
   .catch(()=>console.warn('Kestrel audio unavailable at',track.start))
 }
 return (time,quiet)=>{
  for(const track of tracks){
   const at=time-track.start,clip=track.buffer
   if(!clip||at<0)continue
   if(quiet||at>=clip.duration){
    if(track.source){track.source.stop();track.source=null}
    continue
   }
   if(!track.source){
    const source=ac.createBufferSource()
    source.buffer=clip
    track.level=ac.createGain()
    track.level.gain.value=track.gain
    if(track.pan){
     track.panner=ac.createStereoPanner()
     source.connect(track.panner).connect(track.level)
    }else source.connect(track.level)
    track.level.connect(track.score?music:bus)
    source.start(0,at)
    track.source=source
   }
   if(track.score){
    // Leave space for the command, then push the strings back under the motor.
    const gain=time<3?1.8:time<5.05?.42:time<launch+.3?1.55:time<hit-.7?1.95:time<hit+1?.74:1.26
    track.level.gain.setTargetAtTime(gain,ac.currentTime,.085)
   }
   if(track.pan){
    const [left,right]=track.pan
    track.panner.pan.setTargetAtTime(left+(right-left)*smooth(at,0,clip.duration*.86),ac.currentTime,.045)
   }
  }
 }
}

// A moving exclusion zone. The normal patrol turns away from the starting
// lane, leaving room to sail straight past it without triggering the attack.
export function warship(scene,spectrum,spray,U){
 const comms=kestrelRadio()
 let delay=0,mix
 const hud=document.getElementById('vanta'),text=hud.querySelector('span'),range=hud.querySelector('b')
 const arrow=hud.querySelector('svg')
 const target=new V(),from=new V(),side=new V(),look=new V(),delta=new V()
 const velocity=new V(),radius=U.patrolRadius.value
 let underway=0
 let enemy,rocket,scanner,hatch,placed=false,next=.18,age=-1,fx,sound,missile,distance=0
 // Keep the light count fixed. Adding a point light mid-shot recompiles every
 // lit material, including the player's ship when it re-enters the frustum.
 const flare={value:0},warning={value:0}
 let updateLights
 const ready=model(U,flare,warning).then(ship=>{
  enemy=ship
  hatch=ship.getObjectByName('CellHatch')
  scanner=ship.getObjectByName('Scanner')
  rocket=ship.getObjectByName('Flight')
  rocket.removeFromParent()
  ship.visible=false
  scene.add(ship)
  updateLights=kestrelLights(ship,U)
  fx=effects(scene,U.tex,rocket,U.windRate)
  return [ship,fx.group]
 })
 function place(x,z,yaw){
  comms.reset()
  underway=0
  const ahead=330,right=275
  enemy.position.set(x+right*cos(yaw)-ahead*sin(yaw),0,z-right*sin(yaw)-ahead*cos(yaw))
  enemy.rotation.set(0,yaw+PI-.31,0,'YXZ')
  enemy.visible=placed=true
 }
 function ride(dt){
  scanner.rotation.y+=dt*1.92
  // Integrate the arc in metres, independent of frame rate. The local bow
  // points down -Z. A small speed variation keeps the turn gradual in waves.
  underway+=dt
  const speed=5.65+.43*sin(underway*.112)
  const angle=enemy.rotation.y,turn=speed*dt/radius
  const step=2*radius*sin(turn*.5)
  enemy.position.x-=step*sin(angle+turn*.5)
  enemy.position.z-=step*cos(angle+turn*.5)
  enemy.rotation.y+=turn
  const {x,z}=enemy.position,yaw=enemy.rotation.y
  velocity.set(-sin(yaw)*speed,0,-cos(yaw)*speed)
  const h=(i,j)=>spectrum.height(x+i*cos(yaw)+j*sin(yaw),z-i*sin(yaw)+j*cos(yaw))
  const a=h(0,-26),b=h(0,26),l=h(-5,0),r=h(5,0)
  const alpha=1-Math.exp(-dt*2.8)
  enemy.position.y+=((a+b+l+r)*.25-enemy.position.y)*alpha
  enemy.rotation.x+=(Math.atan2(a-b,52)-enemy.rotation.x)*alpha
  enemy.rotation.z+=(Math.atan2(r-l,10)*.48-speed*speed/(9.81*radius)-enemy.rotation.z)*alpha
 }
 function update(dt,x,z,yaw,miles,blocked,muted){
  const result=advance(dt,x,z,yaw,miles,blocked,muted)
  if(mix){
   // Let the VHF lead in, then pull back wind, rain, engine and hull slaps
   // together. Release when sailing out of range or ending the encounter.
   let level=1
   if(age<0 && comms.speaking)level=.46
   if(age>=0 && result!=='lost')level=age-delay<launch ? .16 : .29
   if(level!==mix.level){
    const fade=level<mix.level ? .065 : .38
    for(const bus of mix.buses)bus.gain.setTargetAtTime(level,bus.context.currentTime,fade)
    mix.level=level
   }
  }
  return result
 }
 function advance(dt,x,z,yaw,miles,blocked,muted){
  if(!enemy)return
  if(!placed&&miles>=next&&!blocked)place(x,z,yaw)
  if(!placed)return
  // Pin the launch to the moving socket even when a frame spans ignition.
  const untilLaunch=launch+delay-age
  if(age>=0 && untilLaunch>0 && untilLaunch<=dt){
   ride(untilLaunch)
   fx.start(enemy,target,velocity)
   ride(dt-untilLaunch)
  }else ride(dt)
  U.patrol.value.set(enemy.position.x,enemy.position.z,cos(enemy.rotation.y),sin(enemy.rotation.y))
  updateLights()
  delta.set(enemy.position.x-x,0,enemy.position.z-z)
  distance=delta.length()
  U.patrolFade.value=age<0?1-smooth(distance,465,650):1
  if(age<0&&distance>650){
   U.patrol.value.set(0,0,0,0);comms.reset()
   enemy.visible=placed=false;next=miles+.42;hud.hidden=true;return
  }
  hud.hidden=age<0&&(blocked||distance>450)
  if(hud.hidden)comms.clear()
  else comms.update(dt,age<0?null:age-delay,muted)
  if(!hud.hidden){
   hud.style.opacity=age<0?1-smooth(distance,405,450):1
   const metres=Math.ceil(distance)+' m'
   if(range.textContent!==metres)range.textContent=metres
   arrow.style.transform='rotate('+(Math.atan2(delta.x,-delta.z)+yaw)+'rad)'
   const message=t(age<0?'Limit {0} m':age-delay<launch?'Target lock':age-delay<hit?'Incoming missile':'Hull breached',exclusion)
   if(text.textContent!==message)text.textContent=message
  }
  if(age<0&&(blocked||distance>exclusion||!dt))return
  if(age<0){
   age=0
   delay=comms.remaining
   document.body.classList.add('vantaStrike')
   hud.classList.add('locked')
   sound?.(-delay,muted)
   return 'lock'
  }
  age+=dt
  sound?.(age-delay,!dt||muted)
  if(age-delay>=finish){
   fx.group.visible=false
   U.patrolFade.value=0
   U.patrol.value.set(0,0,0,0);U.blast.value.set(0,0,-1)
   comms.clear()
   return 'lost'
  }
 }
 function draw(boat,camera){
  if(age<0)return
  shot(boat,camera,age-delay)
 }
 function shot(boat,camera,age){
  const after=age-hit
  if(after>0){
   const sinking=smooth(after,.35,7.5)
   boat.position.y-=sinking*(5+26*sinking)
   boat.rotation.z+=.23*sin(after*6)*Math.exp(-after*1.36)+.87*smooth(after,.08,5.9)
   boat.rotation.x-=.52*smooth(after,.38,6.2)
  }
  boat.updateMatrixWorld(true)
  target.set(0,3.52,-6).applyMatrix4(boat.matrixWorld)
  if(age<launch)fx.start(enemy,target,velocity)
  if(age<hit){
   from.subVectors(fx.origin,target).setY(0).normalize()
   side.set(-from.z,0,from.x)
  }
  const lidTime=age-unlock
  const stop=Math.max(0,lidTime-2.33)
  hatch.rotation.x=.036*smooth(lidTime,.06,.32)+1.754*smooth(lidTime,.84,2.33)
    +.033*sin(stop*35)*Math.exp(-stop*10)
  warning.value=lidTime<-.22||age>=launch?0:.4+2.6*smooth(sin(lidTime*10),-.42,.5)
  flare.value=age<launch?0:4.2*Math.exp(-(age-launch)*4.2)
  missile=fx.draw(age,target)
  if(after>0){
   U.blast.value.set(missile.x,missile.z,after)
   const tick=Math.floor(after*6)
   if(tick!==lastBurst&&after<6.9){
    lastBurst=tick
    const s=tick%2?1:-1
    delta.set(s*3.2,2,-6+9*sin(tick*2.13)).applyMatrix4(boat.matrixWorld)
    spray(delta.x,delta.z,s*cos(boat.rotation.y),-s*sin(boat.rotation.y),after<.65?1.93:1.03)
   }
  }
  if(age<2.94){
   // Sweep from the bow to the waterline broadside. Stay clear of large swells.
   const angle=enemy.rotation.y+.84+.21*age
   const radius=(88-4*age+Math.max(0,-age)*2.5)*Math.max(1,1.75/camera.aspect)
   camera.position.copy(enemy.position)
   camera.position.x-=radius*sin(angle)
   camera.position.z-=radius*cos(angle)
   camera.position.y=Math.max(6.7,camera.position.y+8.1-.48*age)
   look.set(0,7,-5).applyAxisAngle(delta.set(0,1,0),enemy.rotation.y).add(enemy.position)
  }else if(age<5.38){
   // Reverse angle over the stern. Move down toward the bridge during the order.
   const f=(age-2.94)/2.44
   const wide=Math.max(1,1.56/camera.aspect)
   camera.position.set(34+11*f,34-9*f,56-30*f).multiplyScalar(wide).applyMatrix4(enemy.matrixWorld)
   look.set(0,6.3+f,3-10*f).applyMatrix4(enemy.matrixWorld)
  }else if(age<launch-.22){
   // Both camera and sight line ride the launcher, including roll and pitch.
   const f=(age-5.38)/(launch-.22-5.38)
   const wide=Math.max(1,1.33/camera.aspect)
   camera.position.set(2.44-1.25*f,2.66-.86*f,-2.7-.56*f).multiplyScalar(wide)
    .applyQuaternion(enemy.quaternion).add(fx.origin)
   look.set(0,.13+.52*smooth(lidTime,.7,2.32),.26*f).applyQuaternion(enemy.quaternion).add(fx.origin)
   look.y+=.022*Math.exp(-stop*11)*sin(stop*53)
  }else if(age<launch+1.26){
   const rise=smooth(age,launch,launch+1.26)
   const angle=enemy.rotation.y+.89
   const r=11.5+rise*8
   camera.position.copy(fx.origin)
   camera.position.x-=sin(angle)*r;camera.position.z-=cos(angle)*r
   camera.position.y+=4.1+rise*9.4
   look.copy(fx.origin).lerp(missile,.89*smooth(age,launch,launch+.23));look.y+=1.37
  }else if(age<launch+3.21){
   // Track the rising trail against the horizon, then bank over the apex.
   const rise=smooth(age,launch+1.26,launch+3.21)
   camera.position.copy(missile).addScaledVector(side,12+rise*10).addScaledVector(from,-9+rise*17)
   camera.position.y+=3+rise*8
   look.copy(missile).addScaledVector(from,-2.6)
   look.y-=1.7
  }else if(age<hit-1.36){
   const follow=smooth(age,launch+3.21,hit-1.36)
   camera.position.copy(missile).addScaledVector(side,8-5*follow).addScaledVector(from,6+10*follow)
   camera.position.y+=4+follow*3
   look.copy(missile).lerp(target,.019+.073*follow)
  }else{
   const pullback=smooth(after,0,6)
   look.set(boat.position.x,2.5,boat.position.z)
   const arc=smooth(after,-1.36,.7)
   camera.position.copy(look).addScaledVector(from,-35+13*arc-12*pullback).addScaledVector(side,21+5*arc+13*pullback)
   look.addScaledVector(from,3.5*arc)
   camera.position.y=10+8*pullback
   if(after<0)look.lerp(missile,.38*(1-smooth(after,-1.38,0)))
   else{
    const burn=Math.max(0,after-ignitionDelay)
    const punch=Math.exp(-burn*2.6)
    camera.position.y+=sin(burn*42)*punch*1.29+.32*sin(Math.min(1,after/.23)*PI)
    look.x+=sin(burn*56)*punch*.72
    look.y+=3.6*smooth(after,0,1.3)-5.2*pullback
   }
  }
  camera.lookAt(look)
 }
 let lastBurst=-1
 return {ready,update,draw,get active(){return age>=0},get age(){return age},
  get transmission(){return comms.signal},get speaking(){return comms.speaking},
  connect(ac,bus,crew,radio,music,environment,hullHits){
   mix={level:1,buses:[environment,hullHits]}
   sound=soundtrack(ac,bus,music)
   comms.connect(ac,crew,radio)
  }
 }
}
