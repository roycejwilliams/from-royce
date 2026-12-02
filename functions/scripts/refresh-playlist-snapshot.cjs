// Regenerates the one playlist snapshot (functions/src/lib/playlistSnapshot.json)
// from the live Apple Music page and iTunes Lookup, using the same validated
// refresh() the server runs. The Next client imports this same file, so there is
// no second copy to keep in sync. Usage: node functions/scripts/refresh-playlist-snapshot.cjs
const fs = require("node:fs");
const path = require("node:path");

const OUT = path.join(__dirname, "../src/lib/playlistSnapshot.json");
// publicPlaylist.js requires the snapshot at load time; seed an empty one on first run.
if (!fs.existsSync(OUT)) fs.writeFileSync(OUT, "{}\n");
const { refresh } = require("../src/lib/publicPlaylist");

refresh().then(({ playlist }) => {
  const tracks = playlist.relationships.tracks.data;
  const snapshot = { capturedAt: new Date().toISOString(), ...playlist };
  fs.writeFileSync(OUT, JSON.stringify(snapshot, null, 2) + "\n");
  const withoutPreview = tracks.filter((t) => t.attributes.previews.length === 0).length;
  console.log(`Wrote ${path.relative(process.cwd(), OUT)}: "${playlist.attributes.name}", ${tracks.length} tracks, ${withoutPreview} without a preview.`);
}).catch((error) => { console.error(error); process.exit(1); });
