import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth";

const schema = z.object({
  dataUrl: z.string().min(32).max(8_000_000),
  folder: z.enum(["news", "social", "avatars", "stories"]).default("social"),
});

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const body = schema.parse(await request.json());
    if (body.folder === "news") {
      const admin = await requireAdmin();
      if (!admin) {
        return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
      }
    }

    const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,(.+)$/i.exec(
      body.dataUrl,
    );
    if (!match) {
      return NextResponse.json(
        { error: "Geçersiz görsel (png/jpeg/webp/gif)" },
        { status: 400 },
      );
    }

    const mime = match[1].toLowerCase();
    const ext =
      mime.includes("png")
        ? "png"
        : mime.includes("webp")
          ? "webp"
          : mime.includes("gif")
            ? "gif"
            : "jpg";
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.byteLength > 4.5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Görsel 4.5 MB’dan küçük olmalı" },
        { status: 400 },
      );
    }

    const dir = path.join(process.cwd(), "public", "uploads", body.folder);
    await mkdir(dir, { recursive: true });
    const filename = `${randomUUID()}.${ext}`;
    await writeFile(path.join(dir, filename), buffer);
    const url = `/uploads/${body.folder}/${filename}`;
    return NextResponse.json({ url });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz yükleme" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Yükleme başarısız" }, { status: 500 });
  }
}
