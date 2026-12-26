const flags=new Set('__FLAG_CODES__'.split(' '))
const json=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}})
const validId=value=>/^[a-f0-9-]{36}$/.test(value)

export default {
 async fetch(request,env){
  const url=new URL(request.url)
  if(url.pathname!=='/api/captains')return env.ASSETS.fetch(request)
  const db=env.DB
  if(request.method==='GET'){
   const {results}=await db.prepare('SELECT name,flag,containers FROM captains WHERE containers>0 ORDER BY containers DESC,updated DESC,id DESC LIMIT 5').all()
   return json(results)
  }
  if(request.method!=='POST'||request.headers.get('Origin')!==url.origin||
     request.headers.get('Content-Type')!=='application/json')return json({},403)
  if(Number(request.headers.get('Content-Length')||0)>512)return json({},413)
  const data=await request.json().catch(()=>null)
  const id=request.headers.get('Cookie')?.match(/(?:^|;\s*)sm_captain=([a-f0-9-]{36})(?:;|$)/)?.[1]
  const receipt=crypto.randomUUID()
  if(data?.action==='join'){
   const name=typeof data.name==='string'?data.name.trim().normalize('NFC'):''
   if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} ._-]{1,17}$/u.test(name)||!flags.has(data.flag))return json({},400)
   const key=id||crypto.randomUUID()
   await db.prepare('INSERT INTO captains(id,name,flag,receipt) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,flag=excluded.flag,receipt=excluded.receipt')
    .bind(key,name,data.flag,receipt).run()
   return json({receipt},200,{'Set-Cookie':'sm_captain='+key+'; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=31536000'})
  }
  if(data?.action!=='collect'||!id||!validId(data.receipt))return json({},400)
  // Rotate the receipt atomically. Neither totals nor captain IDs come from the payload.
  const now=Date.now()
  const row=await db.prepare('UPDATE captains SET containers=containers+1,updated=?,receipt=? WHERE id=? AND receipt=? AND updated<=? RETURNING containers')
    .bind(now,receipt,id,data.receipt,now-1500).first()
  return row?json({receipt,containers:row.containers}):json({},409)
 }
}
