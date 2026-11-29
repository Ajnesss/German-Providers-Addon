// backups to a (mock) private GitHub repository: encrypted upload, restore test, real restore after a "server loss"
const path=require('path'),fs=require('fs'),os=require('os'),http=require('http'),crypto=require('crypto'),{execFileSync}=require('child_process');
const D=path.resolve(process.argv[2]);const ok=(c,m)=>{require('fs').appendFileSync('/tmp/bk.log',(c?'PASS ':'FAIL ')+m+'\n');console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const repoFiles={};let puts=0;
const gh=http.createServer(async(q,r)=>{let b='';for await(const c of q)b+=c;const auth=q.headers.authorization==='Bearer ghp_TEST';
 const m=q.url.match(/^\/repos\/me\/backups\/contents\/(.+)$/);const blob=q.url.match(/^\/blobs\/(.+)$/);
 if(!auth){r.statusCode=401;return r.end('{"message":"Bad credentials"}')}
 if(blob){const f=repoFiles[decodeURIComponent(blob[1])];return r.end(f?Buffer.from(f.content,'base64'):'')}
 if(!m){r.statusCode=404;return r.end('{}')}
 const p=decodeURIComponent(m[1]);
 if(q.method==='GET'){const f=repoFiles[p];if(!f){r.statusCode=404;return r.end('{"message":"Not Found"}')}const big=Buffer.from(f.content,'base64').length>=900000;return r.end(JSON.stringify({sha:f.sha,size:Buffer.from(f.content,'base64').length,encoding:'base64',content:big?'':f.content,git_url:`http://127.0.0.1:${gh.address().port}/blobs/${encodeURIComponent(p)}`}))}
 if(q.method==='PUT'){const j=JSON.parse(b);if(repoFiles[p]&&j.sha!==repoFiles[p].sha){r.statusCode=409;return r.end('{"message":"sha mismatch"}')}puts++;repoFiles[p]={content:j.content,sha:crypto.randomBytes(8).toString('hex')};r.statusCode=repoFiles[p]?200:201;return r.end('{}')}
 r.statusCode=405;r.end('{}')});
gh.listen(0,async()=>{
 const API='http://127.0.0.1:'+gh.address().port;
 const A=fs.mkdtempSync(path.join(os.tmpdir(),'bk-a-'));
 // a server's memory
 const until=Date.now()+86400e3;
 fs.writeFileSync(path.join(A,'sto-state.json'),JSON.stringify({v:1,links:[['k1',{loc:'https://voe.sx/e/a',until}],['k2',{loc:'https://voe.sx/e/b',until}]],events:[{type:'check-started',at:new Date(Date.now()-7200e3).toISOString()},{type:'check-ended',at:new Date(Date.now()-3600e3).toISOString()}],lastGood:[['tv:1:1:1',{at:Date.now(),list:[{url:'x'}]}]]}));
 fs.writeFileSync(path.join(A,'health.json'),JSON.stringify({v:1,sources:[['series:tt1|huhuto|voe',{ok:1,fail:0,lastOk:Date.now(),firstFail:0,lastFail:0,hides:0,hiddenUntil:0}],['movie:tt2|moflix|vidara',{ok:2,fail:0,lastOk:Date.now(),firstFail:0,lastFail:0,hides:0,hiddenUntil:0}],['movie:tt3|kinoking|voe',{ok:0,fail:1,lastOk:0,firstFail:Date.now(),lastFail:Date.now(),hides:0,hiddenUntil:0}]]}));
 fs.writeFileSync(path.join(A,'notify-state.json'),JSON.stringify({topic:'abc',sent:[]}));
 fs.writeFileSync(path.join(A,'plex.json'),JSON.stringify({clientId:'gpa-x',token:'PLEXTOKEN',linkedAt:Date.now()}));
 fs.mkdirSync(path.join(A,'warp'));fs.writeFileSync(path.join(A,'warp','wgcf-account.toml'),'account');
 const env={...process.env,STATE_DIR:A,GITHUB_API:API,WARP:'0',TMDB_API_KEY:'k',PREFETCH:'0',VERIFY:'0',ADMIN_HASH:crypto.createHash('sha256').update('pw').digest('hex')};
 // 1. the running addon: set up through the page, backup made
 const child=require('child_process').spawn(process.execPath,['-e',`process.env.PORT=0;const A=require(${JSON.stringify(D+'/server.js')});A.loadFrom(${JSON.stringify(D)});A.server.listen(0,()=>console.log('PORT '+A.server.address().port))`],{env});
 child.stderr.on('data',d=>process.stdout.write('[child] '+d));const port=await new Promise(res=>child.stdout.on('data',d=>{const m=String(d).match(/PORT (\d+)/);if(m)res(Number(m[1]))}));
 const b='http://127.0.0.1:'+port;
 const post=body=>fetch(b+'/backup',{method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded'}}).then(r=>r.text());
 let t=await post('token=wrong&do=setup&repo=me/backups&ghtoken=ghp_TEST');ok(/Wrong admin password/.test(t),'setup needs the admin password');
 t=await post('token=pw&do=setup&repo=me/backups&ghtoken=ghp_TEST');const key=(t.match(/<code>([0-9a-f]{64})<\/code>/)||[])[1];
 ok(/Backup saved/.test(t)&&key,'setup: backup saved, backup key shown once');
 ok(repoFiles['backups/latest.bin']&&Object.keys(repoFiles).some(k=>/day-\d\.bin/.test(k)),'uploaded: latest + weekday copy: '+Object.keys(repoFiles).join(', '));
 const raw=Buffer.from(repoFiles['backups/latest.bin'].content,'base64');
 ok(!raw.includes('PLEXTOKEN')&&!raw.includes('voe.sx')&&!raw.includes('ghp_TEST')&&raw.subarray(0,5).toString()==='GPAB1','what GitHub stores is encrypted (no token, no links readable)');
 const st=await (await fetch(b+'/backup/status')).json();ok(st.setUp&&!JSON.stringify(st).includes('ghp_')&&!JSON.stringify(st).includes(key),'status page shows no token and no key');
 t=await post('token=pw&do=setup&repo=me/backups');ok(/Backup saved/.test(t)&&!/<code>/.test(t),'second backup keeps the same key and does not show it again');
 // 2. restore test, nothing changed
 const rt=await (await fetch(b+'/backup/test?token=pw')).json();
 ok(rt.ok&&rt.restored.health===3&&rt.restored.stoLinks===2&&rt.restored.stoEpisodes===1&&rt.restored.plexLinked===true,'restore test: backup decrypted, unpacked and loaded by the addon\'s own modules: '+JSON.stringify(rt.restored));
 ok(rt.live&&rt.live.health===rt.restored.health&&rt.live.plexLinked===rt.restored.plexLinked,'restored copy matches the running addon: live '+JSON.stringify(rt.live));
 ok(!fs.readdirSync(os.tmpdir()).some(n=>n.startsWith('gpa-restore-test-')),'restore test leaves no scratch files behind');
 child.kill('SIGTERM');await new Promise(r=>setTimeout(r,800));
 // 3. server lost: a fresh, empty memory folder; set up again and restore with the saved key
 const B=fs.mkdtempSync(path.join(os.tmpdir(),'bk-b-'));
 const env2={...env,STATE_DIR:B};
 const child2=require('child_process').spawn(process.execPath,['-e',`const A=require(${JSON.stringify(D+'/server.js')});A.loadFrom(${JSON.stringify(D)});A.server.listen(0,()=>console.log('PORT '+A.server.address().port))`],{env:env2});
 const port2=await new Promise(res=>child2.stdout.on('data',d=>{const m=String(d).match(/PORT (\d+)/);if(m)res(Number(m[1]))}));
 const b2='http://127.0.0.1:'+port2;const post2=body=>fetch(b2+'/backup',{method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded'}}).then(r=>r.text());
 // only repo + token on the new server (no backup made from the empty one: restore first)
 t=await post2('token=pw&do=restore&key='+key);ok(/repository and token/.test(t),'new server without repo/token: asks for them');
 t=await post2('token=pw&do=restore&repo=me/backups&ghtoken=ghp_TEST&key='+'0'.repeat(64));ok(/wrong backup key/.test(t)&&!JSON.parse(fs.readFileSync(path.join(B,'backup-config.json'),'utf8')).key,'wrong key: refused, nothing changed, no new key made (a daily backup could not overwrite yours with an empty one)');
 const exited=new Promise(r=>child2.on('exit',r));
 t=await post2('token=pw&do=restore&key='+key);ok(/checked/.test(t),'right key: backup checked, addon restarts');
 await exited;ok(true,'the addon stopped by itself to restart (Docker starts it again on the server)');
 // "Docker" starts it again: the pending restore is moved into place before anything reads the memory
 const out=execFileSync(process.execPath,['-e',`require(${JSON.stringify(D+'/server.js')});const h=require(${JSON.stringify(D+'/health.js')});const p=require(${JSON.stringify(D+'/plex.js')});console.log(JSON.stringify({health:h.summary().tracked,plex:p.status().linked}));process.exit(0)`],{env:env2}).toString();
 const res=JSON.parse(out.trim().split('\n').pop());
 ok(res.health===3&&res.plex===true,'after the restart the restored memory is in use: '+JSON.stringify(res));
 const sto=JSON.parse(fs.readFileSync(path.join(B,'sto-state.json'),'utf8'));ok(sto.links.length===2&&sto.events.length>=2&&fs.existsSync(path.join(B,'warp','wgcf-account.toml')),'SerienStream link memory + history and the WARP account are back');
 ok(!fs.existsSync(path.join(B,'restore-pending')),'pending restore cleaned up');
 gh.close();process.exit();
});
