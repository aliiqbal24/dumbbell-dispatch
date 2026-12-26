/* A deterministic sports desk. No profile, routine title or free text is needed. */
'use strict';
const Dispatch = (() => {
  const families = [
    [/squat|lunge|leg press|hip abduction|hip adduction|leg extension|calf raise|hamstring|leg curl|split squat|step up/i,'legs'],
    [/deadlift|hip thrust|good morning|hyperextension/i,'hinge'],
    [/bench press|chest press|push up|push-up|chest fly|chest dip|chest press|dips?\b/i,'bench'],
    [/pulldown|pull down|pull.up|row\b|chin.up/i,'pull'],
    [/bicep|curl|tricep|skullcrush/i,'arms'],
    [/plank|crunch|ab wheel|sit.up|leg raise/i,'core'],
    [/shoulder|lateral raise|overhead press/i,'shoulders'],
    [/\brun(?:ning)?\b|walk|treadmill|cycling|bike|stair|rowing|swim|elliptical|jump rope|jog/i,'cardio']
  ];
  function numeric(n) { return Number.isFinite(n) && n>0 && n<1e8?n:0; }
  function summarize(workout) {
    const start=Date.parse(workout.start_time);
    if(!Number.isFinite(start)) return null;
    const detail=[];
    for(const exercise of workout.exercises || []) {
      if(!exercise || !Array.isArray(exercise.sets)) continue;
      const group=families.find(([re])=>re.test(exercise.title||''))?.[1]||'general';
      let sets=0,reps=0,sec=0,meters=0,warmups=0;
      for (const row of exercise.sets) {
        if(!row)continue;
        if(row.type==='warmup'){warmups++;continue;}
        sets++;
        reps+=Number.isInteger(row.reps)?numeric(row.reps):0;
        sec+=numeric(row.duration_seconds);
        meters+=numeric(row.distance_meters);
      }
      if (sets || warmups) detail.push({group,sets,reps,sec,meters,warmups});
    }
    return {date:new Date(start).toISOString(),detail};
  }
  function compile(workouts) {
    return workouts.slice(0,10).filter(Boolean).map(summarize).filter(Boolean)
      .sort((a,b)=>b.date.localeCompare(a.date));
  }
  const names={legs:'Legs',hinge:'Hinges',bench:'Chest',pull:'Pulls',arms:'Arms',core:'Core',shoulders:'Shoulders',cardio:'Cardio',general:'Other'};
  function tally(workout) {
    const rows=Object.entries(names).map(([group,name])=>({group,name,sets:0,reps:0,sec:0,meters:0,warmups:0}));
    const total={sets:0,reps:0,sec:0,meters:0,warmups:0};
    for(const r of workout.detail) {
      const bucket=rows.find(row=>row.group===r.group);
      for (const k of Object.keys(total)) { bucket[k]+=r[k]; total[k]+=r[k]; }
    }
    const active=rows.filter(r=>r.sets>0).sort((a,b)=>b.sets-a.sets||b.reps-a.reps);
    return {...total,active,stamp:workout.date};
  }
  const count=(n,noun)=>n.toLocaleString('en-US')+' '+noun+(n===1?'':'s');
  const coverage={
    legs:['Stairs seek emergency funding','Local knees request a bungalow','Elevator wins in landslide'],
    hinge:['Floor files missing weights report','Gravity denied another raise','Floor demands its stuff back'],
    bench:['Bench named employee of the month','Local ceiling under surveillance','Bench files for overtime'],
    pull:['Local back pulls a few strings','Gym records first pull request','Cables ask for less tension'],
    arms:['Sleeves enter crisis talks','Elbows form a union','Shirt seams call for backup'],
    core:['Floor asks plank to pay rent','Laughing postponed until Friday','Midsection declares independence'],
    shoulders:['Shirts seek wider doorways','Hangers fear for their jobs','Top shelf finally within reach'],
    cardio:['Sneakers seek mileage allowance','Finish line moves to the suburbs','Track accuses feet of stalking'],
    general:['Gym log develops a plot','Local athlete enters the record','Gym equipment declines comment']
  };
  const copy={
    legs:['The stairwell has requested a second handrail. The elevator has requested a second elevator.','The ground floor is suddenly the hottest address in town.','The stairs conceded after an exit poll found nobody willing to go back up.'],
    hinge:['The weights keep leaving the floor. Staff say they return, usually with a statement.','A spokesperson for the planet said the downward pressure would continue.','The plates insist they were only out for a short lift.'],
    bench:['It arrived early, stayed flat and supported every decision. A promotion would put it on an incline.','A close inspection of the ceiling tiles turned up a barbell. Then another. Possibly the same one.','Management said the bench was technically lying down the entire shift.'],
    pull:['A cable representative described relations as strained. The handles were unavailable for comment.','The gym’s software team has requested a second review. The pull-up bar has requested a chair.','Management insists this is just how the machine works. The rope is at the end of its tether.'],
    arms:['The left sleeve wants breathing room. The right sleeve has retained a tailor.','The negotiating committee has agreed to bend. The dumbbells are taking a harder line.','A local T-shirt described the situation as a stretch.'],
    core:['The mat says anything that stays this long is legally a tenant.','The comedy club has kindly agreed to reschedule. Smirking is still permitted.','Upper and lower management have agreed to meet in the middle.'],
    shoulders:['The tailor wants a bigger tape measure. The doorframe says it has done all it can.','The wardrobe has launched a retraining programme. Most applicants already have broad experience.','One dusty mug has been reunited with the household after several years away.'],
    cardio:['The left shoe submitted a mileage claim. The right shoe submitted the same claim half a second later.','City planners say they can still see the old finish line from here.','The left foot keeps following the right. The right foot tells a different story.'],
    general:['The notebook has requested a literary agent. A sequel is already in development.','The record keeper sharpened a pencil. A second pencil is now on standby.','A source close to the rack described the atmosphere as heavy.']
  };
  function edition(workout,style=0) {
    const t=tally(workout);
    const lead=t.active[0];
    const key=lead?.group||'general';
    const i=style%3;
    if (!lead) return {...t,key,title:'Sports desk takes the day off',lede:'No working sets appeared in this log. The staff are looking into a crossword instead.',caption:'The presses are standing by.',quote:'“Is it lunch?”',weather:'Quiet',ad:'A pencil sharpener. Ours has gone missing in the off-season.'};
    const facts=count(lead.sets,'working set')+(lead.reps?' and '+count(lead.reps,'rep'):'');
    const lede='The '+lead.name.toLowerCase()+' desk reports '+facts+'. '+copy[key][i];
    const witness={
      legs:['Every step was premeditated.','We’ll be taking this sitting down.','The elevator carried the whole campaign.'],
      bench:['I did all the heavy lying.','I saw the whole thing from below.','I’m available for a sit-down.'],
      arms:['Pardon my French press.','We have a right to bear arms.','We’ll circle back on the cuffs.'],
      hinge:['The floor knows what it did.','That’s a matter of some gravity.','I was framed by a squat rack.'],
      core:['I’m just here for the deposit.','Please don’t make me laugh.','We’re holding our position.'],
      pull:['The plot thickens. So does the back.','We’re still waiting on a spotter.','I refuse to get roped into this.'],
      shoulders:['We have a pressing concern.','It’s a lot to shoulder.','I’ve seen things up there.'],
      cardio:['I’d like to expense a taxi.','Are we there yet?','Check the footprints.'],
      general:['I’ve heard three versions of this.','Please quote me in full.','No further repetitions.']
    };
    const quote='“'+witness[key][i]+'”';
    const caption=t.meters?Math.round(t.meters).toLocaleString('en-US')+' metres on the books. Our correspondent travelled by desk chair.':
      t.reps?count(t.reps,'rep')+' in the full session. '+['Our source spoke on condition of anonymity. We printed his picture.','Our source arrived incognito. Nobody recognized him, except the rack.','Witness denies being the same plate in a hat.'][i]:
      t.sec?count(Math.round(t.sec),'timed second')+' recorded. Our correspondent counted every one.':'Our correspondent waits for a number to put in the paper.';
    const weather=t.active.length>=4?'Scattered sets':lead.sets>=6?'Heavy coverage':t.sec?'Passing time':'Light drama';
    const ad=t.warmups?'FOUND · '+count(t.warmups,'warm-up set')+' on the cutting-room floor. Collect at reception with proof of sweat.':
      t.active.length>1?'WANTED · Referee for a dispute between '+t.active[0].name.toLowerCase()+' and '+t.active[1].name.toLowerCase()+' over front-page billing.':
      t.sec?'FOR SALE · Stopwatch. Used for '+count(Math.round(t.sec),'second')+'. Owner says time has stopped meaning anything.':
      'WANTED · A second department. Our '+lead.name.toLowerCase()+' desk took the whole assignment.';
    return {...t,key,title:coverage[key][i],lede,quote,caption,weather,ad};
  }
  return {compile,tally,edition,names};
})();
if(typeof module!=='undefined')module.exports=Dispatch;
