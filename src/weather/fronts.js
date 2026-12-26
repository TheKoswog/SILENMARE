import * as T from 'three'
import {localBand} from './meteo.js'

// A front has a gradual leading edge, a dense centre and a retreating tail.
// Choose the next interval only once so frame rate never affects scheduling.
export function fronts(U,scene){
 const rnd=Math.random,smooth=T.MathUtils.smoothstep
 let nightTime=0,nextFog=16+9*rnd(),fogLength=32+12*rnd(),start=0
 let mode=0,span=30,priorSnow=1,nextSnow=0
 const bank=new T.Color()
 return (dt,t,zoom)=>{
  const night=U.lightMix.value.z
  const weather=1-U.clearSky.value
  if(night>.28&&weather>0)nightTime+=dt
  else nightTime=0
  if(nightTime>nextFog+fogLength){
   nextFog=nightTime+38+54*rnd()
   fogLength=29+32*rnd()
  }
  const age=(nightTime-nextFog)/fogLength
  const fog=weather*night*smooth(age,0,.32)*(1-smooth(age,.58,1))
  if(t>=start+span){
   priorSnow=nextSnow;start=t;span=24+rnd()*31
   mode=(mode+1+(rnd()<.31?1:0))%4
   nextSnow=[0,1,.64,.04][mode]
  }
  const u=(t-start)/span
  const blend=smooth(u,0,.34)
  const band=localBand(U,U.ship.value.x,-U.ship.value.z)
  // Only the moving radar returns produce rain. The old front cycle still
  // controls snow and gusts, leaving dry intervals between showers.
  const rain=weather*.92*band
  const snowfall=weather*(priorSnow+(nextSnow-priorSnow)*blend)*(1-smooth(band,0,.1))
  const gust=smooth(u,.11,.36)*(1-smooth(u,.58,.96))
  const squall=rain*Math.max(.91*band,gust*(.71+.19*Math.sin(.57*t)+.1*Math.sin(1.36*t+.4)))
  const snow=snowfall*gust
  U.squall.value=squall
  U.bank.value=fog
  U.rain.value=rain
  U.snowfall.value=snowfall
  U.storm.value=T.MathUtils.clamp(.53+.17*Math.sin(.133*t)+.11*Math.sin(.063*t+.6)+.39*squall+.21*snow,.26,1)
  U.rainSpeed.value=.73+.49*squall+.108*Math.sin(.89*t)+.058*Math.sin(2.14*t)
  U.fall.value+=dt*U.rainSpeed.value
  // One evolving gust drives airborne droplets, exhaust, low clouds
  // and the rigging whistle. Integrate offsets to avoid jumping particles.
  const gustPower=.5+.26*Math.sin(t*.74+Math.sin(t*.36))+.19*Math.sin(t*.32+1.4)+.05*Math.sin(2.18*t)
  const push=(gustPower-.36)*(.36+1.21*squall+.81*snow)
  U.gustPower.value=gustPower
  U.windRate.value.set(.48+.74*U.storm.value+push,-.31+.23*Math.sin(.31*t)-.52*push+.16*Math.sin(.81*t+.94*gustPower))
  U.shear.value=1.55*squall+.58*snow
  U.sprayWind.value+=dt*(1+U.shear.value)
  const l=U.lightMix.value
  // The silver light under a rain front fades with twilight. Leave the
  // night fog and the clear, star-lit hours on their own exposure.
  const frontLight=rain*(l.x+.74*l.y)
  U.frontLight.value=frontLight
  // Even at dusk the brightest part of a low cloud deck is above the
  // horizon. The same direction lights the fog, hull and wave facets.
  const opening=U.frontDir.value.copy(U.sun.value)
  opening.y=Math.max(.16,opening.y)
  opening.normalize()
  const visibility=.022*fog+.0052*squall+.0019*snow+.0025*frontLight
  U.extinction.value=visibility
  bank.setRGB(.61*l.x+.43*l.y+.166*l.z,.68*l.x+.412*l.y+.197*l.z,.72*l.x+.438*l.y+.226*l.z)
  bank.r*=1-.53*frontLight
  bank.g*=1-.46*frontLight
  bank.b*=1-.39*frontLight
  U.bankColor.value.copy(bank)
  scene.fog.color.copy(bank).convertSRGBToLinear()
  scene.fog.density=.00048+U.extinction.value*.49/Math.sqrt(1+(zoom/60)**2)
 }
}
export const air={
 shipVelocity:{value:new T.Vector2()},
 snowfall:{value:0},windRate:{value:new T.Vector2(.48,-.31)},gustPower:{value:0},shear:{value:0},
 fall:{value:0},rainSpeed:{value:1},
 bank:{value:0},squall:{value:0},frontLight:{value:0},frontDir:{value:new T.Vector3()},
 extinction:{value:0},sprayWind:{value:0},bankColor:{value:new T.Color()}
}
export const haze=`
uniform float bank,squall,extinction;
uniform vec3 bankColor;
uniform highp sampler3D airNoise;
vec3 bankFog(vec3 col,vec3 ray,float range){
 if(extinction<.00001)return col;
 // Sample along the actual sightline. Shorter steps near the viewer resolve
 // wisps passing between the camera and distant waves.
 vec3 origin=cameraPosition-vec3(2.9,0.,-1.12)*t;
 float depth=0.,scatter=0.,curtain=0.;
 // Integrate along the same shells for sea and sky. Changing the stride
 // with every wave's depth draws bands across the distant water.
 float limit=min(1600.,8./extinction);
 float prev=0.;
 for(int i=1;i<=18;i++){
  if(prev>=range)break;
  float u=float(i)/18.;
  float end=min(range,limit*u*u);
  vec3 pos=origin+ray*(prev+end)*.5;
  vec3 q=pos*vec3(.014,.035,.014);
  float bankShape=textureLod(airNoise,(q*vec3(.41,.61,.32)+vec3(1.,2.,.009*t))/64.,0.).r;
  float body=textureLod(airNoise,(q+vec3(.17,1.48,.16)*bankShape)/64.,0.).r;
  vec4 jet=textureLod(airNoise,(q*3.57+body*.77+vec3(0.,.021*t,0.))/64.,0.);
  float wisp=.46*jet.r+.54*jet.a;
  float pocket=smoothstep(.31,.70,bankShape*.4+body*.41+wisp*.19);
  float falloff=exp(-max(0.,pos.y-13.*bankShape)*(.041+.044*bank));
  // Oblique rain bands below the cloud base. Gaps retain the horizon
  // between showers instead of fading the entire sky to one flat colour.
  float band=smoothstep(.28,.79,body*.41+.59*bankShape);
  float segment=(end-prev)*(.065*squall+falloff*(.17+1.58*pocket)+.23*band*squall);
  // Dense spray collects at the sea surface, with higher rain curtains
  // behind it. The near water keeps its blacks even in driving rain.
  float spindrift=falloff*falloff*smoothstep(.35,.74,.65*body+.35*wisp);
  segment*=mix(1.,(.08+1.04*smoothstep(34.,197.,end))*(.66+1.56*spindrift+.48*band),frontLight);
  float weight=exp(-depth*extinction)*(1.-exp(-segment*extinction));
  scatter+=weight*(pocket-.5);
  curtain+=weight*(.53*band+1.4*(wisp-.5)+.36*spindrift);
  depth+=segment;
  prev=end;
 }
 float tau=depth*extinction;
 float opacity=1.-exp(-tau*(.55+.21*tau));
 float glow=pow(max(dot(ray,sun),0.),6.);
 vec3 toFlash=strike-cameraPosition;
 toFlash.y=47.;
 float facing=pow(max(dot(ray,normalize(toFlash)),0.),4.);
 vec3 air=bankColor*(.81+.38*scatter+.28*glow+.12*clamp(ray.y,0.,1.));
 float opening=pow(max(dot(ray,frontDir),0.),12.);
 vec3 veil=bankColor*(.75+.45*scatter+.26*curtain+.10*glow)
          +vec3(.45,.447,.44)*opening*(.63+.56*scatter+.28*curtain);
 // Keep the dark base of the moving cloud bank visible through the rain.
 air=mix(air,mix(veil,col,.47*smoothstep(.015,.27,ray.y)),frontLight);
 air+=vec3(.35,.4,.51)*flash*(.21+.93*facing)*(.96+.46*scatter);
 return mix(col,air,opacity);
}`

