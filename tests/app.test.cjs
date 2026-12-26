const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createApp}=require('../server.cjs');
const {compile,tally,edition}=require('../public/desk.js');
const log={start_time:'2026-12-21T22:45:06Z',title:'sensitive',description:'personal',
  exercises:[
    {title:'Front Squat',pinned_notes:[{content:'training note'}],sets:[{type:'warmup',reps:20},{type:'normal',reps:8},{type:'dropset',reps:10}]},
    {title:'Bench Press (Barbell)',sets:[{type:'normal',reps:19}]}
  ]};
test('flags warmups and omits identifying fields while preserving counts',()=>{
 const [out]=compile([log]);
 const d=edition(out);
 assert.equal(d.sets,3);assert.equal(d.warmups,1);assert.equal(d.reps,37);
 assert.equal(d.active[0].group,'legs');
 assert.equal(d.title,'Stairs seek emergency funding');
 assert.notEqual(d.title,edition(out,1).title);
 assert.doesNotMatch(JSON.stringify(out),/sensitive|personal|training note|Squat/);
});
test('timed holds, distance, missing reps and empty workouts stay truthful',()=>{
 const work=sets=>compile([{...log,exercises:[{title:'Run',sets}]}])[0];
 const d=edition(work([{type:'normal',duration_seconds:300,distance_meters:1120}]));
 assert.equal(d.reps,0);assert.equal(d.sec,300);assert.equal(d.meters,1120);
 assert.match(d.caption,/1,120 metres/);
 assert.equal(edition(work([])).sets,0);
 assert.equal(edition(work([{type:'warmup',reps:9}])).sets,0);
 assert.equal(compile([{},null]).length,0);
 assert.equal(compile(Array(20).fill(log)).length,10);
});
test('same set count breaks ties by reps, then stable desk order',()=>{
 const tie=n=>tally(compile([{...log,exercises:[{title:'Dumbbell Curl',sets:[{reps:n}]},{title:'Leg curl',sets:[{reps:8}]}]}])[0]);
 assert.equal(tie(8).active[0].group,'legs');assert.equal(tie(9).active[0].group,'arms');
});
const conf={OPERATOR_NAME:'Local Test Operator',HOSTING_NOTICE:'Local test server.',HEVY_ID:'demo-test',HEVY_SECRET:'only-on-server',CONTACT_EMAIL:'test@example.org',PUBLIC_ORIGIN:'http://127.0.0.1:8787'};
async function running(t,opts={}){
 const calls=[];
 const server=createApp(opts.config||conf,async(url,opt)=>{
  calls.push({url,opt});
  if (url.endsWith('/token')) return Response.json({access_token:'test-bearer',refresh_token:'test-refresh',username:'do-not-display'});
  if(opts.fail)return new Response('upstream issue',{status:429});
  return Response.json({workouts:[log]});
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const hit=(url,opts={})=>fetch('http://127.0.0.1:'+server.address().port+url,{redirect:'manual',...opts});
 const go=async()=>{
   const r=await hit('/connect',{method:'POST',headers:{origin:conf.PUBLIC_ORIGIN},body:'agree=yes'});
   assert.equal(r.status,303);
   const redir=new URL(r.headers.get('location'));
   assert.equal(redir.origin,'https://hevy.com');
   const cookie=r.headers.get('set-cookie').split(';')[0];
   assert.match(r.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
   const state=redir.searchParams.get('state');
   return extra=>hit('/oauth/callback?state='+state+'&'+extra,{headers:{cookie}});
 };
 return {hit,go,calls};
}
test('no credential path uses only sample assets',async t=>{
 const {hit,calls}=await running(t,{config:{}});
 assert.match(await (await hit('/')).text(),/data-auth="demo"/);
 assert.equal((await hit('/connect',{method:'POST'})).status,404);
 assert.equal(calls.length,0);
});
test('one-shot read returns only derived facts, never raw source or credentials',async t=>{
 const {go,calls}=await running(t);
 const callback=await go();
 const r=await callback('code=fake');
 assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');
 const html=await r.text();
 assert.match(html,/"group":"legs","sets":2,"reps":18/);
 assert.doesNotMatch(html,/test-bearer|test-refresh|do-not-display|only-on-server|personal|sensitive|training note/i);
 assert.equal(calls.length,2);
 assert.equal(calls[0].opt.body.get('code'),'fake');
 assert.equal(calls[1].url,'https://api.hevyapp.com/v1/workouts?page=1&pageSize=10');
 assert.equal(calls[1].opt.headers.Authorization,'Bearer test-bearer');
 assert.equal((await callback('code=fake')).headers.get('location'),'/?status=expired');
 assert.equal(calls.length,2);
});
test('consent required, decline and timeout return demo without upstream calls',async t=>{
 const {hit,go,calls}=await running(t);
 assert.equal((await hit('/connect',{method:'POST',headers:{origin:conf.PUBLIC_ORIGIN}})).status,400);
 const callback=await go();
 assert.equal((await callback('error=access_denied')).headers.get('location'),'/?status=declined');
 assert.equal((await hit('/oauth/callback')).headers.get('location'),'/?status=expired');
 assert.equal(calls.length,0);
});
test('unavailable service fails without displaying API body',async t=>{
 const {go}=await running(t,{fail:true});
 const r=await (await go())('code=fake');
 assert.equal(r.headers.get('location'),'/?status=unavailable');
 assert.equal(await r.text(),'');
});
test('the configured app identifies its operator and hosting on a durable privacy page',async t=>{
  const {hit}=await running(t);
  const page=await (await hit('/privacy')).text();
  assert.match(page,/Local Test Operator/);
  assert.match(page,/Local test server/);
  assert.match(page,/Apps and AI plugins/);
  assert.doesNotMatch(page,/only-on-server/);
  assert.throws(()=>createApp({...conf,OPERATOR_NAME:''}),/incomplete/);
});

const csv=require('../public/csv.js');
const headers='title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe';
const exampleRow=(stamp='Sep 2, 2024, 6:05 PM',workout='Confidential')=>
  '"'+workout+'","'+stamp+'","","never echo, ""quoted""\r\nnotes","Run",,"hidden",0,normal,,,2.5,1481,';
test('CSV demo uses the same editorial rules as an account, newest first',()=>{
  const {editions,total,fictional,miles}=csv.parse('\uFEFF'+csv.sample);
  assert.equal(total,2);
  assert.equal(fictional,true);
  assert.equal(miles,false);
  const [chest,run]=editions.map(tally);
  assert.equal(chest.stamp,'2026-12-22T09:05:00.000Z');
  assert.equal(chest.sets,3);
  assert.equal(chest.warmups,1);
  assert.equal(chest.reps,15);
  assert.equal(chest.sec,40);
  assert.equal(run.meters,4200);
  assert.equal(edition(editions[0]).title,'Bench named employee of the month');
});
test('CSV handles US clock formats, escaped quotes, multiline notes, miles and mixed units',()=>{
  const raw='\uFEFF'+headers.replace('weight_lbs','weight_kg')+'\r\n'+exampleRow()+'\r\n'+
    exampleRow('2 September 2024, 18:05').replace('normal','dropset')+'\r\n\r\n'+
    exampleRow('Sep 2, 2024, 6:05\u202fPM','Other workout');
  const out=csv.parse(raw);
  assert.equal(out.total,2);
  assert.equal(out.miles,true);
  assert.equal(out.editions[0].date,'2024-09-02T18:05:00.000Z');
  assert.equal(tally(out.editions[0]).sets,2);
  assert.equal(tally(out.editions[0]).sec,2962);
  assert.equal(Math.round(tally(out.editions[0]).meters),8047);
  assert.doesNotMatch(JSON.stringify(out),/Confidential|Other workout|hidden|Run|never echo|quoted/);
});
test('CSV English wall times preserve noon, midnight, leap days and pre-DST dates',()=>{
  for(const [date,want] of [
    ['29 Feb 2024, 12:03 AM','2024-02-29T00:03:00'],
    ['Sept. 1, 2026, 12:10 p.m.','2026-09-01T12:10:00'],
    ['8 Mar 2026, 02:20:30','2026-03-08T02:20:30'],
    ['March 10, 2025 at 10:42 pm','2025-03-10T22:42:00']
  ])assert.equal(csv.parse(headers+'\n'+exampleRow(date)).editions[0].date,want+'.000Z');
});
test('CSV validates the entire file, then selects ten recent workouts regardless of row order',()=>{
  const body=Array.from({length:13},(_,i)=>exampleRow((i+1)+' Mar 2026, 12:32')).join('\n');
  const out=csv.parse(headers+'\n'+body);
  assert.equal(out.total,13);
  assert.equal(out.editions.length,10);
  assert.equal(out.editions[0].date,'2026-03-13T12:32:00.000Z');
  assert.equal(out.editions.at(-1).date,'2026-03-04T12:32:00.000Z');
});
test('CSV rejects invalid records without revealing fields or replacing the current issue',()=>{
  const valid=headers+'\n'+exampleRow();
  for(const source of [
    '',headers,'date,height_cm\n2026-03-02,170',valid+'\n"private',
    valid.replace('weight_lbs','distance_km'),valid.replace('title,','start_time,'),
    valid.replace('2.5','-5'),valid.replace(',,,2.5',',,1.2,2.5'),
    valid.replace('normal','unknown'),valid.replace('Run',''),
    valid+'\nwrong,columns',valid.replace('"Run"','"Run"x'),
    ...['2 septembrr 2026, 12:00','31 Feb 2026, 10:00','1 Jan 2026, 14:00 PM','2 Jan 2026, 25:05','1 Feb 2026, 12:96'].map(date=>valid+'\n'+exampleRow(date))
  ])assert.throws(()=>csv.parse(source),e=>e instanceof csv.FormatError&&!/Confidential|hidden|Run|never echo|private/.test(e.message));
});
test('CSV refuses oversized files before reading and malformed UTF-8',async()=>{
  const tooLarge={size:12_000_001,arrayBuffer:()=>assert.fail('must not read')};
  await assert.rejects(csv.read(tooLarge),/12 MB/);
  await assert.rejects(csv.read(new Blob([Uint8Array.from([255,254])])),/UTF-8/);
});
