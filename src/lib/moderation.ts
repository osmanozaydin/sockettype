import {
  layaConfigured,
  layaScore01,
  layaSystemOne,
  layaYes,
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
  kind: "post" | "story";
  userId?: string | null;
}): Promise<ModerationResult> {
  const text = params.text.trim();
  if (!text && params.kind === "post") {
    return { allowed: false, reason: "Boş içerik paylaşılamaz", usedLaya: false };
  }

  if (layaConfigured()) {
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

      const safe = layaYes(answers, "safe_to_publish", 0.58);
      const risk01 = layaScore01(answers, "harm_risk");
      const lowRisk = risk01 == null || risk01 <= 0.4;
      const allowed = safe && lowRisk;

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
