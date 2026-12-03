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
});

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

    const data: { name?: string; passwordHash?: string } = {};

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
      return NextResponse.json({
        user: { id: user.id, email: user.email, name: user.name },
      });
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

    return NextResponse.json({ user: authUser, token });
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
