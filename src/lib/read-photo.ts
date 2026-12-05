import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

/**
 * A photo from public/, for the content checks. The file name must match exactly, letter case too: a Mac finds
 * IMG_1234.JPG when asked for img_1234.jpg, but the server it deploys to doesn't, and the photo would break there.
 */
export function readPublicPhoto(root: string, path: string): Uint8Array | null {
  const file = join(root, path);
  try {
    if (!readdirSync(dirname(file)).includes(basename(file))) return null;
    return readFileSync(file);
  } catch {
    return null;
  }
}
