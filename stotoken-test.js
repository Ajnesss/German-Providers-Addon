// s.to play addresses without their episode token are never asked and never answered from memory
const path=require('path'),fs=require('fs'),os=require('os');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stt-'));process.env.STATE_DIR=dir;
const until=Date.now()+86400e3;
fs.writeFileSync(path.join(dir,'sto-state.json'),JSON.stringify({v:1,links:[['/r',{loc:'https://myvidplay.com/e/WRONG',until}],['/r?t=eyJpdiI6IkFBQUFBQUFBQUFB',{loc:'https://voe.sx/e/right',until}]],events:[],lastGood:[]}));
const sent=[];
const A=require(D+'/sto-access.js');
A.init({nativeFetch:async(u)=>{sent.push(String(u));return new Response('',{status:302,headers:{location:'https://voe.sx/e/fresh'}})},smartFetch:async(u)=>{sent.push('hoster '+u);return new Response('video page')},trace(){},plainHeaders:h=>Object.assign({},h||{}),session:{forHost:()=>'',update(){}}});
(async()=>{
 ok(A.status().remembered.playLinks===1,'on start: the remembered answer to a bare /r is dropped, the real one kept ('+A.status().remembered.playLinks+')');
 let r=await A.fetch('https://serienstream.to/r',{});
 ok(!sent.some(u=>u.endsWith('/r'))&&!sent.some(u=>u.includes('WRONG')),'a bare /r is not sent to s.to and not answered with a remembered video');
 sent.length=0;r=await A.fetch('https://serienstream.to/r?t=eyJpdiI6IkFBQUFBQUFBQUFB',{});
 ok(sent.some(u=>u.includes('voe.sx/e/right')),'a play address with its token still uses its own remembered link');
 sent.length=0;r=await A.fetch('https://serienstream.to/r?t=eyJpdiI6IkJCQkJCQkJCQkJC',{});
 ok(sent.some(u=>u.includes('/r?t=eyJpdiI6IkJCQkJCQkJCQkJC')),'a new play address with a token is asked as before');
 process.exit()})();
