import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { callBus, markPolling, sweepCalls } from "@/lib/calls";
import { ownDevice } from "@/lib/dm";
import { prisma } from "@/lib/prisma";

const WAIT_MS = 25_000;
let lastSweep = 0;

type Row = Awaited<ReturnType<typeof fetchSignals>>[number];

async function fetchSignals(userId: string, deviceId: string, after: number) {
  return prisma.callSignal.findMany({
    where: {
      toUserId: userId,
      id: { gt: after },
      OR: [{ toDeviceId: null }, { toDeviceId: deviceId }],
    },
    orderBy: { id: "asc" },
    take: 100,
    include: { call: { select: { status: true } } },
  });
}

/**
 * Arama sinyalleri için long-poll. ?deviceId=…&after=N (son alınan sinyal id).
 * after=-1 ilk açılış: yalnızca hâlâ çalan aramaların teklifleri döner.
 * Yeni sinyal gelene ya da 25 sn dolana kadar bekler.
 */
export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const deviceId = sp.get("deviceId") ?? "";
  const after = Number(sp.get("after") ?? "-1");
  if (!(await ownDevice(deviceId, session.id))) {
    return NextResponse.json({ error: "Bu cihaz kayıtlı değil", stale: true }, { status: 409 });
  }

  if (Date.now() - lastSweep > 5000) {
    lastSweep = Date.now();
    await sweepCalls().catch(() => undefined);
  }

  // Onaylanan (bu cihaza özel) sinyalleri temizle
  if (after > 0) {
    await prisma.callSignal.deleteMany({
      where: { toUserId: session.id, toDeviceId: deviceId, id: { lte: after } },
    });
  }

  if (!Number.isFinite(after) || after < 0) {
    const last = await prisma.callSignal.findFirst({ orderBy: { id: "desc" }, select: { id: true } });
    const pending = await fetchSignals(session.id, deviceId, 0);
    const live = pending.filter((s) => s.kind === "offer" && s.call.status === "ringing");
    return NextResponse.json(await shape(live, last?.id ?? 0), { headers: { "Cache-Control": "no-store" } });
  }

  let rows = await fetchSignals(session.id, deviceId, after);
  if (!rows.length) {
    markPolling(deviceId, 1);
    await new Promise<void>((resolve) => {
      const done = () => {
        markPolling(deviceId, -1);
        clearTimeout(timer);
        callBus.off(`u:${session.id}`, done);
        request.signal.removeEventListener("abort", done);
        resolve();
      };
      const timer = setTimeout(done, WAIT_MS);
      callBus.on(`u:${session.id}`, done);
      request.signal.addEventListener("abort", done);
    });
    if (request.signal.aborted) return new NextResponse(null, { status: 499 });
    rows = await fetchSignals(session.id, deviceId, after);
  }
  const cursor = rows.length ? rows[rows.length - 1].id : after;
  // Artık çalmayan aramaların teklifleri gösterilmesin
  const visible = rows.filter((s) => s.kind !== "offer" || s.call.status === "ringing");
  return NextResponse.json(await shape(visible, cursor), { headers: { "Cache-Control": "no-store" } });
}

async function shape(rows: Row[], cursor: number) {
  const deviceIds = [...new Set(rows.map((r) => r.fromDeviceId).filter((x): x is string => Boolean(x)))];
  const keys = deviceIds.length
    ? await prisma.dmDevice.findMany({ where: { id: { in: deviceIds } }, select: { id: true, publicKey: true } })
    : [];
  const keyOf = new Map(keys.map((k) => [k.id, k.publicKey]));
  return {
    cursor,
    signals: rows.map((r) => ({
      id: r.id,
      callId: r.callId,
      kind: r.kind,
      fromDeviceId: r.fromDeviceId,
      senderPublicKey: r.fromDeviceId ? (keyOf.get(r.fromDeviceId) ?? null) : null,
      nonce: r.nonce,
      ciphertext: r.ciphertext,
      meta: r.meta ? (JSON.parse(r.meta) as Record<string, unknown>) : null,
      createdAt: r.createdAt,
    })),
  };
}
