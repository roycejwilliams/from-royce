import { BASE_URL } from "@/lib/api";

// Shapes match the real Apple Music Catalog API "Songs" and "Playlists"
// resources (https://api.music.apple.com/v1/catalog/{storefront}/playlists/{id}?include=tracks)
// so swapping MOCK_PLAYLIST for a live fetchPlaylist() response is a drop-in change.
export type AppleMusicTrack = {
  id: string;
  attributes: {
    name: string;
    artistName: string;
    url: string;
    artwork: { url: string; width: number; height: number };
    previews: { url: string }[];
  };
};

export type AppleMusicPlaylist = {
  id: string;
  // Set only on the committed snapshot (ISO 8601), never on a live refresh.
  capturedAt?: string;
  attributes: {
    name: string;
    url: string;
    artwork: { url: string; width: number; height: number };
  };
  relationships: {
    tracks: { data: AppleMusicTrack[] };
  };
};

export const PLAYLIST_ID = "pl.u-mJy88g8szGyjKyd";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Playlist snapshot · 2 Dec 2026" from the snapshot's capturedAt, formatted in
// UTC by hand so server and browser render the same text (no Intl locale drift).
export function playlistLabel(playlist: AppleMusicPlaylist, snapshot: boolean): string {
  const captured = snapshot && playlist.capturedAt ? new Date(playlist.capturedAt) : null;
  if (captured && !Number.isNaN(captured.getTime())) {
    return `Playlist snapshot · ${captured.getUTCDate()} ${MONTHS[captured.getUTCMonth()]} ${captured.getUTCFullYear()}`;
  }
  return snapshot ? "Playlist snapshot" : `${playlist.attributes.name} playlist`;
}

export async function fetchPlaylist(id: string): Promise<{ playlist: AppleMusicPlaylist; snapshot: boolean }> {
  const res = await fetch(`${BASE_URL}/api/apple-music/playlist/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`Apple Music playlist unavailable (${res.status})`);
  return await res.json();
}
