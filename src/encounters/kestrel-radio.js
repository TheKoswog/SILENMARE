import {isTurkish,t} from '../i18n/i18n.js'
import captain from '../../assets/audio/kestrel-captain.ogg'
import hail from '../../assets/audio/kestrel-hail.ogg'
import order from '../../assets/audio/kestrel-order.ogg'
import captainTR from '../../assets/audio/kestrel-captain-tr.ogg'
import hailTR from '../../assets/audio/kestrel-hail-tr.ogg'
import orderTR from '../../assets/audio/kestrel-order-tr.ogg'

const lines=['A warship? What the hell is it doing out here?',
 'What are you doing out here, you rat?','Light them up!']

export function kestrelRadio(){
 const box=document.getElementById('vantaCall')
 const label=box.querySelector('small'),subtitle=box.querySelector('span')
 const takes=[]
 let context,crewBus,vhfBus,playing,signal=null,elapsed=0
 function connect(ac,crew,radio){
  context=ac;crewBus=crew;vhfBus=radio
  const sources=[captain,hail,order,captainTR,hailTR,orderTR]
  sources.forEach((data,i)=>{
   ac.decodeAudioData(data.slice().buffer).then(buffer=>{
    const wave=buffer.getChannelData(0),block=Math.ceil(buffer.sampleRate/25)
    const levels=new Float32Array(Math.ceil(wave.length/block))
    for(let j=0;j<wave.length;j++){
     const k=Math.floor(j/block)
     levels[k]=Math.max(levels[k],Math.abs(wave[j]))
    }
    takes[i]={buffer,levels}
   }).catch(()=>console.warn('Kestrel speech unavailable',i))
  })
 }
 function stop(){
  playing?.source.stop()
  playing=null
 }
 function clear(){
  stop();signal=null;box.hidden=true
 }
 function show(id,time,audible){
  const key=id+(isTurkish()?3:0),take=takes[key]
  const name=t(id?'VHF 16 · Kestrel 09 · Commander':'Captain'),line=t(lines[id])
  if(box.hidden||subtitle.textContent!==line){
   label.textContent=name;subtitle.textContent=line;box.hidden=false
  }
  const sampleIndex=Math.floor(time*25),levels=take?.levels
  signal=id?{channel:'16',name,line,receiving:true,sampleIndex,levels,level:.58+.4*(levels?.[sampleIndex]||0)}:null
  // Keep the subtitle, handset and voice on the same clock across a pause.
  if(!audible||playing?.key!==key)stop()
  if(!audible||playing||!take||time>=take.buffer.duration)return
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=take.buffer
  gain.gain.value=id===2?1.08:id===1?1:1.04
  source.connect(gain).connect(id?vhfBus:crewBus)
  source.start(0,time)
  playing={key,source}
 }
 function update(dt,shot,muted){
  const tr=isTurkish(),start=tr?3.14:3.98
  elapsed+=dt
  if(shot!==null&&shot>=3.17&&shot<5.05)show(2,shot-3.17,dt>0&&!muted)
  else if(shot!==null&&shot>=0)clear()
  else if(elapsed<start-.15)show(0,elapsed,dt>0&&!muted)
  else if(elapsed>=start&&elapsed<start+3)show(1,elapsed-start,dt>0&&!muted)
  else clear()
 }
 return {connect,update,clear,reset(){elapsed=0;clear()},
  get remaining(){return Math.max(0,(isTurkish()?6.42:7.28)-elapsed)},
  get speaking(){return !box.hidden},get signal(){return signal}}
}
