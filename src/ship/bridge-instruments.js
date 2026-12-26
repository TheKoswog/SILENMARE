import * as T from 'three'
import {isTurkish} from '../i18n/i18n.js'
import {transceiver} from './bridge-vhf.js'
import {watchDesk} from './bridge-desk.js'
import {radarDisplay} from './bridge-radar.js'

const {PI}=Math,abs=Math.abs,clamp=T.MathUtils.clamp
const frost='#d8eee4',amber='#ffca79'
const light=color=>new T.MeshBasicMaterial({color,toneMapped:false})
function add(parent,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o
}
function screen(parent,x,y,z,w,h,W,H,round=false,ink=false){
 const canvas=document.createElement('canvas')
 canvas.width=W;canvas.height=H
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const material=new T.MeshBasicMaterial({map,toneMapped:false,transparent:ink,depthWrite:!ink})
 const plane=add(parent,round?new T.CircleGeometry(w/2,80):new T.PlaneGeometry(w,h),material,x,y,z)
 const p=canvas.getContext('2d')
 function print(text,x,y,size,color=frost,align='center',font='Bahnschrift, Arial'){
  p.textAlign=align;p.textBaseline='middle';p.fillStyle=color
  p.font='600 '+size+'px '+font
  p.fillText(text,x,y)
 }
 return {map,p,plane,print}
}
function station(parts,hit){
 const handset=transceiver(parts,screen,hit)
 const {Wheel,Radio}=parts
 const hub=screen(Wheel,0,0,.046,.076,.076,320,320,true)
 hub.p.fillStyle='#192428';hub.p.fillRect(0,0,320,320)
 for(let i=0;i<8;i++){
  hub.p.save();hub.p.translate(160,160);hub.p.rotate(i*PI/4)
  hub.p.fillStyle=i%2?'#7c735a':'#e3ba7d';hub.p.beginPath();hub.p.moveTo(-17,0);hub.p.lineTo(0,i%2?-51:-97);hub.p.lineTo(17,0);hub.p.fill();hub.p.restore()
 }
 hub.print('OSWO',160,283,21,amber)
 const radio=screen(Radio,-.004,0,.0126,.075,.043,368,224)
 let lastVHF
 return {action:handset.action,animate:handset.animate,update(state){
  const vhf=state.radio.tuning
  handset.update(state,vhf)
  const {channel,receiving,queued,level}=vhf
  const bars=Math.round(15*level)
  const tune=channel+'-'+receiving+'-'+queued+'-'+bars
  if(lastVHF===tune)return
  lastVHF=tune
  radio.p.fillStyle='#1e190e';radio.p.fillRect(0,0,368,224)
  radio.print('VHF',20,49,34,amber,'left')
  radio.print(receiving?'RX':queued?'CALL':'SCAN',20,110,27,'#dea761','left')
  radio.print(channel,349,82,channel==='SOS'?72:104,amber,'right','Consolas')
  for(let i=0;i<15;i++){
   radio.p.fillStyle=i<bars?amber:'#745830'
   radio.p.fillRect(22+i*22,180-i*1.4,17,17+i*1.4)
  }
  radio.map.needsUpdate=true
 }}
}

