import {winterPlate} from '../sea/fields.js'
import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import day from '../../assets/sky/kloofendal_48d_partly_cloudy_puresky.hdr'

function panorama(bytes){
 const a=new HDRLoader().parse(bytes.buffer)
 const tex=new T.DataTexture(a.data,a.width,a.height,T.RGBAFormat,T.HalfFloatType)
 tex.wrapS=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.mapping=T.EquirectangularReflectionMapping
 tex.flipY=true;tex.needsUpdate=true
 return tex
}
// CC0 panorama by Poly Haven for the hull environment.
const studio=panorama(day)
export const hours={winterPlate,skyPixel:{value:.001},solarDir:{value:new T.Vector3()},lunarDir:{value:new T.Vector3()},twilightBlue:{value:0},lightMix:{value:new T.Vector3(0,1,0)},sun:{value:new T.Vector3(1,.18,0)},skyTurn:{value:0},midnight:{value:0},clearSky:{value:0},sidereal:{value:1.52+(Math.random()-.5)*2.1}}
// The bridge and navigation lamps remain visible under a dark rain front.
// Keep this separate from the clock weights used by the sky and the sea.
export const lampMix=new T.Vector3()
export const atmosphere=`
uniform sampler2D cloudMap,winterPlate;
uniform vec3 lightMix,sun;
uniform float midnight,clearSky,twilightBlue;
uniform vec3 solarDir,lunarDir,frontDir;
uniform float skyPixel,frontLight;
vec3 skyRadiance(vec3 d,bool resolve){

 float h=clamp(d.y,0.,1.);
 vec2 uv=vec2(.5+atan(d.z,d.x)*.15915494,asin(h)*.63661977);
 vec4 layer=textureLod(cloudMap,uv,0.);
 float gap=layer.a,cloud=1.-gap,edge=4.*gap*cloud;
 float sunset=pow(max(0.,dot(solarDir,d)),5.);
 float halo=pow(max(0.,dot(lunarDir,d)),12.);
 float sunlight=smoothstep(-.019,.024,solarDir.y);
 float moonlight=smoothstep(-.012,.065,lunarDir.y)*lightMix.z;
 float lowSun=1.-smoothstep(.015,.24,solarDir.y);
 vec3 dusk=mix(vec3(.418,.429,.552),vec3(.197,.273,.405),twilightBlue);
 vec3 horizonColor=vec3(.69,.773,.831)*lightMix.x+dusk*lightMix.y+vec3(.139,.166,.19)*lightMix.z;
 vec3 zenith=vec3(.128,.314,.56)*lightMix.x+vec3(.083,.128,.231)*lightMix.y+vec3(.018,.032,.06)*lightMix.z;
 vec3 background=mix(zenith,horizonColor,exp(-h*4.56));
 background+=sunset*lightMix.y*vec3(.576,.247,.052)*exp(-h*5.3)*(1.-.72*twilightBlue);
 background+=sunset*vec3(.201,.161,.115)*lightMix.x;
 // Long, warm paths through the haze below the blue twilight arch.
 float belt=exp(-abs(h-.046)*15.)*lightMix.y*(1.-twilightBlue);
 background+=belt*(vec3(.21,.062,.017)*sunset+vec3(.064,.012,.018)*(1.-sunset));
 background*=1.-.17*rain*exp(-h*2.6);
 background*=1.-.21*rain-.16*midnight;
 vec3 nightSky=vec3(.016,.027,.051)+vec3(.094,.117,.139)*exp(-h*8.6)
   +vec3(.009,.024,.017)*exp(-abs(h-.058)*22.);
 background=mix(background,nightSky,clearSky*lightMix.z);
 background+=vec3(.024,.036,.056)*halo*moonlight;
 vec3 col=background*gap+layer.rgb;
 // A wet cloud ceiling is itself a broad light source. Both the dome and
 // the sea sample this opening, including the moving folds at its edges.
 if(frontLight>0.){
  float towards=max(dot(d,frontDir),0.);
  float luma=dot(col,vec3(.22,.7,.08));
  vec3 ceiling=vec3(.77,.90,1.)*max(.115,luma*.91-.082);
  float opening=pow(towards,11.)*(.33+.46*gap+.23*edge+.74*luma);
  vec3 silver=mix(vec3(.94,.98,1.),vec3(1.,.78,.63),lightMix.y*.7);
  col=mix(col,ceiling+silver*opening*.66,frontLight);
 }
 // Independent solar and lunar discs can coexist near the horizon.
 float transmit=pow(gap,.67)*(1.-.35*rain);
 float forwardScatter=.12+.88*transmit+.16*edge;
 float theta=distance(d,solarDir),angleMoon=distance(d,lunarDir);
 vec3 solar=mix(vec3(1.,.44,.14),vec3(1.,.975,.89),smoothstep(.001,.19,solarDir.y));
 vec3 lunarTint=mix(vec3(1.,.74,.51),vec3(.76,.86,1.),smoothstep(.006,.17,lunarDir.y));
 float glare=.63*exp(-theta*89.)+.33*exp(-theta*19.)+.148*exp(-theta*4.8);
 col+=(1.-col)*solar*glare*forwardScatter*sunlight;
 col+=solar*sunlight*(.047+.205*edge)*exp(-theta*11.)*(1.-rain*.71);
 float veil=transmit*sunlight*lowSun;
 col+=vec3(.46,.24,.057)*exp(-theta*26.)*veil;
 col+=vec3(.39,.31,.146)*exp(-theta*111.)*veil;
 float aureole=.24*exp(-angleMoon*103.)+.089*exp(-angleMoon*29.)+.049*exp(-angleMoon*6.);
 col+=lunarTint*(aureole*forwardScatter+.134*edge*exp(-angleMoon*12.))*moonlight;
 if(resolve&&d.y>0.){
  // Plate crystals above the horizon return sunlight in a narrow vertical pillar.
  float across=length(d.xz-solarDir.xz);
  float column=exp(-across*59.-abs(d.y-solarDir.y)*10.)*lowSun;
  col+=solar*column*sunlight*(.066+.135*edge)*transmit;
  float lunarGlow=exp(-angleMoon*16.)*moonlight;
  col+=lunarTint*lunarGlow*(.154*edge+.026*transmit);
  float innerIce=exp(-abs(angleMoon-.049)*108.);
  col+=vec3(.054,.066,.069)*innerIce*moonlight*edge;
  float visibility=smoothstep(.018,.74,transmit)*smoothstep(0.,.003,d.y);
  float aa=clamp(skyPixel*.74,.00017,.0017);
  if(theta<.014&&sunlight>0.){
   vec3 q=d-solarDir;
   q.y*=1.+.156*exp(-abs(solarDir.y)*29.);
   float r=length(q);
   vec3 east=normalize(cross(vec3(0.,1.,0.),solarDir));
   vec2 xy=vec2(dot(east,q),dot(cross(solarDir,east),q))/.0097;
   float surface=textureLod(winterPlate,clamp(xy*.497+.5,.003,.997),clamp(log2(skyPixel*13196.),0.,6.)).g;
   vec3 disc=mix(solar,vec3(1.,.992,.862),.26+.73*surface)*(.84+.25*surface);
   disc.gb*=1.-vec2(.16,.41)*lowSun*(.48-.46*q.y/.0097);
   float limb=1.-smoothstep(.0097-aa,.0097+aa,r);
   col=mix(col,max(disc,col),limb*visibility*sunlight);
  }
  if(angleMoon<.016&&moonlight>0.){
   // Project onto a sphere. Its illuminated side always faces the sun.
   vec3 east=normalize(cross(vec3(0.,1.,0.),lunarDir));
   vec3 north=cross(lunarDir,east);
   vec2 q=vec2(dot(d,east),dot(d,north))/.0127;
   float mu=sqrt(max(0.,1.-dot(q,q)));
   vec3 normal=q.x*east+q.y*north-mu*lunarDir;
   float incidence=dot(normal,solarDir);
   float lit=smoothstep(-.081,.1,incidence);
   vec2 plate=clamp(q*.495+.5,.005,.995);
   float albedo=textureLod(winterPlate,plate,clamp(log2(skyPixel*10078.),0.,5.)).r;
   albedo=clamp(1.31*albedo-.078,.31,1.);
   float scatter=max(0.,incidence)/(.17+max(0.,incidence)+mu);
   vec3 lunar=lunarTint*albedo*(.86+.58*scatter)*(.83+.17*mu);
   vec3 shadow=background*.69+vec3(.026,.034,.052)*albedo;
   col=mix(col,mix(shadow,lunar,lit),visibility*moonlight*(1.-smoothstep(.0127-aa,.0127+aa,angleMoon)));
  }
 }
 vec3 toStrike=strike-cameraPosition;toStrike.y=28.;
 float spot=pow(max(0.,dot(normalize(toStrike),d)),16.);
 float backlight=pow(max(0.,dot(normalize(toStrike+vec3(0.,62.,0.)),d)),8.);
 float scattering=cloud*.66+.34*edge;
 // Light the underside in the strike direction. Preserve the shape of
 // the bank and let the brightest light escape through its thinner rim.
 if(flash>.0005){
  float folds=clamp(dot(layer.rgb,vec3(.28,.59,.13))*3.,0.,1.);
  float underside=backlight*(.08+.49*scattering)*(.46+edge*.49+folds*.53);
  col+=flash*vec3(.78,.86,1.)*(.019+spot*(.15+.27*cloud)+underside);
 }
 return col;
}
vec3 sky(vec3 d){return skyRadiance(d,true);}
`
const $=id=>document.getElementById(id)
// Travel through twilight even when the user jumps across several hours.
// Extra path length near sunrise and sunset keeps the change of exposure gradual.
const knots=[0,3,3.76,4.5,5.4,6,7.6,12,16.4,18,18.6,19.5,21,22.36,24]
const period=knots.length-1
const shortArc=x=>T.MathUtils.euclideanModulo(x+period/2,period)-period/2
function warp(h){
 const i=knots.findIndex(x=>x>h)-1
 return i<0?0:i+(h-knots[i])/(knots[i+1]-knots[i])
}
function unwarp(u){
 const x=T.MathUtils.euclideanModulo(u,period),i=Math.floor(x)
 return T.MathUtils.lerp(knots[i],knots[i+1],x-i)
}
let shown=1114/60,transition=null
let minute=18*60+34,rate=1
export const gameMinute=()=>minute
export const gameRate=()=>rate
const pad=x=>String(Math.floor(x)).padStart(2,'0')
const slider=$('hour'),panel=$('panel'),button=$('clock')
const presets=Array.from(panel.querySelectorAll('[data-hour]'))
const symbols=[
'M2 17h20M6 17a6 6 0 1 1 12 0M12 10V2m-4 4 4-4 4 4M4 21h16',
'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
'M2 17h20M6 17a6 6 0 1 1 12 0M12 9V1M8 5l4 4 4-4M5 21h14',
'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
'M19 16A10 10 0 0 1 8 5a9 9 0 1 0 11 11ZM17 2v6m-3-3h6M21 9v3m-1.5-1.5h3'
]
presets.forEach((b,i)=>b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+symbols[i]+'"/></svg>'+b.textContent)
let active=-1
button.onclick=()=>{panel.hidden=!panel.hidden;button.setAttribute('aria-expanded',String(!panel.hidden))}
function selectTime(n,clockRate=0){
 const start=warp(shown),delta=shortArc(warp(n/60)-start)
 const span=delta===-period/2?period/2:delta
 const nightOnly=(shown>=21||shown<=4.5)&&(n>=1260||n<=270)
 transition={start,span,age:0,duration:Math.min(7.1,1.19+Math.abs(span)*(nightOnly?1.57:.99))}
 minute=n;rate=clockRate;$('rate').value=String(rate);clock(0)}
