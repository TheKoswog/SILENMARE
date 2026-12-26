import {headingHold} from './ship/bridge-rest.js'
import {cabinAudio} from './audio/bridge-sound.js'
import {ribs,rings,extend,sectionPoint} from './ship/hull-profile.js'
import {initLanguage,onLanguageChange,t as translate,decimal} from './i18n/i18n.js'
import {lootTest,winchTest,deckTest,loseVoyage} from './gameplay/voyage.js'
import {warship} from './encounters/warship.js'
import {ignitionDelay} from './encounters/kestrel-pressure.js'
import {presidentMessage} from './gameplay/briefing.js'
import {showLoss} from './ui/voyage-loss.js'
import {hullImpacts,crestSpray} from './sea/impacts.js'
import {receiver} from './gameplay/radio.js'
import {seaChart} from './ui/chart.js'
import {oceanAtlas} from './ui/atlas.js'
import {climateView} from './ship/bridge-climate.js'
import {bridgeView} from './ship/bridge.js'
import {weatherPlot} from './weather/meteo.js'
import {sounder} from './gameplay/sonar.js'
import {frameMeter} from './ui/fps.js'
import {floatingCargo,cargoReady} from './cargo/cargo.js'
import {deckCargo} from './deck/stowage.js'

import {salvage} from './cargo/salvage.js'
import parchment from '../assets/audio/crew-parchment.ogg'
import winding from '../assets/audio/skill-wind.ogg'
import unlocked from '../assets/audio/skill-unlock.ogg'
import {volumePanel} from './audio/mixer.js'
import {discoveryScene} from './encounters/discovery.js'
import {encounter,displacement,passage} from './encounters/abyss.js'
import {undertow} from './encounters/undertow.js'
import {displayDial} from './ui/escape-dial.js'
import {gripShadows} from './encounters/leviathan.js'
import {winterSky,meteorShader} from './weather/stars.js'
import {rigStays} from './ship/shipyard.js'
import {mariner} from './ship/mariner.js'
import {lanterns,worklights} from './ship/worklights.js'
import {machinery,starter,overload,cruise} from './ship/machinery.js'
import {waterline,contactShader,seaResponse} from './sea/waterline.js'
import {cloudField} from './weather/clouds.js'
import {fronts,air,haze} from './weather/fronts.js'
import {chain,dropSeconds,cargoLine} from './ship/chain.js'
import {deckWeather} from './deck/deck-weather.js'
import {scuppers} from './sea/runoff.js'
import {soundscape,thunderPlayer} from './audio/soundscape.js'
import {funnels} from './ship/funnel.js'
import {optics} from './weather/optics.js'
import {bowSpray} from './sea/bow.js'
import {wakeField} from './sea/wake.js'
import {hours,atmosphere,cycle,gameMinute,gameRate,lampMix} from "./weather/cycle.js"
import {lightning} from './weather/bolt.js'
import {lensWeather,flurries} from './weather/weather.js'
import {seaLight,longSea,spectrum,mirror,uniforms,vertex,fragment} from './sea/water.js'
import {graphicsWarmup} from './graphics-warmup.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const $=id=>document.getElementById(id), V=T.Vector3, scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.65,8400),renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
initLanguage()
document.body.append(renderer.domElement)
const measureFrames=frameMeter($('frameMeter'),$('toggleFPS'))
onresize=()=>{renderer.setPixelRatio(Math.min(devicePixelRatio,3200/innerWidth,2));renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()};onresize()
let seed=136,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const noise=new T.DataTexture(Uint8Array.from({length:256*256*4},()=>rand()*256),256,256)
noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipMapLinearFilter;noise.generateMipmaps=true;noise.needsUpdate=true
const U={slapMap:{value:null},hullNormal:{value:new T.Matrix3()},contactLine:{value:null},...air,anchorWake:{value:new V()},shock:{value:0},rain:{value:0},drive:{value:new T.Vector2()},drift:{value:new T.Vector2()},...uniforms,...hours,loading:{value:new T.Vector2()},foamMap:{value:null},storm:{value:.52},strike:{value:new V(10,0,0)},screenH:{value:720},impact:{value:0},tex:{value:noise},t:{value:0},flash:{value:0},ship:{value:new V()},vel:{value:0}}
const updateClouds=cloudField(U)
const discovery=discoveryScene(scene,spectrum,$('foundCrew'),U)
function loadPan(px,pz){
 const right=camera.matrixWorld.elements,dx=px-camera.position.x,dz=pz-camera.position.z
 const distance=Math.hypot(dx,camera.position.y,dz)
 return clamp(1.6*(dx*right[0]-camera.position.y*right[1]+dz*right[2])/Math.max(6,distance),-.86,.86)
}
const recovery=salvage((kind,incident)=>{
 if(kind==='container'){
  briefing.container()
  recordContainer?.()
 }
 if(kind==='wreck'){
  if(!muted)mixSound?.submerge?.(kind)
 }else if(!muted&&recovery.hauling){
  const p=recovery.hauling.position
  mixSound?.submerge?.(kind,loadPan(p.x,p.z))
 }
 if(incident)incident.onSubmerged=discovery.begin
})
const updateCargo=floatingCargo(scene,U,spectrum,recovery,distanceToHull,(px,pz,vel,scale)=>{
 collisions.cargoSpray(px,spectrum.height(px,pz),pz,vel,scale)
},(kind,side,aft,strength,hx,hz)=>{
 const impulse=strength*(kind==='container'?1:kind==='drum'?.43:.32)
 vr+=side*.14*impulse
 vp+=clamp(aft/20,-1,1)*.075*impulse
 vy+=.085*impulse
 if(!muted)mixSound?.cargoHit?.(kind,strength,loadPan(hx,hz))
},(kind,event,px,pz,nx,nz)=>{
 const force=event==='turn'?.88:event==='entry'?.46:.65
 const scale=kind==='container'?force:force*.54
 collisions.cargoSpray(px,spectrum.height(px,pz),pz,{x:nx*2,z:nz*2},scale)
 if(!muted)mixSound?.flood?.(kind,event,loadPan(px,pz))
},beamAt)
const meteo=weatherPlot(U)
const plotChart=seaChart($('seaChart'),recovery,meteo),contacts=[]
const cargoPrompt=$('collect'),markerPoint=new V()
// Cache the radio footprint so a moving loot label never forces a layout read per frame.
const radioPanel=$('radio'),skills=$('skillsPanel'),dispatch=$('oswoDispatch')
let radioBounds,briefingBounds
function measureRadio(){
 radioBounds=radioPanel.getBoundingClientRect()
 dispatch.style.setProperty('--radio-bottom',Math.ceil(radioBounds.bottom+12)+'px')
 briefingBounds=dispatch.getBoundingClientRect()
 // Keep the radio anchored at the left edge, including on wide screens.
 // Hide it only if the open parchment would cover part of the controls.
 radioPanel.toggleAttribute('data-obscured',skills.open&&radioBounds.right+12>skills.getBoundingClientRect().left)
}
const radioSize=new ResizeObserver(measureRadio)
radioSize.observe(radioPanel)
radioSize.observe(skills)
radioSize.observe($('frameMeter'))
radioSize.observe(dispatch)
addEventListener('resize',measureRadio)
function followCargo(){
 const object=recovery.marker
 if(!object)return
 // Stay over the circle centre as the load rolls. Its position already includes draft.
 object.getWorldPosition(markerPoint)
 if(object.geometry){
  const geometry=object.geometry
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  markerPoint.y+=geometry.boundingBox.max.y*object.scale.y*.9
 }else markerPoint.y+=3.5 // The wreck is a group with two drifting halves.
 markerPoint.applyMatrix4(camera.matrixWorldInverse)
 const behind=markerPoint.z>=-.01
 markerPoint.z=-max(.01,abs(markerPoint.z))
 markerPoint.applyMatrix4(camera.projectionMatrix)
 const w=innerWidth,h=innerHeight
 const x=(1+markerPoint.x)*w*.5,y=(1-markerPoint.y)*h*.5
 // Keep the callout reachable at the screen edge, clear of the helm and the dock.
 const width=192,height=48
 let left=clamp(x-width/2,14,w-width-14)
 const reserve=left<415&&recovery.radarRanges.length?min(245,h*.34):110
 const limit=h-reserve-height
 let top=clamp(y-height-21,68,limit)
 if(radioBounds?.height&&left<radioBounds.right+8&&top<radioBounds.bottom+8){
  if(radioBounds.bottom+8<=limit)top=radioBounds.bottom+8
  else if(radioBounds.right+width+22<=w)left=radioBounds.right+8
 }
 if(briefingBounds?.height&&left<briefingBounds.right+8&&top+height>briefingBounds.top-8&&top<briefingBounds.bottom+8){
  if(briefingBounds.bottom+8<=limit)top=briefingBounds.bottom+8
  else if(briefingBounds.right+width+22<=w)left=briefingBounds.right+8
 }
 const edge=behind||x<left||x>left+width||y<top+height+4||y>h
 cargoPrompt.style.transform='translate3d('+left.toFixed(1)+'px,'+top.toFixed(1)+'px,0)'
 cargoPrompt.classList.toggle('edge',edge)
 if(edge)cargoPrompt.style.setProperty('--bearing',Math.atan2(y-top-height/2,x-left-width/2)+'rad')
 else{
  // Only the label avoids the HUD. The end of the line stays on the load.
  cargoPrompt.style.setProperty('--pin',(x-left).toFixed(1)+'px')
  cargoPrompt.style.setProperty('--leader',(y-top-height).toFixed(1)+'px')
 }
}
const updateWake=wakeField(renderer,U),updateStorm=lightning(scene,U,Math.random,boom)
const present=optics(renderer,U.exposure)

const common=`
uniform float t,flash,vel,rest;
uniform sampler2D tex;
uniform vec3 ship;
varying vec3 p;
float n(vec2 a){return texture2D(tex,a/256.).x;}
float fb(vec2 q){return n(q)*.5+n(q*2.13)*.26+n(q*4.45)*.14+n(q*9.2)*.07+n(q*19.)*.03;}
uniform float storm,impact,rain;
${longSea}
${contactShader}
uniform vec3 strike;
uniform sampler2D foamMap;
${atmosphere}
${haze}
`
function mesh(g,m,parent=scene,x=0,y=0,z=0){let o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
function shader(g,v,f){return mesh(g,new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:common+v,fragmentShader:common+f}))}
const basic='void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'
U.meteorStart={value:new V()};U.meteorEnd={value:new V()};U.meteorAge={value:1}
const dome=shader(new T.SphereGeometry(7600,64,48),basic,meteorShader+'void main(){vec3 ray=normalize(p-cameraPosition);gl_FragColor=vec4(bankFog(sky(ray)+deepSky(ray)+meteor(ray),ray,1600.),1.);}')
const updateStars=winterSky(dome,U)
// Project a screen lattice onto the sea. Density follows the view, never the hull.
const seaGeo=new T.PlaneGeometry(2,2,928,620)
U.screenShape={value:new T.Vector2()}
U.blast={value:new V(0,0,-1)}
// Vector4 defaults to w=1, which otherwise paints a phantom ship at spawn.
U.patrol={value:new T.Vector4(0,0,0,0)}
U.patrolFade={value:0}
U.patrolRadius={value:340}
U.patrolLights={value:Array.from({length:12},()=>new T.Vector4(0,0,0,0))}
U.deckLights={value:Array.from({length:8},()=>new T.Vector4())}
U.lampColor={value:Array.from({length:8},()=>new T.Color())}
U.runningLights={value:Array.from({length:4},()=>new T.Vector4())}
U.railPlane={value:new T.Vector4()}

const updateSeaLight=seaLight(renderer,U,common)
const sea=shader(seaGeo,vertex,fragment)
sea.frustumCulled=false
const {sin,cos,abs,exp,max,min}=Math

