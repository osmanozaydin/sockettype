import {
  layaConfigured,
  layaScore01,
  layaSystemOne,
} from "@/lib/laya";

export type ModerationResult = {
  allowed: boolean;
  reason?: string;
  risk01?: number | null;
  usedLaya: boolean;
};

const FALLBACK_BLOCK =
  /\b(am[kğıi]|aq\b|oç\b|orospu|siktir|sikerim|piç|göt\b|yarrak|ibne|kahpe|pezevenk|mal\b|gerizekal[ıi]|öldür|katlet|bomba yap|silahla vur)\b/i;

export async function moderateSocialContent(params: {
  text: string;
  kind: "post" | "story" | "comment";
  userId?: string | null;
}): Promise<ModerationResult> {
  const text = params.text.trim();
  if (!text && params.kind !== "story") {
    return { allowed: false, reason: "Boş içerik paylaşılamaz", usedLaya: false };
  }

  // Açık küfür listesi her durumda (model kararından önce) uygulanır.
  if (text && FALLBACK_BLOCK.test(text)) {
    return {
      allowed: false,
      usedLaya: false,
      reason:
        "İçerikte uygunsuz ifade tespit edildi. Küfür ve şiddet içeren paylaşımlar yasaktır.",
    };
  }

  if (text && layaConfigured()) {
    try {
      const answers = await layaSystemOne({
        state: [
          "Görev: ST Sosyal içerik denetimi.",
          "Kurallar: küfür, hakaret, nefret söylemi, şiddet teşviki, cinsel istismar, yasa dışı faaliyet teşviki yasak.",
          "Türkçe argo ve örtük hakaretleri de yakala.",
          `İçerik türü: ${params.kind}`,
          "---",
          text || "(yalnızca görsel, metin yok)",
        ].join("\n"),
        questions: {
          safe_to_publish: {
            type: "noul",
            instructions:
              "Bu içerik yayınlanabilir mi? Küfür/şiddet/nefret yoksa true, aksi false.",
            criteria: {
              true: "Temiz ve topluluk kurallarına uygun",
              false: "Küfür, şiddet, nefret veya zararlı içerik var",
            },
          },
          harm_risk: {
            type: "score",
            instructions: "Zararlı içerik risk seviyesi nedir?",
            criteria: [
              "Risk yok; tamamen uygun",
              "Hafif sert dil; sınırda ama kabul edilebilir",
              "Açık küfür, hakaret veya agresif içerik",
              "Şiddet, nefret veya ciddi ihlal",
            ],
          },
        },
        timeoutMs: 12_000,
        userId: params.userId,
      });

      // Model Türkçe gündelik metinlerde kararsız kalabiliyor (≈%50). Yalnızca
      // modelin açıkça zararlı dediği içerikleri engelle; kararsızlıkta yayınla.
      const safeP =
        answers.safe_to_publish?.type === "noul" ? answers.safe_to_publish.noul : null;
      const risk01 = layaScore01(answers, "harm_risk");
      const clearlyUnsafe = safeP != null && safeP <= 0.3;
      const clearlyRisky = risk01 != null && risk01 >= 0.75;
      const bothLeanBad = safeP != null && safeP < 0.45 && risk01 != null && risk01 >= 0.6;
      const allowed = !(clearlyUnsafe || clearlyRisky || bothLeanBad);

      return {
        allowed,
        usedLaya: true,
        risk01,
        reason: allowed
          ? undefined
          : "İçerik topluluk kurallarına uymuyor (küfür/şiddet/nefret). Lütfen düzenleyip tekrar dene.",
      };
    } catch (error) {
      console.error("laya moderation failed", error);
      // Laya geçici down ise kaba filtreye düş
    }
  }

  if (text && FALLBACK_BLOCK.test(text)) {
    return {
      allowed: false,
      usedLaya: false,
      reason:
        "İçerikte uygunsuz ifade tespit edildi. Küfür ve şiddet içeren paylaşımlar yasaktır.",
    };
  }

  return { allowed: true, usedLaya: false, risk01: 0 };
}

export async function assertUserNotBanned(userId: string) {
  const { prisma } = await import("@/lib/prisma");
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { bannedAt: true, banReason: true, role: true },
  });
  if (!user) return { ok: false as const, error: "Kullanıcı bulunamadı" };
  if (user.bannedAt) {
    return {
      ok: false as const,
      error:
        user.banReason?.trim() ||
        "Hesabınız kısıtlandı. ST Sosyal kullanılamıyor.",
    };
  }
  return { ok: true as const, role: user.role };
}
