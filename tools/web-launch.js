// This bootstrap is only used by the hosted release. The offline game stays self-contained.
async function launch(host,files,start){
 const screen=document.querySelector('#launch')
 if(location.hostname!==host){
  screen.fail(host)
  return
 }
 try{
  let received=0
  screen.progress(1,0)
  const total=files.reduce((n,file)=>n+file.size,0)
  const packs=await Promise.all(files.map(async file=>{
   const response=await fetch(file.url,{integrity:file.integrity,mode:'same-origin'})
   if(!response.ok)throw Error('Missing game data')
   const bytes=await response.arrayBuffer()
   received+=bytes.byteLength
   screen.progress(1,Math.round(70*received/total))
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   const unpacked=new Uint8Array(await new Response(stream).arrayBuffer())
   let offset=0
   return file.sizes.map(size=>{
    const part=unpacked.slice(offset,offset+size)
    offset+=size
    return part
   })
  }))
  await screen.introDone
  screen.progress(2,70)
  await new Promise(resolve=>requestAnimationFrame(resolve))
  start(packs.flat())
 }catch(error){
  screen.fail()
  console.error(error)
 }
}
