import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import worker from '../dist/server/index.js'
const db=new DatabaseSync(':memory:')
const DB={prepare(sql){const s=db.prepare(sql);return {run:()=>s.run(),bind:(...args)=>({first:()=>s.get(...args),run:()=>s.run(...args)})}}}
createServer(async(req,res)=>{
 const body=[];for await(const part of req)body.push(part)
 const r=await worker.fetch(new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,body:body.length?Buffer.concat(body):undefined}),{DB,SUPABASE_URL:process.env.SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY:process.env.SUPABASE_PUBLISHABLE_KEY})
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
}).listen(Number(process.env.PORT||process.argv[process.argv.indexOf('--port')+1])||5173,'0.0.0.0')
