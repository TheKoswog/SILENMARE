import {t} from '../i18n/i18n.js'
import * as T from 'three'
import rumble from '../../assets/audio/abyss-voice.ogg'
import watch from '../../assets/audio/crew-watch.ogg'
import deck from '../../assets/audio/crew-deck.ogg'
import breath from '../../assets/audio/crew-breath.ogg'
import huge from '../../assets/audio/crew-huge.ogg'

// Each actor recorded two takes. The offsets exclude the pause between them.
const crew=[
 {audio:watch,role:'LOOKOUT',at:3.68,side:-.31,takes:[[1.79,1.48,'Captain! Look down!'],[0,1.34,'What the hell is that?']]},
 {audio:deck,role:'DECKHAND',at:6.55,side:.35,takes:[[0,1.8,'It’s right under us!'],[2.2,1.73,'I can’t see where it ends.']]},
 {audio:breath,role:'LOOKOUT',at:8.4,side:-.31,lead:1.47,takes:[[0,3.25,'What… what was that?']]},
 {audio:huge,role:'DECKHAND',at:11.62,side:.35,lead:.53,takes:[[0,3.3,'It was… it was huge.']]}
]

// The crossing is aimed at the projected track when the signal is reached.
export const passage={value:new T.Vector4(0,0,0,-1)}
export function encounter(caption){
 const pose=passage.value
 const voices=crew.map(actor=>({...actor}))
 let take=0,direction=1,struck=false
 let vx=0,vz=0,ctx,buffer,player,pan,weather,animal
 function connect(ac,master,environment=master,crewOutput=master){
  ctx=ac
  pan=ac.createStereoPanner()
  // The weather bus follows the radio mix, independent of the crew.
  weather=ac.createGain()
  weather.connect(environment)
  animal=ac.createGain()
  pan.connect(animal).connect(master)
  ac.decodeAudioData(rumble.slice().buffer).then(b=>buffer=b).catch(()=>console.warn('Abyss audio unavailable.'))
  for(const voice of voices){
   voice.pan=ac.createStereoPanner()
   voice.pan.pan.value=voice.side
   voice.pan.connect(crewOutput)
   ac.decodeAudioData(voice.audio.slice().buffer).then(b=>voice.buffer=b).catch(()=>console.warn('Crew audio unavailable.'))
  }
  return weather
 }
 function start(x,d,yaw,v,coasting=false){
  struck=false
  if(player){player.stop(ctx.currentTime);player=null}
  for(const voice of voices){
   if(voice.source){voice.source.stop(ctx.currentTime);voice.source=null}
   voice.line=voice.takes[take%voice.takes.length]
  }
  direction=take?-1:1
  // Forecast the actual path to the crossing, including drag after shutdown.
  let leadSpeed=v
  if(coasting){
   let distance=0
   for(let i=0;i<60;i++){
    distance+=v*.1
    v=Math.max(0,v-.1*(.12+.15*v+.017*v*v))
   }
   leadSpeed=distance/6
  }
  pose.set(x-leadSpeed*sin(yaw)*3.2,-d-leadSpeed*cos(yaw)*3.2,yaw+take*Math.PI,0)
  take=1-take
  vx=-sin(yaw)*leadSpeed*.46
  vz=-cos(yaw)*leadSpeed*.46
 }
 // Re-estimate the intercept if the captain cuts power during the approach.
 // Steering is speed limited and ends at contact, leaving the exit unsteered.
 function pursue(dt,x,d,yaw,v,coasting){
  const left=4.5-pose.w
  if(pose.w<0||struck||left<=0||dt<=0)return
  const step=left/28
  let distance=0
  for(let i=0;i<28;i++){
   distance+=v*step
   if(coasting)v=Math.max(0,v-step*(.12+.15*v+.017*v*v))
  }
  const dx=x-(distance+5)*sin(yaw)-(pose.x+vx*left)
  const dz=-d-(distance+5)*cos(yaw)-(pose.y+vz*left)
  const error=hypot(dx,dz)
  if(error<5)return
  const gain=Math.min(13,(error-5)*2.1)*dt/error
  pose.x+=dx*gain;pose.y+=dz*gain
 }
 function update(dt,quiet,az){
  if(pose.w<0)return 0
  pose.w+=dt
  pose.x+=vx*dt;pose.y+=vz*dt
  const age=pose.w;swim(age,direction)
  // First callout precedes the impact. Ease the wind and water down
  // ahead of the dialogue and recover gradually after the last syllable.
  const hush=smooth(age,2.35,3.65)*(1-smooth(age,14.55,15))
  let speaking=null,dialogue=0
  for(const voice of voices){
   const [offset,duration]=voice.line
   const elapsed=age-voice.at
   dialogue=Math.max(dialogue,smooth(elapsed,(voice.lead||0)-.29,voice.lead||0)*(1-smooth(elapsed,duration,duration+.38)))
   if(age<15&&elapsed>=(voice.lead||0)&&elapsed<duration+.45)speaking=voice
   if(quiet||elapsed<0||elapsed>=duration){
    if(voice.source){voice.source.stop(ctx.currentTime);voice.source=null}
   }else if(voice.buffer&&!voice.source){
    const source=voice.source=ctx.createBufferSource()
    source.buffer=voice.buffer
    source.connect(voice.pan)
    source.start(ctx.currentTime,offset+elapsed,duration-elapsed)
   }
  }
  if(weather&&dt>0){
   const target=1-hush*(.61+.19*dialogue)
   weather.gain.setTargetAtTime(target,ctx.currentTime,age<14.55?.065:.58)
   animal.gain.setTargetAtTime(1-.53*dialogue,ctx.currentTime,.072)
  }
  if(caption){
   caption.hidden=!speaking
   if(speaking&&caption.lastElementChild.textContent!==t(speaking.line[2])){
    caption.firstElementChild.textContent=t(speaking.role)
    caption.lastElementChild.textContent=t(speaking.line[2])
   }
  }
  if(player&&(quiet||age>=15)){
   player.stop(ctx.currentTime);player=null
  }
  if(age>=15){pose.w=-1;return 0}
  if(!quiet&&buffer&&!player&&age<buffer.duration){
   player=ctx.createBufferSource()
   player.buffer=buffer
   player.connect(pan)
   player.start(ctx.currentTime,age)
  }
  if(player)pan.pan.setValueAtTime(direction*.7*Math.cos(az)*Math.tanh((age-5)*.43),ctx.currentTime)
  return T.MathUtils.smoothstep(age,0,3.2)*(1-T.MathUtils.smoothstep(age,11,15))
 }
 function contact(x,z,yaw,heave,roll,pitch){
  if(struck||pose.w<2.7||pose.w>9.8)return null
  // Test the rising shoulder and ridge against the immersed portion of
  // the hull. The closest point on the bilge supplies the moment arm.
  for(let i=9;i<=32;i++){
   const b=backbone.value[i]
   const dx=pose.x+cos(pose.z)*b.x+sin(pose.z)*b.z-x
   const dz=pose.y-sin(pose.z)*b.x+cos(pose.z)*b.z-z
   const across=dx*cos(yaw)-dz*sin(yaw),along=dx*sin(yaw)+dz*cos(yaw)
   const station=Math.max(-16,Math.min(8,along))
   const beam=2.7-.8*smooth(-station,9,16)
   const side=Math.sign(across)||-direction
   const offset=Math.min(beam,Math.abs(across))
   const keel=heave-2.35+.86*(offset/beam)**2+side*offset*sin(roll)-station*sin(pitch)
   const gap=Math.hypot(Math.abs(across)-offset,along-station,keel-b.y)
   if(gap>b.w+1.38)continue
   struck=true
   return {side,station,force:.84+.16*smooth(b.w,3,5.5)}
  }
  return null
 }
 return {connect,start,update,contact,pursue}
}

