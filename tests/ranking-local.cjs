// Isolated preview only. Run against Wrangler after applying the local migration.
const assert=require('node:assert/strict')
const origin='http://127.0.0.1:8742',url=origin+'/api/captains'
const post=(data,cookie='')=>fetch(url,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)})
;(async()=>{
 assert.equal((await post({action:'join',name:'<test>',flag:'tr'})).status,400)
 const entries=[]
 for(const name of ['Poyraz','Albatros','Horizon','Mariner','Kuzey','Deniz']){
  const join=await post({action:'join',name,flag:'tr'})
  assert.equal(join.status,200)
  const cookie=join.headers.get('set-cookie').split(';')[0]
  const {receipt}=await join.json()
  const event={action:'collect',receipt,containers:500}
  const {containers,receipt:next}=await (await post(event,cookie)).json()
  assert.equal(containers,1)
  assert.equal((await post(event,cookie)).status,409)
  entries.push({cookie,receipt:next})
 }
 await new Promise(resolve=>setTimeout(resolve,1600))
 const {receipt,cookie}=entries[0]
 assert.equal((await (await post({action:'collect',receipt},cookie)).json()).containers,2)
 const board=await (await fetch(url)).json()
 assert.equal(board.length,5)
 assert.equal(board[0].containers,2)
 assert.deepEqual(Object.keys(board[0]).sort(),['containers','flag','name'])
 console.log('Local leaderboard, ranking limit, receipt replay and totals OK')
})().catch(e=>{console.error(e.message);process.exitCode=1})
