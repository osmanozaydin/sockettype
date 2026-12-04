import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAtLeast18, parseBirthDate } from "@/lib/age";
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { makeUsernameBase } from "@/lib/slug";
import { ensureUniqueUsername } from "@/lib/social";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(100),
  birthDate: z.string().trim().min(8).max(12),
  acceptedTerms: z.literal(true),
});

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    const email = body.email.toLowerCase();
    const birthDate = parseBirthDate(body.birthDate);
    if (!birthDate) {
      return NextResponse.json(
        { error: "Geçerli bir doğum tarihi girin" },
        { status: 400 },
      );
    }
    if (!isAtLeast18(birthDate)) {
      return NextResponse.json(
        { error: "SocketType’a yalnızca 18 yaş ve üzeri kullanıcılar kayıt olabilir" },
        { status: 403 },
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { error: "Bu e-posta zaten kayıtlı" },
        { status: 409 },
      );
    }

    const username = await ensureUniqueUsername(
      makeUsernameBase(body.name, email),
    );

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email,
        username,
        birthDate,
        passwordHash: await hashPassword(body.password),
      },
    });

    const authUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username,
    };
    const token = await createSessionToken(authUser);
    await setSessionCookie(token);

    return NextResponse.json({ user: authUser, token });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error:
            "Geçersiz kayıt bilgileri. Doğum tarihi ve kullanım koşulları onayı zorunludur.",
        },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Kayıt başarısız" }, { status: 500 });
  }
}
