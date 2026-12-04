import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import sharp from "sharp";

export const runtime = "nodejs";

const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");
const MAX_INPUT_BYTES = 8 * 1024 * 1024; // accept up to 8MB from the client
const MAX_DIM = 1600; // cap longest edge (px) — plenty for phone viewing
const WEBP_QUALITY = 80;

export async function POST(req: Request) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "请先登录" }, { status: 401 });
  }
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "缺少文件" }, { status: 400 });
  }
  if (file.size > MAX_INPUT_BYTES) {
    return NextResponse.json({ error: "图片不能超过 8MB" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "只允许图片" }, { status: 400 });
  }

  const userDir = path.join(UPLOAD_ROOT, session.userId);
  await fs.mkdir(userDir, { recursive: true });
  const base = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const input = Buffer.from(await file.arrayBuffer());

  // Animated GIFs: keep the original so the animation survives (the pipeline
  // below would flatten it to a single frame). Everything else → auto-rotate by
  // EXIF, downscale to fit MAX_DIM, and re-encode to WebP. This turns typical
  // multi-MB phone photos into a few hundred KB and strips EXIF/GPS metadata.
  if (file.type === "image/gif") {
    const filename = `${base}.gif`;
    await fs.writeFile(path.join(userDir, filename), input);
    return NextResponse.json({ url: `/uploads/${session.userId}/${filename}` });
  }

  try {
    const out = await sharp(input, { failOn: "none" })
      .rotate()
      .resize(MAX_DIM, MAX_DIM, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer();
    const filename = `${base}.webp`;
    await fs.writeFile(path.join(userDir, filename), out);
    return NextResponse.json({ url: `/uploads/${session.userId}/${filename}` });
  } catch {
    // Decode failed (corrupt or unsupported codec): store the original bytes so
    // the upload never hard-fails on the user.
    const ext =
      (file.name.split(".").pop() ?? "jpg")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "")
        .slice(0, 5) || "jpg";
    const filename = `${base}.${ext}`;
    await fs.writeFile(path.join(userDir, filename), input);
    return NextResponse.json({ url: `/uploads/${session.userId}/${filename}` });
  }
}
