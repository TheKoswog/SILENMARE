// Equipment drawings in a common 240 × 120 drafting frame.
const path=d=>'<path d="'+d+'"/>'
const circle=(x,y,r)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'"/>'
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const transform=(t,body)=>'<g transform="'+t+'">'+body+'</g>'
const fine=body=>'<g class="fine">'+body+'</g>'
const solid=d=>'<path class="plateFill" d="'+d+'"/>'
const hatch=d=>'<path fill="url(#planHatch)" d="'+d+'"/>'
// Sepia engravings share a 120 × 120 frame, independent of the equipment plates.
const shade=(d,opacity=.28)=>'<path fill="currentColor" fill-opacity="'+opacity+'" d="'+d+'"/>'
const etch=d=>'<path fill="currentColor" stroke="none" d="'+d+'"/>'
const radial=(n,body)=>repeat(n,i=>transform('rotate('+i*360/n+' 60 60)',body))
function sails(x,y,k){
 return transform('translate('+x+' '+y+') scale('+k+')',
  path('M0 0V78M-8 13H9M-12 31H13M-15 52H16M-12 75H16')+
  shade('M0 1C-5-1-8 5-15 3Q-10 8 0 5Z',.84)+
  shade('M-7 13Q-13 23-8 29Q-1 26 10 29Q4 25 7 13ZM-10 31Q-16 39-12 50Q-2 46 13 50Q7 43 10 31ZM-12 52Q-19 65-11 73Q-2 69 15 73Q9 63 13 52Z',.13)+
  etch('M-7 13Q-12 25-3 27L-8 29Q-13 23-7 13ZM-10 31Q-15 46-6 48L-12 50Q-16 39-10 31ZM-12 52Q-17 68-5 71L-11 73Q-19 65-12 52ZM-3 10H3L2 12H-2Z')+
  fine(path('M-7 13Q-3 8 0 4L7 13M-10 31L-7 13M10 31 7 13M-12 52-10 31M13 52 10 31M-12 75V52M16 75 13 52M-12 33H13M-14 54H15')+
   repeat(5,i=>transform('translate('+i*3.1+' 0)',path('M-6 14q-5 9 0 14M-8 32q-5 9-1 16M-10 53q-5 11 1 18')))))
}
function tallShip(){
 return fine(path('M6 77 30 25 58 8 86 18 116 70M10 76 58 8 110 78M24 79 30 28 43 82M71 82 86 24 98 82M47 82 58 11 67 83')+
  shade('M90 33Q100 53 113 70L96 74Q99 58 90 33ZM12 73Q21 61 21 48L9 70Z')+
  path('M93 46Q102 68 98 72M96 49Q105 66 102 71M18 57 14 69'))+
  sails(30,24,.74)+sails(86,17,.84)+sails(58,6,1)+
  path('M9 76L34 81H88L118 70M11 79 8 74 24 76 28 81M97 80V76L111 73')+
  shade('M10 78Q55 90 112 77L99 95Q65 101 26 96L16 89Z')+
  etch('M10 78Q55 90 112 77L109 81Q62 93 12 81ZM21 93Q60 100 101 92L98 96Q65 101 26 96Z')+
  fine(path('M13 83Q58 94 108 82M20 90Q60 98 102 90M26 94Q60 100 99 94M13 84 22 86 22 91M14 76V79M18 76V80M22 76V80')+
   repeat(12,i=>circle(29+i*6,92-(i-5.5)**2*.098,.93))+
   repeat(10,i=>path('M'+(33+6*i)+' 81v2'))+
   path('M1 99q12-3 19-1t20 1 22 0 21-1 21 0 14-1M8 103q12-4 22-1t27 0 19 1 19-1 19 0M18 106q10-3 21-1t18 0 19 1 19-2M32 110q9-2 22-1t23 0'))
}
const fouledAnchor='M57 27 53 91Q31 88 22 65l12 2-23-20-4 30 10-8q8 29 43 40 33-11 43-40l10 8-4-30-23 20 12-2Q88 88 67 91L63 27Z'
const cable='M49 5C23 30 98 28 80 50S26 61 42 82 88 93 76 115'
function stockAnchor(){
 return transform('rotate(-17 60 60)',
  circle(60,18,10)+circle(60,18,6)+fine(circle(60,18,8.5))+
  shade(fouledAnchor)+
  etch('M60 28H63L67 91 60 96ZM7 77 11 47 19 65Q31 94 60 102 89 94 101 65L109 47 113 77 103 69Q93 98 60 109 25 98 17 69Z')+
  shade('M27 33H93V40H27ZM31 31H35V42H31ZM85 31H89V42H85Z',.5)+
  fine(path('M58 44 56 94Q31 91 20 67M64 94Q89 91 100 67M11 48L29 64M109 48L91 64M60 29V99M27 38H93M27 34H93')+
   repeat(8,i=>path('M'+(39+5.5*i)+' 35l-2 2')))+
  '<path d="'+cable+'" stroke-width="3.5"/><path d="'+cable+'" stroke="#f9e8c9" stroke-width="1.8" stroke-linecap="butt" stroke-dasharray="1.35 .5"/>')
}
function shipsWheel(){
 return shade('M60 19a41 41 0 1 1 0 82 41 41 0 1 1 0-82M60 27a33 33 0 1 0 0 66 33 33 0 1 0 0-66')+
  circle(60,60,38)+fine(circle(60,60,40)+circle(60,60,34.5))+
  radial(8,shade('M57 19V15C56 13 52 2 60 2S64 13 63 15V19ZM56 27Q60 33 57 37T57 43L56 49H64L63 43Q65 40 63 37T64 27Z')+
   etch('M60 2Q68 2 63 15H61Q64 6 60 2ZM61 29H64Q60 33 63 37T63 43L64 49H61Z')+
   circle(60,23,1.5)+fine(circle(60,23,2.6)+path('M56 16H64M56 18H64M55 29H65M56 31H64M56 43H64M55 46H65M59 31V42M60 5Q57 6 59 13M64 21Q77 23 84 29M64 25Q74 26 82 32M73 22 70 29')))+
  circle(60,60,12)+circle(60,60,10.5)+circle(60,60,7)+shade('M60 55 64.5 57.5V62.5L60 65 55.5 62.5V57.5Z',.7)+
  radial(8,circle(60,51.3,.65))
}
function telegraph(angle){
 return circle(60,60,54)+circle(60,60,50)+circle(60,60,36)+circle(60,60,33)+
  fine(radial(48,path('M60 10v6'))+radial(12,path('M60 10v10')))+
  transform('rotate('+angle+' 60 60)',shade('M55 61 60 15 65 61 60 83Z',.55)+path('M55 61 60 15 65 61 60 83Z'))+
  circle(60,60,7)+circle(60,60,3)+path('M35 68 26 60l9-8M85 68l9-8-9-8')
}
function compassRose(){
 return circle(60,60,50)+circle(60,60,47)+circle(60,60,31)+circle(60,60,7)+
  fine(radial(72,path('M60 10v3'))+radial(8,path('M60 10v8')))+
  radial(4,path('M60 1 67 53 60 60 53 53Z')+shade('M60 1 60 60 53 53Z',.5)+
   path('M90 30 74 53 67 53 67 46Z')+shade('M90 30 67 46 67 53Z',.4))
}
export const emblems=[
 tallShip(),stockAnchor(),shipsWheel(),
 circle(60,60,54)+circle(60,60,50)+circle(60,60,35)+circle(60,60,18)+path('M60 2v116M2 60h116')+
 shade('M60 60V10A50 50 0 0 1 95 25Z')+circle(42,78,3)+circle(85,47,2)+
 fine(radial(12,path('M60 6v6M60 17v6M60 31v4'))+radial(60,path('M60 6v2'))+path('M20 20 100 100M20 100 100 20')),
 compassRose(),
]
const wheel=(x,y,r)=>transform('translate('+x+' '+y+')',
 circle(0,0,r)+circle(0,0,r*.87)+circle(0,0,r*.36)+circle(0,0,r*.23)+
 repeat(8,i=>transform('rotate('+45*i+')',circle(0,r*.69,1.35)))+
 fine(repeat(8,i=>transform('rotate('+45*i+')',path('M-2 '+r*.37+'v'+r*.18+'h4v-'+r*.18)))))
