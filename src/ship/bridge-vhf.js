import {isTurkish} from '../i18n/i18n.js'

// Port desk receiver. The display is bonded to the glass in the Blender
// housing. Audio levels and words come from the active transmission.
export function transceiver(parts,screen,hit){
 const {Transceiver:unit,ChannelSelect,ReceiverKey}=parts
 const lcd=screen(unit,-.019,.007,.0134,.144,.082,720,410)
 const {p,map,print}=lcd
 const ivory='#e3f0e8',green='#87fad0',teal='#78b7b8',amber='#ffbf6b'
 hit('vhfFocus',unit,-.019,.007,.014,.149,.09)
 hit('vhfHandset',unit,-.143,0,.064,.05,.168)
 hit('vhfDial',unit,.081,.023,.046,.043,.046)
 const labels=['◀','▶','▶ Ⅱ','LOG'],buttons=[]
 const lamp=screen(unit,.081,-.001,.0085,.005,.005,32,32,true)
 lamp.p.fillStyle='#fff';lamp.p.fillRect(0,0,32,32)
 for(const [i,id] of ['vhfPrev','vhfNext','vhfPlay','vhfLog'].entries()){
  const x=-.075+.037*i
  const button=parts['VhfKey'+i]
  buttons.push({button,id})
  const k=screen(button,0,0,.0033,.028,.012,140,60,false,true)
  k.print(labels[i],70,31,i===3?32:37,ivory,'center','Segoe UI Symbol,Arial')
  hit(id,unit,x,-.05,.017,.036,.024)
 }
 const badge=screen(unit,.081,-.053,.0087,.037,.009,256,64,false,true)
 badge.print('OSWO   /   16',128,33,32,'#9baeb2')
 const mark=screen(unit,.081,.054,.0087,.031,.008,200,52,false,true)
 mark.print('CH   /   SEL',100,26,29,'#bcc8c9')
 const sources=['vantaCall','captainLine','briefingLine','crewLine','foundCrew','cabinRemark','rxArrival'].map(id=>document.getElementById(id))
 const log=[]
 let page=-1,prior='',last='',lang,previousChannel,travel=0,activeKey='',detent=0
 function action(id){
  if(!id.startsWith('vhf')&&id!=='radio')return
  activeKey=id;travel=0
  if(['vhfDial','vhfNext','radio','vhfPrev'].includes(id))detent+=id==='vhfPrev'?.4:-.4
  if(id==='vhfLog')page=page>=log.length-1?-1:page+1
  else if(['vhfNext','vhfPrev','vhfDial','vhfPlay','vhfHandset'].includes(id))page=-1
 }
 function rule(y){p.fillStyle='#31545a';p.fillRect(24,y,672,2)}
 function message(line){
  let size=39,rows
  do{
   rows=[''];p.font='500 '+size+'px Bahnschrift,Arial'
   for(const word of line.split(/\s+/)){
    const next=(rows.at(-1)+' '+word).trim()
    if(p.measureText(next).width>664&&rows.at(-1))rows.push(word)
    else rows[rows.length-1]=next
   }
   if(rows.length<=3)break
   size-=2
  }while(size>=22)
  p.fillStyle=ivory;p.textAlign='left';p.textBaseline='middle'
  rows.slice(0,3).forEach((r,i)=>p.fillText(r,28,241+(i-(Math.min(3,rows.length)-1)/2)*(size+6),664))
 }
 function animate({dt,pressed}){
  // The index finger makes contact after reaching the desk.
  travel=pressed===activeKey?Math.min(.25,travel+dt):travel+dt
  const depression=Math.max(0,Math.min(1,(travel-.15)*12,(.38-travel)*12))
  for(const {button,id} of buttons)button.position.z=.012-(activeKey===id?.0018*depression:0)
  ReceiverKey.position.z=.057-(activeKey==='vhfHandset'?.0026*depression:0)
  ChannelSelect.rotation.z+=(detent-ChannelSelect.rotation.z)*(1-Math.exp(-dt*10))
 }
 function update({clock,day},vhf){
  const tr=isTurkish()
  if(lang!==tr){lang=tr;page=-1;log.length=0;prior=''}
  const {receiving,channel,level,levels,sampleIndex,queued,name,pending,paused}=vhf
  let speaker=name,line=vhf.line
  lamp.plane.material.color.set(receiving?0x59ffc4:pending?0xffac45:0x415559)
  const source=receiving?null:sources.find(el=>el.id==='rxArrival'?el.classList.contains('visible'):!el.hidden)
  if(source){
   speaker=source.querySelector('small')?.textContent||(tr?'Kaptan':'Captain')
   line=source.querySelector('span')?.textContent||source.textContent
  }
  const key=line&&line!=='…'?speaker+'|'+line:''
  if(key&&key!==prior){
   log.unshift({clock,speaker,line})
   if(log.length>12)log.pop()
   if(page>=0)page=Math.min(page+1,log.length-1)
  }
  prior=key
  if(receiving&&previousChannel!==channel)page=-1
  previousChannel=receiving?channel:null
  const record=log[page]
  const sig=[tr,clock,speaker,line,channel,pending,paused,queued,page,record?.line,receiving?sampleIndex:-1].join('/')
  lcd.plane.material.color.setScalar(.62+.38*day)
  if(last===sig)return
  last=sig
  const mode=receiving?'RX':source?'IC':paused?'II':pending?'CALL':'SCAN'
  const accent=receiving||source?green:pending?amber:teal
  p.fillStyle='#071718';p.fillRect(0,0,720,410)
  p.fillStyle='#173137';p.fillRect(0,0,720,62)
  print('VHF',24,33,30,ivory,'left')
  print(channel,112,32,44,amber,'left','Consolas')
  print(mode,239,33,29,accent,'left')
  for(let i=0;i<7;i++){
   p.fillStyle=level>(i+.35)/7?green:'#39585b'
   p.fillRect(347+i*17,47-(9+i*4),12,9+i*4)
  }
  print(clock,694,33,31,ivory,'right','Consolas')
  const title=record?.speaker||speaker||(tr?'Kıyı dinleme':'Coast watch')
  print(title,26,108,35,record?amber:accent,'left')
  print(record?record.clock:source?'INT':pending?(tr?'YENİ':'NEW'):receiving?'RX':'DSC',694,108,26,teal,'right')
  rule(149);rule(328)
  message(record?.line||line||(pending?(tr?'Yeni çağrı · Ahizeye dokun':'New call · Tap handset'):
   paused?(tr?'Yayın duraklatıldı':'Playback paused'):
   name?(tr?'Tekrar dinlemek için ahizeye dokun':'Tap handset to replay'):
   tr?'Sinyal bekleniyor':'Listening for calls'))
  if(record)print('LOG   '+(page+1)+' / '+log.length,26,372,26,amber,'left')
  else if(levels){
   for(let i=0;i<75;i++){
    const h=2+26*(levels[sampleIndex-74+i]||0)
    p.fillStyle=green;p.fillRect(28+i*6,370-h,4,h*2)
   }
  }else print((tr?'ÇAĞRI  ':'CALLS  ')+queued,26,371,25,pending?amber:teal,'left')
  print('OSWO   •   VHF',694,371,23,teal,'right')
  map.needsUpdate=true
 }
 return {update,action,animate}
}
