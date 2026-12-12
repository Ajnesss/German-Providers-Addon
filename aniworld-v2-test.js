// AniWorld's new site (1.26.4): search page, new addresses, video-host buttons, specials as clickable rows
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',AUTO_UPDATE:'0',STATE_DIR:fs.mkdtempSync('/tmp/aw2-')});
// a video host page the plugin's generic reader understands (the address is stored reversed in hex)
const hostPage=v=>`<html><script>var _0x1 = '${Buffer.from(v.split('').reverse().join('')).toString('hex')}';</script></html>`;
const btn=(t,lang,host)=>`<li class="hb-host-li"><button type="button" class="link-box hb-item" data-link-id="1" data-play-url="/r?t=${t}" data-auto-embed="1" data-provider-name="${host}" data-language-label="x" data-language-id="${lang}">${host}</button></li>`;
const asked=[];
const pages={
 '/suche?term=Attack%20on%20Titan&tab=shows':`<a href="/anime/attack-on-titan" class="d-block show-cover"><img src="/x.jpg" alt="Attack on Titan"></a><a href="/anime/attack-on-titan-junior-high" class="d-block show-cover"><img alt="Attack on Titan: Junior High"></a>`,
 '/anime/attack-on-titan':'<html>imdb tt2560140 <a href="/anime/attack-on-titan/staffel-1">1</a></html>',
 '/anime/attack-on-titan-junior-high':'<html>imdb tt5000000</html>',
 '/anime/attack-on-titan/staffel-1/episode-3':`<ul>${btn('GERMANVOE','1','VOE')}${btn('SUBVOE','3','VOE')}${btn('ENGSUB','2','VOE')}</ul>`,
 '/anime/attack-on-titan/staffel-0':`<table><tr class="episode-row" onclick="window.location='/anime/attack-on-titan/staffel-0/episode-6'"><th>6</th><td><strong>Bedrängnis</strong><span>Distress [OVA]</span></td></tr>
<tr class="episode-row" onclick="window.location='/anime/attack-on-titan/staffel-0/episode-7'"><th>7</th><td><strong>Entscheidung ohne Reue, Teil 1</strong><span>No Regrets (1) [OVA]</span></td></tr>
<tr class="episode-row" onclick="window.location='/anime/attack-on-titan/staffel-0/episode-8'"><th>8</th><td><strong>Entscheidung ohne Reue, Teil 2</strong><span>No Regrets (2) [OVA]</span></td></tr></table>`,
 '/anime/attack-on-titan/staffel-0/episode-7':`<ul>${btn('SPECIAL7','1','VOE')}</ul>`,
};
const rf=fetch;
globalThis.fetch=async(u,o)=>{u=String(u);
 if(u.includes('themoviedb'))return new Response(JSON.stringify({name:'Attack on Titan',original_name:'進撃の巨人',first_air_date:'2013-04-07',external_ids:{imdb_id:'tt2560140'}}));
 const m=u.match(/^https:\/\/aniworld\.to(\/.*)$/);
 if(m){asked.push(m[1]);
  if(m[1]==='/ajax/search')return new Response(JSON.stringify({message:'The route ajax/search could not be found.'}),{status:404});
  const t=(m[1].match(/^\/r\?t=(\w+)/)||[])[1];
  if(t){const r=new Response(hostPage('x'));Object.defineProperty(r,'url',{value:'https://somehost.example/e/'+t});return r}
  if(pages[m[1]]!=null)return new Response(pages[m[1]]+' '.repeat(100));return new Response('',{status:404})}
 const h=u.match(/^https:\/\/somehost\.example\/e\/(\w+)/);if(h)return new Response(hostPage('https://cdn.example/'+h[1]+'.m3u8'));
 return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);const aw=A._providers().find(p=>p.id==='aniworld').mod;
ok(aw.__gpaAniworldV2===true,'the new-site reader went into the AniWorld plugin');
ok(aw.__gpaSpecialHook===true,'the specials hook is still in the AniWorld plugin');
(async()=>{
 let s=await aw.getStreams('1429','tv',1,3);
 ok(asked.includes('/suche?term=Attack%20on%20Titan&tab=shows')&&!asked.includes('/ajax/search'),'searches the new search page (not the removed /ajax/search)');
 ok(s.length===3&&s.some(x=>x.url==='https://cdn.example/GERMANVOE.m3u8'),'reads the video-host buttons and follows /r?t= to the host: '+s.length+' streams');
 ok(s[0]&&s[0].url==='https://cdn.example/GERMANVOE.m3u8'&&/Deutsch/.test(s[0].title),'German first, labelled German: '+(s[0]&&s[0].title));
 ok(s.some(x=>/dt\. UT/.test(x.title))&&s.some(x=>/engl\. UT/.test(x.title)),'subtitled versions keep their labels (the server leaves them out: German audio only)');
 ok(!asked.some(x=>x.startsWith('/anime/stream/')),'uses the new addresses (without /stream)');
 asked.length=0;
 s=await globalThis.__gpaNumbering.run({special:true,titles:['No Regrets (1)'],show:'Attack on Titan'},()=>aw.getStreams('1429','tv',0,15));
 ok(asked.includes('/anime/attack-on-titan/staffel-0/episode-7')&&!asked.some(x=>/staffel-1\/episode-15|episode-15/.test(x)),'special "No Regrets (1)" found by its title among clickable rows -> staffel-0/episode-7, never S0E15/S1E15');
 ok(s.length===1&&s[0].url==='https://cdn.example/SPECIAL7.m3u8','the special\'s stream: '+JSON.stringify(s.map(x=>x.url)));
 process.exit(process.exitCode||0);
})();
