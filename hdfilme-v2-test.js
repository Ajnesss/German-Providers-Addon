// HDFilme's video source moved from meinecloud.click to devideosrc.co (1.26.6): films and series episodes by IMDb id
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',AUTO_UPDATE:'0',STATE_DIR:fs.mkdtempSync('/tmp/hdf2-')});
const hostPage=v=>`<html><script>var _0x1 = '${Buffer.from(v.split('').reverse().join('')).toString('hex')}';</script></html>`;
const asked=[],posted=[];
const rf=fetch;
globalThis.fetch=async(u,o)=>{u=String(u);
 if(/^http:\/\/127\.0\.0\.1/.test(u))return rf(u,o);
 if(u.includes('/find/'))return new Response(JSON.stringify({movie_results:[{id:27205}],tv_results:[{id:1399}]}));
 if(u.includes('themoviedb')&&u.includes('/movie/'))return new Response(JSON.stringify({title:'Inception',release_date:'2010-07-15',imdb_id:'tt1375666'}));
 if(u.includes('themoviedb')&&u.includes('/tv/'))return new Response(JSON.stringify({name:'Game of Thrones',first_air_date:'2011-04-17',external_ids:{imdb_id:'tt0944947'},seasons:[{season_number:1,episode_count:10}]}));
 if(u.includes('meinecloud.click')){asked.push(u);return new Response('<h1>404 Not Found</h1>',{status:404})}
 const m=u.match(/^https:\/\/devideosrc\.co(\/.*)$/);
 if(m){asked.push(m[1]);
  const pm=m[1].match(/^\/custom\/(movie|serial)\/(tt\d+)(?:\/(\d+)\/(\d+))?$/);
  if(pm)return new Response(`<main class="player-shell custom-player" data-type="${pm[1]==='movie'?'movie':'tv'}" data-id="${pm[2]}" data-season="${pm[3]||1}" data-episode="${pm[4]||1}" data-mode="custom" data-resolve-endpoint="/api/resolve" data-resolve-token="TOKEN-${pm[2]}"></main>`);
  if(m[1]==='/api/resolve'){const b=JSON.parse(o.body);posted.push(b);const key=b.type==='tv'?`${b.id}-${b.season}-${b.episode}`:b.id;
   return new Response(JSON.stringify({ok:true,type:b.type,id:b.id,sources:[{name:'x',url:'https://somehost.example/e/'+key.replace(/-/g,'_'),kind:'embed'},{name:'doodstream.com',url:'https://doodstream.com/e/zzz',kind:'embed'}]}))}
  return new Response('',{status:404})}
 const h=u.match(/^https:\/\/somehost\.example\/e\/(\w+)/);if(h)return new Response(hostPage('https://cdn.example/'+h[1]+'.m3u8'));
 return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);const p=A._providers().find(x=>x.id==='hdfilme');
ok(p&&p.mod.__gpaHdfilmeV2===true,'the new source went into the HDFilme plugin');
ok(p&&p.types.includes('movie')&&p.types.includes('tv'),'HDFilme now answers films and series: '+(p&&p.types));
(async()=>{
 let s=await p.mod.getStreams('27205','movie');
 ok(asked.includes('/custom/movie/tt1375666')&&!asked.some(x=>x.includes('meinecloud')),'film: opens devideosrc.co/custom/movie/<IMDb id>, no longer meinecloud.click');
 ok(posted[0]&&posted[0].token==='TOKEN-tt1375666'&&posted[0].type==='movie'&&posted[0].mode==='custom','sends the page\'s signed token to /api/resolve: '+JSON.stringify(posted[0]));
 ok(s.length===1&&s[0].url==='https://cdn.example/tt1375666.m3u8'&&/Deutsch/.test(s[0].title),'the film\'s German stream (DoodStream left out as before): '+JSON.stringify(s.map(x=>x.url)));
 s=await p.mod.getStreams('1399','tv',1,3);
 ok(asked.includes('/custom/serial/tt0944947/1/3')&&posted[1]&&posted[1].type==='tv'&&posted[1].season==='1'&&posted[1].episode==='3','series: opens the exact episode (custom/serial/<IMDb id>/1/3)');
 ok(s.length===1&&s[0].url==='https://cdn.example/tt0944947_1_3.m3u8','the episode\'s stream: '+JSON.stringify(s.map(x=>x.url)));
 process.exit(process.exitCode||0);
})();
