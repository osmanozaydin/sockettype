import { isBlockedBetween } from "@/lib/blocks";
import { prisma } from "@/lib/prisma";

export type NotificationType =
  | "like"
  | "comment"
  | "follow"
  | "follow_request"
  | "follow_accept"
  | "mention"
  | "story_mention"
  | "dm"
  | "moderation"
  | "report_resolved"
  | "missed_call"
  | "route_save";

/**
 * Bildirim oluşturur. Kendine bildirim gitmez, engellenen kullanıcılar
 * arasında gitmez. Beğeni/takip gibi tekrarlanabilen olaylar 1 saat
 * içinde tekrarlanırsa yinelenmez. Hata olursa asıl işlemi bozmaz.
 */
export async function notify(n: {
  userId: string;
  actorId?: string | null;
  type: NotificationType;
  postId?: string | null;
  commentId?: string | null;
  text?: string | null;
}) {
  try {
    if (n.actorId && n.actorId === n.userId) return;
    if (n.actorId && (await isBlockedBetween(n.actorId, n.userId))) return;

    if (n.type === "like" || n.type === "follow" || n.type === "dm" || n.type === "route_save") {
      const dup = await prisma.notification.findFirst({
        where: {
          userId: n.userId,
          actorId: n.actorId ?? null,
          type: n.type,
          postId: n.postId ?? null,
          ...(n.type === "dm" ? { readAt: null } : { createdAt: { gt: new Date(Date.now() - 3600_000) } }),
        },
        select: { id: true },
      });
      if (dup) {
        if (n.type === "dm") {
          await prisma.notification.update({ where: { id: dup.id }, data: { createdAt: new Date() } });
        }
        return;
      }
    }

    await prisma.notification.create({
      data: {
        userId: n.userId,
        actorId: n.actorId ?? null,
        type: n.type,
        postId: n.postId ?? null,
        commentId: n.commentId ?? null,
        text: n.text?.slice(0, 280) ?? null,
      },
    });
  } catch (e) {
    console.error("[notify]", e);
  }
}

/** Metindeki @kullanıcıadı etiketlerini çözümler (en fazla 10). */
export async function mentionedUserIds(text: string) {
  const names = [
    ...new Set(
      (text.match(/(^|[^a-zA-Z0-9_])@([a-z0-9_]{3,24})/gi) ?? []).map((m) =>
        m.replace(/^[^@]*@/, "").toLowerCase(),
      ),
    ),
  ].slice(0, 10);
  if (!names.length) return [];
  const users = await prisma.user.findMany({
    where: { username: { in: names }, bannedAt: null },
    select: { id: true },
  });
  return users.map((u) => u.id);
}

export async function notifyMentions(opts: {
  text: string;
  actorId: string;
  postId: string;
  commentId?: string;
  skip?: string[];
}) {
  const ids = await mentionedUserIds(opts.text);
  for (const id of ids) {
    if (opts.skip?.includes(id)) continue;
    await notify({
      userId: id,
      actorId: opts.actorId,
      type: "mention",
      postId: opts.postId,
      commentId: opts.commentId ?? null,
      text: opts.text,
    });
  }
}