export function instrumentation(parts,drive,weather,hit,room){
 const {Wheel,Panel,Keys,Lever,Radio,Telegraph}=parts
 const vhf=station(parts,hit),desk=watchDesk(parts,room,screen,add,light,hit)
 const tag=screen(Telegraph,0,.0079,.059,.064,.016,320,80,false,true)
 tag.plane.rotation.x=-Math.PI/2
 tag.print('OSWO   /   EC  1',160,44,29,'#c3cdc8')
 Wheel.name='Steering wheel'
 const unit=.498/1392
 const scope=screen(Panel,-.015-427*unit,0,.0105,538*unit,.197,538,552)
 const display=screen(Panel,-.015+269*unit,0,.0105,854*unit,.197,854,552)
 // Do not rebuild mip chains on either live canvas at every upload.
 for(const {map} of [scope,display]){
  map.generateMipmaps=false;map.minFilter=T.LinearFilter;map.anisotropy=1
 }
 const radar=radarDisplay(display,weather,scope)
 // Canvas2D can defer many seconds of draws until the next texture upload.
 // Keep just the latest exterior sample while the bridge is out of shot.
 let pending=null
 function paintRadar(){
  if(!pending)return
  radar.scan(pending)
  radar.draw(pending)
  pending=null
 }
 scope.plane.onBeforeRender=display.plane.onBeforeRender=paintRadar
 // A light mesh beam is independent of the rate at which reflectivity is uploaded.
 const beam=screen(Panel,-.015-428*unit,0,.0107,444*unit,444*unit,256,256,true,true)
 const sweep=beam.p.createConicGradient(0,128,128)
 sweep.addColorStop(0,'#91ffdb00');sweep.addColorStop(.91,'#91ffdb00');sweep.addColorStop(1,'#91ffdb27')
 beam.p.fillStyle=sweep;beam.p.fillRect(0,0,256,256)
 beam.p.fillStyle='#8cf5cf80';beam.p.fillRect(128,127,128,1.3)
 const lens=screen(Panel,-.015,0,.0109,.498,.197,850,336,false,true)
 const sheen=lens.p.createLinearGradient(0,0,220,400)
 for(const [off,col] of [[0,'#d5eaff13'],[.31,'#aee4ff05'],[.32,'#aee4ff00'],[1,'#213c5507']])sheen.addColorStop(off,col)
 lens.p.fillStyle=sheen;lens.p.fillRect(0,0,850,336)
 const power=add(Panel,new T.CircleGeometry(.0018,16),light(0x72faae),.259,.09,.011)
 hit('focus',Panel,-.015,0,.012,.5,.2)
 for(const [i,s,id] of [[1,'+','in'],[0,'N','north'],[-1,'−','out']]){
  const y=.031+i*.035
  const label=screen(Panel,.259,y,.0165,.014,.014,86,86,false,true)
  label.print(s,43,45,60,frost)
  hit(id,Panel,.259,y,.018,.035,.034)
 }
 // Share the Blender key mesh and finish with the port switch bank.
 const apKey=parts.Key0.clone(false)
 apKey.name='Autopilot'
 apKey.position.set(.259,-.035,.013)
 apKey.scale.set(1.18,1.18,1)
 Panel.add(apKey)
 const bezel=new T.MeshStandardMaterial({color:0x7f8e92,metalness:.72,roughness:.32})
 add(Panel,new T.TorusGeometry(.011,.0014,8,40),bezel,.259,-.035,.0108)
 const apLamp=add(Panel,new T.RingGeometry(.0096,.0108,40),light(0x627176),.259,-.035,.0124)
 const apCap=screen(apKey,0,0,.0036,.015,.012,150,120,false,true)
 apCap.print('AP',75,64,76,frost)
 hit('autopilot',Panel,.259,-.035,.018,.034,.028)
 hit('range',Panel,.259,-.066,.039,.04,.038)
 hit('radio',Radio,0,0,.019,.19,.067)
 hit('lever',Lever,0,.108,0,.121,.051)
 hit('shaft',Telegraph,0,.045,0,.121,.085)
 hit('wheel',Wheel,0,0,.009,.427,.427,true)
 const ids=['engine','anchor','wipe','port','starboard','a','s','neutral','w','d']
 const lamps=[],buttons=[],labels=[]
 for(let j=0;j<10;j++){
  const key=parts['Key'+j]
  buttons.push(key)
  // Include the engraved legend in the click area, independent of key travel.
  hit(ids[j],Keys,key.position.x,key.position.y+.007,.018,.035,.049)
  labels.push(screen(Keys,key.position.x,key.position.y+.0185,.011,.034,.0075,200,44,false,true))
  lamps.push(add(key,new T.RingGeometry(.0082,.009,32),light(0x627176),0,0,.0034))
  const legend=screen(key,0,0,.0035,.012,.012,104,104,false,true)
  legend.print(['⏻','⚓','◴','L','R','◀','−','N','+','▶'][j],52,54,63,j===7?'#fff2d9':frost,'center','Segoe UI Symbol,Arial')
 }
 let last=-Infinity,scan=-Infinity,legendState='',refresh=true,wasInside=false
 function action(id){
  vhf.action(id)
  if(id==='in')radar.index=Math.max(0,radar.index-1)
  if(id==='out')radar.index=Math.min(3,radar.index+1)
  if(id==='range')radar.index=(radar.index+1)%4
  if(id==='north')radar.north=!radar.north
  if(id==='wipe')drive.mode=(drive.mode+1)%3
  if(id==='port'||id==='starboard'){
   const k=id==='port'?0:1
   drive.target[k]=1-drive.target[k]
  }
  refresh=true
 }
 return {action,radar,update(state,inside=true){
  const {t,helm,goal,reverse,normal,pressed,dropped,motor,keys}=state
  const tr=isTurkish()
  apKey.position.z=pressed==='autopilot'?.0111:.013
  apLamp.material.color.set(state.autopilot?0x72ffc3:0x627176)
  apCap.plane.material.color.set(state.autopilot?0x9affdc:0xffffff)
  desk(state)
  vhf.animate(state)
  display.plane.material.color.setScalar(.61+.39*state.day)
  scope.plane.material.color.copy(display.plane.material.color)
  beam.plane.rotation.z=-t*1.21
  const active=[motor.running,dropped,drive.mode!==2,...drive.target,
   keys.a||helm<-.08,keys.s,goal===0,keys.w,keys.d||helm>.08]
  for(let j=0;j<buttons.length;j++){
   const on=active[j],held=pressed===ids[j]||j>=5&&on
   buttons[j].position.z=held?.0111:.013
   lamps[j].material.color.set(on?j===7?0xff8153:j===0?0x66ebb5:j===2&&!drive.mode?0x80c6ff:0xf5bc6b:0x53616b)
  }
  const mode=String(tr)+drive.mode
  if(mode!==legendState){
   legendState=mode
   const text=tr?['MOTOR','DEMİR',['OTO','SİL','KAP'][drive.mode],'SOL','SAĞ','İSKELE','GERİ','BOŞ','İLERİ','SANCAK']:
    ['ENGINE','ANCHOR',['AUTO','WIPE','OFF'][drive.mode],'L WIN','R WIN','PORT','ASTERN','STOP','AHEAD','STBD']
   labels.forEach((l,i)=>{
    l.p.clearRect(0,0,200,44)
    l.print(text[i],100,23,30,'#c6d0d1')
    l.map.needsUpdate=true
   })
   refresh=true
  }
  Wheel.rotation.z=-helm*1.7
  const position=-.76*clamp(goal/(goal<0?reverse:normal),-1,1)
  const dragging=pressed==='lever'||pressed==='shaft'
  Lever.rotation.x+=(position-Lever.rotation.x)*(dragging||last===-Infinity?1:1-Math.exp(-state.dt*14))
  // Both halves use the same frame and the same deadline. Carry fractional
  // time forward at 60/75/144 Hz, without replaying missed frames after a hitch.
  const interval=inside?1/30:1/4
  if(inside!==wasInside){wasInside=inside;refresh=true}
  if(t>=scan||refresh||t<last){
   scan=(refresh||t<last||t-scan>=interval?t:scan)+interval
   radar.record(state)
   pending=state
   if(inside)paintRadar()
   vhf.update(state)
   power.material.color.set(radar.north?0xffbb53:0x72faae)
   refresh=false;last=t
  }
 }}
}

