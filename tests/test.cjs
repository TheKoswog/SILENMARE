const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1280,height:720}})
let errors=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
await require('./start-voyage.cjs')(p)
await p.waitForTimeout(1200);if(process.env.SEA_QA)await p.screenshot({path:require('node:path').join(process.env.SEA_QA,'menu.jpg')})
assert.deepEqual(errors,[])
assert.equal(await p.locator('#speed').innerText(),'3.0 KN')
await p.mouse.move(730,400);await p.mouse.down();await p.mouse.move(550,480,{steps:6});await p.mouse.up()
assert.equal(await p.locator('#cam').getAttribute('aria-pressed'),'false')
await p.mouse.wheel(0,-130);await p.keyboard.down('d');await p.keyboard.down('w')
await p.waitForTimeout(1300);await p.keyboard.up('d');await p.keyboard.up('w')
if(process.env.SEA_QA)await p.screenshot({path:require('node:path').join(process.env.SEA_QA,'play.jpg')})
console.log(await p.locator('.stats').innerText())
assert.notEqual(await p.locator('#course').innerText(),'000°')
await p.keyboard.press('c');assert.equal(await p.locator('#cam').getAttribute('aria-pressed'),'true')
await p.keyboard.press('Space');assert.equal(await p.locator('#pause').innerText(),'▶')
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
