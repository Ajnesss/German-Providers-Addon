// anime numbering: one plan for stream requests and debug jobs; unsure -> anime sites not asked
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',SOFT_MS:'0',STATE_DIR:fs.mkdtempSync('/tmp/g-'),ADMIN_HASH:require('crypto').createHash('sha256').update('pw').digest('hex')});
const imdbSplit=[8,22,17];const vids=[];imdbSplit.forEach((n,i)=>{for(let e=1;e<=n;e++)vids.push({season:i+1,episode:e})});
const shows={10:{genres:[{id:16}],original_language:'ja',seasons:[{season_number:1,episode_count:30},{season_number:2,episode_count:40}]}};
let cinemetaDown=false;const rf=fetch;
globalThis.fetch=async(u,o)=>{u=String(u);if(u.includes('/find/'))return new Response(JSON.stringify({tv_results:[{id:10}]}));
 if(u.includes('cinemeta')){if(cinemetaDown)return new Response('x',{status:503});return new Response(JSON.stringify({meta:{videos:vids}}))}
 const m=u.match(/\/tv\/(\d+)\?/);if(m)return new Response(JSON.stringify(Object.assign({name:'X'},shows[m[1]])));return rf(u,o)};
const A=require(D+'/server.js');A.loadFrom(D);const got={};
for(const p of A._providers())p.mod={getStreams:async(t,ty,s,e)=>{got[p.id]=[s,e];return []}};
A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;
 const ask=async id=>{for(const k in got)delete got[k];await (await rf(`${b}/stream/series/${id}.json`)).json();return {aw:got.aniworld,sto:got.serienstream,huhu:got.huhuto,other:got.moflix}};
 let r=await ask('tt9:2:1');ok(String(r.aw)==='1,9'&&String(r.huhu)==='1,9','IMDb S2E1 -> position 9 everywhere (TMDB S1 has 30): '+JSON.stringify(r));
 r=await ask('tt9:1:40');ok(String(r.aw)==='1,40'&&String(r.huhu)==='2,10','asked by position (1:40) -> AniWorld 1:40, Huhu TMDB S2E10: '+JSON.stringify(r));
 r=await ask('tt9:3:20');ok(String(r.aw)==='1,50'&&String(r.huhu)==='2,20','newest season, episode IMDb does not list yet -> counted on (50): '+JSON.stringify(r));
 r=await ask('tt9:2:30');ok(!r.aw&&!r.sto&&!r.huhu&&!r.other,'S2E30 but IMDb S2 has 22 and S3 exists -> no site asked (no guessing): '+JSON.stringify(r));
 cinemetaDown=true;r=await ask('tt8:3:2');ok(!r.aw&&!r.sto&&!r.huhu&&!r.other,'IMDb episode list unavailable, S3 -> anime sites not asked: '+JSON.stringify(r));
 r=await ask('tt9:1:3');ok(String(r.aw)==='1,3'&&String(r.huhu)==='1,3','IMDb list unavailable but season 1 -> asked as is: '+JSON.stringify(r));
 cinemetaDown=false;
 await new Promise(x=>setTimeout(x,50));
 const j=await (await rf(`${b}/debug/start/series/tt9:2:1/aniworld,huhuto?token=pw`)).json();let d;for(let i=0;i<40;i++){await new Promise(x=>setTimeout(x,100));d=await (await rf(b+j.result+'?token=pw')).json();if(d.done)break}
 ok(d.providers.aniworld.asked==='S1E9'&&d.providers.huhuto.asked==='S1E9'&&String(got.aniworld)==='1,9','debug job uses the same numbering: '+JSON.stringify({aw:d.providers.aniworld.asked,hu:d.providers.huhuto.asked,n:d.numbering}));
 process.exit()});
