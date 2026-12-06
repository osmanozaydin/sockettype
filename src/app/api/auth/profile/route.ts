import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getSessionUser,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { acceptAllRequests } from "@/lib/follow";
import { prisma } from "@/lib/prisma";
import { bioSchema, isReservedUsername, USERNAME_HINT, USERNAME_RE } from "@/lib/username";

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(6).max(100).optional(),
  username: z.string().trim().toLowerCase().regex(USERNAME_RE, USERNAME_HINT).optional(),
  bio: bioSchema.optional(),
  avatarUrl: z.string().trim().max(2000).nullable().optional(),
  isPrivate: z.boolean().optional(),
});

function publicAuthUser(u: {
  id: string;
  email: string;
  name: string;
  username: string | null;
  bio: string | null;
  avatarUrl: string | null;
  birthDate: Date | null;
  emailVerified: boolean;
  isPrivate: boolean;
}) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    username: u.username,
    bio: u.bio,
    avatarUrl: u.avatarUrl,
    birthDate: u.birthDate ? u.birthDate.toISOString().slice(0, 10) : null,
    emailVerified: u.emailVerified,
    isPrivate: u.isPrivate,
  };
}

export async function PATCH(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const body = schema.parse(await request.json());
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) {
      return NextResponse.json({ error: "Kullanıcı bulunamadı" }, { status: 404 });
    }

    const data: {
      name?: string;
      passwordHash?: string;
      sessionVersion?: { increment: number };
      username?: string;
      bio?: string | null;
      avatarUrl?: string | null;
      isPrivate?: boolean;
    } = {};

    if (body.isPrivate !== undefined && body.isPrivate !== user.isPrivate) {
      data.isPrivate = body.isPrivate;
    }

    if (body.username && body.username !== user.username) {
      if (isReservedUsername(body.username)) {
        return NextResponse.json({ error: "Bu kullanıcı adı kullanılamaz" }, { status: 400 });
      }
      const taken = await prisma.user.findUnique({
        where: { username: body.username },
        select: { id: true },
      });
      if (taken && taken.id !== user.id) {
        return NextResponse.json(
          { error: "Bu kullanıcı adı alınmış" },
          { status: 409 },
        );
      }
      data.username = body.username;
    }

    if (body.bio !== undefined && body.bio !== (user.bio ?? "")) {
      data.bio = body.bio || null;
    }

    if (body.avatarUrl !== undefined && body.avatarUrl !== user.avatarUrl) {
      data.avatarUrl = body.avatarUrl || null;
    }

    if (body.name && body.name !== user.name) {
      data.name = body.name;
    }

    if (body.newPassword) {
      if (!body.currentPassword) {
        return NextResponse.json(
          { error: "Mevcut şifre gerekli" },
          { status: 400 },
        );
      }
      const ok = await verifyPassword(body.currentPassword, user.passwordHash);
      if (!ok) {
        return NextResponse.json(
          { error: "Mevcut şifre hatalı" },
          { status: 400 },
        );
      }
      data.passwordHash = await hashPassword(body.newPassword);
      // Diğer cihazlardaki oturumlar kapanır; bu cihaz yeni token alır
      data.sessionVersion = { increment: 1 };
    }

    if (!Object.keys(data).length) {
      return NextResponse.json({ user: publicAuthUser(user) });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
    });
    // Hesap herkese açık olunca bekleyen istekler otomatik onaylanır
    if (data.isPrivate === false) await acceptAllRequests(user.id);

    const authUser = {
      id: updated.id,
      email: updated.email,
      name: updated.name,
    };
    const token = await createSessionToken(authUser);
    await setSessionCookie(token);

    return NextResponse.json({ user: publicAuthUser(updated), token });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Profil güncellenemedi" }, { status: 500 });
  }
}
