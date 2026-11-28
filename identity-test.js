// right film? the length of the video against TMDB's running time; a site that answered with another film is left out
const path=require('path'),fs=require('fs'),http=require('http');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'1',SOFT_MS:'0',STATE_DIR:fs.mkdtempSync('/tmp/id-'),STREAM_SECRET:'s'});
{const J=require(D+'/identity.js').judge;
 ok(J('movie',102,118,[118]).v==='mismatch'&&J('movie',118,103,[102]).v==='mismatch','RoboCop (1987, 102 min) answered with the 2014 remake (118 min): mismatch');
 ok(J('movie',89,88,[118]).v==='ok'&&J('movie',118,88,[89]).v==='mismatch','Lion King 1994 file: right for 1994, wrong for 2019');
 ok(J('movie',117,134,[105]).v==='ok','longer cut with no same-titled film of that length: kept');
 ok(J('episode',23,22).v==='ok'&&J('episode',23,95).v==='mismatch'&&J('episode',45,90).v==='ok','episodes: a film instead of an episode is caught, a double episode is not');
 ok(J('movie',null,100).v==='unknown'&&J('movie',100,null).v==='unknown','nothing to compare: no verdict');}
const hls=min=>{let t='#EXTM3U\n#EXT-X-TARGETDURATION:10\n';for(let i=0;i<min*6;i++)t+='#EXTINF:10.0,\nseg'+i+'.ts\n';return t+'#EXT-X-ENDLIST\n'};
const vid=http.createServer((q,r)=>{const m=q.url.match(/\/(\d+)\.m3u8/);if(m){r.setHeader('content-type','application/vnd.apple.mpegurl');return r.end(hls(Number(m[1])))}
 if(q.url.startsWith('/mp4/')){ // tiny mp4: ftyp + moov/mvhd with duration minutes*60 at scale 1000
  const mins=Number(q.url.split('/')[2]);const ftyp=Buffer.alloc(16);ftyp.writeUInt32BE(16,0);ftyp.write('ftypisom',4,'latin1');
  const mv=Buffer.alloc(8+100);mv.writeUInt32BE(108,0);mv.write('mvhd',4,'latin1');mv[8]=0;mv.writeUInt32BE(1000,20);mv.writeUInt32BE(mins*60*1000,24);
  const moov=Buffer.concat([Buffer.from([0,0,0,116]),Buffer.from('moov','latin1'),mv]);const all=Buffer.concat([ftyp,moov,Buffer.alloc(1000)]);
  const rg=(q.headers.range||'').match(/bytes=(\d+)-(\d+)/);const a=rg?Number(rg[1]):0,b=rg?Math.min(Number(rg[2]),all.length-1):all.length-1;r.statusCode=rg?206:200;r.setHeader('content-range',`bytes ${a}-${b}/${all.length}`);r.setHeader('content-type','video/mp4');return r.end(all.subarray(a,b+1))}
 r.statusCode=200;r.end('x')});
vid.listen(0,()=>{const V='http://127.0.0.1:'+vid.address().port;
 const rf=fetch;globalThis.fetch=async(u,o)=>{u=String(u);
  if(u.includes('/find/'))return new Response(JSON.stringify({movie_results:[{id:Number(u.match(/tt0*(\d+)/)[1])}],tv_results:[{id:500}]}));
  const mv=u.match(/themoviedb\.org\/3\/movie\/(\d+)\?/);if(mv){const id=Number(mv[1]);return new Response(JSON.stringify({id,title:id===1||id===2?'The Lion King':id===3?'Ghostbusters':'Other',runtime:{1:118,2:89,3:117,4:105}[id]||100,release_date:'2019-01-01',genres:[]}))}
  if(u.includes('/search/movie'))return new Response(JSON.stringify({results:u.includes('Lion')?[{id:1,title:'The Lion King'},{id:2,title:'The Lion King'}]:u.includes('Ghost')?[{id:3,title:'Ghostbusters'},{id:4,title:'Ghostbusters'}]:[]}));
  if(u.includes('themoviedb'))return new Response(JSON.stringify({name:'X',genres:[]}));
  return rf(u,o)};
 const A=require(D+'/server.js');A.loadFrom(D);
 const plan={};for(const p of A._providers())p.mod={getStreams:async(t)=>(plan[t]||{})[p.id]||[]};
 const st=(name,u)=>({name:name+' · Deutsch · voe.sx',url:u,quality:'1080p'});
 plan['1']={huhuto:[st('Huhu',V+'/118.m3u8')],filmpalast:[st('Filmpalast',V+'/88.m3u8')],moflix:[st('Moflix',V+'/mp4/118')]};   // Lion King 2019: Filmpalast has 1994
 plan['3']={huhuto:[st('Huhu',V+'/134.m3u8')]};                                                                   // Ghostbusters 2016: extended cut
 A.server.listen(0,async()=>{const b='http://127.0.0.1:'+A.server.address().port;A._setBase(b);
  const prov=d=>d.streams.map(s=>(s.description||'').split('\n')[1]).join(',');
  let d=await (await rf(`${b}/stream/movie/tt0000001.json`)).json();ok(d.streams.length===3,'first answer: all three sites ('+d.streams.length+')');
  await new Promise(r=>setTimeout(r,8000));
  const h=await (await rf(`${b}/health`)).json();
  ok(h.identity.mismatches.some(x=>/movie:tt0000001\|filmpalast\|/.test(x)&&/88 min/.test(x)),'Filmpalast measured at 88 min for a 118-min film: marked as the wrong film: '+JSON.stringify(h.identity.mismatches));
  d=await (await rf(`${b}/stream/movie/tt0000001.json`)).json();ok(d.streams.length===2&&!/Filmpalast|filmpalast/i.test(JSON.stringify(d.streams.map(s=>s.name+s.description))),'next answer: Filmpalast left out, Huhu and Moflix stay ('+d.streams.length+')');
  ok(h.identity.stats.ok>=2,'Huhu (HLS 118 min) and Moflix (MP4 118 min) measured as right: '+JSON.stringify(h.identity.stats));
  d=await (await rf(`${b}/stream/movie/tt0000003.json`)).json();await new Promise(r=>setTimeout(r,8000));
  const h2=await (await rf(`${b}/health`)).json();d=await (await rf(`${b}/stream/movie/tt0000003.json`)).json();
  ok(d.streams.length===1&&!h2.identity.mismatches.some(x=>/tt0000003/.test(x)),'134-min cut of a 117-min film (the other film with that title is 105): kept as a longer cut');
  process.exit()});
});
