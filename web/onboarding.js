const setupOptions={
 score:['Below 500','500–590','600–690','700–800','No score yet'],
 target:['550','600','650','700','750','800'],
 focus:['I run out of time','I guess too often','I rush and slip up','I get stuck on concepts'],
 time:['07:00','16:00','19:00','21:00']
}
const setupLabels={time:['7 AM','4 PM','7 PM','9 PM']}
const studyTips=[
 'We’ll start with the missed question you spent the most time on.',
 'We’ll check flagged guesses first when you miss one. Correct guesses also return in your blind recheck.',
 'We’ll review your quickest miss first so you can check for a skipped step.',
 'We’ll work through a missed skill step by step before you try it again.'
]
let preferences,editingSetup
function validPrefs(raw){
 const data={}
 for(const key of Object.keys(setupOptions))if(setupOptions[key].includes(raw?.[key]))data[key]=raw[key]
 if(dateOK(raw?.exam))data.exam=raw.exam
 if(Number.isInteger(raw?.prior)&&raw.prior>=200&&raw.prior<=800&&raw.prior%10===0)data.prior=raw.prior
 if(raw?.results&&typeof raw.results==='object'){
 const entries=Object.entries(raw.results).filter(([k,v])=>(mathTopics.includes(k)||Object.hasOwn(domains,k))&&Array.isArray(v)&&v.length===2&&v.every(Number.isInteger)&&v[0]>=0&&v[1]>=1&&v[0]<=v[1])
 if(entries.length)data.results=Object.fromEntries(entries)
 }
 return data
}
function openSetup(edit=false){
 editingSetup=edit
 preferences=validPrefs(state.prefs)
 if(edit&&preferences.exam&&preferences.exam<dateKey())delete preferences.exam
 if(edit)preferences.time=setupOptions.time.includes(state.time)?state.time:undefined
 setupStep(1)
}
function optionGroup(key,title){
 const group=setupOptions[key].map((value,i)=>'<button type=button aria-pressed="'+(preferences[key]===value)+'" onclick="togglePref(this,\''+key+'\','+i+')">'+(setupLabels[key]?.[i]||value)+'</button>').join('')
 return '<fieldset><legend>'+title+'</legend><div class="prefGrid '+key+'">'+group+'</div></fieldset>'
}
function togglePref(btn,key,i){
 const value=setupOptions[key][i]
 preferences[key]=preferences[key]===value?undefined:value
 Array.from(btn.parentNode.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(setupOptions[key][j]===preferences[key])))
 updatePlanNote()
}
function setupStep(step){
 if(step===2&&!checkSetup())return
 const intro=step===1
 page('<div class="box setup"><div class=row><div class=cap>Your study plan · '+step+' of 2</div><button class=subtle onclick="skipSetup()">'+(editingSetup?'Cancel':'Skip setup')+'</button></div><div class=setupMeter><i></i><i class="'+(intro?'':'filled')+'"></i></div><div class=setupHead><h2>'+(intro?'What’s your SAT Math goal?':'How do you study?')+'</h2><svg aria-hidden=true width=62 height=62 viewBox="0 0 64 64" stroke="#20264a" stroke-width="2.5" fill="#c9d0ff"><circle cx=28 cy=36 r=25 /><circle cx=28 cy=36 r=16 fill="white"/><circle cx=28 cy=36 r=7 fill="#ffdc63"/><path d="M28 36L55 9M46 18V10L55 2V10H62L54 18Z" fill="#ffdc63" stroke-linejoin="round"/></svg></div><p>'+(intro?'Choose a starting point and a target. You can leave either blank.':'Pick a challenge to guide your review and a time for your practice reminder.')+'</p>'+
 (intro?optionGroup('score','Most recent Math score')+optionGroup('target','Score you’re aiming for')+examPanel():optionGroup('focus','What usually costs you points?')+optionGroup('time','When could you practice?'))+
 '<div class=planNote id=planNote aria-live=polite></div><div class=setupNav><button class=out onclick="'+(intro?(editingSetup?'report()':'home()'):'setupStep(1)')+'">Back</button><button class=btn onclick="'+(intro?'setupStep(2)':'finishSetup()')+'">'+(intro?'Continue →':editingSetup?'Save preferences':'Start my free diagnostic →')+'</button></div><small>'+(intro?'Optional · Saved with your progress. These details stay out of parent reports.':'15 questions · No card required. Calendar reminders are optional.')+'</small></div>')
 if(intro)importSummary()
 updatePlanNote()
}
function updatePlanNote(){
 const {score,target,focus,time}=preferences
 const parts=[preferences.prior?'Score '+preferences.prior:score,preferences.exam?'Test '+preferences.exam:'',target?'Goal '+target:'',time?'Practice at '+setupLabels.time[setupOptions.time.indexOf(time)]:''].filter(Boolean)
 $('planNote').textContent=(parts.join('  ·  ')||'Your diagnostic covers 15 SAT Math skills.')+(focus?'\n'+studyTips[setupOptions.focus.indexOf(focus)]:'')
}
function skipSetup(){
 if(editingSetup)return report()
 state.prefs={}
 save()
 ask(0)
}
function finishSetup(){
 const old=state.prefs?.time
 state.prefs=validPrefs(preferences)
 if(state.prefs.time)state.time=state.prefs.time
 else if(old&&old===state.time)delete state.time
 save()
 if(editingSetup)return state.prefs.results||state.prefs.exam||state.prefs.prior?showCalendar():report()
 ask(0)
}
function firstReview(ids){
 const list=ids.filter(i=>!state.work[i]?.passed)
 const focus=setupOptions.focus.indexOf(state.prefs?.focus)
 const timed=list.filter(i=>state.trace?.[i]?.ms>0)
 if(state.prefs?.results&&list.length&&focus!==0&&focus!==2){
 const matching=rankedSkills().order.find(i=>list.includes(i)&&(focus!==1||state.trace?.[i]?.guess))
 if(matching!==undefined)return matching
 }
 if(focus===1)return list.find(i=>state.trace?.[i]?.guess)??list[0]??ids[0]
 if((focus===0||focus===2)&&timed.length)return timed.sort((a,b)=>(focus===0?-1:1)*(state.trace[a].ms-state.trace[b].ms))[0]
 return list[0]??ids[0]
}
function goalPanel(){
 const {score,target,focus}=validPrefs(state.prefs)
 const parts=[state.prefs?.prior?'Last score · '+Number(state.prefs.prior):score&&score!=='No score yet'?'Last score · '+score:'',target?'Math goal · '+target:'',focus].filter(Boolean)
 return '<div class="row goals"><strong>'+(parts.join(' &nbsp; / &nbsp; ')||'Your study preferences')+'</strong><button class=subtle onclick="openSetup(true)">'+(parts.length?'Edit':'Set my goal')+'</button></div>'
}
function sprintPitch(){
 const {target,focus}=validPrefs(state.prefs)
 const tip=['Practice pacing with three timed sets before your timed final check.','Test your guesses by entering answers without multiple-choice options.','Compare each answer with the worked solution to catch skipped steps.','Work through each solution, then revisit missed skills in the mixed review.'][setupOptions.focus.indexOf(focus)]
 return (target?'Your SAT Math goal is '+target+'. ':'')+(tip?tip+' Includes 85 questions.':'Practice with 85 questions, worked solutions, timed sets and a final check.')
}
