import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

const ALLOWED = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;

export function uploadRoot() {
  return path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "./storage/uploads");
}

/** Saves a user image privately. Returns a path relative to the upload root: `<userId>/<file>`. */
export async function saveImage(userId: string, file: File, prefix: string): Promise<string> {
  const ext = ALLOWED.get(file.type);
  if (!ext) throw new Error("Solo se admiten imágenes JPEG, PNG o WebP.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("La imagen pesa más de 6 MB.");
  const buf = Buffer.from(await file.arrayBuffer());
  // Verify magic bytes — don't trust the declared MIME type.
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isWebp = buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP";
  if (!(isJpeg || isPng || isWebp)) throw new Error("El contenido del archivo no es una imagen válida.");
  const dir = path.join(/*turbopackIgnore: true*/ uploadRoot(), userId);
  await fs.mkdir(dir, { recursive: true });
  const name = `${prefix}-${crypto.randomUUID()}.${ext}`;
  await fs.writeFile(path.join(dir, name), buf);
  return `${userId}/${name}`;
}

export async function deleteImage(rel: string) {
  const full = path.resolve(uploadRoot(), rel);
  if (!full.startsWith(uploadRoot() + path.sep)) return;
  await fs.rm(full, { force: true });
}
