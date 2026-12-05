import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  getSessionUser,
  hashPassword,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  currentPassword: z.string().min(1).optional(),
  newPassword: z.string().min(6).max(100).optional(),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,24}$/, "Kullanıcı adı 3-24 karakter; harf, rakam ve _ olmalı")
    .optional(),
  bio: z.string().trim().max(160, "Biyografi en fazla 160 karakter").optional(),
  avatarUrl: z.string().trim().max(2000).nullable().optional(),
});

function publicAuthUser(u: {
  id: string;
  email: string;
  name: string;
  username: string | null;
  bio: string | null;
  avatarUrl: string | null;
  birthDate: Date | null;
}) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    username: u.username,
    bio: u.bio,
    avatarUrl: u.avatarUrl,
    birthDate: u.birthDate ? u.birthDate.toISOString().slice(0, 10) : null,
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
      username?: string;
      bio?: string | null;
      avatarUrl?: string | null;
    } = {};

    if (body.username && body.username !== user.username) {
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
    }

    if (!Object.keys(data).length) {
      return NextResponse.json({ user: publicAuthUser(user) });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data,
    });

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
