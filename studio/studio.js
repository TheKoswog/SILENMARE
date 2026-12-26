const $=id=>document.getElementById(id)
const scenes=[
 ['Açık deniz',12,true,'Open ocean from the deck of a fishing trawler, long rolling swells, irregular foam hissing along the hull, immersive natural field recording. No music, speech or engine.'],
 ['Gemi motoru',10,true,'Slow fishing trawler engine, low mechanical pulses, subtle irregular exhaust, muffled from outside the engine room. No voices or music.'],
 ['Yağmur',15,true,'Cold rain on a steel deck at sea, fine patter, occasional larger drops hitting railings. No thunder, voices or music.'],
 ['Dalga çarpması',4,false,'One heavy wave slams the port side of a steel trawler, short low impact followed by water cascading back into the ocean.'],
 ['Gök gürültüsü',9,false,'Single close thunderclap over open water, sharp irregular crack, deep rumbling decay. No rain, music or voices.'],
 ['Gövde gıcırtısı',3,false,'Brief resonant steel hull creak as a large workboat rolls over a swell, stressed metal groaning and releasing.'],
 ['Özel ses',5,false,'']
]
scenes.forEach(([name],i)=>$('preset').add(new Option(name,i)))
let talk=false,pending=false
const drafts=['','Silenmare, burası liman kontrol. Sizi duyuyoruz, devam edin.']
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
 status('Sesler alınıyor…')
 try{
  const voices=await request('/voices')
  $('voice').replaceChildren(...voices.map(v=>new Option(v.name,v.id)))
  status(voices.length?'':'Hesapta kullanılabilir ses bulunamadı.')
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
 $('caption').textContent=talk?'Okunacak metin':'Ses tarifi'
 status('');refresh()
 if(talk&&!$('voice').value)voices()
}
function listen(file,play){
 const player=$('player')
 player.hidden=false;player.src='/audio/'+file
 if(play)player.play().catch(()=>status('Dinlemek için oynat düğmesine bas.'))
}
async function library(){
 const files=await request('/library')
 const list=$('list')
 list.textContent=files.length?'':'Henüz kayıt yok.'
 for(const file of files){
  const [stamp,kind]=file.split('-')
  const row=document.createElement('div'),button=document.createElement('button'),link=document.createElement('a')
  row.className='record'
  button.textContent=(kind==='efekt'?'Efekt':'Konuşma')+' · '+new Date(+stamp).toLocaleString('tr-TR')
  button.onclick=()=>listen(file,true)
  link.href='/audio/'+file;link.download=file;link.textContent='İndir'
  row.append(button,link);list.append(row)
 }
}
$('create').onsubmit=async e=>{
 e.preventDefault()
 if(pending||!$('text').value.trim())return
 pending=true;refresh();status('Ses oluşturuluyor…')
 try{
  const {file}=await request('/generate',{mode:talk?'konusma':'efekt',text:$('text').value.trim(),
   duration:$('duration').valueAsNumber,loop:$('loop').checked,voice:$('voice').value})
  listen(file,false);status('Kayıt hazır. Dinlemek için oynat düğmesine bas.')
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
