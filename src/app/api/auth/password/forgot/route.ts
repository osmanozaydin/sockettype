import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendPasswordResetEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { issueToken, recentlyIssued } from "@/lib/tokens";

/**
 * Şifre sıfırlama bağlantısı ister. Hesabın varlığını sızdırmamak için
 * e-posta kayıtlı olsun olmasın aynı yanıt döner.
 */
export async function POST(request: NextRequest) {
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().email().max(160) })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçerli bir e-posta girin" }, { status: 400 });
  }
  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, email: true, name: true },
  });
  if (user && !(await recentlyIssued(user.id, "reset_password"))) {
    try {
      const token = await issueToken(user.id, "reset_password");
      await sendPasswordResetEmail(user.email, user.name, token);
    } catch (e) {
      console.error(e);
      return NextResponse.json(
        { error: "E-posta şu an gönderilemiyor, biraz sonra tekrar dene." },
        { status: 503 },
      );
    }
  }
  return NextResponse.json({
    ok: true,
    message: "Bu e-posta kayıtlıysa şifre sıfırlama bağlantısı gönderildi.",
  });
}
