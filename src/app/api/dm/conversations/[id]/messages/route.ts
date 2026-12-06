import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { isBlockedBetween } from "@/lib/blocks";
import {
  activeDevices,
  MAX_CIPHERTEXT,
  membership,
  NONCE_RE,
  otherMemberId,
  ownDevice,
} from "@/lib/dm";
import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { gate } from "@/lib/restrictions";

type Ctx = { params: Promise<{ id: string }> };

/**
 * ?deviceId=… → bu cihaz için şifrelenmiş zarflar (ve gönderen cihazın açık
 * anahtarı). ?after=ISO yalnızca yenileri, ?before=ISO eskileri getirir.
 */
export async function GET(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  if (!(await membership(id, session.id))) {
    return NextResponse.json({ error: "Sohbet bulunamadı" }, { status: 404 });
  }
  const sp = request.nextUrl.searchParams;
  const deviceId = sp.get("deviceId") ?? "";
  const device = await ownDevice(deviceId, session.id);
  if (!device) return NextResponse.json({ error: "Cihaz kayıtlı değil" }, { status: 400 });
  await prisma.dmDevice.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });

  const after = sp.get("after");
  const before = sp.get("before");
  const otherId = await otherMemberId(id, session.id);
  const other = otherId
    ? await prisma.user.findUnique({
        where: { id: otherId },
        select: { id: true, name: true, username: true, avatarUrl: true },
      })
    : null;
  const otherMember = otherId ? await membership(id, otherId) : null;

  const rows = await prisma.dmMessage.findMany({
    where: {
      conversationId: id,
      ...(after ? { createdAt: { gt: new Date(after) } } : before ? { createdAt: { lt: new Date(before) } } : {}),
    },
    orderBy: { createdAt: after ? "asc" : "desc" },
    take: 60,
    include: {
      envelopes: { where: { deviceId: device.id } },
    },
  });
  if (!after) rows.reverse();

  // Sesli arama kayıtları (WhatsApp'taki gibi sohbet akışında gösterilir). Şifreli değildir;
  // zaten sunucuda tutulan üst veridir. Sayfanın kapsadığı zaman aralığıyla sınırlanır.
  const calls = otherId ? await callsBetween(session.id, otherId, rows, after, before) : [];

  const senderDeviceIds = [...new Set(rows.map((r) => r.senderDeviceId))];
  const senderKeys = new Map(
    (
      await prisma.dmDevice.findMany({
        where: { id: { in: senderDeviceIds } },
        select: { id: true, publicKey: true },
      })
    ).map((d) => [d.id, d.publicKey]),
  );

  return NextResponse.json({
    other: other ? { ...other, username: other.username ?? other.name } : null,
    otherLastReadAt: otherMember?.lastReadAt?.toISOString() ?? null,
    messages: rows.map((m) => {
      const env = m.envelopes[0];
      return {
        id: m.id,
        senderId: m.senderId,
        senderDeviceId: m.senderDeviceId,
        senderPublicKey: senderKeys.get(m.senderDeviceId) ?? null,
        createdAt: m.createdAt.toISOString(),
        // Bu cihaz mesajdan sonra eklendiyse zarf yoktur
        nonce: env?.nonce ?? null,
        ciphertext: env?.ciphertext ?? null,
      };
    }),
    calls,
  });
}

const FINISHED = ["ended", "missed", "declined", "busy", "failed"];

async function callsBetween(
  me: string,
  other: string,
  rows: { createdAt: Date }[],
  after: string | null,
  before: string | null,
) {
  const pair = {
    OR: [
      { callerId: me, calleeId: other },
      { callerId: other, calleeId: me },
    ],
    status: { in: FINISHED },
  };
  // Sayfa doluysa (60) daha eski mesajlar var: aramaları en eski mesajdan itibaren sınırla
  const floor = !after && rows.length >= 60 ? rows[0].createdAt : null;
  const where = after
    ? // Son mesajdan sonra biten aramalar (mesaj gelmese de akışa düşsün)
      { ...pair, endedAt: { gt: new Date(after) } }
    : {
        ...pair,
        createdAt: {
          ...(floor ? { gte: floor } : {}),
          ...(before ? { lt: new Date(before) } : {}),
        },
      };
  const list = await prisma.call.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, callerId: true, status: true, createdAt: true, answeredAt: true, endedAt: true },
  });
  return list.reverse().map((c) => ({
    id: c.id,
    callerId: c.callerId,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
    durationSec:
      c.answeredAt && c.endedAt
        ? Math.max(0, Math.round((c.endedAt.getTime() - c.answeredAt.getTime()) / 1000))
        : 0,
  }));
}

