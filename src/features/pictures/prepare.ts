// Runs in the browser. Turns a photo into the two pictures the site keeps. A photo is drawn again for
// that, which leaves out everything else in its file, such as the place where it was taken.
import { cropOf, PICTURE_SIZES, type PictureSize } from "@/lib/pictures/crop";

export type Photo = { image: HTMLImageElement; src: string; width: number; height: number };

/** Opens a photo, or throws when this browser can't read it. Close it with `closePhoto`. */
export async function openPhoto(file: File): Promise<Photo> {
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
  } catch (error) {
    URL.revokeObjectURL(image.src);
    throw error;
  }
  return { image, src: image.src, width: image.naturalWidth, height: image.naturalHeight };
}

export const closePhoto = (photo: Photo) => URL.revokeObjectURL(photo.src);

/** Position 0 shows the top or left end of the photo, 1 the other one. */
export async function makePictures(photo: Photo, position: number): Promise<Record<PictureSize, Blob>> {
  return { large: await draw(photo, position, "large"), small: await draw(photo, position, "small") };
}

async function draw(photo: Photo, position: number, size: PictureSize): Promise<Blob> {
  const crop = cropOf(photo.width, photo.height, position);
  const canvas = document.createElement("canvas");
  // A small photo isn't made larger than it is.
  canvas.width = Math.min(PICTURE_SIZES[size].width, Math.round(crop.width));
  canvas.height = Math.round((canvas.width * 9) / 16);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't draw pictures.");
  context.fillStyle = "#fff"; // Behind the see-through parts of a PNG.
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(photo.image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.84, 0.7, 0.5]) {
    const file = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (file && file.size <= PICTURE_SIZES[size].maxBytes) return file;
  }
  throw new Error("This picture stays too large.");
}
