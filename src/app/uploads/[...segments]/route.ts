import path from "node:path";
import fs from "node:fs/promises";

export const runtime = "nodejs";
// Catch-all is inherently dynamic; never try to prerender these at build.
export const dynamic = "force-dynamic";

// User photos are written to public/uploads at *runtime* (see api/upload). In
// production, `next start` only serves files from public/ that existed at BUILD
// time, so every photo uploaded after the last build 404s — which in turn makes
// the image optimizer report "isn't a valid image". This handler reads the file
// straight off disk and serves it with a long, immutable cache. Filenames are
// unique (timestamp + random hex), so the bytes never change for a given URL.
const UPLOAD_ROOT = path.resolve(process.cwd(), "public", "uploads");

const CONTENT_TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ segments: string[] }> }
) {
  const { segments } = await params;
  if (!segments || segments.length === 0) {
    return new Response("Not found", { status: 404 });
  }

  // Reject anything that could escape the uploads root before touching the fs.
  const bad = segments.some(
    (s) =>
      !s ||
      s === "." ||
      s === ".." ||
      s.includes("/") ||
      s.includes("\\") ||
      s.includes("\0")
  );
  if (bad) {
    return new Response("Bad request", { status: 400 });
  }

  const full = path.resolve(UPLOAD_ROOT, ...segments);
  if (full !== UPLOAD_ROOT && !full.startsWith(UPLOAD_ROOT + path.sep)) {
    return new Response("Forbidden", { status: 403 });
  }

  const type = CONTENT_TYPES[path.extname(full).toLowerCase()];
  if (!type) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const data = await fs.readFile(full);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": type,
        "Content-Length": String(data.byteLength),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