let heave=0,roll=0,pitch=0,vy=0,vr=0,vp=0
let strikeAge=99,strikeSide=0
const responseToSea=seaResponse()
function afloat(dt,yaw){
 const sample=(u,w)=>spectrum.height(x+u*cos(yaw)+w*sin(yaw),-d+w*cos(yaw)-u*sin(yaw))
 responseToSea.measure(sample,dt,heave,pitch,v)
 const {port,starboard,entry:slam}=responseToSea
 const portLift=displacement(x-2.65*cos(yaw),-d+2.65*sin(yaw))
 const starLift=displacement(x+2.65*cos(yaw),-d-2.65*sin(yaw))
 const surge=Math.min(1,.75*(starLift+portLift))
 const hit=dt>0?serpent.contact(x,-d,yaw,heave,roll,pitch):null
 strikeAge+=dt
 if(hit){
  strikeAge=0;strikeSide=hit.side
  vr+=hit.side*3.65*hit.force
  vy+=3.65*hit.force
  vp-=hit.station*.035
  if(!dropped||anchorAge<descent)driftSpeed-=hit.side*3.1*hit.force
  if(!muted)mixSound?.hullStrike?.(hit.side*cos(az))
  const hx=x+hit.station*sin(yaw),hz=-d+hit.station*cos(yaw)
  const surface=sample(hit.side*2.95,hit.station)
  collisions.strike(hx,surface,hz,yaw,hit.side,hit.station)
 }
 const wakeRoll=surge*.13*sin((passage.value.w-4.2)*3.9)*cos(passage.value.z-yaw)
 const underway=T.MathUtils.smoothstep(abs(v),1,13),rough=U.storm.value
 const level=(responseToSea.level+.2*(portLift+starLift)-.21+.24*surge*sin(passage.value.w*5.2)+slam*.18)*(1-pull.lift)+pull.sink
 const list=responseToSea.list*(1.02+.32*rough+.13*underway)+(starLift-portLift)/6.3
  -dx*.047*v/cruise+.033*swing+wakeRoll+.022*slam*clamp(starboard-port,-1,1)
 const trim=responseToSea.trim*(1+.13*rough+.1*underway)+.003*acceleration-.024*braking
  +.00011*v*v+.08*surge*sin(3.25*passage.value.w)+.022*slam
 const recoveryRoll=min(1,abs(swing))
 const damping=max(2.1,4.4-.95*rough-.52*underway-1.8*surge-2.15*exp(-strikeAge*.92)-2.4*recoveryRoll)
 // Keep the mass and damping stable when a frame spans several sea samples.
 const steps=max(1,Math.ceil(dt*60)),step=dt/steps
 for(let i=0;i<steps;i++){
  vy+=((level-heave)*13.4-vy*4.95)*step
  vr+=((clamp(list+pull.list,-.48,.48)-roll)*12.7-vr*damping)*step
  vp+=((clamp(trim,-.205,.22)*(1-pull.lift)+pull.trim-pitch)*12.6-vp*(4.2-.64*underway-1.24*recoveryRoll))*step
  heave+=vy*step;roll+=vr*step;pitch+=vp*step
 }
 boat.position.set(x,heave,-d);boat.rotation.set(pitch,yaw,roll,'YXZ')
 deployChain(dt,dropped,anchorAge,descent,entry,anchorEntry)
 trackHull(x,-d,yaw,roll,pitch,heave,dt,v*pull.way)
 const draft=heave+.21+pitch*20.5
 U.loading.value.lerp(new T.Vector2(min(1,max(0,.23+port-draft+roll*1.75-vy*.12)),min(1,max(0,.23+starboard-draft-roll*1.75-vy*.12))),1-exp(-dt*10))
 return max(0,(port+starboard)*.5-draft)
}

scene.fog=new T.FogExp2(0xa3bfd1,.005)
let light=new T.DirectionalLight(0xfff6e5,2.1);light.position.set(-50,70,-20);const fill=new T.HemisphereLight(0xe3efff,0x4a6379,1)
scene.add(light,fill)
const stormWhite=new T.Color(0xd7e6ff)
const boat=new T.Group();scene.add(boat)
boat.name='OSWO MARINER'
let mats={},mat=c=>mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.43,metalness:.37})
const iron=0x192935,steel=0x45555e
let box=(x,y,z,w,h,d,c,parent=boat)=>mesh(new T.BoxGeometry(w,h,d),c.isMaterial?c:mat(c),parent,x,y,z)
function rod(a,b,r,c,parent=boat){let A=new V(...a),B=new V(...b),o=mesh(new T.CylinderGeometry(r,r,A.distanceTo(B),r>.12?32:10),mat(c),parent);o.position.lerpVectors(A,B,.5);o.quaternion.setFromUnitVectors(new V(0,1,0),B.sub(A).normalize());return o}
let outline=[...ribs,...ribs.slice().reverse().map(p=>new V(-p.x,p.y,p.z))]
function shell(y,scale){return outline.map(p=>sectionPoint(p,y,scale))}
// Keep a lightweight physical hull for the water solver and salvage distances.
const deck=shell(2.36,1)
const cabin=new T.MeshStandardMaterial({color:0x11212a,metalness:.42,roughness:.16,emissive:0xffc384})
const shipPower={value:1}
// Gradient of sky reflected in wet glass. Interior light filters through slats.
cabin.onBeforeCompile=shader=>{
  shader.uniforms.lightMix=U.lightMix
  shader.vertexShader='varying vec2 glassUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat side=step(.9,abs(normal.x));float u=mix((position.x+1.15)/.61,(position.z-1.651)/1.15,side);glassUV=vec2(fract(u+.5),clamp((position.y-3.7)/.56,0.,1.));')
  shader.fragmentShader='uniform vec3 lightMix;varying vec2 glassUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   float paneEdge=min(min(glassUV.x,1.-glassUV.x),min(glassUV.y,1.-glassUV.y));
   float shade=smoothstep(.08,.42,glassUV.y)*(1.-smoothstep(.82,1.,glassUV.y));
   float blinds=.24+.76*smoothstep(.14,.29,fract(6.*glassUV.y));
   outgoingLight-=totalEmissiveRadiance*(1.-shade*blinds*smoothstep(.0,.26,paneEdge));
   outgoingLight+=vec3(.043,.074,.102)*dot(lightMix,vec3(1.,.47,.055))*(.22+.76*exp(-abs(ray.y+.28)*5.));
   float brow=smoothstep(.92,.99,glassUV.y);
   float cabinShade=.31+.57*smoothstep(.32,.82,glassUV.y);
   outgoingLight*=cabinShade*(.27+.73*smoothstep(.0,.062,paneEdge))*(1.-.53*brow);
   float dash=exp(-abs(glassUV.y-.23-.08*ray.y)*34.);
   outgoingLight+=vec3(.024,.023,.019)*dash*lightMix.x;
   outgoingLight+=vec3(.07,.086,.091)*lightMix.x*exp(-abs(ray.y-.051)*12.)*(1.-brow);
   #include <opaque_fragment>
  `)
 }
renderer.shadowMap.enabled=true
renderer.shadowMap.autoUpdate=false
renderer.shadowMap.type=T.PCFShadowMap
light.castShadow=true;light.shadow.mapSize.set(2048,2048)
Object.assign(light.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:1,far:140})
light.shadow.camera.updateProjectionMatrix()
light.shadow.normalBias=.035;light.shadow.bias=-.00031
scene.add(light.target)
mat(iron).metalness=.42
mat(steel).metalness=.76;mat(steel).roughness=.245
mat(iron).onBeforeCompile=mat(steel).onBeforeCompile=wetPaint
function wetPaint(sh){
sh.uniforms.blast=U.blast
sh.uniforms.hullNormal=U.hullNormal;sh.uniforms.grain=U.tex;sh.uniforms.wetness=U.rain
sh.uniforms.frontDir=U.frontDir;sh.uniforms.frontLight=U.frontLight
Object.assign(sh.uniforms,gripShadows)
sh.uniforms.seaTime=U.t;sh.uniforms.twilight=U.lightMix;sh.uniforms.shipVoltage=shipPower
Object.assign(sh.uniforms,{waterField:U.heightField,waterOrigin:U.fieldOrigin,deckLights:U.deckLights,lampColor:U.lampColor,nav:U.runningLights})
sh.vertexShader='varying vec3 local,localFace,steelPoint;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocal=position;localFace=normal;steelPoint=(modelMatrix*vec4(position,1.)).xyz;')
sh.fragmentShader=`
uniform mat3 hullNormal;
uniform vec3 blast;
varying vec3 local,localFace,steelPoint;
uniform vec3 twilight,lampColor[8];
uniform float seaTime,wetness,shipVoltage,frontLight;
uniform vec3 frontDir;
uniform sampler2D grain,waterField;
uniform vec2 waterOrigin;
uniform vec4 deckLights[8],nav[4];
uniform int gripCount;
uniform vec4 gripPoints[${gripShadows.gripPoints.value.length}];
float alongside(vec2 pos){
 vec2 rg=texture2D(waterField,(pos-waterOrigin)/320.+.5).rg;
 return (dot(rg,vec2(1.,1./255.))-.5)*24.;
}
`+sh.fragmentShader.replace('#include <color_fragment>',`
#include <color_fragment>
vec3 face=abs(normalize(localFace));
// Continuous projection across hull facets and bevels, even at grazing angles.
vec3 weight=pow(face,vec3(6.));
weight/=max(.001,dot(weight,vec3(1.)));
vec2 st=weight.x*local.zy+weight.y*local.xz+weight.z*local.xy;
float runoff=texture2D(grain,st*vec2(.021,.0013)).x;
float rust=mix(texture2D(grain,st*vec2(.087,.0045)).x,runoff,.57);
float grit=texture2D(grain,st*.235).y;
float streak=texture2D(grain,st*vec2(.32,.012)).z;
float side=(1.-smoothstep(2.28,2.52,local.y))*(1.-face.y);
float paint=side*smoothstep(.16,.32,metalness);
float waterGap=steelPoint.y-alongside(steelPoint.xz);
float film=1.-smoothstep(.04,1.32,waterGap+.29*(rust-.5));
float battered=texture2D(grain,st*vec2(.003,.021)).x;
diffuseColor.rgb*=1.+side*(battered-.34)*.46;
float scar=texture2D(grain,st*vec2(.006,.023)).g;
float flake=smoothstep(.59,.74,.51*rust+.29*grit+.20*scar);
float seam=abs(fract(st.x*.336)-.5);
float rim=(1.-smoothstep(.001,.008+fwidth(seam),abs(seam-.013)))*side;
diffuseColor.rgb*=.83+.29*scar+.24*rim;
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.056,.019),flake*(.012+.32*side));
diffuseColor.rgb*=1.-.36*smoothstep(.46,.79,runoff)*exp(-abs(local.y-1.81)*1.7)*side;
float damp=max(film*paint,wetness*(.45+.42*face.y)*(.65+.35*scar));
float joint=abs(fract(local.y*1.15+.08)-.5);
float abrasion=side*smoothstep(.6,.78,.62*scar+.38*grit);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.175,.14),abrasion*.32);
diffuseColor.rgb*=1.+.14*side*(1.-smoothstep(.01,.055,joint));
float washMarks=texture2D(grain,st*vec2(.067,.0028)+vec2(.53,seaTime*.00094)).r;
float runoffLine=smoothstep(.55,.89,washMarks)*wetness*side;
damp=max(damp,runoffLine);
float stain=smoothstep(.47,.84,rust*.72+streak*.28);
float weld=1.-smoothstep(.004,.016,abs(fract(st.x*.336)-.5));
diffuseColor.rgb*=.935+.13*grit-.123*stain-.091*runoffLine;
diffuseColor.rgb*=1.-.31*damp-.14*weld*side;
float plate=fract(local.y*1.15+.08);
diffuseColor.rgb*=1.-.21*side*(1.-smoothstep(.003,.026,plate));
diffuseColor.rgb+=vec3(.056,.016,.004)*stain*(.09+.91*side)*(.25+grit)*smoothstep(.23,.81,texture2D(grain,st*vec2(.014,.019)).x);
diffuseColor.rgb*=1.-.24*smoothstep(.75,.97,streak)*side;
// Shelter under bridge overhangs, strakes and fittings.
float cabinWall=smoothstep(.9,1.18,local.z)*(1.-smoothstep(6.99,7.23,local.z))*(1.-face.y);
float cavity=exp(-abs(local.y-4.91)*4.)+.72*exp(-abs(local.y-7.18)*6.);
diffuseColor.rgb*=1.-.46*cavity*cabinWall;
float rub=exp(-abs(local.y-1.84)*6.);
float oxide=side*stain*(.22+rub*.64+.18*runoffLine);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.125,.039,.009),oxide);
diffuseColor.rgb*=1.-.27*side*rub;
float mineral=side*exp(-abs(local.y-.36-.11*battered)*3.)*(.3+.7*scar);
diffuseColor.rgb+=mineral*vec3(.012,.018,.019);
diffuseColor.rgb*=1.-.22*smoothstep(4.48,4.88,local.y)*(1.-step(4.91,local.y));
// The Blender hull supplies its own paint, boot stripe and load lines.
`).replace('#include <roughnessmap_fragment>',`