// Each knot is a 2 m section. Solve for the axial distance last so the
// submerged mass keeps a constant length through each stroke.
const links=56
export const backbone={value:Array.from({length:links+1},()=>new T.Vector4())}
const smooth=T.MathUtils.smoothstep
const {sin,cos,exp,sqrt,hypot}=Math
export function swim(age,direction=1){
 const bones=backbone.value
 const head=age*14.3-53+2.25*sin(age*.94)
 const dive=8*smooth(age,7.9,12.7)+5*(1-smooth(age,.3,2.8))
 for(let i=0;i<=links;i++){
  const s=i*2
  const phase=.078*s+.000155*s*s-1.62*age+.34*sin(.91*age-.05*s)
  const drive=.52+.48*smooth(s,1,25)
  const recoil=smooth(s,54,98)*exp(-(((age-8.6)/1.75)**2))
  const amplitude=(2.92+.052*s)*drive
  const lateral=direction*(amplitude*sin(phase)+1.1*sin(.053*s-age*.8)+
    5.4*sin((head-s)*.043+.37)+.057*(s-44)+3.7*recoil*sin(phase+1.2))
  // Both ends stay down in the dark. Only offset, broad sections of
  // the back come into view as they roll up through the moonlight.
  const ends=1-smooth(s,0,19)+smooth(s,88,112)
  let depth=7.6+1.87*sin(.071*s-1.18*age+.34)+1.31*cos(.107*s-.74*age)+dive+ends*9-1.3*recoil
  const shoulder=exp(-(((s-32)/10)**2))
  let width=1.8+4.26*smooth(s,0,18)+1.76*shoulder+.36*sin(.17*s+.21)
  width*=1-.91*smooth(s,58,113)
  const surge=exp(-(((head-s)/19)**2))*smooth(s,9,21)*(1-smooth(s,55,75))
  depth=Math.max(width+.85,depth-4.6*surge)
  if(!i){bones[i].set(head,-depth,lateral,width);continue}
  const previous=bones[i-1]
  const dy=-depth-previous.y,dz=lateral-previous.z
  const k=Math.min(1,1.72/Math.max(.01,hypot(dy,dz)))
  bones[i].set(previous.x-sqrt(4-k*k*(dy*dy+dz*dz)),previous.y+k*dy,previous.z+k*dz,width)
 }
}

