// s.to request ceiling: bursts can't exceed it, background work only gets half, viewers aren't kept waiting forever
const http = require('http'); const path = require('path'); const fs = require('fs'); const os = require('os');
const D = path.resolve(process.argv[2]);
Object.assign(process.env, { STATE_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'stob-')), WARP: '0', STO_COOKIE: 'remember_web_x=abc; serienstream_session=s1',
  STO_BUDGET_5MIN: '8', STO_BUDGET_HOUR: '100', STO_BUDGET_WAIT_MS: '3000', STO_SPACING_MS: '50' });
let hits = 0; const other = [];
const page = b => `<html><a href="/logout">Abmelden</a>${b}${' '.repeat(3000)}</html>`;
const site = http.createServer((q, r) => { if (q.url.startsWith("/serie/s")) hits++; else other.push(q.url); r.end(page('<p>' + q.url + '</p>')); });
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
site.listen(0, async () => {
  const B = `http://127.0.0.1:${site.address().port}`;
  process.env.STO_TEST_HOST = `127.0.0.1:${site.address().port}`; process.env.STO_TEST_EPISODE = `${B}/serie/x/staffel-1/episode-1`;
  await require(D + '/sto-session.js').load();
  const net = require(D + '/net.js'); net.stoInit();
  const A = require(D + '/sto-access.js');
  const get = (n, low) => { const f = () => net.smartFetch(`${B}/serie/s${n}`).then(r => r.status, e => 'refused'); return low ? A.priority.run('low', f) : f(); };
  // background burst: only half the ceiling (4) goes out
  const bg = Array.from({ length: 10 }, (_, i) => get('bg' + i, true));
  await new Promise(x => setTimeout(x, 1500));
  ok(hits + other.length - 1 <= 4 && hits >= 3, `10 background requests at once: ${hits} sent (half of the 8 allowed)`);
  // a viewer still gets through right away
  const t = Date.now(); const v = await get('viewer');
  ok(v === 200 && Date.now() - t < 1000, `viewer request answered at once (${Date.now() - t} ms) while background waits`);
  // viewer burst: the rest of the ceiling, then refused quickly instead of waiting minutes
  const t2 = Date.now(); const burst = await Promise.all(Array.from({ length: 6 }, (_, i) => get('v' + i)));
  ok(hits + other.length <= 8, `in 5 minutes never more than 8 sent: ${hits + other.length}`);
  ok(burst.filter(x => x === 'refused').length >= 3 && burst.filter(x => x === 200).length >= 1 && Date.now() - t2 < 5000, `viewer requests beyond the ceiling are given up within seconds: ${JSON.stringify(burst)} in ${Date.now() - t2} ms`);
  ok(A.status().requestLimit.notSentBecauseOfLimit >= 3, 'shown on /sto/status: ' + JSON.stringify(A.status().requestLimit));
  const tr = A.status().traffic, o = tr.last24hByOrigin;
  ok(tr && (o['background series'] || 0) >= 3 && (o['viewer series'] || 0) >= 1 && tr.perHourOldestFirst.length === 24 && tr.perHourOldestFirst[23] === hits + other.length,
    'traffic on /sto/status split by origin and hour: ' + JSON.stringify(o));
  process.exit();
});
