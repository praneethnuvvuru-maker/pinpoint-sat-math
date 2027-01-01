// Elapsed time counts visible question time only.
let watch=null
function pauseWatch(){
 if(watch&&watch.since!==null){watch.ms+=performance.now()-watch.since;watch.since=null}
}
function stopWatch(){
 pauseWatch()
 const ms=watch?Math.round(watch.ms):0
 watch=null
 return ms
}
function startWatch(ms=0){
 watch={ms,since:document.hidden?null:performance.now()}
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)pauseWatch()
 else if(watch&&watch.since===null)watch.since=performance.now()
})
function flagGuess(button){
 const flag=button.getAttribute('aria-pressed')!=='true'
 button.setAttribute('aria-pressed',String(flag))
 button.textContent=flag?'✓ Marked as a guess':'I’m guessing'
}
function leaveDiagnostic(){
 if(watch&&current?.mode==='test'){
  state.trace??={}
  state.trace[current.i]={ms:stopWatch(),guess:$('guess')?.getAttribute('aria-pressed')==='true'}
  save()
 }
 home()
}
function captureDiagnostic(i,v){
 state.trace??={}
 const data=state.trace[i]={ms:stopWatch(),guess:$('guess').getAttribute('aria-pressed')==='true'}
 state.a[i]=v
 if(i===14&&!state.recall){
  const now=Date.now()
  const entries=state.a.map((answer,j)=>({i:j,wrong:answer!==problem(j).idx,guess:!!state.trace[j]?.guess,ms:state.trace[j]?.ms||0}))
  const longest=entries.filter(x=>!x.wrong&&!x.guess&&x.ms>0).sort((a,b)=>b.ms-a.ms)[0]
  const targets=entries.filter(x=>x.wrong||x.guess||x===longest)
  state.recall=targets.map(({i,wrong,guess})=>({i,reason:wrong?'miss':guess?'guess':'time',due:now+48*3600000,history:[]}))
 }
}
function seconds(ms){return ms>0?Math.max(1,Math.round(ms/1000))+'s':'—'}
function reasonOf(r){return r.reason==='miss'?'Missed':r.reason==='guess'?'Guessed right':'Longest unflagged correct answer'}
function recallStats(){
 const list=state.recall||[]
 const due=list.filter(r=>r.due!==null&&r.due<=Date.now())
 const next=Math.min(...list.filter(r=>r.due!==null).map(r=>r.due))
 return {list,due,next,kept:list.filter(r=>r.due===null||r.followup).length}
}
function paceChart(){
 const times=state.a.map((v,i)=>state.trace?.[i]?.ms||0)
 const max=Math.max(...times)
 if(!max)return ''
 const bars=times.map((ms,i)=>{
  const color=state.a[i]!==problem(i).idx?'missed':state.trace[i]?.guess?'guessed':'correct'
  const desc='Q'+(i+1)+' · '+problem(i).skill+' · '+seconds(ms)+' · '+(color==='guessed'?'correct guess':color)
  return '<span aria-label="'+desc+'" title="'+desc+'" role="img"><i class="'+color+'" style="height:'+Math.max(2,Math.round(ms/max*64))+'px"></i>'+(i+1)+'</span>'
 }).join('')
 return '<div class=pace>'+bars+'</div><div class=legend><span>Correct</span><span>Guessed right</span><span>Missed</span></div><details><summary>Time on all 15 questions</summary>'+times.map((ms,i)=>'<div class="history row">Q'+(i+1)+' · '+problem(i).skill+'<b>'+seconds(ms)+'</b></div>').join('')+'</details>'
}
function recallPanel(){
 const {list,due,next,kept}=recallStats()
 if(!list.length)return ''
 const guesses=list.filter(r=>r.reason==='guess')
 const count=list.filter(r=>r.reason==='miss').length
 const slow=list.find(r=>r.reason==='time')
 const title=due.length?due.length+' skills ready to recheck':kept===list.length?'Two checks passed on every tracked skill':guesses.length?guesses.length+' correct '+(guesses.length===1?'guess':'guesses')+' to double-check':'Your blind recheck'
 return '<div class="box recall"><div class=cap>Blind recheck · '+kept+' of '+list.length+' passed twice</div><h3>'+title+'</h3><p>'+count+' missed · '+guesses.length+' guessed right'+(slow?' · Longest unflagged correct answer was Q'+(slow.i+1)+' ('+seconds(state.trace?.[slow.i]?.ms)+')':'')+'</p>'+
 paceChart()+'<div class=tracks>'+list.map(r=>'<span class="'+(r.due===null?'kept':r.history.at(-1)?.ok?'once':'')+'">Q'+(r.i+1)+'</span>').join('')+'</div>'+
 (due.length?'<button class=btn onclick="beginRecall()">Start mixed check · '+Math.min(5,due.length)+' '+(due.length===1?'question':'questions')+'</button>':Number.isFinite(next)?'<b>Next check · '+new Date(next).toLocaleString()+'</b><div class=tools><button class=out onclick="recallReminder()">Add to calendar</button></div>':'')+
 '<p>Answer without choices or hints after 48 hours. A correct answer comes back 7 days later. A miss restarts that skill tomorrow. Complete adds a 14-day follow-up after two passes.</p><details><summary>See my question history</summary>'+list.map(r=>'<div class=history><b>Q'+(r.i+1)+' · '+problem(r.i).skill+'</b><br>'+reasonOf(r)+' · '+seconds(state.trace?.[r.i]?.ms)+r.history.map((h,k)=>{
 const p=recallProblem(r.i,k)
 return '<details><summary>'+new Date(h.at).toLocaleDateString()+' · '+(h.ok?'Passed':'Missed')+' · '+seconds(h.ms)+'</summary><p>'+p.q+'</p><p>Your answer · '+Number(h.v)+' / Correct · '+p.y+'</p><p>'+p.why+'</p></details>'
 }).join('')+'<br><small>'+(r.due===null?'Passed twice':r.followup?'14-day check due '+new Date(r.due).toLocaleString():'Due '+new Date(r.due).toLocaleString())+'</small></div>').join('')+'</details></div>'
}
function recallReminder(){
 const {next}=recallStats()
 if(!Number.isFinite(next))return report()
 const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const url=location.origin+'/?recheck=1'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Pinpoint//Blind recheck//EN','BEGIN:VEVENT','UID:recheck-'+next+'@pinpoint','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(next),'DURATION:PT10M','SUMMARY:Pinpoint SAT Math recheck','URL:'+url,'DESCRIPTION:Open My progress in Pinpoint to start your blind recheck.','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:Pinpoint recheck','END:VALARM','END:VEVENT','END:VCALENDAR','']
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}));a.download='pinpoint-recheck.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
// Each form uses a numeric response and a different context from the diagnostic.
function recallProblem(i,k){
 const n=5+k,b=2*n+3
 const [q,y,why]=[
 ['A delivery costs $7 plus $4 per box. An order costs $'+(4*n+7)+'. Each box holds 3 books. How many books are in the order?',3*n,'Subtract 7 and divide by 4 to get '+n+' boxes. Multiply by 3.'],
 ['After a 20% increase, a club has '+(6*n)+' members. How many members joined?',n,'Divide '+6*n+' by 1.2 to get '+5*n+' original members. Subtract that from the new count.'],
 ['A line perpendicular to y = −x/'+n+' + 4 passes through (2, '+b+'). What is its y-coordinate at x = 5?',b+3*n,'The perpendicular slope is '+n+'. Moving 3 units right adds '+3*n+' to '+b+'.'],
 ['The zeros of x² − '+(n+2)+'x + '+2*n+' are a and b. What is (a − b)²?',(n-2)**2,'The roots are 2 and '+n+'. Square their difference.'],
 ['Two pens and one notebook cost $'+b+'. One pen and one notebook cost $'+(n+3)+'. How much do one pen and two notebooks cost in dollars?',n+6,'Subtract the totals for a pen price of $'+n+'. Each notebook costs $3. Add the pen and two notebooks.'],
 ['What is the smallest integer x for which '+(3*n+7)+' − 3x is less than 7?',n+1,'Subtract 7, then solve for x. Dividing by −3 reverses the inequality, so x must exceed '+n+'.'],
 ['A circular garden has area '+n*n+'π square meters. How many meters is its diameter?',2*n,'The square root of '+n*n+' gives radius '+n+'. Double the radius.'],
 ['For f(t) = t² − 3t, what is f(−'+n+') − f('+n+')?',6*n,'The squared terms cancel. The linear terms give '+3*n+' − (−'+3*n+').'],
 ['The mean of 5 scores is '+b+'. Removing one score lowers the mean by 2. Which score was removed?',b+8,'Subtract 4 × '+(b-2)+' from 5 × '+b+'.'],
 ['A sample doubles every 4 hours. After 12 hours there are '+8*n+' cells. How many were there initially?',n,'There were 3 doublings. Divide by 8.'],
 ['Two similar triangles have side lengths in the ratio 2 to 3. The smaller area is '+4*n+'. What is the larger area?',9*n,'Multiply by the square of 3/2, which is 9/4.'],
 ['Of '+(100+k)+' players, 40 are seniors. Of those seniors, '+2*(1+k%19)+' are captains. Among seniors, what percent are captains? Enter the number without %. ',5*(1+k%19),'Divide '+2*(1+k%19)+' by 40 and multiply by 100.'],
 ['What is the coefficient of x in (x − '+n+')(3x + 4)?',4-3*n,'Combine 4x with −'+3*n+'x.'],
 ['For y = 2(x + '+n+')² + 3, what is the x-coordinate of the lowest point?',-n,'The square reaches zero when x + '+n+' = 0.'],
 ['A machine makes '+3*n+' parts in 12 minutes. How many parts can it make in 1 hour and 20 minutes?',20*n,'Multiply the 12-minute output by 80/12.']
 ][i]
 return {q,y,why}
}
let recallBatch
function beginRecall(){
 const {due}=recallStats()
 if(!due.length)return report()
 due.sort((a,b)=>a.due-b.due)
 const queue=due.slice(0,5)
 for(let i=queue.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]]
 }
 recallBatch={queue,results:[]}
 showRecallItem()
}
function showRecallItem(){
 const {queue,results}=recallBatch
 if(results.length===queue.length)return recallResults()
 const r=queue[results.length],p=recallProblem(r.i,r.history.length)
 page('<div class=row><div class=cap>Blind recheck · '+(results.length+1)+' of '+queue.length+'</div><button onclick="report()">Save & exit</button></div><progress max="'+queue.length+'" value="'+results.length+'"></progress><div class=box><div class=question id=blindPrompt></div><form id=blindForm><label for=blindNumber>Your answer</label><input type=number required step=any id=blindNumber autocomplete=off><button class=btn>Submit answer</button></form><p>Solutions appear at the end of this set.</p></div>')
 $('blindPrompt').textContent=p.q
 startWatch()
 $('blindForm').onsubmit=e=>{
  e.preventDefault()
  const v=$('blindNumber').valueAsNumber
  if(!Number.isFinite(v))return
  const result=logRecall(r,v,stopWatch())
  trackStudy(result.ok,r.i);results.push({r,p,...result});save();showRecallItem()
 }
}
function logRecall(r,v,ms){
 const p=recallProblem(r.i,r.history.length)
 const h={at:Date.now(),v,ok:v===p.y,ms}
 const twice=h.ok&&r.history.at(-1)?.ok
 r.history.push(h)
 const extended=twice&&!r.followup&&typeof session!=='undefined'&&session.complete
 r.followup=!!extended
 r.due=extended?h.at+14*86400000:twice?null:h.at+(h.ok?168:24)*3600000
 return h
}
function recallResults(){
 const {results}=recallBatch
 page('<div class=cap>Blind recheck</div><h2>'+results.filter(h=>h.ok).length+' of '+results.length+' correct without hints</h2>'+results.map(({r,p,ok,ms,v})=>'<div class="box recall"><b>'+(ok?'✓ Correct':'Review')+' · '+problem(r.i).skill+'</b><p>'+p.q+'</p><p>Your answer · '+v+' &nbsp; Correct · '+p.y+'</p><p>'+p.why+'</p><small>Diagnostic · '+seconds(state.trace?.[r.i]?.ms)+' / This question · '+seconds(ms)+'<br>'+(r.due===null?'Check complete':r.followup?'Check again in 14 days':ok?'Check again in 7 days':'Try again in 24 hours')+'</small></div>').join('')+recallPanel()+'<button class=out onclick="report()">My progress</button>')
}
