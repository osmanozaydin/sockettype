import path from "path";

export const UPLOAD_FOLDERS = ["news", "social", "avatars", "stories"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

/**
 * Yüklemeler kalıcı veri dizinine yazılır (Docker'da /app/data/uploads —
 * veritabanıyla aynı volume). `public/` altına çalışma zamanında yazılan
 * dosyaları `next start` servis etmez ve her deploy'da silinirler.
 */
export function uploadRoot() {
  return process.env.UPLOAD_DIR?.trim() || path.join(process.cwd(), "data", "uploads");
}

/** Eski sürümün yazdığı konum (geriye dönük okuma için). */
export function legacyUploadRoot() {
  return path.join(process.cwd(), "public", "uploads");
}

export const UPLOAD_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

export const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 60 * 1024 * 1024;

/** MIME türünden dosya uzantısı; desteklenmeyen tür için null. */
export function extensionFor(mime: string): { ext: string; kind: "image" | "video" } | null {
  const m = mime.toLowerCase().split(";")[0].trim();
  switch (m) {
    case "image/png":
      return { ext: "png", kind: "image" };
    case "image/jpeg":
    case "image/jpg":
      return { ext: "jpg", kind: "image" };
    case "image/webp":
      return { ext: "webp", kind: "image" };
    case "image/gif":
      return { ext: "gif", kind: "image" };
    case "video/mp4":
      return { ext: "mp4", kind: "video" };
    case "video/quicktime":
      return { ext: "mov", kind: "video" };
    case "video/webm":
      return { ext: "webm", kind: "video" };
    default:
      return null;
  }
}