const sendSchema = z.object({
  deviceId: z.string().min(1),
  envelopes: z
    .array(
      z.object({
        deviceId: z.string().min(1),
        nonce: z.string().regex(NONCE_RE),
        ciphertext: z.string().min(16).max(MAX_CIPHERTEXT),
      }),
    )
    .min(1)
    .max(25),
});

/** Her alıcı cihaz için ayrı şifrelenmiş zarflarla mesaj gönderir. */
export async function POST(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  if (!(await membership(id, session.id))) {
    return NextResponse.json({ error: "Sohbet bulunamadı" }, { status: 404 });
  }
  const g = await gate(session.id, "dm");
  if (!g.ok) return NextResponse.json({ error: g.error }, { status: g.status });

  const parsed = sendSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz mesaj" }, { status: 400 });
  const body = parsed.data;

  if (!(await ownDevice(body.deviceId, session.id))) {
    return NextResponse.json({ error: "Cihaz kayıtlı değil" }, { status: 400 });
  }
  const otherId = await otherMemberId(id, session.id);
  if (!otherId) return NextResponse.json({ error: "Sohbet bulunamadı" }, { status: 404 });
  if (await isBlockedBetween(session.id, otherId)) {
    return NextResponse.json({ error: "Bu kullanıcıya mesaj gönderemezsin" }, { status: 403 });
  }

  // Zarflar yalnızca sohbet üyelerinin etkin cihazlarına gidebilir; karşı tarafın
  // en az bir cihazı için şifrelenmiş olmalı.
  const devices = await activeDevices([session.id, otherId]);
  const valid = new Map(devices.map((d) => [d.id, d.userId]));
  const envelopes = [...new Map(body.envelopes.map((e) => [e.deviceId, e])).values()];
  if (envelopes.some((e) => !valid.has(e.deviceId))) {
    return NextResponse.json(
      { error: "Alıcı cihaz listesi güncel değil, tekrar dene", stale: true },
      { status: 409 },
    );
  }
  const otherDevices = devices.filter((d) => d.userId === otherId).map((d) => d.id);
  if (!otherDevices.length) {
    return NextResponse.json(
      { error: "Karşı taraf henüz şifreli mesajlaşmayı açmadı. Uygulamayı açtığında mesaj gönderebilirsin." },
      { status: 409 },
    );
  }
  if (otherDevices.some((d) => !envelopes.find((e) => e.deviceId === d))) {
    return NextResponse.json(
      { error: "Alıcı cihaz listesi güncel değil, tekrar dene", stale: true },
      { status: 409 },
    );
  }

  const recent = await prisma.dmMessage.count({
    where: { senderId: session.id, createdAt: { gt: new Date(Date.now() - 60_000) } },
  });
  if (recent >= 40) {
    return NextResponse.json({ error: "Çok hızlı mesaj gönderiyorsun" }, { status: 429 });
  }

  const now = new Date();
  const msg = await prisma.dmMessage.create({
    data: {
      conversationId: id,
      senderId: session.id,
      senderDeviceId: body.deviceId,
      createdAt: now,
      envelopes: { create: envelopes },
    },
  });
  await prisma.$transaction([
    prisma.conversation.update({ where: { id }, data: { lastMessageAt: now } }),
    prisma.conversationMember.update({
      where: { conversationId_userId: { conversationId: id, userId: session.id } },
      data: { lastReadAt: now },
    }),
  ]);
  // İçerik bildirimde yer almaz
  await notify({ userId: otherId, actorId: session.id, type: "dm", text: "Sana yeni bir mesaj gönderdi" });

  return NextResponse.json({ id: msg.id, createdAt: now.toISOString() }, { status: 201 });
}
