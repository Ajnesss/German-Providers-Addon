// YouTube (1.26.7): official channels found by the German or the original series name, channels named exactly like
// the series only when German and large, and one episode per video (no bundles of short episodes)
const path=require('path'),fs=require('fs');const D=path.resolve(process.argv[2]);const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
Object.assign(process.env,{TMDB_API_KEY:'k',WARP:'0',STATE_DIR:fs.mkdtempSync('/tmp/yt-'),YT_REGION:'GB'});
const iso=s=>`PT${Math.floor(s/3600)}H${Math.floor(s%3600/60)}M${s%60}S`;
const CH={ // channel id -> uploads [title, seconds]
 UCpeppa:[['Peppa Wutz ist im FERNSEHEN! 📺 | TV Land | Neue Ganze Folgen | Cartoons für Kinder',2154],['Peppa Wutz | Matschepfützen | 3 Stunden',10800],
  ['Matschepfützen | Peppa Wutz Weihnachten Ganze Folgen',1462],['Peppa Wutz | Matschepfützen | Ganze Episode | Cartoons für Kinder',278],['Peppa Spielt mit Seifenblasen | Ganze Episode',278]],
 UCsquat:[['Peppa Wutz Kanal Intro',30]],
 UCbenni:[['Benjamin Blümchen als Taxifahrer VIDEO DES MONATS',1795],['Benjamin Blümchen - Trailer: als Taxifahrer',95]],
 UCfan:[['Benjamin Blümchen als Feuerwehrmann',1700]],
 UCderrick:[['Derrick - Folge 47 - Tod am Bahngleis',3540],['Derrick - Doppelfolge: Tod am Bahngleis',7080]],
};
const shows={1:{name:'Peppa Wutz',original_name:'Peppa Pig',episode_run_time:[5]},2:{name:'Benjamin Blümchen',original_name:'Benjamin Blümchen',episode_run_time:[25]},3:{name:'Derrick',original_name:'Derrick',episode_run_time:[60]}};
const eps={'1/1/3':'Beste Freunde','1/1/1':'Matschepfützen','1/1/2':'Seifenblasen','2/1/1':'Benjamin als Taxifahrer','2/1/2':'Benjamin als Feuerwehrmann','3/5/3':'Tod am Bahngleis'};
const channelSearch={'Peppa Wutz Deutsch':[['UCsquat','Peppa-Wutz-Deutsch']],'Peppa Pig Deutsch':[['UCpeppa','Peppa Pig Deutsch - Offizieller Kanal'],['UCx','Peppa Pig Fan Videos']],
 'Benjamin Blümchen Deutsch':[['UCfan','Benjamin Blümchen'],['UCbenni','Benjamin Blümchen TV']],'Derrick Deutsch':[['UCderrick','Derrick - Die Kultserie Deutsch']]};
const channelInfo={UCbenni:{country:'DE',subs:254000,t:'Benjamin Blümchen TV'},UCfan:{country:'DE',subs:900,t:'Benjamin Blümchen'},UCsquat:{country:'',subs:12,t:'Peppa-Wutz-Deutsch'},UCpeppa:{country:'GB',subs:2100000,t:'Peppa Pig Deutsch - Offizieller Kanal'},UCx:{country:'',subs:3000,t:'Peppa Pig Fan Videos'},UCderrick:{country:'DE',subs:120000,t:'Derrick - Die Kultserie Deutsch'}};
globalThis.fetch=async u=>{u=decodeURIComponent(String(u));const J=o=>new Response(JSON.stringify(o));
 let m=u.match(/\/tv\/(\d+)\/season\/(\d+)\/episode\/(\d+)/);if(m)return eps[m.slice(1).join('/')]?J({name:eps[m.slice(1).join('/')]}):new Response('',{status:404});
 m=u.match(/\/tv\/(\d+)\?/);if(m)return J(shows[m[1]]);
 m=u.match(/search\?.*&q=([^&]+)&key/);if(m)return J({items:(channelSearch[m[1].replace(/\+/g,' ')]||[]).map(([id,t])=>({id:{channelId:id},snippet:{channelTitle:t}}))});
 m=u.match(/channels\?part=snippet,statistics&id=([^&]+)/);if(m)return J({items:m[1].split(',').filter(id=>channelInfo[id]).map(id=>({id,snippet:{title:channelInfo[id].t,country:channelInfo[id].country},statistics:{subscriberCount:String(channelInfo[id].subs)}}))});
 m=u.match(/playlistId=UU([^&]+)/);if(m){const list=CH['UC'+m[1]]||[];return J({items:list.map((v,i)=>({contentDetails:{videoId:'UC'+m[1]+'_'+i},snippet:{title:v[0]}}))})}
 m=u.match(/videos\?part=contentDetails&id=([^&]+)/);if(m)return J({items:m[1].split(',').map(id=>{const [c,i]=id.split('_');return {id,contentDetails:{duration:iso(CH[c][+i][1])}}})});
 return new Response('',{status:404})};
