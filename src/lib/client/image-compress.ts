"use client";

const MAX_EDGE = 2400;
const SKIP_BELOW = 1.2 * 1024 * 1024;

/**
 * Downscales large photos in the browser before upload (WebP, max 2400px).
 * Formats the browser can't decode (e.g. HEIC on most non-Safari browsers)
 * are sent unchanged; the server still validates every file's signature.
 */
export async function compressImagesInFormData(fd: FormData): Promise<FormData> {
  const out = new FormData();
  for (const [key, value] of fd.entries()) {
    if (value instanceof File && value.size > SKIP_BELOW && /^image\/(jpeg|png|webp)$/.test(value.type)) {
      out.append(key, await downscale(value));
    } else {
      out.append(key, value);
    }
  }
  return out;
}

async function downscale(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}
