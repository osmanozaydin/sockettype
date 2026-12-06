import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { isBlockedBetween } from "@/lib/blocks";
import { sendVoipPush } from "@/lib/apns";
import { inCall, pushSignal, sweepCalls } from "@/lib/calls";
import { activeDevices, MAX_CIPHERTEXT, NONCE_RE, ownDevice } from "@/lib/dm";
import { prisma } from "@/lib/prisma";
import { gate } from "@/lib/restrictions";

const schema = z.object({
  calleeId: z.string().min(1),
  deviceId: z.string().min(1),
  /** Karşı tarafın her cihazı için ayrı şifrelenmiş SDP teklifi */
  offers: z
    .array(
      z.object({
        deviceId: z.string().min(1),
        nonce: z.string().regex(NONCE_RE),
        ciphertext: z.string().min(1).max(MAX_CIPHERTEXT),
      }),
    )
    .min(1)
    .max(20),
});

/** Sesli arama başlatır: karşı tarafın her cihazına şifreli teklif bırakır. */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const body = parsed.data;
  if (body.calleeId === session.id) {
    return NextResponse.json({ error: "Kendini arayamazsın" }, { status: 400 });
  }
  const g = await gate(session.id, "dm");
  if (!g.ok) return NextResponse.json({ error: g.error }, { status: g.status });
  if (!(await ownDevice(body.deviceId, session.id))) {
    return NextResponse.json({ error: "Bu cihaz kayıtlı değil", stale: true }, { status: 409 });
  }
  const callee = await prisma.user.findUnique({
    where: { id: body.calleeId },
    select: { id: true, bannedAt: true, bannedUntil: true },
  });
  if (!callee || callee.bannedAt) return NextResponse.json({ error: "Kullanıcı bulunamadı" }, { status: 404 });
  if (await isBlockedBetween(session.id, callee.id)) {
    return NextResponse.json({ error: "Bu kullanıcıyı arayamazsın" }, { status: 403 });
  }

  // Kısa sürede çok fazla arama başlatılmasın
  const recent = await prisma.call.count({
    where: { callerId: session.id, createdAt: { gt: new Date(Date.now() - 60_000) } },
  });
  if (recent >= 6) {
    return NextResponse.json({ error: "Çok sık arama yapıyorsun, biraz bekle" }, { status: 429 });
  }

  await sweepCalls();
  const devices = await activeDevices([callee.id]);
  if (!devices.length) {
    return NextResponse.json(
      { error: "Karşı taraf henüz şifreli mesajlaşmayı açmadı" },
      { status: 409 },
    );
  }
  const offers = body.offers.filter((o) => devices.some((d) => d.id === o.deviceId));
  if (!offers.length) {
    return NextResponse.json({ error: "Cihaz listesi değişti", stale: true }, { status: 409 });
  }

  const me = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, name: true, username: true, avatarUrl: true },
  });
  const busy = (await inCall(callee.id)) || (await inCall(session.id));
  const call = await prisma.call.create({
    data: {
      callerId: session.id,
      calleeId: callee.id,
      callerDeviceId: body.deviceId,
      status: busy ? "busy" : "ringing",
      endReason: busy ? "busy" : null,
      endedAt: busy ? new Date() : null,
    },
  });
  if (busy) {
    return NextResponse.json({ error: "Karşı taraf şu an başka bir görüşmede", busy: true, id: call.id }, { status: 409 });
  }

  const caller = me ? { ...me, username: me.username ?? me.name } : null;
  await Promise.all(
    offers.map((o) =>
      pushSignal({
        callId: call.id,
        toUserId: callee.id,
        toDeviceId: o.deviceId,
        fromDeviceId: body.deviceId,
        kind: "offer",
        nonce: o.nonce,
        ciphertext: o.ciphertext,
        meta: { caller },
      }),
    ),
  );
  // Uygulaması kapalı iPhone'ları PushKit ile uyandır (CallKit ekranı)
  void sendVoipPush(callee.id, {
    kind: "incoming",
    callId: call.id,
    callerId: session.id,
    callerName: me?.name ?? "SocketType",
    callerUsername: me?.username ?? undefined,
  }).catch(() => undefined);
  return NextResponse.json({ id: call.id, createdAt: call.createdAt }, { status: 201 });
}