function crate(){
 return solid('M55 36 147 21 184 36V83L92 101 55 85Z')+
 hatch('M55 36 92 50V101L55 85Z')+path('M55 36 92 50l92-14M92 50v51M55 49l37 14 92-15M55 80l37 16 92-18M64 39v13m18-6v13m41 0v30m34-36v29M96 62v33m84-46v29')+
 repeat(2,i=>transform('translate('+i*56+' '+(-i*8.5)+')',solid('M69 34 76 33 113 47V97L106 98V48Z')+circle(109.5,53,1)+circle(109.5,91,1)))+
 solid('M129 53l17-3v10l-17 3Z')+path('M133 56l9-1m-6 3v2')+
 fine(path('M58 41 89 53M59 53l29 12M99 53l78-12M97 90l83-15M77 33l34-5 35 14M63 60l19 8v6l-19-8Z'))
}
function drum(){
 return path('M54 86h132v8H54zM60 86l8-28m32 28-8-28m60 28 6-28m20 28-6-28M79 27h83a29 29 0 0 1 0 58H79M158 28q29 28 0 56')+
 hatch('M96 39h66v34H96Z')+repeat(13,i=>transform('translate('+i*4.6+' 0)',path('M104 38q10 18 0 36')))+
 solid('M79 27a29 29 0 1 0 .01 0Z')+wheel(79,56,29)+path('M75 52h8v8h-8zM152 75v20l-4 4m4-4 4 4')
}
function cooler(){
 return solid('M66 25h108v68H66z')+path('M62 32h116v5H62zm0 44h116v5H62zM76 25V15h18v10m52 68v9h18v-9M58 43h8m-8 26h8m108-26h8m-8 26h8')+
 repeat(16,i=>transform('translate('+i*6+' 0)',path('M73 39v35m2-35v35')))+fine(path('M69 90h102M69 29h102M70 20h30m39 79h30'))
}
function anchor(){
 return circle(120,22,9)+circle(120,22,5)+solid('M117 31h6l2 56q21-3 29-19l-9 2 18-18 2 24-6-5q-9 18-30 23l-9 7-9-7q-21-5-30-23l-6 5 2-24 18 18-9-2q8 16 29 19Z')+
 hatch('M120 33h3l2 54q22-4 29-19-11 24-34 24Z')+solid('M93 37h54v6H93Z')+circle(92,40,4)+circle(148,40,4)+fine(path('M120 45v49M80 61q7 22 33 29m47-29q-7 22-33 29'))
}
const art={
 filter:()=>path('M74 26h92l-36 42v21l-20 9V68ZM88 42h64M110 68h20M148 77h22')+circle(159,77,16)+fine(repeat(6,i=>path('M'+(100+i*8)+' 43l3 11'))),
 study:()=>path('M120 38Q99 23 70 30v60q29-7 50 8 21-15 50-8V30q-29-7-50 8v60M147 40l-15 23h14l-7 17 20-25h-14z')+fine(repeat(5,i=>path('M80 '+(42+8*i)+'q16-3 30 4'))),
 hold:crate,winch:drum,
 bulk:()=>path('M38 62h164l-20 34H58ZM51 62V39h138v23M75 39V16h90v23M97 39v23m46-23v23m-23-46v23M59 70h122l-11 18H70Z')+hatch('M72 74h96v9H72Z'),
 shelves:()=>path('M42 97h156M55 96V17h130v79M60 96V22h120v74M55 54h130v4H55zM55 92h130')+
 repeat(4,i=>transform('translate('+(i%2*56)+' '+(Math.floor(i/2)*38)+')',path('M65 28h53v26H65zM65 36h53M73 28v26m37-26v26M87 34h8v5h-8z')+hatch('M75 39h33v12H75z'))),
 pulley:()=>path('M114 19V9h12v10M94 47a26 26 0 1 1 52 0c0 17-17 20-17 31h-18c0-11-17-14-17-31ZM85 90V44a35 35 0 0 1 70 0v38M89 90V44a31 31 0 0 1 62 0v38M111 78h18v5h-18zM118 83v8a11 11 0 0 0 22 0l-4 2a7 7 0 0 1-14-2v-8')+wheel(120,46,20),
 haul:()=>wheel(94,60,38)+path('M94 22h75v76H94M136 38h33m-33 11h33m-33 11h33m-33 11h33m-33 11h33'),
 grip:()=>circle(120,27,12)+circle(120,27,6)+path('M115 38v20q-31 28 0 41 32 9 35-28l-10 9q-26 19-14-18V38ZM73 46l15 15-15 15m94-30-15 15 15 15'),
 relay:()=>path('M64 31h112v58H64ZM85 20v11m35-11v11m35-11v11M85 89v11m35-11v11m35-11v11M77 68h20l19-21h46M77 47h20m39 21h26')+circle(97,68,4)+circle(116,47,4),
 servo:()=>wheel(98,60,36)+path('M98 24h70v72H98m46-56h24m-24 13h24m-24 13h24m-24 13h24M177 31v58m7-58v58'),
 hydraulic:()=>path('M51 88h138v8H51zM58 87V18h34v69M53 24h44v6H53zm0 29h44v6H53zM66 59v29m18-29v29M92 34h30q9 0 9 9v4M92 43h18q7 0 7 7v35h64V48h-64M124 48V34h45v14')+wheel(151,66,15)+hatch('M65 34h20v15H65z'),
 chain:()=>transform('rotate(-28 120 60)',repeat(3,i=>transform('translate('+i*46+' 0)',path('M63 44h22a16 16 0 0 1 0 32H63a16 16 0 0 1 0-32ZM63 51h22a9 9 0 0 1 0 18H63a9 9 0 0 1 0-18Z')+fine(path('M58 47q-18 14 1 26m29-26q18 14 1 26'))))+solid('M80 56h74v8H80z')),
 damper:()=>transform('rotate(-18 120 60)',circle(53,60,9)+circle(187,60,9)+path('M62 55h116v10H62zM75 39h6v42h-6zM159 39h6v42h-6z')+
 repeat(6,i=>transform('translate('+13*i+' 0)',solid('M80 42q2-5 6-2l9 37q-2 5-6 2Z')))),
 brake:()=>wheel(120,60,41)+path('M81 31q-19 29 0 58l7-5q-16-24 0-48Zm78 0q19 29 0 58l-7-5q16-24 0-48Z')+hatch('M81 31q-19 29 0 58l7-5q-16-24 0-48Z'),
 rapid:anchor,
 crashStop:()=>anchor()+path('M37 37v46m-6-46v46m172-46v46m6-46v46'),
 boost:()=>circle(120,60,45)+circle(120,60,41)+repeat(31,i=>transform('rotate('+(i*9-135)+' 120 60)',path('M120 24v'+(i%5?4:9))))+
 solid('M117 58l27-22-22 27Z')+circle(120,60,5)+path('M106 79h28v8h-28Z')+fine(path('M111 80v6m6-6v6m6-6v6m6-6v6')),
 freeHaul:()=>path('M46 86h37M55 86V23h116v8H65v55M65 76l56-45M162 31v23a11 11 0 1 1-11 10M41 98q10-6 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0')+wheel(83,54,12),
 astern:()=>wheel(146,60,39)+path('M109 53H81V34L47 60l34 26V67h28M159 60l16-12m-16 12 16 12'),
 helm:()=>wheel(120,60,37)+repeat(8,i=>transform('rotate('+i*45+' 120 60)',path('M117 22V10h6v12M120 26v22'))),
 drive:()=>path('M44 55h84v10H44zM70 40h10v40H70zM122 37h9v46h-9z')+
  transform('translate(148 60)',repeat(4,i=>transform('rotate('+i*90+')',solid('M-5 0Q-28-36-5-42Q9-44 5 0Z')))+circle(0,0,8)),
 fullPower:()=>path('M63 88V66a57 51 0 0 1 114 0v22ZM70 88V66a50 44 0 0 1 100 0v22')+
  repeat(13,i=>transform('rotate('+(i*15-90)+' 120 68)',path('M120 25v7')))+solid('M116 63l39-18-31 28Z')+circle(120,68,6)+path('M103 78h34v6h-34Z'),
 cooler,
 bypass:()=>path('M45 48h66v24H45zm84 0h66v24h-66M55 42h6v36h-6zm124 0h6v36h-6zM72 48V22h96v26m-82 0V35h68v13M74 54l19 12V54L74 66Z')+
 solid('M120 39l28 9v19q-2 20-28 33-26-13-28-33V48Z')+path('M120 44l23 8v15q-2 17-23 27-21-10-23-27V52ZM124 53l-15 18h10l-3 14 15-20h-10Z')+hatch('M62 61h10v10H62zM149 61h29v10h-29z'),
 pump:()=>path('M43 94h154v6H43zM54 94V30h39a32 32 0 0 1 0 64M186 94V30h-39a32 32 0 0 0 0 64M65 30V18h18v12m74 0V18h18v12')+
 repeat(2,i=>transform('translate('+(i*68)+' 0)',wheel(86,62,27)))
}
function reachPlate(rank){
 return repeat(rank,i=>circle(120,60,30+11*i))+
  path('M98 50h44v20H98zM102 50v20m36-20v20M43 60h42m-7-6 7 6-7 6M197 60h-42m7-6-7 6 7 6')+
  fine(repeat(6,i=>path('M'+(107+i*5)+' 54v12')))
}
function radarPlate(rank){
 return circle(120,60,45)+circle(120,60,41)+fine(repeat(rank,i=>circle(120,60,11+i*10)))+
  fine(repeat(24,i=>transform('rotate('+(i*15)+' 120 60)',path('M120 19v'+(i%3?3:6)))))+
  hatch('M120 60V19A41 41 0 0 1 149 31Z')+path('M120 60 149 31')+circle(120,60,3)+
  circle(103,71,2)+circle(141,52,2)+fine(path('M55 45h13m-13 15h10m-10 15h13m104-30h13m-10 15h10m-13 15h13'))
}
function controlPlate(id){
 if(id.startsWith('turn'))return art.helm()
 const direction=id.startsWith('ahead')?1:id.startsWith('reverse')?-1:0
 const rank=Number(id.at(-1))
 const marks=direction>0?'M40 51l7 9-7 9M174 51l7 9-7 9':
  direction<0?'M47 51l-7 9 7 9M181 51l-7 9 7 9':'M44 51v18M178 51v18'
 return transform('translate(69 9) scale(.85)',telegraph(direction*(12+rank*19)))+
  repeat(rank,i=>transform('translate('+(i*10)+' 0)',path(marks)))
}
export function technicalPlate(id){
 return `<svg viewBox="0 0 240 120" class="blueprint" aria-hidden="true">
 <defs><pattern id="planHatch" patternUnits="userSpaceOnUse" width="4" height="4"><path d="M0 4 4 0" stroke-width=".5" opacity=".55"/></pattern></defs>
 <g class="guides"><path stroke-dasharray="7 3 1 3" d="M6 60h228M120 1v118M27 15h186M27 105h186M44 6v108M196 6v108"/>
 <path d="M20 15v90m-3-87 6-6m-6 96 6-6M13 15h15m-15 90h15M44 112h152m-149-3-6 6m158-6-6 6M214 21h10m-5-5v10m-5 65h10m-5-5v10"/></g>
 ${id.startsWith('radar')?radarPlate(Number(id.at(-1))):id.startsWith('reach')?reachPlate(Number(id.at(-1))):art[id]?art[id]():controlPlate(id)}</svg>`
}
