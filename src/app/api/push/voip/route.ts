import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { ownDevice } from "@/lib/dm";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  token: z.string().regex(/^[0-9a-f]{32,200}$/i),
  deviceId: z.string().min(1).optional(),
  env: z.enum(["production", "development"]).optional(),
});

/** iOS VoIP push belirtecini bu kullanıcıya bağlar (aynı belirteç başka hesaptaysa taşınır). */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const { token, env = "production" } = parsed.data;
  const deviceId = parsed.data.deviceId && (await ownDevice(parsed.data.deviceId, session.id)) ? parsed.data.deviceId : null;
  await prisma.pushToken.upsert({
    where: { token: token.toLowerCase() },
    create: { token: token.toLowerCase(), userId: session.id, deviceId, env, kind: "voip" },
    update: { userId: session.id, deviceId, env },
  });
  // Bu cihazın eski belirteçleri
  if (deviceId) {
    await prisma.pushToken.deleteMany({
      where: { userId: session.id, deviceId, kind: "voip", NOT: { token: token.toLowerCase() } },
    });
  }
  return NextResponse.json({ ok: true });
}

/** Çıkışta belirteci siler; telefon artık bu hesaba gelen aramalarla çalmaz. */
export async function DELETE(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ ok: true });
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  if (body?.token) {
    await prisma.pushToken.deleteMany({ where: { userId: session.id, token: body.token.toLowerCase() } });
  }
  return NextResponse.json({ ok: true });
}
