const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')

;(async()=>{
 const source=buildSync({entryPoints:['src/deck/deck-flow.js'],bundle:true,format:'esm',write:false}).outputFiles[0].contents
 const {deckFlow,columns,cell,runUp}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
 const profile={at:z=>({z,x:3,y:2.36,wall:.296})}
 const at=(x,z)=>Math.floor((z+24)/cell)*columns+Math.floor((x+3)/cell)
 const pool=deckFlow(profile)
 const run=(count,heel=0)=>{
  for(let i=0;i<count;i++)pool.step(.05,heel,0,0,0)
  const {input,output,stored}=pool.balance
  assert(Math.abs(input-output-stored)<1e-5)
  assert(pool.depth.every((v,l)=>Number.isFinite(v)&&v>=0&&(pool.floor[l]||!v)))
 }
 // Low water outside a solid panel, then the same head at a freeing port.
 const set=(z,head)=>{for(const e of pool.sides)e.head=e.sign===-1&&Math.abs(e.p.z-z)<.22?head:0}
 set(-13,.13);run(4)
 assert.equal(pool.balance.input,0)
 set(-11.5,.13);run(3)
 assert(pool.balance.input>0)
 assert.equal(pool.depth[at(0,-11.5)],0)
 // A brief boarding sea flows behind the forward hatch and drains after heel.
 set(-16.12,.62);run(8)
 set(0,0)
 const filled=pool.balance.stored
 assert(filled>.1)
 const freeze=pool.depth.slice()
 pool.step(0,.3,.2,2,8)
 assert.deepEqual(pool.depth,freeze)
 run(24,-.16)
 assert(pool.depth[at(-1.35,-16.12)]>0||pool.depth[at(-.25,-16.12)]>0)
 assert(pool.depth[at(0,-17)]>0,'breaking water should wash over the small cover')
 assert.equal(pool.depth[at(0,3.9)],0)
 run(110,.16)
 assert(pool.balance.output>.01)
 assert(pool.balance.stored<filled)
 // A flat pond cannot climb the sill. A deeper pulse can cross it,
 // drain down the far side and leave only a film on the lid.
 assert(runUp(-1.6,1,15,1,-20)<0)
 assert(runUp(.18,1,11,1,-20)>.296)
 const level=runUp(.1,0,0,0,2)
 assert.equal(runUp(.1,0,0,0,2,-4),level)
 assert(runUp(.1,0,0,0,2,3)>level)
 assert.equal(runUp(-1.6,1,15,1,-20,7),-1.6)
 assert(runUp(.1,0,0,0,2,20)<=level+.24)
 function pour(z,level,span,steps,halfLength=.85){
  const test=deckFlow(profile)
  let peak=0
  for(let i=0;i<steps;i++){
   for(const e of test.sides)e.head=i<span&&Math.abs(e.p.z-z)<halfLength?level:0
   test.step(.05,0,0,0,0)
   peak=Math.max(peak,test.depth[at(0,z)])
  }
  const {input,output,stored}=test.balance
  assert(Math.abs(input-output-stored)<1e-4)
  return {peak,remaining:test.depth[at(0,z)]}
 }
 const low=pour(-17,.035,20,50),surge=pour(-17,.86,24,140)
 assert.equal(low.peak,0)
 assert(surge.peak>.025&&surge.remaining<surge.peak*.25)
 const hold=pour(-11.5,.83,12,50)
 assert.equal(hold.peak,0)
 const high=pour(-9,1.65,75,210,4)
 assert(high.peak>.05&&high.remaining<high.peak*.25,'a sustained surge can wash over the high covers and drain')
 console.log('Deck flow OK',pool.balance,{low,surge,hold,high})
})().catch(error=>{console.error(error);process.exitCode=1})
