// Fewer requests to SerienStream and AniWorld, same streams (added 12 Dec 2026).
//
// Each video host button on an episode page costs one request to the site (/r?t=...). Two kinds of those requests were
// thrown away afterwards:
//   - buttons for DoodStream: the plugins never read DoodStream (it is on their own "blocked" list), yet the site was
//     still asked where the button leads
//   - other languages: when the German buttons gave nothing (their hosts down), the SerienStream plugin went on to
//     ask for every Japanese/English-subtitled button too, and AniWorld asked for all languages every time - but the
//     addon only ever shows German audio, so those answers were dropped
// Now those buttons are skipped before anything is sent. With GERMAN_SUBS=1 (German subtitles wanted) the
// subtitled buttons are still asked. Nothing else about how the sites are asked changes.
'use strict';

const BLOCKED_BUTTON = /^\s*dood/i;

function apply(code) {
    // SerienStream: leave out DoodStream buttons, and stop after German when only German is shown
    code = code.split('.filter((b) => b.attr("data-provider-name") !== "Provider")')
        .join('.filter((b) => b.attr("data-provider-name") !== "Provider" && !/^\\s*dood/i.test(b.attr("data-provider-name") || ""))');
    code = code.split('for (const langId of ["1", "3", "2"])')
        .join('for (const langId of (globalThis.__gpaGermanOnly ? ["1"] : ["1", "3", "2"]))');
    return code;
}
// AniWorld (aniworld-v2.js reads its buttons): which buttons to ask
function keepButton(lang, provider) {
    if (BLOCKED_BUTTON.test(provider || '')) return false;
    return !globalThis.__gpaGermanOnly || String(lang) === '1';
}

module.exports = { apply, keepButton };
