import { isPictureFile, pictureSrc } from "@/lib/pictures/address";
import { cropOf, isBigEnough, isPictureSize, moveDirection } from "@/lib/pictures/crop";
import { readJpeg } from "@/lib/pictures/jpeg";

describe("the part of a photo that shows", () => {
  it("is always 16:9 and as large as possible", () => {
    expect(cropOf(1600, 900, 0.5)).toEqual({ x: 0, y: 0, width: 1600, height: 900 });
    expect(cropOf(4000, 3000, 0.5)).toEqual({ x: 0, y: 375, width: 4000, height: 2250 });
    expect(cropOf(3200, 900, 0.5)).toEqual({ x: 800, y: 0, width: 1600, height: 900 });
  });
  it("can be moved from one end to the other, and never past them", () => {
    expect(cropOf(4000, 3000, 0).y).toBe(0);
    expect(cropOf(4000, 3000, 1).y).toBe(750);
    expect(cropOf(4000, 3000, 7).y).toBe(750);
    expect(cropOf(3200, 900, 1).x).toBe(1600);
  });
  it("says which way there is something to move", () => {
    expect(moveDirection(3000, 4000)).toBe("up or down");
    expect(moveDirection(3000, 1000)).toBe("left or right");
    expect(moveDirection(1920, 1080)).toBeNull();
    expect(moveDirection(1000, 563)).toBeNull();
  });
  it("needs a photo with enough detail", () => {
    expect(isBigEnough(640, 360)).toBe(true);
    expect(isBigEnough(640, 1000)).toBe(true);
    expect(isBigEnough(639, 1000)).toBe(false);
    expect(isBigEnough(2000, 300)).toBe(false);
  });
  it("arrives at the server in one of two sizes", () => {
    expect(isPictureSize("large", 1600, 900)).toBe(true);
    expect(isPictureSize("large", 1067, 600)).toBe(true); // a photo that isn't very large
    expect(isPictureSize("small", 640, 360)).toBe(true);
    expect(isPictureSize("small", 1600, 900)).toBe(false);
    expect(isPictureSize("large", 1600, 1200)).toBe(false);
    expect(isPictureSize("large", 320, 180)).toBe(false);
  });
});

describe("a picture's address", () => {
  const picture = { activityId: "00000000-0000-4000-c000-000000000001", key: "aaaaaaaa-0000-4000-8000-000000000001" };
  it("contains the club and the picture's own key", () => {
    expect(pictureSrc(picture, "small")).toBe("/pictures/00000000-0000-4000-c000-000000000001/aaaaaaaa-0000-4000-8000-000000000001-small.jpg");
  });
  it("is the only kind of address there is", () => {
    expect(isPictureFile(`${picture.key}-large.jpg`)).toBe(true);
    for (const file of ["large.jpg", `${picture.key}.jpg`, `${picture.key}-large.png`, `../${picture.key}-large.jpg`, `${picture.key}-large.jpg/x`]) expect(isPictureFile(file)).toBe(false);
  });
});

describe("a JPEG file", () => {
  const text = (value: string) => [...value].map((c) => c.charCodeAt(0));
  const part = (marker: number, content: number[]) => [0xff, marker, (content.length + 2) >> 8, (content.length + 2) & 0xff, ...content];
  const start = [0xff, 0xd8];
  const frame = part(0xc0, [8, 900 >> 8, 900 & 0xff, 1600 >> 8, 1600 & 0xff, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  const data = [...part(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]), 1, 2, 3, 0xff, 0xd9];
  const jfif = part(0xe0, text("JFIF\0"));
  const adobe = part(0xee, text("Adobe"));
  const tables = part(0xdb, [0, 1, 2]);

  it("keeps its picture, and loses the place and the time", () => {
    const file = [...start, ...jfif, ...part(0xe1, text("Exif\0\0GPS 41.7 -88.1")), ...part(0xfe, text("taken on a trip")), ...adobe, ...tables, ...part(0xed, text("Photoshop")), ...frame, ...data];
    const read = readJpeg(new Uint8Array(file))!;
    expect([read.width, read.height]).toEqual([1600, 900]);
    expect([...read.bytes]).toEqual([...start, ...jfif, ...adobe, ...tables, ...frame, ...data]);
  });
  it("loses what comes after the picture, such as a short video", () => {
    const read = readJpeg(new Uint8Array([...start, ...frame, ...data, ...text("ftypmp42 a video")]))!;
    expect([...read.bytes]).toEqual([...start, ...frame, ...data]);
  });
  it("is told apart from everything else", () => {
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    const cutOff = [...start, ...frame, ...data.slice(0, -2)];
    for (const file of [[], start, png, text("<html><script>"), [...start, ...text("not really")], [...start, ...jfif, ...data], [...start, ...frame], [...start, 0xff, 0xe1, 0xff, 0xff, 1, 2], cutOff]) {
      expect(readJpeg(new Uint8Array(file))).toBeNull();
    }
  });
});
