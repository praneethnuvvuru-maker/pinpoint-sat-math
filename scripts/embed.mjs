import fs from 'node:fs'
const app=fs.readFileSync('web/app.js','utf8')
const browser=fs.readFileSync('web/improvement.js','utf8')+'\n'+fs.readFileSync('web/planner.js','utf8')+'\n'+fs.readFileSync('web/onboarding.js','utf8')+'\n'+fs.readFileSync('web/recheck.js','utf8')+'\n'+app
const questions=app.slice(app.indexOf('function problem('),app.indexOf('function home('))
const planner=fs.readFileSync('web/planner.js','utf8')
const source=planner.slice(planner.indexOf('function dateKey'),planner.indexOf('function examPanel'))+fs.readFileSync('worker/index.js','utf8').replace('/*problem*/',()=>questions)
fs.writeFileSync('dist/server/index.js',source.replace('/*assets*/',()=>JSON.stringify(Object.fromEntries(['index.html','app.js'].map(f=>[f,f==='app.js'?browser:fs.readFileSync('web/'+f,'utf8')])))))
