import { prisma } from "@/lib/prisma";

/**
 * Kullanıcının engellediği ve onu engelleyen herkes. Engelleme iki yönlü
 * çalışır: taraflar birbirinin içeriğini görmez, etkileşemez.
 */
export async function hiddenUserIds(userId: string | null | undefined): Promise<string[]> {
  if (!userId) return [];
  const rows = await prisma.block.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  return [...new Set(rows.map((r) => (r.blockerId === userId ? r.blockedId : r.blockerId)))];
}

export async function isBlockedBetween(a: string, b: string) {
  const row = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
    select: { id: true },
  });
  return Boolean(row);
}
