import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
import fs from 'node:fs'
const rows=new Map(),paid=new Set()
globalThis.fetch=async (url,options)=>{
 const id=options.headers.Authorization.slice(7)
 if(url.endsWith('/user'))return Response.json({id,email:id+'@example.test',email_confirmed_at:'2027-01-01'})
 assert(url.endsWith('/rpc/pinpoint_progress'))
 const {expected,payload}=JSON.parse(options.body)
 const row=rows.get(id)||{revision:0,state:null}
 if(expected!==undefined){
 if(row.revision!==expected)return Response.json({conflict:true})
 row.revision++;row.state=payload;rows.set(id,row)
 }
 return Response.json({...row,access:paid.has(id)})
}
const req=(id,path='/account',data)=>worker.fetch(new Request('https://study.test'+path,{method:data?'PUT':'GET',headers:{origin:'https://study.test','content-type':'application/json',...(id?{Authorization:'Bearer '+id}:{})},body:JSON.stringify(data)}),{SUPABASE_URL:'https://test.invalid',PREVIEW_OWNER:'owner@example.test'})
assert.equal((await req(null)).status,401)
assert.equal((await req('free','/sprint.js')).status,403)
assert.equal((await req('owner','/sprint.js')).status,403)
const data={accountId:"free",revision:0,state:{a:[0,1],work:{}}}
assert.equal((await req('free','/account',data)).status,200)
assert.equal((await req('free','/account',data)).status,409)
assert.deepEqual((await (await req('free')).json()).state,data.state)
assert.equal((await (await req('other')).json()).state,null)
assert.equal((await req('free','/account',{accountId:"free",revision:1,state:{...data.state,course:{days:{}}}})).status,403)
paid.add('free')
assert.equal((await req('free','/sprint.js')).status,403)
const source=fs.readFileSync('web/sprint.js','utf8')
const {items,days}=new Function('const state={},focusIds=()=>[0];'+source+';return {items,days:courseState().days}')()
const questions=new Set()
for(let day=3;day<=14;day++){
 const list=items(day)
 for(const p of list){assert(Number.isFinite(p.y)&&p.steps&&p.q);assert(!questions.has(p.q));questions.add(p.q)}
 days[day]={complete:true,answers:list.map(p=>({i:p.i,v:p.y,good:true}))}
}
assert.equal(questions.size,85)
const saved={a:Array(15).fill(1),work:{},course:{days}}
assert.equal((await req('free','/account',{accountId:"free",revision:1,state:saved})).status,403)
assert.deepEqual((await (await req('free')).json()).state,data.state)
for(const id of ['owner','free','other']){
 const account=await (await req(id)).json()
 assert.equal(account.access,false)
 assert.equal(account.entitled,false)
 assert.equal(account.complete,false)
 assert.equal((await req(id,'/complete.js')).status,403)
 assert.equal((await req(id,'/account',{accountId:id,revision:account.revision,state:saved})).status,403)
}
console.log('Access, isolation, version conflicts, 85 distinct exercises and paid course lock passed')
const drill=new Function(source+';return drill')()
for(let i=0;i<15;i++)for(let d=3;d<=15;d++)for(let k=0;k<(d===15?500:d===14?15:d===13?10:6);k++){
 const {q,y}=d===15?drill(i,3,k%2,k):drill(i,d,k)
 const [x,b,c,e,f]=q.replaceAll('−','-').match(/-?\d+(?:\.\d+)?/g).map(Number)
 const expected=k%2?[
  2*((c-b)/x)+3,x*(1-b/100)*(1+c/100),e-x*c,x-e,(b-c)*e,
  Math.ceil((c-b)/x)-1,x*x/2,(c+b)/x,b+c/x,x*(1+b/100)**2,
  Math.sqrt(b/x)*c,b*3/4,-x*b,-c,x*(60*c+e)/b
 ][i]:[
 (c-x)/b,b/(1+x/100),(e-b)/(c-x),Math.max((x+Math.sqrt(x*x-4*b))/2,(x-Math.sqrt(x*x-4*b))/2),2*b-x,
 Math.floor((x-c)/b)+1,(x/2)**2,3*e**2+2*e-c,6*(x+b)-5*x,x/8,x*b*b,c/b*100,
 b-x*c,-x,x/45*120
 ][i]
 assert(Math.abs(expected-y)<1e-6,JSON.stringify([i,k,q,y,expected]))
}
console.log('8775 template evaluations passed')

assert.equal((await req('other','/account',data)).status,409)