#include <roughnessmap_fragment>
// The sides are marine enamel. Only exposed steel at chips and seams
// inherits the high metalness of the fittings sharing the same material.
float enamel=paint*(1.-.53*abrasion-.28*rim);
diffuseColor.rgb*=1.-enamel*(.09+.19*twilight.x);
roughnessFactor=mix(roughnessFactor,.63,enamel);
roughnessFactor=clamp(roughnessFactor-.115*damp+.096*(grit-.5)+.12*stain+.13*flake-.06*rim-.045*runoffLine
  -.17*frontLight*damp*(.47+.53*enamel),.21,.94);
// On horizontal steel the rain film supplies the sharp layer separately.
roughnessFactor=max(roughnessFactor,frontLight*face.y*(.42+.08*grit));
`).replace('#include <metalnessmap_fragment>',`
#include <metalnessmap_fragment>
metalnessFactor=mix(metalnessFactor,.075,enamel);
`).replace('#include <normal_fragment_maps>',`
#include <normal_fragment_maps>
vec3 dents=vec3(.046*(streak-.5)+.038*rim,.029*(plate-.5)*side+.018*(grit-.5),.024*(rust-.5));
normal=normalize(normal+hullNormal*dents);
`).replace('#include <opaque_fragment>',`
vec3 reflectionDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
float grazing=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
float glint=exp(-abs(reflectionDir.y-.12)*6.)*(1.-roughnessFactor);
outgoingLight+=(twilight.x*vec3(.115,.14,.175)+twilight.y*vec3(.096,.077,.074)+twilight.z*vec3(.011,.022,.035))*side*glint*(.068+.38*grazing+.10*damp);
// A thin water film catches the bright part of the cloud ceiling on
// sloped steel and railings. Keep the vertical sides dark below the rim.
float coat=frontLight*damp*(1.-.51*flake-.34*stain);
float cloudLight=pow(max(0.,dot(reflectionDir,frontDir)),19.);
float facingSky=smoothstep(-.14,.22,reflectionDir.y);
outgoingLight*=1.-.31*coat;
outgoingLight+=vec3(.73,.85,.96)*coat*(.036+.37*grazing)*(.15+cloudLight*1.5)
              *facingSky*(1.-roughnessFactor);
