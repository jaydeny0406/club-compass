// Every club picture is 16:9. This works out which part of a photo shows.

export const PICTURE_SIZES = {
  /** On the club page. */
  large: { width: 1600, height: 900, maxBytes: 1_200_000 },
  /** On the cards in Explore and Saved Activities. */
  small: { width: 640, height: 360, maxBytes: 250_000 },
} as const;
export type PictureSize = keyof typeof PICTURE_SIZES;

export type Crop = { x: number; y: number; width: number; height: number };

const RATIO = 16 / 9;

/** Which way a photo can be moved in the frame, or null when it fits exactly. */
export function moveDirection(width: number, height: number): "up or down" | "left or right" | null {
  const ratio = width / height / RATIO;
  if (Math.abs(ratio - 1) < 0.01) return null;
  return ratio < 1 ? "up or down" : "left or right";
}

/** The part of a photo that shows. Position 0 is its top or left end, 1 the other one. */
export function cropOf(width: number, height: number, position: number): Crop {
  const w = Math.min(width, height * RATIO);
  const h = Math.min(height, width / RATIO);
  const at = Math.min(Math.max(position, 0), 1);
  return { x: (width - w) * at, y: (height - h) * at, width: w, height: h };
}

/** A photo must be at least as sharp as the small picture. */
export const isBigEnough = (width: number, height: number) => cropOf(width, height, 0).width >= PICTURE_SIZES.small.width;

/** Whether a file that arrived at the server can be one of ours. */
export function isPictureSize(size: PictureSize, width: number, height: number): boolean {
  const { width: most } = PICTURE_SIZES[size];
  return width >= PICTURE_SIZES.small.width && width <= most && Math.abs(height - width / RATIO) <= 1;
}
