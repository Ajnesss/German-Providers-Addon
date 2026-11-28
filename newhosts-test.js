// vids.st and StreamOrigin readers, wired into the plugins' host lists
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',STATE_DIR:fs.mkdtempSync('/tmp/nh-')});
const A=require(D+'/server.js');A.loadFrom(D);
const pages={
 'https://vids.st/e/189395':'<title>Oppenheimer.2023.51.1080p.BluRay.mp4 - VIDS.ST</title><script>const url = "https:\\/\\/cdn.vids.st\\/video189395\\/Oppenheimer.2023.51.1080p.BluRay.mp4"; const poster = "x"; const isHls = false;</script>',
 'https://embedorigin.cc/app/v1/play/ail4ebjcem34?embed=1':JSON.stringify({hls:'https://o3.cdn.test/f/master.m3u8',mp4:''}),
 'https://o3.cdn.test/f/master.m3u8':'#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="German",LANGUAGE="deu",DEFAULT=YES,URI="a1.m3u8"\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="English",LANGUAGE="eng",DEFAULT=NO,URI="a2.m3u8"\n#EXT-X-STREAM-INF:BANDWIDTH=41815626,AUDIO="audio"\nvideo.m3u8\n',
 'https://embedorigin.cc/app/v1/play/engonly?embed=1':JSON.stringify({hls:'https://o3.cdn.test/g/master.m3u8'}),
 'https://o3.cdn.test/g/master.m3u8':'#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="English",LANGUAGE="eng",DEFAULT=YES,URI="a.m3u8"\n#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1280x720,AUDIO="a"\nv.m3u8\n'};
globalThis.fetch=async u=>{u=String(u);return pages[u]!=null?new Response(pages[u],{status:200}):new Response('nf',{status:404})};
(async()=>{
 const V=require(D+'/vidsst.js');let r=await V.extract('https://vids.st/e/189395');
 ok(r[0]&&r[0].url==='https://cdn.vids.st/video189395/Oppenheimer.2023.51.1080p.BluRay.mp4'&&r[0].quality==='1080p','vids.st page -> MP4 address, 1080p: '+JSON.stringify(r[0]&&r[0].url));
 const O=require(D+'/streamorigin.js');r=await O.extract('https://embedorigin.cc/e/ail4ebjcem34');
 ok(r[0]&&r[0].url.endsWith('/f/master.m3u8')&&r[0].audio==='deu+eng'&&r[0].quality==='1080p','StreamOrigin -> HLS with German+English audio: '+JSON.stringify(r[0]));
 r=await O.extract('https://embedorigin.cc/e/engonly');ok(r.length===0,'StreamOrigin file with English audio only -> left out');
 // wired into a plugin that has a host list (Moflix)
 const code=fs.readFileSync(D+'/moflix.js','utf8');ok(/var HOSTS = \[/m.test(code),'Moflix has a host list');
 const mof=A._providers().find(p=>p.id==='moflix');
 const re=mof&&mof.mod.__resolveEmbed;ok(typeof re==='function','Moflix exposes its host reader');
 if(re){const a=await re('https://vids.st/e/189395','https://moflix-stream.xyz/');const b=await re('https://embedorigin.cc/e/ail4ebjcem34','https://moflix-stream.xyz/');
  ok(a.length===1&&a[0].host==='vids.st'&&b.length===1&&b[0].host==='embedorigin.cc','Moflix now reads vids.st and StreamOrigin links: '+JSON.stringify([a.map(x=>x.url),b.map(x=>x.url)]));}
 process.exit();
})();
