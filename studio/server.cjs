const http=require('node:http')
const path=require('node:path')
const fs=require('node:fs')
const {randomUUID}=require('node:crypto')
const {execFile}=require('node:child_process')
const root=path.resolve(__dirname,'..')
const filenames=/^\d{13}-(?:effect|speech)-[a-f0-9]{8}\.mp3$/
const problems={400:'Request declined. Check the text and settings.',401:'Check your key and account quota.',403:'Missing ElevenLabs permission.',422:'Check the text, voice and duration.',429:'Rate limit reached. Please wait.'}
function makeClient(){
 const env=path.join(root,'.env')
 if(fs.existsSync(env))process.loadEnvFile(env)
 if(!process.env.ELEVENLABS_API_KEY)throw Error('ElevenLabs key missing.')
 const {ElevenLabsClient}=require('@elevenlabs/elevenlabs-js')
 return new ElevenLabsClient({maxRetries:0,timeoutInSeconds:100})
}
function studio(client,folder=path.join(__dirname,'recordings')){
 fs.mkdirSync(folder,{recursive:true})
 let busy=false
 const files={'/silenmare.png':['../assets/brand/silenmare.png','image/png'],'/':['index.html','text/html'],'/studio.js':['studio.js','text/javascript'],'/studio.css':['studio.css','text/css']}
 const server=http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+server.address().port
  const url=req.url
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('X-Content-Type-Options','nosniff')
  function json(status,data){
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
   res.end(JSON.stringify(data))
  }
  const fail=(status,error)=>json(status,{error})
  try{
   if(req.headers.host!==host||!['none','same-origin',undefined].includes(req.headers['sec-fetch-site']))return fail(403,'Local access required.')
   if(req.method==='GET'){
    if(Object.hasOwn(files,url)){
     const [file,mime]=files[url]
     const data=fs.readFileSync(path.join(__dirname,file))
     res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});return res.end(data)
    }
    if(url.startsWith('/audio/')&&filenames.test(url.slice(7))){
     const file=path.join(folder,url.slice(7))
     if(!fs.existsSync(file)||!fs.lstatSync(file).isFile())return fail(404,'Recording not found.')
     const data=fs.readFileSync(file)
     res.writeHead(200,{'Content-Type':'audio/mpeg','Content-Length':data.length});return res.end(data)
    }
    return fail(404,'Not found.')
   }
   if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return fail(403,'Invalid origin.')
   if(url==='/library')return json(200,fs.readdirSync(folder).filter(f=>filenames.test(f)).sort().reverse())
   if(url==='/voices'){
    const voices=[]
    let nextPageToken
    do{
     const page=await client.voices.search({pageSize:100,nextPageToken})
     voices.push(...page.voices.map(v=>({id:v.voiceId,name:v.name})))
     nextPageToken=page.nextPageToken
    }while(nextPageToken&&voices.length<1000)
    return json(200,voices)
   }
   if(url!=='/generate')return fail(404,'Not found.')
   let raw=''
   req.setEncoding('utf8')
   for await(const chunk of req){raw+=chunk;if(raw.length>6000)return fail(413,'Text too long.')}
   let input
   try{input=JSON.parse(raw)}catch{return fail(400,'Invalid request.')}
   const {mode,text,duration,loop,voice}=input||{}
   const speech=mode==='speech'
   if(!['speech','effect'].includes(mode)||typeof text!=='string'||!text.trim()||text.length>1000)return fail(400,'Enter 1 to 1000 characters.')
   if(speech?typeof voice!=='string'||!/^[-\w]{1,100}$/.test(voice):!Number.isFinite(duration)||duration<.5||duration>30||typeof loop!=='boolean')return fail(400,'Check the voice or duration.')
   if(busy)return fail(409,'Generation already in progress.')
   busy=true
   try{
    const outputFormat='mp3_44100_128'
    const audio=speech?
     await client.textToSpeech.convert(voice,{text,modelId:'eleven_multilingual_v2',outputFormat}):
     await client.textToSoundEffects.convert({text,durationSeconds:duration,loop,modelId:'eleven_text_to_sound_v2',outputFormat})
    const bytes=Buffer.from(await new Response(audio).arrayBuffer())
    if(bytes.length<100||!(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224)))return fail(502,'Expected an MP3 response.')
    const file=Date.now()+'-'+mode+'-'+randomUUID().slice(0,8)+'.mp3'
    fs.writeFileSync(path.join(folder,file),bytes,{flag:'wx'})
    json(201,{file})
   }finally{busy=false}
  }catch(e){
   const status=Number(e.statusCode)
   fail(problems[status]?status:502,problems[status]||'Generation failed. Check your ElevenLabs history before trying again.')
  }
 })
 return server
}
if(require.main===module){
 const server=studio(makeClient())
 server.listen(0,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/'
  console.log('Silenmare · Audio studio  '+url+'\nPress Ctrl+C to exit')
  if(process.argv.includes('--open')&&process.platform==='win32')
   execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},()=>{})
 })
}
module.exports={studio,makeClient}
