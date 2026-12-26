import {watchRest} from './bridge-rest.js'
import {coffeeSurface} from './bridge-coffee.js'
import {furnishings} from './bridge-furnishings.js'
import {interactions} from './bridge-hands.js'
import * as T from 'three'
import {cabinClimate,climateHint,watchMotion} from './bridge-climate.js'
import {innerGlass} from './bridge-glass.js'
import {instrumentation} from './bridge-instruments.js'
import {isTurkish} from '../i18n/i18n.js'

const eye=new T.Vector3(-.65,6.694,2.315),clamp=T.MathUtils.clamp
function hint(id,drive,focus,state,comms){
 const trVhf=id.startsWith('vhf')?state.radio.tuning:null
 if(id==='vhfHandset'||id==='vhfPlay'){
  const label=trVhf.receiving?['Yayını duraklat','Pause transmission']:trVhf.name?['Çağrıyı dinle','Listen to call']:['Sinyal bekleniyor','Listening for calls']
  return label[isTurkish()?0:1]
 }
 const tr=isTurkish()
 if(id==='autopilot')return state.apHint
 if((['w','s','neutral','shaft','lever'].includes(id))&&(!state.motor.running||state.dropped))
  return state.dropped?(tr?'Önce demiri al · V':'Weigh anchor first · V'):(tr?'Motoru çalıştır · E':'Start engine · E')
 const mode=drive.mode
 const labels={
  engine:state.motor.running?['Motoru durdur · E','Stop engine · E']:['Motoru çalıştır · E','Start engine · E'],
  anchor:state.dropped?['Demiri al · V','Weigh anchor · V']:['Demir at · V','Drop anchor · V'],
  wipe:['Silecek · '+['Otomatik','Sürekli','Kapalı'][mode],'Wipers · '+['Auto','Run','Off'][mode]],
  a:['İskele · A','Port · A'],d:['Sancak · D','Starboard · D'],
  w:['İleri · W','Ahead · W'],s:['Yavaşla / geri · S','Slow / astern · S'],
  neutral:['Boşa al · 0 kn','Neutral · 0 kn'],
  wheel:['Dümeni sürükle · A / D','Drag wheel · A / D'],
  radio:['Telsiz · Sinyal seç · Q','VHF · Select call · Q'],
  vhfFocus:focus&&comms?['Geri dön','Return to helm']:['Telsize yaklaş','Focus receiver'],
  vhfDial:['Kanal seç','Select channel'],vhfNext:['Sonraki çağrı','Next call'],vhfPrev:['Önceki çağrı','Previous call'],
  vhfLog:['Konuşma geçmişi · Sonraki kayıt','Speech log · Next entry'],
  focus:focus&&!comms?['Geri dön','Return to helm']:['Seyir paneline yaklaş','Focus console'],
  rest:state.autopilot?['Koltuğa geç ve uyu · Otomatik pilot açık','Take a nap · Autopilot on']:
   state.dropped||!state.motor.running?['Koltuğa geç ve uyu','Take a nap']:
   ['Otomatik pilotu aç ve uyu · Önceden açmak için O','Engage autopilot and sleep · O to engage first'],
  coffee:['Kahveden bir yudum al','Take a sip of coffee'],
  reading:['Kabin ışığını değiştir','Cycle cabin light'],
  north:['Kuzey / pruva yukarı','North / head up'],range:['Menzili değiştir','Cycle range'],
  in:['Yakınlaştır','Zoom in'],out:['Uzaklaştır','Zoom out']
 }
 if(id==='port'||id==='starboard'){
  const port=id==='port',on=drive.target[port?0:1]
  return tr?(port?'Sol':'Sağ')+' camı '+(on?'kapat':'aç'):(on?'Close ':'Open ')+(port?'left':'right')+' window'
 }
 return (labels[id]||['Gaz kolunu sürükle · W / S','Drag throttle · W / S'])[tr?0:1]
}

