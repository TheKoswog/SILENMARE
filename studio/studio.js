const $=id=>document.getElementById(id)
const scenes=[
 ['Open ocean',12,true,'Open ocean from the deck of a fishing trawler, long rolling swells, irregular foam hissing along the hull, immersive natural field recording. No music, speech or engine.'],
 ['Ship engine',10,true,'Slow fishing trawler engine, low mechanical pulses, subtle irregular exhaust, muffled from outside the engine room. No voices or music.'],
 ['Rain',15,true,'Cold rain on a steel deck at sea, fine patter, occasional larger drops hitting railings. No thunder, voices or music.'],
 ['Wave impact',4,false,'One heavy wave slams the port side of a steel trawler, short low impact followed by water cascading back into the ocean.'],
 ['Thunder',9,false,'Single close thunderclap over open water, sharp irregular crack, deep rumbling decay. No rain, music or voices.'],
 ['Hull creak',3,false,'Brief resonant steel hull creak as a large workboat rolls over a swell, stressed metal groaning and releasing.'],
 ['Custom sound',5,false,'']
]
scenes.forEach(([name],i)=>$('preset').add(new Option(name,i)))
let talk=false,pending=false
const drafts=['','Silenmare, this is port control. We hear you. Go ahead.']
async function request(url,data={}){
 const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await res.json()
 if(!res.ok)throw Error(result.error)
 return result
}
function status(text){$('status').textContent=text}
function refresh(){$('generate').disabled=pending||(talk&&!$('voice').value)}
function preset(){
 const [,duration,loop,text]=scenes[$('preset').selectedIndex]
 $('text').value=text;$('duration').value=duration;$('loop').checked=loop
}
async function voices(){
 $('retry').disabled=true
 status('Loading voices…')
 try{
  const voices=await request('/voices')
  $('voice').replaceChildren(...voices.map(v=>new Option(v.name,v.id)))
  status(voices.length?'':'No voices available on this account.')
 }catch(e){status(e.message)}
 finally{$('retry').disabled=false;refresh()}
}
function mode(next){
 if(pending||talk===next)return
 drafts[Number(talk)]=$('text').value
 talk=next
 $('text').value=drafts[Number(talk)]
 $('fx').hidden=talk;$('tts').hidden=!talk;$('duration').disabled=talk
 $('speech').setAttribute('aria-pressed',talk);$('effect').setAttribute('aria-pressed',!talk)
 $('caption').textContent=talk?'Speech text':'Sound description'
 status('');refresh()
 if(talk&&!$('voice').value)voices()
}
function listen(file,play){
 const player=$('player')
 player.hidden=false;player.src='/audio/'+file
 if(play)player.play().catch(()=>status('Press play to listen.'))
}
async function library(){
 const files=await request('/library')
 const list=$('list')
 list.textContent=files.length?'':'No recordings yet.'
 for(const file of files){
  const [stamp,kind]=file.split('-')
  const row=document.createElement('div'),button=document.createElement('button'),link=document.createElement('a')
  row.className='record'
  button.textContent=(kind==='effect'?'Effect':'Speech')+' · '+new Date(+stamp).toLocaleString('en-US')
  button.onclick=()=>listen(file,true)
  link.href='/audio/'+file;link.download=file;link.textContent='Download'
  row.append(button,link);list.append(row)
 }
}
$('create').onsubmit=async e=>{
 e.preventDefault()
 if(pending||!$('text').value.trim())return
 pending=true;refresh();status('Generating audio…')
 try{
  const {file}=await request('/generate',{mode:talk?'speech':'effect',text:$('text').value.trim(),
   duration:$('duration').valueAsNumber,loop:$('loop').checked,voice:$('voice').value})
  listen(file,false);status('Recording ready. Press play to listen.')
  await library()
 }catch(e){status(e.message)}
 finally{pending=false;refresh()}
}
$('effect').onclick=()=>mode(false)
$('speech').onclick=()=>mode(true)
$('retry').onclick=voices
$('preset').onchange=preset
preset()
library().catch(e=>status(e.message))
