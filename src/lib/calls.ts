import { createHmac } from "node:crypto";
import { EventEmitter } from "node:events";
import { sendVoipPush } from "@/lib/apns";
import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

/** Çalmanın cevapsız sayılacağı süre */
export const RING_TIMEOUT_MS = 45_000;
/** Kapanmamış (istemcisi kaybolmuş) aktif aramaların üst sınırı */
const MAX_CALL_MS = 4 * 3600_000;
/** Teslim edilmemiş sinyallerin ömrü */
const SIGNAL_TTL_MS = 10 * 60_000;

export type SignalKind =
  | "ring"
  | "offer"
  | "answer"
  | "ice"
  | "restart"
  | "restart-answer"
  | "end"
  | "answered-elsewhere";

/** Aynı süreçteki long-poll isteklerini anında uyandırmak için olay veriyolu. */
type Bus = EventEmitter;
const g = globalThis as unknown as { __callBus?: Bus };
export const callBus: Bus = g.__callBus ?? (g.__callBus = new EventEmitter().setMaxListeners(0));

export function wake(userId: string) {
  callBus.emit(`u:${userId}`);
}

/** Şu an long-poll ile dinleyen cihazlar (uygulaması açık olanlar) */
const pg = globalThis as unknown as { __callPollers?: Map<string, number> };
const pollers: Map<string, number> = pg.__callPollers ?? (pg.__callPollers = new Map());

export function markPolling(deviceId: string, delta: 1 | -1) {
  const n = (pollers.get(deviceId) ?? 0) + delta;
  if (n > 0) pollers.set(deviceId, n);
  else pollers.delete(deviceId);
}

export function isPolling(deviceId: string | null) {
  return Boolean(deviceId && pollers.get(deviceId));
}

/**
 * Kapalı uygulamalarda çalan CallKit ekranını kapatır. Uygulaması açık (dinleyen)
 * cihazlar "end" sinyalini zaten alır; onlara push gönderilmez.
 */
export function cancelRinging(callId: string, calleeId: string, exceptDeviceId?: string | null) {
  void sendVoipPush(
    calleeId,
    { kind: "cancel", callId },
    { skipDevice: (d) => (exceptDeviceId != null && d === exceptDeviceId) || isPolling(d) },
  ).catch(() => undefined);
}

export async function pushSignal(s: {
  callId: string;
  toUserId: string;
  toDeviceId?: string | null;
  fromDeviceId?: string | null;
  kind: SignalKind;
  nonce?: string | null;
  ciphertext?: string | null;
  meta?: Record<string, unknown> | null;
}) {
  await prisma.callSignal.create({
    data: {
      callId: s.callId,
      toUserId: s.toUserId,
      toDeviceId: s.toDeviceId ?? null,
      fromDeviceId: s.fromDeviceId ?? null,
      kind: s.kind,
      nonce: s.nonce ?? null,
      ciphertext: s.ciphertext ?? null,
      meta: s.meta ? JSON.stringify(s.meta) : null,
    },
  });
  wake(s.toUserId);
}

export const LIVE_STATUSES = ["ringing", "active"];

/** Aramayı bitirir ve iki tarafın da tüm ilgili cihazlarına "end" sinyali yollar. */
export async function finishCall(
  callId: string,
  status: "ended" | "missed" | "declined" | "busy" | "failed",
  reason: string,
  byUserId?: string,
) {
  const call = await prisma.call.findUnique({ where: { id: callId } });
  if (!call || !LIVE_STATUSES.includes(call.status)) return call;
  const updated = await prisma.call.updateMany({
    where: { id: callId, status: { in: LIVE_STATUSES } },
    data: { status, endReason: reason, endedAt: new Date() },
  });
  if (!updated.count) return call;
  // İki tarafın tüm cihazlarına: karşı taraf ve kendi diğer cihazlarım ekranı kapatsın
  const meta = { status, reason, by: byUserId ?? null };
  await Promise.all(
    [call.callerId, call.calleeId].map((u) => pushSignal({ callId, toUserId: u, kind: "end", meta })),
  );
  if (call.status === "ringing" && status !== "declined") cancelRinging(callId, call.calleeId);
  if (status === "missed") {
    await notify({ userId: call.calleeId, actorId: call.callerId, type: "missed_call", text: "Cevapsız sesli arama" });
  }
  return { ...call, status };
}

/** Zaman aşımına uğramış aramaları kapatır, eski sinyalleri siler. Ucuzdur; sık çağrılabilir. */
export async function sweepCalls() {
  const now = Date.now();
  const [ringing, stuck] = await Promise.all([
    prisma.call.findMany({
      where: { status: "ringing", createdAt: { lt: new Date(now - RING_TIMEOUT_MS) } },
      select: { id: true },
      take: 50,
    }),
    prisma.call.findMany({
      where: { status: "active", createdAt: { lt: new Date(now - MAX_CALL_MS) } },
      select: { id: true },
      take: 50,
    }),
  ]);
  for (const c of ringing) await finishCall(c.id, "missed", "timeout");
  for (const c of stuck) await finishCall(c.id, "ended", "timeout");
  await prisma.callSignal.deleteMany({ where: { createdAt: { lt: new Date(now - SIGNAL_TTL_MS) } } });
}

/**
 * ICE sunucuları. TURN kimlik bilgileri coturn "use-auth-secret" (TURN REST API)
 * biçiminde, kısa ömürlü üretilir: kullanıcı adı = "sonGeçerlilik:kullanıcıId",
 * parola = base64(HMAC-SHA1(gizli, kullanıcı adı)).
 */
export function iceServers(userId: string) {
  const ttl = 12 * 3600;
  const servers: Array<{ urls: string[]; username?: string; credential?: string }> = [];
  const secret = process.env.TURN_SECRET;
  const urls = (process.env.TURN_URLS ?? "")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  const stun = (process.env.STUN_URLS ?? "stun:stun.l.google.com:19302,stun:stun.cloudflare.com:3478")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  if (stun.length) servers.push({ urls: stun });
  if (secret && urls.length) {
    const username = `${Math.floor(Date.now() / 1000) + ttl}:${userId}`;
    const credential = createHmac("sha1", secret).update(username).digest("base64");
    servers.push({ urls, username, credential });
  }
  return { iceServers: servers, ttl, relay: Boolean(secret && urls.length) };
}

/** Kullanıcı başka bir aramada mı? */
export async function inCall(userId: string) {
  return prisma.call.findFirst({
    where: {
      status: { in: LIVE_STATUSES },
      OR: [{ callerId: userId }, { calleeId: userId }],
      createdAt: { gt: new Date(Date.now() - 4 * 3600_000) },
    },
    select: { id: true },
  });
}
