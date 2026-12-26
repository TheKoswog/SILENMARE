const artifact=require('../../tests/artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8').replaceAll('requestAnimationFrame(frame)','')+`
window.advance=(steps,angle,tilt)=>{
 auto=false;az=angle-yaw;el=tilt;zoom=radius=110
 for(let i=0;i<steps;i++){
 play(.05);t+=.05;spectrum.update(t);afloat(.05,yaw);U.drift.value.x+=.044;U.drift.value.y-=.015;emitSmoke(t,v);updateWake(x,-d,yaw,v,t)
 }
 az=angle-yaw;frame(last+1);return [t,v,yaw,U.flash.value]
}
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
async function shot(n,az,el,name){
 const [t,v,heading,flash]=await p.evaluate(args=>window.advance(...args),[n,az,el])
 console.log({t,v,heading,flash})
 if(name==='flash')assert(flash>.5)
 if(name==='full')assert(v>8)
 if(name==='trail')assert(heading<-.5)
 if(name==='stop')assert(v===0)
 await p.screenshot({path:artifact(name+'.jpg'),quality:92})
}
await shot(114,-1.57,1.36,'over')
await p.click('#clock');await p.click('[data-hour="0"]');await p.click('#clock')
await shot(7,0,.32,'high')
await p.click('#clock');await p.click('[data-hour="720"]');await p.click('#clock')
await p.keyboard.down('d')
await shot(159,.23,.98,'wide')
await p.keyboard.up('w');await p.keyboard.down('s')
await shot(140,2.6,.13,'low')
console.log(errors);assert.deepEqual(errors,[])
}finally{await b.close()}
})()



