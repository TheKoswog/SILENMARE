import * as T from 'three'
import {brokenFreighter,driftHalves,reflectWreck} from '../encounters/wreck.js'
import {lootTest,winchTest,trainingCargo} from '../gameplay/voyage.js'
import {onLanguageChange,t} from '../i18n/i18n.js'
import seal from '../../assets/ui/oswo-seal.png' with {type:'bytes'}
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import cargoBytes from '../../assets/models/cargo.glb.gz' with {type:'bytes'}

const {sin,cos,abs,hypot,exp}=Math
function random(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Broken runs of paint loss. A handful of long scuffs leave denser
// islands of exposed metal than the fine pitting in between.
function scuff(ctx,r,w,h,count){
 for(let i=0;i<count;i++){
  const x=r()*w,y=r()*h,length=3+62*r()**4,tilt=(r()-.5)*.46
  for(let j=0;j<12;j++){
   const dx=r()*length
   ctx.globalAlpha=.38+.62*r()
   ctx.fillRect(x+dx,y+dx*tilt+(r()-r())*5,1+r()**3*length*.31,.65+r()*2.8)
  }
 }
 ctx.globalAlpha=1
}

// A single ink atlas for the entire fleet. The embedded PNG keeps the
// texture readable in WebGL even when index.html is opened via file://.
function shippingMarks(){
 const sheet=document.createElement('canvas')
 sheet.width=1536;sheet.height=768
 const ctx=sheet.getContext('2d'),map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 createImageBitmap(new Blob([seal],{type:'image/png'})).then(face=>{
  function draw(){
   ctx.clearRect(0,0,1536,768)
   for(const [y,motto] of [[0,'Everyone will be safe.'],[384,'We are the rescuers.']]){
    ctx.save()
    ctx.translate(0,y)
    // The seal, owner's mark and sector stencil have separate masks.
    // Leave the corrugated steel visible between and behind them.
    ctx.drawImage(face,90,104,168,168)
    ctx.textAlign='center'
    ctx.fillStyle='#fff'
    ctx.font='bold 132px Bahnschrift, Arial, sans-serif'
    ctx.letterSpacing='16px'
    ctx.fillText('OSWO',757,202,475)
    ctx.font='bold 39px Bahnschrift, Arial, sans-serif'
    ctx.letterSpacing='15px'
    ctx.fillText('SHIPPING',756,263,415)
    ctx.font='bold 57px monospace'
    ctx.letterSpacing='3px'
    ctx.fillText('B-650',1316,193)
    ctx.font='bold 25px Bahnschrift, Arial, sans-serif'
    ctx.letterSpacing='1.4px'
    ctx.fillText(t(motto).toLocaleUpperCase(document.documentElement.lang),1316,247,358)
    ctx.globalCompositeOperation='destination-out'
    const r=random(1874+y)
    scuff(ctx,r,1536,384,338)
    for(let i=0;i<3600;i++)ctx.fillRect(r()*1536,92+r()*180,1+r()*3,1+r()*3)
    ctx.restore()
   }
   map.needsUpdate=true
  }
  draw()
  onLanguageChange(draw)
 })
 return map
}

// Register order is shared with trainingCargo(). Slots 0–6 keep the older
// test and voyage IDs. Dimensions are half-extents in metres at the waterline.
const register=[
 ['Dry20',   'container',3.03,1.22,-.56],
 ['Tarp40',  'container',6.08,1.22,-.60],
 ['Cold20',  'container',3.03,1.22,-.47],
 ['Tank20',  'container',3.03,1.22,-.68],
 ['Pine',    'crate',     .61, .54, .07],
 ['Fuel',    'drum',      .48, .31,-.02],
 ['Water',   'drum',      .48, .31, .023],
 ['Spares',  'crate',     .61, .54, .07],
 ['Rescue',  'crate',     .61, .54, .07],
 ['Overpack','drum',      .48, .31, .012]
]
const surfaces=new T.Texture()
const geometry=register.map(()=>new T.BufferGeometry())

// The GLB contains one indexed primitive per object and one shared texture.
// The templates (and any clones in the practice voyage) retain these references.
async function loadModels(){
 const stream=new Blob([cargoBytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const {scene}=await new GLTFLoader().parseAsync(await new Response(stream).arrayBuffer(),'')
 for(const [id,[key,kind,,,draft]] of register.entries()){
  const source=scene.getObjectByName(key)
  if(!source?.isMesh||!source.material.map)throw Error('Missing OSWO cargo mesh or atlas: '+key)
  if(!id){
   surfaces.copy(source.material.map)
   surfaces.anisotropy=4
   surfaces.needsUpdate=true
  }
  const g=geometry[id].copy(source.geometry)
  if(kind==='container'){
   // Blender UV2 encodes separate hull and roof stencils. glTF flips V.
   const uv=g.getAttribute('uv1')
   const ink=new T.BufferAttribute(new Float32Array(uv.count*3),3)
   for(let i=0;i<uv.count;i++){
    const v=1-uv.getY(i),side=Math.round(v/4)
    if(side)ink.setXYZ(i,uv.getX(i),v-4*side,side)
   }
   g.setAttribute('printCoord',ink)
  }else g.translate(0,draft,0)
  g.deleteAttribute('uv1')
  g.computeBoundingBox()
  g.computeBoundingSphere()
 }
}
export const cargoReady=loadModels()

function finish(wood,mirrorPass,ship,style=0,marks=null,draft=0){
 const map=surfaces
 const mat=new T.MeshStandardMaterial({map,vertexColors:true,bumpMap:map,bumpScale:wood?.005:.0018,
  metalness:wood?.025:.26,roughness:wood?.72:.54})
 mat.onBeforeCompile=shader=>{
  shader.uniforms.cargoMirror=mirrorPass
  if(marks){
   shader.uniforms.oswoInk={value:marks}
   shader.uniforms.inkColor={value:style>=2?new T.Color(.028,.052,.066):new T.Color(.67,.635,.52)}
   shader.uniforms.freightDraft={value:draft}
  }
  const head='uniform bool cargoMirror; varying vec3 cargoPoint; varying float cargoFade;\n'
  shader.uniforms.cargoOrigin=ship
  shader.vertexShader='uniform vec3 cargoOrigin;\n'+(marks?'uniform float freightDraft; attribute vec3 printCoord; varying vec3 inkUV;\n':'')+head+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   cargoPoint=position;
   #ifdef FREIGHT
    inkUV=printCoord;
    cargoPoint.y=(modelMatrix*vec4(position,0.)).y+freightDraft;
   #endif
   if(cargoMirror)cargoPoint.y+=min(0.,modelMatrix[3].y+1.25);
   cargoFade=smoothstep(155.,229.,length(cargoOrigin.xz-modelMatrix[3].xz));
   // Flatten the local waterline onto the planar reflection target.
   if(cargoMirror){
    float mirrorY=modelMatrix[3].y;
    #ifdef FREIGHT
     mirrorY-=freightDraft;
    #endif
    mvPosition.xyz-=viewMatrix[1].xyz*mirrorY;
    gl_Position=projectionMatrix*mvPosition;
   }`)
  shader.fragmentShader=(marks?'uniform vec3 inkColor; uniform sampler2D oswoInk; varying vec3 inkUV;\n':'')+head+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(cargoMirror && cargoPoint.y<0.)discard;
   if(cargoFade>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;
   float damp=1.-smoothstep(.02,.45,cargoPoint.y+.062*sin(cargoPoint.x*13.+cargoPoint.z*4.));
   float grain=texture2D(map,vec2(.5,.67)+vec2(.46,.31)*sin(cargoPoint.xy*vec2(2.4,1.9)+cargoPoint.z)).r;
   float grime=1.-smoothstep(.47,.84,grain);
   #ifdef FREIGHT
    if(inkUV.z>0.){
     // Pigment wears through to the original panel. Full UVs follow the
     // panel, so water motion and rolling cannot move the scratches.
     float wear=1.-smoothstep(.10,.34,sampledDiffuseColor.g);
     if(all(lessThan(abs(inkUV.xy-.5),vec2(.5)))){
      vec4 stencil=texture2D(oswoInk,vec2(inkUV.x,.5*(inkUV.y+inkUV.z-1.)));
      // The dark field inside the OSWO seal is bare steel, not paint.
      float ink=stencil.a*smoothstep(.035,.5,stencil.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,inkColor,ink*(.82-.28*grime)*(1.-wear));
     }
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.064,.036),wear*.74);
    }
   #endif
   #ifdef SHIPWRECK
    diffuseColor.rgb*=(.91-.38*damp)*(1.-.52*grime);
   #else
    float tide=1.-smoothstep(.015,.072,abs(cargoPoint.y-.11+.028*sin(9.*cargoPoint.x+7.*cargoPoint.z)));
    diffuseColor.rgb*=(1.07-.29*damp)*(1.-.23*grime);
    diffuseColor.rgb+=vec3(.034,.031,.019)*tide*grain;
   #endif
   #ifdef FREIGHT
    float runoff=texture2D(map,vec2(.48+.45*sin(cargoPoint.x*1.63+cargoPoint.z),.65+.17*cargoPoint.y)).g;
    float rust=(1.-smoothstep(.22,.77,runoff))*smoothstep(.07,.52,grime+.16*damp);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.106,.036,.011),rust*.52);
    diffuseColor.rgb*=.72+.28*smoothstep(.12,.6,cargoPoint.y);
   #endif
  `).replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   roughnessFactor*=1.-.38*damp;
   roughnessFactor+=.08*(grime-.33);
  `).replace('#include <opaque_fragment>',`
   if(cargoMirror)outgoingLight*=.49;
   #include <opaque_fragment>`)
 }
 return mat
}

export function floatingCargo(scene,U,spectrum,recovery,distanceToHull,spray,onImpact,onWater,beamAt){
 const {cleared}=recovery
 const mirrorPass=U.cargoMirror={value:false}
 const steel=finish(false,mirrorPass,U.ship),wood=finish(true,mirrorPass,U.ship)
 const polymer=finish(false,mirrorPass,U.ship)
 polymer.metalness=.015
 polymer.roughness=.42
 const marks=shippingMarks()
 const types=register.map(([key,kind,a,b,level],id)=>{
  const large=kind==='container'
  const mat=large?finish(false,mirrorPass,U.ship,id,marks,level):
   key==='Pine'?wood:key==='Water'||key==='Rescue'?polymer:steel
  const mesh=new T.Mesh(geometry[id],mat)
  mesh.name=kind
  mesh.userData.variant=key
  mesh.castShadow=mesh.receiveShadow=true
  if(large){
   mesh.userData.draft=level
   mesh.userData.lockX=a-.093
   mat.defines={FREIGHT:1}
  }else if(kind==='drum')mesh.userData.axisY=level
  return {mesh,a,b}
 })
 const cells=new Map(),size=295,group=new T.Group()
 group.name='Denize düşen yük';scene.add(group)
 const shapes=Array.from({length:10},()=>new T.Vector4())
 const axes=shapes.map(()=>new T.Vector4())
 U.cargoShape={value:shapes};U.cargoAxis={value:axes};U.cargoCount={value:0}
 const boils=U.boils={value:Array.from({length:4},()=>new T.Vector4())}
 const boilCount=U.boilCount={value:0}
 const skins=U.cargoSkin={value:shapes.map(()=>new T.Vector4())}
 const rings=U.cargoRing={value:shapes.map(()=>new T.Vector2())}
 const wreckLights=U.wreckLights={value:Array.from({length:4},()=>new T.Vector4(0,0,0,0))}
 let freighter,firstFrame=true
 function spawn(i,j,key){
  const r=random(Math.imul(i,73856093)^Math.imul(j,19349663)^81041)
  const items=[]
  let serial=0
  cells.set(key,items)
  function add(id,x,z,yaw){
   const {mesh,a,b}=types[id],object=mesh.clone()
   const scale=mesh.name==='crate'?.85+.38*r():1
   const item={key:key+':'+serial++,object,x,z,yaw,a:a*scale,b:b*scale,phase:r()*6.28,
    heel:(r()-.5)*(mesh.name==='container'?.65:.74),bias:(r()-.5)*(a>5?.085:.23),
    pushX:0,pushZ:0,spin:0,hitAt:-Infinity,initialized:false,sink:null,
    roll:0,omega:0,pull:0,foam:0,stage:0}
   if(cleared.has(item.key))return
   object.scale.setScalar(scale);group.add(object)
   items.push(item)
  }
  function wreck(x,z,yaw){
   const id=key+':wreck'
   if(cleared.has(id))return
   freighter??=brokenFreighter(steel,U.lightMix)
   const object=freighter.clone()
   group.add(object)
   items.push({key:id,object,x,z,yaw,a:31.35,b:5.3,phase:r()*6.28,pushX:0,pushZ:0,sink:null})
  }
  if(!i&&!j){
   if(lootTest){
    trainingCargo(add)
    if(!winchTest)wreck(24,-15,1.55)
   }
   else add(0,-10,-43,-.41)
   return
  }
  if(i===0&&j===-1){add(1,15,-251,.67);return}
  if(r()<.18)return
  const x=(i+.57*(r()-.5))*size,z=(j+.57*(r()-.5))*size
  const roll=r()
  if(roll<.01){
   if(!cleared.has(key+':0'))wreck(x,z,r()*6.28)
  }else if(roll<.68)add(Math.floor(r()*4),x,z,r()*6.28)
  else{
   // Preserve the original crate/drum odds and RNG sequence for saved voyages.
   // An independent per-cell draw only changes the appearance of each piece.
   const variant=random(Math.imul(i,1597334677)^Math.imul(j,3812015801)^0x650d)
   function small(){
    const styles=r()<1/3?[4,7,8]:[5,6,9]
    return styles[Math.floor(variant()*styles.length)]
   }
   add(small(),x,z,r()*6.28)
   if(r()<.35)add(small(),x+5+r()*3,z+3,r()*6.28)
  }
 }
 function updateCargo(dt,t,x,z,yaw,contacts,deflect){
  const vortex=U.undertowField?.value
  // Work in a drifting current's frame, so the field stays continuous across cells.
  const flowX=lootTest?0:.094*t,flowZ=lootTest?0:-.042*t
  const i=Math.round((x-flowX)/size),j=Math.round((z-flowZ)/size)
  const keep=new Set(),near=[],targets=[]
  for(const light of wreckLights.value)light.w=0
  for(let m=i-1;m<=i+1;m++)for(let n=j-1;n<=j+1;n++){
   const key=m+','+n
   keep.add(key)
   if(!cells.has(key))spawn(m,n,key)
  }
  const cs=cos(yaw),sn=sin(yaw)
  for(const [key,items] of cells){
   if(!keep.has(key)){
    for(const item of items)group.remove(item.object)
    cells.delete(key);continue
   }
   for(let k=items.length-1;k>=0;k--){
    const item=items[k]
    const {a,b,object,phase}=item
    const wreck=object.name==='wreck',duration=wreck?12:6
    if(item.sink!==null){
     item.sink+=dt
     if(item.sink>=duration){
      group.remove(object)
      items.splice(k,1)
      item.onSubmerged?.(item)
      continue
     }
    }
    const sink=(item.sink||0)/duration
    const slow=t*.47+phase
    let px=item.x+flowX+.54*sin(slow)+item.pushX
    let pz=item.z+flowZ+.4*cos(slow*.87)+item.pushZ
    const large=object.name==='container'
    let since=t-item.hitAt
    if(!wreck){
     const tension=object.userData.tension||0
     item.pull+=(tension-item.pull)*(1-exp(-dt*6))
     if(tension>0&&item.sink===null){
      // Draw toward the hull until the same contact surface used by the
      // collision solver takes the load. Do not tow an object through steel.
      const station=T.MathUtils.clamp((px-x)*sn+(pz-z)*cs,-19,8)
      const tx=x+station*sn-px,tz=z+station*cs-pz
      const move=dt*item.pull*(large?.39:.72)/Math.max(.5,hypot(tx,tz))
      const dx=tx*move,dz=tz*move
      item.pushX+=dx;item.pushZ+=dz;px+=dx;pz+=dz
     }
    }
    if(!wreck&&since<2.5){
     const move=dt*item.kick*exp(-since*2.6)
     item.pushX+=move*item.nx;item.pushZ+=move*item.nz
     px+=move*item.nx;pz+=move*item.nz
     item.spin+=move*item.turn
    }
    // Loose salvage follows the funnel. Keep its voyage position intact so
    // the cinematic never consumes the player's salvage opportunities.
    let whirl=0,submerge=0
    if(vortex?.z&&!wreck){
     const rx=px-vortex.x,rz=pz-vortex.y,r=hypot(rx,rz)
     const time=vortex.w*vortex.z*(1-T.MathUtils.smoothstep(r,34,81))
     whirl=time*.31*U.vortexMotion.value.x
     const inward=exp(-.33*time)
     px=vortex.x+inward*(rx*cos(whirl)+rz*sin(whirl))
     pz=vortex.y+inward*(rz*cos(whirl)-rx*sin(whirl))
     submerge=T.MathUtils.smoothstep(time,3.5,6)*(1-T.MathUtils.smoothstep(r*inward,3,11))
    }
    const dist=hypot(px-x,pz-z)
    // Record the same drift as the visible cargo, even outside the mesh draw distance.
    if(contacts&&dist<=300&&item.sink===null){
     contacts.push(item)
     item.chartX=px;item.chartD=-pz
    }
    object.visible=dist<231
    if(!object.visible){item.initialized=false;continue}
    // Prime the initial cargo shaders in all three render passes before sailing.
    // Restore normal camera culling on the next frame.
    object.frustumCulled=!firstFrame
    const heading=item.yaw+whirl+(wreck?0:.19*sin(slow*.34)+item.spin)
    const c=cos(heading),s=sin(heading)
    // Divert loose cargo around the bow instead of letting it cross the deck.
    const side=cs*(px-x)-sn*(pz-z),aft=sn*(px-x)+cs*(pz-z)
    const width=large?b*abs(cos(item.roll))+1.3*abs(sin(item.roll)):b
    const cross=a*abs(c*cs+s*sn)+width*abs(s*cs-c*sn)
    const normal=side<0?-1:1
    let clearance=0,edgeX=0,edgeZ=0
    if(!wreck&&!whirl&&abs(side)<cross+4.5&&aft>-31&&aft<17){
     const ca=c*cs+s*sn,sa=s*cs-c*sn
     // Test the oriented perimeter, including the middle of the long
     // sides. The first touching point drives both the spray and sound.
     const touch=(u,w)=>{
      const dx=ca*u+sa*w,dz=ca*w-sa*u
      const half=beamAt?beamAt(aft+dz):2.76
      if(half<=0)return
      const guard=(large?.32:.52)*T.MathUtils.smoothstep(half,0,2.7)
      const required=half+guard-normal*dx
      if(required>clearance){clearance=required;edgeX=dx;edgeZ=dz}
     }
     const steps=Math.ceil(2*a/.32)
     for(let j=0;j<=steps;j++){
      const u=a*(2*j/steps-1)
      touch(u,width);touch(u,-width)
     }
     const ends=Math.ceil(2*width/.32)
     for(let j=1;j<ends;j++){
      const w=width*(2*j/ends-1)
      touch(a,w);touch(-a,w)
     }
    }
    if(wreck&&dt&&dist<60&&sink<.72)deflect?.(px-x,pz-z,c,s,a,b)
    if(!wreck&&dt&&abs(side)<clearance){
     const push=normal*(clearance-abs(side))
     // Yaw torque is r × F. Opposite ends of a long box must turn in
     // opposite directions, including during gentle, sustained contact.
     const leverage=normal*edgeZ/hypot(a,b)
     // Trigger only on the first contact of an approach.
     if(!sink&&item.initialized&&since>1.2&&!item.touching){
      const approach=hypot(side-item.prevSide,aft-item.prevAft)/dt
      if(approach>.46&&approach<40){
       const inward=Math.max(0,normal*(item.prevSide-side)/dt)
       const fore=(aft-item.prevAft)/dt
       const closing=Math.max(inward,fore*T.MathUtils.smoothstep(-aft,11,22),-fore*T.MathUtils.smoothstep(aft,6,10))
       const energy=Math.min(1,(.24*approach+.76*closing)/12)
       const strength=.17+.83*energy
       since=0
       item.hitAt=t;item.touching=true
       item.kick=strength*(a>2?1.65:3.25)
       item.nx=normal*cs;item.nz=-normal*sn
       item.turn=leverage*(large?.22:.53)
       if(large){
        const bearing=normal*(cs*s-sn*c)
        // A box offers stable support on either roof or floor. A hard
        // oblique strike can carry it past the unstable side position.
        const blow=(.2*approach+.8*closing)*(.76+.24*abs(bearing))
        const speed=1.9*energy+5.33*T.MathUtils.smoothstep(blow,2.3,7.5)
        item.omega=-(Math.sign(bearing)||normal)*Math.min(7.15,speed)
        item.foam=strength
       }else item.bankSpeed+=normal*strength*(object.name==='drum'?6.2:2.7)
       const hx=px+(edgeX+push)*cs+edgeZ*sn,hz=pz-(edgeX+push)*sn+edgeZ*cs
       spray?.(hx,hz,{x:item.nx*approach,z:item.nz*approach},.55+strength*.94)
       onImpact?.(object.name,normal,aft+edgeZ,strength,hx,hz)
      }
     }
     item.pushX+=push*cs;item.pushZ-=push*sn;item.spin+=abs(push)*leverage*(large?.15:.26)
     px+=push*cs;pz-=push*sn
     item.chartX=px;item.chartD=-pz
    }
    if(!wreck){
     if(abs(side)>clearance+.8||!clearance)item.touching=false
     item.prevSide=cs*(px-x)-sn*(pz-z);item.prevAft=aft
    }
    const sample=(u,v)=>spectrum.height(px+c*u+s*v,pz-s*u+c*v)
    const h=sample(0,0),left=sample(-a,0),right=sample(a,0),front=sample(0,-b),back=sample(0,b)
    if(wreck){
     object.position.set(px,(2*h+left+right+front+back)/6,pz)
     object.rotation.set(Math.atan2(front-back,2*b)*.4,heading,Math.atan2(right-left,2*a),'YXZ')
     driftHalves(object,t+phase,sink)
     if(dist<124)reflectWreck(object,wreckLights.value)
     // Sweep short bursts from the fracture towards the outer decks as they flood.
     if(spray&&sink>0&&sink<.91){
      const step=Math.floor(item.sink*3)
      if(step!==item.sprayStep){
       item.sprayStep=step
       const u=(step%2?1:-1)*(4+24*sink),v=4.6*sin(2.36*step)-abs(u)*.11
       spray(px+c*u+s*v,pz-s*u+c*v,{x:-s*v,z:-c*v},1.15+.55*sink)
      }
     }
    }else{
     const recoil=since<2.5?item.kick*exp(-since*2.7)*sin(10*since):0
     // A long container bridges short crests. Measure roll at both ends
     // as well as amidships. Lighter parcels turn faster in the same water.
     const drum=object.name==='drum'
     let sea=(2*h+left+right+front+back)/6,across=front-back,along=right-left
     if(large){
      const l0=sample(-a*.76,-b),l1=sample(-a*.76,b)
      const r0=sample(a*.76,-b),r1=sample(a*.76,b)
      sea=.5*sea+.125*(l0+l1+r0+r1)
      across=.4*across+.3*(l0-l1+r0-r1)
      along=.5*along+.25*(r0+r1-l0-l1)/.76
     }
     const pitch=item.heel+Math.atan2(across,2*b)
     const roll=item.bias+Math.atan2(along,2*a)
     if(!item.initialized){
      item.bank=pitch;item.trim=roll;item.bankSpeed=item.trimSpeed=0
     }
     const steps=Math.ceil(dt*60),frequency=large?3.9:drum?6.7:5.7
     for(let j=0;j<steps;j++){
      const step=dt/steps
      if(large){
       const before=cos(item.roll)
       item.omega+=(-6*sin(2*item.roll)-1.9*item.omega)*step
       item.roll+=item.omega*step
       if(before*cos(item.roll)<0){
        item.foam=1
        onWater?.(object.name,'turn',px,pz,Math.sign(item.omega)*s,Math.sign(item.omega)*c)
       }
      }
      item.bankSpeed+=((pitch-item.bank)*frequency-(drum?.79:1.25)*item.bankSpeed)*frequency*step
      item.trimSpeed+=((roll-item.trim)*frequency-1.3*item.trimSpeed)*frequency*step
      item.bank+=item.bankSpeed*step;item.trim+=item.trimSpeed*step
     }
     const smooth=T.MathUtils.smoothstep
     // Freeboard ebbs slowly at first. As water takes the upper face,
     // the box tips, loses buoyancy and levels off under the surface.
     const filled=smooth(sink,.13,.61)
     const dive=large?.23*smooth(sink,0,.34)+.98*filled+5.48*smooth(sink,.5,1):
       (drum?3.2:3.9)*sink**1.86
     const pitchIn=smooth(sink,.045,.55)*(1-.6*smooth(sink,.56,.97))
     const lean=large?(.15+.33/a)*pitchIn:(drum?.27:.38)*filled
     const fall=large?.196*filled+.056*sin(10*sink)*pitchIn:(drum?.88:.33)*filled
     item.foam*=exp(-dt*1.87)
     const lift=item.pull*(large?.125:.18)
     const dip=large?.185*sin(item.roll)**2:0
     object.position.set(px,sea+(object.userData.draft||0)+lift-.085*recoil-dip-dive-14*submerge,pz)
     object.rotation.set(item.bank+recoil*(item.turn||0)*.57+fall,heading,
      item.trim-lean+item.pull*.044*Math.sign((x-px)*c-(z-pz)*s)-.82*submerge,'YXZ')
     if(large)object.rotateX(item.roll)
     if(sink>0&&item.stage<2){
      // Sample the actual exposed corners in world space. A wave may
      // cover the opposite corner first, especially on an inverted load.
      object.updateMatrix()
      const m=object.matrix.elements
      const half=(large?1.3:drum?.31:.5)*Math.sign(m[5])
      let low=Infinity,high=-Infinity,lx,lz,hx,hz
      for(let j=0;j<4;j++){
       const u=(j&1?1:-1)*a*.94/object.scale.x
       const w=(j&2?1:-1)*b*(drum?.12:.94)/object.scale.z
       const wx=px+m[0]*u+m[4]*half+m[8]*w
       const wz=pz+m[2]*u+m[6]*half+m[10]*w
       const dry=object.position.y+m[1]*u+m[5]*half+m[9]*w-spectrum.height(wx,wz)
       if(dry<low){low=dry;lx=wx;lz=wz}
       if(dry>high){high=dry;hx=wx;hz=wz}
      }
      if(item.stage===0&&sink>.11&&(low<.015||sink>.32)){
       item.stage=1
       item.inlet=new T.Vector2(lx,lz)
       const r=Math.max(.1,hypot(lx-px,lz-pz))
       onWater?.(object.name,'entry',lx,lz,(lx-px)/r,(lz-pz)/r)
      }
      if(item.stage===1&&sink>(large?.41:.33)&&(high<.025||sink>.79)){
       item.stage=2;item.foam=1
       item.outlet=new T.Vector2(hx,hz)
       const r=Math.max(.1,hypot(hx-px,hz-pz))
       onWater?.(object.name,'air',hx,hz,(hx-px)/r,(hz-pz)/r)
      }
     }
     item.initialized=true
    }
    let opacity=0
    if(dist<60&&item.sink===null&&!vortex?.z){
     const lateral=cs*(px-x)-sn*(pz-z)
     // The wave marker and hull contact test share this exact radius.
     const baseRadius=wreck?16:object.name==='container'?(a+2.65)*.75:3.5
     item.radius=baseRadius*recovery.reachScale
     item.distance=distanceToHull(lateral,aft)
     item.inRange=item.distance<=item.radius
     if(!document.body.classList.contains('clean'))
      opacity=item.inRange?.39:.225*(1-T.MathUtils.smoothstep(item.distance,Math.max(15,item.radius),Math.max(26,item.radius+10)))
     targets.push(item)
    }
    if(dist<92)near.push({priority:item.inRange&&opacity>0?3:sink>0?2:opacity>0?1:0,dist,px,pz,a,b:width,c,s,sink,item,radius:item.radius||0,opacity})
   }
  }
  firstFrame=false
  near.sort((a,b)=>Number(b.priority)-Number(a.priority)||a.dist-b.dist)
  boilCount.value=0
  U.cargoCount.value=Math.min(shapes.length,near.length)
  for(let i=0;i<U.cargoCount.value;i++){
   const {dist,px,pz,a,b,c,s,sink,item,radius,opacity}=near[i]
   const obj=item.object
   if(obj.name==='container'){
    obj.updateMatrix()
    const m=obj.matrix.elements
    skins.value[i].set(obj.position.y+1.3*abs(m[5]),m[1],m[9]*Math.sign(m[5]),item.foam)
   }else skins.value[i].set(0,0,0,item.foam||0)
   // Once an air pocket breaks the surface, its foam stays in the sea.
   // Do not drag a circular emitter across the cargo from end to end.
   const k=boilCount.value
   if(k<boils.value.length&&dist<68&&obj.name!=='wreck'&&(item.stage>0||item.foam>.025)){
    const energy=obj.name==='container'?1:obj.name==='drum'?.32:.42
    if(item.stage===2){
     boils.value[k].set(item.outlet.x,item.outlet.y,0,energy*item.foam)
    }else if(item.stage===1){
     const wash=T.MathUtils.smoothstep(sink,.1,.25)*(1-T.MathUtils.smoothstep(sink,.29,.54))
     boils.value[k].set(item.inlet.x,item.inlet.y,energy*wash,0)
    }else boils.value[k].set(px,pz,0,item.foam)
    boilCount.value++
   }
   rings.value[i].set(opacity>0?radius:0,opacity)
   shapes[i].set(px,pz,a,b)
   axes[i].set(c,s,(1-T.MathUtils.smoothstep(dist,65,92))*(1-(a>2?T.MathUtils.smoothstep(sink,.81,1):T.MathUtils.smoothstep(sink,.48,.85))),sink)
  }
  return targets.sort((a,b)=>Number(b.inRange)-Number(a.inRange)||a.distance-b.distance)
 }
 // All four containers now share one shader. The first map cell can use any
 // draft without recompiling when a camera cut reveals another container.
 updateCargo.container=types.find(t=>t.mesh.name==='container').mesh
 return updateCargo
}
