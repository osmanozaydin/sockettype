import { unlink } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { clearSessionCookie, getSessionUser, verifyPassword } from "@/lib/auth";
import { sendAccountDeletedEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { uploadRoot } from "@/lib/uploads";

/** Kullanıcının yüklediği dosyayı (avatar, gönderi, hikaye) diskten siler. */
async function removeUpload(url: string | null | undefined) {
  const m = url?.match(/^\/uploads\/(social|avatars|stories)\/([a-zA-Z0-9_-]+\.[a-z0-9]{2,5})$/);
  if (!m) return;
  await unlink(path.join(uploadRoot(), m[1], m[2])).catch(() => undefined);
}

/**
 * Hesabı kalıcı olarak siler (App Store 5.1.1(v)). Şifre ile onay ister.
 * Gönderiler, yorumlar, hikayeler, beğeniler, takipler, mesajlar, araçlar,
 * rotalar ve bildirimler ilişkiler üzerinden birlikte silinir.
 */
export async function DELETE(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const parsed = z
    .object({ password: z.string().min(1, "Şifreni gir"), confirm: z.literal("SİL").optional() })
    .safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Şifreni gir" },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      passwordHash: true,
      avatarUrl: true,
      posts: { select: { imageUrl: true } },
      stories: { select: { imageUrl: true } },
      stationComments: { select: { imageUrl: true } },
    },
  });
  if (!user) return NextResponse.json({ error: "Kullanıcı bulunamadı" }, { status: 404 });
  if (!(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ error: "Şifre hatalı" }, { status: 400 });
  }
  if (user.role === "ADMIN") {
    const admins = await prisma.user.count({ where: { role: "ADMIN" } });
    if (admins <= 1) {
      return NextResponse.json(
        { error: "Son admin hesabı silinemez. Önce başka bir admin ata." },
        { status: 400 },
      );
    }
  }

  const files = [
    user.avatarUrl,
    ...user.posts.map((p) => p.imageUrl),
    ...user.stories.map((s) => s.imageUrl),
    ...user.stationComments.map((c) => c.imageUrl),
  ];

  // Haber yazarlığı admin hesabına bağlı; haberler silinmesin diye başka admine devret
  const otherAdmin = await prisma.user.findFirst({
    where: { role: "ADMIN", id: { not: user.id } },
    select: { id: true },
  });
  if (otherAdmin) {
    await prisma.newsArticle.updateMany({
      where: { authorId: user.id },
      data: { authorId: otherAdmin.id },
    });
  }

  // Bire bir sohbetler karşı tarafta boş kalmasın
  await prisma.conversation.deleteMany({ where: { members: { some: { userId: user.id } } } });
  await prisma.user.delete({ where: { id: user.id } });
  await Promise.all(files.map(removeUpload));
  await clearSessionCookie();
  await sendAccountDeletedEmail(user.email, user.name).catch(() => undefined);

  return NextResponse.json({ ok: true });
}
