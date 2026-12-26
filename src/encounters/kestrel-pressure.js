import * as T from 'three'

export const ignitionDelay=.145
export const frontGLSL='float frontRadius(float t){return t*(64.-36.*t);}'

// Refract the finished scene for just the first fraction of a second. The
// projected hit follows camera recoil and the HUD is composited afterwards.
export function pressureLens(group){
 const size=new T.Vector2()
 const uniforms={frame:{value:null},elapsed:{value:-1},aspect:{value:1}}
 const lens=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,
  vertexShader:`
   varying vec2 st,center;
   varying float scale;
   void main(){
    vec4 point=modelViewMatrix*vec4(0.,0.,0.,1.);
    vec4 clip=projectionMatrix*point;
    center=.5+.5*clip.xy/clip.w;
    scale=.5*projectionMatrix[1][1]/max(1.,-point.z);
    st=uv;
    gl_Position=vec4(position.xy,0.,1.);
   }`,
  fragmentShader:`
   varying vec2 st,center;
   varying float scale;
   uniform sampler2D frame;
   uniform float elapsed,aspect;
   ${frontGLSL}
   void main(){
    vec2 ratio=vec2(aspect,1.);
    vec2 p=(st-center)*ratio/scale;
    float d=length(p);
    float radius=frontRadius(elapsed);
    float u=(d-radius)/(.65+.08*radius);
    float fall=smoothstep(0.,.044,elapsed)*(1.-smoothstep(.125,.49,elapsed));
    float front=exp(-u*u)*fall;
    float wake=exp(-.57*(u+1.72)*(u+1.72))*fall;
    float flash=exp(-pow(abs(elapsed-.198)*16.,2.)-.012*d*d);
    if(front+wake+flash<.002)discard;
    vec2 shift=p/max(.03,d)*(.39*front-.19*wake)*scale/ratio;
    vec3 c=texture2D(frame,st-shift).rgb;
    c=mix(c,.5*(texture2D(frame,st-shift*1.55).rgb+texture2D(frame,st-shift*.45).rgb),front*.7);
    c*=1.+.113*front-.102*wake;
    c+=vec3(1.,.82,.59)*flash*.48*(1.-c);
    gl_FragColor=vec4(c,1.);
   }`
 }))
 lens.name='KestrelPressure'
 lens.renderOrder=999
 lens.frustumCulled=false
 lens.onBeforeRender=renderer=>{
  lens.geometry.setDrawRange(0,renderer.getRenderTarget()?0:6)
  if(renderer.getRenderTarget())return
  renderer.getDrawingBufferSize(size)
  const old=uniforms.frame.value
  if(!old||old.image.width!==size.x||old.image.height!==size.y){
   old?.dispose()
   const frame=new T.FramebufferTexture(size.x,size.y)
   frame.minFilter=frame.magFilter=T.LinearFilter
   uniforms.frame.value=frame
  }
  uniforms.aspect.value=size.x/size.y
  renderer.copyFramebufferToTexture(uniforms.frame.value)
 }
 group.add(lens)
 return (age,hit)=>{
  lens.visible=age>=0&&age<.49
  if(lens.visible){
   uniforms.elapsed.value=age
   lens.position.copy(hit)
  }else if(uniforms.frame.value){
   uniforms.frame.value.dispose()
   uniforms.frame.value=null
  }
 }
}
