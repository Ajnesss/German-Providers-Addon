// Geographical access (1.26.11): a viewer in the UK gets only what the services themselves offer in the UK; the
// Frankfurt server never stands in for the viewer's country
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',SOFT_MS:'0',STATE_DIR:fs.mkdtempSync('/tmp/geo-'),STREAM_SECRET:'s',YT_REGION:'GB'});
delete process.env.VIEWER_COUNTRY;
const rf=fetch;globalThis.fetch=async(u)=>{u=String(u);if(u.includes('/find/'))return new Response(JSON.stringify({movie_results:[{id:1}],tv_results:[]}));if(u.includes('themoviedb'))return new Response(JSON.stringify({title:'Alt Heidelberg',release_date:'1959-01-01',genres:[]}));return new Response('',{status:404})};
const geo=require(D+'/geo.js');
ok(geo.VIEWER==='GB','viewer country defaults to the UK (YT_REGION)');
const off=geo.disabled();
ok(['plex','wedotv','netzkino','plutotv','dmax','tele5','tlc','southpark'].every(x=>off.includes(x))&&!['ard','ardsoap','arte','mediathek','dailyme','youtube'].some(x=>off.includes(x)),
 'Germany-only services are off for a UK viewer; ARD, arte, Mediathek, dailyme and YouTube stay on: '+off.join(','));
ok(geo.ardBlocked({geoblocked:true},{})&&geo.ardBlocked({},{isGeoBlocked:true})&&!geo.ardBlocked({geoblocked:false},{isGeoBlocked:false}),'ARD: a video ARD marks as geoblocked is not offered, one available abroad is');
const arte=(code,inc,exc)=>geo.arteBlocked({restriction:{geoblocking:{code,inclusion:inc||[],exclusion:exc||[]}}});
ok(!arte('ALL')&&!arte('SAT')&&!arte('EUR_PLUS')&&arte('DE_FR')&&arte('EUR_DE_FR')&&!arte('DE_FR',['GB'])&&arte('ALL',[],['GB'])&&arte(undefined),
 'arte: only zones the UK belongs to (ALL, SAT, EUR_PLUS as arte lists them for a UK viewer); DE_FR and EUR_DE_FR are not offered');
const U=geo.urlGeoBlocked;
ok(U('https://ctv-videos.daserste.de/de/2026/11/27/DEGSM853257/x_1280x720.mp4')&&U('https://rodlzdf-a.akamaihd.net/de/zdf/26/01/x.mp4')&&U('https://rodlzdf-a.akamaihd.net/dach/zdf/x.mp4')
 &&U('https://odgeomdr-a.akamaihd.net/mp4dyn2/x.mp4')&&U('https://mediandr-a.akamaihd.net/progressive_geo/2026/x.mp4')&&U('https://wdrmedien-a.akamaihd.net/medp/ondemand/de/fsk0/x.mp4'),
 'Germany-only file addresses are recognised (Das Erste /de/, ZDF /de/ and /dach/, MDR geo host, NDR progressive_geo, WDR /de/)');
ok(!U('https://swr-pd.ard-mcdn.de/swr/video/film/2370110.avc-360.mp4')&&!U('https://rodlzdf-a.akamaihd.net/none/zdf/x.mp4')&&!U('https://wdrmedien-a.akamaihd.net/medp/ondemand/weltweit/fsk0/x.mp4')&&!U('https://apasfiis.sf.apa.at/ipad/cms-worldwide/x.mp4')&&!U('https://www.youtube.com/watch?v=x'),
 'worldwide files stay (SWR film that played live from the UK on 13 Dec 2026, ZDF /none/, WDR weltweit, ORF worldwide)');
const ardCode=fs.readFileSync(D+'/ard.js','utf8'),arteCode=fs.readFileSync(D+'/arte.js','utf8');
ok(geo.patch(ardCode).includes('__gpaArdGeoBlocked(player, embedded)')&&geo.patch(arteCode).includes('__gpaArteGeoBlocked(attrs)')&&geo.status().hooks.ard&&geo.status().hooks.arte,'the ARD and arte plugins get the check (and /monitor says so)');
const A=require(D+'/server.js');A.loadFrom(D);
const ids=A._providers().map(p=>p.id);
ok(!['plex','wedotv','netzkino','plutotv'].some(x=>ids.includes(x))&&['ard','mediathek','dailyme','youtube'].every(x=>ids.includes(x)),'server: the Germany-only services are not loaded, the others are: '+ids.join(','));
for(const p of A._providers())p.mod={getStreams:async()=>[]};
const set=(id,fn)=>{const p=A._providers().find(x=>x.id===id);if(p)p.mod={getStreams:fn}};
set('mediathek',async()=>[{name:'Das Erste · Deutsch · Das Erste Mediathek',title:'Der kleine Lord',url:'https://ctv-videos.daserste.de/de/2026/11/27/X/x_1280x720.mp4',quality:'720p'},
 {name:'SWR · Deutsch · SWR Mediathek',title:'Alt Heidelberg',url:'https://swr-pd.ard-mcdn.de/swr/video/film/2370110.avc-720.mp4',quality:'720p'}]);
set('dailyme',async()=>[{name:'dailyme · Deutsch · dailyme',title:'Western',url:'https://mini-cms.daygent.de/film/play/mrss_bronco_1001435.m3u8',quality:'auto'}]);
A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;A._setBase(b);
 const d=await (await rf(`${b}/stream/movie/tt0052551.json`)).json();const urls=(d.streams||[]).map(s=>s.url);
 ok(!urls.some(u=>/daserste\.de\/de\//.test(u)||u.includes('L2RlLz')),'a Germany-only Mediathek file is not offered at all (not even through the server)');
 ok(urls.includes('https://swr-pd.ard-mcdn.de/swr/video/film/2370110.avc-720.mp4'),'a worldwide Mediathek file is offered and plays straight from the broadcaster, not through Frankfurt');
 ok(urls.includes('https://mini-cms.daygent.de/film/play/mrss_bronco_1001435.m3u8'),'dailyme (plays from the UK) is offered straight, not through Frankfurt');
 const m=await (await rf(`${b}/monitor`)).json();
 ok(m.geo&&m.geo.viewerCountry==='GB'&&m.geo.relayForGeo===false&&m.geo.switchedOff.includes('plex'),'/monitor shows the geographical rules in force');
 process.exit(process.exitCode||0);});
