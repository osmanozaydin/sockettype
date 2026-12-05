"use client";

import nacl from "tweetnacl";

/**
 * Uçtan uca şifreli DM (web). Her cihazın kendi X25519 anahtar çifti vardır;
 * gizli anahtar yalnızca bu tarayıcıda (localStorage) durur, sunucuya gitmez.
 * Mesaj, sohbetteki iki kullanıcının tüm etkin cihazları için ayrı ayrı
 * nacl.box (X25519 + XSalsa20-Poly1305) ile şifrelenir.
 */

const STORE = "st-dm-keys";

type StoredKey = { deviceId: string; publicKey: string; secretKey: string };
export type DeviceKey = { deviceId: string; publicKey: string; secretKey: Uint8Array };
export type PeerDevice = { id: string; userId: string; publicKey: string; label: string; createdAt: string };

const enc = new TextEncoder();
const dec = new TextDecoder();

export function toB64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

export function fromB64(b64: string) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function readStore(): Record<string, StoredKey> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}");
  } catch {
    return {};
  }
}

function writeStore(v: Record<string, StoredKey>) {
  localStorage.setItem(STORE, JSON.stringify(v));
}

export function forgetDeviceKey(userId: string) {
  const all = readStore();
  delete all[userId];
  writeStore(all);
}

function deviceLabel() {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Tarayıcı";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : "Web";
  return `${browser} · ${os}`;
}

const pending = new Map<string, Promise<DeviceKey>>();

async function register(publicKey: string) {
  const res = await fetch("/api/dm/devices", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ publicKey, label: deviceLabel() }),
  });
  const d = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, id: d.device?.id as string | undefined, error: d.error as string | undefined };
}

/** Bu tarayıcının cihaz anahtarını yükler; yoksa üretip sunucuya açık anahtarı kaydeder. */
export function ensureDevice(userId: string): Promise<DeviceKey> {
  const running = pending.get(userId);
  if (running) return running;
  const p = (async () => {
    const all = readStore();
    const existing = all[userId];
    if (existing) {
      const r = await register(existing.publicKey);
      if (r.ok && r.id) {
        if (r.id !== existing.deviceId) {
          all[userId] = { ...existing, deviceId: r.id };
          writeStore(all);
        }
        return { deviceId: r.id, publicKey: existing.publicKey, secretKey: fromB64(existing.secretKey) };
      }
      if (r.status !== 409) throw new Error(r.error ?? "Cihaz kaydedilemedi");
      // Anahtar iptal edilmiş: yenisini üret
    }
    const kp = nacl.box.keyPair();
    const publicKey = toB64(kp.publicKey);
    const r = await register(publicKey);
    if (!r.ok || !r.id) throw new Error(r.error ?? "Cihaz kaydedilemedi");
    all[userId] = { deviceId: r.id, publicKey, secretKey: toB64(kp.secretKey) };
    writeStore(all);
    return { deviceId: r.id, publicKey, secretKey: kp.secretKey };
  })();
  pending.set(userId, p);
  p.catch(() => pending.delete(userId));
  return p;
}

export type Plain = { v: 1; t: string };

export function encryptFor(devices: Array<{ id: string; publicKey: string }>, text: string, me: DeviceKey) {
  const msg = enc.encode(JSON.stringify({ v: 1, t: text } satisfies Plain));
  return devices.map((d) => {
    const nonce = nacl.randomBytes(nacl.box.nonceLength);
    const box = nacl.box(msg, nonce, fromB64(d.publicKey), me.secretKey);
    return { deviceId: d.id, nonce: toB64(nonce), ciphertext: toB64(box) };
  });
}

export function decrypt(
  m: { nonce: string | null; ciphertext: string | null; senderPublicKey: string | null },
  me: DeviceKey,
): string | null {
  if (!m.nonce || !m.ciphertext || !m.senderPublicKey) return null;
  try {
    const out = nacl.box.open(fromB64(m.ciphertext), fromB64(m.nonce), fromB64(m.senderPublicKey), me.secretKey);
    if (!out) return null;
    const p = JSON.parse(dec.decode(out)) as Plain;
    return typeof p.t === "string" ? p.t : null;
  } catch {
    return null;
  }
}

/**
 * Güvenlik numarası: iki kullanıcının tüm cihaz anahtarlarından türetilir.
 * İki tarafta da aynı görünüyorsa araya kimse girmemiştir.
 */
export function safetyNumber(publicKeys: string[]) {
  const sorted = [...new Set(publicKeys)].sort();
  const h = nacl.hash(enc.encode(sorted.join("|")));
  const groups: string[] = [];
  for (let i = 0; i < 12; i++) {
    const n = ((h[i * 2] << 8) | h[i * 2 + 1]) % 100000;
    groups.push(String(n).padStart(5, "0"));
  }
  return groups;
}

/** Mesajı sohbetteki tüm cihazlar için şifreleyip gönderir (cihaz listesi değiştiyse bir kez yeniler). */
export async function sendEncrypted(conversationId: string, userIds: string[], text: string, me: DeviceKey) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const d = await fetch(`/api/dm/devices?userIds=${userIds.join(",")}`).then((r) => r.json());
    const devices = (d.devices ?? []) as PeerDevice[];
    const res = await fetch(`/api/dm/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId: me.deviceId, envelopes: encryptFor(devices, text, me) }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return body as { id: string; createdAt: string };
    if (!(res.status === 409 && body.stale && attempt === 0)) throw new Error(body.error ?? "Mesaj gönderilemedi");
  }
  throw new Error("Mesaj gönderilemedi");
}
