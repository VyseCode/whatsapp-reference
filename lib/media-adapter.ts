import { promises as fs } from "node:fs";
import path from "node:path";

export type StoredObject = {
  path: string;
  bytes: Buffer;
};

export interface MediaAdapter {
  put(id: string, bytes: Buffer): Promise<string>;
  read(location: string): Promise<Buffer>;
  remove(location: string): Promise<void>;
}

const mediaDir = path.resolve(
  /* turbopackIgnore: true */ process.env.MEDIA_DIR || "./.media",
);

export const localMediaAdapter: MediaAdapter = {
  async put(id, bytes) {
    await fs.mkdir(mediaDir, { recursive: true, mode: 0o700 });
    const location = path.join(mediaDir, id);
    await fs.writeFile(location, bytes, { mode: 0o600 });
    return location;
  },
  async read(location) {
    if (!location.startsWith(mediaDir)) {
      throw new Error("Media path outside the storage root");
    }
    return fs.readFile(location);
  },
  async remove(location) {
    if (!location.startsWith(mediaDir)) {
      throw new Error("Media path outside the storage root");
    }
    await fs.unlink(location).catch(() => undefined);
  },
};

export const mediaAdapter: MediaAdapter = localMediaAdapter;

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function sniffImage(bytes: Buffer): string | null {
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    bytes.length >= 6 &&
    ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString("ascii"))
  ) {
    return "image/gif";
  }
  return null;
}
