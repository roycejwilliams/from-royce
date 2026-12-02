const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

const { refresh, PLAYLIST_ID, PAGE_URL } = require('../functions/src/lib/publicPlaylist');
const snapshot = require('../functions/src/lib/playlistSnapshot.json');

const art = (n) => ({ dictionary: { url: `https://is1-ssl.mzstatic.com/image/thumb/${n}/{w}x{h}bb.{f}` } });
const pageTrack = (id, title) => ({
  title, artistName: `Artist ${id}`, artwork: art(id),
  contentDescriptor: { identifiers: { storeAdamID: id }, url: `https://music.apple.com/us/album/x/1?i=${id}` },
});
function page({ id = PLAYLIST_ID, url = PAGE_URL, trackCount, tracks }) {
  const data = { data: [{ data: { sections: [
    { itemKind: 'containerDetailHeaderLockup', items: [{ title: 'Winter', trackCount: trackCount ?? tracks.length, artwork: art('cover'),
      contentDescriptor: { identifiers: { storeAdamID: id }, url } }] },
    { itemKind: 'trackLockup', items: tracks },
  ] } }] };
  return `<html><script type="application/json" id="serialized-server-data">${JSON.stringify(data)}</script></html>`;
}
const preview = (id) => `https://audio-ssl.itunes.apple.com/itunes-assets/${id}.m4a`;
function mockFetch(html, lookupResults) {
  global.fetch = async (target) => String(target).startsWith('https://itunes.apple.com/lookup')
    ? { ok: true, json: async () => ({ results: lookupResults }) }
    : { ok: true, text: async () => html };
}

(async () => {
  const warn = console.warn; console.warn = () => {};
  try {
    // A track missing from Lookup and one whose catalog name differs both stay listed, without previews.
    const tracks = [pageTrack('1', 'Alpha'), pageTrack('2', 'Beta'), pageTrack('3', 'Gamma')];
    mockFetch(page({ tracks }), [
      { trackId: 1, trackName: 'Alpha', previewUrl: preview(1) },
      { trackId: 3, trackName: 'Gamma (Remastered)', previewUrl: preview(3) },
    ]);
    const { playlist, snapshot: isSnapshot } = await refresh();
    assert.equal(isSnapshot, false);
    const out = playlist.relationships.tracks.data;
    assert.deepEqual(out.map((t) => t.id), ['1', '2', '3']);
    assert.deepEqual(out[0].attributes.previews, [{ url: preview(1) }]);
    assert.deepEqual(out[1].attributes.previews, []);
    assert.deepEqual(out[2].attributes.previews, []);
    assert.equal(out[1].attributes.name, 'Beta');
    assert.equal(out[1].attributes.url, 'https://music.apple.com/us/album/x/1?i=2');
    assert.match(out[1].attributes.artwork.url, /^https:\/\/is1-ssl\.mzstatic\.com\//);

    // A paginated page (fewer tracks than trackCount) shows what it has.
    mockFetch(page({ tracks, trackCount: 250 }), []);
    assert.equal((await refresh()).playlist.relationships.tracks.data.length, 3);

    // Structural problems still fail the refresh so the last known good stays.
    mockFetch(page({ tracks, id: 'pl.other' }), []);
    await assert.rejects(refresh, /Invalid or incomplete playlist/);
    mockFetch(page({ tracks: [] }), []);
    await assert.rejects(refresh, /Invalid or incomplete playlist/);
    mockFetch(page({ tracks, trackCount: 2 }), []);
    await assert.rejects(refresh, /Invalid track count/);
    mockFetch(page({ tracks: [pageTrack('x1', 'Bad')] }), []);
    await assert.rejects(refresh, /Invalid track IDs/);
    mockFetch(page({ tracks: [{ ...pageTrack('4', 'Bad art'), artwork: { dictionary: { url: 'https://evil.example/{w}x{h}.{f}' } } }] }), []);
    await assert.rejects(refresh, /Invalid artwork origin/);
    mockFetch('<html>no data</html>', []);
    await assert.rejects(refresh, /schema changed/);
  } finally { console.warn = warn; }

  // One snapshot file: the client imports the Functions copy and no second copy exists.
  assert.equal(fs.existsSync('src/lib/playlistSnapshot.json'), false);
  assert.equal(fs.existsSync('src/lib/intuitionSnapshot.json'), false);
  assert.match(fs.readFileSync('src/components/musicPlayer.tsx', 'utf8'), /from "\.\.\/\.\.\/functions\/src\/lib\/playlistSnapshot\.json"/);
  assert.equal(snapshot.id, PLAYLIST_ID);
  assert.equal(snapshot.attributes.url, PAGE_URL);
  assert.ok(snapshot.relationships.tracks.data.length > 0);
  assert.ok(!Number.isNaN(Date.parse(snapshot.capturedAt)), 'snapshot needs an ISO capturedAt');

  // The label comes from capturedAt, and client and server agree on the playlist id.
  const src = fs.readFileSync('src/lib/appleMusic.ts', 'utf8');
  const exports = {};
  vm.runInNewContext(ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText,
    { exports, require: () => ({ BASE_URL: '' }) });
  assert.equal(exports.PLAYLIST_ID, PLAYLIST_ID);
  const pl = (capturedAt) => ({ ...snapshot, capturedAt });
  assert.equal(exports.playlistLabel(pl('2026-09-29T12:00:00Z'), true), 'Playlist snapshot · 29 Sep 2026');
  assert.equal(exports.playlistLabel(pl('2026-12-31T23:59:00Z'), true), 'Playlist snapshot · 31 Dec 2026');
  assert.equal(exports.playlistLabel(pl(undefined), true), 'Playlist snapshot');
  assert.equal(exports.playlistLabel(pl('2026-09-29T12:00:00Z'), false), `${snapshot.attributes.name} playlist`);
  const d = new Date(snapshot.capturedAt);
  assert.equal(exports.playlistLabel(snapshot, true),
    `Playlist snapshot · ${d.getUTCDate()} ${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getUTCMonth()]} ${d.getUTCFullYear()}`);

  console.log('public playlist refresh tolerance, structural failures, single snapshot and capturedAt label tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
