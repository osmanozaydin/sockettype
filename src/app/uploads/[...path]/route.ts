import { createReadStream } from "fs";
import { stat } from "fs/promises";
import path from "path";
import { Readable } from "stream";
import { NextRequest, NextResponse } from "next/server";
import {
  legacyUploadRoot,
  UPLOAD_FOLDERS,
  UPLOAD_MIME,
  uploadRoot,
} from "@/lib/uploads";

type Ctx = { params: Promise<{ path: string[] }> };

/**
 * /uploads/<klasör>/<dosya> — kalıcı dizindeki yüklenmiş görsel ve videoları servis eder.
 * iOS video oynatıcısı (AVPlayer) bayt aralığı (Range) isteği yaptığı için 206 desteklenir.
 */
export async function GET(request: NextRequest, context: Ctx) {
  const { path: parts } = await context.params;
  if (parts.length !== 2) return notFound();
  const [folder, file] = parts;
  if (
    !(UPLOAD_FOLDERS as readonly string[]).includes(folder) ||
    !/^[a-zA-Z0-9_-]+\.[a-z0-9]{2,5}$/.test(file)
  ) {
    return notFound();
  }
  const ext = file.split(".").pop()!.toLowerCase();
  const type = UPLOAD_MIME[ext];
  if (!type) return notFound();

  for (const root of [uploadRoot(), legacyUploadRoot()]) {
    const full = path.join(root, folder, file);
    let size: number;
    try {
      const info = await stat(full);
      if (!info.isFile()) continue;
      size = info.size;
    } catch {
      continue;
    }

    const headers: Record<string, string> = {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
    if (range && (range[1] || range[2])) {
      let start: number;
      let end: number;
      if (range[1]) {
        start = Number(range[1]);
        end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      } else {
        // bytes=-N → son N bayt
        start = Math.max(0, size - Number(range[2]));
        end = size - 1;
      }
      if (start > end || start >= size) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${size}` },
        });
      }
      return new NextResponse(stream(full, start, end), {
        status: 206,
        headers: {
          ...headers,
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Content-Length": String(end - start + 1),
        },
      });
    }

    return new NextResponse(stream(full, 0, size - 1), {
      headers: { ...headers, "Content-Length": String(size) },
    });
  }
  return notFound();
}

function stream(file: string, start: number, end: number) {
  return Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream<Uint8Array>;
}

function notFound() {
  return new NextResponse(null, { status: 404 });
}
