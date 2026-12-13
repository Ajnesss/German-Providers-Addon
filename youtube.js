// Full episodes on the official German YouTube channels of a series (e.g. "Chuggington Deutsch - Offizieller Kanal
// von TOGGO"), through the YouTube Data API v3. The stream is handed to Nuvio as a YouTube id ("ytId"), which the
// app plays in its own player. Only channels whose name carries the series name AND "Deutsch"/"offiziell" count,
// and only videos whose title contains the episode's German title and whose length fits one episode (no clips,
// no hour-long compilations).
// Films: only from a short list of channels that publish licensed full films in German (the rights holders' own
// uploads, marked as licensed content by YouTube), never from anyone else.
//
// Quota (10,000 units a day, free): finding a show's channel costs ~100 once a week, its episode list a few units a
// day; matching an episode costs nothing extra.
'use strict';

// the key only works from this server's address (restricted to 158.180.36.87 in Google Cloud), so it is harmless
// in a public repository; YT_API_KEY overrides it
const KEY = (process.env.YT_API_KEY || 'AIzaSyBMufKaUnMoKQbd9j4Lj3DeEvLMe7caUBU').trim();
const API = process.env.YT_API || 'https://www.googleapis.com/youtube/v3';
// big children's channels (Peppa Pig Deutsch: ~10,000 uploads) keep their single episodes far back in the list
const MAX_PAGES = Number(process.env.YT_MAX_PAGES) || 120;         // 50 videos per page
// channels with licensed full German films (YouTube marks their films as licensed content). Netzkino's own channel
// is not needed: its films come straight from Netzkino (netzkino-v2.js).
const FILM_CHANNELS = (process.env.YT_FILM_CHANNELS || 'UClyuw-OWE6taGFv0reZI6eQ:CiNENET,UCh4JH8axA_jUjB8YoRnm0cg:Moviedome,UCSKbHQcEk-42lL--03lbbIw:DEFA Filmwelt')
    .split(',').map(x => { const [id, ...n] = x.split(':'); return { id: id.trim(), title: n.join(':').trim() || id.trim() }; }).filter(c => /^UC/.test(c.id));
// More film channels (added 13 Dec 2026, after checking on the server which of their films Select DE had no stream
// for): distributors' own channels with licensed German films, playable in the UK. Their video titles start with the
// film's title ("Tepepa | Action | Tomas Milian | ...", "Grün ist die Heide, 1951 | HeimatfilmeTV"), so here the
// title has to be that first part exactly, not just appear somewhere: "Django" must not match "Django - Unersättlich
// wie der Satan".
const MORE_FILM_CHANNELS = (process.env.YT_MORE_FILM_CHANNELS || 'UCUVH79pnWVC6aL1_uAB3ylQ:Artflix,UCV8yejshmlsns86C-ZeO16Q:HeimatfilmeTV,UCOoN2oMOjSYbj8MqJqoG9Yw:Grjngo,UClVQAVNmaAZeEOXpOOe0OKw:wocomoMOVIES,UC4lbM0AqXtucqPY1ses71Sg:Kixi,UCt7yCkwowQaDTTU30Pdhf8Q:CinePlatz')
    .split(',').map(x => { const [id, ...n] = x.split(':'); return { id: id.trim(), title: n.join(':').trim() || id.trim(), strict: true }; }).filter(c => /^UC/.test(c.id));
