'use strict';
const $=id=>document.getElementById(id);
const set=(id,text)=>{$(id).textContent=text;};
const template=$('data');
let serialized=template.content.textContent.trim();
let editions=serialized?JSON.parse(serialized):EXAMPLE;
let example=!serialized||!editions.length;
template.content.replaceChildren();
template.remove();
serialized='';
const status=new URLSearchParams(location.search).get('status');
if(location.protocol.startsWith('http')&&(location.pathname==='/oauth/callback'||status)) history.replaceState(null,'','/');
if (!editions.length) {
  editions=EXAMPLE;
  set('notice','No dated workouts came back. A fictional issue is on display. Try connecting after your next workout.');
}
if (['declined','expired','unavailable'].includes(status)) {
  set('notice',{declined:'Connection declined. The fictional edition is still available.',expired:'That login has expired. Start again from Connect Hevy.',unavailable:'We could not load your workout page. Check the app permission and try later.'}[status]);
}
let chosen=0,variant=0;
const dateText=(s,short=false)=>new Date(s).toLocaleDateString('en-US',{timeZone:'UTC',day:'numeric',month:short?'short':'long',year:'numeric',...(!short?{weekday:'long'}:{})});
function setup(){
  $('archive').replaceChildren();
  editions.forEach((e,i)=>{
    const category=Dispatch.tally(e).active[0]?.name||'Rest';
    $('archive').add(new Option(dateText(e.date,true)+' · '+category+' · '+new Date(e.date).toISOString().slice(11,16),i));
  });
  chosen=variant=0;render();
}
function render(){
  const d=Dispatch.edition(editions[chosen],variant);
  $('art').src=PLATES[variant];
  $('art').alt='A cartoon weight plate '+['fields questions','wears dark glasses','wears a hat and a theatrical moustache'][variant]+' at a press conference.';
  $('clip').disabled=!d.sets;
  set('badge',example?'Sample':'Personal');
  set('credit',example?'Fictional sample · Sports desk':'Personal issue · From your Hevy log');
  set('issue','Issue '+String(editions.length-chosen).padStart(2,'0')+' / '+['AM','PM','LATE'][variant]);
  set('date',dateText(d.stamp));
  set('section',(d.active[0]?.name||'sports')+' desk');
  set('headline',d.title);
  set('lede',d.lede);
  set('quote',d.quote);
  set('caption',d.caption);
  set('weather',d.weather);
  set('sets',d.sets);
  set('dept',d.active.length);
  set('reps',d.reps);
  set('ad',d.ad);
  $('remix').disabled=!d.sets;
  $('clear').hidden=example;
  set('connect',document.body.dataset.auth==='demo'?'About this demo':example?'Connect Hevy ↗':'Get new issues ↗');
}
$('archive').onchange=()=>{ chosen=Number($('archive').value);variant=0;render(); };
$('remix').onclick=()=>{variant=(variant+1)%3;render();};
$('print').onclick=()=>window.print();
$('clip').onclick=async()=>{
  const button=$('clip');
  button.disabled=true;
  const d=Dispatch.edition(editions[chosen],variant);
  const clipping=await makeClipping(d,variant).catch(()=>null);
  button.disabled=false;
  if(!clipping) {modal('<h2>Print instead</h2><p>This browser could not create an image. Choose Print to save a PDF of the full issue.</p>'); return;}
  modal('<h2>Cut out the story</h2><p>Only the fictional headline, drawing and quote are included. No name, date or workout numbers. The joke may hint at the type of workout.</p><img id="proof" alt="Headline clipping"><a id="save" download="Dumbbell-Dispatch.png">Save PNG ↓</a>');
  $('proof').src=clipping; $('save').href=clipping;
};
$('clear').onclick=()=>{
  editions=EXAMPLE;example=true;setup();
  set('notice','Personal issues cleared. To remove the app grant, disconnect it in Hevy.');
};
function modal(html){
  $('inner').innerHTML=html;
  $('modal').showModal();
}
$('modal').onclose=()=>$('inner').replaceChildren();
$('close').onclick=()=>$('modal').close();
$('why').onclick=()=>{
  const t=Dispatch.tally(editions[chosen]);
  const rows=t.active.map(r=>'<tr><td>'+r.name+'</td><td>'+r.sets+'</td><td>'+r.reps+'</td><td>'+Math.round(r.sec)+'</td><td>'+Math.round(r.meters)+'</td></tr>').join('');
  modal('<h2>Check the facts</h2><p>'+(example?'This issue uses an invented workout.':'This issue is based on your chosen workout.')+' The numbers come from set records. The rest is satire.</p><table><thead><tr><th>Desk</th><th>Sets</th><th>Reps</th><th>Sec</th><th>m</th></tr></thead><tbody>'+rows+'</tbody></table><h3>How we pick the story</h3><p>We group exercises by English title keywords. The desk with the most working sets leads, then the most reps. Ties follow the desk order. Unrecognized names appear in Other. Custom titles may be misclassified.</p><p>'+t.warmups+' warm-up set'+(t.warmups===1?'':'s')+' excluded. Other set types count once each. Missing reps, duration and distance contribute zero. Dates are UTC. Issue numbers label this batch only.</p>');
};
function privacy(){
  return '<h3>Who sees what</h3><p>Hevy sends this app’s server a token, basic account fields and the first page of up to ten workouts. The server immediately reduces them to dates, exercise categories and counts. It returns only those figures to this browser. No profile fields, notes or tokens are saved. The app uses no analytics service, model API or public feed. It cannot change your workouts.</p><h3>Your controls</h3><p>Clear this edition or refresh to remove the visible issues. In Hevy profile settings, revoke the grant under Apps and AI plugins. Every new read starts a fresh authorization. Printouts or saved PDFs stay under your control.</p><p>Operator contact: <span id="operator"></span></p>';
}
function contact(){
  set('operator',$('contact').content.textContent.trim()||'Local example, no account connection.');
  if(document.body.dataset.auth==='ready'){
    const link=document.createElement('a');
    link.href='/privacy';link.target='_blank';link.rel='noopener';
    link.textContent='Read the full privacy notice';
    $('operator').parentNode.after(link);
  }
}
$('privacy').onclick=()=>{modal('<h2>Private by edition</h2>'+privacy());contact();};
$('connect').onclick=()=>{
  if(document.body.dataset.auth!=='ready'){
    modal('<h2>Try the sample edition.</h2><p>This copy is running in demo mode. No Hevy login or account data is used. Choose a date or rewrite the story to explore six fictional workouts.</p><p>Live editions need the server with a registered Hevy OAuth app and the read-workout permission.</p>');
    return;
  }
  modal('<h2>Print your own headlines</h2><p>The Dumbbell Dispatch is an independent satire app. It uses Hevy’s read-workout permission to turn one page of workouts into a private sports newspaper.</p>'+privacy()+
    '<form action="/connect" method="post"><label><input name="agree" value="yes" type="checkbox" required> I explicitly agree to this app processing my workout data, which may include health information, once to create my private issues.</label><button>Continue to Hevy ↗</button></form>');
  contact();
};
window.addEventListener('pagehide',()=>{
  if(!example){$('modal').close();$('inner').replaceChildren();editions=EXAMPLE;example=true;setup();}
});
setup();