const yt=require(D+'/youtube.js');
(async()=>{
 let s=await yt.getStreams(1,'tv',1,1);
 ok(s.length===1&&s[0].ytId==='UCpeppa_3','Peppa Wutz S1E1 "Matschepfützen": the look-alike "Peppa-Wutz-Deutsch" (12 subscribers, 1 upload) is passed over; found on "Peppa Pig Deutsch - Offizieller Kanal" via the original title, the single 5-minute episode: '+JSON.stringify(s.map(x=>x.title)));
 ok(!s.some(x=>/3 Stunden|Weihnachten/.test(x.title)),'the 3-hour and 24-minute bundles titled with the same episode are not used (the episode could be anywhere in them)');
 s=await yt.getStreams(1,'tv',1,2);
 ok(s.length===1&&s[0].ytId==='UCpeppa_4','Peppa S1E2 "Seifenblasen": the single episode whose title contains the episode name ("Peppa Spielt mit Seifenblasen | Ganze Episode", 4:38): '+JSON.stringify(s.map(x=>x.title)));
 s=await yt.getStreams(2,'tv',1,1);
 ok(s.length===1&&s[0].ytId==='UCbenni_0','Benjamin Blümchen "Benjamin als Taxifahrer": found on "Benjamin Blümchen TV" (German, 254k subscribers), matched without the series name in front, trailer left out: '+JSON.stringify(s.map(x=>x.title)));
 s=await yt.getStreams(2,'tv',1,2);
 ok(s.length===0,'a fan channel with the same name (900 subscribers) is never used: '+JSON.stringify(s.map(x=>x.title)));
 s=await yt.getStreams(3,'tv',5,3);
 ok(s.length===1&&s[0].ytId==='UCderrick_0','existing case still works: Derrick on its official channel, single episode preferred over the double episode');
 ok(yt.sameName('Benjamin Blümchen TV','Benjamin Blümchen')&&yt.sameName('Die Biene Maja','Biene Maja')&&!yt.sameName('Benjamin Blümchen Fan Club','Benjamin Blümchen'),'channel name rules: "<series> TV" and an article in front count, other additions do not');
 const p=yt.pick([{title:'Folge X – Tod am Bahngleis',sec:7080,allowed:null},{title:'Tod am Bahngleis (3 Folgen)',sec:3*3540,allowed:null}],'Tod am Bahngleis',60);
 ok(p&&p.sec===7080,'normal-length episodes: a double episode still counts, three episodes in one video do not');
 const why=await yt.selfCheck(async()=>1,[['Peppa S1E3',null,1,3]]);
 ok(/nothing \| why: channel "Peppa Pig Deutsch - Offizieller Kanal" \(5 uploads read\); TMDB "Beste Freunde" 5m/.test(why[0]),'a miss explains itself (channel, uploads read, TMDB name and length): '+why[0]);
 process.exit(process.exitCode||0);
})();
