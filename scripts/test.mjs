import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
const source=readFileSync('web/app.js','utf8')
const problem=new Function('const state={a:[],level:2};'+source.slice(source.indexOf('function problem'),source.indexOf('function home'))+';return problem')()
for(let i=0;i<15;i++){
 let seen=new Set()
 for(let t=-30;t<70;t++){
 let p=problem(i,t)
 assert.equal(p.y,p.values[p.idx])
 assert.equal(new Set(p.values).size,4)
 assert(!seen.has(p.q))
 seen.add(p.q)
 }
}
const db=new DatabaseSync(':memory:')
const DB={prepare(sql){const s=db.prepare(sql);return {run:()=>s.run(),bind:(...args)=>({run:()=>s.run(...args)})}}}
const run=crypto.randomUUID()
for(const stage of ['result','quick_win','offer','offer','result','payment']){
 const r=await worker.fetch(new Request('https://test.example/milestone',{method:'POST',headers:{origin:'https://test.example','Content-Type':'application/json'},body:JSON.stringify({run,stage})}),{DB})
 assert.equal(r.status,stage==='payment'?400:204)
}
assert.deepEqual({...db.prepare('SELECT * FROM funnel_totals').get()},{results:1,corrected:1,offers:1,payments:0})
console.log('1500 question checks and funnel test passed')

assert.deepEqual([0,1,2,3,4].map(i=>problem(i).y),['17','87.5','5','37','30'])

const mock={}
const lookup=id=>mock[id]??={children:Array.from({length:4},()=>({})),focus(){}}
const demoTest=new Function('$','const letters="ABCD";'+source.slice(source.indexOf('function options('),source.indexOf('function problem('))+';return {demoAnswer,demoRetry,checkRetry}')(lookup)
for(let i=0;i<4;i++){
 demoTest.demoAnswer(i)
 assert.equal(mock.demo.children[i].className,i===2?'choice yes':'choice no')
 demoTest.demoRetry()
 demoTest.checkRetry(i)
 assert.equal(mock.retryChoices.children[i].className,i===1?'choice yes':'choice no')
 assert.match(mock.retryNote.innerHTML,/sum is −3/)
}
const landing=readFileSync('web/index.html','utf8')
assert.doesNotMatch(landing,/Fictional student|fictional review/i)
assert.doesNotMatch(source+landing,/No reviews published yet/)
assert.match(landing,/85 additional questions/)
console.log('Demo answer paths and plan copy passed')

const recallSource=readFileSync('web/recheck.js','utf8')
let now=1000000,hiddenChange,guess=false
const doc={hidden:false,addEventListener:(name,fn)=>hiddenChange=fn}
const learner={a:[],work:{}}
const checks=new Function('state','document','performance','Date','$','problem',recallSource+';return {startWatch,stopWatch,captureDiagnostic,recallStats,recallPanel,logRecall,recallProblem}')(
 learner,doc,{now:()=>now},class extends Date{static now(){return now}},()=>({getAttribute:()=>String(guess)}),problem)
for(let i=0;i<15;i++){
 checks.startWatch()
 now+=1000*(i+1)
 doc.hidden=true;hiddenChange();now+=10000;doc.hidden=false;hiddenChange()
 guess=i===2
 checks.captureDiagnostic(i,(problem(i).idx+Number(i===1))%4)
 assert.equal(learner.trace[i].ms,(i+1)*1000)
}
assert.deepEqual(learner.recall.map(r=>[r.i,r.reason]),[[1,'miss'],[2,'guess'],[14,'time']])
assert.match(checks.recallPanel(),/1 correct guess/)
const hour=3600000
now+=48*hour-1
assert.equal(checks.recallStats().due.length,0)
now++
assert.equal(checks.recallStats().due.length,3)
const item=learner.recall[0]
checks.logRecall(item,-10,3000)
assert.equal(item.due,now+24*hour)
now=item.due
checks.logRecall(item,checks.recallProblem(item.i,1).y,5000)
assert.equal(item.due,now+7*24*hour)
now=item.due
checks.logRecall(item,checks.recallProblem(item.i,2).y,4000)
assert.equal(item.due,null)
assert.equal(checks.recallStats().kept,1)
assert.match(checks.recallPanel(),/Passed twice/)
assert.equal(JSON.stringify(learner).match(/[<>&]/),null)
for(let i=0;i<15;i++){
 const seen=new Set()
 for(let k=0;k<30;k++){
 const p=checks.recallProblem(i,k)
 assert(!seen.has(p.q))
 assert(Number.isFinite(p.y)&&p.why)
 seen.add(p.q)
 }
}
console.log('Blind recheck: visible time, confidence, slow answers, 48h/24h/7d, history and 450 variants passed')

