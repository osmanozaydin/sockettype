import { compressImage, compressVideo } from "@/lib/media-compress";
import type { SharedRoute } from "@/lib/post-route";

export type SocialUser = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};

export type PostItem = {
  id: string;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  savedByMe?: boolean;
  stations?: Array<{ id: number; name: string; brand: string | null }>;
  brands?: Array<{ id: string; name: string }>;
  route?: SharedRoute | null;
  club?: { key: string; name: string } | null;
  hashtags: string[];
  topics: Array<{ id: string; name: string; slug: string }>;
  user: SocialUser;
};

export type CommentItem = {
  id: string;
  text: string;
  createdAt: string;
  user: SocialUser;
  canDelete: boolean;
};

export type { StoryOverlay } from "@/lib/stories";
import type { StoryOverlay } from "@/lib/stories";

export type StoryItem = {
  id: string;
  imageUrl: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  overlays?: StoryOverlay[];
  text: string | null;
  createdAt?: string;
};

export type StoryGroup = {
  user: SocialUser;
  stories: StoryItem[];
};

/**
 * Dosyayı (görsel/video) multipart olarak yükler. Büyük görseller ve videolar
 * önce tarayıcıda küçültülür.
 */
export async function uploadFile(
  input: File,
  folder: "social" | "stories" | "avatars",
  onProgress?: (ratio: number) => void,
) {
  const file = input.type.startsWith("video/")
    ? await compressVideo(input, onProgress)
    : await compressImage(input, folder === "stories" ? "story" : folder === "avatars" ? "avatar" : "post");
  const isVideo = file.type.startsWith("video/");
  const max = isVideo ? 60 * 1024 * 1024 : 8 * 1024 * 1024;
  if (file.size > max) {
    throw new Error(isVideo ? "Video en fazla 60 MB olabilir" : "Görsel en fazla 8 MB olabilir");
  }
  const form = new FormData();
  form.append("file", file);
  form.append("folder", folder);
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Yükleme başarısız");
  return data.url as string;
}

export async function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Dosya okunamadı"));
    reader.readAsDataURL(file);
  });
}

export async function uploadImage(file: File, folder: "social" | "stories" | "avatars") {
  if (file.size > 5_500_000) throw new Error("Görsel en fazla 5 MB olabilir");
  const dataUrl = await fileToDataUrl(file);
  const res = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dataUrl, folder }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Yükleme başarısız");
  return data.url as string;
}
