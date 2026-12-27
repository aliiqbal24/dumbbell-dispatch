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
let csvInfo=null;
const csvTiming='Times shown as exported.';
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
  if(csvInfo) {
    set('badge',csvInfo.fictional?'CSV demo':'CSV');
    set('credit',csvInfo.fictional?'Fictional CSV · Sports desk':'CSV issue · Local file');
  }
  set('clock',csvInfo?'Independent satire · File time':'Independent satire · UTC');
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
  set('connect',document.body.dataset.auth==='demo'?'About this demo':(example||csvInfo)?'Connect Hevy ↗':'Get new issues ↗');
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
  const wasCSV=Boolean(csvInfo);
  csvInfo=null;editions=EXAMPLE;example=true;setup();
  set('notice',wasCSV?'CSV issues cleared. The original file is unchanged.':'Personal issues cleared. To remove the app grant, disconnect it in Hevy.');
  $('archive').focus();
};
function modal(html){
  $('inner').innerHTML=html;
  const title=$('inner').querySelector('h2');
  if(title){title.id='dialog-title';$('modal').setAttribute('aria-labelledby','dialog-title');}
  $('modal').showModal();
}
$('modal').onclose=()=>{if(!$('modal').open)$('inner').replaceChildren();};
$('close').onclick=()=>$('modal').close();
$('why').onclick=()=>{
  const t=Dispatch.tally(editions[chosen]);
  const rows=t.active.map(r=>'<tr><td>'+r.name+'</td><td>'+r.sets+'</td><td>'+r.reps+'</td><td>'+Math.round(r.sec)+'</td><td>'+Math.round(r.meters)+'</td></tr>').join('');
  modal('<h2>Check the facts</h2><p>'+(example||csvInfo?.fictional?'This issue uses an invented workout.':csvInfo?'This issue uses your local workout export.':'This issue is based on your chosen workout.')+' The numbers come from set records. The rest is satire.</p><table><thead><tr><th>Desk</th><th>Sets</th><th>Reps</th><th>Sec</th><th>m</th></tr></thead><tbody>'+rows+'</tbody></table><h3>How we pick the story</h3><p>We group exercises by English title keywords. The desk with the most working sets leads, then the most reps. Ties follow the desk order. Unrecognized names appear in Other. Custom titles may be misclassified.</p><p>'+t.warmups+' warm-up set'+(t.warmups===1?'':'s')+' excluded. Other set types count once each. Missing reps, duration and distance contribute zero. '+(csvInfo?csvTiming+' Distances converted from '+(csvInfo.miles?'miles':'kilometres')+' to metres.':'Dates are UTC.')+' Issue numbers label this batch only.</p>');
};
function csvPanel(about=false){
  const opening=about?'<h2>Try the sample edition.</h2><p>Explore six fictional workouts or open a CSV. Hevy sign-in is off.</p>':'<h2>Print your own news</h2>';
  modal(opening+
    
    '<div class="csv-card"><span class="csv-tag">ON THIS DEVICE</span>'+
    '<p id="csv-about">Open up to ten recent workouts in place of these issues. Your CSV stays on this device.</p>'+
    '<button id="pick" aria-describedby="csv-about csv-limits">Choose workout CSV</button>'+
    '<input hidden id="csv-file" type="file" accept=".csv,text/csv" aria-label="Hevy workout CSV">'+
    '<p id="csv-limits">English dates · km or miles · Up to 12 MB</p>'+
    '<div role="alert" id="csv-error"></div></div>'+
    '<details class="csv-guide"><summary>How to export from Hevy</summary><p>Profile → Settings → Export &amp; Import Data → Export Data → <strong>Export Workouts</strong>.</p></details>'+
    '<p><a id="csv-example" download="Dispatch-sample.csv">Download a fictional CSV</a> to try first.</p>'+
    '<p class="csv-foot">Clear or reload to remove issues. Your original file is unchanged.</p>');
  const fileInput=$('csv-file'), pick=$('pick');
  $('csv-example').href='data:text/csv;charset=utf-8,'+encodeURIComponent(HevyCSV.sample);
  pick.onclick=()=>fileInput.click();
  fileInput.onchange=async()=>{
    const file=fileInput.files[0];
    fileInput.value='';
    if(!file)return;
    pick.disabled=true;
    set('csv-error','');
    pick.textContent='Reading locally…';
    // A closed dialog or a new import must invalidate any pending read.
    const current=()=>$('modal').open && $('csv-file')===fileInput;
    try{
      const result=await HevyCSV.read(file);
      if(!current())return;
      const {total,miles,fictional}=result;
      csvInfo={miles,fictional};
      editions=result.editions;
      example=false;
      setup();
      const count=editions.length;
      const amount=total>count?'the newest '+count+' of '+total:String(count);
      set('notice',(fictional?'Fictional CSV. ':'Local CSV. ')+'Showing '+amount+' workout'+(count===1?'':'s')+'. '+csvTiming);
      const clearFile=document.createElement('button');
      clearFile.id='clear-file';
      clearFile.textContent='Clear CSV';
      clearFile.onclick=()=>$('clear').click();
      $('notice').append(' ',clearFile);
      $('modal').close();
      $('archive').focus({preventScroll:true});
      $('archive').scrollIntoView({block:'center'});
    }catch(error){
      if(!current())return;
      set('csv-error',error instanceof HevyCSV.FormatError?error.message:'Unable to open this workout file. Try a fresh CSV.');
      pick.disabled=false;
      pick.textContent='Choose another CSV';
      pick.focus();
    }
  };
}
$('csv-open').onclick=()=>csvPanel();
function privacy(showFileInfo=false){
  const local=!showFileInfo?'':'<h3>When you open a CSV</h3><p>The file stays on this device. This tab keeps only file times and exercise totals for up to ten workouts in memory. Clear this edition or reload to remove them. Saved files and prints remain in your control.</p>';
  if(document.body.dataset.auth!=='ready')return local+'<h3>Sample mode</h3><p>The six examples are fictional. Sign-in is disabled. No account request or analytics service is used.</p><p id="operator"></p><p><a href="./privacy.html" target="_blank" rel="noopener">Read the full privacy notice</a></p>';
  return local+'<h3>Who sees what</h3><p>Hevy sends this app’s server a token, basic account fields and the first page of up to ten workouts. The server immediately reduces them to dates, exercise categories and counts. It returns only those figures to this browser. No profile fields, notes or tokens are saved. The app uses no analytics service, model API or public feed. It cannot change your workouts.</p><h3>Your controls</h3><p>Clear this edition or refresh to remove the visible issues. In Hevy profile settings, revoke the grant under Apps and AI plugins. Every new read starts a fresh authorization. Printouts or saved PDFs stay under your control.</p><p>Operator contact: <span id="operator"></span></p>';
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
$('privacy').onclick=()=>{modal('<h2>Private by edition</h2>'+privacy(true));contact();};
$('connect').onclick=()=>{
  if(document.body.dataset.auth!=='ready'){
    csvPanel(true);
    return;
  }
  modal('<h2>Print your own headlines</h2><p>The Dumbbell Dispatch is an independent satire app. It uses Hevy’s read-workout permission to turn one page of workouts into a private sports newspaper.</p>'+privacy()+
    '<form action="/connect" method="post"><label><input name="agree" value="yes" type="checkbox" required> I explicitly agree to this app processing my workout data, which may include health information, once to create my private issues.</label><button>Continue to Hevy ↗</button></form>');
  contact();
};
window.addEventListener('pagehide',()=>{
  $('modal').close();
  $('inner').replaceChildren();
  if(!example){csvInfo=null;editions=EXAMPLE;example=true;set('notice','');setup();}
});
setup();