const setupSource=readFileSync('web/planner.js','utf8')+readFileSync('web/onboarding.js','utf8')
const testStudent={work:{},a:[],trace:{0:{ms:3700},1:{ms:5800},2:{ms:3000,guess:true}}}
const view={html:'',saved:0}
const setup=new Function('state','page','save','ask','report','$',setupSource+`
return {openSetup,finishSetup,skipSetup,firstReview,sprintPitch,goalPanel,validPrefs,set(p){preferences=p}}
`)(testStudent,s=>view.html=s,()=>view.saved++,i=>view.question=i,()=>view.edit=true,()=>view)
setup.openSetup()
assert.match(view.html,/Skip setup/)
setup.skipSetup()
assert.equal(view.question,0)
assert.deepEqual(testStudent.prefs,{})
setup.openSetup(true)
setup.set({score:'500–590',target:'700',time:'19:00',focus:'I run out of time',name:'ignore'})
setup.finishSetup()
assert.equal(view.edit,true)
assert.equal(testStudent.time,'19:00')
assert(!('name' in testStudent.prefs))
assert.match(setup.sprintPitch(),/700.*timed sets/)
assert.equal(setup.firstReview([0,1,2]),1)
testStudent.prefs.focus='I rush and slip up'
assert.equal(setup.firstReview([0,1,2]),2)
testStudent.prefs.focus='I guess too often'
assert.equal(setup.firstReview([0,1,2]),2)
assert.deepEqual(setup.validPrefs({target:'bad',time:'no'}),{})
console.log('Onboarding skip, edit, goal, time and personalized review order passed')

