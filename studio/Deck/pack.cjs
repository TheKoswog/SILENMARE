// Run with NODE_PATH set to the build tools directory, after Blender.
const {NodeIO}=require('@gltf-transform/core')
const {weld,dedup,prune}=require('@gltf-transform/functions')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {gzipSync}=require('node:zlib')
;(async()=>{
 const io=new NodeIO()
 const doc=await io.read(process.env.OSWO_RAW)
 await doc.transform(weld(),dedup(),prune({keepAttributes:true}))
 const meshes=doc.getRoot().listMeshes()
 const packages=['Dunnage','Packet','Transit','Canvas']
 assert.deepEqual(meshes.map(m=>m.getName()).sort(),[...packages,'Oil','Water','Fuel','Rope','Cable','Parts','Coffee','Food','Tools','Med','Battery',
  'Locker','Lid','Ram','RamRod','Splash','Stiffener','Well'].sort())
 for(const mesh of meshes){
  const p=mesh.listPrimitives()[0],pos=p.getAttribute('POSITION')
  assert(p.getAttribute('COLOR_0')&&mesh.listPrimitives().length===1)
  if(packages.includes(mesh.getName()))assert(p.getAttribute('TEXCOORD_0'),'Missing finish data')
  console.log(mesh.getName(),p.getIndices().getCount()/3,pos.getMin([]),pos.getMax([]))
 }
 const data=gzipSync(await io.writeBinary(doc),{level:9})
 console.log('source, packed bytes',fs.statSync(process.env.OSWO_RAW).size,data.length)
 fs.writeFileSync(__dirname+'/../../assets/models/stowage.glb.gz',data)
})().catch(e=>{console.error(e);process.exitCode=1})
