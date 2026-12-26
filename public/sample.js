/* Fictional local examples in the workout response format. */
const EXAMPLE=Dispatch.compile([
  ['2026-12-24',['Front Squat',4,8],['Walking Lunge',3,10],['Calf Raise',3,12],['Plank',2,0,45]],
  ['2026-12-22',['Bench Press (Barbell)',4,6],['Dumbbell Chest Press',3,10],['Shoulder Press',3,8]],
  ['2026-12-20',['Bicep Curl',4,12],['Tricep Pushdown',3,10],['Chin-Up',3,7]],
  ['2026-12-18',['Plank',4,0,45],['Side Plank',2,0,30]],
  ['2026-12-16',['Run',1,0,1555,5000]],
  ['2026-12-14',['Deadlift',5,5],['Hip Thrust',3,12],['Barbell Row',4,12]]
].map(([date,...rows])=>({
  start_time:date+'T17:30:00Z',exercises:rows.map(([title,n,reps,duration_seconds,distance_meters],i)=>({
    title,sets:[...(i||duration_seconds?[]:[{type:'warmup',reps:8}]),...Array.from({length:n},()=>({type:'normal',reps,duration_seconds,distance_meters}))]
  }))
})));
