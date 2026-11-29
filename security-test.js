// admin-only pages (1.26.3): without the admin password nothing runs and no streaming site is contacted;
// with it they work as before; hourly limits; wrong-password lock-out; the addon's public pages stay public
const path=require('path'),fs=require('fs'),crypto=require('crypto');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',SOFT_MS:'0',AUTO_UPDATE:'0',STATE_DIR:fs.mkdtempSync('/tmp/sec-'),ADMIN_HASH:crypto.createHash('sha256').update('pw').digest('hex')});
const rf=fetch;let outbound=0;
globalThis.fetch=async(u,o)=>{u=String(u);if(/^http:\/\/127\.0\.0\.1/.test(u))return rf(u,o);outbound++;
 if(u.includes('/find/'))return new Response(JSON.stringify({tv_results:[{id:5}],movie_results:[{id:5}]}));
 if(u.includes('themoviedb'))return new Response(JSON.stringify({title:'X',name:'X',genres:[]}));return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);let calls=0;
for(const p of A._providers())p.mod={getStreams:async()=>{calls++;return [{name:p.id+' · Deutsch · x',url:'https://x.example/'+p.id+'.m3u8'}]}};
A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;
 const get=(u,ip)=>rf(b+u,{headers:{'X-Forwarded-For':ip||'10.0.0.1'}});
 const PROTECTED=['/check/movie/tt0133093','/check/series/tt0944947:1:1','/debug/start/movie/tt0133093','/scan/series/tt0944947','/audit/start',
  '/diag','/backup/test','/sto/inspect?path=/serie/suits/staffel-1/episode-4','/plex/try?url=https%3A%2F%2Fvod.provider.plex.tv%2Fx',
  '/debug/job/abc','/scan/job/abc','/audit/job/abc'];
 await new Promise(r=>setTimeout(r,300));const c0=calls,o0=outbound;const codes=[];
 for(const u of PROTECTED)codes.push((await get(u)).status);
 ok(codes.every(c=>c===403),'all '+PROTECTED.length+' admin pages refuse a request without the password: '+codes.join(','));
 const wrong=[];for(const u of PROTECTED.slice(0,6))wrong.push((await get(u+(u.includes('?')?'&':'?')+'token=wrong','10.0.0.2')).status);
 ok(wrong.every(c=>c===403),'a wrong password is refused too: '+wrong.join(','));
 await new Promise(r=>setTimeout(r,500));
 ok(calls===c0&&outbound===o0,'refused requests ran no site look-up and sent nothing out (look-ups '+(calls-c0)+', outgoing requests '+(outbound-o0)+')');
 let r=await get('/check/movie/tt0133093?token=pw');let j=await r.json();
 ok(r.status===200&&Array.isArray(j.report)&&j.report.length>5&&calls>c0,'with the password /check works as before: '+j.report.length+' sites asked');
 r=await get('/debug/start/movie/tt0133093?token=pw');j=await r.json();let d;
 for(let i=0;i<40;i++){await new Promise(x=>setTimeout(x,100));d=await (await get(j.result+'?token=pw')).json();if(d.done)break}
 ok(r.status===200&&d&&d.done,'with the password a debug job runs and its result can be read');
 r=await get('/audit/start?token=pw');ok(r.status===200&&(await r.json()).audit,'with the password the coverage audit starts');
 await get('/audit/start?token=pw');r=await get('/audit/start?token=pw');
 ok(r.status===429&&r.headers.get('retry-after'),'audit limited to 2 an hour (3rd: '+r.status+', retry after '+r.headers.get('retry-after')+' s)');
 let n=0;for(let i=0;i<70;i++){const s=(await get('/check/movie/tt0133093?token=pw')).status;if(s===200)n++;else break}
 ok(n===59,'/check limited to 60 an hour (accepted '+(n+1)+' in total, then 429)');
 const lock=[];for(let i=0;i<10;i++)lock.push((await get('/diag?token=guess'+i,'203.0.113.7')).status);
 r=await get('/diag?token=pw','203.0.113.7');
 ok(lock.every(c=>c===403)&&r.status===429,'10 wrong passwords lock that address out for 15 minutes, even with the right one next ('+r.status+')');
 r=await rf(b+'/diag?token=pw',{headers:{'X-Forwarded-For':'1.2.3.4, 203.0.113.7'}});
 ok(r.status===429,'a made-up address in front does not get round the lock-out ('+r.status+')');
 r=await get('/backup/test?token=pw','10.0.0.9');ok(r.status===200,'another address with the password is not affected by that lock-out');
 const pub=[];for(const u of ['/health','/monitor','/manifest.json','/deploy/status','/sto/status','/backup/status','/plex/status','/streams/health'])pub.push((await get(u)).status);
 ok(pub.every(c=>c===200),'public status pages and the manifest still open without a password: '+pub.join(','));
 const c1=calls;r=await get('/stream/movie/tt0000007.json');j=await r.json();
 ok(r.status===200&&j.streams.length>0&&calls>c1,'streaming in Nuvio needs no password and works: '+j.streams.length+' streams');
 A.server.close();process.exit(process.exitCode||0);
});
