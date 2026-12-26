import * as T from 'three'

// Capture only the ignition frame, after occlusion and weather have been
// rendered. Both presentation paths see the same image, without readback.
function flashMemory(renderer,exposure){
 const size=new T.Vector2(),captured={value:null}
 let lastAge=Infinity
 const camera=new T.Camera()
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,
  uniforms:{captured,exposure,resolution:{value:size}},
  vertexShader:`
   varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 st;
   uniform vec4 exposure;
   uniform vec2 resolution;
   uniform sampler2D captured;
   float bright(vec2 uv){
    vec3 c=texture2D(captured,uv).rgb;
    return dot(c,vec3(.2126,.7152,.0722));
   }
   void main(){
    vec2 d=(st-exposure.xy)*vec2(resolution.x/resolution.y,1.);
    float age=exposure.w;
    float dose=exposure.z*(.81+.19*smoothstep(.24,.92,bright(exposure.xy)));
    float focus=exp(-dot(d,d)*5.);
    vec2 px=vec2(resolution.y/resolution.x,1.)*(.0012+.0036*min(1.,age));
    float field=.4*bright(st)+.15*(bright(st+px)+bright(st-px)
                  +bright(st+vec2(px.x,-px.y))+bright(st-vec2(px.x,-px.y)));
    float trace=smoothstep(.76,.98,field)*focus;
    // A short positive impression gives way to a local negative image.
    float imprint=trace*exp(-age*4.8);
    float constrict=smoothstep(.04,.265,age);
    float recover=exp(-max(0.,age-.41)*1.42)*(1.-smoothstep(2.7,3.2,age));
    float shade=constrict*recover*(.58+.19*focus+.15*trace);
    float glare=exp(-age*16.)*(.038+.17*focus);
    float alpha=min(.81,dose*(shade+glare+imprint*.16));
    vec3 tint=vec3(.78,.87,1.)*glare+vec3(.6,.72,.91)*imprint*.16;
    gl_FragColor=vec4(tint/max(.0001,shade+glare+imprint*.16),alpha);
   }`
 }))
 quad.frustumCulled=false
 return ()=>{
  const {z:dose,w:age}=exposure.value
  if(age>3.2||dose<.018){lastAge=Infinity;return}
  if(age<lastAge){
   renderer.getDrawingBufferSize(size)
   const old=captured.value
   if(!old||old.image.width!==size.x||old.image.height!==size.y){
    old?.dispose()
    const frame=captured.value=new T.FramebufferTexture(size.x,size.y)
    frame.magFilter=frame.minFilter=T.LinearFilter
   }
   renderer.copyFramebufferToTexture(captured.value)
  }
  lastAge=age
  const clear=renderer.autoClear
  renderer.autoClear=false
  renderer.render(quad,camera)
  renderer.autoClear=clear
 }
}

