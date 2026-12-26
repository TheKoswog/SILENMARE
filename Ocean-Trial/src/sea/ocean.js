import FFT from 'fft.js'
import * as T from 'three'
import packed from '../../assets/data/ocean/Atlantic.bin' with {type:'bytes'}

// One table of 32 long waves and three complex grids, sampled in Blender.
const table=new Float32Array(packed.buffer,packed.byteOffset,packed.byteLength/4)
if(table.length!==128+3*2*128*128)throw Error('Invalid Atlantic wave data')
export const longModes=table.subarray(0,128)
// Periodic deep-water spectrum. Pack elevation and its inverse-wavenumber
// potential in one complex transform for horizontal displacements.
export function ocean(band,epoch){
 const N=128,L=96,M=N*N,fft=new FFT(N),arr=n=>new Float32Array(n)
 const field=arr(2*M),scratch=arr(2*M),line=arr(2*N),out=arr(2*N)
 const inv=arr(M),opp=new Int32Array(M)
 const real=new Float64Array(M),imag=new Float64Array(M)
 // Modes on the same frequency ring share their rotation, even in cross seas.
 const ring=new Uint16Array(M),frequency=new Map()
 const index=(x,z)=>(x&127)+((z&127)<<7)
 // FFT.js uses the negative spatial exponent. Blender's travelling
 // coefficients are already in this convention and centred on zero.
 const start=128+band*M*2
 for(let z=-64;z<64;z++)for(let x=-64;x<64;x++){
  const i=index(x,z),k=Math.hypot(x,z)*2*Math.PI/L
  if(!k)continue
  const omega=Math.fround(Math.sqrt(9.81*k))
  const j=start+2*((z+64)*N+x+64)
  const c=Math.cos(epoch*omega),s=Math.sin(epoch*omega)
  real[i]=table[j]*c-table[j+1]*s
  imag[i]=table[j]*s+table[j+1]*c
  if(!frequency.has(omega))frequency.set(omega,frequency.size)
  ring[i]=frequency.get(omega);inv[i]=1/k;opp[i]=index(-x,-z)
 }
 const freq=Float64Array.from(frequency.keys())
 const cosine=new Float64Array(freq.length),sine=new Float64Array(freq.length)
 const bytes=new Uint8Array(4*M),map=new T.DataTexture(bytes,N,N)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter;map.generateMipmaps=true
 map.wrapS=map.wrapT=T.RepeatWrapping
 // Store slopes separately so mip filtering averages normals instead of
 // subtracting nearly equal, quantised heights at grazing angles.
 const detail=new Uint8Array(M*4),slopes=new T.DataTexture(detail,N,N)
 slopes.magFilter=T.LinearFilter;slopes.minFilter=T.LinearMipmapLinearFilter
 slopes.anisotropy=4;slopes.generateMipmaps=true;slopes.wrapS=slopes.wrapT=T.RepeatWrapping
 const foam=arr(M)
 const encode=x=>Math.max(0,Math.min(255,Math.round(x)))
 const h=arr(M),sx=arr(M),sz=arr(M)
 const rows=a=>Array.from({length:N},(_,i)=>a.subarray(i*2*N,(i+1)*2*N))
 const fieldRows=rows(field),scratchRows=rows(scratch)
 function pass(input,b){
  for(let row=0;row<N;row++){
   line.set(input[row])
   fft.transform(out,line)
   for(let j=0;j<N;j++){let i=2*(j*N+row);b[i]=out[2*j];b[i+1]=out[2*j+1]}
  }
 }
 let prev=-1
 function update(time,steepness=0,elapsed=time-prev){
  if(time===prev)return
  const dt=Math.min(.1,Math.max(0,elapsed)),decay=Math.exp(-dt*1.06)
  prev=time
  for(let i=0;i<freq.length;i++){
   const angle=freq[i]*time
   cosine[i]=Math.cos(angle);sine[i]=Math.sin(angle)
  }
  for(let i=0;i<M;i++){
   const j=ring[i],c=cosine[j],s=sine[j]
   sx[i]=real[i]*c-imag[i]*s;sz[i]=real[i]*s+imag[i]*c
  }
  for(let i=0;i<M;i++){
   let j=opp[i],a=.5*(sx[i]+sx[j]),b=.5*(sz[i]-sz[j])
   field[i*2]=a-b*inv[i];field[i*2+1]=b+a*inv[i]
  }
  pass(fieldRows,scratch);pass(scratchRows,field)
  for(let i=0;i<M;i++){
   let x=i&127,z=i>>7
   h[i]=field[i*2]
   sx[i]=(field[2*index(x+1,z)+1]-field[2*index(x-1,z)+1])*.77
   sz[i]=(field[2*index(x,z+1)+1]-field[2*index(x,z-1)+1])*.77
  }
  for(let i=0;i<M;i++){
   let x=i&127,z=i>>7
   const l=index(x-1,z),r=index(x+1,z),b=index(x,z-1),f=index(x,z+1)
   const xx=(sx[r]-sx[l])*.667,zz=(sz[f]-sz[b])*.667,xz=(sx[f]-sx[b])*.667
   const comp=-xx-zz
   // The horizontal displacement Jacobian measures actual surface
   // compression. Leave a fading trail of air behind a breaking crest.
   const jac=(1+steepness*xx)*(1+steepness*zz)-steepness*steepness*xz*xz
   const crush=Math.max(0,Math.min(1,(.73-jac)*4.5))
   foam[i]=Math.max(foam[i]*decay,crush*crush*(3-2*crush))
   const scale=.667/Math.max(.46,jac)
   detail[i*4]=encode(128+scale*105*((1+steepness*zz)*(h[r]-h[l])-steepness*xz*(h[f]-h[b])))
   detail[i*4+1]=encode(128+scale*105*((1+steepness*xx)*(h[f]-h[b])-steepness*xz*(h[r]-h[l])))
   detail[i*4+2]=encode(128+comp*114)
   detail[i*4+3]=encode(255*foam[i])
   bytes[4*i+3]=detail[i*4+2]
   bytes[4*i]=Math.max(0,Math.min(255,128+39*h[i]))
   bytes[4*i+1]=Math.max(0,Math.min(255,128+50*sx[i]))
   bytes[4*i+2]=Math.max(0,Math.min(255,128+50*sz[i]))

  }
  map.needsUpdate=slopes.needsUpdate=true
 }
 function sample(f,x,z){
  x*=N/L;z*=N/L
  let i=Math.floor(x),j=Math.floor(z),a=x-i,b=z-j
  return (1-b)*((1-a)*f[index(i,j)]+a*f[index(i+1,j)])+b*((1-a)*f[index(i,j+1)]+a*f[index(i+1,j+1)])
 }
 function displace(x,z,gain,out){
  out.x+=gain*sample(sx,x,z)
  out.z+=gain*sample(sz,x,z)
  return gain*sample(h,x,z)
 }
 return {map,slopes,update,displace}
}