const ALL_FILM_CHANNELS = FILM_CHANNELS.concat(MORE_FILM_CHANNELS.filter(c => !FILM_CHANNELS.some(f => f.id === c.id)));
// the title part of a video title: everything before the first "|", " (" or ", <year>" (a title written in two
// languages, "Im Rausch der Sinne / Fieras sin jaula", counts under each)
const leadTitles = t => { const lead = String(t).split(/\s*\|\s*|\s+\(|,\s*(?:19|20)\d{2}\b|\s{2,}l\s+/)[0]; return [lead].concat(lead.split(/\s+\/\s+/)).map(norm).filter((x, i, a) => x && a.indexOf(x) === i); };
const FILM_PAGES = Number(process.env.YT_FILM_PAGES) || 80;
// Nuvio plays YouTube videos on the TV itself, so a video has to be allowed in the viewer's country. Many German
// channels (TOGGO, ...) only allow Germany/Austria/Switzerland: those are left out for a viewer elsewhere.
const REGION = (process.env.YT_REGION || 'GB').toUpperCase();
const OFFICIAL = /deutsch|offiziell|german|toggo|kika|super ?rtl|nick(elodeon)? (de|deutschland)|disney (junior|channel) (de|deutschland)/i;
const NOT_EPISODE = /trailer|teaser|clip|ausschnitt|#shorts|\bshorts\b|making.?of|h(ö|oe)rspiel|h(ö|oe)rprobe|h(ö|oe)rbuch|tv spot|best of|zusammenschnitt|compilation|marathon|\b\d+\s*(stunden?|std)\b|eine stunde|\b\d+\s*min(uten)?\b|folgen am st(ü|ue)ck/i;

const fetchJson = async url => {
    // straight from this server: the key is bound to its address
    const f = (() => { try { return require('./net.js').nativeFetch; } catch (e) { return fetch; } })();
    const r = await f(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`YouTube API ${r.status}: ${((d.error || {}).message || '').slice(0, 120)}`);
    return d;
};
const cache = new Map();
async function cached(key, ttl, fn) {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.t < ttl) return hit.v;
    const v = await fn();
    cache.set(key, { t: Date.now(), v });
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    return v;
}
const DAY = 24 * 3600 * 1000;
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
    .replace(/&/g, ' und ').replace(/[^a-z0-9]+/g, ' ').trim();
const has = (hay, needle) => (' ' + norm(hay) + ' ').includes(' ' + norm(needle) + ' ');
const seconds = iso => { const m = String(iso || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) || []; return ((+m[1] || 0) * 24 + (+m[2] || 0)) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0); };
const generic = name => !name || /^(folge|episode|teil)\s*\d+$/i.test(name.trim());

// the series' official German channel, or null (remembered for a week either way). Two kinds count:
//   - a channel named after the series (German or original title) that calls itself German/official
//     ("Peppa Pig Deutsch - Offizieller Kanal", "Chuggington Deutsch - Offizieller Kanal von TOGGO")
//   - a channel whose name IS the series name, at most with "TV"/"Kanal"/"Official" ("Benjamin Blümchen TV"), if
//     YouTube lists it as German (country DE/AT/CH or German as its language) and it has at least 50,000
//     subscribers, so a fan channel with the same name doesn't count (added 13 Dec 2026)
const SUFFIX = /\b(tv|kanal|channel|offiziell|offizieller|official|deutsch|german|de)\b/g;
const bareName = t => norm(t).replace(SUFFIX, ' ').replace(/\s+/g, ' ').trim();
const ARTICLE = /^(die|der|das) /;
const sameName = (title, name) => { const a = bareName(title), b = bareName(name); return !!a && (a === b || a.replace(ARTICLE, '') === b.replace(ARTICLE, '')); };
async function channelFor(names) {
    return cached(`ch3:${names.map(norm).join('|')}`, 7 * DAY, async () => {
        // every channel found under either name that qualifies by its name; then YouTube's own figures decide
        const cands = new Map();
        for (const name of names) {
            const d = await fetchJson(`${API}/search?part=snippet&type=channel&maxResults=10&regionCode=DE&relevanceLanguage=de&q=${encodeURIComponent(name + ' Deutsch')}&key=${KEY}`);
            for (const i of d.items || []) {
                const c = { id: i.id && i.id.channelId, title: (i.snippet || {}).channelTitle || (i.snippet || {}).title || '' };
                if (!c.id || cands.has(c.id)) continue;
                if (has(c.title, name) && OFFICIAL.test(c.title)) cands.set(c.id, { ...c, kind: 'official' });
                else if (sameName(c.title, name)) cands.set(c.id, { ...c, kind: 'same' });
            }
        }
        if (!cands.size) return null;
        const info = await fetchJson(`${API}/channels?part=snippet,statistics&id=${[...cands.keys()].join(',')}&key=${KEY}`);
        const ok = (info.items || []).map(c => {
            const sn = c.snippet || {}, st = c.statistics || {}, k = cands.get(c.id) || {};
            const german = /^(DE|AT|CH)$/.test(sn.country || '') || /^de/i.test(sn.defaultLanguage || '');
            const subs = Number(st.subscriberCount || 0);
            // a name like "Peppa-Wutz-Deutsch" alone proves nothing (13 Dec 2026: a channel of that name with one
            // upload was picked over the real one): an official-sounding channel also needs 10,000 subscribers or
            // 100 uploads, a channel named just like the series 50,000 subscribers and a German listing; the
            // biggest qualifying channel wins
            const vids = Number(st.videoCount || 0);
            const good = k.kind === 'official' ? (subs >= 10000 || vids >= 100) : (subs >= 50000 && german);
            return good ? { id: c.id, title: sn.title || k.title, subs } : null;
        }).filter(Boolean).sort((a, b) => b.subs - a.subs);
        return ok.length ? { id: ok[0].id, title: ok[0].title } : null;
    });
}

