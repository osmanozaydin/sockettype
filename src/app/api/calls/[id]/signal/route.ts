import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { activeDevices, MAX_CIPHERTEXT, NONCE_RE, ownDevice } from "@/lib/dm";
import { cancelRinging, pushSignal } from "@/lib/calls";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  deviceId: z.string().min(1),
  toDeviceId: z.string().min(1),
  kind: z.enum(["answer", "ice", "restart", "restart-answer"]),
  nonce: z.string().regex(NONCE_RE),
  ciphertext: z.string().min(1).max(MAX_CIPHERTEXT),
});

/** Şifreli WebRTC sinyali (yanıt, ICE adayı, ICE yeniden başlatma) iletir. */
export async function POST(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const b = parsed.data;

  const call = await prisma.call.findUnique({ where: { id } });
  if (!call || (call.callerId !== session.id && call.calleeId !== session.id)) {
    return NextResponse.json({ error: "Arama bulunamadı" }, { status: 404 });
  }
  if (!(await ownDevice(b.deviceId, session.id))) {
    return NextResponse.json({ error: "Bu cihaz kayıtlı değil" }, { status: 409 });
  }
  const iAmCaller = call.callerId === session.id;
  const otherUserId = iAmCaller ? call.calleeId : call.callerId;

  if (b.kind === "answer") {
    if (iAmCaller || b.toDeviceId !== call.callerDeviceId) {
      return NextResponse.json({ error: "Geçersiz yanıt" }, { status: 400 });
    }
    const updated = await prisma.call.updateMany({
      where: { id, status: "ringing" },
      data: { status: "active", calleeDeviceId: b.deviceId, answeredAt: new Date() },
    });
    if (!updated.count) {
      return NextResponse.json({ error: "Arama sona erdi" }, { status: 409 });
    }
    await pushSignal({
      callId: id,
      toUserId: call.callerId,
      toDeviceId: call.callerDeviceId,
      fromDeviceId: b.deviceId,
      kind: "answer",
      nonce: b.nonce,
      ciphertext: b.ciphertext,
    });
    // Aynı kullanıcının diğer cihazlarında çalmayı durdur
    const mine = await activeDevices([session.id]);
    await Promise.all(
      mine
        .filter((d) => d.id !== b.deviceId)
        .map((d) =>
          pushSignal({ callId: id, toUserId: session.id, toDeviceId: d.id, kind: "answered-elsewhere" }),
        ),
    );
    cancelRinging(id, session.id, b.deviceId);
    return NextResponse.json({ ok: true });
  }

  // ICE / yeniden başlatma yalnızca görüşmedeki iki cihaz arasında
  if (call.status !== "active" || !call.calleeDeviceId) {
    return NextResponse.json({ error: "Arama aktif değil" }, { status: 409 });
  }
  const myDevice = iAmCaller ? call.callerDeviceId : call.calleeDeviceId;
  const peerDevice = iAmCaller ? call.calleeDeviceId : call.callerDeviceId;
  if (b.deviceId !== myDevice || b.toDeviceId !== peerDevice) {
    return NextResponse.json({ error: "Bu görüşme başka bir cihazda" }, { status: 409 });
  }
  await pushSignal({
    callId: id,
    toUserId: otherUserId,
    toDeviceId: peerDevice,
    fromDeviceId: b.deviceId,
    kind: b.kind,
    nonce: b.nonce,
    ciphertext: b.ciphertext,
  });
  return NextResponse.json({ ok: true });
}