// Sample the water pushed upward by the closest part of the back at the two
// rails. The boat only heels if that pressure actually reaches the hull.
export function displacement(x,z){
 const center=passage.value
 if(center.w<0||center.w>13)return 0
 const dx=x-center.x,dz=z-center.y
 const u=dx*cos(center.z)-dz*sin(center.z),v=dx*sin(center.z)+dz*cos(center.z)
 let lift=0
 for(const b of backbone.value){
  const distance=(u-b.x)**2+(v-b.z)**2
  if(distance<810)lift=Math.max(lift,b.w*exp(-distance/145+.2*(b.y+b.w)))
 }
 return .52*lift*smooth(center.w,1,3)*(1-smooth(center.w,10,13))
}

// Intersect the refracted view ray with tapered spine segments in 3D.
// The spine is monotonic along the crossing axis, so a short binary
// search finds the neighbourhood even as the animal turns and dives.
export const deepShadow=`
uniform vec4 passage;
uniform vec4 backbone[${links+1}];
// Tapered paired fins scull at different depths and sweep back on the
// recovery stroke. They are seen only by rays refracted through the sea.
float foil(vec3 origin,vec3 ray,vec3 base,vec3 tip,float width){
 vec3 axis=tip-base,delta=base-origin;
 vec3 a=axis-ray*dot(axis,ray);
 float u=clamp(-dot(delta,a)/max(.001,dot(a,a)),0.,1.);
 vec3 offset=delta+axis*u;
 vec3 lateral=offset-ray*dot(offset,ray);
 return length(lateral)-width*sqrt(max(.001,1.-u))*(.9+.23*sin(3.14*u));
}
vec3 underWater(vec3 radiance,vec3 eye,vec3 normal,float fres,float light,float eddy){
 float age=passage.w;
 float cs=cos(passage.z),sn=sin(passage.z);
 mat2 local=mat2(cs,sn,-sn,cs);
 vec3 point=p;
 point.xz=local*(p.xz-passage.xy);
 if(abs(point.z)>94.||abs(point.x)>152.)return radiance;
 vec3 ray=refract(-eye,normalize(mix(vec3(0.,1.,0.),normal,.84)),.751);
 ray.xz=local*ray.xz;
 float axis=point.x+ray.x*(point.y+7.)/max(.42,-ray.y);
 int lo=0,hi=${links};
 for(int j=0;j<6;j++){
  int mid=(lo+hi)/2;
  if(backbone[mid].x>axis)lo=mid;else hi=mid;
 }
 float edge=1000.,along=0.,radius=0.,travel=0.;
 vec3 radial=vec3(0.),tangent=vec3(0.);
 float pressure=0.;
 // Project each segment onto the plane perpendicular to the water ray.
 for(int j=-5;j<=5;j++){
  int i=clamp(lo+j,0,${links-1});
  vec4 a=backbone[i],ab=backbone[i+1]-a;
  vec3 delta=a.xyz-point;
  vec3 projected=ab.xyz-ray*dot(ab.xyz,ray);
  float u=clamp(-dot(delta,projected)/max(.0001,dot(projected,projected)),0.,1.);
  vec3 center=delta+u*ab.xyz;
  float path=dot(center,ray);
  vec3 side=path*ray-center;
  float station=2.*(float(i)+u);
  float beam=a.w+u*ab.w;
  float broad=exp(-.0029*(station-23.)*(station-23.));
  float lateral=abs(dot(side,normalize(vec3(-ab.z,0.,ab.x))))/max(.001,length(side));
  float r=beam*(1.+(.08+.28*broad)*lateral*lateral);
  float gap=length(side)-r;
  if(gap<edge){
   along=2.*(float(i)+u);edge=gap;radius=r;travel=path;
   radial=side;tangent=ab.xyz*.5;
  }
  float f=clamp(-dot(delta.xz,ab.xz)/dot(ab.xz,ab.xz),0.,1.);
  vec3 nearPoint=delta+ab.xyz*f;
  pressure=max(pressure,exp(-.022*dot(nearPoint.xz,nearPoint.xz)+.24*(nearPoint.y+a.w)));
 }
 float finEdge=1000.;
 for(int k=0;k<2;k++){
  float sideSign=k==0?-1.:1.;
  float stroke=sin(age*1.35+sideSign*.31);
  vec3 root=backbone[12].xyz;
  vec3 wrist=root+vec3(-5.+stroke,-1.+stroke*2.,sideSign*14.);
  vec3 tip=wrist+vec3(-10.-stroke*2.,-1.7+stroke,sideSign*(6.+stroke));
  finEdge=min(finEdge,foil(point,ray,root,wrist,4.8));
  finEdge=min(finEdge,foil(point,ray,wrist,tip,2.65));
  vec3 tail=backbone[48].xyz;
  vec3 fluke=tail+vec3(-9.,2.5*sin(age*2.1),sideSign*10.);
  finEdge=min(finEdge,foil(point,ray,tail,fluke,3.9));
 }
 float fade=smoothstep(.35,2.85,age)*(1.-smoothstep(10.,14.,age));
 float mask=(1.-smoothstep(66.,94.,abs(point.z)))*(1.-smoothstep(111.,152.,abs(point.x)));
 float visibility=fade*mask*(1.-.94*fres)*smoothstep(.02,.52,eye.y);
 float film=max(1.55,travel-sqrt(max(0.,radius*radius-dot(radial,radial))));
 float clarity=exp(-.11*film)*smoothstep(0.,7.,along)*(1.-smoothstep(102.,112.,along));
 float blur=.37+.132*film+.52*eddy;
 float cover=1.-smoothstep(-blur,blur,edge);
 float fins=(1.-smoothstep(-1.4,1.4,finEdge))*(1.-cover);

 vec3 skinNormal=normalize(radial-ray*sqrt(max(.001,radius*radius-dot(radial,radial))));
 float side=dot(skinNormal,normalize(cross(tangent,vec3(0.,1.,0.))));
 float dorsum=max(0.,skinNormal.y);
 // A twisting ridge catches broken shafts of light as the back rolls.
 vec2 skinUV=vec2(along,side*radius);
 float grain=fb(skinUV*vec2(.33,.86));
 float ridge=side-.17*sin(.108*along-1.5*age)-.05*(grain-.5);
 float fold=abs(ridge)+.036*sin(2.4*along+grain*3.);
 float ribs=.5+.5*cos(along*2.16+fold*6.+grain*2.);
 float crest=exp(-fold*fold*55.)*(.3+.7*ribs)+.24*exp(-140.*pow(abs(fold-.38),2.));
 float pigment=(.18+.55*grain+.33*crest)*(.29+.71*dorsum);
 float glint=pow(max(0.,dot(skinNormal,normalize(vec3(-.42,.8,.55)))),8.);
 float factor=.23+.77*light;
 vec3 skin=factor*(vec3(.003,.012,.014)*pigment+vec3(.004,.009,.011)*glint);
 float shafts=smoothstep(.28,.72,fb(p.xz*.67+normal.xz*1.7+t*.27));
 skin+=factor*vec3(.012,.038,.042)*dorsum*crest*shafts*exp(-.15*film);
 // Scattered moonlight above the submerged body. Texture is anchored in
 // the ocean, not attached to the silhouette or the camera.
 float cloud=fb(p.xz*.19+normal.xz*.83+t*.13);
 float lobe=exp(-.00099*point.z*point.z-.00023*point.x*point.x);
 float window=visibility*lobe*(.29+.86*cloud+.31*eddy);
 vec3 backlight=vec3(.016,.067,.094)*factor*window;
 vec3 water=radiance+backlight;
 float shade=visibility*(cover*min(.94,clarity*1.58)+fins*.61);
 vec3 filtered=mix(water,skin,.87);
 water=mix(water,filtered,shade);
 // Fine wind ripples and disturbed plankton remain visible on top.
 float broken=smoothstep(.46,.79,eddy*.7+cloud*.3);
 float swirls=.5+.5*sin(9.3*sqrt(max(0.,-log(max(pressure,.00001))))-age*3.+cloud*4.);
 water+=factor*visibility*vec3(.015,.036,.043)*pressure*broken*(.09+.91*swirls);
 float rim=exp(-.16*edge*edge)*exp(-.095*film);
 float flecks=smoothstep(.60,.79,fb(p.xz*2.4+normal.xz*3.+cloud+t*.37));
 water+=factor*visibility*vec3(.009,.042,.053)*rim*flecks*(.35+1.2*swirls);
 return water;
}
`
