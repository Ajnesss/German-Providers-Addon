// AniWorld's new site (found 12 Dec 2026; AniWorld last answered on 29 Nov).
//
// AniWorld moved to the same layout as the new SerienStream:
//   - addresses lost "/stream": /anime/stream/<name>/staffel-1/episode-3 is now /anime/<name>/staffel-1/episode-3
//   - the search moved from POST /ajax/search (now 404) to the page /suche?term=<words>&tab=shows, one
//     <a class="show-cover" href="/anime/<name>"> per show with the name in its picture's alt text
//   - an episode's video hosts are buttons: <button data-play-url="/r?t=..." data-language-id="1|2|3"
//     data-provider-name="VOE">. The language numbers mean what they meant before (1 German, 3 Japanese with German
//     subtitles, 2 Japanese with English subtitles), and /r?t=... still sends the visitor straight on to the video
//     host, without an account (checked from a browser in Germany)
// The plugin still reads the old layout, so on AniWorld nothing was found. This is added to the plugin's code only while
// it still reads the old layout (".hosterSiteVideo"); once the plugin itself is updated for the new site, this is
// no longer added. The old layout is still understood, in case AniWorld goes back.
//   - an episode number past a season's end answers 404 instead of an empty page
// Not changed: which episode is asked for (numbering, specials), the video host readers, German-only filtering.
'use strict';

const PATCH = `
;(function () {
  search = function (q) {
    return __async(this, null, function* () {
      var html = yield getText(BASE + "/suche?term=" + encodeURIComponent(q), { headers: { Referer: BASE + "/suche" } });
      var $ = load(html);
      var shows = all($, "a.show-cover").map(function (a) { return { link: a.attr("href"), title: clean($("img", a).attr("alt")) }; })
        .filter(function (i) { return i.link && /^\\/anime\\/(?:stream\\/)?[^/]+$/.test(i.link); });
      // films and OVAs of a series sit in its season 0; the search lists them as episode rows
      // ("Mugen Train" / "Demon Slayer: Kimetsu no Yaiba · S0 · E1"). They are given the old search's form
      // "<title> [Movie]: <series> Staffel 0 Episode <n>", which the film matching reads.
      var films = all($, "a.search-row").map(function (a) {
        var link = a.attr("href") || "", meta = clean($(".search-row__meta", a).text()), title = clean($(".search-row__title", a).text());
        var m = meta.match(/^(.*?)\\s*\\u00B7\\s*S0\\s*\\u00B7\\s*E(\\d+)\\s*$/);
        return m && /\\/staffel-0\\/episode-\\d+$/.test(link) ? { link: link, title: title.replace(/\\s*\\[[^\\]]*\\]\\s*$/, "") + " [Movie]: " + m[1] + " Staffel 0 Episode " + m[2] } : null;
      }).filter(Boolean);
      return shows.concat(films);
    });
  };
  episodePage = function (path) {
    return __async(this, null, function* () {
      var epUrl = BASE + path;
      // the new site answers an episode number past a season's end with 404 (the old one with an empty page); that
      // must not end the look-up, because the season walk (absolute numbering: One Piece, Naruto) comes next
      var $ = load(yield getText(epUrl).catch(function () { return ""; }));
      var links = all($, "button[data-play-url]").map(function (b) { return { url: b.attr("data-play-url"), lang: b.attr("data-language-id"), host: b.attr("data-provider-name") }; })
        .filter(function (l) { return l.url && l.lang && (!globalThis.__gpaKeepButton || globalThis.__gpaKeepButton(l.lang, l.host)); });
      if (!links.length) links = all($, ".hosterSiteVideo ul li").map(function (li) { return { url: li.attr("data-link-target"), lang: li.attr("data-lang-key") }; })
        .filter(function (l) { return l.url; });
      links.sort(function (x, y) { return (ORDER[x.lang] || 0) - (ORDER[y.lang] || 0); });
      return { epUrl: epUrl, $: $, links: links };
    });
  };
})();
`;

// the plugin's own address patterns, made to accept the new addresses (with or without "/stream")
function adapt(code) {
    return code
        .split('/^\\/anime\\/stream\\/[^/]+$/').join('/^\\/anime\\/(?:stream\\/)?[^/]+$/')
        .split('bySlug(BASE, "/anime/stream/", meta)').join('bySlug(BASE, "/anime/", meta)')
        .split('/\\/anime\\/stream\\/([^/]+)/').join('/\\/anime\\/(?:stream\\/)?([^/]+)/');
}
const needed = code => code.includes('var BASE = "https://aniworld.to"') && code.includes('.hosterSiteVideo ul li') && /^function episodePage\(/m.test(code);

module.exports = { PATCH, adapt, needed };
