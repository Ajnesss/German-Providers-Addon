// AniWorld / SerienStream: which of the site's episodes is IMDb's season S, episode E?
//
// The server sends these sites "season 1, episode <position in the whole series>". When season 1 on the site is
// shorter, the plugin walks on through the site's seasons (splitSeasonPath). That is right when the site splits the
// series differently from IMDb (One Piece, Naruto, Demon Slayer), but wrong by one or two when IMDb lists a stray
// extra episode in an earlier season while splitting its seasons exactly like the site.
// Found 9 Nov 2026: Yu-Gi-Oh! (tt0249327) has 49 episodes in IMDb's season 2, AniWorld 48; IMDb S4E10
// "My Freaky Valentine (3/3)" is position 155 by IMDb's count, but AniWorld's S4E10 (episode 154) is that episode.
//
// So while walking, the site's own season counts are compared with IMDb's (the hint the server passes along):
//   - the site has season S with at least E episodes, and its seasons before S hold about as many episodes as IMDb's
//     (at most 3 apart): the seasons line up -> the site's own season S, episode E
//   - otherwise the seasons don't line up -> the position in the whole series, as before
// Without a hint (not an anime request with IMDb numbering) the plugin's own walk runs unchanged.
'use strict';

const PATCH = `
;(function () {
  var __gpaOrigSplit = splitSeasonPath;
  splitSeasonPath = function (base, link, season, episode) {
    var store = globalThis.__gpaNumbering, hint = store && store.getStore();
    if (Number(season) === 0) return Promise.resolve(null);   // never walk from the specials into a regular season
    if (!hint || season !== 1 || !hint.imdbCounts) return __gpaOrigSplit(base, link, season, episode);
    return __async(this, null, function* () {
      var counts = [], siteBefore = 0, imdbBefore = 0;
      for (var s = 1; s <= 80; s++) {
        var html = yield getText(base + link + "/staffel-" + s).catch(function () { return ""; });
        var count = new Set(html.match(new RegExp(link + "/staffel-" + s + "/episode-\\\\d+", "g"))).size;
        if (!count) break;
        counts.push(count);
        if (s === hint.season && hint.season > 1) {
          for (var i = 0; i < s - 1; i++) imdbBefore += hint.imdbCounts[i] || 0;
          if (Math.abs(siteBefore - imdbBefore) <= 3 && hint.episode <= count) {
            if (siteBefore !== imdbBefore) console.error("[numbering] " + link + ": seasons line up with IMDb (" + siteBefore + " vs " + imdbBefore + " episodes before season " + s + "), using S" + s + "E" + hint.episode);
            return link + "/staffel-" + s + "/episode-" + hint.episode;
          }
        }
        siteBefore += count;
        // past the position: nothing further to learn
        if (siteBefore >= episode && s >= hint.season) break;
      }
      var rest = episode;
      for (var k = 0; k < counts.length; k++) {
        if (rest <= counts[k]) return k === 0 ? null : link + "/staffel-" + (k + 1) + "/episode-" + rest;
        rest -= counts[k];
      }
      return null;
    });
  };
  try { module.exports.__splitSeasonPath = splitSeasonPath; } catch (e) {}
})();
`;
// a special (season 0), found by its title in the site's own list of specials/films:
// AniWorld lists them at <series>/filme (film-N), SerienStream at <series>/staffel-0 (episode-N).
// Exactly one entry must carry the title (all its words, and the part number if it has one); otherwise nothing.
function installSpecialFinder(sameTitle) {
    globalThis.__gpaSpecial = async function (base, link, getText) {
        const store = globalThis.__gpaNumbering, hint = store && store.getStore();
        if (!hint || !hint.special || !hint.titles || !hint.titles.length) return null;
        let html = '';
        try { html = await getText(base + link + '/staffel-0'); } catch (e) { return null; }
        const esc = link.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rows = String(html).split(/<tr[\s>]/i).slice(1).map(r => {
            // a link (href="...") or, on AniWorld's new site, a clickable row (onclick="window.location='...'")
            const m = r.match(new RegExp('(?:href="|window\\.location=\'?)(' + esc + '/(?:staffel-0/episode-|filme/film-)\\d+)[\'"]'));
            const text = r.split(/<\/tr>/i)[0].replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/\s+/g, ' ')
                .replace(/^\s*(Film|Folge)\s+\d+\s*/i, '').replace(/^\s*\d+\s+/, '');
            return m ? { path: m[1], text } : null;
        }).filter(Boolean);
        const hits = rows.filter(r => hint.titles.some(t => sameTitle(t, r.text, hint.show)));
        const unique = [...new Set(hits.map(h => h.path))];
        if (unique.length !== 1) { console.error('[special] ' + link + ': ' + (unique.length ? 'several' : 'no') + ' entries titled "' + hint.titles[0] + '"'); return null; }
        return unique[0];
    };
}
module.exports = { PATCH, installSpecialFinder };
