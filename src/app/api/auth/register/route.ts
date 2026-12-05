import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isAtLeast18, parseBirthDate } from "@/lib/age";
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { isMailConfigured, sendVerificationEmail } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { issueToken } from "@/lib/tokens";
import { makeUsernameBase } from "@/lib/slug";
import { ensureUniqueUsername } from "@/lib/social";
import { bioSchema, usernameSchema } from "@/lib/username";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  password: z.string().min(6).max(100),
  birthDate: z.string().trim().min(8).max(12),
  acceptedTerms: z.literal(true),
  /** ST Sosyal kimliği. Eski uygulama sürümleri göndermez; o zaman addan üretilir. */
  username: usernameSchema.optional(),
  bio: bioSchema.optional(),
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

    let username: string;
    if (body.username) {
      const taken = await prisma.user.findUnique({
        where: { username: body.username },
        select: { id: true },
      });
      if (taken) {
        return NextResponse.json(
          { error: "Bu kullanıcı adı alınmış", field: "username" },
          { status: 409 },
        );
      }
      username = body.username;
    } else {
      username = await ensureUniqueUsername(makeUsernameBase(body.name, email));
    }

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email,
        username,
        bio: body.bio || null,
        birthDate,
        emailVerified: false,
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

    // Doğrulama e-postası; gönderilemezse kayıt yine tamamlanır, sonra tekrar istenebilir
    let verificationSent = false;
    if (isMailConfigured()) {
      try {
        await sendVerificationEmail(user.email, user.name, await issueToken(user.id, "verify_email"));
        verificationSent = true;
      } catch (e) {
        console.error("[register] doğrulama e-postası", e);
      }
    }

    return NextResponse.json({
      user: {
        ...authUser,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        birthDate: user.birthDate ? user.birthDate.toISOString().slice(0, 10) : null,
        emailVerified: user.emailVerified,
      },
      token,
      verificationSent,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      const field = issue?.path[0];
      return NextResponse.json(
        {
          error:
            field === "username" || field === "bio"
              ? issue.message
              : "Geçersiz kayıt bilgileri. Doğum tarihi ve kullanım koşulları onayı zorunludur.",
          field,
        },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Kayıt başarısız" }, { status: 500 });
  }
}
