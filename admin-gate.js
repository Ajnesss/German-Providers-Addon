// Admin-only pages: everything that makes the server do real work on request (look-ups on the streaming sites,
// series scans, coverage audits, network diagnostics, restore tests, SerienStream page checks) needs the admin
// password (?token=...). The check happens before any work starts, so a request without the password never reaches
// a streaming site.
// Found 28 Nov 2026: /check, /audit and /scan (and /debug/start, /diag, /backup/test) worked without it.
//
// Also:
//   - each kind of work has an hourly limit, even for the admin (a stuck browser tab can't hammer the sites)
//   - 10 wrong passwords (not missing ones) from one address within 15 minutes lock that address out for 15 minutes
// Public pages stay public: the addon itself (/manifest.json, /stream, /p/ playback), and the read-only status pages
// (/health, /monitor, /deploy/status, /sto/status, /backup/status, /plex/status, /streams/health, /net), which only
// show figures already in memory.
'use strict';

const RULES = [
    { re: /^\/check\//, kind: 'check', perHour: 60 },            // one title on every site
    { re: /^\/debug\/start\//, kind: 'debug', perHour: 60 },     // the same, as a background job
    { re: /^\/scan\/series\//, kind: 'scan', perHour: 3 },       // every episode of a series
    { re: /^\/audit\/start/, kind: 'audit', perHour: 2 },        // the 55-title coverage audit
    { re: /^\/diag(\/|$)/, kind: 'diag', perHour: 10 },          // test fetches through every connection
    { re: /^\/backup\/test$/, kind: 'restoretest', perHour: 6 }, // downloads and decrypts the newest backup
    { re: /^\/sto\/inspect$/, kind: 'stoinspect' },              // has its own limit (6 an hour)
    { re: /^\/plex\/try$/, kind: 'plextry' },                    // has its own limit (120 an hour)
    { re: /^\/(debug|scan|audit)\/job\//, kind: 'result' },      // results of the jobs above
];
const FAIL_MAX = 10, FAIL_WINDOW = 15 * 60e3, LOCK_MS = 15 * 60e3;

function createGate(adminOk, now = () => Date.now()) {
    const used = new Map();       // kind -> [times]
    const fails = new Map();      // client -> { times: [], lockedUntil }
    const ruleFor = url => RULES.find(r => r.re.test(url)) || null;
    // null = go ahead; otherwise { status, body, retryAfter? }
    function check(url, query, client) {
        const rule = ruleFor(url);
        if (!rule) return null;
        const t = now();
        const f = fails.get(client) || { times: [], lockedUntil: 0 };
        if (f.lockedUntil > t) return { status: 429, retryAfter: Math.ceil((f.lockedUntil - t) / 1000), body: { error: 'too many wrong passwords, try again later' } };
        if (!query.get('token')) return { status: 403, body: { error: 'admin password needed (?token=...)' } };
        if (!adminOk(query)) {
            f.times = f.times.filter(x => t - x < FAIL_WINDOW).concat(t);
            if (f.times.length >= FAIL_MAX) { f.lockedUntil = t + LOCK_MS; f.times = []; }
            fails.set(client, f);
            if (fails.size > 5000) fails.delete(fails.keys().next().value);
            return { status: 403, body: { error: 'admin password needed (?token=...)' } };
        }
        if (rule.perHour) {
            const list = (used.get(rule.kind) || []).filter(x => t - x < 3600e3);
            if (list.length >= rule.perHour) {
                used.set(rule.kind, list);
                return { status: 429, retryAfter: Math.ceil((list[0] + 3600e3 - t) / 1000), body: { error: `at most ${rule.perHour} an hour for ${rule.kind}` } };
            }
            list.push(t); used.set(rule.kind, list);
        }
        return null;
    }
    return { check, ruleFor };
}

// the visitor's address behind the web server: Caddy adds it as the last X-Forwarded-For entry (earlier entries could
// be made up by the visitor)
function clientOf(req) {
    const xf = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim();
    return xf || (req.socket && req.socket.remoteAddress) || '?';
}

module.exports = { createGate, clientOf, RULES };
