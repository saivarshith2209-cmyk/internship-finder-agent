import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGoal,companies,compareListings,normalizeResult,readSSE,runCompany,runBatch,validateInput } from './agent.mjs';

const profile={skills:'Python, React, DSA',projects:'IoT planting system',education:'B.Tech CSE',graduationYear:2029,location:'Bengaluru, India',remote:true,startDate:'2027-04',durationMonths:3};
const result={company_status:'checked',summary:'Read the official board.',jobs:[{title:'Software intern',location:'Bengaluru',open_status:'open',graduation_eligibility:'Unconfirmed',schedule_confirmed:false,application_url:'https://example.com/jobs/1',source_url:'https://example.com/jobs/1'}]};
const stream=text=>new ReadableStream({start(c){const data=new TextEncoder().encode(text);for(let i=0;i<data.length;i+=7)c.enqueue(data.slice(i,i+7));c.close();}});

test('SSE handles split UTF-8, CRLF, comments and a final unterminated record',async()=>{
 const events=[];
 for await(const e of readSSE(stream(': heartbeat\r\n\r\ndata: {"type":"PROGRESS","purpose":"Bengaluru → jobs"}\r\n\r\ndata: {"type":"COMPLETE"}')))events.push(e);
 assert.equal(events.length,2);assert.equal(events[0].purpose,'Bengaluru → jobs');assert.equal(events[1].type,'COMPLETE');
});
test('missing eligibility and dates never become a potential match',()=>{
 const normalized=normalizeResult(result);assert.equal(normalized.jobs[0].status,'Needs verification');assert.equal(normalized.jobs[0].deadline,'Not stated');
 const confirmed=structuredClone(result);Object.assign(confirmed.jobs[0],{graduation_eligibility:'Confirmed',schedule_confirmed:true});
 assert.equal(normalizeResult(confirmed).jobs[0].status,'Potential match');
 confirmed.company_status='partial';assert.equal(normalizeResult(confirmed).jobs[0].status,'Needs verification');
});
test('exclude incompatible/closed postings, dedupe and reject unsafe links',()=>{
 const raw=structuredClone(result);raw.jobs.push({...raw.jobs[0]}, {...raw.jobs[0],open_status:'closed'}, {...raw.jobs[0],open_status:'incompatible'}, {title:'Unverified form',application_url:'javascript:alert(1)',source_url:'http://example.com'});
 const normalized=normalizeResult(raw);assert.equal(normalized.jobs.length,2);assert.equal(normalized.jobs[1].application_url,'');assert.equal(normalized.jobs[1].source_url,'');
 assert.throws(()=>normalizeResult({jobs:[]}));
});
test('validate input before any paid call; public research goal excludes the candidate profile',()=>{
 assert.equal(validateInput({profile,companies:['Juspay','Juspay']}).selected.length,1);
 assert.throws(()=>validateInput({profile,companies:['Unknown']}));
 assert.throws(()=>validateInput({profile:{...profile,startDate:'2027-13'},companies:['Bosch']}));
 const goal=buildGoal(companies[0],profile);assert.ok(!goal.includes('2029'));assert.ok(!goal.includes(profile.projects));assert.ok(!goal.includes(profile.education));assert.match(goal,/Do not apply/);assert.match(goal,/untrusted data/);assert.match(goal,/without evaluating any individual/);
});
test('provider integration sends credential only in header and reads result',async()=>{
 let captured;const progress=[];
 const mock=async(url,options)=>{captured={url,options};return new Response(stream('data: {"type":"STARTED","run_id":"run-123"}\n\ndata: '+JSON.stringify({type:'COMPLETE',status:'COMPLETED',result})+'\n\n'));};
 const output=await runCompany(companies[0],profile,'test-secret',e=>progress.push(e),mock);
 assert.equal(output.company_status,'checked');assert.equal(output.runId,'run-123');assert.equal(output.jobs[0].title,'Software intern');
 assert.equal(captured.options.headers['X-API-Key'],'test-secret');assert.ok(!captured.options.body.includes('test-secret'));assert.equal(progress.length,1);
 assert.ok(!captured.options.body.includes(profile.projects));assert.ok(!captured.options.body.includes('2029'));
});

