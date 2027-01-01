function completeTools(){
 const sessions=state.course?.sessions||{}
 const history=Object.keys(sessions).sort().reverse()
 return '<div class=tools><button class=out onclick="desmosNotes()">Desmos shortcuts</button><button class=out onclick="weeklyReview()">Weekly parent report</button></div><br>'+
 (history.length?'<details><summary>Practice history</summary>'+history.map(d=>'<p><button class=out onclick="studySession(\''+d+'\')">'+d+' · '+(sessions[d].done?'Review':'Resume')+'</button></p>').join('')+'</details>':'')
}
function desmosNotes(){
 const examples=[
 ['Solve a system','y = 2x + 1','y = 10 − x','Select the intersection (3, 7). The first coordinate is x. If the question asks for x + y, enter 10.'],
 ['Find both roots','y = x² − 5x + 6','y = 0','Select the two x-intercepts, (2, 0) and (3, 0). Both x-values solve the equation.'],
 ['Evaluate a function','f(x) = 2x² − 3','f(−4)','Enter the function first and the input on the next line. The result is 29.'],
 ['Locate a minimum','y = (x − 4)² + 7','','Select the vertex (4, 7). The minimum value is 7 and it occurs at x = 4.']
 ]
 page('<div class=cap>Calculator practice</div><h2>Desmos shortcuts</h2><p>Enter each expression on its own line in the <a class=subtle href="https://www.desmos.com/calculator" target=_blank rel=noopener>graphing calculator ↗</a>.</p>'+examples.map(([title,a,b,text])=>'<div class=box><h3>'+title+'</h3><div class=feedback>'+a+'<br>'+b+'</div><p>'+text+'</p></div>').join('<br>')+'<div class=tools><button class=btn onclick="showCalendar()">Back to calendar</button></div>')
}
function makeSession(d){
 const {order}=rankedSkills()
 const counts=mathTopics.map(()=>0)
 for(const x of Object.values(state.course?.sessions||{}))for(const i of x.ids)counts[i]++
 const ids=[],variants=[]
 for(let j=0;j<d.count;j++){
  const rank=d.sim?(j*7)%15:j%3===0?j/3%3:(j*7)%15
  const i=order[rank]
  ids.push(i);variants.push(counts[i]++)
 }
 return {ids,variants,sim:d.sim,answers:[],until:d.sim?Date.now()+2100000:0}
}
function bankItem(day,k){
 const i=day.ids[k],v=day.variants[k]
 if(k>=22&&day.route==='challenge'){
  const p=recallProblem(i,100+v)
  return {i,q:p.q,y:p.y,steps:p.why}
 }
 return drill(i,3,v%2,v)
}
function studySession(date){
 if(!session.complete||!dateOK(date))return report()
 const course=courseState()
 course.sessions??={}
 if(!course.sessions[date]){
  const first=studyDates().dates[0]
  if(first?.date!==date)return showCalendar()
  course.started??=date
  course.sessions[date]=makeSession(first);save()
 }
 const day=course.sessions[date],k=day.answers.length
 const exit='<button class=out onclick="showCalendar()">Calendar</button>'
 if(day.done){
  const n=day.answers.filter(a=>a[2]).length
  return page('<div class=row><div class=cap>'+date+' · Math</div>'+exit+'</div><h2>'+n+' of '+k+' correct</h2><p>Practice results only. Open a question to review the solution.</p>'+moduleReport(day)+day.answers.map(([i,v,ok],j)=>{
   const q=bankItem(day,j)
   return '<details><summary>'+(ok?'✓':'×')+' '+(j+1)+'. '+mathTopics[i]+'</summary><p>'+q.q+'</p><p>Your answer · '+(v===null?'Skipped':Number(v))+' / Correct · '+q.y+'</p><p>'+q.steps+'</p></details>'
  }).join('')+'<div class=tools>'+exit+'<button class=out onclick="weeklyReview()">Weekly report</button></div>')
 }
 if(day.sim&&k===22&&!day.until){
  routeSecondModule(day)
  page('<h2>Module 1 complete</h2><p>Module 2 has 22 questions and a new 35-minute timer. Your first 22 answers guide the next set. With 15 or more correct you get challenge questions. Both routes revisit missed skills when possible.</p><div class=tools><button class=btn id=module2>Start module 2</button>'+exit+'</div>')
  $('module2').onclick=()=>{day.until=Date.now()+2100000;save();studySession(date)}
  return
 }
 const p=bankItem(day,k)
 const end=day.sim&&k<22?22:day.ids.length
 page('<div class=row><div class=cap>'+(day.sim?'Module '+(k<22?1:2)+' · '+(k%22+1)+' of 22':mathTopics[p.i]+' · '+(k+1)+' of '+end)+'</div>'+exit+'</div><progress max="'+day.ids.length+'" value="'+k+'"></progress><div class=box><strong id=remaining></strong><div class=tools><a class=subtle href="https://www.desmos.com/calculator" target=_blank rel="noopener noreferrer">Open graphing calculator ↗</a></div><div class=question>'+p.q+'</div><form id=dailyForm><label for=response>Numerical answer</label><input id=response type=number step=any required><button class=btn>Submit answer</button></form><div id=dailyFeedback></div></div>')
 const clock=$('remaining')
 function record(value){
  if(value!==null)trackStudy(value===p.y,p.i)
  day.answers.push([p.i,value,Number(value===p.y)])
  if(day.answers.length===end){day.until=0;day.done=end===day.ids.length}
  save()
  if(day.sim)return studySession(date)
  $('dailyForm').remove()
  $('dailyFeedback').innerHTML='<div class=feedback><b>'+(value===p.y?'Correct':'Correct answer · '+p.y)+'</b><p>'+p.steps+'</p></div><button class=btn onclick="studySession(\''+date+'\')">'+(day.done?'See results':'Next question')+'</button>'
 }
 function tick(){
  if(!clock.isConnected||day.answers.length!==k)return clearInterval(timer)
  const left=day.until-Date.now()
  if(left<=0){
   clearInterval(timer)
   while(day.answers.length<end-1)day.answers.push([day.ids[day.answers.length],null,0])
   return record(null)
  }
  clock.textContent=duration(left)+' left · Timers keep running if you leave'
 }
 $('dailyForm').onsubmit=e=>{
  e.preventDefault()
  if(day.answers.length!==k)return
  if(day.sim&&Date.now()>=day.until)return tick()
  const value=$('response').valueAsNumber
  if(Number.isFinite(value))record(value)
 }
 const timer=day.sim?setInterval(tick,500):null
 if(day.sim)tick()
}

