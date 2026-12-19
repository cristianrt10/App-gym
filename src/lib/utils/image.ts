/**
 * Client-side photo preparation for meal analysis: phone photos are often 5–15 MB, so they are
 * downscaled (longest edge ≤ 1568 px, the size vision models work best at) and re-encoded as JPEG
 * before upload. Falls back to the original file if the browser can't decode it.
 */
export async function prepareMealPhoto(file: File, maxEdge = 1568, quality = 0.85): Promise<File> {
  if (!file.type.startsWith("image/")) throw new Error("Ese archivo no es una imagen.");
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!blob) throw new Error("encode failed");
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.type) && file.size <= 5 * 1024 * 1024) return file;
    throw new Error("Este formato de foto no se puede leer aquí. Usa una foto JPEG, PNG o WebP.");
  }
}
