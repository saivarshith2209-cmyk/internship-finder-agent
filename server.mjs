import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { companies,validateInput,runCompany } from './agent.mjs';

let active=false;
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data));};
  if(req.method==='GET' && req.url==='/api/config') return json(200,{companies,keyConfigured:Boolean(process.env.TINYFISH_API_KEY)});
  if(req.method==='GET' && req.url==='/apple.css') {
    res.writeHead(200,{'Content-Type':'text/css; charset=utf-8'});
    return res.end(await readFile(new URL('./public/apple.css',import.meta.url)));
  }
  if(req.method==='GET' && req.url==='/') {
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    return res.end(await readFile(new URL('./public/index.html',import.meta.url)));
  }
  if(req.method!=='POST' || req.url!=='/api/run') return json(404,{error:'Not found'});
  if(req.headers.origin && req.headers.origin!==`http://${req.headers.host}`) return json(403,{error:'Use the local app page.'});
  if(!String(req.headers['content-type']).startsWith('application/json')) return json(415,{error:'JSON required'});
  if(active) return json(409,{error:'A search is already running. Wait for it to finish.'});
  const key=process.env.TINYFISH_API_KEY;
  if(!key) return json(400,{error:'Set TINYFISH_API_KEY in the server environment or local .env, then restart.'});
  let input;
  try {
    let body=''; for await(const chunk of req) {body+=chunk; if(body.length>20000) throw new Error('Request too large');}
    input=validateInput(JSON.parse(body));
  } catch(error) {return json(400,{error:error.message});}
  active=true;
  res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'});
  const send=event=>{if(!res.destroyed) res.write(`data: ${JSON.stringify(event)}\n\n`);};
  const heartbeat=setInterval(()=>{if(!res.destroyed) res.write(': heartbeat\n\n');},15000);
  try {
    let index=0;
    const results=[];
    async function worker() {
      while(index<input.selected.length && !res.destroyed) {
        const company=input.selected[index++];
        send({type:'company_started',company:company.name});
        const result=await runCompany(company,input.profile,key,event=>send({...event,company:company.name}));
        results.push({company:company.name,...result});
        send({type:'company_result',company:company.name,result});
      }
    }
    // TinyFish's default wallet supports two concurrent automations.
    await Promise.all([worker(),worker()]);
    send({type:'done',results});
  } finally {clearInterval(heartbeat);active=false;res.end();}
});
server.requestTimeout=0;
const port=Number(process.env.PORT || 3000);
server.listen(port,'127.0.0.1',()=>console.log(`Internship Finder: http://127.0.0.1:${port}`));
