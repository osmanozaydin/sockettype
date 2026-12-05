"use client";

/**
 * Tarayıcıda yükleme öncesi medya küçültme. Telefondan gelen 12 MP fotoğraflar
 * ve 4K videolar sunucu limitini aştığı için çözünürlükten ödün verilir.
 */

export type ImagePreset = "story" | "post" | "avatar";

const IMAGE_EDGE: Record<ImagePreset, number> = { story: 1920, post: 2048, avatar: 640 };

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "image";
}

/** Görseli en uzun kenarı sınıra inecek şekilde JPEG olarak yeniden kodlar. */
export async function compressImage(file: File, preset: ImagePreset, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const max = IMAGE_EDGE[preset];
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  // Zaten küçük ve hafifse dokunma
  if (scale === 1 && file.size < 1_200_000) {
    bitmap.close();
    return file;
  }
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], `${baseName(file.name)}.jpg`, { type: "image/jpeg" });
}

const VIDEO_TARGET_BYTES = 20 * 1024 * 1024;

/**
 * Büyük videoyu ≤1280 px ve ~2.5 Mbit/s olarak yeniden kaydeder (gerçek zamanlı).
 * Destek yoksa ya da hata olursa orijinal dosya döner.
 */
export async function compressVideo(
  file: File,
  onProgress?: (ratio: number) => void,
): Promise<File> {
  if (!file.type.startsWith("video/") || file.size <= VIDEO_TARGET_BYTES) return file;
  if (typeof MediaRecorder === "undefined") return file;
  const mime = ["video/mp4;codecs=avc1,mp4a", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(
    (t) => MediaRecorder.isTypeSupported(t),
  );
  if (!mime) return file;

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.src = url;
  video.playsInline = true;
  video.preload = "auto";
  let audioCtx: AudioContext | null = null;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("video"));
    });
    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.round((video.videoWidth * scale) / 2) * 2;
    const h = Math.round((video.videoHeight * scale) / 2) * 2;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    const stream = canvas.captureStream(30);
    // Ses: WebAudio üzerinden yakala (hoparlöre çıkmadan)
    try {
      audioCtx = new AudioContext();
      const src = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch {
      /* sessiz devam */
    }

    const rec = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: 2_500_000,
      audioBitsPerSecond: 96_000,
    });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise<void>((r) => (rec.onstop = () => r()));

    let raf = 0;
    const draw = () => {
      ctx.drawImage(video, 0, 0, w, h);
      if (video.duration) onProgress?.(Math.min(1, video.currentTime / video.duration));
      raf = requestAnimationFrame(draw);
    };
    rec.start(1000);
    await video.play();
    draw();
    await new Promise<void>((r) => (video.onended = () => r()));
    cancelAnimationFrame(raf);
    rec.stop();
    await done;
    stream.getTracks().forEach((t) => t.stop());

    const type = mime.split(";")[0];
    const blob = new Blob(chunks, { type });
    if (!blob.size || blob.size >= file.size) return file;
    return new File([blob], `${baseName(file.name)}.${type === "video/mp4" ? "mp4" : "webm"}`, { type });
  } catch {
    return file;
  } finally {
    void audioCtx?.close().catch(() => undefined);
    URL.revokeObjectURL(url);
    video.removeAttribute("src");
  }
}
