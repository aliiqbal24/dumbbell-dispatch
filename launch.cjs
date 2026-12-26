'use strict';
/** One-off private test launch. No configuration is written to disk. */
const {createInterface}=require('node:readline/promises');
const {Writable}=require('node:stream');
const {createApp}=require('./server.cjs');
async function start(){
  if(!process.stdin.isTTY)throw Error('An interactive terminal is required. For hosting, configure environment variables and run node server.cjs.');
  let hidden=false;
  const sink=new Writable({write(chunk,encoding,next){if(!hidden) process.stdout.write(chunk);next();}});
  const prompt=createInterface({input:process.stdin,output:sink,terminal:true});
  prompt.on('SIGINT',()=>{prompt.close();process.exit(1);});
  const config={PUBLIC_ORIGIN:'http://127.0.0.1:47136',HOSTING_NOTICE:'Local test on this computer. No external hosting provider is used by this server.'};
  console.log('The Dumbbell Dispatch • Private local test\n');
  console.log('Use this exact callback if Hevy accepts loopback redirects.\n'+config.PUBLIC_ORIGIN+'/oauth/callback\n');
  console.log('The app needs only read-workout. Use your registered OAuth client. No personal API keys.');
  try {
    for (const [key,label] of [['OPERATOR_NAME','Operator name'],['CONTACT_EMAIL','Public contact email'],['HEVY_ID','OAuth client ID'],['HEVY_SECRET','OAuth client secret (hidden)']]) {
      process.stdout.write(label+' > ');
      hidden=key==='HEVY_SECRET';
      config[key]=(await prompt.question('')).trim();
      if(hidden)process.stdout.write('\n');
      if(!config[key])throw Error('All fields are needed. Nothing saved.');
    }
  } finally {prompt.close();}
  const server=createApp(config);
  server.on('error',()=>{console.error('Could not start local test. Check availability of port 47136.');process.exitCode=1;});
  server.listen(47136,'127.0.0.1',()=>console.log('Open '+config.PUBLIC_ORIGIN+'/privacy and review your details. Use Ctrl+C to stop.'));
}
start().catch(e=>{console.error(e.message);process.exitCode=1;});
