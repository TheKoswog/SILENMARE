import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Faint diffraction lines inside the wider, soft halo of the salt spray.
function glowTexture(){
 const n=192,data=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
  const x=(i%n+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1,r=Math.hypot(x,y)
  const spokes=Math.exp(-Math.abs(y)*117)+.47*Math.exp(-Math.abs(y-x*1.73)*67)+.47*Math.exp(-Math.abs(y+x*1.73)*67)
  const glow=Math.exp(-r*6.3)+.39*Math.exp(-r*2.8)+spokes*.51*Math.exp(-r*3.9)
  data[i*4]=data[i*4+1]=data[i*4+2]=255
  data[i*4+3]=255*Math.min(1,glow)*(1-T.MathUtils.smoothstep(r,.6,1))
 }
 const map=new T.DataTexture(data,n,n)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}

export function lanterns(boat,mesh,mat,rod,steel,iron){
 const bulbs=[],glowMap=glowTexture()
 const glass=new T.MeshStandardMaterial({color:0x66747b,roughness:.15,metalness:.24})
 // Concentric glass steps catch the sky even when the generator is off.
 const profile=[]
 for(let i=0;i<5;i++){
  const h=-.87+i*.348
  profile.push(new T.Vector2(.84,h),new T.Vector2(.98,h+.13),new T.Vector2(.98,h+.22))
 }
 profile.push(new T.Vector2(.84,.87))
 const lens=new T.LatheGeometry(profile,24)
 const panel=new RoundedBoxGeometry(.536,.254,.041,2,.02)
 const led=document.createElement('canvas')
 led.width=256;led.height=128
 const ctx=led.getContext('2d')
 ctx.fillStyle='#20242a';ctx.fillRect(0,0,256,128)
 for(let i=0;i<8;i++){
  const x=32+64*(i%4),y=i<4?32:96
  const cell=ctx.createRadialGradient(x,y,3,x,y,32)
  cell.addColorStop(0,'#fff');cell.addColorStop(.63,'#efefef');cell.addColorStop(.91,'#555');cell.addColorStop(1,'#20242a')
  ctx.fillStyle=cell;ctx.fillRect(x-32,y-32,64,64)
 }
 const reflectors=new T.CanvasTexture(led)
 const eye=new T.Vector3(),axis=new T.Vector3()
 function lantern(x,y,z,r,id=-1,color=0xffdbac,flood=false,side=0){
  const bulb=mesh(flood?panel:lens,glass.clone(),boat,x,y,z)
  bulb.material.emissive.setHex(color)
  if(flood)bulb.material.emissiveMap=reflectors
  else{
   bulb.scale.setScalar(r)
   for(const k of [-1,1]){
    const h=y+k*r*.99
    mesh(new T.CylinderGeometry(r*1.08,r*1.14,r*.25,24),mat(iron),boat,x,h,z)
    mesh(new T.TorusGeometry(r*1.046,r*.057,6,24),mat(steel),boat,x,h-k*r*.095,z).rotation.x=Math.PI/2
    for(const s of [-1,1]){
     const u=x+k*r*.74,v=z+s*r*.74
     rod([u,y-r,v],[u,y+r,v],r*.058,steel)
    }
   }
   mesh(new T.CylinderGeometry(r*.59,r*1.15,r*.32,24),mat(steel),boat,x,y+r*1.25,z)
  }
  const halo=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  halo.position.copy(bulb.position);halo.scale.setScalar(r*(flood?36:28))
  halo.renderOrder=4
  if(side||flood){
   // A lantern screen or visor hides the glow on the reverse side. The
   // water and deck cameras must each see the correct side of the fitting.
   let brightness
   halo.onBeforeRender=(renderer,scene,camera)=>{
    brightness=halo.material.opacity
    eye.setFromMatrixPosition(bulb.matrixWorld).sub(camera.position).normalize().negate()
    axis.setFromMatrixColumn(bulb.matrixWorld,side?0:2).normalize()
    const facing=eye.dot(axis)*(side||1)
    halo.material.opacity*=side?T.MathUtils.smoothstep(facing,-.15,.16):
     (bulb.userData.glare??1)*T.MathUtils.smoothstep(facing,.12,.75)
   }
   halo.onAfterRender=()=>{halo.material.opacity=brightness}
  }
  boat.add(halo)
  bulbs.push({bulb,halo,id})
  return bulb
 }
 return {bulbs,lantern}
}

// The same four axes drive the spotlights, airborne moisture and deck film.
export const floodGLSL=`
uniform vec4 floodOrigin[4],floodAxis[4];
float floodAt(int i,vec3 delta){
 float d2=dot(delta,delta);
 float angle=dot(delta,floodAxis[i].xyz)*inversesqrt(.001+d2);
 float falloff=max(0.,1.-d2*d2*.00004823);
 return floodOrigin[i].w*smoothstep(.825,.978,angle)*falloff*falloff/(1.+d2);
}
vec3 floodTint(int i){return mix(vec3(1.,.66,.36),vec3(.68,.86,1.),floodAxis[i].w);}
`

