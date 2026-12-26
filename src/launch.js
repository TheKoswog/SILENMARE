// Runs before the game bundle, including when opened directly from disk.
;(()=>{
 const screen=document.getElementById('launch')
 const el=id=>document.getElementById(id)
 const status=screen.querySelector('.launchStatus'),stage=status.querySelector('span'),label=status.querySelector('output'),retry=status.querySelector('a')
 const film=el('openingFilm'),skip=el('skipFilm'),sound=el('titleSound')
 const surf=el('titleSurf'),sea=el('marinerLoop')
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 let soundWanted=true
 let volume={}
 try{volume=JSON.parse(localStorage.getItem('silenmare.volume'))||{}}catch{}
 surf.volume=Math.min(1,Math.max(0,.55*(volume.all||volume.restore||80)*(volume.sea??75)/10000))
 const field=el('captainName'),flag=el('captainFlag'),icon=screen.querySelector('.flagField img'),button=el('sail')
 let tr=false,done=false,playing=true,ready=false,started=false
 try{tr=localStorage.getItem('silenmare.language')==='tr'}catch{}
 const say=(en,turkish)=>tr?turkish:en
 const board=screen.querySelector('.ranking')
 const story=el('missionText')
 let typing
 function tellStory(){
  clearTimeout(typing)
  const line=say('You command the Mariner for OSWO. Find the company’s sunken ships. Recover their secret cargo containers. Make it back alive.','OSWO emrindeki Mariner’ın kaptanısın. Şirketin batan gemilerini bul. Gizli kargo konteynerlerini topla. Sağ dön.')
  const text=story.firstElementChild
  story.dataset.line=line
  story.setAttribute('aria-label',line)
  let i=matchMedia('(prefers-reduced-motion: reduce)').matches?line.length:0
  function type(){
   if(started)return
   text.textContent=line.slice(0,++i)
   story.classList.toggle('typing',i<line.length)
   if(i<line.length)typing=setTimeout(type,line[i-1]==='.'?430:38)
  }
  type()
 }
 function indicate(on){sound.setAttribute('aria-pressed',String(on))}
 // Autoplay can be denied independently of the player's mute preference.
 function unlock(){
  if(!soundWanted||started)return
  if(playing){
   if(film.muted){film.muted=false;film.play().then(()=>indicate(true),()=>{film.muted=true;indicate(false)})}
  }else if(surf.paused&&!document.hidden){
   surf.play().then(()=>indicate(true),()=>indicate(false))
  }
 }
 function playSea(){
  if(playing||started)return
  if(document.hidden||still.matches){sea.pause();return}
  if(!sea.src)sea.src='assets/brand/mariner-loop.mp4'
  sea.play().catch(()=>{})
 }
 function visibility(){
  if(document.hidden)surf.pause()
  else if(!playing)unlock()
  playSea()
 }
 sea.onplaying=()=>sea.classList.add('running')
 sea.onerror=()=>sea.classList.remove('running')
 still.addEventListener('change',playSea)
 document.addEventListener('visibilitychange',visibility)
 screen.addEventListener('pointerdown',event=>{if(!sound.contains(event.target))unlock()})
 let resolveIntro
 screen.introDone=new Promise(resolve=>{resolveIntro=resolve})
 function endFilm(){
  if(!playing)return
  playing=false
  film.pause()
  film.hidden=skip.hidden=true
  screen.classList.add('menu')
  playSea()
  unlock()
  resolveIntro()
  tellStory()
 }
 film.onended=film.onerror=skip.onclick=endFilm
 if(film.error)endFilm()
 else film.play().catch(()=>{
  if(!playing)return
  film.muted=true
  indicate(false)
  film.play().catch(endFilm)
 })
 sound.onclick=()=>{
  soundWanted=sound.getAttribute('aria-pressed')!=='true'
  if(soundWanted)unlock()
  else{film.muted=true;surf.pause();indicate(false)}
 }
 const codes='ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw'.split(' ')
 let profile={}
 try{profile=JSON.parse(localStorage.getItem('silenmare.captain')||'{}')||{}}catch{}
 field.value=profile.name||''

 const validName=name=>/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{1,17}$/u.test(name)
 const username=()=>field.value.trim().normalize('NFC')
 function validate(){
  if(flag.value)icon.src='assets/flags/'+flag.value+'.svg'
  icon.hidden=!flag.value
  const valid=validName(username())
  button.disabled=!ready||!valid||!flag.value
  el('profileNote').textContent=field.value&&!valid?say('Use 2–18 letters, numbers, spaces or . _ -','2–18 karakter kullan. Harf, sayı, boşluk ve . _ - geçerli.'):say('Your name and flag appear in the rankings.','Adın ve bayrağın sıralamada görünür.')
 }
 field.oninput=flag.onchange=validate
 const online=location.protocol!=='file:'
 async function api(data){
  const options=data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{}
  const response=await fetch('/api/captains',{...options,cache:'no-store',signal:AbortSignal.timeout(6500)})
  if(!response.ok)throw Error('Score service '+response.status)
  return response.json()
 }
 async function rankings(){
  const note=el('rankingNote')
  if(!online){note.textContent=say('Online rankings unavailable offline.','Sıralama çevrimiçi sürümde görünür.');return}
  try{
   const rows=await api()
   const list=el('leaders')
   list.replaceChildren()
   for(const row of rows.slice(0,5)){
    const li=document.createElement('li'),image=new Image(24,18),name=document.createElement('span'),total=document.createElement('b')
    if(codes.includes(row.flag))image.src='assets/flags/'+row.flag+'.svg'
    image.alt=row.flag.toUpperCase()
    name.textContent=row.name
    total.textContent=row.containers
    li.append(image,name,total)
    list.append(li)
   }
   note.textContent=rows.length?'':say('No cargo recovered yet.','Henüz konteyner toplanmadı.')
  }catch{note.textContent=say('Rankings unavailable','Sıralama yüklenemedi')}
 }
 setInterval(()=>{if(!document.hidden)rankings()},20000)
 let nextReceipt
 screen.recordContainer=()=>{
  if(!online||!nextReceipt)return
  nextReceipt=nextReceipt.then(async previous=>{
   const {receipt}=previous||await api(profile)
   const result=await api({action:'collect',receipt})
   rankings()
   return result
  }).catch(()=>{console.warn('Container could not be recorded')})
 }
 let currentStep=0
 const stageText=()=>say(['Loading','Downloading','Preparing ship','Preparing sea','Ready to sail'],['Yükleniyor','Dosyalar indiriliyor','Gemi hazırlanıyor','Deniz hazırlanıyor','Seyre hazır'])[currentStep]
 const languages=screen.querySelectorAll('.launchLang button')
 function language(lang){
  tr=lang==='tr'
  screen.lang=lang
  board.lang=lang
  el('rankingTitle').textContent=say('Top 5 captains','İlk 5 kaptan')
  board.querySelector('.rankingHead span').textContent=say('Captain','Kaptan')
  board.querySelector('.rankingHead span:last-child').textContent=say('Containers','Konteyner')
  rankings()
  if(started)return
  for(const b of languages)b.setAttribute('aria-pressed',String(b.lang===lang))
  el('nameLabel').textContent=say('Username','Kullanıcı adı')
  el('flagLabel').textContent=say('Flag','Bayrak')
  field.placeholder=say('Your callsign','Kaptan adın')
  button.querySelector('span').textContent=say('Hold to start','Başlatmak için basılı tut')
  skip.textContent=say('Skip','Atla')
  sound.setAttribute('aria-label',say('Sound','Ses'))
  retry.textContent=say('Retry','Tekrar dene')
  stage.textContent=stageText()
  const selected=flag.options.length?flag.value:profile.flag
  const countries=new Intl.DisplayNames([lang],{type:'region'})
  flag.replaceChildren(new Option(say('Select flag','Bayrak seç'),''))
  for(const [name,code] of codes.map(c=>[countries.of(c.toUpperCase()),c]).sort((a,b)=>a[0].localeCompare(b[0],lang)))flag.add(new Option(name,code))
  if(codes.includes(selected))flag.value=selected
  validate()
  if(!playing)tellStory()
 }
 for(const b of languages)b.onclick=()=>{
  if(screen.lang===b.lang)return
  try{localStorage.setItem('silenmare.language',b.lang)}catch{}
  document.querySelector('#language [lang="'+b.lang+'"]')?.click()
  language(b.lang)
 }
 new MutationObserver(()=>{if(started)language(document.documentElement.lang)}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
 language(tr?'tr':'en')
 screen.progress=(step,percent)=>{
  if(done)return
  currentStep=step
  stage.textContent=stageText()
  label.textContent=percent==null?'':percent+'%'
  screen.style.setProperty('--loaded',(percent||0)/100)
 }
 screen.fail=host=>{
  if(done)return
  done=true
  endFilm()
  screen.classList.add('stopped')
  label.textContent=host?'Play at '+host:(tr?'Oyun yüklenemedi.':'Unable to load game.')
  retry.hidden=!!host
  window.removeEventListener('error',onError,true)
 }
 function onError(event){
  if(event.target instanceof HTMLScriptElement||
     (event.target===window&&event.filename===document.scripts[document.scripts.length-1].src))screen.fail()
 }
 window.addEventListener('error',onError,true)
 let onStart,primeAudio,holdFrame,held=false
 function cancel(){
  held=false
  cancelAnimationFrame(holdFrame)
  button.style.setProperty('--hold','0%')
 }
 function begin(){
  if(button.disabled||started||held)return
  primeAudio()
  held=true
  const then=performance.now()
  function tick(){
   if(!held||started)return
   const progress=Math.min(1,(performance.now()-then)/1300)
   button.style.setProperty('--hold',progress*100+'%')
   if(progress<1){holdFrame=requestAnimationFrame(tick);return}
   started=true
   button.disabled=true
   clearTimeout(typing)
   document.body.append(board)
   document.querySelector('footer nav').prepend(el('socialLinks'))
   profile={action:'join',name:username(),flag:flag.value}
   try{localStorage.setItem('silenmare.captain',JSON.stringify(profile))}catch{}
   if(online)nextReceipt=api(profile).then(result=>{rankings();return result}).catch(()=>null)
   window.removeEventListener('blur',cancel)
   window.removeEventListener('keydown',keys,true)
   window.removeEventListener('keyup',keys,true)
   screen.classList.add('leaving')
   document.removeEventListener('visibilitychange',visibility)
   still.removeEventListener('change',playSea)
   sea.pause()
   sea.removeAttribute('src')
   sea.load()
   const fade=setInterval(()=>{
    surf.volume=Math.max(0,surf.volume-.045)
    if(!surf.volume){clearInterval(fade);surf.pause()}
   },40)
   onStart(soundWanted)
   setTimeout(()=>screen.remove(),matchMedia('(prefers-reduced-motion: reduce)').matches?0:520)
  }
  tick()
 }
 button.onpointerdown=e=>{
  if(e.button||held)return
  button.setPointerCapture(e.pointerId)
  begin()
 }
 button.onpointerup=button.onpointercancel=button.onlostpointercapture=button.onblur=cancel
 window.addEventListener('blur',cancel)
 function keys(e){
  if(e.type==='keydown'&&!e.repeat&&e.target!==sound)unlock()
  if(playing&&e.key==='Escape')endFilm()
  if(e.target===button&&['Enter',' '].includes(e.key)){
   e.preventDefault()
   if(e.type==='keyup')cancel()
   else if(!e.repeat)begin()
  }
  if(e.key==='Tab'){
   const controls=[...screen.querySelectorAll('button:not(:disabled),input,select,a')].filter(node=>node.offsetWidth)
   if(e.type==='keydown'&&controls.length){
    e.preventDefault()
    const index=controls.indexOf(document.activeElement)
    controls[(index+(e.shiftKey?-1:1)+controls.length)%controls.length].focus()
   }
  }
  e.stopImmediatePropagation()
 }
 window.addEventListener('keydown',keys,true)
 window.addEventListener('keyup',keys,true)
 screen.finish=async (sail,prime)=>{
  await screen.introDone
  if(done)return
  screen.progress(4,100)
  done=true
  window.removeEventListener('error',onError,true)
  onStart=sail
  primeAudio=prime
  ready=true
  validate()
  status.hidden=true
  button.hidden=false
 }
 screen.progress(0)
})()
