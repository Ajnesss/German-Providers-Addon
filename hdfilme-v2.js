// HDFilme's video source moved (found 12 Dec 2026; HDFilme found nothing since about 27 Nov).
//
// HDFilme (now hd-filme.stream) never hosted videos itself: its player came from meinecloud.click, looked up by IMDb id.
// That address now answers 404. The same service is now called DeVideoSRC (devideosrc.co; its player still calls
// itself "meinecloudPlayer") and documents a public embed API for German film and series sites:
//   - film:    https://devideosrc.co/custom/movie/<IMDb id>
//   - episode: https://devideosrc.co/custom/serial/<IMDb id>/<season>/<episode>
//   - the page carries a signed token (data-resolve-token); POST /api/resolve with {type, id, season, episode, mode,
//     token} returns the episode's video host links as JSON (checked 13 Dec 2026: Inception -> dropload, supervideo,
//     mixdrop, doodstream; Game of Thrones S1E1 -> dropload, supervideo)
// The plugin's own host readers then open those links as before (supervideo's new address superplayer.ws is added to
// its reader). Added to the plugin's code only while it still uses meinecloud.click.
'use strict';

const OLD_START = '      const page = `${CLOUD}/${mediaType === "tv" ? "serial" : "movie"}/${meta.imdbId}`;';
const OLD_END = '        links = (res.sources || []).map((s) => s.url);\n      }';
const NEW_BLOCK = `      const page = mediaType === "tv" ? \`https://devideosrc.co/custom/serial/\${meta.imdbId}/\${season}/\${episode}\` : \`https://devideosrc.co/custom/movie/\${meta.imdbId}\`;
      const html = yield getText(page, { headers: { Referer: "https://hd-filme.stream/" } });
      const attr = (n) => (html.match(new RegExp(n + '="([^"]*)"')) || [])[1];
      const token = attr("data-resolve-token");
      if (!token) return [];
      const res = yield postJson("https://devideosrc.co/api/resolve", { type: attr("data-type"), id: attr("data-id"), season: attr("data-season"), episode: attr("data-episode"), mode: "custom", token }, { headers: { Referer: page, Origin: "https://devideosrc.co" } });
      if (!res || res.ok === false) return [];
      const links = (res.sources || []).map((s) => s.url);`;

function needed(code) { return code.includes('var CLOUD = "https://meinecloud.click"') && code.includes(OLD_START) && code.includes(OLD_END); }
function apply(code) {
    const a = code.indexOf(OLD_START), b = code.indexOf(OLD_END, a) + OLD_END.length;
    code = code.slice(0, a) + NEW_BLOCK + code.slice(b);
    code = code.replace('let links;\n', '');
    return code.split('[supervideo, ["supervideo", "dropload",').join('[supervideo, ["supervideo", "superplayer", "dropload",');
}
module.exports = { needed, apply };
