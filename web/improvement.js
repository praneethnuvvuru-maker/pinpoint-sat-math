function interestSaved(plan){
 try{return localStorage.getItem('vote-'+plan)==='yes'}catch{return false}
}
function interestButton(plan){
 return '<button class="btn interest" data-plan="'+plan+'" onclick="vote(this)" aria-pressed="'+interestSaved(plan)+'">'+(interestSaved(plan)?'Interest saved · Undo':'I’m interested')+'</button>'
}
async function vote(btn){
 const plan=btn.dataset.plan,on=btn.getAttribute('aria-pressed')!=='true'
 const buttons=[...document.querySelectorAll('.interest[data-plan="'+plan+'"]')]
 const status=btn.parentElement.querySelector('.voteStatus')
 buttons.forEach(b=>b.disabled=true)
 try{
  const id=localStorage.getItem('pinpoint-voter')||crypto.randomUUID()
  localStorage.setItem('pinpoint-voter',id)
  const res=await fetch('/interest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,plan,on})})
  if(!res.ok)throw Error()
  localStorage.setItem('vote-'+plan,on?'yes':'no')
  for(const b of buttons){b.setAttribute('aria-pressed',String(on));b.textContent=on?'Interest saved · Undo':'I’m interested'}
  if(typeof session!=='undefined'&&session.owner)launchTotals()
  status.textContent=on?'Thanks! Your vote was counted.':'Your vote was removed.'
 }catch{status.textContent='Couldn’t save. Check your connection and browser storage, then retry.'}
 finally{buttons.forEach(b=>b.disabled=false)}
}
function launchChoice(plan){
 return '<div class=launch>'+interestButton(plan)+'<small class=voteStatus role=status></small></div>'
}
function practiceStats(){
 const rows=mathTopics.map((name,i)=>({name,i,hit:state.a[i]===problem(i).idx,guess:!!state.trace?.[i]?.guess,n:0,good:0}))
 const add=(i,good,n=1)=>{if(rows[i]){rows[i].n+=Number(n);rows[i].good+=Number(good)}}
 for(const r of rows){
  const w=state.work[r.i]
  if(state.drillStats?.[r.i])add(r.i,...state.drillStats[r.i])
  else {if(w?.done)add(r.i,w.correct,w.done);if(w?.passed)add(r.i,true)}
  if(state.fixStats?.[r.i])add(r.i,...state.fixStats[r.i])
  else if(state.win?.i===r.i)add(r.i,true)
  for(const h of state.recall?.find(x=>x.i===r.i)?.history||[])add(r.i,h.ok)
  const extra=state.setStats?.[r.i]
  if(extra)add(r.i,extra[0],extra[1])
 }
 for(const day of Object.values(state.course?.days||{}))for(const a of day.answers)add(a.i,a.good)
 for(const day of Object.values(state.course?.sessions||{}))if(day.done)for(const [i,,ok] of day.answers)add(i,ok)
 return rows
}
function priorities(rows){
 return rows.filter(r=>!r.hit||r.guess||r.good<r.n).sort((a,b)=>
 (a.hit+a.good)/(1+a.n)-(b.hit+b.good)/(1+b.n)||Number(b.guess)-Number(a.guess)||a.i-b.i)
}
function ratio(g,n){return n?Math.round(100*g/n)+'% · '+g+'/'+n:'—'}
function readiness(rows){
 const checked=state.recall||[],kept=checked.filter(x=>x.due===null||x.followup).length
 const lines=Object.entries(domains).map(([name,ids])=>{
  const group=ids.map(i=>rows[i]),g=group.filter(r=>r.hit).length
  const n=group.reduce((t,r)=>t+r.n,0),correct=group.reduce((t,r)=>t+r.good,0)
  return '<tr><th>'+name[0].toUpperCase()+name.slice(1)+'</th><td>'+g+'/'+ids.length+'</td><td>'+ratio(correct,n)+'</td></tr>'
 }).join('')
 return '<details><summary>Readiness by domain</summary><p><b>Readiness check · '+ratio(kept,checked.length)+'</b></p><small>Percentage of tracked skills passed twice without hints. Missed, guessed and slow answers enter the check. A dash means there’s no evidence yet.</small><table><thead><tr><th>Domain</th><th>First test</th><th>Practice</th></tr></thead><tbody>'+lines+'</tbody></table><small>Practice includes your corrections, drills, retests, blind checks, custom sets, Sprint answers and completed calendar sessions. These questions vary in difficulty.</small></details>'
}
function planPreview(){
 return '<details class=planPeek><summary>See my 14-day plan</summary>'+schedule()+(!session.access||session.owner?'<button class=btn onclick="purchaseFlow(false)">Preview payment · $14.99</button>':'')+'</details>'
}
function resultCard(task){
 const hit=15-misses().length,full=!session.owner&&(session.access||session.entitled||session.complete)
 const target=validPrefs(state.prefs).target
 const focus=focusIds().slice(0,2).map(i=>problem(i).skill.toLowerCase())
 const title=hit===15?'Keep challenging yourself':state.win?'Build on your first correction':'Turn your misses into a plan'
 const score='<div class=resultTop><div class=scoreDial style="--score:'+hit*24+'deg"><strong>'+hit+'<span>/15</span></strong></div><div><div class=cap>SAT Math diagnostic</div><h2>'+hit+' correct · '+(15-hit)+' missed</h2><small>'+(target?'Math goal · '+target:'15 skills tested')+'</small></div></div>'
 const pitch='<div class=sprintHero><div class=planTag>14-day Math Sprint</div><h3>'+title+'</h3><p>Start with '+focus.join(' and ')+'. Practice across 12 sessions, then compare your final 15 answers with today’s results.</p><div class=sprintMeta>85 questions &nbsp; · &nbsp; One-time payment</div><button class=btn onclick="purchaseFlow(false)">Preview payment · $14.99 →</button><small>Coming soon · No charge today</small></div>'
 return '<div class=resultShell>'+score+(full?'':pitch)+'<div class="'+(full?'memberNext':'freeNext')+'">'+task+'</div><button class=reportLink onclick="report(true)">View detailed report →</button></div>'
}
function improvement(){
 const rows=practiceStats(),focus=priorities(rows).slice(0,5)
 const hit=rows.filter(r=>r.hit).length,guess=rows.filter(r=>r.hit&&r.guess).length
 const target=validPrefs(state.prefs).target
 const patterns=['Confirmed a wrong step','Reading or calculation slip','Guess or another method'].map((s,i)=>[s,Object.values(state.work).filter(w=>w.reason===i).length]).filter(([,n])=>n)
 const lines=focus.map(r=>'<div class=skillRow><b>'+r.name+'</b><span>'+(r.hit?r.guess?'Guessed right':'Correct':'Missed')+'</span><strong>'+(r.n?ratio(r.good,r.n):'—')+'</strong></div>').join('')
 const final=state.course?.days?.[14]
 return '<div class="box insights"><div class=row><div class=cap>My SAT Math report</div><button class=subtle onclick="openSetup(true)">'+(target?'Target '+target+' · Edit':'Set my target')+'</button></div>'+
 '<h2>'+hit+' of 15 correct</h2><div class=scoreTrack>'+rows.map(r=>'<i class="'+(!r.hit?'missed':r.guess?'guessed':'hit')+'"></i>').join('')+'</div><p><b>'+Math.round(hit/15*100)+'% accuracy</b> · '+(15-hit)+' missed · '+guess+' guessed right</p>'+
 (final?.complete?'<p><b>Day 14 · '+final.answers.filter(a=>a.good).length+'/15</b> · '+final.answers.filter(a=>a.good&&!rows[a.i].hit).length+' previously missed skills answered correctly.</p>':'')+
 '<small>One question per skill. No SAT score prediction. Practice shows correct answers out of attempts. A dash means no attempts yet.</small>'+
 (focus.length?'<div class="skillRow labels"><span>Review first</span><span>Diagnostic</span><span>Practice</span></div>'+lines:'<p>All 15 correct without flagged guesses. Try a challenge set under Practice and retests.</p>')+
 (patterns.length?'<p>'+patterns.map(([s,n])=>s+' · '+n).join(' &nbsp; / &nbsp; ')+'</p>':'')+
 planPreview()+readiness(rows)+scenario(hit)+'</div>'+weeklyPanel(rows)
}
function trackStudy(ok,i){
 const days=state.activity??={},today=dateKey(),entry=days[today]??=[0,0,0,0]
 entry[0]+=Number(ok);entry[1]++
 if(Number.isInteger(i))entry[ok?2:3]|=1<<i
 for(const key of Object.keys(days))if(key<dateShift(today,-89))delete days[key]
}
function recentWeek(offset=0){
 const d=state.activity||{},today=dateKey()
 const keys=Array.from({length:7},(_,i)=>dateShift(today,i-6-offset))
 const entries=keys.map(k=>d[k]).filter(Boolean)
 return {keys,count:entries.length,good:entries.reduce((n,a)=>n+a[0],0),n:entries.reduce((n,a)=>n+a[1],0),wins:entries.reduce((n,a)=>n|a[2],0),misses:entries.reduce((n,a)=>n|a[3],0)}
}
function weekSummary(rows){
 const now=recentWeek(),prev=recentWeek(7)
 const fixed=rows.filter(r=>now.wins&(1<<r.i)&&(!r.hit||prev.misses&(1<<r.i)))
 const next=priorities(rows).filter(r=>!r.n||r.good<r.n).slice(0,3)
 return ['Diagnostic · '+rows.filter(r=>r.hit).length+'/15 correct','Last 7 days · '+now.n+' practice answer'+(now.n===1?'':'s')+' on '+now.count+(now.count===1?' day':' days'),now.n?'Practice accuracy · '+ratio(now.good,now.n):'',prev.n?'Previous 7 days · '+ratio(prev.good,prev.n):'',fixed.length?'Correct this week on previously missed skills · '+fixed.map(r=>r.name).join(', '):'',next.length?'Next practice · '+next.map(r=>r.name).join(', '):'Next goal · Complete a mixed set without hints.'].filter(Boolean).join('\n')
}
function weeklyPanel(rows){
 const now=recentWeek(),days=state.activity||{}
 let streak=0,key=days[dateKey()]?dateKey():dateShift(dateKey(),-1)
 while(days[key]&&streak<90){streak++;key=dateShift(key,-1)}
 return '<details class=weekly><summary>Weekly progress · '+now.count+' study '+(now.count===1?'day':'days')+'</summary><p>'+streak+'-day streak · One practice answer counts for the day. Aim for four days in any seven.</p><div class=weekDots>'+now.keys.map(k=>'<b class="'+(days[k]?'studied':'')+'">'+new Date(k+'T12:00:00').toLocaleDateString('en-US',{weekday:'short'})+'</b>').join('')+'</div><p class=note>'+weekSummary(rows)+'</p><small>Counts practice answers since tracking began. Diagnostic answers are excluded.</small><div class=tools><button class=out onclick="shareWeek()">Weekly parent report · Locked</button><button class=subtle onclick="parentReport()">Parent link</button></div></details>'
}
function shareWeek(){
 if(!session.complete)return purchaseFlow(false,true)
 const text='Pinpoint SAT Math\n'+weekSummary(practiceStats())
 page('<h2>Share weekly progress</h2><p>Review your summary before sharing. It contains no name, contact details or individual answers.</p><div class="box note" id=weeklyText></div><div class=tools><button class=btn id=copyWeek>Copy summary</button><a class=out href="mailto:?subject=Pinpoint%20weekly%20progress&body='+encodeURIComponent(text)+'">Open email draft</a><button class=subtle onclick="report()">Back</button></div>')
 $('weeklyText').textContent=text
 $('copyWeek').onclick=async()=>{try{await navigator.clipboard.writeText(text);$('copyWeek').textContent='Copied'}catch{$('copyWeek').textContent='Select the text above to copy'}}
}
let customSet
function setBuilder(i){
 const focus=state.a.length===15?priorities(practiceStats()).map(r=>r.i):[]
 const target=Number(validPrefs(state.prefs).target)
 page('<div class=cap>Practice builder</div><h2>Choose a practice set</h2><div class="box list builder"><label>Topic<select id=topic><option value="-1">'+(focus.length?'My review priorities':'Mixed skills')+'</option>'+mathTopics.map((t,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label>Level<select id=level><option value=0>Guided · Multiple choice</option><option value=1 '+(target>=700?'selected':'')+'>Challenge · Type your answer</option></select></label><label>Time available<select id=length><option value=3>About 5 min · 3 questions</option><option value=6>About 10 min · 6 questions</option><option value=10>About 20 min · 10 questions</option></select></label><small>'+(target?'Recommended format for your '+target+' goal. ':'')+'Time estimates only. You can stop anytime.</small><button class=btn id=buildSet>Start practice</button></div><button class=subtle onclick="report()">My progress</button>')
 $('buildSet').onclick=()=>runSet(+$('topic').value,+$('level').value,+$('length').value)
}
function runSet(i,level,count,daily=false){
 const pool=i>=0?[i]:state.a.length===15?priorities(practiceStats()).map(r=>r.i):[]
 if(!pool.length)pool.push(...mathTopics.keys())
 const seed=daily?Math.floor(Date.parse(dateKey())/86400000)%40+15:12+Math.floor(Math.random()*45)
 customSet={pool,level,count,seed,k:0,correct:0,daily}
 nextCustom()
}
function nextCustom(){
 const set=customSet,{pool,k,level,count,seed,daily}=set
 if(k===count)return page('<div class=cap>'+(daily?'Question of the day':'Practice complete')+'</div><h2>'+set.correct+' of '+count+' correct</h2><div class=tools><button class=btn onclick="'+(state.a.length===15?'report()':'start()')+'">'+(state.a.length===15?'See my progress':'Continue to diagnostic')+'</button><button class=out onclick="setBuilder()">Build another set</button></div>')
 const i=pool[k%pool.length],p=level?recallProblem(i,seed+k):problem(i,seed+k)
 page('<div class=row><div class=cap>'+mathTopics[i]+' · '+(k+1)+' of '+count+'</div><button class=subtle onclick="report()">Exit</button></div><div class=box><div class=question>'+p.q+'</div>'+(level?'<form id=customForm><label>Numerical answer<input id=customValue type=number step=any required></label><button class=btn>Check answer</button></form>':'<div class=choices id=customChoices>'+p.values.map(v=>'<button class=choice>'+v+'</button>').join('')+'</div>')+'<div id=setFeedback aria-live=polite></div></div>')
 function answer(ok){
  if(set.k!==k)return
  set.k++;set.correct+=Number(ok)
  const stats=state.setStats??={},row=stats[i]??=[0,0]
  row[0]+=Number(ok);row[1]++;trackStudy(ok,i);save()
  $(level?'customForm':'customChoices').remove()
  $('setFeedback').innerHTML='<div class=feedback><b>'+(ok?'Correct':'Review this step')+' · '+p.y+'</b><p>'+p.why+'</p></div><button class=btn onclick="nextCustom()">'+(set.k===count?'See result':'Next question')+'</button>'
 }
 if(level)$('customForm').onsubmit=e=>{e.preventDefault();answer($('customValue').valueAsNumber===p.y)}
 else Array.from($('customChoices').children).forEach((el,j)=>el.onclick=()=>answer(j===p.idx))
}
function dailyQuestion(){runSet(Math.floor(Date.parse(dateKey())/86400000)%15,1,1,true)}
function coach(i){
 const r=practiceStats()[i],p=problem(i)
 const simple=['Work backward to find x. Then read the question again. Does it ask for x or an expression containing x?','A 20% discount leaves 80 cents of each dollar. Divide the sale price by 0.8 to get the price on the tag.','Draw a small triangle between the points. Divide the change in height by the change across.','Roots are the two places where the graph touches or crosses the horizontal axis.','Make the y terms opposites so adding the equations makes them disappear.','Picture a number line in a mirror. Multiplying by a negative swaps left and right.','The diameter goes all the way across. Your radius goes only halfway.','Write the input in parentheses everywhere you see x, then square before multiplying.','The mean is an equal share. Multiply it by the group size to recover the total.','Each doubling uses the last result as the new starting point.','Find how many copies of the shorter base fit in the longer base. Use that same factor for the heights.','Remove every piece that is not red. Only the red pieces go in the bottom of the fraction.','Each bracket gives one way to make an x term. Combine them.','A square can reach zero. Find the input that makes it happen.','Get one minute’s output, then count how many minutes you have.']
 const other=['Substitute the value of x back into both sides, then compute the requested expression.','Multiply each price choice by 0.8. Keep the one that reproduces the sale price.','Plot the line on a grid and check the change for one step to the right. For a perpendicular line, rotate the slope triangle a quarter turn.','Factor the polynomial and set each factor to zero. Use the two numbers to evaluate the requested quantity.','Isolate y in the second equation and substitute it into the first.','Test values on either side of the boundary in the original inequality.','Use area = π × diameter² ÷ 4.','Evaluate the expression in a calculator with a negative input inside parentheses.','Measure each known value’s distance above or below the mean. The missing value must balance those differences.','Make a table at hours 0, 3, 6 and 9. Double at each step.','Set up a proportion using height divided by base for both triangles.','Draw one mark per red item and circle only the round ones. Count circled marks over all marks.','Set x to 1 in the identity. Solve the resulting equation for k.','Compare the function at the proposed x-value and one unit on either side.','Convert the per-minute rate to an hourly rate first. Then multiply by 1.5.']
 return '<details><summary>Explain in simpler words</summary><p>'+simple[i]+'</p><b>'+p.tip+'</b></details><details><summary>Try another method</summary><p>'+other[i]+'</p></details>'+(r.n?'<small>Previous practice · '+ratio(r.good,r.n)+' correct on this skill</small>':'')+'<div class=tools><button class=subtle onclick="runSet('+i+',0,1)">Try a similar question</button><button class=subtle onclick="runSet('+i+',1,1)">Try without choices</button></div>'
}

function scenario(hit){
 if(hit===15)return ''
 const left=15-hit,n=Math.min(left,3)
 return '<details><summary>What if I fix more mistakes?</summary><p>Keep your '+hit+' correct answers and choose how many misses you could fix on this same set.</p><label>Extra correct answers<input type=range min=0 max="'+left+'" value="'+n+'" style="width:100%" oninput="showScenario(this,'+hit+')"></label><output aria-live=polite>'+scenarioText(hit,n)+'</output><p>Illustration only. Your results stay unchanged.</p></details>'
}
function scenarioText(hit,n){return '+'+n+' correct → '+(hit+n)+'/15 · '+Math.round((hit+n)*100/15)+'% accuracy'}
function showScenario(input,hit){input.closest('details').querySelector('output').textContent=scenarioText(hit,Number(input.value))}

function launchTotals(){
 if(!session.owner)return
 const node=$('interestTotals')
 if(!node)return
 fetchTotals()
 async function fetchTotals(){
  try{
   const r=await authorized('/interest-totals')
   if(!r.ok)throw Error()
   const {sprint,complete}=await r.json()
   node.textContent='Owner view · Anonymous interest by browser · Sprint '+Number(sprint)+' · Complete '+Number(complete)
  }catch{node.textContent='Interest counts unavailable.'}
 }
}
