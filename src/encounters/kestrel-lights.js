import * as T from 'three'

// The solid lens and the glow share the same screen and mast flash timing.
const sector=`
 float lantern(vec4 view,float side,float beacon,float time){
  float facing=dot(modelViewMatrix[0].xyz,normalize(-view.xyz));
  float screen=side==0.?1.:smoothstep(-.07,.28,facing*side);
  float pulse=1.-smoothstep(.03,.15,abs(fract(time*.47)-.5));
  return screen*mix(1.,.28+.96*pulse,beacon);
 }
`

export function shieldLantern(material,time){
 material.onBeforeCompile=s=>{
  s.uniforms.watchTime=time
  s.vertexShader='uniform float watchTime; varying float lensPower;\n'+sector+s.vertexShader.replace(
   '#include <project_vertex>',`#include <project_vertex>
   float mast=step(20.,position.y);
   lensPower=lantern(mvPosition,sign(position.x)*(1.-mast),mast,watchTime);`)
  s.fragmentShader='varying float lensPower;\n'+s.fragmentShader.replace(
   '#include <color_fragment>',`#include <color_fragment>
   totalEmissiveRadiance*=lensPower;
   diffuseColor.rgb=mix(vec3(.018),diffuseColor.rgb,min(1.,lensPower));`)
 }
}

// Fitting centres from studio/Kestrel/build.py, before hull elongation and
// topside compression. The first six pairs also drive reflections on the sea.
export function kestrelLights(ship,U){
 const positions=[],colors=[],optics=[],sources=[]
 const warm=[1,.72,.41],white=[.71,.87,1],red=[1,.043,.018],green=[.023,1,.44]
 function lamp(x,y,z,color,size,side=0,beacon=0,energy=0){
  const local=new T.Vector3(x,4+(z-4)*.9,-1.2*y)
  positions.push(...local.toArray())
  colors.push(...color)
  optics.push(size,side,beacon)
  if(energy)sources.push({local,energy})
 }
 for(const side of [-1,1]){
  const nav=side<0?red:green
  lamp(side*5.55,6,12.01,nav,2.8,side,0,13)
  for(const y of [-14,-8,1.3,5.7])lamp(side*5.9,y,5.24,warm,1.75,side,0,9)
  lamp(side*4.26,24,4.99,white,1.14,side,0,4)
  lamp(side*4.46,0,17.21,nav,1.55,side)
  for(const y of [.94,3.45,5.96])lamp(side*5.68,y,9.88,warm,.92,side)
  for(const y of [-30,-22,-19,18])lamp(side*(y<0?5.69:5.42),y,4.99,warm,.95,side)
  for(let j=0;j<5;j++)lamp(side*4.6,-31.25+j*2.86,4.1,white,.72)
  lamp(side*2.62,8.96,9.57,warm,1.85)
 }
 lamp(0,.2,24,red,3.25,0,1)
 lamp(0,35,8.13,white,1.8)

 // One depth-tested pass keeps small lenses legible at patrol distance
 // without adding lights to every other material in the scene.
 const geometry=new T.BufferGeometry()
 for(const [name,data] of [['position',positions],['tint',colors],['optics',optics]]){
  geometry.setAttribute(name,new T.Float32BufferAttribute(data,3))
 }
 const material=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{lightMix:U.lightMix,t:U.t,rain:U.rain,screenH:U.screenH,patrolFade:U.patrolFade},
  vertexShader:sector+`
   uniform vec3 lightMix;
   uniform float t,rain,screenH,patrolFade;
   attribute vec3 tint,optics;
   varying vec3 colorOut;
   varying float strength;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    float range=max(1.,-view.z);
    float dark=lightMix.z+.52*lightMix.y;
    strength=dark*lantern(view,optics.y,optics.z,t)
            *(1.-smoothstep(310.,640.,range))*(1.-.28*rain)*patrolFade;
    float focal=.5*screenH*projectionMatrix[1][1];
    float size=optics.x*(1.+.22*rain);
    gl_PointSize=clamp(size*(1.55*focal/range+6.),6.,135.);
    colorOut=tint;
    // Move only the depth of the optical flare ahead of its own lens.
    view.xyz*=1.-min(.1,.23/range);
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   varying vec3 colorOut;
   varying float strength;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    float core=exp(-260.*r*r);
    float bloom=.62*exp(-5.9*r)+.12*exp(-2.75*r);
    float streak=.23*exp(-abs(p.y)*39.-abs(p.x)*4.);
    gl_FragColor=vec4(colorOut+core*.26,strength*(core+bloom+streak)*(1.-smoothstep(.62,1.,r)));
   }`
 })
 const glows=new T.Points(geometry,material)
 glows.name='KestrelLanterns'
 glows.renderOrder=3
 ship.add(glows)
 const point=new T.Vector3()
 return ()=>{
  ship.updateWorldMatrix(true,false)
  for(let i=0;i<sources.length;i++){
   const {local,energy}=sources[i]
   point.copy(local).applyMatrix4(ship.matrixWorld)
   U.patrolLights.value[i].set(point.x,point.y,point.z,energy)
  }
 }
}
