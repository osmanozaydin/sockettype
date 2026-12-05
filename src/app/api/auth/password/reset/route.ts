import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { consumeToken } from "@/lib/tokens";

/** Bağlantıdaki token ile yeni şifre belirler; tüm eski oturumlar kapanır. */
export async function POST(request: NextRequest) {
  const parsed = z
    .object({
      token: z.string().min(20).max(200),
      password: z.string().min(6, "Şifre en az 6 karakter olmalı").max(100),
    })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Geçersiz istek" },
      { status: 400 },
    );
  }
  const userId = await consumeToken(parsed.data.token, "reset_password");
  if (!userId) {
    return NextResponse.json(
      { error: "Bağlantının süresi dolmuş ya da kullanılmış. Yeniden şifre sıfırlama iste." },
      { status: 400 },
    );
  }
  await prisma.user.update({
    where: { id: userId },
    data: {
      passwordHash: await hashPassword(parsed.data.password),
      sessionVersion: { increment: 1 },
      // Bağlantı e-postaya geldiği için adres de doğrulanmış olur
      emailVerified: true,
    },
  });
  return NextResponse.json({ ok: true });
}