test('local comparison preserves factual requirements and checks skills without inferring expertise',()=>{
 const facts={company_status:'checked',summary:'Read official postings',jobs:[{title:'Software intern',location:'Bangalore, India',required_skills:['Python','React.js','Docker'],graduation_years:[2029],graduation_requirement:'Graduating in 2029',start_month:'2027-04',duration_months:3,start_date:'April 2027',duration:'3 months',open_status:'open',application_url:'https://example.com/job',source_url:'https://example.com/job'}]};
 const compared=compareListings(facts,profile);
 assert.deepEqual(compared.jobs[0].matching_skills,['Python','React']);assert.deepEqual(compared.jobs[0].missing_requirements,['Docker']);
 assert.equal(compared.jobs[0].schedule_confirmed,true);assert.equal(normalizeResult(compared).jobs[0].status,'Needs verification');
 facts.jobs[0].required_skills=['Python'];assert.equal(normalizeResult(compareListings(facts,profile)).jobs[0].status,'Potential match');
 delete facts.jobs[0].start_month;assert.equal(normalizeResult(compareListings(facts,profile)).jobs[0].status,'Needs verification');
});

test('local comparison excludes explicit year, schedule and location conflicts',()=>{
 const base={title:'Intern',location:'Bengaluru, India',required_skills:['Python'],open_status:'open'};
 const raw={company_status:'checked',jobs:[{...base,graduation_years:[2027]},{...base,duration_months:6},{...base,start_month:'2027-06'},{...base,location:'Hyderabad, India'},{...base,location:'Remote',remote_india:false}]};
 const compared=compareListings(raw,profile);assert.equal(compared.jobs.length,0);assert.equal(compared.excluded.length,5);
});

test('India-wide and missing fields stay unconfirmed; explicit India-remote is allowed',()=>{
 const raw={company_status:'checked',jobs:[{title:'Intern',location:'India',required_skills:['Not stated']},{title:'Remote intern',location:'Remote',remote_india:true,required_skills:['Python']}]};
 const output=normalizeResult(compareListings(raw,profile));assert.equal(output.jobs.length,2);assert.equal(output.jobs[0].graduation_eligibility,'Unconfirmed');assert.equal(output.jobs[0].deadline,'Not stated');assert.equal(output.jobs[0].status,'Needs verification');
});
test('broken provider streams retain run id, do not retry and redact keys',async()=>{
 let calls=0;
 const output=await runCompany(companies[0],profile,'test-secret',()=>{},async()=>{calls++;return new Response(stream('data: {"type":"STARTED","run_id":"still-running"}\n\n'));});
 assert.equal(calls,1);assert.equal(output.company_status,'error');assert.equal(output.runId,'still-running');assert.match(output.summary,/may still be executing/);
 const rejected=await runCompany(companies[0],profile,'test-secret',()=>{},async()=>new Response('Invalid test-secret',{status:401}));
 assert.ok(!rejected.summary.includes('test-secret'));assert.match(rejected.summary,/REDACTED/);
});

test('FAILED completion retrieves the existing run error without retrying automation',async()=>{
 const calls=[];
 const mock=async(url,options)=>{
   calls.push({url,method:options.method || 'GET'});
   if(options.method==='POST')return new Response(stream('data: '+JSON.stringify({type:'COMPLETE',run_id:'failed-policy',status:'FAILED'})+'\n\n'));
   return Response.json({status:'FAILED',num_of_steps:0,error:{message:"This request can't be processed because it may violate our usage policies.",category:'AGENT_FAILURE',help_url:'https://docs.tinyfish.ai/error-codes'}});
 };
 const output=await runCompany(companies[0],profile,'test-secret',()=>{},mock);
 assert.equal(output.haltBatch,true);assert.equal(output.error_category,'AGENT_FAILURE');
 assert.match(output.summary,/usage policies/);assert.equal(output.runId,'failed-policy');
 assert.deepEqual(calls.map(c=>c.method),['POST','GET']);assert.match(calls[1].url,/\/runs\/failed-policy\?/);
});

test('inline provider reasons are preserved and site failures do not halt unrelated companies',async()=>{
 let count=0;
 const output=await runCompany(companies[0],profile,'test-secret',()=>{},async()=>{
   count++;return new Response(stream('data: '+JSON.stringify({type:'COMPLETE',status:'FAILED',error:{code:'SITE_BLOCKED',message:'Career page denied access',category:'AGENT_FAILURE'}})+'\n\n'));
 });
 assert.equal(count,1);assert.equal(output.summary,'Career page denied access');assert.equal(output.haltBatch,false);
});

test('batch stops scheduling after a shared rejection and marks untouched companies skipped',async()=>{
 const started=[],events=[];
 const batch=await runBatch(companies.slice(0,5),profile,'test-secret',e=>events.push(e),{runner:async company=>{
   started.push(company.name);
   return {company_status:'error',summary:'Request may violate usage policies',jobs:[],excluded:[],haltBatch:true};
 }});
 assert.equal(started.length,2);assert.equal(batch.paused,true);
 assert.equal(batch.results.filter(r=>r.company_status==='skipped').length,3);
 assert.equal(events.filter(e=>e.type==='batch_paused').length,1);
});
