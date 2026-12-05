import { Alert, Platform } from "react-native";
import { api } from "@/src/api/client";
import type { ReportReason, ReportTarget } from "@/src/api/types";
import { confirmBlock, showOptions } from "@/src/lib/actions";

export const REPORT_REASONS: Array<{ id: ReportReason; label: string }> = [
  { id: "spam", label: "Spam ya da reklam" },
  { id: "harassment", label: "Taciz veya zorbalık" },
  { id: "hate", label: "Nefret söylemi" },
  { id: "sexual", label: "Cinsel içerik" },
  { id: "violence", label: "Şiddet veya tehdit" },
  { id: "misinformation", label: "Yanlış bilgi" },
  { id: "impersonation", label: "Taklit hesap" },
  { id: "other", label: "Diğer" },
];

const TITLE: Record<ReportTarget, string> = {
  post: "Gönderiyi neden şikayet ediyorsun?",
  comment: "Yorumu neden şikayet ediyorsun?",
  story: "Hikayeyi neden şikayet ediyorsun?",
  user: "Hesabı neden şikayet ediyorsun?",
  station_comment: "Yorumu neden şikayet ediyorsun?",
  message: "Mesajı neden şikayet ediyorsun?",
};

async function send(
  target: { targetType: ReportTarget; targetId: string; messageText?: string },
  reason: ReportReason,
  details: string | undefined,
  user: { id: string; username: string } | undefined,
  onBlocked?: (userId: string) => void,
) {
  try {
    await api.report({ ...target, reason, details });
    Alert.alert(
      "Şikayetin iletildi",
      "Moderasyon ekibi inceleyecek; sonucu bildirimlerinden görebilirsin. Şikayet ettiğin kişiye adın gösterilmez.",
      user
        ? [
            { text: "Tamam", style: "cancel" },
            {
              text: `@${user.username} engelle`,
              style: "destructive",
              onPress: () => confirmBlock(user, () => onBlocked?.(user.id)),
            },
          ]
        : [{ text: "Tamam" }],
    );
  } catch (e) {
    Alert.alert("Gönderilemedi", e instanceof Error ? e.message : "Hata");
  }
}

/**
 * Şikayet akışı: neden seçimi (ActionSheet) → isteğe bağlı açıklama (iOS) →
 * gönderim → engelleme önerisi. Modal içinden de çalışır.
 */
export function startReport(opts: {
  targetType: ReportTarget;
  targetId: string;
  messageText?: string;
  user?: { id: string; username: string };
  onBlocked?: (userId: string) => void;
}) {
  const target = { targetType: opts.targetType, targetId: opts.targetId, messageText: opts.messageText };
  showOptions(
    TITLE[opts.targetType],
    REPORT_REASONS.map((r) => ({
      label: r.label,
      onPress: () => {
        if (Platform.OS === "ios") {
          // Alert.prompt yalnızca iOS'ta var
          Alert.prompt(
            r.label,
            "İstersen kısa bir açıklama ekle.",
            [
              { text: "Vazgeç", style: "cancel" },
              {
                text: "Gönder",
                onPress: (details?: string) => void send(target, r.id, details?.trim() || undefined, opts.user, opts.onBlocked),
              },
            ],
            "plain-text",
          );
        } else {
          void send(target, r.id, undefined, opts.user, opts.onBlocked);
        }
      },
    })),
  );
}
