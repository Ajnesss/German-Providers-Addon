// AniWorld/SerienStream season walk with IMDb's numbering as a hint
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',STATE_DIR:fs.mkdtempSync('/tmp/w-')});
let site={};   // link -> season counts
globalThis.fetch=async u=>{u=String(u);const m=u.match(/(\/anime\/stream\/[a-z]+|\/serie\/[a-z]+)\/staffel-(\d+)$/);if(m&&site[m[1]]){const n=site[m[1]][Number(m[2])-1]||0;let h='<html><a href="/logout">Abmelden</a>';for(let e=1;e<=n;e++)h+=`<a href="${m[1]}/staffel-${m[2]}/episode-${e}">x</a>`;return new Response(h+' '.repeat(3000))}return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);const aw=A._providers().find(p=>p.id==='aniworld').mod;const split=aw.__splitSeasonPath;
ok(typeof split==='function','AniWorld plugin has the patched walk');
const run=(hint,s,e)=>globalThis.__gpaNumbering.run(hint,()=>split('https://aniworld.to','/anime/stream/'+Object.keys(site)[0].split('/').pop(),s,e));
(async()=>{
 site={'/anime/stream/ygo':[49,48,47,40,40]};
 let r=await run({season:4,episode:10,imdbCounts:[49,49,47,41,40]},1,155);ok(r==='/anime/stream/ygo/staffel-4/episode-10','Yu-Gi-Oh!: IMDb has one stray extra episode, seasons line up -> site S4E10 (not position 155 = S4E11): '+r);
 site={'/anime/stream/ds':[26,18,11,8]};
 r=await run({season:3,episode:1,imdbCounts:[26,7,11,11,8]},1,34);ok(r==='/anime/stream/ds/staffel-2/episode-8','Demon Slayer: seasons split differently (18 vs 7) -> position 34 = site S2E8: '+r);
 site={'/anime/stream/op':[61,16,14]};
 r=await run({season:5,episode:3,imdbCounts:[8,22,17,13,9]},1,63);ok(r==='/anime/stream/op/staffel-2/episode-2','One Piece-like: -> position 63 = site S2E2: '+r);
 site={'/anime/stream/dbz':[39,35,33]};
 r=await run({season:3,episode:5,imdbCounts:[39,35,33]},1,79);ok(r==='/anime/stream/dbz/staffel-3/episode-5','identical split -> S3E5 either way: '+r);
 r=await split('https://aniworld.to','/anime/stream/dbz',1,79);ok(r==='/anime/stream/dbz/staffel-3/episode-5','no hint (not an anime request): the plugin\'s own walk unchanged: '+r);
 const sto=A._providers().find(p=>p.id==='serienstream').mod;ok(typeof sto.__splitSeasonPath==='function','SerienStream plugin has the same walk');
 process.exit()})();
