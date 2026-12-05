import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds } from "@/lib/blocks";
import { activeDevices, PUBLIC_KEY_RE } from "@/lib/dm";
import { prisma } from "@/lib/prisma";

/**
 * GET ?userIds=a,b → bu kullanıcıların etkin cihaz açık anahtarları
 * (mesajı her cihaz için ayrı şifrelemek için). userIds yoksa kendi cihazlarım.
 */
export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const raw = request.nextUrl.searchParams.get("userIds");
  const ids = raw ? [...new Set(raw.split(",").filter(Boolean))].slice(0, 10) : [session.id];
  const hidden = await hiddenUserIds(session.id);
  const allowed = ids.filter((id) => !hidden.includes(id));
  const devices = await activeDevices(allowed);
  return NextResponse.json({
    devices: devices.map((d) => ({ ...d, createdAt: d.createdAt.toISOString() })),
  });
}

const schema = z.object({
  publicKey: z.string().regex(PUBLIC_KEY_RE, "Geçersiz anahtar"),
  label: z.string().trim().min(1).max(60),
});

/** Bu cihazın açık anahtarını kaydeder. Gizli anahtar cihazdan hiç çıkmaz. */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz anahtar" }, { status: 400 });

  const existing = await prisma.dmDevice.findUnique({ where: { publicKey: parsed.data.publicKey } });
  if (existing) {
    if (existing.userId !== session.id || existing.revokedAt) {
      return NextResponse.json({ error: "Bu anahtar kullanılamaz" }, { status: 409 });
    }
    await prisma.dmDevice.update({ where: { id: existing.id }, data: { lastSeenAt: new Date() } });
    return NextResponse.json({ device: { id: existing.id, label: existing.label } });
  }

  const count = await prisma.dmDevice.count({ where: { userId: session.id, revokedAt: null } });
  if (count >= 10) {
    return NextResponse.json(
      { error: "En fazla 10 cihaz. Ayarlardan eski bir cihazı kaldır." },
      { status: 400 },
    );
  }
  const device = await prisma.dmDevice.create({
    data: { userId: session.id, publicKey: parsed.data.publicKey, label: parsed.data.label },
  });
  return NextResponse.json({ device: { id: device.id, label: device.label } }, { status: 201 });
}
