const {studio}=require('./server.cjs')
const {ElevenLabsClient}=require('@elevenlabs/elevenlabs-js')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http')
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'silenmare-studio-'))
function start(server){
 return new Promise(resolve=>server.listen(0,'127.0.0.1',()=>resolve('http://127.0.0.1:'+server.address().port)))
}
const sent=[]
const upstream=http.createServer(async(req,res)=>{
 let raw=''
 for await(const chunk of req)raw+=chunk
 if(req.url.startsWith('/v2/voices')){
  res.writeHead(200,{'content-type':'application/json'})
  return res.end(JSON.stringify({voices:[{name:'Test',voice_id:'demo'}],has_more:false,total_count:1}))
 }
 sent.push({url:req.url,body:JSON.parse(raw)})
 const frame=Buffer.alloc(417)
 frame.set([255,251,144,0])
 res.writeHead(200,{'content-type':'audio/mpeg'})
 res.end(Buffer.concat(Array(50).fill(frame)))
})
;(async()=>{
 const baseUrl=await start(upstream)
 const server=studio(new ElevenLabsClient({baseUrl,apiKey:'demo-only',maxRetries:0}),folder)
 const origin=await start(server)
 let browser
 try{
  assert.equal((await fetch(origin+'/.env')).status,404)
  assert.equal((await fetch(origin+'/generate',{method:'POST',headers:{origin:'https://other.invalid','content-type':'application/json'}})).status,403)
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1050,height:760}})
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>console.error(e.message))
  await page.goto(origin)
  await page.waitForSelector('#list:not(:empty)')
  await page.screenshot({path:path.join(folder,'studio.png')})
  await page.click('#generate')
  await page.waitForSelector('.record')
  await page.waitForFunction(()=>document.getElementById('player').duration>0)
  await page.click('#speech')
  await page.waitForFunction(()=>document.getElementById('voice').value==='demo')
  await page.click('#generate')
  await page.waitForSelector('.record:nth-child(2)')
  assert.equal(sent.length,2)
  assert.match(sent[0].url,/^\/v1\/sound-generation/)
  assert.equal(sent[0].body.loop,true)
  assert.equal(sent[0].body.duration_seconds,12)
  assert.match(sent[1].url,/^\/v1\/text-to-speech\/demo/)
  assert.equal(sent[1].body.model_id,'eleven_multilingual_v2')
  assert.equal(fs.readdirSync(folder).filter(f=>f.endsWith('.mp3')).length,2)
  await page.setViewportSize({width:390,height:820})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  console.log(path.join(folder,'studio.png'))
 }finally{
  if(browser)await browser.close()
  server.close();upstream.close()
 }
})()
