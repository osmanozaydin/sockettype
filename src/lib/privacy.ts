import { prisma } from "@/lib/prisma";

/**
 * Gizli hesap kuralı: gizli bir hesabın gönderi/hikaye/takip listeleri yalnızca
 * kendisine ve onaylı takipçilerine görünür.
 *
 * Bir `user` ilişki filtresinin içine yayılır:
 *   where: { user: { bannedAt: null, ...authorVisibleTo(viewerId) } }
 */
export function authorVisibleTo(viewerId: string | null | undefined) {
  return {
    OR: [
      { isPrivate: false },
      ...(viewerId ? [{ id: viewerId }, { followers: { some: { followerId: viewerId } } }] : []),
    ],
  };
}

/** Tek bir kullanıcının içeriğini görebilir miyim? */
export async function canSeeUser(viewerId: string | null | undefined, ownerId: string) {
  if (viewerId === ownerId) return true;
  const owner = await prisma.user.findUnique({ where: { id: ownerId }, select: { isPrivate: true } });
  if (!owner) return false;
  if (!owner.isPrivate) return true;
  if (!viewerId) return false;
  const rel = await prisma.follow.findUnique({
    where: { followerId_followingId: { followerId: viewerId, followingId: ownerId } },
    select: { id: true },
  });
  return Boolean(rel);
}