// every upload of a channel with its length: [{ id, title, sec }]
async function uploads(channelId, pages = MAX_PAGES) {
    return cached(`up:${channelId}`, DAY, async () => {
        const list = [];
        let page = '';
        for (let i = 0; i < pages; i++) {
            let d;
            try {
                d = await fetchJson(`${API}/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=UU${channelId.slice(2)}${page ? '&pageToken=' + page : ''}&key=${KEY}`);
            } catch (e) {
                if (/ 404:/.test(e.message)) break;                       // a channel without public uploads
                throw e;
            }
            for (const it of d.items || []) list.push({ id: (it.contentDetails || {}).videoId, title: (it.snippet || {}).title || '' });
            page = d.nextPageToken;
            if (!page) break;
        }
        for (let i = 0; i < list.length; i += 50) {
            const part = list.slice(i, i + 50);
            const d = await fetchJson(`${API}/videos?part=contentDetails&id=${part.map(v => v.id).join(',')}&key=${KEY}`);
            const info = new Map((d.items || []).map(v => [v.id, v.contentDetails || {}]));
            part.forEach(v => {
                const c = info.get(v.id) || {};
                const r = c.regionRestriction || {};
                v.sec = seconds(c.duration);
                v.allowed = r.allowed || null;
                v.blocked = r.blocked || null;
                v.licensed = !!c.licensedContent;
            });
        }
        return list.filter(v => v.id && v.sec);
    });
}

async function tmdb(path) {
    const r = await fetch(`https://api.themoviedb.org/3/${path}${path.includes('?') ? '&' : '?'}api_key=${globalThis.TMDB_API_KEY}`);
    if (!r.ok) throw new Error(`TMDB HTTP ${r.status}`);
    return r.json();
}

const playableHere = v => (!v.allowed || v.allowed.includes(REGION)) && !(v.blocked || []).includes(REGION);
// One episode: the video's title carries the episode's German title and its length is that of one episode (a double
// episode is allowed for normal-length episodes). Short children's episodes (Peppa Wutz: 5 minutes) are often uploaded
// in 30-minute to 3-hour bundles titled after one of them; those are left out, since the episode could be anywhere in
// them (changed 13 Dec 2026; before, anything up to 30 minutes counted).
// The episode title may also be matched without the series name in front ("Benjamin Blümchen als Taxifahrer" for
// TMDB's "Benjamin als Taxifahrer" or "Als Taxifahrer"), if at least two distinctive words remain.
function pick(videos, epName, runtimeMin, showNames = []) {
    const rt = (runtimeMin || 0) * 60;
    const fits = v => !rt || (v.sec >= rt * 0.6 && v.sec <= (rt < 600 ? rt * 1.6 + 120 : Math.max(rt * 2.2, rt + 15 * 60)));
    const showWords = new Set(showNames.flatMap(n => norm(n).split(' ')));
    const core = norm(epName).split(' ').filter(w => !showWords.has(w)).join(' ');
    const coreOk = core && core !== norm(epName) && core.split(' ').filter(w => w.length > 2).length >= 2;
    const named = v => has(v.title, epName) || (coreOk && has(v.title, core) && showNames.some(n => has(v.title, n.split(' ')[0])));
    return videos.filter(v => named(v) && !NOT_EPISODE.test(v.title) && fits(v) && playableHere(v))
        .sort((a, b) => a.sec - b.sec)[0] || null;
}

