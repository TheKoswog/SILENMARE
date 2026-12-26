import * as T from 'three'
import {airFlow} from '../sea/fields.js'

const turbulence=new T.Data3DTexture(airFlow,64,64,64)
turbulence.format=T.RGFormat
turbulence.wrapS=turbulence.wrapT=turbulence.wrapR=T.RepeatWrapping
turbulence.magFilter=turbulence.minFilter=T.LinearFilter
turbulence.unpackAlignment=1;turbulence.needsUpdate=true

// A brief release from the gasket at the two ends of the joint. Sample
// Blender's turbulent volume as the cold, damp air curls and disperses.
export function pressure(deck,U){
 const sheet=new T.PlaneGeometry(1,1)
 const geometry=new T.InstancedBufferGeometry()
 geometry.setIndex(sheet.index);geometry.setAttribute('position',sheet.attributes.position)
 const random=[]
 for(let i=0;i<22;i++)random.push(i%2?1:-1,Math.sin(i*65.3),.5+.5*Math.cos(i*24.1),i/22)
 geometry.instanceCount=random.length/4
 geometry.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(random),4))
 const uniforms={age:{value:0},air:{value:turbulence},wind:U.windRate,lightMix:U.lightMix,
  power:{value:1},vel:U.vel}
 const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
  attribute vec4 seed;
  uniform float age,power,vel;
  uniform vec2 wind;
  varying vec3 sampleAt;
  varying vec2 point;
  varying float alpha;
  void main(){
   float t=clamp((age-.28*seed.w)/(.84+.55*seed.z),0.,1.);
   float outflow=1.-exp(-t*5.);
   float x=seed.x*(1.26+.24*seed.y+.25*outflow);
   vec3 p=vec3(x,t*(.79+.58*seed.z)*power+.32*outflow,seed.y*(.085+t*.27)+t*t*vel*.75);
   vec4 w=modelMatrix*vec4(p,1.);
   w.xz+=wind*(t*t*.68);
   vec4 eye=viewMatrix*w;
   eye.xy+=position.xy*(.18+1.38*t+.41*outflow)*vec2(1.13,.93)*power;
   gl_Position=projectionMatrix*eye;
   point=position.xy*2.;
   sampleAt=vec3(point*.237+seed.y,seed.w+t*.223);
   alpha=power*.36*smoothstep(0.,.085,t)*(1.-smoothstep(.17,1.,t));
  }`,
  fragmentShader:`
  uniform highp sampler3D air;
  uniform vec3 lightMix;
  varying vec3 sampleAt;
  varying vec2 point;
  varying float alpha;
  void main(){
   vec2 f=texture(air,sampleAt).rg;
   float density=smoothstep(.19,.78,.62*f.r+.38*f.g);
   float falloff=1.-smoothstep(.04,1.,dot(point,point));
   vec3 col=mix(vec3(.67,.753,.79),vec3(.36,.42,.48),lightMix.z);
   gl_FragColor=vec4(col,alpha*falloff*density);
  }`
 })
 const puff=new T.Mesh(geometry,material)
 puff.name='Conta buharı';puff.frustumCulled=false;puff.visible=false
 deck.add(puff)
 function vent(center,opening,sound){
  puff.position.set(0,3.451,center)
  puff.visible=true
  uniforms.age.value=0
  uniforms.power.value=opening?1:.73
  sound?.vent?.(opening)
 }
 function update(dt){
  if(puff.visible&&(uniforms.age.value+=dt)>1.7)puff.visible=false
 }
 return {vent,update}
}

// The Blender splash carries a translucent film for less than a second.
// Thin spots break first, leaving a fringe of aerated water at the lip.
export function waterFilm(U){
 return new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
  uniforms:{phase:{value:0},noiseField:{value:turbulence},lightMix:U.lightMix},
  vertexShader:`
  varying vec3 localPos;
  void main(){
   localPos=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`
  varying vec3 localPos;
  uniform float phase;
  uniform highp sampler3D noiseField;
  uniform vec3 lightMix;
  void main(){
   vec3 p=localPos;
   float radial=length(p.xz);
   p.y-=phase*.32;
   vec2 curl=texture(noiseField,p*vec3(1.4,.54,1.4)).rg;
   vec2 grain=texture(noiseField,p*vec3(3.4,1.6,3.4)+.1*curl.r).rg;
   float film=.48*curl.g+.25*grain.g+.27*grain.r;
   float tip=smoothstep(.48,.76,radial);
   float body=smoothstep(.22,.67,film-.21*phase-.085*tip);
   float fade=(1.-smoothstep(.61,.84,radial))*(1.-smoothstep(.31,.96,phase));
   vec3 water=mix(vec3(.37,.58,.62),vec3(.89,.954,.95),smoothstep(.29,.66,film+.11*tip));
   gl_FragColor=vec4(water*(1.-.61*lightMix.z),fade*body*.62);
  }`
 })
}
