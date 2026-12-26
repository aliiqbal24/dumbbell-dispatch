import {checkCsv} from './import.mjs';
import {createApp} from '../server.cjs';
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PW_MODULE||'playwright');
const b=await chromium.launch({executablePath:process.env.CHROME||undefined,args:['--disable-gpu']});
const orig=new URL('../public/index.html',import.meta.url);
const settings={OPERATOR_NAME:'Local Test Operator',HOSTING_NOTICE:'Local test server.',HEVY_ID:'mock',HEVY_SECRET:'never-shown',CONTACT_EMAIL:'press@example.org',PUBLIC_ORIGIN:'http://127.0.0.1:38417'};
const server=createApp(settings,async url=>url.endsWith('/token')?
 Response.json({access_token:'api-test'}):
 Response.json({workouts:[{start_time:'2025-11-24T12:22:33Z',exercises:[{title:'Dumbbell Curl',sets:[{type:'normal',reps:21}]}]}]}));
await new Promise(resolve=>server.listen(38417,'127.0.0.1',resolve));
try {
 const p=await b.newPage();
 p.setDefaultTimeout(3500);
 const errors=[];p.on('console',m=>console.log(m.text()));p.on('pageerror',e=>errors.push(e.message));
 await p.goto(orig.href);
 await p.evaluate(()=>document.fonts.ready);
 for(const width of [320,375,390,550,768,990,1440]) {
   await p.setViewportSize({width,height:900});
   for(let i=0;i<6;i++){
    await p.selectOption('#archive',String(i));
    for(let n=0;n<3;n++){
      await p.locator('#remix').evaluate(el=>el.click());
      const size=await p.evaluate(()=>document.documentElement.scrollWidth);
      assert.equal(size,width,'Overflow at '+width+' episode '+i+' variant '+n);
    }
   }
 }
 console.log('126 layout checks passed');
 await p.selectOption('#archive','0');
 await p.click('#why');await p.getByText('1 warm-up set excluded',{exact:false}).waitFor();await p.click('#close');
 await p.click('#clip');
 const save=p.waitForEvent('download');
 await p.click('#save');
 const file=await save;
 assert.equal(file.suggestedFilename(),'Dumbbell-Dispatch.png');
 assert.deepEqual(await p.locator('#proof').evaluate(e=>[e.naturalWidth,e.naturalHeight]),[1080,1350]);
 await p.click('#close');
 await p.click('#connect');await p.getByText('Try the sample edition.').waitFor();await p.click('#close');
 await checkCsv(p,false);
 await p.goto(settings.PUBLIC_ORIGIN);
 await checkCsv(p,true);
 await p.click('#connect');await p.check('input[name=agree]');
 // Never send the test session to a real identity service.
 await p.route(settings.PUBLIC_ORIGIN+'/connect',async route=>{
   const received=await route.fetch({maxRedirects:0});
   const redirect=received.headers()['location'];
   if(!redirect){ await route.fulfill({response:received});return; }
   const state=new URL(redirect).searchParams.get('state');
   const html='<a id="return" href="'+settings.PUBLIC_ORIGIN+'/oauth/callback?code=mock&state='+state+'">Test authorization</a>';
   await route.fulfill({status:200,headers:{'Content-Type':'text/html','Set-Cookie':received.headers()['set-cookie']},body:html});
 });
 await p.click('form button');await p.click('#return');
 await p.getByText('Personal',{exact:true}).waitFor();
 assert.equal(await p.textContent('#reps'),'21');
 assert.equal(p.url(),settings.PUBLIC_ORIGIN+'/');
 await p.click('#clear');
 assert.equal(await p.textContent('#reps'),'98');
 assert.deepEqual(errors,[]);
 console.log('Demo and mock OAuth, visible counts, clearing and clean URL passed');
}finally{server.close();await b.close();}