// a film on one of the film channels: its title contains the film's German (or original) title, it is about as long
// as the film, YouTube marks it as licensed, and it can be played in the viewer's country
async function filmStreams(tmdbId) {
    const d = await tmdb(`movie/${tmdbId}?language=de-DE&append_to_response=alternative_titles`);
    const alts = ((d.alternative_titles || {}).titles || []).filter(a => a.iso_3166_1 === 'DE' || a.iso_3166_1 === 'AT').map(a => a.title);
    const names = [d.title, d.original_title].concat(alts).filter((n, i, a) => n && n.length >= 3 && a.indexOf(n) === i);
    const rt = (Number(d.runtime) || 0) * 60;
    const year = String(d.release_date || '').slice(0, 4);
    const yearOk = t => { const ys = String(t).match(/\b(19|20)\d{2}\b/g); return !year || !ys || ys.some(y => Math.abs(+y - +year) <= 1); };
    const out = [];
    for (const ch of ALL_FILM_CHANNELS) {
        const list = await uploads(ch.id, FILM_PAGES).catch(e => { console.error(`[YouTube] ${ch.title}: ${e.message}`); return []; });
        const named = ch.strict ? (x => { const lead = leadTitles(x.title); return names.some(n => lead.includes(norm(n))); }) : (x => names.some(n => has(x.title, n)));
        const v = list.filter(x => x.licensed && playableHere(x) && x.sec >= 45 * 60 && !NOT_EPISODE.test(x.title) && yearOk(x.title)
                && named(x) && (!rt || Math.abs(x.sec - rt) <= Math.max(12 * 60, rt * 0.15)))
            .sort((a, b) => Math.abs(a.sec - rt) - Math.abs(b.sec - rt))[0];
        if (v) out.push({ name: `YouTube · Deutsch · ${ch.title}`, title: v.title, ytId: v.id, quality: 'auto', sec: v.sec });
    }
    return out;
}

async function getStreams(tmdbId, type, season, episode) {
    if (KEY && type === 'movie') {
        try { return await filmStreams(tmdbId); } catch (e) { console.error(`[YouTube] ${e.message}`); return []; }
    }
    if (!KEY || type !== 'tv' || !season || !episode) return [];
    try {
        const show = await tmdb(`tv/${tmdbId}?language=de-DE`);
        const ep = await tmdb(`tv/${tmdbId}/season/${season}/episode/${episode}?language=de-DE`).catch(() => null);
        if (!ep || generic(ep.name)) return [];
        const names = [show.name, show.original_name].filter((n, i, a) => n && a.indexOf(n) === i);
        const ch = await channelFor(names);
        if (!ch) return [];
        const runtime = ep.runtime || (show.episode_run_time || [])[0] || 0;
        const v = pick(await uploads(ch.id), ep.name, runtime, names);
        if (!v) return [];
        return [{ name: `YouTube · Deutsch · ${ch.title.split(/\s+[-|–]\s+/)[0]}`, title: v.title, ytId: v.id, quality: 'auto', sec: v.sec }];
    } catch (e) {
        console.error(`[YouTube] ${e.message}`);
        return [];
    }
}

// load the film channels' lists in the background, so the first film request doesn't wait for them (once a day)
async function warm() { for (const ch of ALL_FILM_CHANNELS) await uploads(ch.id, FILM_PAGES).catch(e => console.error(`[YouTube] ${ch.title}: ${e.message}`)); }

