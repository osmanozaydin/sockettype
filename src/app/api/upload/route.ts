import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth";
import {
  extensionFor,
  IMAGE_MAX_BYTES,
  UPLOAD_FOLDERS,
  uploadRoot,
  VIDEO_MAX_BYTES,
  type UploadFolder,
} from "@/lib/uploads";

const jsonSchema = z.object({
  dataUrl: z.string().min(32).max(12_000_000),
  folder: z.enum(UPLOAD_FOLDERS).default("social"),
});

/**
 * Görsel/video yükleme. İki biçim kabul edilir:
 *  - JSON `{ dataUrl, folder }` (küçük görseller, eski istemciler)
 *  - multipart/form-data `file` + `folder` (videolar ve büyük görseller)
 * Video yalnızca hikayeler için kabul edilir.
 */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    let folder: UploadFolder;
    let mime: string;
    let buffer: Buffer;

    if ((request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      const parsedFolder = z.enum(UPLOAD_FOLDERS).safeParse(form.get("folder") ?? "social");
      if (!(file instanceof File) || !parsedFolder.success) {
        return NextResponse.json({ error: "Geçersiz yükleme" }, { status: 400 });
      }
      folder = parsedFolder.data;
      mime = file.type || guessMime(file.name);
      buffer = Buffer.from(await file.arrayBuffer());
    } else {
      const body = jsonSchema.parse(await request.json());
      const match = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(body.dataUrl);
      if (!match) {
        return NextResponse.json({ error: "Geçersiz dosya" }, { status: 400 });
      }
      folder = body.folder;
      mime = match[1];
      buffer = Buffer.from(match[2], "base64");
    }

    if (folder === "news") {
      const admin = await requireAdmin();
      if (!admin) {
        return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
      }
    }

    const type = extensionFor(mime);
    if (!type || (type.kind === "video" && folder !== "stories")) {
      return NextResponse.json(
        {
          error:
            folder === "stories"
              ? "Desteklenmeyen dosya (jpg/png/webp/gif ya da mp4/mov)"
              : "Geçersiz görsel (png/jpeg/webp/gif)",
        },
        { status: 400 },
      );
    }
    const max = type.kind === "video" ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES;
    if (buffer.byteLength === 0 || buffer.byteLength > max) {
      return NextResponse.json(
        {
          error:
            type.kind === "video" ? "Video 60 MB’dan küçük olmalı" : "Görsel 8 MB’dan küçük olmalı",
        },
        { status: 400 },
      );
    }

    const dir = path.join(uploadRoot(), folder);
    await mkdir(dir, { recursive: true });
    const filename = `${randomUUID()}.${type.ext}`;
    await writeFile(path.join(dir, filename), buffer);
    return NextResponse.json({ url: `/uploads/${folder}/${filename}`, kind: type.kind });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz yükleme" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Yükleme başarısız" }, { status: 500 });
  }
}

function guessMime(name: string) {
  const ext = name.split(".").pop()?.toLowerCase();
  return (
    {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
      gif: "image/gif",
      heic: "image/heic",
      mp4: "video/mp4",
      m4v: "video/mp4",
      mov: "video/quicktime",
      webm: "video/webm",
    } as Record<string, string>
  )[ext ?? ""] ?? "";
}
