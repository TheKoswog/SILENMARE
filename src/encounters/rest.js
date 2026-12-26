import * as T from 'three'
import source from '../../assets/data/deep/leviathan.bin' with {type:'bytes'}

// Keep Blender's ring order (including coincident seam points). Welding
// these vertices would detach the mantle and shift the tooth hinges.
export function anatomy(){
 const data=new DataView(source.buffer,source.byteOffset,source.byteLength)
 if(data.getUint32(0)!==0x4f535732)throw Error('Unknown Leviathan mesh format')
 let offset=4
 function read(name,units=1024){
  const count=data.getUint32(offset,true),indices=data.getUint32(offset+4,true)
  offset+=8
  const geo=new T.BufferGeometry()
  geo.name=name
  const pos=new Float32Array(count*3),pigment=new Float32Array(count*3),uv=new Float32Array(count*2)
  for(let i=0;i<count;i++,offset+=16){
   for(let j=0;j<3;j++){
    pos[3*i+j]=data.getInt16(offset+2*j,true)/units
    pigment[3*i+j]=data.getUint16(offset+6+2*j,true)/32768
   }
   uv[2*i]=data.getInt16(offset+12,true)/256
   uv[2*i+1]=data.getInt16(offset+14,true)/256
  }
  const triangles=new Uint16Array(indices)
  for(let i=0;i<indices;i++,offset+=2)triangles[i]=data.getUint16(offset,true)
  geo.setIndex(new T.BufferAttribute(triangles,1))
  geo.setAttribute('position',new T.BufferAttribute(pos,3))
  geo.setAttribute('pigment',new T.BufferAttribute(pigment,3))
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.computeVertexNormals()
  return geo
 }
 const throat=read('Buccal folds')
 const teeth=[read('Outer fangs'),read('Inner fangs'),read('Pharyngeal fangs')]
 const crown=read('Scutes'),bell=read('Suction bell'),arm=read('Muscle')
 const mantle=read('Mantle'),eye=read('Cornea')
 const trunk=read('Trunk',128),fins=read('Fins',128)
 const spine=Array.from({length:57},()=>{
  const p=new T.Vector3(data.getFloat32(offset,true),data.getFloat32(offset+4,true)-12.7,data.getFloat32(offset+8,true))
  offset+=12
  return p
 })
 // One bone every two rings. Fin rays share their root's blend weights.
 const trunkBones=new Float32Array(trunk.attributes.position.count)
 const finBones=new Float32Array(fins.attributes.position.count)
 for(let i=0;i<trunkBones.length;i++)trunkBones[i]=Math.floor(i/193)*.5
 for(let k=0;k<5;k++){
  const first=data.getUint8(offset++),last=data.getUint8(offset++)
  for(let i=0;i<=56;i++){
   const j=(k*57+i)*21
   finBones.fill((first+(last-first)*i/56)*.5,j,j+21)
  }
 }
 trunk.setAttribute('joint',new T.BufferAttribute(trunkBones,1))
 fins.setAttribute('joint',new T.BufferAttribute(finBones,1))
 if(offset!==source.byteLength||throat.attributes.position.count!==385*22||arm.attributes.position.count!==161*21||
    mantle.attributes.position.count!==193*18||eye.attributes.position.count!==65*18||
    trunk.attributes.position.count!==193*113||fins.attributes.position.count!==57*21*5)
  throw Error('Incompatible Leviathan topology')
 return {throat,teeth,crown,bell,arm,mantle,eye,trunk,fins,spine}
}
