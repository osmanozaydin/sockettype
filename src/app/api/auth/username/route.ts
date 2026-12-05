import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { makeUsernameBase } from "@/lib/slug";
import { ensureUniqueUsername } from "@/lib/social";
import { usernameSchema } from "@/lib/username";

/**
 * Kullanıcı adı uygunluk kontrolü: /api/auth/username?u=osman
 * `name` verilirse ve `u` boşsa addan öneri üretir.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const raw = (params.get("u") ?? "").trim().replace(/^@/, "");
  const name = (params.get("name") ?? "").trim().slice(0, 80);

  if (!raw) {
    const suggestion = name ? await ensureUniqueUsername(makeUsernameBase(name, "")) : null;
    return NextResponse.json({ available: false, suggestion });
  }

  const parsed = usernameSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({
      available: false,
      error: parsed.error.issues[0]?.message ?? "Geçersiz kullanıcı adı",
    });
  }

  const session = await getSessionUser();
  const taken = await prisma.user.findUnique({
    where: { username: parsed.data },
    select: { id: true },
  });
  if (taken && taken.id !== session?.id) {
    return NextResponse.json({
      available: false,
      error: "Bu kullanıcı adı alınmış",
      suggestion: await ensureUniqueUsername(parsed.data),
    });
  }
  return NextResponse.json({ available: true, username: parsed.data });
}