slider.oninput=()=>selectTime(+slider.value)
$('rate').onchange=e=>{rate=+e.target.value}
for(const b of presets)b.onclick=()=>{
 const n=+b.dataset.hour
 // Let night transmissions come in after a preset jump. The slider still pins a time.
 selectTime(n,n===0||n===1114||n===1260?rate||1:0)
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#timebox')){panel.hidden=true;button.setAttribute('aria-expanded','false')}})
function clock(dt){
 minute=(minute+dt*rate)%1440
 const hour=minute/60
 $('digits').textContent=pad(hour)+':'+pad(minute%60)
 const idx=hour<3||hour>=23?4:hour<5||hour>=20?3:hour<8?0:hour<17?1:2
 const periodLabel=presets[idx].textContent
 if($('period').textContent!==periodLabel)$('period').textContent=periodLabel
 if(active!==idx){
  active=idx
  presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===idx)))
  $('skyIcon').innerHTML=presets[idx].firstElementChild.innerHTML
 }
 slider.value=Math.floor(minute)
 if(transition){
  const a=transition
  a.span+=shortArc(warp(minute/60)-a.start-a.span)
  a.age+=dt
  const f=Math.min(1,a.age/a.duration)
  shown=unwarp(a.start+a.span*f*f*(3-2*f))
  if(f>=1){shown=minute/60;transition=null}
 }else shown=minute/60
}
export function cycle(scene,light,fill,boat,uniforms){
 // A single filtered sky avoids discontinuities on glossy metal. Tint and
 // intensity change with the continuous lighting weights.
 scene.environment=studio
 const f=T.MathUtils.smoothstep
 const lamps=boat.children.filter(o=>o.isLight||o.isSprite)
 for(let l of lamps)if(l.isLight)l.userData.power=l.intensity
 return (dt,t,x,z)=>{
  clock(dt)
  const arc=shown*Math.PI/12
  const m=Math.abs(shown-12)
  const day=1-f(m,4.13,6.35),night=f(m,6.32,8.52),amber=1-day-night
  const blue=f(m,6.58,7.85)*(1-f(m,7.85,8.72))
  hours.lightMix.value.set(day,amber,night)
  hours.twilightBlue.value=blue
  hours.midnight.value=f(m,9,12)
  hours.clearSky.value=1-f(shown,3,4.5)+f(shown,21.2,23)
  // Natural clock motion only. A preset change must never spin the stars.
  hours.sidereal.value+=dt*rate*Math.PI/720*1.002738
  // Opposite horizons for dawn and dusk, retaining the existing sunset
  // and midnight bearings. Keep both angles continuous through midnight.
  const solarAz=.56+1.5*Math.PI-arc,lunarAz=1.17-arc
  const solarEl=.258*(-Math.cos(arc)+.242),lunarEl=.245*(Math.cos(arc)-.11)
  const aim=(v,az,el)=>v.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el))
  aim(hours.solarDir.value,solarAz,solarEl)
  aim(hours.lunarDir.value,lunarAz,lunarEl)
  const handoff=f(m,6.4,8.23)
  const spin=T.MathUtils.lerp(solarAz,lunarAz+2*Math.PI,handoff)
  hours.skyTurn.value=spin
  const dir=aim(hours.sun.value,spin,Math.max(.018,T.MathUtils.lerp(solarEl,lunarEl,handoff)))
  light.position.copy(dir).multiplyScalar(70).add(new T.Vector3(x,0,z))
  light.intensity=(2.72*day+(1.52-1.1*blue)*amber+.245*night)*(1-uniforms.storm.value*.27)
  light.color.setRGB(day+amber+.86*night,.95*day+.72*amber+.92*night,.91*day+.59*amber+night)
  light.color.lerp(new T.Color(.55,.69,1),blue)
  fill.intensity=1.38*day+(1.03-.36*blue)*amber+(.425-hours.midnight.value*.076)*night
  fill.color.setRGB(.78+.22*amber,.87-.19*amber,1-.51*amber).lerp(new T.Color(.53,.68,1),blue)
  scene.environmentRotation.y=spin-.603
  scene.environmentIntensity=(.51*day+(.154-.09*blue)*amber+.022*night)*(1-.21*uniforms.rain.value)
  const wet=uniforms.frontLight.value
  light.intensity*=1-.58*wet
  fill.intensity*=1-.51*wet
  scene.environmentIntensity*=1-.35*wet
  light.color.r*=1-.16*wet
  light.color.b*=1+.13*wet
  scene.fog.color.setRGB(.46*day+.3*amber+.012*night,.56*day+.235*amber+.024*night,.65*day+.22*amber+.046*night)
  const shelter=.36*day*wet
  lampMix.set(day-shelter,amber+shelter,night)
  for(let l of lamps){
   if(l.isLight)l.intensity=l.userData.power*(.038*lampMix.x+.69*lampMix.y+.84*night)
   else l.material.opacity=.036*lampMix.x+.38*lampMix.y+.52*night
  }
 }
}