const student=crypto.randomUUID()
const actual=fs.readFileSync('web/app.js','utf8')
const q=new Function("const state={level:2,a:[1]};"+actual.slice(actual.indexOf('function problem('),actual.indexOf('function home('))+";return problem")()
const a=Array.from({length:15},(_,i)=>q(i).idx)
a[0]=(a[0]+1)%4;a[3]=(a[3]+1)%4
const snapshot={a,level:2,prefs:{score:'500–590',target:'700',focus:'I run out of time'},win:{i:0,t:-1},work:{}}
rows.set(student,{state:snapshot,revision:4})
const supa=globalThis.fetch
let issued=false
globalThis.fetch=async(url,options)=>{
 if(!url.endsWith('/issue'))return supa(url,options)
 assert.deepEqual(JSON.parse(options.body),{student,missed:[0,3],remaining:[3],fixed:0,paid:false})
 issued=true
 return Response.json({token:'a'.repeat(64),expires:Date.now()+86400000})
}
const link=(accountId,revision)=>worker.fetch(new Request('https://study.test/parent-link',{method:'POST',headers:{origin:'https://study.test','content-type':'application/json',Authorization:'Bearer '+student},body:JSON.stringify({accountId,revision})}),{REPORT_SERVICE_KEY:'test-only',SUPABASE_URL:'https://test.invalid'})
assert.equal((await link('other',4)).status,409)
assert.equal((await link(student,1)).status,409)
assert.equal(issued,false)
assert.equal((await link(student,4)).status,200)
assert.equal(issued,true)
const packed=await (await worker.fetch(new Request('https://study.test/app.js'),{})).text()
const exercise=new Function('session','state','problem',`
let result
const preview={},$=()=>preview,focusIds=()=>[3,0]
const page=html=>result=html,report=()=>result='free',readyForSprint=()=>true,plan=()=>['','','Practice'],milestone=()=>{},schedule=()=>'',reminder=()=>'',misses=()=>[0,3],shareBtn='Send to my parent'
`+packed.slice(0,packed.indexOf('let watch=null'))+packed.slice(packed.indexOf('function offer()'),packed.indexOf('let checkingAccess'))+`
showOffer()
const screen=result
purchaseFlow(false)
const checkout=result
paidStart()
const blocked=result
session.entitled=true;session.access=true
paidStart()
return {screen,checkout,blocked,confirm:result,preview}`)({signed:true},snapshot,q)
assert.match(exercise.screen,/Quadratic roots/)
assert.equal(exercise.preview.textContent,undefined)
assert.match(exercise.screen,/Preview the \$29 plan/)
assert.match(exercise.screen,/Send to my parent/)
assert.match(exercise.checkout,/Continue free practice/)
assert.match(exercise.blocked,/Payment preview/)
assert.match(exercise.confirm,/Start Day 3/)
console.log('Account-bound parent reports, offer, checkout preview and entitled Day 3 passed')

const planner=fs.readFileSync('web/planner.js','utf8')
const complete=fs.readFileSync('web/complete.js','utf8')
const learner={a:[],prefs:{target:'750',prior:600},course:{days:{},sessions:{}}}
let fakeTime=Date.parse('2027-01-01T12:00:00')
class Clock extends Date{constructor(...args){super(...(args.length?args:[fakeTime]))}static now(){return fakeTime}}
const sim=new Function('state','Date','problem',planner+source+complete+';return {dateKey,parseResults,studyDates,makeSession,bankItem,weeklyTotals,rankedSkills,explainPick}')(learner,Clock,q)
const parsed=sim.parseResults('skill,correct,total,Math score\nSlope,2,10,600\nSlope,0,2,600\nAlgebra,8,10,600')
assert.deepEqual(parsed.results.Slope,[2,12])
assert.equal(parsed.value,600)
assert.throws(()=>sim.parseResults('skill,correct,total\nSlope,9,2'))
assert.throws(()=>sim.parseResults('skill,correct,total\nUnknown,2,9'))
learner.a=Array.from({length:15},(_,i)=>q(i).idx)
learner.a[4]=(learner.a[4]+1)%4
learner.prefs.results={Slope:[1,10],Systems:[8,10]}
assert.equal(sim.rankedSkills().order[0],2)
assert.match(sim.explainPick(2),/1 of 10 correct in Slope/)
learner.a=[]
learner.prefs.results=parsed.results
learner.prefs.exam='2027-01-10'
assert.equal(sim.studyDates().dates.length,9)
assert.equal(sim.studyDates().dates[0].topic,2)
assert.equal(sim.studyDates().dates.at(-1).count,6)
learner.prefs.exam='2027-05-01'
learner.course.started=sim.dateKey()
const all=new Set()
let mocks=0
for(let d=0;d<90;d++){
 const day=sim.studyDates().dates[0]
 const entry=sim.makeSession(day)
 if(entry.sim){mocks++;assert.equal(entry.ids.length,44)}
 learner.course.sessions[day.date]=entry
 for(let k=0;k<entry.ids.length;k++){
  const p=sim.bankItem(entry,k)
  assert(!all.has(p.q),p.q);all.add(p.q)
  entry.answers.push([p.i,p.i===2?0:p.y,Number(p.i!==2)])
 }
 entry.done=true
 fakeTime+=86400000
}
assert.equal(mocks,6)
assert(all.size>1000)
assert.equal(sim.studyDates().dates.length,0)
assert(sim.studyDates().recurring.includes(2))
assert.equal(sim.weeklyTotals(learner).length,13)
assert(JSON.stringify(learner).length<85000)
assert(!(await (await req('free','/sprint.js')).text()).includes('function studySession'))
assert(!(await (await req('owner','/sprint.js')).text()).includes('function studySession'))
new Function(packed)
console.log(all.size+' distinct 90-day items, '+JSON.stringify(learner).length+' characters, import, tier access, exam cutoff, recurring topics and 13 weekly summaries passed')
const previewData={a:[],prefs:{target:'700',exam:'2027-04-04',results:{Slope:[1,10]}}}
const renderCard=new Function('state','Date','session','problem','shareBtn',planner+';return completePreview')(previewData,Clock,{},q,'Send to my parent')
const shortWeek=renderCard(true)
assert.equal((shortWeek.match(/onclick="pickDay/g)||[]).length,3)
assert.match(shortWeek,/1 of 10 correct in Slope/)
assert.match(shortWeek,/Aiming for 700 on SAT Math/)
previewData.prefs={}
assert.equal((renderCard().match(/onclick="pickDay/g)||[]).length,7)
assert.match(renderCard(),/Sample schedule/)
console.log('Complete preview: sample, goal, skill rationale and exam cutoff passed')
