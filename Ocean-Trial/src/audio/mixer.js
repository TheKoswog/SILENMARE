import {onLanguageChange,t,isTurkish} from '../i18n/i18n.js'
const channels=[
 ['all','Master',80],['sea','Sea and wind',75],['storm','Rain',65],['thunder','Thunder',65],
 ['motor','Ship and engine',76],['deck','Anchor and cargo',78],['radio','Radio',90],
 ['crew','Crew',100],['effects','Creature and impacts',75],['sonar','Sonar',45],['music','Music',65]
]

export function volumePanel(panel,enable){
 const key='atlantic.silenmare.volume',levels={},nodes={}
 let saved={}
 try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
 if(saved.thunder==null)saved.thunder=saved.storm
 const mute=panel.querySelector('#muteAll')
 let restore=saved.restore||80
 for(const [id,name,initial] of channels){
  const row=document.createElement('label'),value=document.createElement('output')
  const slider=document.createElement('input')
  slider.type='range';slider.min=0;slider.max=100;slider.id='vol-'+id
  const caption=document.createTextNode('')
  slider.value=Number.isFinite(saved[id])?saved[id]:initial
  row.append(caption,value,slider);panel.append(row)
  function showPercent(){
   value.textContent=isTurkish()?'%'+slider.value:slider.value+'%'
  }
  function localize(){
   caption.data=t(name)
   showPercent()
   slider.setAttribute('aria-label',t(name))
   if(id==='all')mute.textContent=t(+slider.value?'Mute all':'Unmute')
  }
  localize()
  onLanguageChange(localize)
  function apply(){
   const n=levels[id]=Number(slider.value)
   if(id==='all'){
    if(n)restore=n
    mute.textContent=t(n?'Mute all':'Unmute')
    mute.setAttribute('aria-pressed',String(!n))
   }
   showPercent()
   slider.style.setProperty('--vol',n+'%')
   const node=nodes[id]
   if(node)node.gain.setTargetAtTime(n/100,node.context.currentTime,.035)
  }
  apply()
  slider.oninput=()=>{
   apply()
   try{localStorage.setItem(key,JSON.stringify({...levels,restore}))}catch{}
   enable()
  }
  if(id==='all')mute.onclick=()=>{slider.value=levels.all?0:restore;slider.oninput()}
 }
 return (id,output)=>{
  const node=nodes[id]=output.context.createGain()
  node.gain.value=levels[id]/100
  node.connect(output)
  return node
 }
}
