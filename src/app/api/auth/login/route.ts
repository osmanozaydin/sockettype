import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    const email = body.email.toLowerCase();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
      return NextResponse.json(
        { error: "E-posta veya şifre hatalı" },
        { status: 401 },
      );
    }

    if (user.bannedAt) {
      return NextResponse.json(
        {
          error:
            user.banReason?.trim() ||
            "Hesabınız kısıtlandı. Destek ile iletişime geçin.",
        },
        { status: 403 },
      );
    }

    const authUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      birthDate: user.birthDate
        ? user.birthDate.toISOString().slice(0, 10)
        : null,
    };
    const token = await createSessionToken(authUser);
    await setSessionCookie(token);

    return NextResponse.json({ user: authUser, token });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz giriş bilgileri" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Giriş başarısız" }, { status: 500 });
  }
}
