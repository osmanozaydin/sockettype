import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import nacl from "tweetnacl";
import { api } from "@/src/api/client";
import type { DmDevice, DmRawMessage } from "@/src/api/types";

/**
 * Uçtan uca şifreli DM (mobil). Web ile aynı protokol:
 * - Her cihazın X25519 anahtar çifti vardır; gizli anahtar yalnızca bu
 *   cihazın SecureStore'unda (iOS Keychain) durur.
 * - Mesaj {v:1,t} JSON'u, sohbetteki tüm etkin cihazlar için ayrı ayrı
 *   nacl.box (X25519 + XSalsa20-Poly1305) ile şifrelenir.
 */

// Hermes'te crypto.getRandomValues olmayabilir: güvenli rastgeleliği expo-crypto'dan al
nacl.setPRNG((x, n) => {
  const bytes = Crypto.getRandomBytes(n);
  for (let i = 0; i < n; i++) x[i] = bytes[i];
});

export type DeviceKey = { deviceId: string; publicKey: string; secretKey: Uint8Array };

const keyName = (userId: string) => `st_dm_key_${userId.replace(/[^A-Za-z0-9._-]/g, "")}`;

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

function utf8Encode(str: string) {
  const out: number[] = [];
  for (const ch of str) {
    let c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else {
      c = Math.min(c, 0x10ffff);
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
  }
  return new Uint8Array(out);
}

function utf8Decode(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    let c: number;
    if (b < 0x80) c = b;
    else if (b < 0xe0) c = ((b & 31) << 6) | (bytes[i++] & 63);
    else if (b < 0xf0) c = ((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    else c = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
    s += String.fromCodePoint(c);
  }
  return s;
}

function deviceLabel() {
  return Platform.OS === "ios" ? "iPhone · SocketType" : Platform.OS === "android" ? "Android · SocketType" : "SocketType";
}

type Stored = { deviceId: string; publicKey: string; secretKey: string };
const pending = new Map<string, Promise<DeviceKey>>();

/** Bu cihazın anahtarını yükler; yoksa üretip açık anahtarı sunucuya kaydeder. */
export function ensureDevice(userId: string): Promise<DeviceKey> {
  const running = pending.get(userId);
  if (running) return running;
  const p = (async () => {
    const raw = await SecureStore.getItemAsync(keyName(userId)).catch(() => null);
    const existing = raw ? (JSON.parse(raw) as Stored) : null;
    if (existing) {
      try {
        const r = await api.registerDmDevice(existing.publicKey, deviceLabel());
        if (r.device.id !== existing.deviceId) {
          await SecureStore.setItemAsync(keyName(userId), JSON.stringify({ ...existing, deviceId: r.device.id }), {
            keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
          });
        }
        return { deviceId: r.device.id, publicKey: existing.publicKey, secretKey: fromB64(existing.secretKey) };
      } catch (e) {
        // Anahtar iptal edildiyse (409) yenisini üret; diğer hatalarda vazgeç
        if (!(e instanceof Error) || !/kullanılamaz/.test(e.message)) throw e;
      }
    }
    const kp = nacl.box.keyPair();
    const publicKey = toB64(kp.publicKey);
    const r = await api.registerDmDevice(publicKey, deviceLabel());
    const stored: Stored = { deviceId: r.device.id, publicKey, secretKey: toB64(kp.secretKey) };
    await SecureStore.setItemAsync(keyName(userId), JSON.stringify(stored), {
      keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
    });
    return { deviceId: r.device.id, publicKey, secretKey: kp.secretKey };
  })();
  pending.set(userId, p);
  p.catch(() => pending.delete(userId));
  return p;
}

export async function forgetDeviceKey(userId: string) {
  pending.delete(userId);
  await SecureStore.deleteItemAsync(keyName(userId)).catch(() => undefined);
}

export function encryptFor(devices: Array<{ id: string; publicKey: string }>, text: string, me: DeviceKey) {
  const msg = utf8Encode(JSON.stringify({ v: 1, t: text }));
  return devices.map((d) => {
    const nonce = nacl.randomBytes(nacl.box.nonceLength);
    const box = nacl.box(msg, nonce, fromB64(d.publicKey), me.secretKey);
    return { deviceId: d.id, nonce: toB64(nonce), ciphertext: toB64(box) };
  });
}

export function decrypt(m: Pick<DmRawMessage, "nonce" | "ciphertext" | "senderPublicKey">, me: DeviceKey) {
  if (!m.nonce || !m.ciphertext || !m.senderPublicKey) return null;
  try {
    const out = nacl.box.open(fromB64(m.ciphertext), fromB64(m.nonce), fromB64(m.senderPublicKey), me.secretKey);
    if (!out) return null;
    const p = JSON.parse(utf8Decode(out)) as { t?: unknown };
    return typeof p.t === "string" ? p.t : null;
  } catch {
    return null;
  }
}

/** Web ile aynı güvenlik numarası (iki tarafta eşleşmeli). */
export function safetyNumber(publicKeys: string[]) {
  const sorted = [...new Set(publicKeys)].sort();
  const h = nacl.hash(utf8Encode(sorted.join("|")));
  const groups: string[] = [];
  for (let i = 0; i < 12; i++) {
    const n = ((h[i * 2] << 8) | h[i * 2 + 1]) % 100000;
    groups.push(String(n).padStart(5, "0"));
  }
  return groups;
}

export async function sendEncrypted(conversationId: string, userIds: string[], text: string, me: DeviceKey) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { devices } = await api.getDmDevices(userIds);
    const r = await api.sendDmMessage(conversationId, me.deviceId, encryptFor(devices as DmDevice[], text, me));
    if (r.ok && r.id && r.createdAt) return { id: r.id, createdAt: r.createdAt };
    if (!(r.status === 409 && r.stale && attempt === 0)) throw new Error(r.error ?? "Mesaj gönderilemedi");
  }
  throw new Error("Mesaj gönderilemedi");
}
