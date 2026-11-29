// /check and /debug/start run providers with the same numbering plan (1.21.x had a missing variable in /check)
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',STATE_DIR:fs.mkdtempSync('/tmp/c-'),ADMIN_HASH:require('crypto').createHash('sha256').update('pw').digest('hex')});
const rf=fetch;globalThis.fetch=async u=>{u=String(u);if(u.includes('/find/'))return new Response(JSON.stringify({tv_results:[{id:5}],movie_results:[{id:5}]}));if(u.includes('themoviedb'))return new Response(JSON.stringify({name:'X',genres:[]}));return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);for(const p of A._providers())p.mod={getStreams:async()=>[{name:p.id+' · Deutsch · x',url:'https://x.example/'+p.id+'.m3u8'}]};
A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;
 const r=await rf(`${b}/check/series/tt0944947:1:1?token=pw`);const j=await r.json();ok(Array.isArray(j.report||j)&&!JSON.stringify(j).includes('asked is not defined'),'/check works: '+JSON.stringify(j).slice(0,120));
 await rf(`${b}/stream/movie/tt0000005.json`);
 const m=await (await rf(`${b}/monitor`)).json();
 ok(m.version&&m.server&&m.server.memoryMB>0&&m.sites&&m.sites.huhuto&&m.sites.huhuto.lookups>=1&&m.streamHealth&&m.rightContent,'/monitor reports the server, every site and the checks: '+JSON.stringify({mem:m.server.memoryMB,huhu:m.sites.huhuto}));
 ok(!JSON.stringify(m).match(/token|password|github_pat/i),'/monitor shows no secrets');
 process.exit()});
