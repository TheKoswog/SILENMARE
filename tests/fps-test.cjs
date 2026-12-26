const {chromium}=require('playwright'),assert=require('assert')
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:810}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message.slice(0,170));errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,320));errors.push(m.text())}})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href)
 const count=()=>p.waitForFunction(()=>parseInt(document.querySelector('#frameMeter b').textContent)>0,null,{timeout:8500})
 await count()
 await p.keyboard.press('F3')
 assert(await p.isHidden('#frameMeter'))
 await p.reload()
 assert(await p.isHidden('#frameMeter'))
 await p.click('#settings',{timeout:4000})
 await p.click('#toggleFPS',{timeout:4000})
 await count()
 console.log(await p.innerText('#frameMeter'))
 await p.keyboard.press('Escape')
 await p.keyboard.press('h')
 assert(await p.isHidden('#frameMeter'))
 await p.keyboard.press('h')
 await p.mouse.move(710,380)
 await p.mouse.down()
 for(let i=0;i<4;i++){
 const k=i%2?'a':'d'
 await p.keyboard.down(k)
 await p.mouse.move(i%2?380:1020,389,{steps:39})
 await p.keyboard.up(k)
 }
 await p.mouse.up()
 await p.waitForFunction(()=>document.querySelector('#frameMeter path').getAttribute('d').includes('L'))
 assert(await p.isVisible('#frameMeter'))
 console.log(await p.innerText('#frameMeter'),errors.length)
 assert(!errors.length)
}finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
