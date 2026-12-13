// Plex source: strict id match, no DRM, German audio only; token added only on the server, never in links
const path=require('path'),fs=require('fs'),crypto=require('crypto');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const STATE=fs.mkdtempSync('/tmp/ps-');fs.writeFileSync(path.join(STATE,'plex.json'),JSON.stringify({clientId:'gpa-x',token:'SECRET-TOKEN',linkedAt:Date.now()}));
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',SOFT_MS:'0',STATE_DIR:STATE,STREAM_SECRET:'s',VIEWER_COUNTRY:'DE'});   // Plex only for a viewer in Germany (geo.js, 13 Dec 2026)
const rf=fetch;const upstream=[];
const meta=(id,guids,media)=>({MediaContainer:{Metadata:[{ratingKey:id,title:'Leon muss sterben',year:2017,Guid:guids,Media:media}]}});
const hlsDe=[{protocol:'dash',drm:true,Part:[{key:'/library/parts/x-dash.mpd'}]},{protocol:'hls',drm:false,height:1080,Part:[{key:'/library/parts/good-hls.m3u8',Stream:[{streamType:1},{streamType:2,languageCode:'de',language:'German'}]}]}];
const routes={
 'movie/440831':{title:'Leon muss sterben',release_date:'2017-01-19',imdb_id:'tt6427156'},
 'movie/999':{title:'Englischer Film',release_date:'2020-01-01',imdb_id:'tt0000999'},
 'movie/998':{title:'Geschützter Film',release_date:'2020-01-01',imdb_id:'tt0000998'},
 'movie/997':{title:'Leon muss sterben',release_date:'2017-01-01',imdb_id:'tt0000997'}};
globalThis.fetch=async(u,o={})=>{u=String(u);upstream.push([u,o.headers||{}]);
 if(u.includes('/find/'))return new Response(JSON.stringify({movie_results:[{id:Number(u.match(/tt0*(\d+)/)[1])===6427156?440831:Number(u.match(/tt0*(\d+)/)[1])}]}));
 const t=u.match(/themoviedb\.org\/3\/(movie\/\d+)/);if(t)return new Response(JSON.stringify(routes[t[1]]||{title:'X',genres:[]}));
 if(u.startsWith('https://discover.provider.plex.tv/library/search')){const q=decodeURIComponent(u.match(/query=([^&]+)/)[1]);const id={'Leon muss sterben':'L','Englischer Film':'E','Geschützter Film':'G'}[q];return new Response(JSON.stringify({MediaContainer:{SearchResults:[{id:'plex',SearchResult:id?[{Metadata:{ratingKey:id,type:'movie',year:q==='Leon muss sterben'?2017:2020,playableKey:'provider://tv.plex.provider.vod/library/metadata/'+id}}]:[]}]}}))}
 if(u==='https://vod.provider.plex.tv/library/metadata/L')return new Response(JSON.stringify(meta('L',[{id:'imdb://tt6427156'}],hlsDe)));
 if(u==='https://vod.provider.plex.tv/library/metadata/E')return new Response(JSON.stringify(meta('E',[{id:'imdb://tt0000999'}],[{protocol:'hls',drm:false,height:720,Part:[{key:'/library/parts/en.m3u8',Stream:[{streamType:2,languageCode:'en',language:'English'}]}]}])));
 if(u==='https://vod.provider.plex.tv/library/metadata/G')return new Response(JSON.stringify(meta('G',[{id:'imdb://tt0000998'}],[{protocol:'dash',drm:true,Part:[{key:'/x.mpd',Stream:[{streamType:2,languageCode:'de'}]}]}])));
 if(u.startsWith('https://vod.provider.plex.tv/library/parts/good-hls.m3u8'))return new Response('#EXTM3U\n#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="s",NAME="English",LANGUAGE="en",URI="/library/parts/x/subtitles.m3u8"\n#EXT-X-MEDIA:TYPE=AUDIO,URI="https://vod-content.example/s/a1.m3u8",GROUP-ID="a",LANGUAGE="de",NAME="de0"\n#EXT-X-MEDIA:TYPE=AUDIO,URI="https://vod-content.example/s/a2.m3u8",GROUP-ID="a",LANGUAGE="de",NAME="de1"\n#EXT-X-STREAM-INF:BANDWIDTH=1000,AUDIO="a",SUBTITLES="s"\nhttps://vod-content.example/s/low.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=4000,AUDIO="a",SUBTITLES="s"\nhttps://vod-content.example/s/v.m3u8\n',{headers:{'content-type':'application/x-mpegURL'}});
 if(u.startsWith('https://vod-content.example/'))return new Response('#EXTM3U\n#EXTINF:6,\nseg1.ts\n',{headers:{'content-type':'application/x-mpegURL'}});
 return new Response('',{status:404})};
const A=require(D+'/server.js');A.loadFrom(D);for(const p of A._providers())if(p.id!=='plex')p.mod={getStreams:async()=>[]};
A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;A._setBase(b);
 let d=await (await rf(`${b}/stream/movie/tt6427156.json`)).json();ok(d.streams.length===1&&d.streams[0].url.startsWith(b+'/p/'),'free German film found, played through the Frankfurt server: '+d.streams.length);
 const link=d.streams[0]&&d.streams[0].url||'';const job=Buffer.from(link.split('/')[4]||'','base64url').toString();
 ok(!link.includes('SECRET')&&!job.includes('SECRET'),'the token is not in the link handed to the player');
 upstream.length=0;const pl=await (await rf(link)).text();const req=upstream.find(([u])=>u.includes('good-hls.m3u8'));
ok(req&&!upstream.some(([u])=>u.includes('dash.mpd')),'the unprotected HLS file is used, not the DRM DASH one');
 ok(req&&req[1]['X-Plex-Token']==='SECRET-TOKEN','the server adds the token when it fetches Plex\'s playlist');
 ok((pl.match(/#EXT-X-STREAM-INF/g)||[]).length===1&&(pl.match(/TYPE=AUDIO/g)||[]).length===1&&!/SUBTITLES/.test(pl)&&/BANDWIDTH=4000/.test(pl),'player gets one (best) quality and one German audio track: faster start');
 ok(!pl.includes('SECRET'),'the playlist sent on to the player does not contain the token');
 const seg=upstream.find(([u])=>u.startsWith('https://vod-content'));ok(!seg||!seg[1]['X-Plex-Token'],'the token is never sent to the video servers');
 d=await (await rf(`${b}/stream/movie/tt0000999.json`)).json();ok(d.streams.length===0,'film with English audio only: left out');
 d=await (await rf(`${b}/stream/movie/tt0000998.json`)).json();ok(d.streams.length===0,'copy-protected film: left out');
 d=await (await rf(`${b}/stream/movie/tt0000997.json`)).json();ok(d.streams.length===0,'same title on Plex but a different IMDb id: no match');
 process.exit()});
