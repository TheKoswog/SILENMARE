const assert=require('node:assert/strict')
module.exports=async function startVoyage(page){
 await page.waitForSelector('#sail:visible',{timeout:60000})
 assert(await page.isDisabled('#sail'))
 await page.fill('#captainName','Mariner')
 assert(await page.isDisabled('#sail'))
 await page.selectOption('#captainFlag','tr')
 assert(await page.isEnabled('#sail'))
 await page.click('#sail',{delay:100})
 assert(await page.isVisible('#launch'))
 await page.click('#sail',{delay:1550})
 await page.waitForSelector('#launch',{state:'detached'})
}
