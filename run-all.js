// Runs every regression test (all offline: sites, TMDB, GitHub and video servers are simulated) and exits non-zero
// if any check fails, a test crashes or hangs. Used by the deploy script before a new version replaces the running one:
//   node tests/run-all.js            (from the addon folder)
'use strict';
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
// works from a tests/ folder or from the main folder (GitHub's web upload may put the files there)
const root = fs.existsSync(path.join(__dirname, 'server.js')) ? __dirname : path.resolve(__dirname, '..');
const tests = fs.readdirSync(__dirname).filter(f => /-test\.js$/.test(f)).sort();
let pass = 0, fail = 0;
const failed = [];
for (const t of tests) {
    const r = spawnSync(process.execPath, [path.join(__dirname, t), root], { encoding: 'utf8', timeout: 180000, env: Object.assign({}, process.env, { TMDB_API_KEY: 'k', NTFY_TOPIC: 'test' }) });
    const out = (r.stdout || '') + (r.stderr || '');
    const p = (out.match(/^PASS /gm) || []).length, f = (out.match(/^FAIL /gm) || []).length;
    pass += p; fail += f;
    const bad = f > 0 || p === 0 || !!r.error;
    if (bad) { failed.push(t); console.log(`✗ ${t}: ${p} passed, ${f} failed${r.error ? ' (' + r.error.message + ')' : ''}`); console.log(out.split('\n').filter(l => /^FAIL|Error/.test(l)).slice(0, 5).join('\n')); }
    else console.log(`✓ ${t}: ${p} passed`);
}
console.log(`\n${tests.length} test files, ${pass} checks passed, ${fail} failed`);
process.exit(failed.length ? 1 : 0);
