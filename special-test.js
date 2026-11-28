// specials (season 0): found by title, never by number, never sliding into season 1
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',SOFT_MS:'0',STATE_DIR:fs.mkdtempSync('/tmp/sp-')});
const s0=['Since That Day (Recap)','Chibi Theatre 1','Chibi Theatre 2','Chibi Theatre 3','Chibi Theatre 4','Chibi Theatre 5',"Ilse's Notebook",'Chibi 6','Chibi 7','Chibi 8','Chibi 9','The Sudden Visitor','Distress','Attack on Titan Part I: Crimson Bow and Arrow','No Regrets (1)','Attack on Titan (Live Action Movie)','No Regrets (2)'];
const vids=[];s0.forEach((n,i)=>vids.push({season:0,episode:i+1,name:n}));for(let e=1;e<=25;e++)vids.push({season:1,episode:e,name:'Ep '+e});vids.push({season:0,episode:40,name:'Episode 40'});
const tmdbS0=[{episode_number:1,name:'No Regrets (Part 1)'},{episode_number:2,name:'No Regrets (Part 2)'},{episode_number:3,name:'Ilse\'s Notebook'}];
const AW=`<table><tr itemprop="episode"><td><a href="/anime/stream/aot/filme/film-1"> Film 1 Folge 01 - The Crimson Bow and Arrow[Movie]</a></td></tr>
<tr itemprop="episode"><td><a href="/anime/stream/aot/filme/film-7"><strong>Entscheidung ohne Reue, Teil 1</strong> - <span>No Regrets (1) [OVA]</span></a></td></tr>
<tr itemprop="episode"><td><a href="/anime/stream/aot/filme/film-8"><strong>Entscheidung ohne Reue, Teil 2</strong> - <span>No Regrets (2) [OVA]</span></a></td></tr>
<tr itemprop="episode"><td><a href="/anime/stream/aot/filme/film-11">Bedrängnis - Great need [OVA]</a></td></tr></table>`;
const STO=`<table><tr><th>#</th><th>Titel</th></tr><tr><td><a href="/serie/aot/staffel-0/episode-1">1</a></td><td><a href="/serie/aot/staffel-0/episode-1">Feuerroter Pfeil und Bogen Crimson Bow and Arrow [Movie]</a></td></tr></table>`;
const rf=fetch;globalThis.fetch=async u=>{u=String(u);if(u.includes('/find/'))return new Response(JSON.stringify({tv_results:[{id:1429}]}));
 if(u.includes('cinemeta'))return new Response(JSON.stringify({meta:{videos:vids}}));
 if(u.includes('/tv/1429/season/0'))return new Response(JSON.stringify({episodes:tmdbS0}));
 if(u.match(/\/tv\/1429\?/))return new Response(JSON.stringify({name:'AoT',genres:[{id:16}],original_language:'ja',seasons:[{season_number:1,episode_count:25}]}));
 return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);const got={};
const hooks=A._providers().filter(p=>['aniworld','serienstream'].includes(p.id)).map(p=>p.id+':'+p.mod.__gpaSpecialHook);
for(const p of A._providers())p.mod={__gpaSpecialHook:true,getStreams:async(t,ty,s,e)=>{got[p.id]={a:[s,e],hint:globalThis.__gpaNumbering.getStore()};return []}};
A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;const ask=async id=>{for(const k in got)delete got[k];await (await rf(`${b}/stream/series/${id}.json`)).json();return got};
 ok(hooks.join()==='aniworld:true,serienstream:true'||hooks.join()==='serienstream:true,aniworld:true','the special hook went into both plugins: '+hooks.join());
 let r=await ask('tt2560140:0:15');
 ok(r.aniworld&&String(r.aniworld.a)==='0,15'&&r.aniworld.hint&&r.aniworld.hint.special&&r.aniworld.hint.titles[0]==='No Regrets (1)','AniWorld/SerienStream get the special with its title "No Regrets (1)" to find it by');
 ok(r.huhuto&&String(r.huhuto.a)==='0,1','Huhu gets TMDB\'s number of the special with the same title (S0E1, not S0E15): '+JSON.stringify(r.huhuto&&r.huhuto.a));
 r=await ask('tt2560140:0:13');ok(!r.huhuto&&r.aniworld,'special with no same-titled TMDB special ("Distress"): Huhu and others not asked, AniWorld still searches by title');
 r=await ask('tt2560140:0:40');ok(Object.keys(r).length===0,'special without a real title ("Episode 40"): no site asked');
 r=await ask('tt2560140:1:14');ok(String(r.aniworld&&r.aniworld.a)==='1,14'&&String(r.huhuto&&r.huhuto.a)==='1,14','normal episode unchanged: '+JSON.stringify(r.aniworld&&r.aniworld.a));
 // the finder on the sites' own lists
 const find=(hint,html,link)=>globalThis.__gpaNumbering.run(hint,()=>globalThis.__gpaSpecial('https://site',link,async()=>html));
 ok(await find({special:true,titles:['No Regrets (1)']},AW,'/anime/stream/aot')==='/anime/stream/aot/filme/film-7','AniWorld: "No Regrets (1)" = its film 7 (not film 8 = part 2)');
 ok(await find({special:true,titles:['No Regrets (2)']},AW,'/anime/stream/aot')==='/anime/stream/aot/filme/film-8','AniWorld: "No Regrets (2)" = film 8');
 ok(await find({special:true,titles:['Distress']},AW,'/anime/stream/aot')===null,'AniWorld: "Distress" (listed as "Great need") not found -> nothing, no guessing');
 ok(await find({special:true,titles:['No Regrets (1)']},STO,'/serie/aot')===null,'SerienStream: special not in its list -> nothing (does not fall back to season 1)');
 ok(await find({special:true,titles:['Attack on Titan Part I: Crimson Bow and Arrow'],show:'Attack on Titan'},STO,'/serie/aot')==='/serie/aot/staffel-0/episode-1','SerienStream: film found in its season 0 by title');
 ok(await find(undefined,AW,'/anime/stream/aot')===null,'no title given: nothing');
 // the plugins: season 0 goes through the finder and never walks on into season 1
 const aw=A._providers&&require(D+'/server.js');
 const code=fs.readFileSync(D+'/aniworld.js','utf8');ok(code.includes('if (series) path = `${series.link}/staffel-${season}/episode-${episode}`;'),'AniWorld plugin still has the line the hook replaces');
 const code2=fs.readFileSync(D+'/serienstream.js','utf8');ok(code2.includes('let page = yield episodePage(`${series.link}/staffel-${season}/episode-${episode}`);'),'SerienStream plugin still has the line the hook replaces');
 for(const p of A._providers())if(p.id==='serienstream')p.mod.__gpaSpecialHook=false;r=await ask('tt2560140:0:17');ok(!r.serienstream&&r.aniworld,'a plugin without the hook (e.g. after an upstream update) is not asked for specials');
 process.exit()});
