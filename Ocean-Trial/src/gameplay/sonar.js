import deep from '../../assets/audio/sonar-deep.ogg'
import near from '../../assets/audio/sonar-near.ogg'
import echo from '../../assets/audio/sonar-return.ogg'

export function sounder(ac,output){
 const clips=[deep,near,echo].map((data,i)=>{
  const clip={gain:[.96,.4,.49][i]}
  ac.decodeAudioData(data.slice().buffer).then(buffer=>{clip.buffer=buffer})
   .catch(()=>console.warn('Sonar audio unavailable.',i))
  return clip
 })
 let previous=-1,next=0,last=-Infinity
 return (time,distance,pan,manual)=>{
  if(ac.state!=='running'||time-last<2.4)return false
  if(!manual&&(!Number.isFinite(distance)||time<next))return false
  const preferred=distance<60?1:distance<180?2:0
  const index=previous<0?preferred:(previous+1)%clips.length
  const clip=clips[index]
  if(!clip.buffer)return false
  const source=ac.createBufferSource(),level=ac.createGain(),direction=ac.createStereoPanner()
  source.buffer=clip.buffer
  source.playbackRate.value=.974+.052*Math.random()
  level.gain.value=clip.gain*(distance<60?1:.76)
  direction.pan.value=pan*.46
  source.connect(level).connect(direction).connect(output)
  source.start()
  previous=index;last=time
  next=time+(distance<60?10:16)+Math.random()*5
  return true
 }
}
