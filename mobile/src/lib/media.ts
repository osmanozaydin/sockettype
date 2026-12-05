import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/**
 * Yükleme öncesi görsel küçültme: telefon kameraları 12–48 MP fotoğraf üretir,
 * sunucu 8 MB'tan büyük görselleri kabul etmez. En uzun kenar sınıra indirilir
 * ve JPEG olarak yeniden kodlanır (çözünürlükten bilinçli ödün).
 */
export type ImagePreset = "story" | "post" | "avatar";

const MAX_EDGE: Record<ImagePreset, number> = { story: 1920, post: 2048, avatar: 640 };

export async function compressImage(
  uri: string,
  preset: ImagePreset,
  quality = 0.8,
): Promise<{ uri: string; mimeType: string; width: number; height: number }> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const max = MAX_EDGE[preset];
  const { width, height } = original;
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > max) {
    ctx.resize(width >= height ? { width: max } : { height: max });
  }
  const rendered = await ctx.renderAsync();
  const saved = await rendered.saveAsync({ compress: quality, format: SaveFormat.JPEG });
  return { uri: saved.uri, mimeType: "image/jpeg", width: saved.width, height: saved.height };
}

/** Kamera video kaydı için hedef bit hızı (~2.5 Mbit/s, 30 sn ≈ 10 MB). */
export const STORY_VIDEO_BITRATE = 2_500_000;