function weeklyReview(){
 const rows=weeklyTotals(state)
 page('<div class=cap>Complete · Practice history</div><h2>Weekly parent report</h2><p>Completed daily sets and simulations, grouped by your first day of practice.</p>'+(rows.length?rows.map(([n,d,c,t])=>'<div class=studyDate><b>Week '+n+'</b><span>'+d+' sessions</span><small>'+c+' of '+t+' correct</small></div>').join(''):'<p>Finish a session to see your weekly results.</p>')+'<div class=tools>'+(state.a.length===15?'<button class=btn onclick="parentReport()">Review and share</button>':'<button class=out onclick="start()">Finish diagnostic to share</button>')+'<button class=out onclick="showCalendar()">Calendar</button></div>')
}

function routeSecondModule(day){
 if(day.route||day.answers.length!==22)return
 const score=day.answers.filter(a=>a[2]).length
 day.route=score>=15?'challenge':'foundation'
 const mistakes=[...new Set(day.answers.filter(a=>!a[2]).map(a=>a[0]))]
 const pool=mistakes.length?mistakes:day.ids.slice(0,7)
 const repeats=pool.slice(0,7)
 while(repeats.length<7)repeats.push(pool[repeats.length%pool.length])
 const mixed=Array.from({length:15},(_,i)=>(i*7+2)%15)
 repeats.forEach((i,k)=>mixed.splice(k*3,0,i))
 const used=mathTopics.map(()=>0)
 for(const other of Object.values(state.course?.sessions||{})){
  other.ids.forEach((id,j)=>{if(other!==day||j<22)used[id]=Math.max(used[id],other.variants[j]+1)})
 }
 mixed.forEach((i,j)=>{day.ids[22+j]=i;day.variants[22+j]=used[i]++})
}
function moduleReport(day){
 const moduleScore=a=>a.filter(x=>x[2]).length+'/22'
 return (day.sim?'<p>Module 1 · '+moduleScore(day.answers.slice(0,22))+' &nbsp; Module 2 · '+moduleScore(day.answers.slice(22))+(day.route==='challenge'?' · Challenge':day.route==='foundation'?' · Foundation':'')+'</p>':'')+
 '<details><summary>Results by skill</summary>'+mathTopics.map((name,i)=>{
 const answers=day.answers.filter(a=>a[0]===i)
 return answers.length?'<p>'+name+' · '+answers.filter(a=>a[2]).length+'/'+answers.length+' correct · '+answers.filter(a=>a[1]===null).length+' skipped</p>':''
 }).join('')+'</details>'
}
