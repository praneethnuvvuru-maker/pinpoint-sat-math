const $=id=>document.getElementById(id), app=$('app'),land=$('landing'),key='pinpoint-v1',letters='ABCD'
let state={a:[],work:{}},volatile=false,session={},pending=false,busy=false,blocked=false,guest=null,loaded=false
try{guest=JSON.parse(localStorage.getItem(key))}catch{volatile=true}
function alertSync(html=''){$('syncMsg').hidden=!html;$('syncMsg').innerHTML=html}
function save(){
 if(!loaded)return
 if(!session.signed){try{localStorage.setItem(key,JSON.stringify(state))}catch{volatile=true};return}
 pending=true;flush()
}
async function flush(){
 if(busy||blocked||!pending)return
 busy=true
 try{
 while(pending){
 pending=false
 const r=await authorized('/account',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({accountId:session.accountId,revision:session.revision,state})})
 if(r.status===409){blocked=pending=true;alertSync('This account changed on another device. <button onclick="location.reload()">Load the saved version and discard unsynced edits</button>');return}
 if(!r.ok)throw Error()
 session.revision=(await r.json()).revision
 if(session.importing){try{localStorage.removeItem(key)}catch{}guest=null;session.importing=false}
 alertSync()
 }
 }catch{pending=true;alertSync('Changes haven’t synced. Keep this tab open. <button onclick="flush()">Retry sync</button>')}
 finally{busy=false}
}
window.addEventListener('online',flush)
window.addEventListener('beforeunload',e=>{if(busy||pending){e.preventDefault();e.returnValue=true}})
let client,authInit,googleReady=false
async function getClient(){
 if(client)return client
 if(!authInit)authInit=(async()=>{
  const config=await (await fetch('/auth-config')).json()
  if(!window.supabase)await new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   script.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.8/dist/umd/supabase.js'
   script.onload=resolve;script.onerror=reject;document.head.append(script)
  })
  client=window.supabase.createClient(config.url,config.publishable,{auth:{flowType:'pkce',detectSessionInUrl:true,storageKey:'pinpoint-auth'}})
  client.auth.onAuthStateChange((event,s)=>{
   if(event==='PASSWORD_RECOVERY')sessionStorage.setItem('reset-mode','yes')
   if(loaded&&session.signed&&(event==='SIGNED_OUT'||(s&&s.user.id!==session.accountId)))location.reload()
  })
  return client
 })().catch(e=>{authInit=null;throw e})
 return authInit
}
async function authorized(url,opts={}){
 const {data,error}=await (await getClient()).auth.getSession()
 if(error||!data.session)throw Error('Sign in again')
 return fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+data.session.access_token},cache:'no-store'})
}
async function profile(mode='login'){
 if(!loaded)return
 if(session.signed&&mode!=='change'){
  page('<div class=box><div class=cap>My account</div><h2>Signed in</h2><strong id=who></strong><p>Your work syncs with this Pinpoint account. Reload to see changes made on another device.</p><div class=tools><button class=btn onclick="report()">My progress</button><button class=out id=change>Change password</button><button id=logout>Sign out</button></div><p id=msg role=status></p></div>')
  $('who').textContent=session.email
  $('change').onclick=()=>profile('change')
  $('logout').onclick=async()=>{if(pending||busy){$('msg').textContent='Wait for sync to finish before signing out.';return}
  const {error}=await client.auth.signOut({scope:'local'});if(error)$('msg').textContent='Could not sign out. Please retry.';else location.reload()}
  return
 }
 const change=mode==='change',forgot=mode==='forgot',signup=mode==='signup'
 const title=change?'Set a new password':forgot?'Reset your password':signup?'Create your account':'Welcome back'
 const action=change?'Save password':forgot?'Send reset link':signup?'Create account':'Sign in'
 page('<div class="box authbox"><div class=cap>Pinpoint · SAT Math</div><h2>'+title+'</h2><p>'+(change?'Choose at least 8 characters.':forgot?'Enter your account email to request a reset link.':sessionStorage.getItem('pinpoint-intent')?'Sign in to attach the plan to your progress. Your parent won’t need an account.':'Save your mistakes, practice sets and retests across devices.')+'</p><button class=out hidden id=google>Continue with Google</button><form id=authForm class=list>'+(change?'':'<label for=mail>Email</label><input id=mail type=email autocomplete=email required placeholder="you@example.com">')+(forgot?'':'<label for=pass>'+(change?'New password':'Password')+'</label><input id=pass type=password autocomplete='+(change||signup?'new-password':'current-password')+' minlength='+(change||signup?8:1)+' required>')+'<button class=btn id=submitAuth>'+action+'</button></form><div role=status id=msg></div><div class=tools><button id=alternate>'+(change?'My account':signup||forgot?'Back to sign in':'Create account')+'</button>'+(!change&&!forgot&&!signup?'<button id=forgot class=subtle>Forgot password?</button>':'')+'</div><div class=tools><button class=subtle onclick="report()">Back to practice</button></div></div>')
 const msg=$('msg'),form=$('authForm'),google=$('google')
 $('alternate').onclick=()=>profile(mode==='login'?'signup':'login')
 if($('forgot'))$('forgot').onclick=()=>profile('forgot')
 const redirectTo=location.origin+'/'
 form.onsubmit=async e=>{
  e.preventDefault()
  const email=$('mail')?.value.trim(),password=$('pass')?.value
  form.querySelector('button').disabled=true;msg.textContent='Please wait…'
  try{
   const {auth}=await getClient()
   const {data,error}=change?await auth.updateUser({password}):forgot?await auth.resetPasswordForEmail(email,{redirectTo}):signup?await auth.signUp({email,password,options:{emailRedirectTo:redirectTo}}):await auth.signInWithPassword({email,password})
   if(error)msg.textContent=error.message
   else if(change){sessionStorage.removeItem('reset-mode');msg.textContent='Password updated.';form.reset()}
   else if(forgot||!data.session){msg.textContent='If eligible, open the link in your email in this browser.';form.reset()}
   else location.reload()
  }catch{msg.textContent='Could not connect to sign-in. Your practice is still available.'}
  finally{form.querySelector('button').disabled=false}
 }
 if(change||forgot)return
 try{
 const config=await (await fetch('/auth-config')).json()
 const settings=await (await fetch(config.url+'/auth/v1/settings',{headers:{apikey:config.publishable}})).json()
 google.hidden=!settings.external?.google
 google.onclick=async()=>{try{const {auth}=await getClient();const {error}=await auth.signInWithOAuth({provider:'google',options:{redirectTo}});if(error)msg.textContent=error.message}catch{msg.textContent='Google sign-in could not start.'}}
 }catch{}
}
async function connect(){
 document.body.inert=true
 try{
 const callback=new URLSearchParams(location.search).has('code')
 if(localStorage.getItem('pinpoint-auth')||callback){
 const {auth}=await getClient()
 const {data,error}=await auth.getSession()
 if(error||!data.session)throw Error()
 const res=await authorized('/account')
 if(!res.ok)throw Error()
 session=await res.json()
 session.email=data.session.user.email
 if(session.state)state=session.state
 if(session.access){
  const js=await authorized('/sprint.js')
  if(!js.ok)throw Error()
  const module=document.createElement('script')
  module.textContent=await js.text();document.head.append(module)
 }
 }else if(guest)state=guest
 loaded=true
 $('account').textContent=session.signed?'Account':'Sign in'
 home()
 if(requestedCheckout())return
 if(session.signed&&sessionStorage.getItem('reset-mode'))return profile('change')
 if(session.signed&&!session.state?.a?.length&&guest?.a?.length){
 page('<div class=cap>Welcome back</div><h2>Keep your previous work?</h2><p>This browser has a diagnostic with '+guest.a.length+' answers. Import it only if it’s yours.</p><div class=tools><button class=btn onclick="importWork()">Import my progress</button><button class=out onclick="home()">Continue without importing</button></div>')
 }else if(session.signed&&session.entitled&&readyForSprint()&&!state.course?.days?.[3]&&!state.course?.started)paidStart()
 else if(session.signed&&sessionStorage.getItem('pinpoint-intent'))resumeIntent()
 else if(new URLSearchParams(location.search).has('recheck'))report()
 }catch{
 loaded=true;session={};state=guest||{a:[],work:{}};$('account').textContent='Sign in';home()
 alertSync('Your cloud progress couldn’t load. Guest practice is available. <button onclick="location.reload()">Retry</button> or <button onclick="profile()">sign in again</button>.')
 if(requestedCheckout())return
 }finally{document.body.inert=false}
}
function importWork(){state=guest;session.importing=true;save();resumeIntent()}
function options(v,fn,sel=-1){return v.map((x,i)=>'<button class="choice '+(i===sel?'picked':'')+'" onclick="'+fn+'('+i+')"><b>'+letters[i]+'</b>'+x+'</button>').join('')}
$('demo').innerHTML=options(['−8','−2','4','8'],'demoAnswer')
function demoAnswer(i){
 Array.from($('demo').children).forEach((b,j)=>b.className='choice '+(j===i?(i===2?'yes':'no'):''))
 const note=['−8 is the product of the original zeros. Here you need the sum after the transformation.','−2 is one zero of f. Find both inputs that make g equal zero.','Correct! You accounted for both the shift and the scale.','8 is the sum before dividing both inputs by 2.'][i]
 $('hint').innerHTML='<div class=feedback><b>'+note+'</b><br>Set 2x − 3 equal to −2 and then 4. The new zeros are ½ and 3½, so their sum is 4.</div><button class=out onclick="demoRetry()">Try a similar question →</button>'
}
function demoRetry(){
 $('hint').innerHTML='<div class=question tabindex="-1" id=follow>Same graph, new rule. What is the sum of the zeros of h(x) = f(2x + 4)?</div><div class=choices id=retryChoices>'+options(['−6','−3','1','5'],'checkRetry')+'</div><div id=retryNote role=status></div>'
 $('follow').focus()
}
function checkRetry(i){
 Array.from($('retryChoices').children).forEach((b,j)=>b.className='choice '+(j===i?(i===1?'yes':'no'):''))
 $('retryNote').innerHTML='<div class=feedback><b>'+['One more step. Divide each input by 2.','Correct! You solved a new version.','Remember to subtract 4 before dividing by 2.','To undo +4, subtract 4.'][i]+'</b><br>2x + 4 = −2 gives x = −3. The other equation, 2x + 4 = 4, gives x = 0. The sum is −3.</div><button class=btn onclick="start()">Check all 15 skills free</button>'
}
function problem(i,t=0){
let n=t<0?3+2*(-t):t===0?3:2*t+2,a=n+2,b=2*n+1,c=3*n+2
if(i<5 && (!state.a.length||state.level===2)){
 const m=n+4,h=2*m+3
 const [q,y,wrong,why,tip,causes]=[
 ['If 4(2x − 3) − 3(x + 2) = '+(5*m-18)+', what is 2x + 3?',h,[m,2*m,2*m-3],'Expand to get 5x − 18 = '+(5*m-18)+'. Add 18 and divide by 5 to get x = '+m+'. Substitute into 2x + 3.','Circle the requested expression before solving.',['stopped at x','left out the final +3','subtracted 3 in the final step']],
 ['After a 25% markup and then a 20% discount, a backpack costs $'+10*m+'. What was the price in dollars immediately before the discount?',12.5*m,[10*m,12*m,8*m],'$'+10*m+' is the price after the discount. That’s 80% of the marked price, so $'+10*m+' ÷ 0.80 = $'+(12.5*m).toFixed(2)+'.','A 20% discount means you pay 80% of the price on the tag. What number multiplied by 0.8 gives $'+10*m+'?',['given the original price','added 20% to the final price','applied the discount again']],
 ['Line ℓ passes through (−2, '+(m+6)+') and (1, '+m+'). A line perpendicular to ℓ passes through (4, '+m+'). What is its y-intercept?',m-2,[m+8,m+2,m-8],'The slope of ℓ is −6/3 = −2. The perpendicular slope is 1/2. Substitute (4, '+m+') into y = x/2 + b and subtract 2.','Use the negative reciprocal for a perpendicular line.',['used the original slope','used −1/2 as the new slope','changed the sign without taking the reciprocal']],
 ['The solutions to x² − '+m+'x + '+(m-1)+' = 0 are r and s. What is r² + s²?',m*m-2*(m-1),[m*m,m*m+2*(m-1),m*m-(m-1)],'The sum is '+m+' and the product is '+(m-1)+'. Use r² + s² = (r + s)² − 2rs.','Squaring a sum includes a cross term.',['squared the sum without removing the cross term','added twice the product','subtracted the product only once']],
 ['If 3x + 2y = '+(3*m+4)+' and 2x − y = '+(2*m-2)+', what is 4x + y?',4*m+2,[m,4*m,5*m+2],'Double the second equation and add it to the first. Then 7x = '+7*m+', so x = '+m+' and y = 2. Evaluate 4x + y.','Eliminate y, then check the expression being asked for.',['reported x alone','left out y','added the equations without adjusting the coefficient of x']]
 ][i]
 const idx=(i*3+Math.abs(t)+2)%4,values=wrong.map(String)
 values.splice(idx,0,String(y))
 return {skill:['Linear equations','Percent change','Slope','Quadratic roots','Systems'][i],q,y:String(y),idx,values,why,tip,causes}
}
let [skill,q,y,wrong,why,step,tip]=[
['Linear equations','If 3(x − '+n+') = '+(3*a)+', what is x?',a+n,[a,a-n,3*a+n],'Divide by 3 to get x − '+n+' = '+a+'. Add '+n+' to both sides.','I divided by 3 and stopped.','Undo every operation. After dividing, isolate x by adding back the constant.'],
['Percent change','A jacket costs $'+(10*b)+' after a 20% discount. What was the original price in dollars?',12.5*b,[12*b,8*b,11*b],'The sale price is 80% of the original. Divide '+10*b+' by 0.80.','I added 20% to the sale price.','The discount is based on the original price. Divide by the fraction still paid.'],
['Slope','A line passes through (−2, '+n+') and (2, '+(n+4*a)+'). What is its slope?',a,[4*a,2*a,-a],'Rise = '+(4*a)+'. Run = 2 − (−2) = 4. Divide rise by run.','I subtracted 2 instead of −2.','Keep the sign inside parentheses when subtracting coordinates.'],
['Quadratic roots','What is the smaller solution to (x + '+a+')(x − '+n+') = 0?',-a,[a,n,-n],'Set each factor equal to zero. The roots are −'+a+' and '+n+'. Choose the smaller one.','I copied the signs in the factors.','Solve x + k = 0 by subtracting k, so x = −k.'],
['Systems','If x + y = '+(b+a)+' and x − y = '+(b-a)+', what is x?',b,[2*b,a,b-a],'Add the equations to cancel y. Then 2x = '+(2*b)+'. Divide by 2.','I added and used the total as x.','Adding two x terms gives 2x. Check the coefficient before finishing.'],
['Inequalities','Which inequality is equivalent to −3x + '+a+' > '+(a+3*n)+'?','x < −'+n,['x > −'+n,'x < '+n,'x > '+n],'Subtract '+a+' to get −3x > '+3*n+'. Divide by −3 and reverse the inequality.','I kept the inequality direction.','Multiplying or dividing both sides by a negative reverses the direction.'],
['Circle area','A circle has diameter '+(2*a)+'. Its area is kπ. What is k?',a*a,[4*a*a,2*a,a],'The radius is half the diameter, or '+a+'. Square it to find the coefficient of π.','I used the diameter as the radius.','Always halve the diameter before using πr².'],
['Function notation','If f(x) = 2x² − '+n+', what is f(−'+n+')?',2*n*n-n,[-2*n*n-n,2*n*n+n,n*n-n],'Square (−'+n+') to get '+n*n+', multiply by 2, then subtract '+n+'.','I treated the square as negative.','Put the entire negative input in parentheses before squaring.'],
['Means','The mean of four numbers is '+b+'. Three numbers are '+(b-2)+', '+b+' and '+(b-1)+'. What is the fourth?',b+3,[b,4*b,b-3],'The total must be 4 × '+b+' = '+4*b+'. Subtract the three known values, which sum to '+(3*b-3)+'.','I used the mean as the missing value.','Recover the total first by multiplying the mean by the count.'],
['Exponential growth','A culture starts with '+(5*n)+' cells and doubles every 3 hours. How many cells are there after 9 hours?',40*n,[15*n,20*n,45*n],'There are 9 ÷ 3 = 3 doublings. Multiply '+5*n+' by 2³ = 8.','I multiplied the start by 3.','Repeated growth uses an exponent. Count the intervals, then raise the growth factor to that power.'],
['Similar triangles','Two similar triangles have corresponding bases 4 and 12. The smaller triangle has height '+a+'. What is the corresponding larger height?',3*a,[a+8,12*a,4*a],'The scale factor is 12 ÷ 4 = 3. Multiply the smaller height by 3.','I added the difference of the bases.','Corresponding lengths scale by a ratio, not a fixed difference.'],
['Conditional probability','A bag has '+n+' red squares, '+a+' red circles and '+b+' blue circles. Given that a piece is red, what is the probability it is circular?',a+'/'+(n+a),[a+'/'+(n+a+b),n+'/'+(n+a),'1/'+(n+a)],'Only the '+(n+a)+' red pieces count. Of those, '+a+' are circles.','I counted all pieces in the denominator.','The condition limits the sample space to red pieces.'],
['Equivalent expressions','If (x + '+n+')(x + '+a+') = x² + kx + '+(a*n)+' for all x, what is k?',a+n,[a*n,a-n,-a-n],'The two middle terms are '+n+'x and '+a+'x. Add their coefficients.','I multiplied the constants to find k.','The product forms the constant. The sum forms the coefficient of x.'],
['Vertex form','The function f(x) = (x − '+b+')² + '+n+' reaches its minimum at x = h. What is h?',b,[-b,n,-n],'The square is smallest when x − '+b+' = 0. The minimum output is '+n+', but the question asks for the input.','I picked the minimum output.','Distinguish the x-coordinate of the vertex from its height.'],
['Unit rates','A machine makes '+(c*6)+' parts in 6 minutes. At that rate, how many parts does it make in 1.5 hours?',90*c,[60*c,9*c,15*c],'Divide by 6 to get '+c+' parts per minute. Convert 1.5 hours to 90 minutes and multiply.','I used hours with a per-minute rate.','Match time units before multiplying by the rate.']
][i]
let values=wrong.map(String),idx=Math.abs(i*3+t*7+Math.floor(i/3)+1)%4
values.splice(idx,0,String(y))
return {skill,q,y:String(y),values,idx,why,step,tip}}
function home(){stopWatch();
 $('heroPayment').hidden=!!session.entitled&&!session.owner
 if(session.owner)launchTotals()
 for(const [id,active] of [['sprint',session.access],['complete',session.complete]]){
 const price=id==='sprint'?'$14.99':'$29'
 $(id+'Launch').innerHTML=active&&!session.owner?'':'<button class=btn onclick="purchaseFlow(false,'+(id==='complete')+')">Preview payment · '+price+' →</button>'
 const status=$(id+'Status')
 status.classList.toggle('closed',!active)
 status.textContent=active?(session.owner?'Owner access · Coming soon':'Included in your plan'):'Coming soon'
 }
 if(session.complete){$('completeAction').textContent='Open my calendar →';$('completeAction').onclick=showCalendar}
 if(session.access){$('sprintAction').textContent='View my progress →';$('sprintAction').onclick=report}
 $('completePreview').innerHTML=completePreview();$('planGo').textContent=state.win&&!session.entitled?'See my report →':state.lastMiss&&!state.win?'Resume practice →':state.a.length===15?'See my results →':state.a.length?'Resume my diagnostic →':'Start free diagnostic →';land.hidden=false;app.hidden=true;$('begin').textContent=state.lastMiss&&!state.win?'Resume practice':state.a.length===15?'See my results':state.a.length?'Resume diagnostic':'Start free diagnostic';window.scrollTo(0,0)}
