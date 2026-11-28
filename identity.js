// Is this stream really the film / episode that was asked for?
//
// Sites match titles by name, and names repeat: on 27 Nov 2026 Filmpalast answered "The Lion King" (2019, 118 min)
// with the 1994 film (88 min). The length of the video is the one thing every stream has, so it is checked against
// TMDB's running time:
//   - films: much shorter than TMDB's time (a trailer, the wrong film) -> mismatch; somewhat shorter or longer -> a
//     mismatch only if another film with the same title has a running time that fits (remakes); otherwise it is
//     another cut of the same film
//   - episodes: less than 50 % or more than 230 % of the episode's time (a film, a compilation, a clip) -> mismatch
// One stream per site, video host and title is measured (a playlist's total length, or an MP4's header), in the background after
// a look-up. A site that answered with the wrong film or episode is left out for that title for 7 days, then checked
// again; a matching length is remembered for 7 days so the same title isn't measured over and over.
// What can't be measured (no running time on TMDB, a stream that doesn't open) changes nothing.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const FILE = path.join(process.env.STATE_DIR || path.join(os.homedir(), '.german-addon'), 'identity.json');
const KEEP_MS = 7 * 24 * 3600e3;
const verdicts = new Map();   // "<type>:<id>|<provider>" -> { v: 'ok'|'mismatch', at, got, want, why }
const stats = { measured: 0, ok: 0, mismatch: 0, unknown: 0 };
try { for (const [k, v] of JSON.parse(fs.readFileSync(FILE, 'utf8')).verdicts || []) if (Date.now() - v.at < KEEP_MS) verdicts.set(k, v); } catch (e) {}
let saveTimer = null;
function save() { try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify({ v: 1, verdicts: [...verdicts] })); } catch (e) {} }
function saveSoon() { if (!saveTimer) { saveTimer = setTimeout(() => { saveTimer = null; save(); }, 30000); saveTimer.unref(); } }

// key: "<type>:<id>|<site>|<video host>", the same key the stream health record uses
function get(k) {
    const v = k && verdicts.get(k);
    if (!v) return null;
    if (Date.now() - v.at > KEEP_MS) { verdicts.delete(k); return null; }
    return v;
}
const isMismatch = k => (get(k) || {}).v === 'mismatch';
function record(k, v) { verdicts.set(k, Object.assign({ at: Date.now() }, v)); if (verdicts.size > 20000) verdicts.delete(verdicts.keys().next().value); saveSoon(); }

