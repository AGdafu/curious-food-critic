// Client-side image downscaling. Runs in the browser BEFORE upload so phones
// send a few hundred KB instead of multi-MB originals — the single biggest win
// for "上传慢". The server (api/upload) still re-encodes for safety, but on an
// already-small image that work is cheap.
//
// Returns the ORIGINAL file unchanged for anything we can't or shouldn't touch
// (non-images, GIFs, already-small files, HEIC, or any decode/encode failure)
// so the upload flow never hard-fails here — the server-side pipeline is the
// real safety net.

const MAX_EDGE = 1600; // cap longest edge (px) — matches the server pipeline
const SKIP_BELOW_BYTES = 500 * 1024; // under ~500KB it isn't worth re-encoding
const WEBP_QUALITY = 0.82;

export async function prepareImageForUpload(file: File): Promise<File> {
  // Only touch raster images; never re-encode GIFs (would flatten animation).
  if (!file.type.startsWith("image/")) return file;
  if (file.type === "image/gif") return file;
  if (file.size < SKIP_BELOW_BYTES) return file;
  if (typeof document === "undefined") return file;
  if (typeof createImageBitmap !== "function") return file;

  try {
    // imageOrientation:'from-image' bakes EXIF rotation into the pixels so the
    // output is upright — mirrors sharp's .rotate() on the server.
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    });
    const { width, height } = bitmap;
    const longest = Math.max(width, height);
    const scale = longest > MAX_EDGE ? MAX_EDGE / longest : 1;
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", WEBP_QUALITY)
    );

    // toBlob can return null, or a browser may ignore the webp request and hand
    // back PNG; if the result isn't a smaller webp, keep the original.
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) {
      return file;
    }

    const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], name, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    // HEIC and other formats the browser can't decode land here — let the
    // server handle the original bytes.
    return file;
  }
}
