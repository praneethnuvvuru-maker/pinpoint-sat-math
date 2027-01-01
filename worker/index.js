const assets=/*assets*/
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
async function initVotes(env){
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS launch_interest (voter TEXT,plan TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(voter,plan))').run()
}
async function account(req,env,path){
 const auth=req.headers.get('authorization')
 if(!auth?.startsWith('Bearer '))return reply({signed:false},401)
 const headers={apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:auth,'Content-Type':'application/json'}
 const user=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers})
 if(!user.ok)return reply({signed:false},user.status===401||user.status===403?401:502)
 const {id,email,email_confirmed_at,app_metadata}=await user.json()
 if(!id)return reply({},401)
 const owner=!!email_confirmed_at&&!!email&&email.toLowerCase()===env.PREVIEW_OWNER?.toLowerCase()
 if(path==='/interest-totals'){
  if(!owner||req.method!=='GET')return reply({},403)
  await initVotes(env)
  const totals=await env.DB.prepare("SELECT count(CASE WHEN plan='sprint' THEN 1 END) sprint,count(CASE WHEN plan='complete' THEN 1 END) complete FROM launch_interest").first()
  return reply(totals)
 }
 let payload={}
 const sharing=path==='/parent-link'
 if(sharing&&(req.method!=='POST'||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('content-type')!=='application/json'))return reply({},403)
 if(!sharing&&req.method!=='GET'){
  if(req.method!=='PUT'||path!=='/account'||req.headers.get('origin')!==new URL(req.url).origin||req.headers.get('content-type')!=='application/json')return reply({},403)
  const raw=await req.text()
  if(raw.length>120000)return reply({},413)
  let data
  try{data=JSON.parse(raw)}catch{return reply({},400)}
  if(data?.accountId!==id)return reply({},409)
  const s=data.state
  if(!Number.isInteger(data.revision)||!Array.isArray(s?.a)||s.a.length>15||s.a.some(x=>!Number.isInteger(x)||x<0||x>3)||!s.work||typeof s.work!=='object'||/[<>&]/.test(JSON.stringify(s)))return reply({},400)
  if(s.course){
   const entitlement=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/pinpoint_progress',{method:'POST',headers,body:'{}'})
   if(!entitlement.ok)return reply({},502)
   const current=await entitlement.json()
   if(JSON.stringify(current.state?.course)!==JSON.stringify(s.course))return reply({},403)
  }
  payload={expected:data.revision,payload:s}
 }
 const r=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/pinpoint_progress',{method:'POST',headers,body:JSON.stringify(payload)})
 if(!r.ok)return reply({},502)
 const record=await r.json()
 if(record.conflict)return reply({},409)
 const access=false,complete=false
 if(sharing){
  const {remove,revision,accountId}=await req.json().catch(()=>null)||{}
  if(accountId!==id||(!remove&&revision!==record.revision))return reply({},409)
  if(!env.REPORT_SERVICE_KEY)return reply({},503)
  const state=record.state
  const body={student:id}
  if(!remove){
   if(!Array.isArray(state?.a)||state.a.length!==15||state.a.some(v=>!Number.isInteger(v)||v<0||v>3))return reply({},400)
   const missed=state.a.map((v,i)=>v!==problem(i).idx?i:-1).filter(i=>i>=0)
   const fixed=missed.includes(state.win?.i)?state.win.i:null
   Object.assign(body,{missed,fixed,remaining:missed.filter(i=>i!==fixed&&!state.work?.[i]?.passed),paid:false})
  }
  const base='https://pinpoint-parent-report.ribbedbarracuda128.chatgpt.site'
  try{
   const result=await fetch(base+(remove?'/remove':'/issue'),{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+env.REPORT_SERVICE_KEY,'Content-Type':'application/json'},body:JSON.stringify(body)})
   if(!result.ok)return reply({},502)
   if(remove)return reply({removed:true})
   const {token,expires}=await result.json()
   if(!/^[a-f0-9]{64}$/.test(token))return reply({},502)
   return reply({url:base+'/#'+token,expires})
  }catch{return reply({},502)}
  /*problem*/
 }
 if(req.method==='PUT')return reply({revision:record.revision})
 return reply({signed:true,accountId:id,owner,access,complete,entitled:false,revision:record.revision,state:record.state})
}
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==='/auth-config')return reply({url:env.SUPABASE_URL,publishable:env.SUPABASE_PUBLISHABLE_KEY})
 if(['/sprint.js','/complete.js'].includes(url.pathname))return reply({locked:true},403)
 if(['/account','/parent-link','/interest-totals'].includes(url.pathname))return account(req,env,url.pathname)
 if(url.pathname==='/interest'){
  if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return reply({},403)
  const {id,plan,on}=await req.json().catch(()=>null)||{}
  if(typeof id!=='string'||!(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/).test(id)||!['sprint','complete'].includes(plan)||typeof on!=='boolean')return reply({},400)
  await initVotes(env)
  await env.DB.prepare(on?'INSERT OR IGNORE INTO launch_interest(voter,plan) VALUES (?,?)':'DELETE FROM launch_interest WHERE voter=? AND plan=?').bind(id,plan).run()
  return reply({on})
 }
 if(url.pathname==='/milestone'){
  if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json')return new Response(null,{status:403})
  const {run,stage}=await req.json().catch(()=>null)||{}
  if(!/^[a-f0-9-]{36}$/.test(run)||!['result','quick_win','offer'].includes(stage))return new Response(null,{status:400})
  await env.DB.prepare('CREATE TABLE IF NOT EXISTS funnel (run TEXT PRIMARY KEY, result INTEGER DEFAULT 0, quick_win INTEGER DEFAULT 0, offer INTEGER DEFAULT 0, payment INTEGER DEFAULT 0)').run()
  await env.DB.prepare("CREATE VIEW IF NOT EXISTS funnel_totals AS SELECT count(*) AS results,coalesce(sum(quick_win),0) AS corrected,coalesce(sum(offer),0) AS offers,coalesce(sum(payment),0) AS payments FROM funnel").run()
  await env.DB.prepare('INSERT INTO funnel(run,result,quick_win,offer) VALUES (?,1,?,?) ON CONFLICT(run) DO UPDATE SET quick_win=max(quick_win,excluded.quick_win),offer=max(offer,excluded.offer)').bind(run,+(stage!=='result'),+(stage==='offer')).run()
  return new Response(null,{status:204})
 }
 const file=url.pathname==='/app.js'?'app.js':'index.html'
 return new Response(assets[file],{headers:{'content-type':file==='app.js'?'application/javascript; charset=utf-8':'text/html; charset=utf-8','cache-control':'no-store'}})
}}
