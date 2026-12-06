import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

/**
 * Takip isteğini onaylar: takip oluşur, istek silinir, istek bildirimi
 * "seni takip etmeye başladı"ya dönüşür ve isteyene "isteğini onayladı" gider.
 */
export async function acceptRequest(targetId: string, requesterId: string) {
  const req = await prisma.followRequest.findUnique({
    where: { requesterId_targetId: { requesterId, targetId } },
  });
  if (!req) return false;
  await prisma.$transaction([
    prisma.follow.upsert({
      where: { followerId_followingId: { followerId: requesterId, followingId: targetId } },
      create: { followerId: requesterId, followingId: targetId },
      update: {},
    }),
    prisma.followRequest.delete({ where: { id: req.id } }),
    prisma.notification.updateMany({
      where: { userId: targetId, actorId: requesterId, type: "follow_request" },
      data: { type: "follow" },
    }),
  ]);
  await notify({ userId: requesterId, actorId: targetId, type: "follow_accept" });
  return true;
}

/** Takip isteğini reddeder (isteyen kişiye bildirim gitmez). */
export async function declineRequest(targetId: string, requesterId: string) {
  await prisma.$transaction([
    prisma.followRequest.deleteMany({ where: { requesterId, targetId } }),
    prisma.notification.deleteMany({ where: { userId: targetId, actorId: requesterId, type: "follow_request" } }),
  ]);
}

/** Hesap herkese açık yapılınca bekleyen tüm istekleri onaylar. */
export async function acceptAllRequests(targetId: string) {
  const pending = await prisma.followRequest.findMany({ where: { targetId }, select: { requesterId: true } });
  for (const p of pending) await acceptRequest(targetId, p.requesterId);
}

/** İzleyicinin hedefe göre takip durumu: none | requested | following */
export async function followState(viewerId: string | null | undefined, targetId: string) {
  if (!viewerId || viewerId === targetId) return { following: false, requested: false };
  const [rel, req] = await Promise.all([
    prisma.follow.findUnique({
      where: { followerId_followingId: { followerId: viewerId, followingId: targetId } },
      select: { id: true },
    }),
    prisma.followRequest.findUnique({
      where: { requesterId_targetId: { requesterId: viewerId, targetId } },
      select: { id: true },
    }),
  ]);
  return { following: Boolean(rel), requested: Boolean(req) };
}
