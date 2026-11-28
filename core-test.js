// core behaviour: stream health ordering/hiding, provider isolation, German-only filter, relay links survive restart
const realFetch=fetch;
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',SOFT_MS:'0',TIMEOUT_MS:'4000',STATE_DIR:fs.mkdtempSync('/tmp/core-'),PUBLIC_URL:'http://127.0.0.1:1'});
// ---- health (unit) ----
const H=require(D+'/health.js');H._reset();const realNow=Date.now;let now=realNow();Date.now=()=>now;
const L=['a','b','c'];const key=x=>'k|'+x;
H.fail(key('b'));ok(H.apply(L,key).join()==='a,c,b','one failed check: listed last, not hidden');
now+=2*60000;H.fail(key('b'));ok(H.state(key('b'))!=='hidden','second failure within 5 minutes counts as the same incident: not hidden');
now+=11*60000;H.fail(key('b'));ok(H.state(key('b'))==='hidden'&&H.apply(L,key).join()==='a,c','failures in two checks 10+ minutes apart: hidden');
now+=61*60000;ok(H.state(key('b'))!=='hidden','hidden for 1 hour only, then shown again');
H.ok(key('b'));ok(H.state(key('b'))==='ok','starts again -> back to working');
H.fail(key('c'));now+=11*60000;H.fail(key('c'));ok(H.apply(['c'],key).join()==='c','never hides the only stream left');
Date.now=realNow;
// ---- isolation + German-only, through the real /stream path ----
globalThis.fetch=async(u,o)=>{u=String(u);if(u.includes('/find/'))return new Response(JSON.stringify({movie_results:[{id:1}],tv_results:[]}));if(u.includes('themoviedb'))return new Response(JSON.stringify({title:'X',release_date:'2020-01-01',genres:[]}));return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);
for(const p of A._providers())p.mod={getStreams:async()=>[]};
const set=(id,fn)=>{const p=A._providers().find(x=>x.id===id);if(p)p.mod={getStreams:fn}};
set('netzkino',()=>new Promise(()=>{}));                        // hangs forever
set('youtube',async()=>{throw new Error('boom')});               // throws
set('huhuto',async()=>[{name:'Huhu · Deutsch · voe.sx',title:'x',url:'https://cdn.example/de.m3u8',quality:'1080p'},{name:'Huhu · Englisch · voe.sx',title:'x',url:'https://cdn.example/en.m3u8',quality:'1080p'}]);
set('moflix',async()=>[{name:'Moflix · Deutsch · vids.st',title:'x',url:'https://cdn.example/de.m3u8',quality:'1080p'}]);   // same file again
A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;const t=Date.now();
 const d=await (await realFetch(`${b}/stream/movie/tt0000001.json`)).json();
 ok(d.streams.length>=1&&Date.now()-t<6000,`hanging + failing providers don't block the rest: ${d.streams.length} stream(s) in ${Date.now()-t} ms`);
 const txt=JSON.stringify(d.streams);ok(!/en\.m3u8/.test(txt),'English-audio stream left out (German only)');
 ok(d.streams.length===1,'the same video file from two sites (Huhu + Moflix) is listed once: '+d.streams.length);
 process.exit()});
