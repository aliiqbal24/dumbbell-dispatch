'use strict';
const {createServer}=require('node:http');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {randomBytes}=require('node:crypto');
const {compile}=require('./public/desk.js');

function createApp(config=process.env,request=fetch){
  const {HEVY_ID:id,HEVY_SECRET:secret,CONTACT_EMAIL:contact}=config;
  const origin=new URL(config.PUBLIC_ORIGIN||'http://127.0.0.1:47136');
  const local=['127.0.0.1','localhost'].includes(origin.hostname);
  if(!local&&origin.protocol!=='https:') throw Error('Use an HTTPS origin.');
  if (origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash) throw Error('Set a bare public origin.');
  if(contact&&!/^[a-z0-9+._%-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(contact)) throw Error('Check CONTACT_EMAIL.');
  const owner=config.OPERATOR_NAME?.trim();
  const hostInfo=config.HOSTING_NOTICE?.trim();
  const enabled=Boolean(id&&secret&&contact&&owner&&hostInfo);
  if((id||secret)&&!enabled) throw Error('OAuth configuration incomplete. Supply HEVY_ID, HEVY_SECRET, OPERATOR_NAME, CONTACT_EMAIL and HOSTING_NOTICE.');
  if(enabled&&!config.PUBLIC_ORIGIN)throw Error('Set PUBLIC_ORIGIN to the exact OAuth app origin.');
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const operator=owner&&contact?escape(owner+' · '+contact):'Sample edition. Account access is disabled.';
  const hosting=hostInfo?escape(hostInfo):'No Hevy data is requested in sample mode.';
  const pending=new Map();
  const dir=join(__dirname,'public');
  const files=new Map(['desk.js','clip.js','ink.js','sample.js','csv.js','app.js','style.css','plate.svg','fonts/Anton-Regular.ttf','fonts/UnifrakturCook-Bold.ttf','fonts/Plex.ttf','fonts/Manrope.ttf','fonts/Fraunces.ttf'].map(name=>['/'+name,readFileSync(join(dir,name))]));
  const privacy=readFileSync(join(dir,'privacy.html'),'utf8')
    .replace('<!--operator-->',()=>operator).replace('<!--hosting-->',()=>hosting)
    .replace('<!--email-->',contact||'the app operator');
  const page=readFileSync(join(dir,'index.html'),'utf8');
  const headers={'Cache-Control':'no-store','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://hevy.com https://www.hevy.com"};
  const cookie=(state='',age=0)=>'press_state='+state+'; Max-Age='+age+'; HttpOnly; SameSite=Lax; Path=/oauth/callback'+(origin.protocol==='https:'?'; Secure':'');
  function render(issues=null){
    const value=issues===null?'':JSON.stringify(issues).replaceAll('<','\\u003c');
    return page.replaceAll('src="','src="/').replace('href="style.css"','href="/style.css"').replace('data-auth="demo"',enabled?'data-auth="ready"':'data-auth="demo"')
      .replace('<!--operator-->',()=>operator+' · '+hosting)
      .replace('<!--issues-->',value);
  }
  async function exchange(code){
    const result=await request('https://hevy.com/api/token',{method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
      body:new URLSearchParams({grant_type:'authorization_code',code,client_id:id,client_secret:secret})});
    if(!result.ok) throw Error();
    const {access_token:access}=await result.json();
    if(typeof access!=='string'||!access)throw Error();
    const response=await request('https://api.hevyapp.com/v1/workouts?page=1&pageSize=10',{
      headers:{Authorization:'Bearer '+access},redirect:'error',signal:AbortSignal.timeout(9000)});
    if(!response.ok)throw Error();
    const {workouts}=await response.json();
    if(!Array.isArray(workouts))throw Error();
    return compile(workouts);
  }
  return createServer(async(req,res)=>{
    function reply(status,body='',extra={}){
      res.writeHead(status,{...headers,'Content-Type':'text/plain; charset=utf-8',...extra});res.end(body);
    }
    const html=(issues=null)=>reply(200,render(issues),{'Content-Type':'text/html; charset=utf-8',...(issues?{'Set-Cookie':cookie(),'Referrer-Policy':'origin'}:{})});
    try{
      const u=new URL(req.url,origin);
      if(u.origin!==origin.origin) return reply(400);
      if(req.method==='GET'&&u.pathname==='/') return html();
      if(req.method==='GET'&&u.pathname==='/privacy')return reply(200,privacy,{'Content-Type':'text/html; charset=utf-8'});
      if(req.method==='GET'&&files.has(u.pathname)) {
        const type={js:'text/javascript',css:'text/css',ttf:'font/ttf',svg:'image/svg+xml'}[u.pathname.split('.').pop()];
        return reply(200,files.get(u.pathname),{'Content-Type':type});
      }
      if(!enabled) return reply(404);
      if(req.method==='POST'&&u.pathname==='/connect'){
        if(req.headers.origin!==origin.origin) return reply(403);
        let body='';
        for await(const part of req){ body+=part; if(body.length>128)return reply(413); }
        if(new URLSearchParams(body).get('agree')!=='yes')return reply(400,'Consent is required to read your logs.');
        for(const [k,until] of pending) if(until<Date.now())pending.delete(k);
        if(pending.size>=1000)return reply(429);
        const state=randomBytes(32).toString('hex');
        pending.set(state,Date.now()+600000);
        setTimeout(()=>pending.delete(state),600000).unref();
        const args=new URLSearchParams({client_id:id,redirect_uri:origin.origin+'/oauth/callback',state});
        return reply(303,'',{Location:'https://hevy.com/oauth/authorize?'+args,'Set-Cookie':cookie(state,600)});
      }
      if(req.method==='GET'&&u.pathname==='/oauth/callback'){
        const state=u.searchParams.get('state');
        const token=req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith('press_state='))?.slice(12);
        const leave=kind=>reply(303,'',{'Set-Cookie':cookie(),Location:'/?status='+kind});
        if(!state || token!==state || !(pending.get(state)>Date.now()))return leave('expired');
        pending.delete(state);
        if(u.searchParams.has('error'))return leave('declined');
        const code=u.searchParams.get('code');
        if(!code)return leave('expired');
        try {return html(await exchange(code));} catch{return leave('unavailable');}
      }
      reply(404);
    }catch{reply(400);}
  });
}
module.exports={createApp};
if(require.main===module){
  const port=Number(process.env.PORT||47136);
  const host=process.env.HOST||'127.0.0.1';
  createApp().listen(port,host,()=>console.log('The Dumbbell Dispatch is listening on port '+port+' • '+(process.env.HEVY_ID?'OAuth configured. Review /privacy before connecting.':'Sample mode. Run node launch.cjs for a private OAuth test.')));
}
