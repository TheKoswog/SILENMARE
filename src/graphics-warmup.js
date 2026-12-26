import {Group,Plane,WebGLRenderTarget} from 'three'

// Queue links together before the first draw asks the driver for uniforms.
// The mirror uses a linear target, and the deck adds a clipping plane.
export function graphicsWarmup(renderer,scene,camera,sea,dome,snow){
 const clip=[new Plane()]
 const gl=renderer.getContext()
 renderer.compile(sea,camera,scene)
 gl.flush()

 function compile(objects,pass,target,background=false){
  const old=renderer.getRenderTarget(),planes=renderer.clippingPlanes
  // A flat material list avoids reparenting meshes or including hidden
  // descendants. Three gathers the lights from the actual scene once.
  const batch=new Group()
  batch.traverse=visit=>{for(const object of objects)visit(object)}
  try{
   renderer.setRenderTarget(pass===0?null:target)
   renderer.clippingPlanes=pass===2?clip:[]
   if(background)return renderer.compileAsync(batch,camera,scene)
   renderer.compile(batch,camera,scene)
  }finally{
   renderer.clippingPlanes=planes
   renderer.setRenderTarget(old)
  }
 }
 function initialView(firstWave){
  const visible=[...firstWave]
  scene.traverseVisible(o=>{
   if(o.material&&o!==sea&&o.layers.test(camera.layers))visible.push(o)
  })
  const target=new WebGLRenderTarget(1,1)
  try{
   compile(visible,0,target)
   const reflected=visible.filter(o=>o!==dome&&o!==snow)
   compile(reflected,1,target)
   compile(reflected,2,target)
  }finally{target.dispose()}
  gl.flush()
 }
 // Space out the chase camera's extra materials after the first presentation.
 async function laterViews(roots){
  const target=new WebGLRenderTarget(1,1)
  try{
   for(const root of roots){
    const objects=[]
    root.traverse(o=>{if(o.material)objects.push(o)})
    for(let pass=0;pass<3;pass++){
     await new Promise(requestAnimationFrame)
     await compile(objects,pass,target,true)
    }
   }
  }finally{target.dispose()}
 }
 return {initialView,laterViews}
}
