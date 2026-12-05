import { prisma } from "@/lib/prisma";

/** X25519 açık anahtarı: 32 bayt, base64 (44 karakter) */
export const PUBLIC_KEY_RE = /^[A-Za-z0-9+/]{43}=$/;
export const NONCE_RE = /^[A-Za-z0-9+/]{32}$/; // 24 bayt
export const MAX_CIPHERTEXT = 24_000; // base64; ~16 KB düz metin

export function pairKey(a: string, b: string) {
  return [a, b].sort().join(":");
}

export async function membership(conversationId: string, userId: string) {
  return prisma.conversationMember.findUnique({
    where: { conversationId_userId: { conversationId, userId } },
  });
}

export async function otherMemberId(conversationId: string, userId: string) {
  const m = await prisma.conversationMember.findFirst({
    where: { conversationId, userId: { not: userId } },
    select: { userId: true },
  });
  return m?.userId ?? null;
}

/** Kullanıcının bu cihazı (iptal edilmemiş) mi? */
export async function ownDevice(deviceId: string, userId: string) {
  const d = await prisma.dmDevice.findUnique({ where: { id: deviceId } });
  return d && d.userId === userId && !d.revokedAt ? d : null;
}

export async function activeDevices(userIds: string[]) {
  return prisma.dmDevice.findMany({
    where: { userId: { in: userIds }, revokedAt: null },
    select: { id: true, userId: true, publicKey: true, label: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
}
