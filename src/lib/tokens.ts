import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

export type TokenType = "verify_email" | "reset_password";

const TTL_MS: Record<TokenType, number> = {
  verify_email: 24 * 60 * 60 * 1000,
  reset_password: 60 * 60 * 1000,
};

function hash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Yeni tek kullanımlık bağlantı üretir; aynı türdeki eski bağlantıları iptal eder. */
export async function issueToken(userId: string, type: TokenType) {
  const token = randomBytes(32).toString("base64url");
  await prisma.$transaction([
    prisma.authToken.updateMany({
      where: { userId, type, usedAt: null },
      data: { usedAt: new Date() },
    }),
    prisma.authToken.create({
      data: {
        userId,
        type,
        tokenHash: hash(token),
        expiresAt: new Date(Date.now() + TTL_MS[type]),
      },
    }),
  ]);
  return token;
}

/** Bağlantıyı doğrular ve kullanılmış olarak işaretler. Geçersizse null. */
export async function consumeToken(token: string, type: TokenType) {
  const row = await prisma.authToken.findUnique({ where: { tokenHash: hash(token) } });
  if (!row || row.type !== type || row.usedAt || row.expiresAt < new Date()) return null;
  const updated = await prisma.authToken.updateMany({
    where: { id: row.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  return updated.count === 1 ? row.userId : null;
}

/** Son 60 sn içinde aynı türde bağlantı istendiyse true (basit hız sınırı). */
export async function recentlyIssued(userId: string, type: TokenType, windowMs = 60_000) {
  const last = await prisma.authToken.findFirst({
    where: { userId, type, createdAt: { gt: new Date(Date.now() - windowMs) } },
    select: { id: true },
  });
  return Boolean(last);
}
