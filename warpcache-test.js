// a lookup made while WARP isn't up (first minutes after a restart) is kept 10 minutes, not a day
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',PREFETCH:'0',VERIFY:'0',SOFT_MS:'0',STATE_DIR:fs.mkdtempSync('/tmp/wc-')});delete process.env.WARP;
globalThis.fetch=async u=>{u=String(u);if(u.includes('/find/'))return new Response(JSON.stringify({movie_results:[{id:1}]}));if(u.includes('themoviedb'))return new Response(JSON.stringify({title:'X',genres:[]}));return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);for(const p of A._providers())p.mod={getStreams:async()=>p.id==='huhuto'?[{name:'Huhu · Deutsch · voe.sx',url:'https://x.example/a.m3u8'}]:[]};
(async()=>{await A.getStreams('movie','tt0000002');const e=A._cache.get('movie:tt0000002');ok(e&&e.ttl<=10*60000,'WARP not up during the lookup -> answer kept '+(e&&e.ttl/60000)+' min');
 process.env.WARP='0';await A.getStreams('movie','tt0000003');const f=A._cache.get('movie:tt0000003');ok(f&&f.ttl>60*60000,'WARP switched off on purpose -> normal cache time ('+(f&&f.ttl/60000)+' min)');process.exit()})();
