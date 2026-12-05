import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

export type RestrictKind = "post" | "comment" | "follow" | "dm";

const FIELD: Record<RestrictKind, "postBanUntil" | "commentBanUntil" | "followBanUntil" | "dmBanUntil"> = {
  post: "postBanUntil",
  comment: "commentBanUntil",
  follow: "followBanUntil",
  dm: "dmBanUntil",
};

const KIND_LABEL: Record<RestrictKind, string> = {
  post: "gönderi ve hikaye paylaşma",
  comment: "yorum yapma",
  follow: "takip etme",
  dm: "mesaj gönderme",
};

export type UserAction =
  | { action: "ban"; days?: number | null; reason?: string }
  | { action: "unban" }
  | { action: "restrict"; kind: RestrictKind; days: number; reason?: string }
  | { action: "unrestrict"; kind?: RestrictKind }
  | { action: "warn"; reason: string }
  | { action: "delete_content" }
  | { action: "delete_user" };

function until(days: number) {
  return new Date(Date.now() + days * 24 * 3600_000);
}

/** Admin'in bir kullanıcıya uyguladığı yaptırım. Hata metni döner ya da null. */
export async function applyUserAction(adminId: string, userId: string, a: UserAction): Promise<string | null> {
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
  if (!target) return "Kullanıcı bulunamadı";
  if (target.id === adminId && a.action !== "unban" && a.action !== "unrestrict") {
    return "Kendine yaptırım uygulayamazsın";
  }
  if (target.role === "ADMIN" && ["ban", "restrict", "delete_user"].includes(a.action)) {
    return "Admin hesaplarına yaptırım uygulanamaz";
  }

  switch (a.action) {
    case "ban": {
      const reason = a.reason?.trim() || "Topluluk kuralları ihlali";
      if (a.days && a.days > 0) {
        await prisma.user.update({
          where: { id: userId },
          data: { bannedUntil: until(a.days), banReason: reason, bannedAt: null },
        });
        await notify({ userId, type: "moderation", text: `Hesabın ${a.days} gün askıya alındı. Gerekçe: ${reason}` });
      } else {
        await prisma.user.update({
          where: { id: userId },
          data: { bannedAt: new Date(), banReason: reason, sessionVersion: { increment: 1 } },
        });
      }
      return null;
    }
    case "unban":
      await prisma.user.update({
        where: { id: userId },
        data: { bannedAt: null, bannedUntil: null, banReason: null },
      });
      await notify({ userId, type: "moderation", text: "Hesabındaki askıya alma kaldırıldı." });
      return null;
    case "restrict": {
      await prisma.user.update({ where: { id: userId }, data: { [FIELD[a.kind]]: until(a.days) } });
      await notify({
        userId,
        type: "moderation",
        text: `${a.days} gün boyunca ${KIND_LABEL[a.kind]} yetkin kısıtlandı.${a.reason ? ` Gerekçe: ${a.reason}` : ""}`,
      });
      return null;
    }
    case "unrestrict":
      await prisma.user.update({
        where: { id: userId },
        data: a.kind
          ? { [FIELD[a.kind]]: null }
          : { postBanUntil: null, commentBanUntil: null, followBanUntil: null, dmBanUntil: null },
      });
      return null;
    case "warn":
      await notify({ userId, type: "moderation", text: `Uyarı: ${a.reason}` });
      return null;
    case "delete_content":
      await prisma.$transaction([
        prisma.post.deleteMany({ where: { userId } }),
        prisma.story.deleteMany({ where: { userId } }),
        prisma.comment.deleteMany({ where: { userId } }),
        prisma.stationComment.deleteMany({ where: { userId } }),
      ]);
      return null;
    case "delete_user":
      await prisma.newsArticle.updateMany({ where: { authorId: userId }, data: { authorId: adminId } });
      await prisma.conversation.deleteMany({ where: { members: { some: { userId } } } });
      await prisma.user.delete({ where: { id: userId } });
      return null;
  }
}

/** Şikayet edilen tek içeriği siler. */
export async function deleteReportedContent(targetType: string, targetId: string) {
  switch (targetType) {
    case "post":
      await prisma.post.deleteMany({ where: { id: targetId } });
      break;
    case "comment":
      await prisma.comment.deleteMany({ where: { id: targetId } });
      break;
    case "story":
      await prisma.story.deleteMany({ where: { id: targetId } });
      break;
    case "station_comment":
      await prisma.stationComment.deleteMany({ where: { id: targetId } });
      break;
    case "message":
      await prisma.dmMessage.deleteMany({ where: { id: targetId } });
      break;
  }
}
