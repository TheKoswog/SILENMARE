// Build only runtime files. The project directory itself must never be served or pushed.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {createHash}=require('node:crypto')
const esbuild=require('esbuild'),obfuscator=require('javascript-obfuscator')
const root=path.resolve(__dirname,'..')
const preview=process.argv.includes('--preview')
const host=preview?'127.0.0.1':'silenmare.harmoniousapex8.chatgpt.site'
const out=path.join(root,preview?'artifacts/web-preview/client':'sites/silenmare/dist/client')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const hash=(b,enc='hex')=>createHash('sha384').update(b).digest(enc)
const sri=b=>'sha384-'+hash(b,'base64')
const files=new Map()
function emit(name,data){
 if(!/^(?:assets\/(?:ui|brand|images|fonts|flags|audio)\/)?[\w.-]+$/.test(name)||name.startsWith('.')||files.has(name))throw Error('Unexpected output '+name)
 const bytes=Buffer.from(data)
 if(bytes.length>=25*1024*1024)throw Error('Static file too large '+name)
 files.set(name,bytes)
 return {url:name,integrity:sri(bytes),size:bytes.length}
}
function pack(blobs){
 // Keep each original buffer isolated: several loaders consume .buffer directly.
 const groups=[]
 for(const data of blobs){
  let group=groups.at(-1)
  if(!group||group.size+data.length>8*1024*1024){
   group={size:0,items:[]}
   groups.push(group)
  }
  group.items.push(data)
  group.size+=data.length
 }
 return groups.map(group=>{
  const bytes=zlib.gzipSync(Buffer.concat(group.items),{level:6})
  return {...emit(hash(bytes).slice(0,20)+'.bin',bytes),sizes:group.items.map(item=>item.length)}
 })
}
function obscure(source,prefix){
 // No runtime debugger hooks, eval, timer traps or control-flow changes.
 return obfuscator.obfuscate(source,{
  target:'browser-no-eval',compact:true,sourceMap:false,seed:650,identifiersPrefix:prefix,
  renameGlobals:false,renameProperties:false,controlFlowFlattening:false,
  stringArray:true,stringArrayThreshold:.65,stringArrayRotate:false,
  stringArrayCallsTransform:false,simplify:false
 }).getObfuscatedCode()
}
async function build(){
 const blobs=new Map()
 const result=await esbuild.build({
  absWorkingDir:root,entryPoints:['src/main.js'],bundle:true,minify:true,write:false,
  target:'es2022',format:'iife',legalComments:'inline',sourcemap:false,metafile:true,
  define:{__SILENMARE_WEB__:'true'},
  plugins:[{name:'web-release',setup(build){
   build.onLoad({filter:/\.(ogg|hdr|glb|gz|bin|jpg|png)$/},({path:file})=>{
    const name=path.relative(root,file).split(path.sep).join('/')
    if(!/^assets\/(audio|sky|models|data|ui|images)\/[\w./-]+$/.test(name))throw Error('Unexpected data '+name)
    blobs.set(name,fs.readFileSync(file))
    return {loader:'js',contents:'export default __packedData['+JSON.stringify(name)+']'}
   })
   build.onLoad({filter:/[\\/]src[\\/].*\.js$/},({path:file})=>{
    let contents=fs.readFileSync(file,'utf8').replace(/\s+with\s*\{\s*type:\s*['"]bytes['"]\s*\}/g,'')
    // Keep the frame loop, physics and Three.js out of the obfuscator.
    if(/[\\/](briefing|radio|kestrel-radio|escape-dial)\.js$/.test(file)){
     const mod=esbuild.transformSync(contents,{target:'es2020',format:'esm',minify:true})
     contents=obscure(mod.code,'v'+hash(path.basename(file)).slice(0,5))
    }
    return {contents,loader:'js'}
   })
  }}]
 })
 for(const name of Object.keys(result.metafile.inputs)){
  if(!/^(src\/|assets\/|node_modules\/(?:three|fft\.js)\/)/.test(name))throw Error('Unexpected dependency '+name)
 }
 let js=result.outputFiles[0].text
 const ordered=Array.from(blobs.keys()).sort()
 ordered.forEach((name,index)=>{
  const key='__packedData['+JSON.stringify(name)+']'
  if(!js.includes(key))throw Error('Unexpected pack reference '+name)
  js=js.replaceAll(key,'__packedData['+index+']')
 })
 const chunks=pack(ordered.map(name=>blobs.get(name)))
 const launcher=obscure(read('tools/web-launch.js'),'launch')
 const code='/*! SILENMARE | Third-party credits in credits.txt */\n(()=>{'+launcher+'\nlaunch('+JSON.stringify(host)+','+JSON.stringify(chunks)+',(__packedData)=>{'+js+'\n})})();'
 const script=emit(hash(code).slice(0,20)+'.js',code)
 let html=read('index.html'),css=''
 html=html.replace(/<style>([\s\S]*?)<\/style>/g,(_,style)=>{css+=style+'\n';return ''})
 html=html.replace(/<link rel="stylesheet" href="(src\/styles\/[\w-]+\.css)">/g,(_,name)=>{
  css+=read(name).replaceAll('../../assets/','assets/')+'\n'
  return ''
 })
 const boot=esbuild.transformSync(read('src/launch.js'),{minify:true}).code
 const loader=emit(hash(boot).slice(0,20)+'.js',boot)
 const style=esbuild.transformSync(css,{loader:'css',minify:true}).code
 const sheet=emit(hash(style).slice(0,20)+'.css',style)
 const policy="default-src 'self'; script-src 'self'; connect-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
 html=html.replace(/<!--[\s\S]*?-->/g,'')
  .replace('<title>', '<meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,noarchive"><link rel="license" href="credits.txt"><link rel="stylesheet" href="'+sheet.url+'" integrity="'+sheet.integrity+'"><title>')
  .replace('<script src="src/launch.js"></script>','<script src="'+loader.url+'" integrity="'+loader.integrity+'"></script>')
  .replace('<script src="dist/game.js"></script>','<script src="'+script.url+'" integrity="'+script.integrity+'"></script>')
 if(!html.includes(script.url)||!html.includes(sheet.url))throw Error('Missing web entry')
 emit('index.html',html)
 for(const media of ['silenmare-intro.mp4','mariner-loop.mp4','title-surf.m4a']){
  emit('assets/brand/'+media,fs.readFileSync(path.join(root,'assets/brand',media)))
 }
 const flags=require('flag-icons/country.json').filter(country=>country.iso).map(country=>country.code)
 for(const code of flags)emit('assets/flags/'+code+'.svg',fs.readFileSync(path.join(root,'assets/flags',code+'.svg')))
 const resources=new Set([...((html+'\n'+style+'\n'+js).matchAll(/\bassets\/(?:fonts|images|ui|brand)\/[a-zA-Z0-9_-]+\.(?:webp|png|woff2|svg|jpg)\b/g))].map(m=>m[0]))
 for(const name of resources)emit(name,fs.readFileSync(path.join(root,name)))
 emit('credits.txt',[
  'SILENMARE — third-party materials',
  'flag-icons',read('node_modules/flag-icons/LICENSE'),
  'Three.js',read('node_modules/three/LICENSE'),
  'fft.js',read('node_modules/fft.js/README.md').split('#### LICENSE').at(-1),
  'Hand models',read('assets/models/hands/LICENSE.txt'),
  'Cinzel',read('assets/fonts/Cinzel-OFL.txt'),
  'HYG v4.1 — David Nash / Astronexus. https://github.com/astronexus/HYG-Database/tree/main/hyg (CC BY-SA 4.0). Filtered to magnitude 6.6, rounded positions, retained magnitude and B-V.',
  'Poly Haven — kloofendal_48d_partly_cloudy_puresky (CC0)',
  read('docs/AUDIO-CREDITS.md').split('## Karayel')[0]
 ].join('\n\n'))
 // Never print potential secret values. Fail before writing any release files.
 for(const [name,bytes] of files){
  if(!/\.(js|html|txt|svg|css)$/.test(name))continue
  const mark=/sourceMappingURL=|sourcesContent|PRIVATE KEY-----|sk[-_][a-zA-Z0-9_-]{24,}|ELEVENLABS_API_KEY|[A-Z_]+_API_KEY\s*=|[?&]loot=1|[A-Z]:[\\/]Users[\\/]|src\/styles\//i.exec(bytes.toString());if(mark)throw Error('Release check failed in '+name+' indicator '+mark[0].slice(0,6))
 }
 fs.mkdirSync(out,{recursive:true})
 if(fs.realpathSync(out)!==out)throw Error('Invalid output path')
 const previous=fs.readdirSync(out,{recursive:true,withFileTypes:true})
 for(const file of previous){
  if(file.isSymbolicLink())throw Error('Unexpected symlink')
  if(file.isDirectory())continue
  const name=path.relative(out,path.join(file.parentPath,file.name)).split(path.sep).join('/')
  if(!files.has(name)&&!/^[a-f0-9]{20}\.(js|bin|css)$/.test(name))throw Error('Unmanaged file in output '+name)
 }
 for(const [name,data] of files){
  const target=path.join(out,name)
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.writeFileSync(target,data)
 }
 for(const file of previous){
  if(file.parentPath===out&&/^[a-f0-9]{20}\.(js|bin|css)$/.test(file.name)&&!files.has(file.name))fs.unlinkSync(path.join(out,file.name))
 }
 const server=path.join(out,'../server')
 fs.mkdirSync(server,{recursive:true})
 fs.writeFileSync(path.join(server,'index.js'),read('tools/leaderboard.mjs').replace('__FLAG_CODES__',flags.join(' ')))
 console.log({host,files:files.size,data:chunks.length,scriptKiB:Math.ceil(script.size/1024),
  totalMiB:([...files.values()].reduce((total,data)=>total+data.length,0)/1048576).toFixed(2)})
}
build().catch(error=>{console.error(error.message.slice(0,280));process.exitCode=1})
