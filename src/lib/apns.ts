import { sign } from "node:crypto";
import http2 from "node:http2";
import { prisma } from "@/lib/prisma";

/**
 * Apple Push Notification service — token tabanlı (.p8) kimlik doğrulama, HTTP/2.
 * Ortam değişkenleri: APNS_KEY_ID, APNS_TEAM_ID, APNS_KEY_P8, APNS_BUNDLE_ID (ops.)
 */
const BUNDLE = process.env.APNS_BUNDLE_ID ?? "com.sockettype.app";

export function apnsConfigured() {
  return Boolean(process.env.APNS_KEY_ID && process.env.APNS_TEAM_ID && process.env.APNS_KEY_P8);
}

type G = { __apnsJwt?: { token: string; at: number }; __apnsSessions?: Map<string, http2.ClientHttp2Session> };
const g = globalThis as unknown as G;
const sessions = g.__apnsSessions ?? (g.__apnsSessions = new Map());

function b64url(input: Buffer | string) {
  return Buffer.from(input).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function jwt() {
  const now = Math.floor(Date.now() / 1000);
  if (g.__apnsJwt && now - g.__apnsJwt.at < 40 * 60) return g.__apnsJwt.token;
  const key = (process.env.APNS_KEY_P8 ?? "").replace(/\\n/g, "\n");
  const head = b64url(JSON.stringify({ alg: "ES256", kid: process.env.APNS_KEY_ID }));
  const body = b64url(JSON.stringify({ iss: process.env.APNS_TEAM_ID, iat: now }));
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" });
  const token = `${head}.${body}.${b64url(sig)}`;
  g.__apnsJwt = { token, at: now };
  return token;
}

function session(host: string) {
  const existing = sessions.get(host);
  if (existing && !existing.closed && !existing.destroyed) return existing;
  const s = http2.connect(`https://${host}`);
  const drop = () => {
    if (sessions.get(host) === s) sessions.delete(host);
  };
  s.on("error", drop);
  s.on("close", drop);
  s.on("goaway", drop);
  s.setTimeout(10 * 60_000, () => s.close());
  sessions.set(host, s);
  return s;
}

type Result = { status: number; reason?: string };

function send(host: string, deviceToken: string, headers: Record<string, string>, payload: unknown) {
  return new Promise<Result>((resolve) => {
    let req: http2.ClientHttp2Stream;
    try {
      req = session(host).request({
        ":method": "POST",
        ":path": `/3/device/${deviceToken}`,
        authorization: `bearer ${jwt()}`,
        ...headers,
      });
    } catch {
      resolve({ status: 0, reason: "connect" });
      return;
    }
    let status = 0;
    let data = "";
    const timer = setTimeout(() => {
      req.close();
      resolve({ status: 0, reason: "timeout" });
    }, 8000);
    req.setEncoding("utf8");
    req.on("response", (h) => (status = Number(h[":status"] ?? 0)));
    req.on("data", (c: string) => (data += c));
    req.on("end", () => {
      clearTimeout(timer);
      let reason: string | undefined;
      try {
        reason = data ? (JSON.parse(data) as { reason?: string }).reason : undefined;
      } catch {
        reason = undefined;
      }
      resolve({ status, reason });
    });
    req.on("error", () => {
      clearTimeout(timer);
      resolve({ status: 0, reason: "stream" });
    });
    req.end(JSON.stringify(payload));
  });
}

export type VoipPayload = {
  kind: "incoming" | "cancel";
  callId: string;
  callerId?: string;
  callerName?: string;
  callerUsername?: string;
};

/**
 * Kullanıcının iOS cihazlarına VoIP push gönderir. PushKit uygulamayı kapalıyken bile
 * uyandırır; uygulama CallKit ile sistem arama ekranını gösterir.
 */
export async function sendVoipPush(
  userId: string,
  payload: VoipPayload,
  opts: { skipDevice?: (deviceId: string | null) => boolean } = {},
) {
  if (!apnsConfigured()) return;
  const tokens = await prisma.pushToken.findMany({ where: { userId, kind: "voip" } });
  await Promise.all(
    tokens
      .filter((t) => !opts.skipDevice?.(t.deviceId))
      .map(async (t) => {
        const host = t.env === "development" ? "api.sandbox.push.apple.com" : "api.push.apple.com";
        const r = await send(
          host,
          t.token,
          {
            "apns-topic": `${BUNDLE}.voip`,
            "apns-push-type": "voip",
            "apns-priority": "10",
            // Çalma süresi geçtiyse teslim etme
            "apns-expiration": String(Math.floor(Date.now() / 1000) + (payload.kind === "incoming" ? 40 : 15)),
            "apns-collapse-id": payload.callId.slice(0, 64),
          },
          { aps: {}, ...payload },
        );
        if (r.status === 410 || (r.status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(r.reason ?? ""))) {
          await prisma.pushToken.delete({ where: { id: t.id } }).catch(() => undefined);
        } else if (r.status !== 200) {
          console.warn("[apns] voip push failed", r.status, r.reason ?? "");
        }
      }),
  );
}