// A wet hull sees the sea below the horizon. Trace the reflected direction
// towards the near water and use its slope to break up each bounced light.
if(paint>.05){
 vec3 outside=inverseTransformDirection(normal,viewMatrix);
 vec2 across=normalize(outside.xz+vec2(.0001));
 float distanceToWater=clamp(max(0.,waterGap)/max(.18,-reflectionDir.y),.4,6.);
 vec2 hit=steelPoint.xz+(reflectionDir.xz*.72+across*.28)*distanceToWater;
 float h=alongside(hit);
 vec2 slope=vec2(h-alongside(hit+vec2(.68,0.)),h-alongside(hit+vec2(0.,.68)))/.68;
 vec3 N=normalize(vec3(slope.x+.082*(grit-.5),1.,slope.y+.08*(scar-.5)));
 vec3 returnRay=reflect(reflectionDir,N);
 float wetCoat=clamp(.09+.27*damp+.18*grazing-.12*flake,.045,.52);
 wetCoat*=1.-.38*stain-.24*abrasion;
 float seaFace=1.-smoothstep(-.41,.16,reflectionDir.y);
 vec3 sky=twilight.x*vec3(.041,.092,.132)+twilight.y*vec3(.064,.053,.055)+twilight.z*vec3(.005,.016,.031);
 vec3 bounced=sky*(.27+.81*max(0.,returnRay.y));
 float glimmer=pow(max(0.,dot(returnRay,frontDir)),32.);
 bounced+=vec3(.48,.65,.79)*glimmer*frontLight*(.46+.62*grazing);
 for(int i=0;i<8;i++){
  vec3 d=deckLights[i].xyz-vec3(hit.x,h,hit.y);
  float r2=dot(d,d);
  if(r2>221.||dot(d.xz,across)<-distanceToWater-1.58)continue;
  float cosine=max(0.,dot(returnRay,normalize(d)));
  float shimmer=pow(cosine,12.)*.34+pow(cosine,51.)*1.13;
  float scatter=.028+.084*smoothstep(-.24,.38,dot(N.xz,across)+.32*(scar-.5));
  bounced+=lampColor[i]*deckLights[i].w*(scatter+shimmer)*(1.-smoothstep(69.,221.,r2))/(r2+4.);
 }
 // Grazing spill from lamps on outriggers, including the two sidelights.
 vec3 spill=vec3(0.);
 for(int i=0;i<4;i++){
  vec3 d=nav[i].xyz-steelPoint;
  vec3 tint=i==0?vec3(.77,.88,1.):i==1?vec3(1.,.65,.32):i==2?vec3(1.,.013,.005):vec3(.01,.91,.33);
  float front=smoothstep(-2.4,-.1,dot(d.xz,across));
  spill+=tint*front*nav[i].w*pow(max(0.,dot(reflectionDir,normalize(d))),10.)/(3.+dot(d,d));
 }
 vec3 reflection=wetCoat*(bounced*(.18+.74*seaFace+.23*grazing)*(1.-.63*twilight.x)+spill);
 outgoingLight+=paint*reflection/(1.+reflection*5.);
}
if(blast.z>=${ignitionDelay}){
 float burn=blast.z-${ignitionDelay};
 // Scorch the plating in hull space so the mark follows roll and pitch.
 vec3 delta=vec3(0.,4.65,-6.)-local;
 float charRadius=length(delta*vec3(1.,1.35,.84))+1.6*(scar-.5)+.82*(grit-.5);
 outgoingLight*=1.-.81*(1.-smoothstep(2.2,5.48,charRadius))*smoothstep(.07,.51,burn);
 float strength=exp(-burn*5.)*11.+(1.-smoothstep(1.,3.55,burn))*(1.48+.35*sin(burn*23.)+.24*sin(burn*39.));
 float spill=.24+.76*max(0.,dot(normalize(localFace),normalize(delta)));
 outgoingLight+=vec3(1.,.29,.04)*strength*spill*(diffuseColor.rgb+.15)/(1.+.037*dot(delta,delta));
}
// Local spill from the two shielded service lights on fixed steelwork.
// Using ship coordinates avoids two extra scene-wide light evaluations.
if(local.z < -16. || local.y>5.9){
 bool fore=local.z < -16.;
 vec3 delta=(fore?vec3(0.,5.485,-22.47):vec3(0.,8.81,4.04))-local;
 float d2=dot(delta,delta);
 vec3 toLamp=delta*inversesqrt(.01+d2);
 vec3 tint=fore?vec3(1.,.74,.46):vec3(.56,.76,1.);
 float beam=smoothstep(-.28,.57,toLamp.y+.24*toLamp.z)*(1.-smoothstep(7.,25.,d2));
 float facing=max(0.,dot(normalize(localFace),toLamp));
 float spec=pow(max(0.,dot(normal,normalize(hullNormal*toLamp+normalize(vViewPosition)))),28.);
 outgoingLight+=tint*(diffuseColor.rgb*(.14+facing)+.21*spec)*beam*shipVoltage*
                 (twilight.y*.8+twilight.z)*(fore?6.4:4.1)/(1.+d2);
}
// Shielded port and starboard lanterns spill onto the adjacent bridge rail.
if(local.y>5.3&&local.y<7.72&&abs(local.x)>1.8&&abs(local.z-2.15)<1.65){
 vec4 sideLamp=local.x<0.?nav[2]:nav[3];
 vec3 delta=sideLamp.xyz-steelPoint;
 float facing=max(0.,dot(normal,mat3(viewMatrix)*delta*inversesqrt(.006+dot(delta,delta))));
 vec3 tint=local.x<0.?vec3(1.,.016,.004):vec3(.005,1.,.191);
 float falloff=1.-smoothstep(.0,2.55,dot(delta,delta));
 outgoingLight+=tint*sideLamp.w*falloff*(.019+.16*facing)*(.22+diffuseColor.rgb);
}
// Follow each loaded wrist in ship space, even on the unlit side.
if(gripCount>0){
 float occlusion=0.;
 for(int i=0;i<gripCount;i++){
  vec4 pad=gripPoints[i];
  vec3 delta=local-pad.xyz;
  float d2=dot(delta,delta);
  float r=pad.w+.14;
  float edge=r+.95;
  occlusion=max(occlusion,(1.-smoothstep(.65*r*r,edge*edge,d2))*smoothstep(0.,.6,pad.w));
 }
 outgoingLight*=1.-.59*occlusion;
}
// Roll off the brightest wet reflections without clipping the panel seams.
float peak=max(max(outgoingLight.r,outgoingLight.g),outgoingLight.b);
outgoingLight/=1.+frontLight*max(0.,peak-.32)*1.74;
#include <opaque_fragment>
`)
}

// Test the actual waterline against the salvage circle, including the tapered bow.
const waterlineEdges=shell(0,.92).map(p=>new T.Vector2(p.x,extend(p.z)))
// Width of the actual waterline at a cargo contact station.
function beamAt(z){
 const end=(waterlineEdges.length>>1)-1
 if(z<waterlineEdges[0].y||z>waterlineEdges[end].y)return -Infinity
 let lo=0,hi=end
 while(hi-lo>1){
  const mid=(lo+hi)>>1
  if(waterlineEdges[mid].y<z)lo=mid
  else hi=mid
 }
 const a=waterlineEdges[lo],b=waterlineEdges[hi]
 return a.x+(b.x-a.x)*(z-a.y)/(b.y-a.y)
}
// Project the hull and the drifting wreck onto their longitudinal and beam axes.
function deflectWreck(rx,rz,c,s,a,b){
 const cs=cos(yaw),sn=sin(yaw)
 let depth=Infinity,nx=0,nz=0
 for(const [ux,uz] of [[c,-s],[s,c],[cs,-sn],[sn,cs]]){
  const along=ux*cs-uz*sn,across=ux*sn+uz*cs
  let lo=Infinity,hi=-Infinity
  for(const p of waterlineEdges){
   const projection=p.x*along+p.y*across
   lo=min(lo,projection);hi=max(hi,projection)
  }
  const center=rx*ux+rz*uz,half=a*abs(ux*c-uz*s)+(b+1)*abs(ux*s+uz*c)
  const left=hi-center+half,right=center+half-lo
  if(min(left,right)<=0)return
  if(min(left,right)<depth){
   depth=min(left,right)
   const sign=left<right?-1:1
   nx=ux*sign;nz=uz*sign
  }
 }
 x+=depth*nx;d-=depth*nz
 if(v*(sn*nx+cs*nz)>0)v*=.87
}
function distanceToHull(side,aft){
 let nearest=Infinity
 for(let i=0;i<waterlineEdges.length;i++){
  const p=waterlineEdges[i],q=waterlineEdges[(i+1)%waterlineEdges.length]
  const dx=q.x-p.x,dz=q.y-p.y,sx=side-p.x,sz=aft-p.y
  const u=clamp((sx*dx+sz*dz)/(dx*dx+dz*dz||1),0,1)
  nearest=min(nearest,(sx-u*dx)**2+(sz-u*dz)**2)
 }
 return Math.sqrt(nearest)
}
const collisions=hullImpacts(scene,U,bowSpray(scene,U))
const trackHull=waterline(U,shell,rings,extend,spectrum,collisions)
function batchRigging(parts){
 const groups=new Map()
 for(const o of parts){
  const m=o.material
  if(!groups.has(m))groups.set(m,[])
  o.updateMatrix()
  groups.get(m).push((o.geometry.index?o.geometry.toNonIndexed():o.geometry).applyMatrix4(o.matrix))
 }
 boat.remove(...parts)
 for(const [m,geometries] of groups){
  const batch=mesh(mergeGeometries(geometries),m,boat)
  batch.castShadow=batch.receiveShadow=true
 }
}
rigStays(boat,mat(steel),mat(iron))
const vessel=mariner(boat,scene,U,shipPower,wetPaint,cabin)
const pilot=bridgeView(boat,vessel,U,meteo,event=>{if(!muted||event==='stop')bridgeSound?.cup(event)})
const cabinVisuals=climateView(pilot.room)
const {wipeGlass}=vessel
const fixtureStart=boat.children.length
const {bulbs,lantern}=lanterns(boat,mesh,mat,rod,steel,iron)
const runningBulbs=[lantern(0,12.227,4.04,.114),lantern(0,5.485,-22.47,.091,-1,0xffda9f)]
lantern(0,8.81,4.04,.099,-1,0xbadcff)
const updateFloods=worklights(boat,U,lantern,box,rod,steel,iron)
function serviceLight(x,y,z,circuit,color,power,reach,decay=1.8){
 const lamp=new T.PointLight(color,power,reach,decay)
 lamp.position.set(x,y,z);lamp.userData.circuit=circuit;boat.add(lamp)
}
for(let k of [-1,1]){
 runningBulbs.push(lantern(k*2.335,7.336,2.15,.114,-1,k<0?0xff1809:0x0dff80,false,k))
 serviceLight(k*.811,4.28,.52,0,0xffc283,7.1,8,1.75)
 serviceLight(k*1.76,6.52,-14.53,1,0xc3dcff,12.4,11,1.75)
 serviceLight(k*2.78,4.22,5.53,2,0xffba78,6.2,6)
 serviceLight(k*1.31,4.28,7.61,3,0xffd299,7.2,7,2)
}
// Keep independently powered glass, moving blades and volumes out of the metal batches.
batchRigging(boat.children.slice(fixtureStart).filter(o=>o.material===mat(iron)||o.material===mat(steel)))

const deployChain=chain(boat)
const updateLine=cargoLine(scene,boat,vessel.crane)
const stowage=deckCargo(scene,boat,spectrum,U,recovery,collisions,vessel.hatches)
recovery.onOperate(()=>{if(!ac)$('sound').click()})
recovery.onPickup(haul=>{stowage.receive(haul);if(!muted&&!paused)mixSound?.pickup()})
recovery.onHold(open=>{
 if(!ac&&open)$('sound').click()
 if(muted||!mixSound)return
 if(ac.state==='suspended')ac.resume()
 mixSound.hold(open,Number($('vol-deck').value)/100)
})
recovery.onDiscard(batch=>{
 if(!ac)$('sound').click()
 let delay=0
 for(const [item,count] of batch){
  stowage.throwLoad(item,count,v,driftSpeed,az,vy,delay)
  delay+=Math.min(count,4)*.43
 }
 if(!muted)mixSound?.unload?.()
})
const deckState=deckWeather(boat,deck,extend,U,common,spectrum)
const drain=scuppers(boat,U,deckState.washFlow)
let drainLevel=0
const emitSmoke=funnels(scene,boat,U)
const engine=machinery(boat,bulbs)
const droplets=lensWeather(renderer,U)
const snow=flurries(scene,U,rand)
const serpent=encounter($('crewLine'))
const pull=undertow(scene,U,$('undertow'))
const rival=warship(scene,spectrum,breachSpray,U)
const drawDial=displayDial($('undertow'),pull.dial,(cue,step)=>{
 if(!paused&&!muted)mixSound?.escapeCue(cue,step)
})
function strikeDial(){
 if(!pull.struggling||paused)return
 pull.dial.press()
 drawDial()
}
// Judge the downstroke, especially on the two fast final targets.
$('breakDial').onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary)return
 e.preventDefault()
 strikeDial()
}
$('breakDial').onclick=e=>{if(!e.detail)strikeDial()}
const radio=receiver(prepare=>{
 if(paused)return false
 // Unlock audio within the input gesture, keeping the current mute state.
 if(prepare){if(!ac||ac.state==='suspended')audio();return true}
 if(muted)$('sound').click()
 else if(ac?.state==='suspended')ac.resume()
 return true
})
let ac,master,playThunder,mixSound,sonar,bridgeSound,muted=true
let menuBus,paperBuffer,paperSound,paperGain,logEvent=0
// A short page sweep followed by the softer, lower sound of the cover landing.
function closePage(original){
 const rate=original.sampleRate
 const result=ac.createBuffer(original.numberOfChannels,Math.ceil(.51*rate),rate)
 for(let ch=0;ch<result.numberOfChannels;ch++){
  const src=original.getChannelData(ch),dst=result.getChannelData(ch)
  let low=0
  for(let i=0;i<dst.length;i++){
   const t=i/rate
   const sweep=src[Math.floor((.195+t*1.34)*rate)]||0
   const cover=t>.078?src[Math.floor((.085+(t-.078)*.69)*rate)]||0:0
   low+=.055*(cover-low)
   dst[i]=(sweep*.95*Math.max(0,1-4*t)+(.34*cover+1.32*low)*Math.min(1,Math.max(0,(t-.078)*65)))*Math.min(1,t*110,Math.max(0,(.51-t)*4))
  }
 }
 return result
}
function playLog(open,level=1,turn=false){
 const event=++logEvent
 if(!ac&&open)$('sound').click()
 if(muted)return
 if(ac.state==='suspended')ac.resume()
 paperBuffer.then(pages=>{
  if(!pages||muted||event!==logEvent)return
  const now=ac.currentTime
  if(paperSound){
   paperGain.gain.cancelAndHoldAtTime?.(now)
   paperGain.gain.setTargetAtTime(0,now,.008)
   paperSound.stop(now+.04)
  }
  paperSound=ac.createBufferSource()
  paperSound.buffer=open?pages.open:pages.close
  menuBus.gain.value=5.2*Number($('vol-crew').value)/100
  paperGain=ac.createGain()
  paperGain.gain.value=level
  if(turn){
   // Use one short sheet rustle, omitting the thump of the whole folder.
   const duration=.29
   paperSound.playbackRate.value=1.09+.11*Math.random()
   paperGain.gain.setValueAtTime(0,now)
   paperGain.gain.linearRampToValueAtTime(level,now+.014)
   paperGain.gain.setTargetAtTime(0,now+duration-.11,.031)
  }
  paperSound.connect(paperGain).connect(menuBus)
  if(turn)paperSound.start(now,.15+.048*Math.random(),.35)
  else paperSound.start()
 })
}
const channel=volumePanel($('volumes'),()=>{if(!ac)$('sound').click()})
function audio(){
if(!ac){
 ac=new AudioContext()
 master=ac.createGain();master.gain.value=0
 const limiter=ac.createDynamicsCompressor()
 limiter.threshold.value=-13;limiter.ratio.value=5;limiter.attack.value=.004
 limiter.connect(ac.destination)
 const output=channel('all',limiter)
 master.connect(output)
 // Menu foley bypasses the simulation pause fade, but still uses the main volume.
 menuBus=ac.createGain();menuBus.connect(output)
 paperBuffer=ac.decodeAudioData(parchment.slice().buffer).then(open=>({open,close:closePage(open)})).catch(()=>null)
 const effects=channel('effects',master),crew=channel('crew',master)
 const radioBus=channel('radio',master),bed=radio.connect(ac,master,radioBus)
 const music=channel('music',master)
 const surroundings=serpent.connect(ac,effects,bed,crew)
 const surface=pull.connect(ac,effects,crew,surroundings,music)
 const speechBed=ac.createGain();speechBed.connect(surface)
 briefing.connect(ac,radioBus,speechBed,crew)
 const environment=ac.createGain();environment.connect(speechBed)
 const hullHits=ac.createGain();hullHits.connect(effects)
 rival.connect(ac,effects,crew,radioBus,music,environment,hullHits)
 const duck=ac.createGain();duck.connect(environment)
 discovery.connect(ac,crew,duck)
 sonar=sounder(ac,channel('sonar',duck))
 const deckBus=channel('deck',duck)
 bridgeSound=cabinAudio(ac,{crew,deck:deckBus,sea:channel('sea',duck),storm:channel('storm',duck),
  motor:channel('motor',duck),thunder:channel('thunder',duck)},vessel.drive)
 const env=bridgeSound.exterior
 playThunder=thunderPlayer(ac,env.thunder)
 mixSound=soundscape(ac,env.sea,hullHits,
  {motor:env.motor,deck:env.deck,storm:env.storm,menu:output})
 const clips={}
 for(const [key,data] of [['hold',winding],['done',unlocked]]){
  ac.decodeAudioData(data.slice().buffer).then(b=>{clips[key]=b}).catch(()=>console.warn('Upgrade audio unavailable.'))
 }
 let ratchet
 recovery.onSkillSound((event,duration)=>{
  const now=ac.currentTime
  if(ratchet){
   ratchet.level.gain.setTargetAtTime(0,now,.008)
   ratchet.source.stop(now+.045)
   ratchet=null
  }
  if(!clips[event]||muted||paused)return
  const source=ac.createBufferSource(),level=ac.createGain()
  source.buffer=clips[event]
  source.connect(level).connect(deckBus)
  level.gain.value=event==='hold'?.56:.7
  if(event==='hold'){
   ratchet={source,level}
   source.loop=true
   source.playbackRate.setValueAtTime(.81,now)
   source.playbackRate.linearRampToValueAtTime(1.23,now+duration)
  }
  source.start(now)
 })
}
ac.resume();master.gain.setTargetAtTime(muted||paused?0:.42,ac.currentTime,.028)
$('waves').setAttribute('d',muted?'M17 9l5 6m0-6-5 6':'M16 9q3 3 0 6m3-9q6 6 0 12')}
function boom(distance,pan,kind,rollTime){
 if(playThunder&&!muted&&!paused)playThunder(distance,pan,kind,rollTime)
}

const updateFront=fronts(U,scene)
const advanceTime=cycle(scene,light,fill,boat,U)
let acceleration=0,driftSpeed=0,helm=0
let x=0,d=0,v=1.55,dx=0,t=0,yaw=0,keys={},last=performance.now()
const nearZoom=deckTest?12:23
let aboard=false
let angle=-1.83,tilt=.075,radius=44,auto=true,paused=false,miles=0
let az=angle,el=tilt,zoom=radius
let entry=0,descent=1,veer=1,waterHit=-10
const entryVelocity=new V()
function anchorEntry(point){
 const sea=spectrum.height(point.x,point.z)
 if(point.y>sea)return false
 waterHit=anchorAge
 entryVelocity.set(-v*sin(yaw),0,-v*cos(yaw))
 collisions.cargoSpray(point.x,sea,point.z,entryVelocity,.68+.43*abs(entry)/cruise)
 return true
}
let dropped=false,braking=0,swing=0,lockSpeed=null,anchorAge=0,anchorSway=0
const throttle=$('throttle'),anchor=$('anchor'),lever=anchor.querySelector('span')
const ignition=$('ignition')
const apButton=$('autopilot'),apHint=apButton.querySelector('span')
let autopilot=null
const cutEngine=$('cutEngine')
const motor=starter()
const thermal=overload(motor,recovery.has)
const boost=$('boost'),helmUI=$('helm'),repair=$('repair'),heat=$('heat')
let boostHeld=false,bypassLatch=false,boosting=false
function releaseBypass(){
 if(!boostHeld&&!keys.shift)bypassLatch=false
}
const releaseBoost=()=>{boostHeld=false;releaseBypass()}
boost.onpointerdown=e=>{
 if(paused||e.button!==0)return
 boost.setPointerCapture(e.pointerId);boostHeld=true
}
boost.onpointerup=boost.onpointercancel=boost.onlostpointercapture=releaseBoost
boost.oncontextmenu=e=>e.preventDefault()
addEventListener('pagehide',()=>{if(thermal.remaining)thermal.save()})
let running=motor.running,warningTime=0,wasWarning=false
function unsafeWatch(){
 return pull.active||radio.warning||warningTime>0||strikeAge<.8||motor.busy||motor.state==='broken'||recovery.hauling
}
function syncAutopilot(){
 const blocked=dropped||!running||unsafeWatch()
 const message=dropped?'V · Weigh anchor':!running&&!motor.busy?'Start engine':blocked?'Autopilot unavailable':
  autopilot?'Disengage autopilot':'Engage autopilot'
 const text=translate(message)+(blocked?'':' · O')
 if(apHint.textContent!==text)apHint.textContent=text
 if(apButton.ariaDisabled!==String(blocked))apButton.ariaDisabled=String(blocked)
 if(apButton.ariaPressed!==String(!!autopilot))apButton.ariaPressed=String(!!autopilot)
}
function engageAutopilot(){
 // Keep the selected course even when the ship is correcting a deviation
 // as the captain leaves the helm. The telegraph target is in m/s.
 autopilot??={course:yaw,speed:clamp(lockSpeed??v,-reverseKnots/1.94384,thermal.limits.cruise)}
 syncAutopilot()
}
function takeHelm(){
 autopilot=null
 pilot.wake(true)
 syncAutopilot()
}
function toggleAutopilot(){
 if(paused||pilot.rest.active||dropped||!running||unsafeWatch())return
 if(autopilot)takeHelm()
 else engageAutopilot()
 if(aboard){
  if(!ac)$('sound').click()
  if(!muted)bridgeSound?.click('autopilot')
  pilot.action('autopilot')
 }
 wakeUI()
}
apButton.onclick=toggleAutopilot
function ignitionUI(){
 running=motor.running
 const broken=motor.state==='broken'
 shipPower.value=motor.voltage
 throttle.disabled=dropped||!running
 boost.disabled=throttle.disabled
 boost.hidden=$('target').hidden=broken
 repair.hidden=!broken
 ignition.disabled=motor.busy||broken
 ignition.dataset.state=motor.state
 ignition.setAttribute('aria-busy',String(motor.busy))
 ignition.setAttribute('aria-pressed',String(running))
 const action=translate({running:'Stop engine',stopping:'Stopping…',off:'Start engine',broken:'Under repair',
  starting:'Starting…',cranking:'Starting…',failed:'Start failed · Retry'}[motor.state])
 ignition.title=motor.busy?action:action+' (E)'
 ignition.querySelector('span').textContent=broken?'':motor.busy?action:'E · '+action
}
ignitionUI()
cutEngine.onclick=()=>{if(running)ignition.click()}
ignition.onclick=()=>{
 if(paused||motor.busy||thermal.remaining)return
 takeHelm()
 const event=motor.toggle()
 warningTime=0;cutEngine.hidden=true
 lockSpeed=null;acceleration=0
 ignitionUI()
 if(!ac)$('sound').click()
 if(!muted)mixSound?.ignition?.(event)
 wakeUI()
}
throttle.oninput=()=>{takeHelm();lockSpeed=abs(+throttle.value)<.45?0:+throttle.value/1.94384;wakeUI()}
let anchorPressed=0,canExtend=false,brakeSeconds=0,impactScale=1
anchor.onpointerdown=e=>{if(!e.button)anchorPressed=e.timeStamp}
anchor.onclick=e=>{
 if(paused)return
 takeHelm()
 recovery.cancel()
 dropped=!dropped
 anchorAge=0;lockSpeed=0
 throttle.disabled=dropped||!running
 boost.disabled=throttle.disabled
 anchor.setAttribute('aria-pressed',String(dropped))
 anchor.dataset.phase=dropped?'falling':'up'
 anchor.style.setProperty('--fall',0)
 if(dropped){
  waterHit=-10
  entry=v
  // Lock the fitted gear per deployment. A short tap remains the quick stop.
  const emergency=recovery.has('crashStop'),quick=recovery.has('rapid')
  const longChain=recovery.has('chain')&&!(emergency&&abs(v)>cruise)
  const extended=longChain&&e.detail>0&&e.timeStamp-anchorPressed>=220
  canExtend=longChain&&!!keys.v
  descent=extended?dropSeconds(v)+.75:emergency?.35:quick?.7:dropSeconds(v)
  brakeSeconds=!extended&&emergency?.15:!extended&&quick?.2:recovery.has('brake')?.8:0
  impactScale=recovery.has('damper')?.6:1
  // Port fairlead. A hard turn can carry the stern across the line of pull.
  veer=Math.sign(entry||1)*(1-1.6*dx)-.07*driftSpeed
  veer=clamp(veer,-1,1)
 }
 braking=0;swing=0;acceleration=0
 if(!ac)$('sound').click()
 if(!muted)mixSound?.chain?.(dropped?'drop':'lift')
 else mixSound?.chain?.('stop')
 wakeUI()
}
if(typeof __SILENMARE_WEB__==='undefined'&&lootTest){
 angle=az=deckTest ? -1.28 : -.77
 tilt=el=deckTest ? .62 : .83
 radius=zoom=deckTest ? 14.8 : winchTest?66:82
 throttle.value=0
 v=0
 dropped=true
 anchorAge=4
 anchor.setAttribute('aria-pressed','true')
 anchor.dataset.phase='set'
 anchor.style.setProperty('--fall',1)
 throttle.disabled=boost.disabled=true
 const label=document.createElement('small')
 const testName=document.createTextNode('')
 label.append(testName)
 const switchTest=document.createElement('a')
 switchTest.href=winchTest?'?loot=1':'?loot=1&winch=1'
 function testLabels(){
  testName.data=translate(winchTest?'WINCH TEST · Real time':'CARGO TEST · 10×')+' · '+translate('F5 reset · V weigh anchor')
  switchTest.textContent=translate(winchTest?'Fast cargo test':'Winch test')
 }
 testLabels()
 onLanguageChange(testLabels)
 switchTest.style.color='#ffdf9d'
 label.append(' · ',switchTest)
 $('timebox').append(label)
}
let pointers=new Map(),gap=0
const clamp=(x,a,b)=>min(b,max(a,x))
function orbit(on){auto=on;$('cam').classList.toggle('on',on);$('cam').setAttribute('aria-pressed',String(on))}
orbit(!lootTest)
function bridgeMode(on){
 releaseBridge()
 if(pilot.rest.active)autopilot=null
 aboard=on
 pilot.reset()
 orbit(false)
}
const atlas=oceanAtlas(renderer,U,meteo)
function zoomBy(factor){
 if(aboard){
  if(factor>1.001)bridgeMode(false)
  return
 }
 if(atlas.open||(radius>=115&&factor>1&&!pull.active&&!rival.active))atlas.zoom(factor)
 else if(radius===nearZoom&&factor<.999&&!pull.active)bridgeMode(true)
 else radius=clamp(radius*factor,nearZoom,115)
}
$('cam').onclick=()=>aboard?bridgeMode(false):orbit(!auto)
function pauseLabel(){
 const action=translate(paused?'Resume':'Pause')
 $('pause').setAttribute('aria-label',action)
 $('pause').title=action+' ('+translate('Space')+')'
}
pauseLabel()
$('pause').onclick=()=>{
 paused=!paused;releaseBridge();radio.cancel();recovery.cancel()
 pilot.rest.cancelHold()
 if(pilot.rest.active)last=performance.now()
 $('pause').querySelector('span').textContent=paused?'▶':'Ⅱ'
 $('pause').querySelector('path').setAttribute('d',paused?'M7 5l12 7-12 7Z':'M8 5v14m8-14v14')
 pauseLabel()
 if(master)master.gain.setTargetAtTime(paused||muted?0:.42,ac.currentTime,.025)
 if(dropped&&anchorAge<descent&&!muted)mixSound?.chain?.(paused?'stop':'drop',anchorAge)
}
$('sound').onclick=()=>{muted=!muted;$('sound').setAttribute('aria-pressed',String(!muted));audio()}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
function wakeUI(){
 document.body.classList.remove('hide')
 clearTimeout(wakeUI.id)
 wakeUI.id=setTimeout(()=>{if(!paused&&!pointers.size&&$('options').hidden)document.body.classList.add('hide')},5200)
}
const optionTabs=[...$('optionTabs').querySelectorAll('[role=tab]')]
function selectOptionTab(current){
 for(const tab of optionTabs){
  const active=tab===current
  tab.setAttribute('aria-selected',String(active))
  tab.tabIndex=active?0:-1
  $(tab.getAttribute('aria-controls')).hidden=!active
 }
 $('options').querySelector('.optionsBody').scrollTop=0
}
optionTabs.forEach((tab,i)=>{
 tab.onclick=()=>selectOptionTab(tab)
 tab.onkeydown=e=>{
  const n=optionTabs.length
  const next={ArrowLeft:(i+n-1)%n,ArrowRight:(i+1)%n,Home:0,End:n-1}[e.key]
  if(next===undefined)return
  e.preventDefault()
  e.stopPropagation()
  selectOptionTab(optionTabs[next])
  optionTabs[next].focus()
 }
})
function settings(open){
 $('options').hidden=!open
 if(open)selectOptionTab($('generalTab'))
 $('settings').setAttribute('aria-expanded',String(open))
 wakeUI()
}
$('settings').onclick=()=>settings($('options').hidden)
function rivalBlocked(){
 return pull.active||passage.value.w>=0||briefing.incoming||briefing.ordered||briefing.playing||radio.warning||recovery.hauling||$('caseReader').open
}
$('optionsClose').onclick=()=>{settings(false);$('settings').focus()}
const briefing=presidentMessage(()=>{
 settings(false)
 if(muted)$('sound').click()
 else if(ac?.state==='suspended')ac.resume()
},recovery)
document.addEventListener('pointerdown',e=>{
 if(!$('options').hidden&&!e.target.closest('#settings,#options'))settings(false)
})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('options').hidden)$('optionsClose').click()
})
wakeUI()
let lastWake=0
addEventListener('pointermove',()=>{
 const stamp=performance.now()
 if(stamp-lastWake>=120){lastWake=stamp;wakeUI()}
})
const surface=renderer.domElement
// No synthetic key events. A held drive or rudder button feeds the same
// input as WASD. Short throttle taps adjust the existing governor by one knot.
let grip=null,rudderTap=0
function releaseBridge(e){
 if(!e){rudderTap=0;pilot.hide()}
 if(!grip||e&&grip.id!==e.pointerId)return
 // A tap between frames still moves the wheel. Cancellation never issues a command.
 if(e?.type==='pointerup'&&!dropped&&grip.age<.18&&['a','d'].includes(grip.action))
  rudderTap=(grip.action==='d'?1:-1)*(.18-grip.age)
 grip=null;pilot.hide()
}
function setTelegraph(kn){
 if(throttle.disabled||paused)return
 const target=clamp(kn,-reverseKnots,thermal.limits.normal)
 lockSpeed=abs(target)<.45?0:target/1.94384
}
function pressBridge(action,e){
 pilot.hide();rudderTap=0
 if(!ac)$('sound').click()
 if(action==='rest'){
  if(unsafeWatch())return
  keys={};releaseBoost();recovery.cancel()
  if(!dropped&&running)engageAutopilot()
  pilot.action(action,autopilot);return
 }
 grip={action,id:e.pointerId,x:e.clientX,y:e.clientY,kn:(lockSpeed??v)*1.94384,rudder:0,age:0}
 if(action==='autopilot'){toggleAutopilot();return}
 if(autopilot&&['a','d','s','w','neutral','lever','shaft','wheel'].includes(action))takeHelm()
 if(!muted)bridgeSound?.click(action)
 pilot.action(action)
 if(action==='engine')ignition.click()
 if(action==='anchor')anchor.click()
 if(action==='radio'||action==='vhfNext'||action==='vhfDial')radio.dial(1)
 if(action==='vhfPrev')radio.dial(-1)
 if(action==='vhfPlay'||action==='vhfHandset'){
  if(briefing.incoming)$('briefingListen').click()
  else radio.listen()
 }
 if(action==='neutral')setTelegraph(0)
 if(action==='s'||action==='w')setTelegraph(grip.kn+(action==='w'?1:-1))
}
let plotPress
surface.onpointerdown=e=>{
 wakeUI();surface.setPointerCapture(e.pointerId)
 if(pilot.rest.active)return
 if(!paused&&aboard&&e.button===0&&!grip&&!pointers.size){
  const action=pilot.pick(e,camera)
  if(action){pressBridge(action,e);return}
 }
 if(grip)return
 pointers.set(e.pointerId,e)
 plotPress=atlas.open&&pointers.size===1&&e.button===0?e:null
 if(!atlas.open)orbit(false)
 gap=0
}
surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>{
 if(atlas.open&&plotPress?.pointerId===e.pointerId&&e.type==='pointerup')atlas.mark(e.clientX,e.clientY)
 plotPress=null
 releaseBridge(e);pointers.delete(e.pointerId);gap=0;wakeUI()
}
surface.onpointerleave=()=>pilot.hide()
surface.onpointermove=e=>{
 if(grip?.id===e.pointerId){
  const {action,x,y,kn}=grip
  if(action==='lever'||action==='shaft'){
   const dy=(y-e.clientY)/Math.max(90,innerHeight*.205)
   const command=clamp(kn/(kn<0?reverseKnots:thermal.limits.normal)+dy,-1,1)
   const value=command*(command<0?reverseKnots:thermal.limits.normal)
   const notch=Math.round(command*5)
   if(notch!==grip.notch&&!muted&&!throttle.disabled)bridgeSound?.click('detent')
   grip.notch=notch;setTelegraph(Math.round(value*2)/2)
  }
  if(action==='wheel')grip.rudder=clamp((e.clientX-x)/(innerHeight*.15),-1,1)
  return
 }
 let prev=pointers.get(e.pointerId)
 if(!prev){
  if(aboard&&!paused&&!grip)pilot.hover(e,camera)
  return
 }
 pointers.set(e.pointerId,e)
 if(pointers.size===2){
  let [a,b]=[...pointers.values()],span=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  if(gap&&span)zoomBy(gap/span)
  gap=span
 }else if(aboard){
  pilot.drag(e.clientX-prev.clientX,e.clientY-prev.clientY)
 }else if(atlas.open){
  if(plotPress&&Math.hypot(e.clientX-plotPress.clientX,e.clientY-plotPress.clientY)<4)return
  plotPress=null
  atlas.pan(e.clientX-prev.clientX,e.clientY-prev.clientY)
 }else{
  angle-=(e.clientX-prev.clientX)*.0065
  tilt=clamp(tilt+(e.clientY-prev.clientY)*.004,.018,1.36)
 }
}
const skillsToggle=$('skillsToggle')
function showSkills(open){
 if(open){
  settings(false)
  if(!$('cargoList').hidden)$('cargoToggle').click()
  skills.hidden=false
  skills.show()
  skills.querySelector('.skillNode[aria-pressed=true]').focus({preventScroll:true})
 }else{
  const returnFocus=skills.contains(document.activeElement)
  skills.close()
  skills.hidden=true
  if(returnFocus)skillsToggle.focus({preventScroll:true})
 }
 skillsToggle.setAttribute('aria-expanded',String(open))
 playLog(open)
 wakeUI()
}
skillsToggle.onclick=()=>showSkills(skills.hidden)
$('skillsClose').onclick=()=>showSkills(false)
skills.oncancel=e=>{e.preventDefault();showSkills(false)}
document.addEventListener('pointerdown',e=>{
 if(!skills.hidden&&e.target.closest('#settings,#cargoToggle'))showSkills(false)
})
let resumeAfterReading=false
recovery.archive.connect(open=>{
 if(open){
  settings(false)
  keys={};releaseBoost()
  resumeAfterReading=!paused
 }
 if(resumeAfterReading)$('pause').click()
 playLog(open,.7)
 wakeUI()
},()=>playLog(true,.48,true))
onwheel=e=>{
 wakeUI()
 if(e.target.closest('#caseReader,#skillsPanel,#options,#cargo,#upgradeDock,#rxHistory'))return
 if(pilot.rest.active)return
 if(aboard&&!paused&&e.target===surface&&pilot.temperatureWheel(e,camera)){
  if(!muted)bridgeSound?.click('fan')
  return
 }
 zoomBy(exp(clamp(e.deltaY*.001,-.4,.4)))
}
onkeydown=e=>{
 wakeUI();let k=e.key.toLowerCase()
 if(rival.active){
  if(!e.repeat&&(k===' '||k==='p'))$('pause').click()
  if(!e.repeat&&k==='m')$('sound').click()
  e.preventDefault();return
 }
 if(pilot.rest.active){
  if(e.ctrlKey||e.metaKey||e.altKey)return
  e.preventDefault()
  if(k==='p'){if(!e.repeat)$('pause').click();return}
  if(paused&&k===' '){if(!e.repeat)$('pause').click();return}
  if(k==='m'&&!e.repeat)$('sound').click()
  if(k==='f'&&!paused&&!e.repeat)pilot.rest.holdWake(true)
  return
 }
 if(k==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.repeat&&!pull.active)$('paperTab').click()
 if($('caseReader').open)return
 if(pull.struggling&&!paused&&(k===' '||e.code==='Space'||k==='e')&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
  e.preventDefault()
  if(!e.repeat)strikeDial()
  return
 }
 if(pull.active&&(['g','v','x','c','q','r','f','capslock'].includes(k)||(k==='e'&&(running||pull.opening))))return
 if(k==='f3'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
  e.preventDefault()
  if(!e.repeat)$('toggleFPS').click()
  return
 }
 if(k==='enter'&&e.altKey){
  e.preventDefault()
  if(!e.repeat)$('full').click()
  return
 }
 if(k==='g'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  e.preventDefault()
  if(!e.repeat&&!document.body.classList.contains('clean'))showSkills(skills.hidden)
  return
 }
 if(!skills.hidden&&(k==='escape'||k==='h')){
  showSkills(false)
  if(k==='escape')return
 }
 if(e.target.closest('#atlasTools')&&(k===' '||k==='enter'))return
 if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!pull.active&&!aboard&&skills.hidden&&$('options').hidden&&
    (k==='z'||(atlas.open&&k==='escape'))){
  if(!e.repeat)atlas.toggle()
  e.preventDefault();return
 }
 if(e.defaultPrevented||e.target.closest('#upgradeDock,#seaChart,#skillsPanel,#options,#briefingInvite,#paperTab')&&(k==='enter'||k===' '))return
 keys[k]=1
 if((e.target===throttle||e.target.closest('#volumes'))&&k.startsWith("arrow")){keys[k]=0;return}
 if((e.target===anchor||e.target===ignition||e.target===apButton||e.target===cutEngine||e.target.closest('#cargo button'))&&(k==='enter'||k===' ')){keys[k]=0;return}
 if(k==='q'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&radio.move(1,e.repeat)){
  keys[k]=0;e.preventDefault();return
 }
 if(e.repeat)return
 if(k==='o'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();toggleAutopilot();return}
 if(autopilot&&['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown','shift'].includes(k))takeHelm()
 if(k==='capslock'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)recovery.toggleAuto()
 if((k==='v'||k==='x')&&!e.ctrlKey&&!e.metaKey&&!e.altKey)anchor.click()
 if(k==='e'&&!e.ctrlKey&&!e.metaKey&&!e.altKey)ignition.click()
 if(k==='l'&&aboard&&!paused&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  pilot.room.action('blackout')
  if(!muted)bridgeSound?.click('lamps')
 }
 if(k==='p'||k===' '){e.preventDefault();$('pause').click()}
 if(k==='c')$('cam').click()
 if(k==='m')$('sound').click()
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey){
  if(k==='r')radio.start('r')
  if(k==='f')recovery.start('f')
 }
 if(k==='h'){radio.cancel();recovery.cancel();document.body.classList.toggle('clean');document.body.classList.toggle('hide',document.body.classList.contains('clean'))}
}
onkeyup=e=>{
 const k=e.key.toLowerCase()
 keys[k]=0
 if(k==='shift')releaseBypass()
 if(k==='v')canExtend=false
 if(k==='r')radio.release(k)
 if(k==='f'){pilot.rest.holdWake(false);recovery.release(k)}
}
onblur=()=>{keys={};releaseBridge();releaseBoost();recovery.release('f');pilot.rest.cancelHold()}
document.addEventListener('visibilitychange',()=>{
 last=performance.now()
 if(!pilot.rest.active)return
 pilot.rest.cancelHold()
})
for(let b of document.querySelectorAll('[data-k]')){
 b.onpointerdown=e=>{wakeUI();b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1}
 b.onlostpointercapture=()=>keys[b.dataset.k]=0
}
let reverseKnots=6
let shownBand
const courseNeedle=document.querySelector('.bearingReadout svg')
function syncHelm(band){
 const reverse=recovery.has('astern')?15:6
 if(shownBand===band&&reverse===reverseKnots)return
 reverseKnots=reverse
 throttle.min=-reverseKnots
 shownBand=band
 throttle.max=band.normal
 const percent=kn=>(Math.min(kn,band.peak)+reverseKnots)/(band.peak+reverseKnots)*100+'%'
 helmUI.style.setProperty('--neutral',percent(0))
 helmUI.style.setProperty('--whiteEnd',percent(band.yellow))
 helmUI.style.setProperty('--yellowEnd',percent(band.red))
 helmUI.style.setProperty('--throttleEnd',percent(band.normal))
 helmUI.classList.toggle('unrestricted',band.normal===band.peak)
 throttleLabel()
}
function throttleLabel(){
 throttle.title=translate('Ahead · W / Slow down and reverse · S')+' / '+shownBand.normal+' kn'
}
syncHelm(thermal.limits)
onLanguageChange(()=>{
 ignitionUI()
 syncAutopilot()
 pauseLabel()
 throttleLabel()
})
const helmResponse=()=>(recovery.has('helm')?1.35:1)*recovery.controlRates.turn
const fullRudderRate=speed=>Math.sign(speed)*.123*helmResponse()*(1-exp(-abs(speed)*.44))
function setHudText(node,value){
 if(node.textContent!==value)node.textContent=value
}
function play(dt){
 if(motor.busy){
  motor.update(dt)
  shipPower.value=motor.voltage
  ignition.style.setProperty('--spin',motor.progress*360+'deg')
  if(!motor.busy)ignitionUI()
 }
 if((grip||rudderTap)&&(pull.active||!aboard||paused))releaseBridge()
 if(grip)grip.age+=dt
 const manual=grip?.action
 const wheel=manual==='wheel'?grip.rudder:manual==='d'?1:manual==='a'?-1:Math.sign(rudderTap)
 rudderTap=Math.sign(rudderTap)*max(0,abs(rudderTap)-dt)
 let turn=pull.opening?0:((keys.d||keys.arrowright||0)-(keys.a||keys.arrowleft||0)||wheel)
 // Keep the propeller working against the arm while the player times the releases.
 const held=grip?.age>.22&&!throttle.disabled
 const throttleKeys=(keys.w||keys.arrowup||Number(held&&manual==='w'))-(keys.s||keys.arrowdown||Number(held&&manual==='s'))
 const input=pull.opening?0:throttleKeys||(pull.snared?1:0)
 const band=thermal.limits
 syncHelm(band)
 if(autopilot){
  if(turn||throttleKeys||keys.shift||boostHeld||unsafeWatch()||dropped||!running)takeHelm()
  else{
   const rate=fullRudderRate(v)
   const coast=rate*(helm/3.7+dx/1.58)/helmResponse()
   turn=headingHold(autopilot.course,yaw,rate,coast)
   lockSpeed=clamp(autopilot.speed,-reverseKnots/1.94384,band.cruise)
  }
 }
 const {cruise:normalSpeed,maxSpeed,redline}=band
 const astern=reverseKnots/1.94384
 // Throttle response is independent of the governor. Opposite thrust brakes
 // until neutral, then the selected direction's pickup rate takes over.
 const rates=recovery.controlRates
 const demand=throttleKeys||(!input&&lockSpeed!==null?lockSpeed-v:0)
 const responseRate=(!demand||pull.opening||pull.snared)?1:
  demand*v<0?rates.slow:demand>0?rates.ahead:rates.reverse
 const unrestricted=band.normal===band.peak
 if(unrestricted)bypassLatch=false
 boosting=!pull.opening&&!pull.snared&&!bypassLatch&&!!(keys.shift||boostHeld)&&input>=0&&v>=0&&running&&!dropped
 const change=thermal.update(dt,gameRate(),v,boosting)
 if(change==='bypass'){
  // A held key (including OS repeats) must not immediately restore full power.
  bypassLatch=true;boosting=false;acceleration=0
 }else if(change){
  lockSpeed=null;acceleration=0;boosting=false;warningTime=0
  ignitionUI()
  if(change==='broken'&&!muted){
   mixSound?.cough?.(-1,.22)
   mixSound?.ignition?.('stopping')
  }
 }
 if(dropped){
  const falling=anchorAge<descent
  turn=0;anchorAge+=dt
  if(canExtend&&anchorAge>=.22){
   descent=dropSeconds(entry)+.75
   brakeSeconds=recovery.has('brake')?.8:0
   canExtend=false
  }
  const u=anchorAge/descent,load=abs(entry)/cruise
  const pull=load*(.56+.44*load)*impactScale
  if(u<1){
   anchor.style.setProperty('--fall',u)
   // Until the anchor touches bottom there is no braking force on the hull.
   v=entry;acceleration=braking=0
  }else{
   const age=anchorAge-descent
   if(age<brakeSeconds){
    v=entry*(1-T.MathUtils.smoothstep(age,0,brakeSeconds))
    acceleration=0
   }else v=driftSpeed=acceleration=0
   if(falling){
    anchor.dataset.phase='set'
    anchor.style.setProperty('--fall',1)
    if(!muted)mixSound?.chain?.('bottom',0,pull)
    // A single impulse into the same springs that already respond to the sea.
    vr+=.045+pull*(.51+.28*veer)
    vp-=.016+.204*pull*Math.sign(entry)
    vy-=.08+.64*pull
    if(pull>.22){
     const px=x-2.86*cos(yaw)-18.2*sin(yaw),pz=-d+2.86*sin(yaw)-18.2*cos(yaw)
     entryVelocity.set(-5*cos(yaw)-entry*sin(yaw),0,5*sin(yaw)-entry*cos(yaw))
     collisions.cargoSpray(px,spectrum.height(px,pz),pz,entryVelocity,.42+pull*.68)
    }
   }
   swing=veer*pull*exp(-age*1.85)
   braking=pull*exp(-age*4.2)
   // Integrate a short yaw kick with a smaller return stroke, independent of FPS.
   const arc=a=>1-(1+6*a)*exp(-6*a)+1.5*a*a*exp(-3*a)
   if(age<3)yaw+=veer*load*impactScale*.091*(arc(age)-arc(max(0,age-dt)))
  }
  U.anchorWake.value.set(exp(-(((anchorAge-waterHit)/.106)**2)),braking,veer)
 }else if(!running){
  // Water drag slows the hull while the rudder still has steerage.
  acceleration=-Math.sign(v)*(.12+.15*abs(v)+.017*v*v)
 }else if(boosting){
  const rate=throttleKeys>0?responseRate:1
  acceleration+=((3.7-.135*v*(33/band.peak))*rate-acceleration)*(1-exp(-dt*4.5*rate))
 }else if(v>normalSpeed&&input>=0){
  acceleration=-1.85*(demand<0?responseRate:1)
 }else if(!input&&lockSpeed!==null){
  const error=lockSpeed-v
  if(unrestricted&&error===0)acceleration=0
  acceleration+=(clamp(error*2.6,-1.84,2)*responseRate-acceleration)*(1-exp(-dt*5.6*responseRate))
  if(abs(error)<.014&&abs(acceleration)<.1){v=lockSpeed;acceleration=0}
 }else{
  if(input)lockSpeed=null
  const thrust=input>0?1.99-.112*v*(22/band.normal):input<0?(v>0?-1.78:-.81-.12*v*(6/reverseKnots)):0
  acceleration+=(thrust*responseRate-acceleration)*(1-exp(-dt*(input?3.9*responseRate:6.2)))
 }
 if(!dropped)U.anchorWake.value.set(0,0,0)
 const limit=boosting?maxSpeed:Math.max(normalSpeed,v)
 if(!dropped){
  const slowing=running&&!boosting&&v>normalSpeed&&input>=0
  const prev=v
  // The upgraded governor compensates rudder drag under forward power.
  const governed=unrestricted&&running&&input>=0&&v>=0&&(boosting||input>0||lockSpeed>0)
  const drag=governed?0:.004*v*abs(v)*dx*dx
  v=clamp(v+dt*(acceleration-drag),slowing?normalSpeed:-astern,limit)
  // Do not carry a boosted braking impulse into the opposite gear.
  if(responseRate>1&&prev*v<0){v=0;acceleration=0}
  if(responseRate>1&&running&&!boosting&&!input&&lockSpeed!==null&&
     (lockSpeed-prev)*(lockSpeed-v)<=0){v=lockSpeed;acceleration=0}
  // Only commanded thrust may take the shaft through neutral.
  if(prev*v<=0&&(!running||(!boosting&&!input&&!lockSpeed)))v=0
 }
 // Full power overrides any earlier throttle setting, including zero after anchoring.
 const atPeak=v>=maxSpeed-.05/1.94384
 if(unrestricted&&running&&!dropped&&input>=0){
  if(atPeak&&(boosting||input>0||lockSpeed===maxSpeed)){v=maxSpeed;lockSpeed=maxSpeed}
  else if(boosting)lockSpeed=v
 }
 helmUI.classList.toggle('atPeak',atPeak)
 if(v===0||v===-astern||v===maxSpeed||(!boosting&&running&&v===normalSpeed))acceleration=0
 const response=helmResponse()
 helm+=(turn-helm)*(1-exp(-dt*3.7*response))
 dx+=(helm-dx)*(1-exp(-dt*1.58*response))
 // The wake and rudder regain authority together as the arm lets go.
 const speedThroughWater=v*pull.way
 yaw-=dx*fullRudderRate(v)*dt*(.26+.74*pull.way)
 driftSpeed+=(-dx*v*.104-driftSpeed)*(1-exp(-dt*(dropped?2.18:1.36)))
 const across=driftSpeed*dt+responseToSea.travel(dt,v,dropped&&anchorAge>=descent)
 x+=cos(yaw)*across*pull.way-sin(yaw)*speedThroughWater*dt
 d+=cos(yaw)*speedThroughWater*dt+sin(yaw)*across*pull.way;miles+=abs(speedThroughWater)*dt/1852
 if(dropped&&v===0&&abs(driftSpeed)<.02)driftSpeed=0
 U.drive.value.set(acceleration,dx)
 const knots=v*1.94384,goal=running?Math.min(normalSpeed,lockSpeed??v)*1.94384:0
 const reading=decimal((abs(knots)<.05?0:knots).toFixed(1))
 $('speed').dataset.speed=reading

 throttle.value=goal
 helmUI.dataset.zone=thermal.remaining?'broken':v>=redline?'red':knots>=band.yellow?'yellow':knots<-.05?'astern':'normal'
 helmUI.dataset.boost=String(boosting)
 helmUI.style.setProperty('--level',clamp((knots+reverseKnots)/(band.peak+reverseKnots)*100,0,100)+'%')
 boost.setAttribute('aria-pressed',String(boosting))
 const alarm=$('heatWarning')
 alarm.hidden=thermal.heat<.5-1e-8||!boosting||v<redline
 heat.hidden=!thermal.heat||!alarm.hidden
 if(!alarm.hidden){
  const protectedMotor=recovery.has('bypass')
  alarm.style.setProperty('--load',thermal.heat*100+'%')
  const detail=translate(protectedMotor?'Bypass in {0} s':'Failure in {0} s',decimal((Math.ceil(thermal.countdown*10-1e-8)/10).toFixed(1)))
  if(alarm.querySelector('b').textContent!==detail)alarm.querySelector('b').textContent=detail
  alarm.style.setProperty('--angle',thermal.heat*270+'deg')
  alarm.classList.toggle('urgent',thermal.countdown<=3)
 }
 if(thermal.heat){
  helmUI.style.setProperty('--heat',thermal.heat*100+'%')
  setHudText(heat,bypassLatch?translate('Bypass · Cooling down'):boosting&&v>=redline?
   (recovery.has('bypass')?translate('Bypass · 90% limit'):translate('Engine heat · Risk of {0} h of repairs',thermal.nextHours)):translate('Cooling down'))
 }
 if(thermal.remaining){
  const m=Math.ceil(thermal.remaining)
  repair.querySelector('b').textContent=translate('Repairs')+' '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
 }
 setHudText($('target'),dropped?(anchorAge<descent?'':abs(v)>.015?translate('Braking'):translate('Anchored')):!running?(motor.busy?'':translate('Engine off')):bypassLatch?translate('Release Shift'):boosting?translate('Full power'):abs(goal-knots)>.17?'→ '+decimal(goal.toFixed(1)):v<-.02?translate('Astern'):'')
 setHudText(lever,dropped?translate('V · Weigh anchor'):translate('V · Drop anchor'))
 setHudText($('speed'),reading+' KN')
 const bearing=(Math.round(-yaw*180/Math.PI)%360+360)%360
 setHudText($('course'),String(bearing).padStart(3,'0')+'°')
 courseNeedle.style.rotate=bearing+'deg'
 setHudText($('log'),miles.toFixed(2)+' NM')
}

function updateRadio(dt,minute){
 const yawRate=fullRudderRate(v)
 // Remaining heading change after releasing the two damped steering stages.
 return radio.update(dt,minute,muted,paused,x,d,yaw,{
  v,driftSpeed,dropped,running,yawRate,busy:pull.active||briefing.ordered||passage.value.w>=0,coast:yawRate*(helm/3.7+dx/1.58)/helmResponse()
 })
}
const loss=$('voyageLoss')
function endVoyage(){
 if(rival.active){
  $('lossDetail').textContent=translate('A missile from Vanta Maritime’s Kestrel 09 sank your ship.')
  loss.querySelector('.devourMark').src='assets/ui/kestrel.svg'
 }
 loseVoyage()
 paused=true
 keys={}
 let idle
 if(master){
  master.gain.setTargetAtTime(0,ac.currentTime,.29)
  idle=setTimeout(()=>ac.suspend(),1900)
 }
 showLoss(loss,(cue,duration)=>{
  if(!ac||muted)return
  const volume=Number($('vol-effects').value)/100
  if(!volume||!Number($('vol-all').value))return
  clearTimeout(idle)
  if(cue==='hold')ac.resume().catch(()=>{})
  mixSound.restartCue(cue,duration,volume)
  if(cue==='cancel')idle=setTimeout(()=>ac.suspend(),350)
  if(cue==='done'&&ac.state==='running')return 490
 })
}
function capture(dt,fix){
 if(fix){
  if(!skills.hidden)showSkills(false)
  settings(false);radio.cancel();recovery.cancel()
  if(dropped)anchor.click()
  warningTime=0
  dx=helm=driftSpeed=0
  if(fix==='sagroot'){
   briefing.beginAttack()
   pull.startSagroot(x,d,yaw)
  }else pull.start(fix,x,d,yaw)
 }
 const move=pull.step(dt,{yaw,turn:dx,v,running,quiet:paused||muted})
 if(pull.struggling)drawDial()
 if(!move)return
 if(move.lost)return endVoyage()
 x=move.x;d=move.d;yaw=move.yaw
 v*=exp(-dt*move.hold*2.4)
 if(move.hit){
  vr+=move.hit*1.72;vp-=.31;vy-=2.6
 }
}
function breachSpray(px,pz,nx,nz,scale){
 collisions.cargoSpray(px,spectrum.height(px,pz),pz,{x:nx*3,z:nz*3},scale)
}
const updateSpray=crestSpray(sea,U)
const warmup=graphicsWarmup(renderer,scene,camera,sea,dome,snow)
let firstView=true
const loadingScreen=document.getElementById('launch')
const recordContainer=loadingScreen?.recordContainer
async function prepareChase(){
 const objects=await rival.ready
 await warmup.laterViews(objects)
}
function frame(now){
if(loss.open)return
if(!firstView)requestAnimationFrame(frame)
measureFrames(now)
// Use active wall time for the clock, independently of the capped physics step.
const elapsed=paused||document.hidden?0:max(0,(now-last)/1000)
let dt=max(0,min(.06,(now-last)/1000));last=now
if(paused)dt=0
const minutes=elapsed*(pilot.rest.phase==='asleep'?3:gameRate())
if(!rival.active)play(dt)
else v*=exp(-dt*1.6)
t+=dt;U.t.value=t
advanceTime(dt,t,x,-d,minutes)
const crossing=rival.active?false:!pull.active&&passage.value.w<0&&!paused&&!document.hidden&&briefing.attackDue(elapsed)?'sagroot':updateRadio(dt,gameMinute())
if(crossing===true)serpent.start(x,d,yaw,v,!running||dropped)
else if(crossing||pull.active)capture(dt,crossing)
if(loss.open)return
if(running&&(crossing===true||(radio.warning&&!wasWarning)))warningTime=crossing===true?3:20
wasWarning=radio.warning
warningTime=max(0,warningTime-dt)
cutEngine.hidden=paused||!running||!warningTime
serpent.pursue(dt,x,d,yaw,v,!running||dropped)
const reveal=serpent.update(dt,muted||paused,az)
U.ship.value.set(x,yaw,-d)
U.shipVelocity.value.set((cos(yaw)*driftSpeed-sin(yaw)*v)*pull.way,(-sin(yaw)*driftSpeed-cos(yaw)*v)*pull.way)
U.drift.value.addScaledVector(U.windRate.value,dt)
updateFront(dt,t,zoom)
wipeGlass(dt)
spectrum.update(t,U.storm.value)
const restricted=rivalBlocked()
const strike=rival.update(document.hidden?0:dt,x,-d,yaw,lootTest?0:miles,restricted,muted)
if(strike==='lock'){
 if(!skills.hidden)showSkills(false)
 settings(false);radio.cancel();recovery.cancel();takeHelm();bridgeMode(false)
 releaseBoost();keys={};warningTime=0
}
if(strike==='lost')return endVoyage()
contacts.length=0
const targets=updateCargo(dt,t,x,-d,yaw,recovery.radarRanges.length?contacts:null,deflectWreck)
recovery.update(targets,dt,paused||pull.active||rival.active,dropped,anchorAge,Math.hypot(v,driftSpeed),descent)
radio.intercept(rival.transmission,rival.speaking||rival.active)
const radioBusy=radio.warning||rival.speaking||!$('rxPlayback').hidden||!$('crewLine').hidden
briefing.update(paused||pull.active||rival.active||radioBusy||!$('foundCrew').hidden||document.hidden||passage.value.w>=0,
 pull.active||rival.active?0:elapsed)
if(briefing.incoming&&pilot.rest.active)takeHelm()
const canPing=!paused&&!muted&&!pull.active&&!radioBusy&&$('foundCrew').hidden&&!briefing.playing
plotChart(now,x,d,yaw,contacts,radio,t,canPing?sonar:null)
discovery.update(dt,muted||paused,radioBusy||briefing.playing)
let impact=afloat(dt,yaw);light.target.position.set(x,0,-d)
U.ship.value.set(x,yaw,-d);U.vel.value=max(0,v*pull.way)/cruise;U.impact.value=impact;updateWake(x,-d,yaw,v*pull.way,t)
if(mixSound&&!muted)mixSound({power:motor.rpm,slaps:collisions.peaks.clone(),port:U.loading.value.x,starboard:U.loading.value.y,anchored:dropped,dt,t,v,acceleration,impact,roll,vr,vp,az,windAz:az+yaw,gustPower:U.gustPower.value,storm:U.storm.value,rain:U.rain.value,zoom,squall:U.squall.value,bank:U.bank.value,shock:U.shock.value,runoff:drainLevel})
const inside=aboard&&!pull.active&&reveal<.01
if((pilot.rest.active&&!inside)||((autopilot||pilot.rest.active)&&unsafeWatch()))takeHelm()
pilot.rest.advance(dt,$('digits').textContent,paused,elapsed)
if(pilot.rest.phase==='return')autopilot=null
syncAutopilot()
const speechBusy=radioBusy||briefing.playing||!$('briefingLine').hidden||!$('captainLine').hidden||!$('foundCrew').hidden
const restClip=pilot.room.restSound
if(speechBusy&&restClip&&(restClip.id==='drowse'||restClip.id==='rise'))pilot.room.restSound=null
const speechFree=!pilot.rest.active&&!pilot.room.restSound&&!speechBusy
const remark=pilot.room.step(dt,inside,vessel.drive,U,v,speechFree)
cabinVisuals(dt,inside,speechFree,remark)
bridgeSound?.update(inside,dt,U,motor.rpm,v,!muted,pilot.room,speechFree,remark)
if(inside!==(camera.near===.14))document.body.classList.toggle('atHelm',inside)
if(!inside&&camera.near===.14){releaseBridge();pilot.reset()}
if(rival.active)camera.fov=48
else if(inside)camera.fov=pilot.fov(camera.aspect,dt)
else if(camera.near===.14)camera.fov=47+v*.47
else camera.fov+=(47+v*.47+(dropped?0:.66*acceleration)-camera.fov)*(1-exp(-dt*2.2))
camera.near=inside?.14:.65
camera.updateProjectionMatrix()
U.screenShape.value.set(camera.aspect,Math.tan(camera.fov*Math.PI/360))
if(auto&&!pull.active&&!atlas.open)angle+=dt*.115*(1.-.9*reveal)
let ease=1-exp(-clamp((now-(camera.userData.last??now-16))*.001,.001,.06)*13)
camera.userData.last=now
atlas.update(x,d,ease,inside||pull.active||rival.active||reveal>0||briefing.playing||!skills.hidden||$('caseReader').open)
az+=(angle-az)*ease;el+=(tilt-el)*ease;zoom+=(radius-zoom)*ease
const closePass=reveal*exp(-(((passage.value.w-4.85)/1.58)**2))
const elevation=el+reveal*max(0,.94-el)-.53*closePass+atlas.blend*(1.48-el)
anchorSway+=(swing-anchorSway)*(1-exp(-dt*7))
const contactAge=anchorAge-descent
const jolt=dropped&&contactAge>=0?braking*exp(-contactAge*4)*sin(contactAge*29):0
let r=(zoom+reveal*max(0,73-zoom)-29*closePass)*max(1,1.28/camera.aspect),heading=az+yaw+dx*v*.013-.032*anchorSway
let cx=x-6.9*sin(yaw),cz=-d-6.9*cos(yaw)
camera.position.set(cx+r*cos(elevation)*sin(heading),max(4.86,3+r*sin(elevation)+heave*.14+.12*jolt),cz+r*cos(elevation)*cos(heading))
camera.lookAt(cx,2.57+heave*.22,cz)
camera.rotateZ(strikeSide*exp(-strikeAge*3)*.057*sin(29*strikeAge)-.085*roll*closePass+.009*jolt*veer)
pilot.point(camera,inside,{v,helm,motor,x,d,yaw,t,dt,radio,contacts,keys,dropped,autopilot,apHint:apHint.textContent,heat:thermal.heat,
 rudder:vessel.rudderAngle,roll,day:U.lightMix.value.x,leftAir:vessel.drive.opened.value.x,boosting,clock:$('digits').textContent,pressed:grip?.action,detect:recovery.radarRanges.at(-1)||0,normal:thermal.limits.normal,reverse:reverseKnots,
 goal:running&&!dropped?(boosting?thermal.limits.peak:clamp((lockSpeed??v)*1.94384,-reverseKnots,thermal.limits.normal)):0})
pull.camera(camera,cx,cz,heave,yaw)
rival.draw(boat,camera)
dome.position.copy(camera.position)
camera.updateMatrixWorld();updateStorm(t,camera)
if(dt>0&&U.exposure.value.w===0&&U.shock.value>.99){
 const point=U.strike.value
 collisions.cargoSpray(point.x,spectrum.height(point.x,point.z),point.z,{x:0,z:0},1.18)
}
if(U.flash.value>.001){
 const pulse=U.flash.value
 light.intensity+=pulse*2.15
 fill.intensity+=pulse*1.6
 light.color.lerp(stormWhite,pulse)
 fill.color.lerp(stormWhite,pulse*.75)
}
followCargo()
updateStars(dt,camera)
U.screenH.value=renderer.domElement.height
U.skyPixel.value=2*Math.tan(camera.fov*Math.PI/360)/U.screenH.value
const exhaust=engine(t,abs(v),acceleration,lampMix,muted?null:mixSound,shipPower.value,motor.rpm,motor.puff)
pilot.room.supply=exhaust.bridgePower
cabin.emissiveIntensity=shipPower.value*(.004+.46*lampMix.y+.76*lampMix.z)*(.045+.955*pilot.room.light.r)
vessel.update(dt,motor.rpm,v,helm,lampMix)

boat.updateMatrixWorld(true)
pull.draw(boat,dt,breachSpray)
updateFloods(inside)
const cable=updateLine(recovery.hauling,dt,recovery.progress,recovery.duration)
stowage.update(dt,recovery.fullness,camera,muted?null:mixSound)
mixSound?.winch?.(muted?null:recovery.progress,recovery.duration,cable,az)
U.hullNormal.value.setFromMatrix4(camera.matrixWorldInverse).multiply(new T.Matrix3().setFromMatrix4(boat.matrixWorld))
deckState.update(dt,roll,pitch,acceleration)
drainLevel=drain(dt)
emitSmoke(t,v,exhaust)
// The same roll, trim and electrical supply govern the bulbs and their images.
const hull=boat.matrixWorld.elements
U.railPlane.value.set(hull[4],hull[5],hull[6],2.1+heave*hull[5])
for(let i=0;i<runningBulbs.length;i++){
 const bulb=runningBulbs[i],m=bulb.matrixWorld.elements
 U.runningLights.value[i].set(m[12],m[13],m[14],bulb.material.emissiveIntensity)
}
let slot=0
for(const l of boat.children)if(l.isPointLight&&slot<8){
 const p=l.matrixWorld.elements
 U.lampColor.value[slot].copy(l.color)
 U.deckLights.value[slot++].set(p[12],p[13],p[14],l.intensity*.94)
}
updateSeaLight()
if(atlas.blend<1||firstView){
 updateSpray(renderer)
 updateClouds(renderer,camera)
 pull.refract(renderer,camera)
 snow.visible=false;dome.visible=false
 U.cargoMirror.value=true
 // Mirror, wet deck and main camera share the same lights and ship pose.
 renderer.shadowMap.needsUpdate=true
 pilot.reflection(true)
 mirror(renderer,scene,camera,sea)
 U.cargoMirror.value=false
 deckState.reflect(renderer,scene,camera,sea)
 pilot.reflection(false)
 dome.visible=true;snow.visible=U.clearSky.value<1
 renderer.render(scene,camera);if(!inside)droplets(dt)
}
// Composite before the optional WebGPU pass copies the WebGL canvas.
if(atlas.blend>0)atlas.draw(x,d,yaw,v,t,contacts,radio.fixes,recovery.radarRanges.at(-1)||0)
present(U.flash.value*(1-atlas.blend),U.frontLight.value*(1-atlas.blend))
if(firstView){
 firstView=false
 const sail=(withSound=true)=>{
  if(ac){
   if(withSound&&!Number($('vol-all').value))$('muteAll').click()
   muted=!withSound
   $('sound').setAttribute('aria-pressed',String(withSound))
   audio()
  }
  last=performance.now()
  wakeUI()
  requestAnimationFrame(frame)
  prepareChase().catch(error=>console.warn('Kestrel warmup unavailable',error))
 }
 // Unlock Web Audio on the press itself while user activation is still valid.
 if(loadingScreen?.finish)loadingScreen.finish(sail,()=>{
  if(!ac)audio()
  else if(ac.state==='suspended')ac.resume()
 })
 else sail()
}
}
// Reserve the last part of the bar for the models and first WebGL render.
let readyModels=0
loadingScreen?.progress(2,70)
Promise.all([vessel.ready,cargoReady,stowage.ready].map(async model=>{
 await model
 loadingScreen?.progress(2,70+7*++readyModels)
})).then(()=>{
 loadingScreen?.progress(3,94)
 // Spray and deck runoff start hidden but can appear on the very first wave.
 const surfaces=boat.children.filter(o=>o.isMesh&&!o.visible&&o.material?.isShaderMaterial)
 const sprays=scene.children.filter(o=>!o.visible&&o.geometry?.isInstancedBufferGeometry&&o.material?.isShaderMaterial)
 warmup.initialView([updateCargo.container,...surfaces,...sprays])
 last=performance.now()
 requestAnimationFrame(frame)
}).catch(error=>{
 loadingScreen?.fail()
 console.error(error)
})