// ---------- checks run on the server itself (shown at /monitor; no other site is asked) ----------
// Episodes and films YouTube should (or may) supply: what was found, with the video's title and length, so a
// wrong match is visible at a glance.
async function selfCheck(toTmdb, list) {
    const out = [];
    for (const [label, imdb, s, e] of list) {
        try {
            const type = s ? 'tv' : 'movie';
            const tmdbId = await toTmdb(imdb, type);
            if (!tmdbId) { out.push(`${label}: no TMDB id`); continue; }
            const st = await getStreams(tmdbId, type, s, e);
            out.push(`${label}: ${st.length ? st.map(x => `${x.title} [${Math.round((x.sec || 0) / 60)}m] (${x.ytId}${x.name ? ', ' + x.name.replace('YouTube · Deutsch · ', '') : ''})`).join(' + ') : 'nothing' + (s ? ' | ' + await explain(tmdbId, s, e).catch(err => 'why: ' + err.message) : '')}`);
        } catch (err) { out.push(`${label}: error ${err.message}`); }
    }
    return out;
}
// Why an episode found nothing: the channel picked, how many uploads it has, TMDB's episode name and length, and the
// uploads sharing the most words with that name, each with the rule that left it out (added 13 Dec 2026, diagnostics
// only; it reads the same cached lists, so it costs no extra YouTube quota once the episode itself was looked up).
async function explain(tmdbId, season, episode) {
    const show = await tmdb(`tv/${tmdbId}?language=de-DE`);
    const ep = await tmdb(`tv/${tmdbId}/season/${season}/episode/${episode}?language=de-DE`).catch(() => null);
    if (!ep) return 'why: TMDB has no such episode';
    if (generic(ep.name)) return `why: TMDB name is generic ("${ep.name}")`;
    const names = [show.name, show.original_name].filter((n, i, a) => n && a.indexOf(n) === i);
    const ch = await channelFor(names);
    if (!ch) return `why: no official channel for ${names.join(' / ')}`;
    const list = await uploads(ch.id);
    const runtime = ep.runtime || (show.episode_run_time || [])[0] || 0;
    const rt = runtime * 60;
    const showWords = new Set(names.flatMap(n => norm(n).split(' ')));
    const words = norm(ep.name).split(' ').filter(w => w.length > 2 && !showWords.has(w));
    const score = v => words.filter(w => (' ' + norm(v.title) + ' ').includes(w)).length;
    const near = list.map(v => [score(v), v]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1].sec - b[1].sec).slice(0, 5).map(([, v]) => {
        const why = [];
        if (NOT_EPISODE.test(v.title)) why.push('bundle/clip word');
        if (rt && !(v.sec >= rt * 0.6 && v.sec <= (rt < 600 ? rt * 1.6 + 120 : Math.max(rt * 2.2, rt + 15 * 60)))) why.push('length');
        if (!playableHere(v)) why.push('blocked in ' + REGION);
        if (!has(v.title, ep.name)) why.push('name');
        return `"${v.title}" ${Math.round(v.sec / 60)}m${why.length ? ' [' + why.join(',') + ']' : ''}`;
    });
    const singles = list.filter(v => (!rt || v.sec <= rt * 1.6 + 120) && v.sec >= 120 && !NOT_EPISODE.test(v.title)).slice(0, 4).map(v => `"${v.title}" ${Math.round(v.sec / 60)}m`);
    return `why: channel "${ch.title}" (${list.length} uploads read); TMDB "${ep.name}" ${runtime}m; nearest: ${near.join('; ') || 'none share a word'}; sample short uploads: ${singles.join('; ') || 'none'}`;
}
// Candidate film channels (not used for streams): how many full-length uploads each has, how many of those YouTube
// marks as licensed content (uploaded by the rights holder's own content-partner channel), and how many of those can
// be played in the viewer's country. Only channels where the licensed films are the rule are worth adding.
async function evaluateChannels(list) {
    const out = [];
    for (const { id, title } of list) {
        try {
            const v = await uploads(id, 40);
            const long = v.filter(x => x.sec >= 45 * 60 && !NOT_EPISODE.test(x.title));
            const lic = long.filter(x => x.licensed);
            const here = lic.filter(playableHere);
            out.push({ channel: title, id, uploads: v.length, fullLength: long.length, licensed: lic.length, playableInViewerCountry: here.length,
                examples: here.slice(0, 40).map(x => `${x.title} [${Math.round(x.sec / 60)} min]`) });
        } catch (err) { out.push({ channel: title, id, error: err.message }); }
    }
    return out;
}

module.exports = { leadTitles, getStreams, pick, seconds, norm, has, playableHere, warm, sameName, selfCheck, evaluateChannels };