// The 3D scene uses Three's GLSL renderer. WebGPU performs the optical
// resolve and highlight diffusion, with no CPU pixel readback.
export function optics(renderer,exposure){
 const input=renderer.domElement,adapt=flashMemory(renderer,exposure)
 let present=()=>{}
 const output=document.createElement('canvas')
 // The backing buffer uses device pixels. Match the camera and HUD in CSS pixels.
 output.style.cssText='pointer-events:none;visibility:hidden;width:100%;height:100%'
 input.after(output)
 const fallback=()=>{output.style.visibility='hidden';input.style.opacity='1';present=()=>{};input.dataset.graphics='WebGL2'}
 fallback()
 async function setup(){
  if(!navigator.gpu)return
  const adapter=await navigator.gpu.requestAdapter()
  if(!adapter)return
  const device=await adapter.requestDevice()
  const ctx=output.getContext('webgpu')
  if(!ctx)return
  device.lost.then(fallback)
  device.addEventListener('uncapturederror',e=>{console.error(e.error.message);fallback()})
  const format=navigator.gpu.getPreferredCanvasFormat()
  ctx.configure({device,format,alphaMode:'opaque'})
  const sampler=device.createSampler({magFilter:'linear',minFilter:'linear'})
  const code=`
  @group(0) @binding(0) var frame:texture_2d<f32>;
  @group(0) @binding(1) var linearSampler:sampler;
  @group(0) @binding(2) var glow:texture_storage_2d<rgba16float,write>;
  @group(0) @binding(3) var highlights:texture_2d<f32>;
  @group(0) @binding(4) var<uniform> params:vec4f;
  fn source(uv:vec2f)->vec3f{return textureSampleLevel(frame,linearSampler,uv,0.).rgb;}
  fn luma(v:vec3f)->f32{return dot(v,vec3f(.2126,.7152,.0722));}
  @compute @workgroup_size(8,8)
  fn scatter(@builtin(global_invocation_id) id:vec3u){
    let size=textureDimensions(glow);
    if(any(id.xy>=size)){return;}
    let uv=(vec2f(id.xy)+.5)/vec2f(size);
    let px=1./vec2f(textureDimensions(frame));
    var sum=vec3f(0.);
    for(var j=-1;j<=1;j++){
      for(var i=-1;i<=1;i++){
       let c=source(uv+vec2f(f32(i),f32(j))*px*1.44);
       sum+=c*c*smoothstep(.69-.12*params.y,.99,luma(c));
      }
    }
    textureStore(glow,vec2i(id.xy),vec4f(sum/9.,1.));
  }
  @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
    return vec4f(f32(i&1u)*4.-1.,f32(i>>1u)*4.-1.,0.,1.);
  }
  @fragment fn fs(@builtin(position) coord:vec4f)->@location(0) vec4f{
    let px=1./vec2f(textureDimensions(frame));
    let uv=coord.xy*px;
    let center=source(uv);
    let east=source(uv+vec2f(px.x,0.));
    let west=source(uv-vec2f(px.x,0.));
    let north=source(uv-vec2f(0.,px.y));
    let south=source(uv+vec2f(0.,px.y));
    let nearby=.25*(east+west+north+south);
    let gradient=vec2f(luma(east-west),luma(south-north));
    let edge=clamp(length(gradient)*1.65,0.,1.);
    let tangent=vec2f(-gradient.y,gradient.x)*px*.56/max(.001,length(gradient));
    var color=mix(center,.5*(source(uv+tangent)+source(uv-tangent)),edge*.65);
    color+=clamp(center-nearby,vec3f(-.05),vec3f(.05))*.19*(1.-params.y)*(1.-edge);
    color=mix(color,nearby,.24*params.y);
    var bloom=vec3f(0.);
    for(var i=0;i<24;i++){
      let a=f32(i)*2.39996;
      let r=(f32(i)+.5)/24.;
      let offset=vec2f(cos(a),sin(a))*(2.+r*r*26.)*px;
      bloom+=textureSampleLevel(highlights,linearSampler,uv+offset,0.).rgb*(1.-.72*r);
    }
    // Broader scattering in rain, limited to nearby highlights. Avoid
    // compounding the lightning pulse or bleaching a large patch of sky.
    let mist=params.y*(1.-clamp(params.x,0.,1.));
    color+=bloom*(.012+.027*params.x+.061*mist)*(1.-color);
    let delta=uv-.5;
    color*=1.-.095*dot(delta,delta);
    let grain=fract(52.982*fract(dot(coord.xy,vec2f(.06711,.00583))));
    return vec4f(color+(grain-.5)/255.,1.);
  }`
  const module=device.createShaderModule({code})
  const info=await module.getCompilationInfo()
  for(const msg of info.messages)if(msg.type==='error')throw Error(msg.message)
  const compute=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'scatter'}})
  const draw=await device.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},fragment:{module,entryPoint:'fs',targets:[{format}]}})
  const params=device.createBuffer({size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.UNIFORM})
  let src,shine,cg,rg
  present=(flash,frontLight)=>{
   const w=input.width,h=input.height,bw=Math.ceil(w/4),bh=Math.ceil(h/4)
   if(!src||output.width!==w||output.height!==h){
    src?.destroy();shine?.destroy()
    output.width=w;output.height=h
    src=device.createTexture({size:[w,h],format:'rgba8unorm',usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.RENDER_ATTACHMENT})
    shine=device.createTexture({size:[bw,bh],format:'rgba16float',usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING})
    const entries=[{binding:0,resource:src.createView()},{binding:1,resource:sampler}]
    entries.push({binding:4,resource:{buffer:params}})
    cg=device.createBindGroup({layout:compute.getBindGroupLayout(0),entries:[...entries,{binding:2,resource:shine.createView()}]})
    rg=device.createBindGroup({layout:draw.getBindGroupLayout(0),entries:[...entries,{binding:3,resource:shine.createView()}]})
   }
   device.queue.copyExternalImageToTexture({source:input},{texture:src},[w,h])
   device.queue.writeBuffer(params,0,new Float32Array([flash,frontLight,0,0]))
   const cmd=device.createCommandEncoder()
   const c=cmd.beginComputePass();c.setPipeline(compute);c.setBindGroup(0,cg);c.dispatchWorkgroups(Math.ceil(bw/8),Math.ceil(bh/8));c.end()
   const p=cmd.beginRenderPass({colorAttachments:[{view:ctx.getCurrentTexture().createView(),clearValue:[0,0,0,1],loadOp:'clear',storeOp:'store'}]})
   p.setPipeline(draw);p.setBindGroup(0,rg);p.draw(3);p.end()
   device.queue.submit([cmd.finish()])
   output.style.visibility='visible';input.style.opacity='0';input.dataset.graphics='WebGL2 + WebGPU'
  }
 }
 setup().catch(e=>{console.warn(e.message);fallback()})
 return (flash,frontLight=0)=>{adapt();try{present(flash,frontLight)}catch(e){console.warn(e.message);fallback()}}
}
