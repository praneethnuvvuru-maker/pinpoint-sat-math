// The server serves this module only to accounts with sprint access.
function drill(i,d,k,variant){
 const code=(d-3)*6+k+(d===14?4:0)
 const n=variant==null?3+(code*17)%89:5+Math.floor(variant/2),b=variant==null?4+(code*19)%89:n+4,a=n+3
 if(k%2===1){
 const [q,y,steps]=[
 ['If 5x + '+b+' = '+(5*n+b)+', find 2x + 3.',2*n+3,'Subtract '+b+' and divide by 5 to get x = '+n+'. Substitute that into 2x + 3.'],
 ['A $'+(10*n)+' item is marked down 20%, then marked up 25%. What is its final price in dollars?',10*n,'Multiply the price by 0.8 and then 1.25. These factors multiply to 1.'],
 ['A line parallel to y = '+n+'x − 8 passes through (1, '+(n+b)+'). Find its y-intercept.',b,'Parallel lines have the same slope. Subtract '+n+' from '+(n+b)+'.'],
 ['One root of x² − '+(n+3)+'x + '+(3*n)+' = 0 is 3. Find the other root.',n,'The two roots add to '+(n+3)+'. Subtract 3.'],
 ['If 2x + y = '+(2*n+b)+' and x + y = '+(n+b)+', find 3x.',3*n,'Subtract the second equation from the first. Multiply the resulting x by 3.'],
 ['What is the largest integer x satisfying 3x + 2 < '+(3*n+2)+'?',n-1,'Isolate x to get x < '+n+'. The largest allowed integer is one smaller.'],
 ['A semicircle has radius '+(2*n)+'. Its area is Aπ. Find A.',2*n*n,'Use half the area of the full circle. Square '+(2*n)+' and divide by two.'],
 ['If f(x) = 4x − '+b+' and f(t) = '+(4*n-b)+', find t.',n,'Add '+b+' to the output and divide by 4.'],
 ['The mean of 8 values is '+n+'. One value increases by 24 while the others stay fixed. Find the new mean.',n+3,'The total increases by 24. Each share of the mean increases by 24 ÷ 8.'],
 ['An investment of $'+100*n+' earns 10% annually, compounded yearly. Find the balance in dollars after two years.',121*n,'Multiply the initial amount by 1.10 twice. The combined multiplier is 1.21.'],
 ['Similar triangles have areas in the ratio 1 to 16. A smaller side is '+n+'. Find its larger counterpart.',4*n,'The side ratio is the square root of the area ratio. Multiply by 4.'],
 ['A box has '+5*n+' cards, including '+4*n+' green cards. A quarter of the green cards are marked. How many green cards are unmarked?',3*n,'Use only the green cards. Multiply their count by three quarters.'],
 ['What is the constant term in (x + '+n+')(x − '+b+')?',-n*b,'Multiply the constants and retain the negative sign.'],
 ['A parabola has equation y = '+n+'(x − 2)² − '+b+'. What is its minimum y-value?',-b,'The positive quadratic term can reach zero at x = 2. The remaining constant is the minimum.'],
 ['A pump fills '+5*n+' liters in 20 minutes. How many liters does it fill in 1 hour 20 minutes?',20*n,'There are four 20-minute intervals in 80 minutes. Multiply by 4.']
 ][i]
 return {q,y,steps,i}
 }
 const [q,y,steps]=[
 ['A ride costs $'+b+' plus $3 per mile. The fare was $'+(b+3*n)+'. How many miles did you travel?',n,'Subtract the $'+b+' starting fee, then divide $'+3*n+' by 3.'],
 ['After a 25% increase, a club has '+5*b+' members. How many members did it have before?',4*b,'The new count is 1.25 times the original. Divide '+5*b+' by 1.25.'],
 ['A line through (−3, '+(5*n+b)+') and (2, '+b+') has what slope?',-n,'The change in y is −'+5*n+' over a change in x of 5. Divide in that order.'],
 ['The roots of x² − '+(n+a)+'x + '+n*a+' = 0 are positive. What is the larger root?',a,'Factor as (x − '+n+')(x − '+a+'). Compare the two zeros.'],
 ['Two tickets and one snack cost $'+(2*n+b)+'. One ticket and one snack cost $'+(n+b)+'. What is the snack price in dollars?',b,'Subtract the totals to get $'+n+' per ticket. Subtract this from $'+(n+b)+'.'],
 ['What is the smallest integer x for which '+(4*n+b)+' − 4x < '+b+'?',n+1,'Subtract '+(4*n+b)+' and divide by −4. Reverse the inequality to get x > '+n+'. Move up one integer.'],
 ['A circle has circumference '+2*n+'π. Its area is Aπ. Find A.',n*n,'Use C = 2πr to find r = '+n+'. Then square the radius.'],
 ['For g(x) = 3x² + 2x − '+b+', evaluate g(−'+n+').',3*n*n-2*n-b,'The squared term gives '+3*n*n+'. Subtract '+2*n+' for the linear term and then subtract '+b+'.'],
 ['Five numbers have mean '+b+'. After a sixth is added, the mean rises by 2. What was added?',b+12,'The new total is 6 × '+(b+2)+'. Subtract the old total, 5 × '+b+'.'],
 ['A device worth $'+8*b+' loses half its value every two years. What is its value in dollars after six years?',b,'Six years means three halvings. Divide '+8*b+' by 2³.'],
 ['A triangle of area '+n+' is enlarged by scale factor 3. Find its new area.',9*n,'Both base and height triple, so area is multiplied by 9.'],
 [],
 ['In (2x + '+n+')(x − '+a+'), what is the coefficient of x?',n-2*a,'Combine the cross terms '+n+'x and −'+2*a+'x.'],
 ['For y = (x + '+n+')² − '+b+', what x gives the least value of y?',-n,'The square is zero when x + '+n+' = 0. The question asks for the input.'],
 ['A cyclist travels '+3*b+' km in 45 minutes. At this speed, how many km in two hours?',8*b,'Convert 45 minutes to 0.75 hours. Divide '+3*b+' by 0.75 and multiply by 2.']
 ][i]
 if(i===11){
 const pct=10*(1+(b%8))
 return {q:'Of '+20*n+' runners, '+10*n+' are seniors. Exactly '+(pct*n/10)+' seniors finished early. What percent of seniors finished early? Enter the number without %.',y:pct,steps:'Divide '+(pct*n/10)+' by the '+10*n+' seniors, then multiply by 100.',i}
 }
 return {q,y,steps,i}
}
function courseState(){return state.course??={days:{}}}
function items(d){
 const focus=focusIds(),prior=courseState().days[d-1]
 const errors=prior?.answers.filter(x=>!x.good).map(x=>x.i)||[]
 const pool=[...new Set([...errors,...focus])]
 const primary=focus[(d-3)%focus.length]
 return Array.from({length:d===14?15:d===13?10:6},(_,k)=>{
 let i=d===14?(k*7+3)%15:d===13?pool[k%pool.length]:k===0?primary:k===1&&errors.length?errors[0]:k%2===0?primary:pool[(d+k)%pool.length]
 return drill(i,d,k)
 })
}
function summary(){
 const days=Object.values(courseState().days),answers=days.flatMap(x=>x.answers)
 const finished=days.filter(x=>x.complete).length
 const last=courseState().days[14]
 const review=last?.complete?last.answers.filter(x=>!x.good).map(x=>problem(x.i).skill):[]
 return '<div class="box list"><div class=cap>'+(session.owner?'Owner preview':'Math Sprint')+'</div><h3>'+(finished===12?'Sprint complete':'Your practice record')+'</h3><span>'+answers.filter(a=>a.good).length+' correct out of '+answers.length+' sprint questions</span>'+(last?.complete?'<p>Final check · '+(15-review.length)+'/15. '+(review.length?'Revisit '+review.join(', ')+'.':'All 15 skills correct on this set.')+' This is a practice result, not an SAT score.</p>':'')+'</div>'
}
function sprintDay(d){
 if(!session.access||d<3||d>14||!readyForSprint()||d>3&&!courseState().days[d-1]?.complete)return report()
 const day=courseState().days[d],timed=[4,8,12,14].includes(d),limit=d===14?1350:540
 if(!day){
 const first=items(d)[0]
 return page('<div class=cap>Day '+d+' of 14</div><h2>'+plan()[d-1]+'</h2><div class=lesson><b>Before you begin</b><p>'+(d>=13?'Work independently. Check your units and answer exactly what each question asks.':problem(first.i).tip)+'</p></div><p>'+items(d).length+' questions. '+(timed?'Aim for '+limit/60+' minutes. The timer keeps running if you leave. You can finish after the target.':'Work at your own pace. Your answers save after each question.')+'</p><div class=tools><button class=btn onclick="beginDay('+d+')">Start session</button><button class=out onclick="report()">Back to plan</button></div>')
 }
 const list=items(d),k=day.answers.length
 if(day.complete){
 const score=day.answers.filter(a=>a.good).length
 return page('<div class=cap>Day '+d+' complete</div><h2>'+score+' of '+k+' correct</h2><p>'+duration(day.end-day.start)+' elapsed'+(timed?' · '+limit/60+' min target':'')+'</p>'+(d===14?summary():'')+list.map((p,j)=>'<details '+(!day.answers[j].good?'open':'')+'><summary>'+(day.answers[j].good?'✓':'×')+' '+(j+1)+'. '+problem(p.i).skill+'</summary><p>'+p.q+'</p><p>Your answer: '+day.answers[j].v+' · Answer: '+p.y+'</p><p>'+p.steps+'</p></details>').join('')+'<div class=tools><button class=btn onclick="report()">View plan</button>'+(d<14?'<button class=out onclick="sprintDay('+(d+1)+')">Day '+(d+1)+'</button>':'')+'</div>')
 }
 const p=list[k]
 page('<div class=row><div class=cap>Day '+d+' · '+(k+1)+' of '+list.length+'</div><button onclick="report()">Save & exit</button></div><progress value="'+k+'" max="'+list.length+'"></progress><div class=box><div class=row><span class=tag>'+problem(p.i).skill+'</span><b id=clock></b></div><div class=question>'+p.q+'</div><form id=solve><label for=num>Numerical answer</label><input type=number id=num required step=any><button class=btn>Check answer</button></form><div id=explain aria-live=polite></div></div>')
 if(timed){
 const node=$('clock')
 function tick(){let diff=limit*1000-(Date.now()-day.start);node.textContent=duration(Math.abs(diff))+(diff<0?' over target':' left')}
 tick();const timer=setInterval(()=>node.isConnected?tick():clearInterval(timer),1000)
 }
 $('solve').onsubmit=e=>{
 e.preventDefault()
 const v=$('num').valueAsNumber
 if(!Number.isFinite(v)||day.answers.length!==k)return
 const good=v===p.y
 trackStudy(good,p.i);day.answers.push({i:p.i,v,good})
 if(k+1===list.length){day.complete=true;day.end=Date.now()}
 save()
 $('solve').remove()
 $('explain').innerHTML='<div class=feedback><b>'+(good?'Correct':'Your answer: '+v+' · Correct answer: '+p.y)+'</b><p>'+p.steps+' Answer: '+p.y+'</p></div><button class=btn onclick="sprintDay('+d+')">'+(day.complete?'Review session':'Next question')+'</button>'
 }
}
function beginDay(d){courseState().days[d]??={start:Date.now(),answers:[]};save();sprintDay(d)}
function duration(ms){let s=Math.floor(ms/1000);return Math.floor(s/60)+' min '+s%60+' sec'}
