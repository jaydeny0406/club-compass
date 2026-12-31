// Checks a picture on the server. The browser already draws every photo again, which leaves out where
// and when it was taken; this makes sure of it.

export type Jpeg = { width: number; height: number; bytes: Uint8Array };

const COMMENT = 0xfe;
const PICTURE_DATA = 0xda;
/** The frame headers hold the size. C4, C8 and CC look like them, but aren't. */
const isFrame = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
/** APP1 to APP15 can hold the camera, the place and the time. APP14 says how to read the colors. */
const isExtra = (marker: number) => marker === COMMENT || (marker >= 0xe1 && marker <= 0xef && marker !== 0xee);

/** The picture's size and a copy without any extra information, or null when it isn't a JPEG. */
export function readJpeg(bytes: Uint8Array): Jpeg | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const kept = [bytes.subarray(0, 2)];
  let size: { width: number; height: number } | null = null;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1]!;
    const end = at + 2 + ((bytes[at + 2]! << 8) | bytes[at + 3]!);
    if (end < at + 4 || end > bytes.length) return null;
    if (isFrame(marker)) {
      if (end < at + 9) return null;
      size = { height: (bytes[at + 5]! << 8) | bytes[at + 6]!, width: (bytes[at + 7]! << 8) | bytes[at + 8]! };
    }
    if (marker === PICTURE_DATA) {
      const stop = endOfPicture(bytes, end);
      if (!size || !stop) return null;
      kept.push(bytes.subarray(at, stop));
      return { ...size, bytes: join(kept) };
    }
    if (!isExtra(marker)) kept.push(bytes.subarray(at, end));
    at = end;
  }
  return null;
}

/** Where the picture ends. Some phones put a video behind that. */
function endOfPicture(bytes: Uint8Array, from: number): number | null {
  for (let i = from; i + 1 < bytes.length; i++) if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) return i + 2;
  return null;
}

function join(parts: Uint8Array[]): Uint8Array {
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}