export function bridgeView(boat,vessel,U,weather,cue=()=>{}){
 const room=cabinClimate(),reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const rest=watchRest(room,cue,reduced)
 const root=new T.Group(),helm=new T.Group(),drive=vessel.drive
 root.name='Köprüüstü';root.visible=false;boat.add(root)
 // One fitted wheelhouse seen through the windows and from the helm.
 helm.name='Mariner / bridge';helm.position.copy(eye);boat.add(helm)
 const speakerDirection=new T.Vector3(),right=new T.Vector3()
 const motion=new T.Vector2(),look=new T.Quaternion(),local=new T.Euler(),ray=new T.Raycaster(),mouse=new T.Vector2()
 const controls=[],invisible=new T.MeshBasicMaterial({visible:false,side:T.DoubleSide})
 function hit(id,parent,x,y,z,w,h,round=false){
  const o=new T.Mesh(round?new T.CircleGeometry(w/2,36):new T.PlaneGeometry(w,h),invisible)
  o.position.set(x,y,z);o.name='Control / '+id;o.userData.action=id
  parent.add(o);controls.push(o);return o
 }
 let panel,parts,lighting,hands,coffee,toHelm,pan=0,pitch=0,focus=false,comms=false,blend=0,state,lastView
 const tip=document.createElement('div')
 tip.id='pilotHint';tip.hidden=true;document.body.append(tip)
 vessel.model.then(asset=>{
  helm.add(asset.scene);parts=asset.parts;asset.lamp.value=room.light
  hands=interactions(helm,asset.hands,parts,controls,cue)
  coffee=coffeeSurface(parts.Mug)
  toHelm=asset.toHelm.value
  root.add(innerGlass(U,drive,room))
 })
 function point(camera,on,data){
  root.visible=on
  vessel.interior(on,!!parts)
  if(!parts)return
  if(rest.phase==='return'){pan=pitch=blend=0;focus=false}
  state=data
  panel??=instrumentation(parts,drive,weather,hit,room)
  helm.updateWorldMatrix(true,false)
  toHelm.copy(helm.matrixWorld).invert()
  lighting??=furnishings(parts,hit)
  lighting(data.day,room.light)
  panel.update(data,on)
  for(const [i,w] of [parts.SashL,parts.SashR].entries()){
   const travel=drive.opened.value.getComponent(i)*1.19*.86
   w.position.y=-.1175-travel*Math.cos(.198)
   w.position.z=-.94+travel*Math.sin(.198)
  }
  if(!on){data.radio.position(-.21);return}
  camera.position.copy(eye)
  watchMotion(room,data.dt,blend,reduced.matches,motion)
  local.set(T.MathUtils.lerp(-.222+pitch,comms?-.215:-.489,blend)+motion.x,
   T.MathUtils.lerp(pan,comms?.87:0,blend)+motion.y,0,'YXZ')
  look.setFromEuler(local)
  rest.camera(camera.position,look)
  speakerDirection.copy(parts.Transceiver.position).add(eye).sub(camera.position).normalize()
  data.radio.position(.66*speakerDirection.dot(right.set(1,0,0).applyQuaternion(look)))
  camera.position.applyQuaternion(boat.quaternion).add(boat.position)
  camera.quaternion.copy(boat.quaternion).multiply(look)
  hands.update(data.dt,data.pressed,look)
  coffee(data.dt,data.day,room.light)
 }
 function pick(event,camera){
  if(!root.visible||!panel||rest.active)return
  const r=(event.type==='wheel'?event.target:event.currentTarget).getBoundingClientRect()
  mouse.set((event.clientX-r.left)/r.width*2-1,1-(event.clientY-r.top)/r.height*2)
  ray.setFromCamera(mouse,camera)
  const id=ray.intersectObjects(controls,false)[0]?.object.userData.action
  return id||null
 }
 function hide(){
  tip.hidden=true
  if(lastView){lastView.style.cursor='';lastView=null}
 }
 return {point,pick,hide,controls,room,rest,
  // Opaque cabin walls occlude the desk from the sea and wet-deck cameras.
  reflection(on){helm.visible=!on},
  temperatureWheel(e,camera){
   if(!['warmer','cooler','dialWarm','dialCool','hvac','fan'].includes(pick(e,camera)))return false
   room.action(e.deltaY<0?'warmer':'cooler')
   return true
  },get radar(){return panel?.radar},
  get hands(){return hands},
  action(id,autopilot){
   if(id==='rest'){
    hands?.reset();focus=false;hide()
    rest.start(autopilot);return
   }
   if(id==='focus'||id==='vhfFocus'){
    const radio=id==='vhfFocus'
    focus=!focus||radio!==comms
    comms=radio
   }else hands?.start(id)
   room.action(id==='dialCool'?'cooler':id==='dialWarm'?'warmer':id)
   panel?.action(id)
  },
  hover(event,camera){
   const id=pick(event,camera)
   if(!id){hide();return}
   lastView=event.currentTarget;lastView.style.cursor=['shaft','lever','wheel'].includes(id)?'grab':'pointer'
   tip.textContent=climateHint(id==='dialCool'?'cooler':id==='dialWarm'?'warmer':id,room)||hint(id,drive,focus,state,comms)
   tip.hidden=false
   tip.style.left=clamp(event.clientX,tip.offsetWidth/2+7,innerWidth-tip.offsetWidth/2-7)+'px'
   tip.style.top=Math.max(8,event.clientY-46)+'px'
  },
  fov(aspect,dt){
   blend+=((focus?1:0)-blend)*(1-Math.exp(-dt*12))
   if(!focus&&blend<.001)blend=0
   const zoom=comms?Math.max(11.6,2*Math.atan(.185/aspect)*180/Math.PI):Math.max(27,2*Math.atan(.714/aspect)*180/Math.PI)
   return T.MathUtils.lerp(clamp(2*Math.atan(1.21/aspect)*180/Math.PI,66,91),zoom,blend)
  },
  drag(x,y){
   if(rest.active)return
   if(focus){focus=false;return}
   pan=clamp(pan-x*.0038,-2.35,1.16)
   pitch=clamp(pitch-y*.0034,-.65,.43)
  },
  wake(urgent=false){
   if(!rest.active)return
   rest.wake(urgent);pan=pitch=blend=0;focus=false;hide()
  },
  reset(){rest.reset();hands?.reset();pan=pitch=blend=0;focus=false;hide()}
 }
}

