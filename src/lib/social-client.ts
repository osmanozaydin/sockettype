"use client";

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json", ...init?.headers } : init?.headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "İşlem başarısız");
  return data as T;
}

export const socialApi = {
  toggleSave: (postId: string) =>
    call<{ saved: boolean }>(`/api/social/posts/${postId}/save`, { method: "POST" }),
  setBlocked: (userId: string, block: boolean) =>
    call<{ blocked: boolean }>("/api/social/blocks", {
      method: "POST",
      body: JSON.stringify({ userId, block }),
    }),
  blocked: () =>
    call<{ users: Array<{ id: string; name: string; username: string; avatarUrl: string | null; blockedAt: string }> }>(
      "/api/social/blocks",
    ),
  report: (body: {
    targetType: ReportTarget;
    targetId: string;
    reason: ReportReason;
    details?: string;
    messageText?: string;
  }) => call<{ ok: boolean; duplicate?: boolean }>("/api/social/reports", { method: "POST", body: JSON.stringify(body) }),
};

export type ReportTarget = "post" | "comment" | "story" | "user" | "station_comment" | "message";
export type ReportReason =
  | "spam"
  | "harassment"
  | "hate"
  | "sexual"
  | "violence"
  | "misinformation"
  | "impersonation"
  | "other";

export const REPORT_REASON_OPTIONS: Array<{ id: ReportReason; label: string; hint: string }> = [
  { id: "spam", label: "Spam ya da reklam", hint: "Tekrarlayan, yanıltıcı veya istenmeyen tanıtım" },
  { id: "harassment", label: "Taciz veya zorbalık", hint: "Bir kişiyi hedef alan, aşağılayan içerik" },
  { id: "hate", label: "Nefret söylemi", hint: "Kimlik temelli saldırı, ayrımcılık" },
  { id: "sexual", label: "Cinsel içerik", hint: "Müstehcen veya rızasız içerik" },
  { id: "violence", label: "Şiddet veya tehdit", hint: "Tehdit, şiddeti övme, tehlikeli eylemler" },
  { id: "misinformation", label: "Yanlış bilgi", hint: "Yanıltıcı istasyon/şarj bilgisi dahil" },
  { id: "impersonation", label: "Taklit hesap", hint: "Başka biri ya da bir firma gibi davranma" },
  { id: "other", label: "Diğer", hint: "Açıklamada belirt" },
];

/** Paylaşım bağlantısı: destek varsa sistem paylaşım menüsü, yoksa panoya kopyala. */
export async function sharePostLink(postId: string, text?: string): Promise<"shared" | "copied" | "cancelled"> {
  const url = `${window.location.origin}/sosyal/p/${postId}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: "ST Sosyal", text: text?.slice(0, 120), url });
      return "shared";
    } catch {
      return "cancelled";
    }
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}
