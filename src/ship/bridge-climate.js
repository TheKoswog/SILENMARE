import * as T from 'three'
import {isTurkish} from '../i18n/i18n.js'

// The thermal time constant is shortened to match a watch in game time.
// Air exchange and the blower have independent response times.
const clamp=T.MathUtils.clamp
export function cabinClimate(){
 const room={temperature:21,target:21,fan:0,enabled:true,lights:1,supply:1,blower:0,
  hot:0,cold:0,load:0,light:new T.Color(1,.61,.31),time:0}
 const wanted=new T.Color()
 let remembered=1
 let band='',spoken='',dwell=0
 const colours=[new T.Color(0,0,0),new T.Color(1,.61,.31),new T.Color(.83,.048,.012)]
 room.action=id=>{
  if(id==='warmer'||id==='cooler'){
   room.enabled=true
   room.target=clamp(room.target+(id==='warmer'?1:-1),12,32)
  }
  if(id==='hvac')room.enabled=!room.enabled
  if(id==='fan'){room.enabled=true;room.fan=(room.fan+1)%4}
  if(id==='blackout')room.lights=room.lights?0:remembered
  if(id==='lamps'||id==='reading')room.lights=(room.lights+1)%3
  if(room.lights)remembered=room.lights
 }
 room.step=(dt,inside,drive,weather,v,free)=>{
  if(!dt)return
  room.time+=dt
  const open=drive.opened.value.x+drive.opened.value.y
  const outside=-3+5*weather.lightMix.value.x-3*weather.storm.value
  const draft=open*(.033+.0035*Math.abs(v)+.018*weather.gustPower.value)
  const delta=room.target-room.temperature
  const auto=clamp(.22+.137*Math.abs(delta),.22,1)
  const fan=room.enabled?(room.fan?room.fan/3:auto):0
  room.blower+=(fan-room.blower)*(1-Math.exp(-dt*1.68))
  const transfer=room.enabled?.084+.11*room.blower:0
  const loss=.0018+draft
  const equilibrium=(loss*outside+transfer*room.target)/(loss+transfer)
  room.temperature+=(equilibrium-room.temperature)*(1-Math.exp(-dt*(loss+transfer)))
  room.load=room.enabled?clamp((room.target-room.temperature)/4,-1,1):0
  room.light.lerp(wanted.copy(colours[room.lights]).multiplyScalar(room.supply),1-Math.exp(-dt*18))
  room.cold=T.MathUtils.smoothstep(17.3-room.temperature,0,5.3)
  room.hot=T.MathUtils.smoothstep(room.temperature-25,0,6)
  const next=room.temperature<16.5?'cold':room.temperature>26.5?'hot':''
  if(next!==band||!inside){band=next;dwell=0}
  if(room.temperature>18&&room.temperature<25)spoken=''
  if(!inside||!band||band===spoken)return
  dwell+=dt
  if(dwell>1.3&&free){spoken=band;return band}
 }
 return room
}

export function climateHint(id,c){
 const tr=isTurkish(),degrees=c.target+' °C'
 const fan=[tr?'Otomatik':'Auto','1','2','3'][c.fan]
 const light=(tr?['Kapalı','Sıcak beyaz','Gece kırmızısı']:['Off','Warm white','Night red'])[c.lights]
 const setting=(tr?'Hedef ':'Set ')+degrees
 return {
  cooler:(tr?'Soğut':'Cooler')+'  −1 °C  ·  '+setting,
  warmer:(tr?'Isıt':'Warmer')+'  +1 °C  ·  '+setting,
  hvac:(c.enabled?(tr?'Klimayı kapat':'Turn AC off'):(tr?'Klimayı aç':'Turn AC on'))+'  ·  '+setting,
  fan:(tr?'Fan hızı':'Blower')+'  ·  '+fan,
  lamps:(tr?'Kabin ışığı':'Cabin light')+'  ·  '+light+(tr?'  ·  L aç/kapat':'  ·  L on/off')
 }[id]
}

// Breathing shares the audio phase. In the cold, a short contraction
// occasionally follows an exhale. No continuous camera rattle or roll.
export function watchMotion(room,dt,focus,reduced,out){
 const {time:t,cold,hot}=room
 if(reduced||(!cold&&!hot))return out.set(0,0)
 const phase=t*1.46
 const breath=Math.sin(phase-.38)+.15*Math.sin(phase*2-.21)
 const interval=phase/(2*Math.PI),n=Math.floor(interval)
 const age=(interval-n)*4.30355-.6-.21*Math.sin(n*3.82)
 const envelope=T.MathUtils.smoothstep(age,0,.105)*(1-T.MathUtils.smoothstep(age,.17,.62))
 const burst=envelope*(.66+.34*Math.sin(1.84*n+.3))
 const tremor=cold*burst*(1-T.MathUtils.smoothstep(dt,.032,.068))
 const pulse=age*34+.57*Math.sin(t*6.7)
 const gain=1-.76*focus
 return out.set(gain*(.00039*tremor*Math.sin(pulse)+(.00012*cold+.00038*hot)*breath),
  gain*.000105*tremor*Math.sin(.75*pulse+.8))
}

// Peripheral colour, condensation and an intermittent puff of breath.
// The normal view is completely untouched at comfortable temperatures.
export function climateView(room){
 const layer=document.createElement('div')
 layer.id='bridgeWeather'
 layer.setAttribute('aria-hidden','true')
 const puff=document.createElement('div')
 layer.append(puff)
 const caption=document.createElement('div')
 caption.id='cabinRemark';caption.hidden=true;caption.setAttribute('role','status')
 document.body.append(layer,caption)
 let remaining=0,line='',tint=''
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 return (dt,inside,free,remark)=>{
  if(!inside||!free)remaining=0
  if(remark){line=remark;remaining=3.25}
  remaining=Math.max(0,remaining-dt)
  const id=room.restSound?.id
  const speaking=inside&&(id==='drowse'||id==='rise')
  caption.hidden=!speaking&&remaining<=0
  if(speaking){
   const words=id==='drowse'?(isTurkish()?'Biraz uyumam lazım.':'I need to get some sleep.'):
    (isTurkish()?'Pekâlâ, dümene dönelim.':'Alright. Back to the helm.')
   if(caption.textContent!==words)caption.textContent=words
  }
  else if(remaining>0){
   const words=line==='hot'?(isTurkish()?'İçerisi iyice sıcak oldu.':"It's getting hot in here."):(isTurkish()?'Brr… İçerisi buz gibi.':"Brr… It's freezing in here.")
   if(caption.textContent!==words)caption.textContent=words
  }
  const amount=Math.max(room.hot,room.cold)
  layer.hidden=!inside||amount<.002
  if(layer.hidden)return
  const kind=room.hot?'hot':'cold'
  if(tint!==kind){tint=kind;layer.className=kind}
  const motion=reduced.matches?0:1
  layer.style.opacity=amount*(room.hot?.48:.56)
  const t=room.time*1.46/(Math.PI*2)%1
  puff.style.opacity=motion*(room.hot?.11:.31)*Math.sin(Math.PI*Math.min(1,t*1.9))**2
  puff.style.transform='translate('+Math.sin(6*t)*6+'%,'+(-t*76)+'%) scale('+(.46+t*1.4)+')'
 }
}