const retryState={a:Array(15).fill(0),work:{1:{reason:1,done:0}},tries:1}
const retryDom={next:{},answers:{},resumeFix:{},quickTip:{hidden:true},hintBtn:{setAttribute(){}}}
let screen=''
const retry=new Function('state','problem','page','$',`
let current,selected
const trackStudy=()=>{},letters='ABCD',misses=()=>[1,3],save=()=>{},milestone=()=>{},reportAfterFix=()=>page('offer'),schedule=()=>'<div>schedule</div>'
`+source.slice(source.indexOf('function options('),source.indexOf("$('demo').innerHTML"))+source.slice(source.indexOf('function correctionQuestion'),source.indexOf('const stageNames'))+`
`+source.slice(source.indexOf('function quick('),source.indexOf('function train('))+`
return {quick,correctionQuestion,choose,submitAnswer,toggleQuickTip,previewSchedule,get:()=>current}
`)(retryState,problem,html=>screen=html,id=>retryDom[id])
retry.correctionQuestion(1,-2)
assert.match(screen,/\$110/)
retry.choose(retry.get().p.values.indexOf('110'))
retry.submitAnswer()
assert.match(screen,/137.50/)
assert.match(screen,/\$130/)
assert.match(screen,/Practice a different mistake/)
assert.equal((screen.match(/onclick="choose\(/g)||[]).length,4)
assert.match(screen,/id=next disabled/)
retry.submitAnswer()
assert.equal(retryState.tries,2)
assert.deepEqual(retryState.lastMiss,{i:1,t:-2,answer:problem(1,-2).values.indexOf('110')})
retry.quick(1)
assert.match(screen,/137.50/)
assert.match(screen,/\$130/)
retry.choose(2)
retry.toggleQuickTip()
assert.equal(retryDom.quickTip.hidden,false)
retry.previewSchedule()
assert.match(screen,/Continue correction/)
retryDom.quickTip.hidden=true
retryDom.answers.innerHTML=''
retryDom.next.disabled=true
retryDom.resumeFix.onclick()
assert.equal(retryDom.quickTip.hidden,false)
assert.match(retryDom.answers.innerHTML,/choice picked/)
assert.equal(retryDom.next.disabled,false)
assert.match(screen,/\$130/)
retry.choose((retry.get().p.idx+1)%4)
retry.submitAnswer()
assert.equal(retryState.tries,3)
assert.match(screen,/\$150/)
retry.choose(retry.get().p.idx)
retry.submitAnswer()
assert.equal(screen,'offer')
assert.equal(retryState.lastMiss,undefined)
assert.deepEqual(retryState.win,{i:1,t:-4})
console.log('Screenshot regression: $110 correction, inline choices, hint, plan, retries and success passed')

assert.doesNotMatch(landing+source,/Know what to practice|Let’s check that step|Try a fresh question<|button class=btn disabled>Pay/)
assert.match(landing,/Plans and pricing/)

{
 const render=new Function('state','session','problem','due',`
 let html
 const page=x=>html=x,misses=()=>[0],firstReview=()=>0,recallStats=()=>({due}),
 resultCard=task=>task,empty=()=>'',improvement=empty,goalPanel=empty,calendarEntry=empty,reset='',comparison=empty,evidence=()=>'<article>Check your work</article>',
 recallPanel=empty,shareBtn='',schedule=empty,reminder=empty,milestone=empty,readyForSprint=()=>true,summary=empty
 `+source.slice(source.indexOf('function progressGroup'),source.indexOf('connect()',source.indexOf('function report(detailed=false)')))+';report();return html.split(\'<div class=progressMore>\')[0]')
 const data={a:[1],work:{}}
 assert.match(render(data,{},problem,[]),/Resume diagnostic/)
 data.a=Array(15).fill(1)
 assert.match(render(data,{},problem,[]),/Review my first mistake free/)
 data.win={i:0}
 assert.match(render(data,{},problem,[]),/train\(0\)/)
 assert.match(render(data,{access:true},problem,[]),/Start Day 3/)
 assert.match(render(data,{complete:true,access:true},problem,[]),/today’s practice/)
 assert.match(render(data,{},problem,[1]),/Start your recheck/)
 console.log('Progress next steps passed')
}
{
 const post=async(plan,on,origin='https://test.example')=>worker.fetch(new Request('https://test.example/interest',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({id:run,plan,on})}),{DB})
 assert.equal((await post('pro',true)).status,400)
 assert.equal((await post('complete',true,'https://wrong.example')).status,403)
 for(const plan of ['sprint','sprint','complete'])assert.equal((await post(plan,true)).status,200)
 assert.equal(db.prepare('SELECT count(*) n FROM launch_interest').get().n,2)
 await post('sprint',false)
 assert.equal(db.prepare('SELECT plan FROM launch_interest').get().plan,'complete')
 const pack=await (await worker.fetch(new Request('https://test.example/app.js'),{})).text()
 const state={a:Array.from({length:15},(_,i)=>problem(i).idx),work:{},prefs:{target:'700'},trace:{},level:2}
 const session={}
 const build=new Function('state','session','problem','document',pack.slice(0,pack.indexOf('const $=id=>'))+source.slice(source.indexOf('const misses='),source.indexOf('function reminder('))+readFileSync('web/sprint.js','utf8')+readFileSync('web/complete.js','utf8')+';return {resultCard,improvement,trackStudy,weekSummary,practiceStats,routeSecondModule,bankItem,logRecall,recallProblem,scenarioText,coach}')(state,session,problem,{addEventListener(){}})
 assert.match(build.improvement(),/All 15 correct/)
 state.trace[3]={guess:true}
 assert.match(build.improvement(),/Guessed right/)
 for(let i=0;i<15;i++)state.a[i]=(problem(i).idx+1)%4
 const result=build.resultCard('Free correction')
 assert.match(result,/Preview payment · \$14.99/)
 assert.match(result,/View detailed report/)
 assert.doesNotMatch(result,/skillRow|weeklyPanel|<details>/)
 assert(result.indexOf('Preview payment')<result.indexOf('Free correction'))
 session.access=true
 assert.doesNotMatch(build.resultCard('Open Day 3'),/Preview payment/)
 session.owner=true
 assert.match(build.resultCard('Open Day 3'),/Preview payment/)
 session.owner=false
 session.access=false
 const html=build.improvement()
 assert.equal((html.match(/<div class=skillRow>/g)||[]).length,5)
 assert.match(html,/Target 700/)
 assert.match(html,/15 questions/)
 assert.match(html,/0 of 15 correct/)
 for(let i=0;i<15;i++)assert(!build.coach(i).includes('undefined'))
 build.trackStudy(true,0);build.trackStudy(false,1)
 assert.match(build.weekSummary(build.practiceStats()),/2 practice answers on 1 days?/)
 assert.match(build.scenarioText(12,3),/15\/15/)
 session.complete=true
 const r={i:1,history:[]}
 for(let i=0;i<3;i++){
  const h=build.logRecall(r,build.recallProblem(1,i).y,1000)
  assert.equal(r.due,[h.at+7*86400000,h.at+14*86400000,null][i])
 }
 for(const n of [0,14,15,22]){
  const day={sim:true,ids:Array.from({length:44},(_,i)=>i%15),variants:Array.from({length:44},(_,i)=>Math.floor(i/15)),answers:Array.from({length:22},(_,i)=>[i%15,1,Number(i<n)])}
  state.course={days:{},sessions:{today:day}}
  build.routeSecondModule(day)
  assert.equal(day.route,n>=15?'challenge':'foundation')
  assert.equal(new Set(day.ids.slice(22)).size,15)
  assert.equal(new Set(day.ids.map((i,k)=>build.bankItem(day,k).q)).size,44)
  assert(day.ids.every((i,k)=>Number.isFinite(build.bankItem(day,k).y)))
 }
 console.log('Votes, report, weekly activity, extended rechecks and adaptive routes passed')
}

{
 const render=new Function('state','session','full',`let html
 const page=x=>html=x,launchChoice=()=>'',schedule=()=>'',focusIds=()=>[1],problem=()=>({skill:'Slope'})
 `+source.slice(source.indexOf('function purchaseFlow('),source.indexOf('function continueFree('))+';purchaseFlow(false,full);return html')
 for(const a of [[],[1],Array(15).fill(1)])for(const full of [true,false])for(const user of [{},{owner:true,access:true,entitled:true,complete:true}]){
 const html=render({a},user,full)
 assert(html.includes(full?'disabled>Pay $29':'disabled>Pay $14.99'))
 assert.match(html,/Preview only/)
 }
 console.log('Guest and owner payment previews passed')
}
