const mathTopics=['Linear equations','Percent change','Slope','Quadratic roots','Systems','Inequalities','Circle area','Function notation','Means','Exponential growth','Similar triangles','Conditional probability','Equivalent expressions','Vertex form','Unit rates']
const domains={'algebra':[0,2,4,5],'advanced math':[3,7,9,12,13],'problem solving and data analysis':[1,8,11,14],'geometry and trigonometry':[6,10]}
const normalizeTopic=x=>x.toLowerCase().replace(/[-–]/g,' ').replace(/&/g,'and').trim().replace(/\s+/g,' ')
function parseResults(text){
 const rows=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(l=>l.trim()).map(l=>l.split(/[,\t;]/).map(v=>v.trim().replace(/^"|"$/g,'')))
 const header=rows.shift().map(normalizeTopic)
 const pos=(...names)=>header.findIndex(v=>names.includes(v))
 const skill=pos('skill','domain','topic'),yes=pos('correct','right'),total=pos('total','questions'),score=pos('math score','score')
 if(skill<0||yes<0||total<0||!rows.length||rows.length>1000)throw Error('Use a header of skill,correct,total and at least one data row.')
 const results={}
 let value
 for(const [index,row] of rows.entries()){
  const name=normalizeTopic(row[skill]||''),i=mathTopics.findIndex(t=>normalizeTopic(t)===name)
  if(i<0&&!Object.hasOwn(domains,name))throw Error('Unknown skill on row '+(index+2)+'. Use a listed skill or domain.')
  const key=i<0?name:mathTopics[i]
  if(!/^\d{1,4}$/.test(row[yes])||!/^\d{1,4}$/.test(row[total])||+row[total]<1||+row[yes]>+row[total])throw Error('Check the correct and total counts on row '+(index+2)+'.')
  if(score>=0&&row[score]){
   const n=Number(row[score])
   if(!Number.isInteger(n)||n<200||n>800||n%10||value&&value!==n)throw Error('Use one Math score from 200 to 800 in increments of 10.')
   value=n
  }
  results[key]??=[0,0];results[key][0]+=+row[yes];results[key][1]+=+row[total]
 }
 return {results,value}
}
function dateKey(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function dateShift(date,n){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return dateKey(d)}
function daysBetween(a,b){return Math.round((Date.parse(b)-Date.parse(a))/86400000)}
function dateOK(d){return /^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&dateShift(d,0)===d}
function examPanel(){
 return '<div class=examFields><label for=exam>Test date (optional)</label><input type=date id=exam min="'+dateKey()+'" value="'+(dateOK(preferences.exam)?preferences.exam:'')+'" onchange="preferences.exam=this.value;updatePlanNote()"><details id=imports><summary>Use a previous practice test</summary><p>Enter your Math score or add a CSV with skill results. The file stays on this device.</p><label for=prior>Math score (200–800)</label><input id=prior type=number min=200 max=800 step=10 value="'+(Number(preferences.prior)||'')+'" oninput="preferences.prior=Number(this.value)||undefined;updatePlanNote()"><label for=csv>CSV file</label><input type=file id=csv accept=".csv,.tsv,.txt" onchange="importFile(this)"><small>Or paste or type your results below. Use one row per skill or domain.</small><textarea id=rawResults rows=4 aria-label="Practice test results" placeholder="skill,correct,total&#10;Algebra,6,10&#10;Percent change,2,5"></textarea><div class=tools><button class=out onclick="readResults()">Preview results</button><button class=subtle onclick="clearImport()">Clear import</button></div><details><summary>Supported topics</summary><p>Algebra, Advanced Math, Problem-Solving and Data Analysis, Geometry and Trigonometry</p><p>'+mathTopics.join(', ')+'</p></details></details><div id=parsed role=status></div></div>'
}
function importSummary(){
 if(!$('parsed'))return
 $('parsed').textContent=Object.entries(preferences.results||{}).map(([k,v])=>k+' · '+v[0]+'/'+v[1]).join('   •   ')
}
function clearImport(){delete preferences.results;$('rawResults').value='';$('csv').value='';importSummary();updatePlanNote()}
async function importFile(input){
 const f=input.files[0]
 if(!f)return
 if(f.size>250000){$('parsed').textContent='Choose a CSV under 250 KB.';return}
 try{const text=await f.text();if(input.isConnected){$('rawResults').value=text;readResults()}}catch{$('parsed').textContent='Unable to read that file.'}
}
function readResults(){
 try{
 const {results,value}=parseResults($('rawResults').value)
 preferences.results=results
 if(value){preferences.prior=value;$('prior').value=value}
 importSummary();updatePlanNote();return true
 }catch(e){$('parsed').textContent=e.message;return false}
}
function checkSetup(){
 if(!$('exam')||typeof $('exam').reportValidity!=='function')return true
 if(!$('exam').reportValidity())return false
 if(!$('prior').validity.valid){$('imports').open=true;$('prior').reportValidity();return false}
 if($('rawResults').value.trim()&&!readResults()){$('imports').open=true;return false}
 return true
}
function practiceProfile(){
 const pref=state.prefs||{},today=dateKey()
 const exam=dateOK(pref.exam)?pref.exam:null
 const gap=Number(pref.target)-(pref.prior||(pref.score==='Below 500'?490:Number(pref.score?.slice(0,3))))
 const horizon=exam?daysBetween(today,exam):90
 const size=gap>=100?15:gap>0&&gap<=50?10:12
 return {horizon,exam,size,goal:Number(pref.target)||0}
}
function rankedSkills(){
 const points=mathTopics.map((_,i)=>(state.a[i]!=null&&state.a[i]!==problem(i).idx?6:0)+(state.trace?.[i]?.guess?2:0))
 for(const [key,[good,total]] of Object.entries(state.prefs?.results||{})){
 const ids=Object.hasOwn(domains,key)?domains[key]:[mathTopics.indexOf(key)]
 for(const i of ids)if(i>=0)points[i]+=12*(total-good)/(total+2)
 }
 const stats=points.map(()=>({bad:0,good:0,days:0}))
 for(const day of Object.values(state.course?.sessions||{})){
 const failed=new Set()
 for(const [i,,ok] of day.answers){if(ok)stats[i].good++;else{stats[i].bad++;failed.add(i)}}
 for(const i of failed)stats[i].days++
 }
 const score=i=>points[i]+stats[i].bad*3-stats[i].good*1.5+(stats[i].days>1?3:0)
 const order=points.map((_,i)=>i).sort((a,b)=>score(b)-score(a)||a-b)
 return {order,stats}
}
function studyDates(){
 const {horizon,exam,size}=practiceProfile()
 const {order,stats}=rankedSkills()
 const start=state.course?.started||dateKey()
 const elapsed=Math.max(0,daysBetween(start,dateKey()))
 const days=Math.max(0,Math.min(horizon,90-elapsed))
 const recurring=order.filter(i=>stats[i].days>=2)
 const dates=Array.from({length:days},(_,j)=>{
  const date=dateShift(dateKey(),j)
  const prior=state.course?.sessions?.[date]
  const sim=prior?prior.sim:(j+elapsed+1)%14===0&&(!exam||horizon-j>1)
  const topic=prior?.ids[0]??order[j%5]
  return {date,sim,topic,count:prior?.ids.length??(sim?44:exam&&j===horizon-1?6:size),prior}
 })
 return {dates,recurring,elapsed}
}
function explainPick(i){
 const facts=[]
 const prior=state.prefs?.results||{}
 const key=prior[mathTopics[i]]?mathTopics[i]:Object.keys(domains).find(k=>prior[k]&&domains[k].includes(i))
 if(key){
 const [n,d]=prior[key]
 facts.push('You got '+Number(n)+' of '+Number(d)+' correct in '+key+' on your previous test.')
 }
 if(state.a[i]!=null&&state.a[i]!==problem(i).idx)facts.push('You missed this skill on the diagnostic.')
 else if(state.trace?.[i]?.guess)facts.push('You marked this question as a guess.')
 const history=rankedSkills().stats[i]
 if(history.bad)facts.push('You missed '+history.bad+' of the last '+(history.good+history.bad)+' practice questions on this skill.')
 return facts.join(' ')||'The set mixes this topic with other skills. Your answers determine what comes next.'
}
function showCalendar(){
 if(!session.complete)return purchaseFlow(false,true)
 const {dates,recurring}=studyDates(),profile=practiceProfile()
 const full=!!session.complete
 const start=dates[0]
 const show=d=>'<div class=studyDate><b>'+new Date(d.date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'})+'</b><span>'+(d.sim?'Timed Math simulation':mathTopics[d.topic])+'</span><small>'+(d.prior?.done?'Complete':d.count+' questions')+'</small></div>'
 page('<div class=row><div class=cap>Complete · '+(full?'Study calendar':state.a.some(a=>a!=null)||Object.keys(state.prefs?.results||{}).length?'Personalized preview':'Demo calendar')+'</div><button class=subtle onclick="report()">My progress</button></div><h2>'+(start?'Today’s practice':'No upcoming sessions')+'</h2><p>'+(profile.goal?'Goal · '+profile.goal+' SAT Math. ':'')+(profile.exam?'Test date · '+profile.exam+'. ':'')+(state.prefs?.prior?'Last score · '+Number(state.prefs.prior)+'. ':'')+'Practice ends on day 90 from your first session or the day before your test, whichever comes first.</p><div class=tools><button class=out onclick="openSetup(true)">Edit goals or import results</button>'+(state.a.length<15?'<button class=btn onclick="start()">'+(state.a.length?'Resume':'Start')+' free diagnostic</button>':'')+(full&&start?'<button class=out onclick="exportStudyPlan()">Download schedule</button>':'')+'</div>'+(full&&start?'<p>Calendar download is a snapshot. Future sessions may change.</p>':'<br>')+
 (start?'<div class="box lesson">'+show(start)+'<p>'+(start.sim?'Two 35-minute modules, with solutions after the test.':explainPick(start.topic))+'</p>'+(full?'<button class=btn onclick="studySession(dateKey())">'+(start.prior?.done?'Review today':start.prior?'Resume':'Start practice')+'</button>':'<small>Preview only · Coming soon.</small>')+'</div>':'<p>Check your test date or plan duration.</p>')+
 (recurring.length?'<p>Missed in multiple sessions · '+recurring.map(i=>mathTopics[i]).join(', ')+'</p>':'')+
 (full?completeTools():'')+
 dates.slice(1).reduce((html,d,i)=>html+(i%7===0?'<details '+(i===0?'open':'')+'><summary>Upcoming week '+(1+Math.floor(i/7))+'</summary>':'')+show(d)+(i%7===6||i===dates.length-2?'</details>':''),'')+
 '<div class=tools><button class=out onclick="report()">My progress</button></div>')
}
function calendarEntry(){
 return '<div class="box calendarEntry"><div class=cap>Complete'+(session.complete?'':' · Preview')+'</div><h3>Daily practice calendar</h3><p>Use your test date and practice results to choose what to study first.</p><button class=out onclick="showCalendar()">Preview payment · $29</button></div>'
}
function weeklyTotals(progress){
 const sessions=progress?.course?.sessions
 if(!sessions)return []
 const start=progress.course.started
 if(!dateOK(start))return []
 const weeks={}
 for(const [day,data] of Object.entries(sessions)){
  if(!data.done||!dateOK(day))continue
  const n=Math.floor(daysBetween(start,day)/7)
  if(!(n>=0&&n<13))continue
  const row=weeks[n]??=[n+1,0,0,0]
  row[1]++;row[2]+=data.answers.filter(a=>a[2]===1).length;row[3]+=data.answers.length
 }
 return Object.values(weeks)
}
function importSetup(){
 openSetup(true)
 $('imports').open=true
 $('exam').focus()
}
function exportStudyPlan(){
 if(!session.complete)return purchaseFlow(false,true)
 const {dates}=studyDates()
 if(!dates.length)return
 const time=/^\d\d:\d\d$/.test(state.time)?state.time.replace(':',''):'1900'
 const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Pinpoint//Study calendar//EN']
 for(const d of dates){
 if(d.prior?.done)continue
 const title=d.sim?'Timed Math simulation':mathTopics[d.topic]
 lines.push('BEGIN:VEVENT','UID:pinpoint-'+d.date+'@pinpoint','DTSTAMP:'+stamp,'DTSTART:'+d.date.replaceAll('-','')+'T'+time+'00','DURATION:PT'+(d.sim?70:d.count*2)+'M','SUMMARY:SAT Math - '+title,'DESCRIPTION:Open Pinpoint for the latest daily set.','URL:'+location.origin+'/','END:VEVENT')
 }
 lines.push('END:VCALENDAR','')
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar'}))
 link.download='Pinpoint-study-plan.ics';link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

function completePreview(inResults=false){
 const {dates}=studyDates()
 const week=dates.slice(0,7)
 const hasResults=state.a.some(a=>a!=null)||Object.keys(state.prefs?.results||{}).length||Object.keys(state.course?.sessions||{}).length
 const label=session.complete?'Complete calendar':hasResults?'Complete preview · Based on your results':'Complete demo · Sample schedule'
 const title=week.length?((hasResults||session.complete?'Your next ':'Example of ')+week.length+(week.length===1?' day':' days')+' of practice'):'Practice calendar'
 const tabs=week.map((d,i)=>{
  const day=new Date(d.date+'T12:00:00')
  const label=day.toLocaleDateString('en-US',{weekday:'short'})
  return '<button type=button aria-label="'+day.toLocaleDateString('en-US',{month:'long',day:'numeric'})+'" aria-pressed="'+(i===0)+'" onclick="pickDay(this,'+i+')">'+label+'<b>'+day.getDate()+'</b></button>'
 }).join('')
 const preview=week.length?'<div class=dayTabs>'+tabs+'</div><div class=dayContent aria-live=polite>'+previewLesson(week[0])+'</div>':'<p>Choose a future test date to preview your practice schedule.</p>'
 const goal=practiceProfile().goal
 const calendar='<div class=weekPreview><div class=weekLabel>'+label+'</div><h3>'+title+'</h3>'+(goal?'<p>Aiming for '+goal+' on SAT Math</p>':'')+preview+
 '<button class=fullCTA onclick="showCalendar()">'+(session.complete?'Open my calendar':'Preview payment · $29')+' →</button>'+
 (inResults?'<div class=offerOptions><button onclick="purchaseFlow(false,true)">Preview the $29 plan</button>'+shareBtn+'</div>':'<button class=goalCTA onclick="openSetup(true)">Set my goal and test date</button>')+'</div>'
 if(!inResults)return calendar
 return '<div class=completeCard><div class=completeCopy><div class=planLabel>Complete · $29 USD once</div><h3>Up to 90 days of daily practice</h3><p>Get the full Sprint, 1,000+ practice variants, timed Math tests, Desmos tips and weekly parent reports. Practice ends on day 90 from your first session or the day before your test, whichever comes first.</p><strong class="availability closed" style="display:inline-block">Coming soon</strong></div>'+calendar+'</div>'

}
function previewLesson(d){
 const count=d.count+' questions'
 const label=d.sim?'Timed Math simulation':mathTopics[d.topic]
 const note=d.sim?'Complete two 35-minute modules, then check your solutions.':explainPick(d.topic)
 return '<div class=lessonCount>'+count+(d.sim?' · 70 minutes':' · Mixed practice')+'</div><h4>'+label+'</h4><p>'+note+'</p>'
}
function pickDay(button,index){
 const box=button.closest('.weekPreview')
 const d=studyDates().dates[index]
 if(!d)return showCalendar()
 box.querySelectorAll('.dayTabs button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
 box.querySelector('.dayContent').innerHTML=previewLesson(d)
}
