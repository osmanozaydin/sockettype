import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { issueToken, recentlyIssued } from "@/lib/tokens";

/** Oturumdaki kullanıcıya yeni doğrulama e-postası gönderir. */
export async function POST() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, email: true, name: true, emailVerified: true },
  });
  if (!user) return NextResponse.json({ error: "Kullanıcı bulunamadı" }, { status: 404 });
  if (user.emailVerified) return NextResponse.json({ ok: true, alreadyVerified: true });
  if (await recentlyIssued(user.id, "verify_email")) {
    return NextResponse.json(
      { error: "Az önce gönderdik. Bir dakika sonra tekrar deneyebilirsin." },
      { status: 429 },
    );
  }
  try {
    const token = await issueToken(user.id, "verify_email");
    await sendVerificationEmail(user.email, user.name, token);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "E-posta gönderilemedi" }, { status: 503 });
  }
}
