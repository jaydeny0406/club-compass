import type { PictureSize } from "./crop";

export const PICTURE_BUCKET = "club-pictures";

/** A club's picture: its file names and web addresses contain this key. */
export type ClubPicture = { activityId: string; key: string };

export const pictureFile = ({ activityId, key }: ClubPicture, size: PictureSize) => `${activityId}/${key}-${size}.jpg`;
export const pictureSrc = (picture: ClubPicture, size: PictureSize) => `/pictures/${pictureFile(picture, size)}`;
export const isPictureFile = (file: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}-(large|small)\.jpg$/.test(file);
