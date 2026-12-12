// s.to play links that point back to s.to are followed once, never round and round; the traffic record survives a restart
const path=require('path'),fs=require('fs'),os=require('os');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stl-'));process.env.STATE_DIR=dir;
const sent=[];let mode='loop';
const A=require(D+'/sto-access.js');
const nativeFetch=async(u)=>{u=String(u);sent.push(u);
 if(mode==='loop')return new Response('',{status:302,headers:{location:'https://serienstream.to/r?t=eyJpdiI6IkxPT1BMT09Q'}});
 if(u.includes('step2'))return new Response('',{status:302,headers:{location:'https://voe.sx/e/twostep'}});
 return new Response('',{status:302,headers:{location:'https://serienstream.to/r?t=eyJpdiI6IlNURVAy&step2=1'}})};
const smartFetch=async(u,o)=>/serienstream\.to/.test(String(u))?A.fetch(u,o):Object.defineProperty(new Response('video page'),'url',{value:String(u)});
A.init({nativeFetch,smartFetch,trace(){},plainHeaders:h=>Object.assign({},h||{}),session:{forHost:()=>'c',update(){}}});
(async()=>{
 await A.fetch('https://serienstream.to/r?t=eyJpdiI6IkFBQUFBQUFB',{}).catch(()=>{});
 ok(sent.length===2,'a play link that keeps pointing back to s.to: '+sent.length+' requests (was up to 8), then stopped');
 ok(A.status().answeredWithoutAsking.loopsStopped===1,'counted on /sto/status as a stopped loop');
 sent.length=0;mode='twostep';
 const r=await A.fetch('https://serienstream.to/r?t=eyJpdiI6IkJCQkJCQkJC',{});
 ok(r.url==='https://voe.sx/e/twostep'&&sent.length===2,'a genuine two-step redirect still reaches the video host ('+r.url+')');
 const before=A.status().traffic.perHourOldestFirst[23];
 A._save();
 // a fresh server process reading the same state
 const { execFileSync } = require('child_process');
 const out=execFileSync(process.execPath,['-e',`const A=require(${JSON.stringify(D+'/sto-access.js')});A.init({nativeFetch:async()=>new Response(''),smartFetch:async()=>new Response(''),trace(){},plainHeaders:h=>h||{},session:{forHost:()=>'',update(){}}});console.log(JSON.stringify(A.status().traffic));process.exit()`],{env:Object.assign({},process.env,{STATE_DIR:dir})}).toString();
 const t=JSON.parse(out);
 ok(before>=4&&t.perHourOldestFirst[23]===before&&t.lastPlayAnswers.length>=3,'the traffic record survives a restart ('+before+' requests this hour, '+t.lastPlayAnswers.length+' play answers)');
 process.exit();
})();
