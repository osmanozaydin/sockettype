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

export type StoryGroup = {
  user: SocialUser;
  stories: Array<{ id: string; imageUrl: string; text: string | null; createdAt?: string }>;
};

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
