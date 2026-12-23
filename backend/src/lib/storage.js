import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { randomToken } from "./crypto.js";

/**
 * Local-disk file storage. Swap for an S3-compatible implementation with the
 * same three methods in production if files must survive server rebuilds.
 */
export function createLocalStorage(dir) {
  const root = path.resolve(dir);
  fs.mkdirSync(root, { recursive: true });
  const resolve = (key) => {
    const full = path.resolve(root, key);
    if (!full.startsWith(root + path.sep)) throw new Error("Invalid storage key");
    return full;
  };
  return {
    async put(buffer, ext = "") {
      const key = `${new Date().toISOString().slice(0, 7)}/${randomToken(18)}${ext}`;
      await fsp.mkdir(path.dirname(resolve(key)), { recursive: true });
      await fsp.writeFile(resolve(key), buffer);
      return key;
    },
    stream: (key) => fs.createReadStream(resolve(key)),
    async remove(key) {
      await fsp.rm(resolve(key), { force: true });
    },
  };
}
