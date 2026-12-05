// Puts the pictures of video/photos/found/ (made with AI, kept locally; see video/README.md) on
// the demo's found items, through the API as the app does: a large and a small JPEG. Only items
// without a photo; without the pictures nothing changes and the items keep their coloured tiles.
// Used by screenshots.mjs and the lost and found video.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const FOUND_PICTURES = 'video/photos/found';

const slug = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

/** The picture made for a found item with this description, if there is one. */
export const foundPicture = (description) => {
  const file = join(FOUND_PICTURES, `${slug(description)}.jpg`);
  return existsSync(file) ? file : undefined;
};

/** A JPEG scaled down to at most `side` pixels, as base64, like the app's photo picker makes it. */
function scaled(file, side) {
  const out = join(tmpdir(), `klasbak-found-${process.pid}-${side}.jpg`);
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-y',
    '-i',
    file,
    '-vf',
    `scale='min(${side},iw)':'min(${side},ih)':force_original_aspect_ratio=decrease`,
    '-q:v',
    '4',
    out,
  ]);
  const data = readFileSync(out).toString('base64');
  rmSync(out);
  return data;
}

export async function addFoundPhotos(base) {
  const headers = { authorization: 'Dev admin', 'content-type': 'application/json' };
  const items = await (await fetch(`${base}/api/lost-found/items`, { headers })).json();
  let added = 0;
  for (const item of items) {
    const file = !item.photoKey && item.description && foundPicture(item.description);
    if (!file) continue;
    const response = await fetch(`${base}/api/lost-found/items/${item.id}/photo`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({ image: scaled(file, 1280), small: scaled(file, 480) }),
    });
    if (!response.ok) throw new Error(`Photo for ${item.description}: ${response.status}`);
    added++;
  }
  return added;
}
