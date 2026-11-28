// plugin updates are taken site by site: a site whose new version finds nothing keeps its old one, also after a restart
const path=require('path'),fs=require('fs'),http=require('http');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const files=JSON.parse(fs.readFileSync(D+'/manifest.json','utf8'));
const up=http.createServer((q,r)=>{const f=q.url.replace(/^\//,'');if(f==='manifest.json')return r.end(JSON.stringify(Object.assign({},files,{version:'9.9.9'})));const p=path.join(D,f.replace(/^providers\//,''));if(fs.existsSync(p))return r.end(fs.readFileSync(p));r.statusCode=404;r.end()});
up.listen(0,async()=>{
 const cacheDir=fs.mkdtempSync(path.join(D,'.test-cache-'));
 Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',PREFETCH:'0',VERIFY:'0',STATE_DIR:fs.mkdtempSync('/tmp/up-'),UPDATE_URL:'http://127.0.0.1:'+up.address().port+'/',DATA_DIR:cacheDir});
 const rf=fetch;globalThis.fetch=async(u,o)=>{u=String(u);if(u.startsWith('http://127.0.0.1'))return rf(u,o);return new Response('',{status:404})};
 const A=require(D+'/server.js');A.loadFrom(D);
 // before: megakino and huhuto find streams; afterwards the real (offline) code finds nothing anywhere
 const oldMods={};for(const p of A._providers()){if(['megakino','huhuto'].includes(p.id)){oldMods[p.id]=p.mod={getStreams:async()=>[{name:'x',url:'https://x/1.m3u8'}],marker:'old-'+p.id}}}
 await A._update();
 const after=A._providers();
 ok(after.find(p=>p.id==='megakino').mod.marker==='old-megakino'&&after.find(p=>p.id==='huhuto').mod.marker==='old-huhuto','sites whose new version found nothing keep their previous version');
 ok(after.find(p=>p.id==='filmpalast').mod.marker===undefined,'the other sites take the update');
 const kept=JSON.parse(fs.readFileSync(path.join(cacheDir,'kept-old.json'),'utf8'));ok(kept.includes('megakino')&&kept.includes('huhuto'),'remembered for restarts: '+kept.join(','));
 fs.rmSync(cacheDir,{recursive:true,force:true});up.close();process.exit()});
