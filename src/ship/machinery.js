import {voyageLocal} from '../gameplay/voyage.js'
import * as T from 'three'

// The starter, crankshaft and generator have different response times.
export function starter(random=Math.random){
 const smooth=T.MathUtils.smoothstep
 let state='running',elapsed=0,length=0,misses=0
 const unit={
  get state(){return state},
  get busy(){return length>0},
  get running(){return state==='running'},
  get progress(){return length?Math.min(1,elapsed/length):0},
  rpm:1,voltage:1,puff:0,
  disable(){
   state='broken';length=0;elapsed=0;misses=0
   unit.rpm=unit.voltage=unit.puff=0
  },
  repair(){if(state==='broken')state='off'},
  toggle(){
   if(length||state==='broken')return
   elapsed=0
   if(unit.running){
    state='stopping';length=1.45
    const chance=random()
    misses=chance<.09?2:chance<.3?1:0
   }else if(misses>0){
    misses--;state='cranking';length=1.38
   }else{
    state='starting';length=1.88
   }
   return state
  },
  update(dt){
   if(!length)return
   elapsed+=dt
   const u=unit.progress
   if(state==='stopping'){
    unit.rpm=1-smooth(u,0,.97)
    unit.voltage=1-smooth(u,.11,1)
   }else if(state==='starting'){
    unit.rpm=smooth(u,.41,.86)
    unit.voltage=smooth(u,.49,1)
    unit.puff=1.35*smooth(u,.42,.53)*(1-smooth(u,.57,.92))
   }
   if(u===1){
    state=state==='starting'?'running':state==='stopping'?'off':'failed'
    length=0
   }
  }
 }
 return unit
}

// Helm labels are knots, motion and heating use metres per second.
function speedBand(normal,peak,yellow=Infinity,red=Infinity){
 return {normal,peak,yellow,red,cruise:normal/1.94384,maxSpeed:peak/1.94384,redline:red/1.94384}
}
const standard=speedBand(22,33,18,27),drive=speedBand(30,39,30,34),fullPower=speedBand(45,45)
// Fixed reference for the wake, engine mix and hull response.
export const cruise=standard.cruise
// Heat follows actual time at high engine load. The repair clock uses
// simulated minutes, so changing the displayed hour cannot skip a repair.
export function overload(motor,has=()=>false){
 const limitSeconds=()=>has('boost')?20:15
 const cooling=()=>has('pump')?4:has('cooler')?6:10
 const threshold=()=>has('bypass')?.9:1
 const repairHours=[1,1,24]
 const key='silenmare.engine.repairMinutes',countKey='silenmare.engine.failures'
 let remaining=0,heat=0,failures=0
 try{
  remaining=Math.max(0,Number(voyageLocal().getItem(key))||0)
  // The earlier save format only stored the running repair timer.
  failures=Math.max(remaining?1:0,Math.min(repairHours.length,Math.floor(Number(voyageLocal().getItem(countKey))||0)))
  if(remaining)remaining=Math.min(remaining,repairHours[failures-1]*60)
  // Older saves left the third failure permanently latched after a full repair.
  else if(failures===repairHours.length){failures=0;voyageLocal().removeItem(countKey)}
 }catch{}
 if(remaining)motor.disable()
 function save(){
  try{
   voyageLocal().setItem(countKey,String(failures))
   if(remaining>0)voyageLocal().setItem(key,String(remaining))
   else voyageLocal().removeItem(key)
  }catch{}
 }
 return {
  get limits(){return has('fullPower')?fullPower:has('drive')?drive:standard},
  get heat(){return heat},
  get countdown(){return Math.max(0,threshold()-heat)*limitSeconds()},
  get nextHours(){return repairHours[failures%repairHours.length]},
  get remaining(){return remaining},
  save,
  update(dt,rate,speed,boost){
   if(remaining>0){
    const before=Math.ceil(remaining)
    remaining=Math.max(0,remaining-dt*rate)
    if(remaining<1e-6){
     remaining=0
     if(failures===repairHours.length)failures=0
     motor.repair();save()
     return 'repaired'
    }
    if(Math.ceil(remaining)!==before)save()
    return
   }
   const hot=boost&&motor.running&&speed>=this.limits.redline
   heat=Math.max(0,heat+(hot?dt/limitSeconds():-dt/cooling()))
   if(hot&&heat>=threshold()-1e-8){
    if(has('bypass')){heat=.9;return 'bypass'}
    heat=0;remaining=this.nextHours*60;failures++
    motor.disable();save()
    return 'broken'
   }
  }
 }
}

// Independent exhaust strokes and a short, irregular misfire with a
// soot-rich recovery pulse. Times are measured in simulation seconds.
export function machinery(boat,bulbs){
 const lights=boat.children.filter(l=>l.isPointLight||l.isSpotLight)
 const rnd=Math.random,smooth=T.MathUtils.smoothstep
 let nextMiss=4+4*rnd(),miss=-100,pipe=0,length=.36
 let nextDrop=8+6*rnd(),drop=-100,duration=0,circuit=0
 let last=0,phase=0
 const emission=[0,0]
 return (t,v,accel,sky,sound,supply=1,rpm=supply,puff=0)=>{
  const load=Math.max(0,Math.min(1,v/cruise+.12*accel))
  const dt=t-last
  nextMiss+=dt*(1-supply);nextDrop+=dt*(1-supply)
  phase+=dt*rpm*(2.3+2.4*load)*Math.PI*2;last=t
  if(t>=nextMiss){
   miss=t;pipe=rnd()<.5?0:1;length=.21+.36*rnd()
   nextMiss=t+9+rnd()*22
   sound?.cough(pipe?1:-1,length)
  }
  for(let i=0;i<2;i++){
   const a=t-miss
   const beat=.5+.5*Math.sin(phase+i*2.9+Math.sin(t*.71+i)*.43)
   const recovery=(a-length)/.26
   let amount=(.18+load*.68)*(.52+.76*beat+.21*Math.sin(1.48*t+i*4))
   if(i===pipe){
    if(a<length)amount*=.04
    else amount+=1.58*Math.exp(-recovery*recovery)+.64*Math.exp(-((recovery-1.8)**2)*5)
   }
   emission[i]=rpm*Math.max(0,amount)+puff*(i?.72:1)
  }
  if(t>=nextDrop){
   circuit=(circuit+1+Math.floor(rnd()*3))%4
   drop=t;duration=.37+.86*rnd();nextDrop=t+17+rnd()*34
  }
  const age=t-drop
  const off=smooth(age,0,.085)*(1-smooth(age,duration,duration+.21))
  const rebound=.42*smooth(age,.09,.16)*(1-smooth(age,.16,.24))
  // Mast, bridge, work lamps and stern lights pick up at different voltages.
  const power=id=>smooth(supply,.09*(id+1),.64+.09*(id+1))*(id===circuit?1-off+rebound:1)
  for(const lamp of lights)lamp.intensity*=power(lamp.userData.circuit)
  for(const {bulb,halo,id} of bulbs){
   bulb.material.emissiveIntensity=(.035+1.53*sky.y+1.89*sky.z)*power(id)
   halo.material.opacity*=power(id)
  }
  emission.bridgePower=circuit===1?1-off+rebound:1
  return emission
 }
}
