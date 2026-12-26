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
