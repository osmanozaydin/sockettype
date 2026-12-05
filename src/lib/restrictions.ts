import { isMailConfigured } from "@/lib/mail";
import { prisma } from "@/lib/prisma";

/** Kullanıcının yapmak istediği sosyal işlem türü */
export type SocialAction = "post" | "comment" | "follow" | "dm" | "like" | "report" | "station";

const LABEL: Record<"post" | "comment" | "follow" | "dm", string> = {
  post: "gönderi ve hikaye paylaşma",
  comment: "yorum yapma",
  follow: "takip etme",
  dm: "mesaj gönderme",
};

function fmt(d: Date) {
  return d.toLocaleString("tr-TR", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  });
}

export type Gate = { ok: true; role: string } | { ok: false; error: string; status: number };

/**
 * Tüm sosyal yazma işlemlerinden önce çağrılır: kalıcı/süreli ban,
 * işlem bazlı kısıtlamalar ve e-posta doğrulaması burada denetlenir.
 */
export async function gate(userId: string, action: SocialAction): Promise<Gate> {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      bannedAt: true,
      banReason: true,
      bannedUntil: true,
      postBanUntil: true,
      commentBanUntil: true,
      followBanUntil: true,
      dmBanUntil: true,
      emailVerified: true,
    },
  });
  if (!u) return { ok: false, error: "Kullanıcı bulunamadı", status: 404 };
  const now = new Date();

  if (u.bannedAt) {
    return {
      ok: false,
      status: 403,
      error: u.banReason?.trim() || "Hesabın kalıcı olarak kısıtlandı. ST Sosyal kullanılamıyor.",
    };
  }
  if (u.bannedUntil && u.bannedUntil > now) {
    return {
      ok: false,
      status: 403,
      error: `Hesabın ${fmt(u.bannedUntil)} tarihine kadar askıya alındı.${u.banReason ? ` Gerekçe: ${u.banReason}` : ""}`,
    };
  }

  const until =
    action === "post" || action === "station"
      ? u.postBanUntil
      : action === "comment"
        ? u.commentBanUntil
        : action === "follow"
          ? u.followBanUntil
          : action === "dm"
            ? u.dmBanUntil
            : null;
  if (until && until > now) {
    const key = action === "station" ? "post" : (action as keyof typeof LABEL);
    return {
      ok: false,
      status: 403,
      error: `${fmt(until)} tarihine kadar ${LABEL[key]} yetkin kısıtlandı.`,
    };
  }

  // Doğrulama e-postası gönderilebiliyorsa yazma işlemleri doğrulama ister
  if (!u.emailVerified && isMailConfigured() && action !== "report") {
    return {
      ok: false,
      status: 403,
      error: "Paylaşım yapmak için önce e-posta adresini doğrula. Gelen kutunu kontrol et.",
    };
  }

  return { ok: true, role: u.role };
}

/** Admin panelinde/profilde gösterilecek etkin kısıtlamalar */
export function activeRestrictions(u: {
  bannedAt: Date | null;
  bannedUntil: Date | null;
  postBanUntil: Date | null;
  commentBanUntil: Date | null;
  followBanUntil: Date | null;
  dmBanUntil: Date | null;
}) {
  const now = new Date();
  const live = (d: Date | null) => (d && d > now ? d.toISOString() : null);
  return {
    banned: Boolean(u.bannedAt),
    bannedUntil: live(u.bannedUntil),
    postBanUntil: live(u.postBanUntil),
    commentBanUntil: live(u.commentBanUntil),
    followBanUntil: live(u.followBanUntil),
    dmBanUntil: live(u.dmBanUntil),
  };
}
