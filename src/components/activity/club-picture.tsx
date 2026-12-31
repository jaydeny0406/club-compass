import clsx from "clsx";
import { pictureSrc, type ClubPicture as Picture } from "@/lib/pictures/address";
import { PICTURE_SIZES, type PictureSize } from "@/lib/pictures/crop";

/** A club's picture. Its box has the right size from the start, so nothing jumps while it loads. */
export function ClubPicture({ picture, size, alt, className }: { picture: Picture; size: PictureSize; alt: string; className?: string }) {
  const { width, height } = PICTURE_SIZES[size];
  return (
    // eslint-disable-next-line @next/next/no-img-element -- It already has the right size, and only someone who is signed in can load it.
    <img
      src={pictureSrc(picture, size)}
      alt={alt}
      width={width}
      height={height}
      loading={size === "small" ? "lazy" : undefined}
      decoding="async"
      className={clsx("block aspect-video w-full bg-canvas object-cover", className)}
    />
  );
}
