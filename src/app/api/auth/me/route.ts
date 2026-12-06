import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isMailConfigured } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { activeRestrictions } from "@/lib/restrictions";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ user: null });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      email: true,
      name: true,
      username: true,
      bio: true,
      avatarUrl: true,
      birthDate: true,
      role: true,
      emailVerified: true,
      isPrivate: true,
      bannedAt: true,
      bannedUntil: true,
      postBanUntil: true,
      commentBanUntil: true,
      followBanUntil: true,
      dmBanUntil: true,
    },
  });

  if (!user) {
    return NextResponse.json({ user: null });
  }

  const unread = await prisma.notification.count({
    where: { userId: user.id, readAt: null },
  });
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      role: user.role,
      emailVerified: user.emailVerified,
      isPrivate: user.isPrivate,
      /** Doğrulama zorunlu mu (SMTP yapılandırılmışsa) */
      verificationRequired: !user.emailVerified && isMailConfigured(),
      restrictions: activeRestrictions(user),
      unreadNotifications: unread,
      birthDate: user.birthDate ? user.birthDate.toISOString().slice(0, 10) : null,
    },
  });
}
