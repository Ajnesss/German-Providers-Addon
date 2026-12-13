// Geographical access (13 Dec 2026): the addon offers only what the viewer could watch from their own country. The
// Frankfurt server is never used to get around a broadcaster's or service's country restriction.
//   - Services whose German offering is only given to viewers in Germany (decided by the asking connection's country)
//     are switched off for a viewer elsewhere: Plex (German catalogue), wedotv (German versions only in Germany),
//     Netzkino (its video servers refuse the UK: CloudFront "configured to block access from your country", checked
//     live from the UK on 13 Dec 2026), Pluto TV (German catalogue; the UK has its own service), DMAX, TLC, Tele 5
//     and southpark.de (German broadcasters' own Mediatheken).
//   - ARD and the other public broadcasters: only videos the broadcaster itself marks as available abroad. ARD's
//     player data says so ("geoblocked"); for MediathekViewWeb the file address shows it (".../de/...", "geo"), and
//     such files are left out. They play straight from the broadcaster to the TV, never through the server.
//   - arte: only programmes whose own country zone includes the viewer's (for the UK arte lists SAT, EUR_PLUS, ALL).
//   - dailyme: its open catalogue plays from the UK (checked live 13 Dec 2026); straight to the TV.
// VIEWER_COUNTRY (default: YT_REGION, else GB) is the viewer's country; set it to DE for a viewer in Germany.
'use strict';

const VIEWER = (process.env.VIEWER_COUNTRY || process.env.YT_REGION || 'GB').toUpperCase();
const IN_GERMANY = VIEWER === 'DE';
const GERMANY_ONLY = (process.env.GEO_DE_ONLY_PROVIDERS || 'plex,wedotv,netzkino,plutotv,dmax,tele5,tlc,southpark')
    .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
// arte's country zones a viewer belongs to (arte reports them itself: "userGeoblockingZone")
const ARTE_ZONES = { GB: ['ALL', 'SAT', 'EUR_PLUS'] };

const disabled = () => IN_GERMANY ? [] : GERMANY_ONLY.slice();

// ARD player data: { geoblocked } on the player, { isGeoBlocked } on its media collection
const ardBlocked = (player, embedded) => !IN_GERMANY && !!((player && player.geoblocked) || (embedded && embedded.isGeoBlocked));

function arteBlocked(attrs) {
    if (IN_GERMANY) return false;
    const g = ((attrs || {}).restriction || {}).geoblocking;
    if (!g || !g.code) return true;                                  // unknown: not offered
    if ((g.exclusion || []).includes(VIEWER)) return true;
    if ((g.inclusion || []).includes(VIEWER)) return false;
    return !(ARTE_ZONES[VIEWER] || ['ALL']).includes(g.code);
}

// public broadcasters' file addresses that are only served inside Germany (or Germany/Austria/Switzerland)
const GEO_PATH = /\/(?:de|dach|content-de|progressive_geo|geoblocking|geo)\//i;
const GEO_HOST = /^https?:\/\/[^/]*geo[^/]*\//i;                    // odgeomdr..., pmdgeokika..., wdr-geo...
const urlGeoBlocked = url => !IN_GERMANY && (GEO_PATH.test(String(url)) || GEO_HOST.test(String(url)));
const BROADCASTERS = ['ard', 'ardsoap', 'mediathek', 'arte'];
// last line of defence for every broadcaster stream (also if a plugin update dropped the hooks above)
const filterStreams = (providerId, streams) => !BROADCASTERS.includes(providerId) || !Array.isArray(streams) ? streams
    : streams.filter(s => !s || !s.url || !urlGeoBlocked(s.url));

globalThis.__gpaArdGeoBlocked = ardBlocked;
globalThis.__gpaArteGeoBlocked = arteBlocked;

// put the hooks into the ARD and arte plugins (only if the lines they hook into are there; status() says)
const hooked = {};
function patch(code) {
    if (IN_GERMANY) return code;
    const ardLine = 'if (!embedded) return [];';
    if (code.includes('var API = "https://api.ardmediathek.de"') && code.includes(ardLine)) {
        code = code.replace(ardLine, 'if (!embedded || (globalThis.__gpaArdGeoBlocked && globalThis.__gpaArdGeoBlocked(player, embedded))) return [];');
        hooked.ard = true;
    }
    const arteLine = 'const attrs = (yield getJson(`https://api.arte.tv/api/player/v2/config/de/${programId}`)).data.attributes;';
    if (code.includes(arteLine)) {
        code = code.replace(arteLine, arteLine + '\n      if (globalThis.__gpaArteGeoBlocked && globalThis.__gpaArteGeoBlocked(attrs)) return [];');
        hooked.arte = true;
    }
    return code;
}

const status = () => ({ viewerCountry: VIEWER, switchedOff: disabled(), hooks: Object.assign({ ard: false, arte: false }, hooked), relayForGeo: false });

module.exports = { VIEWER, IN_GERMANY, disabled, ardBlocked, arteBlocked, urlGeoBlocked, filterStreams, patch, status, GERMANY_ONLY };