function exampleAt(i){
 const [question,wrong,correct,why,tip]=[
 ['If 3(x − 2) = 18, what is 2x + 1?','8','17','You found x = 8. The question asks for 2x + 1, so the last step is 2 × 8 + 1 = 17.','Circle the expression you need before solving.'],
 ['A jacket costs $72 after 20% off. What was the original price?','$86.40','$90','Adding 20% to $72 uses the sale price as the base. The $72 is 80% of the original, so divide 72 by 0.8.','Write the new price as a fraction of the original.'],
 ['If x² − 5x + 6 = 0, what is the sum of the squared roots?','25','13','The roots are 2 and 3. Squaring their sum gives 25, but the question asks for 2² + 3² = 13.','Check whether the square applies to each root or the sum.']
 ][i]
 document.querySelectorAll('.topics button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
 $('sampleFix').innerHTML='<h3>'+question+'</h3><div class=workline><span>✕ '+wrong+'</span> → <span>✓ '+correct+'</span></div><p>'+why+'</p><p class=step><b>Next time</b> · '+tip+'</p>'
}
function planAction(){
 if(state.win&&!session.entitled)return report()
 start()
}
exampleAt(0)
function page(html){stopWatch();land.hidden=true;app.hidden=false;app.innerHTML=(volatile?'<p>Storage unavailable. Progress lasts only until you reload.</p>':'')+html;window.scrollTo({top:0,behavior:'instant'});app.tabIndex=-1;app.focus({preventScroll:true});app.style.outline='none'}
function clearData(){state={a:[],work:{}};save();$('resetBox').close();home()}
const reset='<button class=subtle onclick="resetBox.showModal()">Reset progress</button>'
let current,selected
function start(){if(state.a.length===15&&Number.isInteger(state.lastMiss?.i)&&(misses().includes(state.lastMiss.i)||(!misses().length&&state.lastMiss.i===3))&&!state.win)return quick(state.lastMiss.i);if(!state.a.length&&!state.prefs)return openSetup();if(state.a.length===15)return report();ask(state.a.length)}
function correctionQuestion(i,t,previous){
 const p=problem(i,t)
 current={i,t,mode:'quick',p,previous}
 selected=undefined
 const menu=misses().filter(j=>j!==i&&!state.work[j]?.passed)
 const alternate=menu.length?'<details class=otherSkills><summary>Practice a different mistake</summary><div class=list>'+menu.map(j=>'<button class=out onclick="train('+j+')">Q'+(j+1)+' · '+problem(j).skill+'</button>').join('')+'</div></details>':''
 const context=previous?'<div class=lastTry><div class=cap>Previous question</div><div class=priorValues><span>Your answer <b>'+previous.p.values[previous.answer]+'</b></span><span>Correct <b>'+previous.p.y+'</b></span></div><p>'+previous.p.why+'</p><details><summary>Review previous question</summary><p>'+previous.p.q+'</p></details></div>':''
 const title=previous?'Next question':misses().length?'Practice question':'Extra practice'
 page('<div class="row correctionNav"><div class=cap>Free correction · '+p.skill+'</div><button class=subtle onclick="report()">Back to results</button></div>'+context+
 '<div class="box retryBox"><h2>'+title+'</h2><div class=question>'+p.q+'</div><div id=answers class=choices role=group aria-label="Choose one answer">'+options(p.values,'choose')+'</div><div class=retryActions><button class=btn id=next disabled onclick="submitAnswer()">Check answer</button><button class=out id=hintBtn aria-expanded=false aria-controls=quickTip onclick="toggleQuickTip()">Show hint</button></div><div id=quickTip class=feedback hidden>'+p.tip+'</div></div>'+
 (misses().length?'<div class=retryLinks>'+alternate+'<button class=out onclick="previewSchedule()">See my 14-day plan</button></div>':''))
}
function toggleQuickTip(){
 const tip=$('quickTip'),button=$('hintBtn')
 tip.hidden=!tip.hidden
 button.textContent=tip.hidden?'Show hint':'Hide hint'
 button.setAttribute('aria-expanded',String(!tip.hidden))
}
function previewSchedule(){
 const {i,t,previous}=current,choice=selected,shown=!$('quickTip').hidden
 page('<p>Answer one practice question correctly to complete session 2.</p><div class=tools><button class=btn id=resumeFix>Continue correction</button><button class=out onclick="report()">Back to results</button></div><br>'+schedule())
 $('resumeFix').onclick=()=>{
  correctionQuestion(i,t,previous)
  if(Number.isInteger(choice))choose(choice)
  if(shown&&$('quickTip').hidden)toggleQuickTip()
 }
}
function ask(i,t=0,mode='test'){
if(mode==='quick')return correctionQuestion(i,t)
if(mode==='test'&&current?.mode==='test'&&watch){
 state.trace??={}
 state.trace[current.i]={ms:stopWatch(),guess:$('guess')?.getAttribute('aria-pressed')==='true'}
}
let p=problem(i,t);current={i,t,mode,p};selected=mode==='test'?state.a[i]:undefined
let m=mode==='test',label=m?'Diagnostic · '+(i+1)+' of 15':mode==='practice'?'Practice · '+(state.work[i].done+1)+' of 5':'48-hour retest'
page((m&&i===0&&validPrefs(state.prefs).target?'<div class=goalLine>Math goal · '+state.prefs.target+'</div>':'')+'<div class=row><div class=cap>'+label+'</div><button class=subtle onclick="'+(m?'leaveDiagnostic()':'report()')+'">Save & exit</button></div><progress max=15 value="'+(m?i+1:mode==='practice'?(state.work[i].done+1)*3:15)+'"></progress><div class=box><span class=tag>'+p.skill+'</span><div class=question>'+p.q+'</div><div id=answers class=choices>'+options(p.values,'choose',selected)+'</div>'+(m?'<div class=confidence><button id=guess class=out aria-pressed="'+!!state.trace?.[i]?.guess+'" onclick="flagGuess(this)">'+(state.trace?.[i]?.guess?'✓ Marked as a guess':'I’m guessing')+'</button><small>Flag even a correct guess for a blind recheck. Visible time is recorded.</small></div>':'')+'<div class=tools id=controls><button class=btn id=next '+(selected==null?'disabled':'')+' onclick="submitAnswer()">'+(m?(i===14?'See results':'Next question'):'Check answer')+'</button>'+(m&&i?'<button class=out onclick="ask('+(i-1)+')">Back</button>':'')+'</div><div id=explain aria-live=polite></div></div>')
 if(m)startWatch(state.trace?.[i]?.ms||0)
}
function choose(j){selected=j;$('answers').innerHTML=options(current.p.values,'choose',j);$('next').disabled=false}
function submitAnswer(){
if(!Number.isInteger(selected)||selected<0||selected>3||current.checked)return
current.checked=true
let {i,t,mode,p}=current,good=selected===p.idx
if(mode==='test'){if(!state.a.length)state.level=2;captureDiagnostic(i,selected);save();return i===14?report():ask(i+1)}
trackStudy(good,i)
if(mode==='quick'){
 const scores=state.fixStats??={},row=scores[i]??=[0,0];row[0]+=Number(good);row[1]++
 delete state.lastMiss
 state.tries=(state.tries||0)+1
 if(good&&!misses().length){state.stretch=true;save();return report()}
 if(good){state.win={i,t};save();return reportAfterFix()}
 state.lastMiss={i,t,answer:selected}
 save()
 return correctionQuestion(i,-1-state.tries,{p,answer:selected})
}
let w=state.work[i],follow='report()',title='View progress'
const totals=state.drillStats??={},row=totals[i]??=[w.correct||0,w.done||0]
row[0]+=Number(good);row[1]++
if(mode==='practice'){w.done++;w.correct+=Number(good);if(w.done===5)w.due=Date.now()+172800000;else{follow='train('+i+')';title='Next practice question'}}
else{w.passed=good;if(!good){w.round++;w.done=0;w.correct=0;w.due=0;follow='train('+i+')';title='Practice again'}}
save()
Array.from($('answers').children).forEach((b,j)=>{b.onclick=null;b.className='choice '+(j===p.idx?'yes':j===selected?'no':'')})
$('controls').innerHTML=''
$('explain').innerHTML='<div class=feedback><strong>'+(good?'Correct!':'Answer: '+p.y)+'</strong> '+p.why+(mode==='practice'&&w.done===5?'<p>Practice complete. Your retest opens in 48 hours.</p>':mode==='retest'&&!good?'<p>Try a fresh set, then check again in 48 hours.</p>':'')+'</div><button class=btn onclick="'+follow+'">'+title+'</button>'
}
const stageNames=['result','quick_win','offer']
async function milestone(stage){
 if(!globalThis.crypto?.randomUUID)return
 state.run??=crypto.randomUUID()
 const id=state.run,rank=stageNames.indexOf(stage)+1
 if((state.synced||0)>=rank)return
 save()
 try{
 const res=await fetch('/milestone',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({run:id,stage}),keepalive:true})
 if(res.ok&&id===state.run){state.synced=Math.max(state.synced||0,rank);save()}
 }catch{}
}
const misses=()=>state.a.map((v,i)=>v!==problem(i).idx?i:-1).filter(i=>i>=0)
const shareBtn='<button class=out onclick="parentReport()">Send to my parent</button>'
function comparison(p,v){
 return '<p>'+p.q+'</p><div class=pair><div><small>Your answer</small><strong>'+p.values[v]+'</strong></div><div><small>Correct answer</small><strong>'+p.y+'</strong></div></div><div class=feedback>'+p.why+' <b>Answer: '+p.y+'</b></div>'
}
function evidence(i){
 const p=problem(i),v=state.a[i],k=v-(v>p.idx?1:0)
 const possible=p.causes?p.causes[k]:[
 ['stopped after dividing by 3','subtracted 3 instead of adding it','added 3 before dividing'],
 ['added 20% to the sale price','took another 20% off','added 10% to the sale price'],
 ['used just the rise','used a run of 2','reversed only one subtraction'],
 ['kept the plus sign in the first factor','picked the larger root','negated the other root'],
 ['stopped at 2x','solved for y','used the difference as x'],
 ['kept the direction when dividing by −3','dropped the negative sign','divided by positive 3'],
 ['used the diameter as the radius','used the circumference formula','forgot to square the radius'],
 ['kept the square negative','added the constant','left off the factor of 2'],
 ['used the mean','used the total','subtracted the shortfall'],
 ['multiplied by 3','counted only two doublings','multiplied by the number of hours'],
 ['added the difference in the bases','multiplied by the larger base','multiplied by the smaller base'],
 ['counted every piece','counted red squares','counted only one red circle'],
 ['multiplied the constants','subtracted the constants','negated their sum'],
 ['kept the sign in the parentheses','gave the minimum output','negated the minimum output'],
 ['counted only one hour','used 1.5 as a number of minutes','multiplied the per-minute rate by 15']
 ][i][k]
 return '<article class="box proof"><div class=cap>Question '+(i+1)+' · '+p.skill+'</div>'+comparison(p,v)+'<h3>Does this match your work?</h3><p>You may have '+possible+'.</p><div class=list>'+['Yes, that’s the step','I made a reading or calculation error','I guessed or used another method'].map((label,j)=>'<button class=choice onclick="diagnose('+i+','+j+')">'+label+'</button>').join('')+'</div>'+coach(i)+'</article>'
}
function diagnose(i,j){
 let p=problem(i)
 state.work[i]??={round:0,correct:0,done:0}
 state.work[i].reason=j;save()
 if(!state.win)return quick(i)
 page('<div class=cap>Question '+(i+1)+' · '+p.skill+'</div><h2>Try this on a new question.</h2><div class=box><h3>'+p.q+'</h3><p>'+[p.tip,'Write down the quantity you need and check each sign before you answer.','Start from the rule. '+p.tip][j]+'</p><div class=feedback>'+p.why+' <b>Answer: '+p.y+'</b></div><button class=btn onclick="'+(state.win?'train':'quick')+'('+i+')">'+(state.win?'Continue practice':'Try a new question free')+'</button></div><div class=tools><button onclick="report()">Back to results</button></div>')
}
function quick(i){
 const last=state.lastMiss
 const previous=last?.i===i&&Number.isInteger(last.answer)&&last.answer>=0&&last.answer<4&&last.t===-state.tries?{p:problem(i,last.t),answer:last.answer}:undefined
 return correctionQuestion(i,-1-(state.tries||0),previous)
}
function train(i){
 let w=state.work[i]
 if(!state.win&&w?.reason!=null&&!w.done)return quick(i)
 if(!w||w.reason==null)return page(evidence(i)+'<button onclick="report()">Back to results</button>')
 if(w.passed)return report()
 if(w.done<5)return ask(i,6*w.round+w.done+1,'practice')
 if(w.due<=Date.now())return ask(i,6*w.round+6,'retest')
 report()
}
function focusIds(){
 const list=misses().filter(i=>i!==state.win?.i)
 if(state.win)list.push(state.win.i)
 return list.length?list:[3,5,7,11,13,4,6,1,9,12]
}
function readyForSprint(){return state.a.length===15&&(state.win||!misses().length&&state.stretch)}
function plan(){
 const focus=focusIds()
 const days=['Diagnostic',misses().length?(state.win?'Free correction · '+problem(state.win.i).skill:'First free correction'):'Extension challenge']
 for(let j=0;j<10;j++)days.push(['Practice','Timed set','Review','Mixed drill'][j%4]+' · '+problem(focus[j%focus.length]).skill)
 return days.concat('Mixed review','Final check and progress review')
}
function schedule(){
 const days=plan(),ready=readyForSprint(),count=1+Number(!!ready)+(session.access?Object.values(state.course?.days||{}).filter(d=>d.complete).length:0)
 return '<div class=box><h3>Your 14-day plan</h3><small>'+count+' of 14 sessions complete · study at your own pace</small><div class=meter>'+days.map((d,i)=>'<i class="'+(i<count?'done':'')+'"></i>').join('')+'</div>'+days.map((d,i)=>{
 let action=i<count?'✓ Done':i===1?'Free':'Locked'
 if(session.access&&ready&&i>=2&&i<=count)action='<button onclick="sprintDay('+(i+1)+')">'+(i<count?'Review':state.course?.days?.[i+1]?'Resume':'Start')+'</button>'
 return '<div class="day '+(i<count?'done':'')+'"><b>Day '+(i+1)+'</b><span>'+d+(i>1?' · '+(i===13?15:i===12?10:6)+' questions':'')+'</span><small>'+action+'</small></div>'
 }).join('')+'</div>'
}
function reminder(){
 return '<div class="box list"><h3>When will you practice?</h3><label for=when>My daily study time</label><input id=when type=time value="'+(state.time||'19:00')+'" required><button class=out onclick="calendarFile()">Save time & download reminder</button><small id=notice role=status>Import the calendar file for a daily alert at your chosen local time for 14 days.</small></div>'
}
function calendarFile(){
 const input=$('when');if(!input.reportValidity())return
 state.time=input.value;save()
 const [h,m]=state.time.split(':').map(Number),d=new Date()
 d.setHours(h,m,0,0);if(+d<=Date.now())d.setDate(d.getDate()+1)
 const pad=x=>String(x).padStart(2,'0')
 const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
 const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Pinpoint//Math//EN','BEGIN:VEVENT','UID:'+(state.run||stamp)+'@pinpoint','DTSTAMP:'+stamp,'DTSTART:'+d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate())+'T'+pad(h)+pad(m)+'00','DURATION:PT15M','RRULE:FREQ=DAILY;COUNT=14','SUMMARY:Pinpoint SAT Math practice','BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Time to practice SAT Math','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/calendar'}));a.download='Pinpoint.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 $('notice').textContent='Time saved. Open Pinpoint.ics in your calendar and confirm the reminder.'
}
function reportAfterFix(){
 report()
 const p=problem(state.win.i,state.win.t)
 app.insertAdjacentHTML('afterbegin','<div class="success fixWin"><strong>✓ '+p.skill+' · Correct</strong><details><summary>See solution</summary><p>'+p.why+' Answer · '+p.y+'</p></details></div>')
}
function offer(){
 if(session.entitled)return summary()
 return '<div class="box sprintCompare"><div class=cap>14-day Math Sprint · $14.99 once</div><h3>Can you get it right on Day 14?</h3><p>'+sprintPitch()+'</p><p>Start with six questions on '+problem(focusIds()[0]).skill+'. Compare the 15-question final check with your diagnostic to see which misses you fixed.</p><b>Coming soon</b><p>Anonymous vote only. No charge or email.</p>'+launchChoice('sprint')+'<div class=tools><button class=subtle onclick="purchaseFlow(false)">Preview Sprint details</button>'+shareBtn+'</div></div><details><summary>Also compare Complete · $29 once</summary>'+completePreview(true)+launchChoice('complete')+'</details><br>'
}
function showOffer(){
 if(session.entitled||!state.win)return report()
 const {i,t}=state.win,p=problem(i,t)
 const left=misses().filter(j=>j!==i&&!state.work[j]?.passed).map(j=>problem(j).skill)
 page('<div class=success><strong>✓ '+p.skill+' · Correct</strong><p>'+p.why+' <b>Answer: '+p.y+'</b></p></div><h2>Your remaining practice</h2><p>'+(left.length?'<b>'+left.join(', ')+'</b>':'You’ve reviewed every skill you missed.')+'</p>'+(state.recall?.length?'<p class=recallHint>✓ Blind recheck scheduled for '+state.recall.length+' skills. See My progress for the time and calendar reminder.</p>':'')+offer()+'<button class=out onclick="report()">Continue free practice</button><br><br><details><summary>All 14 days and reminders</summary>'+schedule()+reminder()+'</details>')
 milestone('offer')
}
function requestedCheckout(){
 const url=new URL(location.href)
 const plan=url.searchParams.get('checkout')
 if(!['sprint','complete'].includes(plan))return false
 url.searchParams.delete('checkout')
 history.replaceState(null,'',url.pathname+url.search+url.hash)
 purchaseFlow(false,plan==='complete')
 return true
}
function purchaseFlow(parent,full=false){
 if(parent&&!session.signed){
  try{sessionStorage.setItem('pinpoint-intent','share')}catch{}
  return profile()
 }
 if(parent)return parentReport()
 if(session.access&&session.entitled&&!session.owner&&(!full||session.complete))return paidStart()
 const done=state.a.length===15,price=full?'$29':'$14.99'
 const title=full?'Complete':'14-day Math Sprint'
 const info=full?'Includes Sprint, adaptive Math tests and daily practice for up to 90 days or until the day before your exam.':(done?'Start with '+problem(focusIds()[0]).skill.toLowerCase()+'. ':'')+'Get 85 questions in 12 sessions, including three timed sets and a final assessment.'
 const back=done?'report()':'home()'
 const free=done?'continueFree()':'start()'
 page('<div class=resultShell><button class=subtle onclick="'+back+'">← '+(done?'Back to results':'Back to home')+'</button><div class="box orderCard"><div class=cap>Payment preview</div><h2>'+title+'</h2><p>'+info+'</p>'+
 (done&&!full?'<details><summary>View my daily schedule</summary>'+schedule()+'</details>':'')+
 '<div class=totalRow><b>One-time total</b><strong>'+price+' <small>USD</small></strong></div><button type=button class="btn payPreview" disabled>Pay '+price+'</button><p class=previewNote>Preview only · Payments aren’t connected yet.</p><div class=launchNote>Interested at this price? Vote anonymously. No charge or reservation.</div>'+launchChoice(full?'complete':'sprint')+'<button class=reportLink onclick="'+free+'">'+(done?'Continue free practice':state.a.length?'Resume diagnostic':'Start free diagnostic')+'</button></div></div>')
}
function continueFree(){
 if(recallStats().due.length)return beginRecall()
 const available=misses().filter(i=>!state.work[i]?.passed&&!(state.work[i]?.due>Date.now()))
 if(available.length){
 const i=available.includes(state.lastMiss?.i)?state.lastMiss.i:firstReview(available.filter(i=>i!==state.win?.i).length?available.filter(i=>i!==state.win?.i):available)
 return train(i)
 }
 if(!misses().length&&!state.stretch)return quick(3)
 return setBuilder()
}
function resumeIntent(){
 const intent=sessionStorage.getItem('pinpoint-intent')
 sessionStorage.removeItem('pinpoint-intent')
 if(intent==='share'||intent==='buy')return purchaseFlow(intent==='share')
 report()
}
function paidStart(){
 if(!session.access)return purchaseFlow(false)
 if(!session.entitled||!readyForSprint())return report()
 if(session.complete)return showCalendar()
 page('<div class=success>✓ Plan unlocked</div><h2>Your sprint is ready.</h2><p>Start with '+plan()[2]+'. Your progress saves after each question.</p><div class=tools><button class=btn onclick="sprintDay(3)">Start Day 3</button><button class=out onclick="report()">My progress</button></div>')
}
let checkingAccess=false
async function checkAccess(){
 if(checkingAccess||!session.signed||session.entitled||!state.win||busy||pending||document.hidden)return
 checkingAccess=true
 try{
  const r=await authorized('/account')
  if(!r.ok)return
  const fresh=await r.json()
  if(fresh.entitled&&fresh.accountId===session.accountId&&!busy&&!pending)location.reload()
 }catch{}finally{checkingAccess=false}
}
window.addEventListener('focus',checkAccess)
document.addEventListener('visibilitychange',checkAccess)
function parentReport(){
 if(state.a.length!==15)return report()
 if(!session.signed)return purchaseFlow(true)
 const m=misses(),w=state.win,remaining=m.filter(i=>i!==w?.i&&!state.work[i]?.passed)
 const weeks=session.complete?weeklyTotals(state):[]
 const body=[weeks.map(([week,days,correct,total])=>'Week '+week+' · '+days+' sessions · '+correct+'/'+total+' correct').join('\n'),(15-m.length)+' of 15 correct',w?'Corrected on a fresh question · '+problem(w.i).skill:'',remaining.length?'Still to practice · '+remaining.map(i=>problem(i).skill).join(', '):'No other skills awaiting review.',session.entitled?'Plan unlocked.':w?'14-day Math Sprint · $14.99 USD or Complete · $29 USD once. Full refund on request within 7 days. Payments aren’t open yet.':'No purchase suggested.'].filter(Boolean).join('\n\n')
 page('<div class=cap>Parent report</div><h2>Review before sharing</h2><div class="box note" id=message></div><p>Anyone with this link can see this summary and the plan for 7 days without signing in. Your name, email and answers stay private. Creating a new link replaces the previous one.</p><div class=tools><button class=btn id=createLink>Create parent link</button><button class=out id=revoke>Disable previous link</button></div><div id=sendTools hidden><p><a id=viewLink target=_blank rel="noopener noreferrer">Open parent page ↗</a></p><div class=tools><button class=btn id=share>Send to my parent</button><button class=out id=copy>Copy link</button></div></div><p id=status role=status></p><button onclick="report()">Back to results</button>')
 $('message').textContent=body
 const msg=$('status'),create=$('createLink'),revoke=$('revoke'),panel=$('sendTools')
 async function update(remove){
  create.disabled=revoke.disabled=true
  msg.textContent='Please wait…'
  try{
   if(!remove){
    if(pending&&!busy)await flush()
    for(let n=0;busy&&n<80;n++)await new Promise(r=>setTimeout(r,100))
    if(busy||pending||blocked){msg.textContent='Wait for your progress to sync and retry.';return}
   }
   const res=await authorized('/parent-link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({remove,revision:session.revision,accountId:session.accountId})})
   if(!res.ok)throw Error()
   if(!msg.isConnected)return
   panel.hidden=remove
   create.hidden=!remove
   if(remove){msg.textContent='Parent link disabled.';return}
   const {url,expires}=await res.json()
   $('viewLink').href=url
   revoke.textContent='Disable link'
   msg.textContent='Link expires '+new Date(expires).toLocaleString()+'.'
   $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);msg.textContent='Link copied.'}catch{msg.textContent=url;msg.style.overflowWrap='anywhere'}}
   $('share').onclick=async()=>{if(navigator.share)try{await navigator.share({title:'Pinpoint SAT Math',text:'Here’s my SAT Math report and practice plan.',url});return}catch(e){if(e.name==='AbortError')return}
    location.href='mailto:?subject=My%20SAT%20Math%20report&body='+encodeURIComponent('Here’s my SAT Math report and practice plan. '+url)
   }
  }catch{msg.textContent='Couldn’t update your link. Check your connection and retry.'}
  finally{create.disabled=revoke.disabled=false}
 }
 create.onclick=()=>update(false)
 revoke.onclick=()=>update(true)
}
function progressGroup(title,body){
 return body?'<details><summary>'+title+'</summary>'+body+'</details>':''
}
function report(detailed=false){
 const settings=progressGroup('Study settings',goalPanel()+(state.a.length?reset:''))
 if(state.a.length<15)return page('<div class=cap>My progress</div><h2>'+(state.a.length?state.a.length+' of 15 answered':'Start with a diagnostic')+'</h2><p>'+(state.a.length?'Your answers are saved. Pick up at question '+(state.a.length+1)+'.':'Answer 15 questions to find your first skill to practice.')+'</p><button class=btn onclick="start()">'+(state.a.length?'Resume diagnostic':'Start free diagnostic')+'</button><div class=progressMore>'+progressGroup('Study calendar',calendarEntry())+settings+'</div>')
 const m=misses(),w=state.win,first=m.includes(state.lastMiss?.i)?state.lastMiss.i:firstReview(m)
 const review=state.a.map((v,i)=>{const p=problem(i);return '<details><summary>'+(v===p.idx?'✓ ':'× ')+(i+1)+'. '+p.skill+'</summary>'+comparison(p,v)+'</details>'}).join('')
 const practice=m.map(i=>{
 const x=state.work[i],waiting=x?.due>Date.now()
 return '<div class="box row"><div><h3>'+problem(i).skill+'</h3><small>Question '+(i+1)+' · '+(x?.done?x.correct+' of '+x.done+' practice answers correct':'You chose '+problem(i).values[state.a[i]])+'</small></div>'+(waiting||x?.passed?'<strong>'+(x.passed?'Retest passed':'Retest opens '+new Date(x.due).toLocaleString())+'</strong>':'<button class=out onclick="train('+i+')">'+(x?.done===5?'Take retest':!w&&x?.reason!=null?'Continue correction':x?.reason!=null?'Practice '+(x.done+1)+'/5':'Review mistake')+'</button>')+'</div>'
 }).join('')
 const {due,next}=recallStats()
 const action=(fn,label)=>'<button class=btn onclick="'+fn+'">'+label+'</button>'
 const available=m.filter(i=>!state.work[i]?.passed&&!(state.work[i]?.due>Date.now()))
 const skill=available.find(i=>state.work[i]?.done===5)??available.find(i=>state.work[i]?.done)??available.find(i=>i!==w?.i)??available[0]
 const day=session.access&&readyForSprint()?Array.from({length:12},(_,i)=>i+3).find(i=>!state.course?.days?.[i]?.complete):null
 let task
 if(due.length)task=action('beginRecall()','Start your recheck')
 else if(m.length&&!w)task=state.work[first]?.reason!=null?action('quick('+first+')','Continue free correction'):action('train('+first+')','Review my first mistake free')
 else if(session.complete)task=action('showCalendar()','See today’s practice')
 else if(day)task=action('sprintDay('+day+')',(state.course?.days?.[day]?'Resume':'Start')+' Day '+day)
 else if(skill!=null)task=action('train('+skill+')',(state.work[skill]?.done===5?'Retest':'Practice')+' · '+problem(skill).skill)
 else if(!m.length&&!state.stretch)task=action('quick(3)','Try the challenge')
 else task='<p>You’re caught up.'+(Number.isFinite(next)?' Next check on '+new Date(next).toLocaleDateString()+'.':'')+'</p>'
 milestone(w&&!session.access?'offer':w?'quick_win':'result')
 if(!detailed)return page(resultCard(task))
 page('<button class=subtle onclick="report()">← Back to results</button><br><br>'+improvement()+task+
 '<div class=progressMore>'+
 progressGroup('Practice and retests','<button class=out onclick="setBuilder()">Build a practice set</button>'+(m.length?'<div class=list>'+practice+'</div>':'')+recallPanel())+
 progressGroup('Review all 15 answers',review)+
 progressGroup('Study plan and parent report',(w&&!session.entitled?'<button class=out onclick="showOffer()">Compare plans</button>':'')+shareBtn+calendarEntry()+(session.access&&readyForSprint()?summary():''))+
 progressGroup('Settings and reminders',goalPanel()+reminder()+'<div class=tools><button class=subtle onclick="reviewForm()">Write a review</button>'+reset+'</div>')+'</div>')
}
connect()
async function loadReviews(){
 const box=$('published')
 try{
 const {url,publishable}=await (await fetch('/auth-config')).json()
 if(!url)throw Error()
 const r=await fetch(url+'/rest/v1/reviews?select=stars,comment,submitted_at&order=submitted_at.desc&limit=6',{headers:{apikey:publishable}})
 if(!r.ok)throw Error()
 const rows=await r.json()
 box.replaceChildren()
 if(!rows.length)return
 $('reviews').hidden=$('reviewNav').hidden=false
 for(const row of rows){
 const card=document.createElement('article'),stars=document.createElement('strong'),comment=document.createElement('p')
 card.className='box';stars.textContent='★'.repeat(row.stars)+'☆'.repeat(5-row.stars);stars.setAttribute('aria-label',row.stars+' out of 5');comment.textContent=row.comment;card.append(stars,comment);box.append(card)
 }
 }catch{$('reviews').hidden=$('reviewNav').hidden=true}
}
function reviewForm(){
 if(state.a.length!==15)return page('<div class=box><h2>Try the diagnostic first</h2><p>Finish your 15 questions before leaving a review.</p><button class=btn onclick="start()">Continue to diagnostic</button></div>')
 if(!session.signed)return profile()
 page('<div class="box authbox"><div class=cap>Student reviews</div><h2>How was Pinpoint?</h2><p>After approval, your rating and words will be shown without your name. Leave out personal details.</p><form id=rate class=list><label for=stars>Rating</label><select id=stars required><option value="">Choose a rating</option>'+[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' / 5</option>').join('')+'</select><label for=words>Your experience</label><textarea id=words rows=5 minlength=15 maxlength=500 required placeholder="What helped? What could be clearer?"></textarea><small>15–500 characters · One review per account</small><button class=btn>Submit for review</button></form><p id=response role=status></p><button class=out onclick="report()">Back to progress</button></div>')
 const form=$('rate'),msg=$('response')
 form.onsubmit=async e=>{
 e.preventDefault()
 if($('words').value.trim().length<15){msg.textContent='Please write at least 15 characters.';return}
 if(pending||busy){msg.textContent='Finish syncing your diagnostic first, then try again.';return}
 form.querySelector('button').disabled=true
 try{
 const {error}=await client.from('reviews').insert({stars:Number($('stars').value),comment:$('words').value.trim()})
 if(error&&error.code!=='23505')throw Error()
 form.hidden=true;msg.textContent=error?'This account has already submitted a review.':'Thank you. Your review is awaiting approval.'
 }catch{msg.textContent='Your review could not be saved. Please try again.';form.querySelector('button').disabled=false}
 }
}
loadReviews()
