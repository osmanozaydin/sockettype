import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { consumeToken } from "@/lib/tokens";

/** E-postadaki bağlantıdan gelen doğrulama: { token } */
export async function POST(request: NextRequest) {
  const parsed = z.object({ token: z.string().min(20).max(200) }).safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz bağlantı" }, { status: 400 });
  }
  const userId = await consumeToken(parsed.data.token, "verify_email");
  if (!userId) {
    return NextResponse.json(
      { error: "Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bağlantı iste." },
      { status: 400 },
    );
  }
  const user = await prisma.user.update({
    where: { id: userId },
    data: { emailVerified: true },
    select: { email: true },
  });
  return NextResponse.json({ ok: true, email: user.email });
}
