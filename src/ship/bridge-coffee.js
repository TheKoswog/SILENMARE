import * as T from 'three'

// Damped pitch and roll in the moving frame of the mug.
// The inner wall in studio/Bridge/build.py widens from 33 to 38 mm.
export function coffeeSurface(mug){
 const rings=24,segments=72
 const disk=new T.RingGeometry(0,1,segments,rings)
 // Vertex positions are generated in the shader, in metres.
 disk.boundingSphere=new T.Sphere(new T.Vector3(0,.095,0),.05)
 const slope=new T.Vector2(),wave=new T.Vector2(),speed=new T.Vector2()
 const orientation=new T.Quaternion(),up=new T.Vector3()
 const previous=mug.position.clone(),velocity=new T.Vector3(),motion=new T.Vector3()
 const uniforms={slope:{value:slope},wave:{value:wave},tint:{value:new T.Color()},level:{value:.099}}
 const surface=new T.Mesh(disk,new T.ShaderMaterial({
  uniforms,toneMapped:false,
  vertexShader:`
   uniform vec2 slope,wave;
   uniform float level;
   varying vec2 disk;
   varying vec3 eye;
   void main(){
    disk=position.xy;
    float r=length(disk);
    // A curved capillary edge and a secondary ripple after each reversal.
    float height=level+.037*dot(slope,disk)+.00105*pow(r,18.)
      +.0017*dot(wave,disk)*sin(9.*r);
    float radius=.03318+(height-.029)*(.005/.081);
    vec3 pos=vec3(disk.x*radius,height,-disk.y*radius);
    eye=(modelViewMatrix*vec4(pos,1.)).xyz;
    gl_Position=projectionMatrix*vec4(eye,1.);
   }`,
  fragmentShader:`
   uniform mat3 normalMatrix;
   varying vec2 disk;
   varying vec3 eye;
   uniform vec3 tint;
   uniform vec2 slope,wave;
   float noise(vec2 p){
    vec3 k=fract(p.xyx*vec3(.1031,.11369,.13787));
    k+=dot(k,k.yzx+19.19);
    return fract((k.x+k.y)*k.z);
   }
   void main(){
    float r=length(disk);
    vec2 radial=disk/max(.001,r);
    vec2 grad=slope+.51*pow(r,17.)*radial
     +.046*(wave*sin(9.*r)+9.*radial*dot(wave,disk)*cos(9.*r));
    vec3 n=normalize(normalMatrix*vec3(-grad.x,1.,grad.y));
    vec3 ray=normalize(eye);
    vec3 refl=reflect(ray,n);
    float grazing=pow(1.-clamp(dot(n,-ray),0.,1.),3.);
    // Thin, broken reflections of the bridge windows and their mullions.
    float x=refl.x*2.3+.15;
    float sky=smoothstep(-.16,.34,refl.y)*(.55+.45*smoothstep(.0,.14,abs(fract(x)-.5)));
    float light=1.-smoothstep(.008,.065,abs(refl.y-.64));
    float sheen=.024+.42*grazing;
    float rim=smoothstep(.81,.99,r);
    vec3 col=mix(vec3(.121,.037,.012),vec3(.039,.009,.003),r*.77);
    col+=vec3(.22,.069,.012)*smoothstep(.92,1.,r);
    col+=vec3(.67,.79,.86)*sky*(sheen+.095*light)*(1.-.64*rim);
    float glint=pow(max(0.,dot(refl,normalize(vec3(-.34,.74,.58)))),68.);
    col+=vec3(.66,.72,.74)*glint*(.1+.35*rim);
    // Islands of crema and smaller bubbles collect on the high side.
    vec2 uv=disk+.035*wave+.05*vec2(slope.y,-slope.x);
    float foam=smoothstep(.78,.98,r+.044*sin(uv.x*18.+uv.y*7.)+.12*dot(slope,disk));
    vec2 cell=mat2(.8,.6,-.6,.8)*uv*24.+.57*sin(uv.yx*25.);
    float aa=clamp(fwidth(cell.x),.055,.38);
    if(foam>.01){
     float seed=noise(floor(cell));
     vec2 d=fract(cell)-.5+.32*(vec2(seed,noise(floor(cell)+25.))-.5);
     float edge=length(d)-(.05+.28*seed*seed);
     float bead=(1.-smoothstep(-aa,aa,edge))*smoothstep(.09,.86,foam*seed);
     col=mix(col,vec3(.66,.342,.103)*(.76+d.y),bead);
    }
    gl_FragColor=vec4(col*tint,1.);
    #include <colorspace_fragment>
   }`
 }))
 surface.name='Coffee / surface'
 mug.add(surface)
 const target=new T.Vector2()
 let fill=.099,sipping=false
 return function update(dt,day,light){
  uniforms.tint.value.copy(light).multiplyScalar(.28).addScalar(.42+.55*day)
  if(dt<=0)return
  mug.getWorldQuaternion(orientation)
  up.set(0,1,0).applyQuaternion(orientation.invert())
  // Sample hand acceleration relative to the desk, excluding world travel.
  motion.subVectors(mug.position,previous).multiplyScalar(1/dt)
  previous.copy(mug.position)
  motion.sub(velocity)
  velocity.addScaledVector(motion,1-Math.exp(-dt*15))
  motion.applyQuaternion(orientation.copy(mug.quaternion).invert()).multiplyScalar(15/9.81).clampLength(0,.29)
  const y=Math.max(.6,up.y)
  target.set(-(up.x+motion.x)/y,(up.z+motion.z)/y).clampLength(0,.59)
  // Small substeps keep the spring stable during a long frame.
  const steps=Math.ceil(dt*100),h=dt/steps
  for(let i=0;i<steps;i++){
   speed.addScaledVector(target,300*h).addScaledVector(slope,-300*h).multiplyScalar(Math.exp(-h*7.6))
   slope.addScaledVector(speed,h)
  }
  wave.copy(speed).multiplyScalar(.19).clampLength(0,1)
  if(mug.rotation.x>.47&&!sipping){
   sipping=true
   fill=Math.max(.088,fill-.002)
  }else if(mug.rotation.x<.1)sipping=false
  // Keep the meniscus just inside the lip, including when taking a sip.
  slope.clampLength(0,.59)
  uniforms.level.value=Math.min(fill,.110-.037*slope.length())
 }
}
