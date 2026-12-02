// Apple Music's public page serialization is not a supported API. Validate each
// refresh and keep a known-good snapshot; never pass arbitrary page URLs through.
// playlistSnapshot.json is the single copy: the Next client imports this file too.
// Regenerate it with `node functions/scripts/refresh-playlist-snapshot.cjs`.
const fallback = require("./playlistSnapshot.json");
const PLAYLIST_ID = "pl.u-mJy88g8szGyjKyd";
const PAGE_URL = "https://music.apple.com/us/playlist/winter/pl.u-mJy88g8szGyjKyd";
const CACHE_MS = 60 * 60 * 1000;
let cached = { playlist: fallback, snapshot: true, expires: 0 };
let inflight;
const timeout = (ms) => AbortSignal.timeout(ms);
function artwork(value) {
  const template = value?.dictionary?.url;
  if (typeof template !== "string") throw Error("Missing artwork");
  const url = template.replace("{w}x{h}", "600x600").replace("{f}", "jpg");
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || !/^is\d+-ssl\.mzstatic\.com$/.test(parsed.hostname)) throw Error("Invalid artwork origin");
  return { url, width: 600, height: 600 };
}
// Structural problems (page schema, wrong playlist, bad IDs, bad artwork, empty
// list) throw and keep the last known good playlist. Per-track catalog gaps do
// not: a track missing from iTunes Lookup, or whose catalog name differs from the
// page title, keeps its page title/artist/artwork/link and simply has no preview.
async function refresh() {
  const pageRes = await fetch(PAGE_URL, { signal: timeout(12000), headers: { Accept: "text/html" } });
  if (!pageRes.ok) throw Error(`Playlist page ${pageRes.status}`);
  const html = await pageRes.text();
  const serialized = html.match(/<script\b(?=[^>]*\bid="serialized-server-data")(?=[^>]*\btype="application\/json")[^>]*>([\s\S]*?)<\/script>/);
  if (!serialized) throw Error("Playlist page schema changed");
  const sections = JSON.parse(serialized[1])?.data?.[0]?.data?.sections;
  if (!Array.isArray(sections)) throw Error("Missing playlist sections");
  const header = sections.find((s) => s.itemKind === "containerDetailHeaderLockup")?.items?.[0];
  const list = sections.find((s) => s.itemKind === "trackLockup")?.items;
  if (header?.contentDescriptor?.identifiers?.storeAdamID !== PLAYLIST_ID ||
      header?.contentDescriptor?.url !== PAGE_URL ||
      typeof header.title !== "string" || !header.title ||
      !Array.isArray(list) || list.length < 1 || list.length > 500) throw Error("Invalid or incomplete playlist");
  // The server-rendered page may carry only the first page of a long playlist
  // (the web app fetches the rest client-side). Fewer tracks than trackCount is
  // shown as-is; more tracks than trackCount means the page is not what we expect.
  if (!Number.isInteger(header.trackCount) || header.trackCount < list.length) throw Error("Invalid track count");
  if (header.trackCount > list.length)
    console.warn(`Public playlist page lists ${list.length} of ${header.trackCount} tracks; showing those.`);
  const ids = list.map((t) => t.contentDescriptor?.identifiers?.storeAdamID);
  if (ids.some((id) => !/^\d+$/.test(String(id))) || new Set(ids).size !== ids.length)
    throw Error("Invalid track IDs");
  const byId = new Map();
  // iTunes Lookup has a practical URL-length limit. Chunk growing playlists.
  // Chunks are independent, so look them up in parallel.
  const chunks = [];
  for (let offset = 0; offset < ids.length; offset += 50) chunks.push(ids.slice(offset, offset + 50));
  const results = await Promise.all(chunks.map(async (chunk) => {
    const lookup = new URL("https://itunes.apple.com/lookup");
    lookup.searchParams.set("id", chunk.join(","));
    lookup.searchParams.set("country", "us");
    lookup.searchParams.set("entity", "song");
    const lookupRes = await fetch(lookup, { signal: timeout(12000) });
    if (!lookupRes.ok) throw Error(`Preview lookup ${lookupRes.status}`);
    return (await lookupRes.json()).results || [];
  }));
  for (const track of results.flat()) byId.set(String(track.trackId), track);
  const tracks = list.map((t) => {
    const id = String(t.contentDescriptor.identifiers.storeAdamID);
    const trackUrl = t.contentDescriptor.url;
    if (typeof t.title !== "string" || !t.title || typeof t.artistName !== "string" || !t.artistName ||
        typeof trackUrl !== "string" || !trackUrl.startsWith("https://music.apple.com/us/")) throw Error("Invalid track metadata");
    const catalog = byId.get(id);
    const preview = catalog && String(catalog.trackName) === t.title ? catalog.previewUrl : undefined;
    const validPreview = typeof preview === "string" && /^https:\/\/audio-ssl\.itunes\.apple\.com\//.test(preview);
    if (!validPreview) console.warn(`Public playlist track ${id} has no matching preview; listing it without one.`);
    return { id, attributes: {
      name: t.title, artistName: t.artistName, url: trackUrl,
      artwork: artwork(t.artwork), previews: validPreview ? [{ url: preview }] : [],
    } };
  });
  return { playlist: { id: PLAYLIST_ID,
    attributes: { name: header.title, url: PAGE_URL, artwork: artwork(header.artwork) },
    relationships: { tracks: { data: tracks } } }, snapshot: false };
}
async function getPublicPlaylist() {
  if (Date.now() < cached.expires) return cached;
  if (!inflight) inflight = refresh().then((result) => {
    cached = { ...result, expires: Date.now() + CACHE_MS };
    return cached;
  }).catch((error) => {
    console.error("Public playlist refresh failed; keeping last known good:", error);
    cached.expires = Date.now() + 5 * 60 * 1000;
    return cached;
  }).finally(() => { inflight = undefined; });
  return inflight;
}
module.exports = { getPublicPlaylist, refresh, PLAYLIST_ID, PAGE_URL };
