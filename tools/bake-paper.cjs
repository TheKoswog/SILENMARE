// Rebuild after changing assets/ui/skill-paper.svg. Keep SVG turbulence off the game's render path.
const fs=require('node:fs')
const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  const image=await page.evaluate(async svg=>{
   const img=new Image()
   img.src='data:image/svg+xml;base64,'+svg
   await img.decode()
   const canvas=document.createElement('canvas')
   canvas.width=1600;canvas.height=1000
   const ctx=canvas.getContext('2d')
   ctx.drawImage(img,0,0,canvas.width,canvas.height)
   return canvas.toDataURL('image/webp',.92)
  },fs.readFileSync('assets/ui/skill-paper.svg','base64'))
  fs.writeFileSync('assets/ui/skill-paper.webp',Buffer.from(image.split(',')[1],'base64'))
 }finally{await browser.close()}
})()