// ---------- length of a stream (minutes), through the server's own relay address ----------
const be32 = (b, o) => b.readUInt32BE(o);
async function durationMinutes(url, headers = {}, fetchFn = fetch, info = {}) {
    info.why = '';
    const h = Object.assign({ 'User-Agent': 'ExoPlayer', 'X-Gpa-Check': '1' }, headers);
    const get = (u, range) => fetchFn(u, { headers: Object.assign({}, h, range ? { Range: range } : {}), signal: AbortSignal.timeout(20000) });
    let r = await get(url, 'bytes=0-65535');
    if (r.status >= 400) { info.why = `HTTP ${r.status}`; return null; }
    let buf = Buffer.from(await r.arrayBuffer());
    let head = buf.toString('utf8', 0, 200).trim();
    let base = r.url || url;
    for (let depth = 0; depth < 3 && head.startsWith('#EXTM3U'); depth++) {
        let text = buf.toString('utf8');
        if (buf.length >= 65536) text = await (await get(base)).text();
        if (/#EXT-X-STREAM-INF/.test(text)) {
            const lines = text.split(/\r?\n/);
            const i = lines.findIndex(l => l.startsWith('#EXT-X-STREAM-INF'));
            const next = lines.slice(i + 1).find(l => l.trim() && !l.startsWith('#'));
            if (!next) { info.why = 'empty master playlist'; return null; }
            base = new URL(next.trim(), base).toString();
            r = await get(base); buf = Buffer.from(await r.arrayBuffer()); head = buf.toString('utf8', 0, 200).trim();
            continue;
        }
        if (!/#EXT-X-ENDLIST/.test(text)) { info.why = 'playlist without end mark'; return null; }   // a live or unfinished playlist has no fixed length
        const secs = [...text.matchAll(/#EXTINF:([\d.]+)/g)].reduce((a, m) => a + Number(m[1]), 0);
        return secs > 0 ? secs / 60 : null;
    }
    if (buf.length < 16 || buf.toString('latin1', 4, 8) !== 'ftyp') { info.why = `not a playlist or MP4 (${(r.headers.get('content-type') || '?').split(';')[0]}, ${JSON.stringify(head.slice(0, 20))})`; return null; }
    // MP4: walk the top-level boxes to "moov" and read its "mvhd" (time scale + duration)
    const total = Number(((r.headers.get('content-range') || '').split('/')[1]) || 0);
    let pos = 0;
    for (let n = 0; n < 16; n++) {
        let hb = pos + 16 <= buf.length ? buf.subarray(pos, pos + 16) : Buffer.from(await (await get(url, `bytes=${pos}-${pos + 15}`)).arrayBuffer());
        if (hb.length < 8) return null;
        let size = be32(hb, 0);
        const type = hb.toString('latin1', 4, 8);
        if (size === 1) size = Number((BigInt(be32(hb, 8)) << 32n) | BigInt(be32(hb, 12)));
        if (type === 'moov') {
            const m = pos + 8 + 120 <= buf.length ? buf.subarray(pos + 8, pos + 8 + 120) : Buffer.from(await (await get(url, `bytes=${pos + 8}-${pos + 8 + 119}`)).arrayBuffer());
            if (m.toString('latin1', 4, 8) !== 'mvhd') { info.why = 'moov without mvhd'; return null; }
            const v = m[8];
            const scale = v === 1 ? be32(m, 28) : be32(m, 20);
            const dur = v === 1 ? Number((BigInt(be32(m, 32)) << 32n) | BigInt(be32(m, 36))) : be32(m, 24);
            return scale ? dur / scale / 60 : null;
        }
        if (size < 8 || (total && pos + size >= total)) { info.why = `no moov box (${type} at ${pos}, file ${total})`; return null; }
        pos += size;
    }
    info.why = 'too many boxes';
    return null;
}

// ---------- the verdict ----------
// want: TMDB minutes; got: measured minutes; others: running times of other films with the same title
function judge(kind, want, got, others = []) {
    if (!want || !got) return { v: 'unknown' };
    if (kind === 'movie') {
        if (got < want * 0.85 - 3) return { v: 'mismatch', why: `${Math.round(got)} min, film is ${want}` };
        if (got > want * 1.08 + 4 || got < want * 0.92 - 4) {
            const fits = others.find(o => o && Math.abs(o - got) <= Math.max(4, o * 0.05));
            if (fits) return { v: 'mismatch', why: `${Math.round(got)} min = another film with this title (${fits} min), not this one (${want})` };
        }
        return { v: 'ok' };
    }
    if (got < want * 0.5 || got > want * 2.3) return { v: 'mismatch', why: `${Math.round(got)} min, episode is ${want}` };
    return { v: 'ok' };
}

function summary() {
    const now = Date.now();
    const list = [...verdicts.entries()].filter(([, v]) => now - v.at < KEEP_MS);
    return { stats, recentUnknown, checkedTitles: list.length, mismatches: list.filter(([, v]) => v.v === 'mismatch').map(([k, v]) => `${k}: ${v.why}`).slice(0, 40) };
}

const recentUnknown = [];
function noteUnknown(k, why) { recentUnknown.unshift(`${k}: ${why}`); recentUnknown.length = Math.min(recentUnknown.length, 15); }
module.exports = { noteUnknown, durationMinutes, judge, get, isMismatch, record, summary, save, stats, _reset: () => verdicts.clear() };
