const artifact=require('./artifact.cjs')
const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
let errors=[]
p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const body=require('esbuild').buildSync({stdin:{contents:require('fs').readFileSync('src/main.js','utf8')+`
let high=0,meter
window.read=()=>{
 if(!meter){meter=ac.createAnalyser();master.connect(meter)}
 const samples=new Float32Array(2048);meter.getFloatTimeDomainData(samples)
 return [t,U.rain.value,high,Math.max(...samples),ac.state]
}
function measure(){
 high=Math.max(high,U.impact.value)
 requestAnimationFrame(measure)
}
measure()
`,resolveDir:require('node:path').resolve('src')},write:false,bundle:true,loader:{'.hdr':'binary','.ogg':'binary'}}).outputFiles[0].text
await p.route('**/game.js',r=>r.fulfill({body,contentType:'text/javascript'}))
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await p.keyboard.press('m');await p.keyboard.down('w')
for(let [t,name] of [[3,'flakes'],[10,'rain'],[15,'swell']]){
 await p.waitForFunction(n=>window.read()[0]>=n,t)
 console.log(await p.evaluate(()=>window.read()))
 await p.screenshot({path:artifact(name+'.jpg'),quality:93})
}
await p.keyboard.press('m');await p.waitForTimeout(500)
console.log(await p.evaluate(()=>window.read()))
assert.deepEqual(errors,[])
}finally{await b.close()}
})()