// Integrate scattered light along the eye ray inside a tapered volume.
// The housing faces local +Z. The beam fades out before the deck.
function shaft(U,lamp,length){
 const geometry=new T.CylinderGeometry(.13+.68*length,.13,length,24)
 geometry.rotateX(Math.PI/2).translate(0,0,length/2)
 const mat=new T.ShaderMaterial({
  uniforms:{...U,reach:{value:length},flux:{value:0},tint:{value:lamp.color}},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   varying vec3 entry,ray;
   void main(){
    entry=position;
    vec4 eye=modelViewMatrix*vec4(position,1.);
    ray=eye.xyz*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`
   varying vec3 entry,ray;
   uniform vec3 tint;
   uniform float reach,flux,rain,bank,clearSky,squall;
   void main(){
    vec3 dir=normalize(ray);
    float depth=0.;
    for(int j=0;j<12;j++){
     float s=(float(j)+.5)/12.;
     vec3 q=entry+dir*(reach*1.45*s*s);
     float radius=.12+.58*max(0.,q.z);
     float core=1.-smoothstep(.036,1.,dot(q.xy,q.xy)/(radius*radius));
     depth+=s*core*step(0.,q.z)*(1.-smoothstep(.42,1.,q.z/reach))/(1.+q.z*q.z*.31);
    }
    float mist=.057+.093*(1.-clearSky)+.064*rain+.085*squall+.16*bank;
    float forward=1.+2.1*pow(max(0.,-dir.z),5.);
    gl_FragColor=vec4(tint,flux*mist*forward*depth*reach*.24);
   }`
 })
 const beam=new T.Mesh(geometry,mat)
 beam.renderOrder=3
 return beam
}

export function worklights(boat,U,lantern,box,rod,steel,iron){
 const lamps=[]
 U.floodOrigin={value:[]};U.floodAxis={value:[]}
 for(const k of [-1,1])for(const gantry of [false,true]){
  const id=gantry?1:0,color=gantry?0xc9e4ff:0xffcf8c
  const pos=gantry?new T.Vector3(k*1.76,6.83,-14.64):new T.Vector3(k*1.442,7.61,.868)
  const aim=gantry?new T.Vector3(k*.91,3.78,-10.46):new T.Vector3(k*.96,3.32,-4.46)
  const lamp=new T.SpotLight(color,gantry?106:141,12,.6,.65,2)
  lamp.userData.circuit=id
  lamp.position.copy(pos);lamp.target.position.copy(aim)
  boat.add(lamp,lamp.target)
  const beam=shaft(U,lamp,aim.distanceTo(pos)+.83)
  beam.position.copy(pos)
  beam.lookAt(aim)
  boat.add(beam)
  const local=(x,y,z)=>new T.Vector3(x,y,z).applyQuaternion(beam.quaternion).add(pos).toArray()
  function plate(x,y,z,w,h,d,c){
   const part=box(...local(x,y,z),w,h,d,c)
   part.quaternion.copy(beam.quaternion)
  }
  // Sealed reflector tray, rubber gasket, rain visor and finned heat sink.
  plate(0,0,-.145,.621,.352,.186,steel)
  plate(0,0,-.051,.595,.317,.066,iron)
  plate(0,.178,-.023,.66,.028,.237,steel)
  for(let i=-3;i<=3;i++)plate(i*.083,0,-.259,.03,.288,.053,iron)
  for(const k of [-1,1]){
   rod(local(k*.29,0,-.139),local(k*.373,0,-.139),.07,iron)
   rod(local(k*.342,0,-.139),local(k*.342,0,-.315),.034,steel)
  }
  rod(local(-.342,0,-.315),local(.342,0,-.315),.034,steel)
  rod(local(0,0,-.315),[pos.x,gantry?7.12:7.48,gantry?-15:1.35],.06,steel)
  const lampGlass=lantern(...pos.toArray(),.13,id,color,true)
  lampGlass.quaternion.copy(beam.quaternion)
  const origin=new T.Vector4(),axis=new T.Vector4()
  U.floodOrigin.value.push(origin);U.floodAxis.value.push(axis)
  lamps.push({lamp,beam,origin,axis,lampGlass,gantry})
 }
 const direction=new T.Vector3()
 return (inside=false)=>{
  for(const {lamp,beam,origin,axis,lampGlass,gantry} of lamps){
   const p=lamp.matrixWorld.elements
   origin.set(p[12],p[13],p[14],lamp.intensity)
   direction.setFromMatrixColumn(beam.matrixWorld,2)
   axis.set(direction.x,direction.y,direction.z,lamp.userData.circuit)
   // The overhead visor shields the helmsman. Only attenuate atmospheric
   // scatter and glare, leaving real illumination and navigation lights intact.
   const glare=inside?(gantry?.14:0):1
   lampGlass.userData.glare=glare
   beam.material.uniforms.flux.value=glare*lamp.intensity/lamp.userData.power
   beam.visible=glare>0&&lamp.intensity>5
  }
 }
}
