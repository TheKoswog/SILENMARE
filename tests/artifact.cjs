// Keep automated output separate from the game and published media.
const path=require('node:path'),fs=require('node:fs')
module.exports=function artifact(file){
 if(path.isAbsolute(file)||path.dirname(file)!=='.')return file
 const kind=/\.mp4$/i.test(file)?'videos':/\.wav$/i.test(file)?'audio':'screenshots'
 const dir=process.env.SEA_QA||path.resolve(__dirname,'../artifacts',kind)
 fs.mkdirSync(dir,{recursive:true})
 return path.join(dir,file)
}
