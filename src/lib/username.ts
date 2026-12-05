import { z } from "zod";

export const USERNAME_RE = /^[a-z0-9_]{3,24}$/;
export const USERNAME_HINT = "Kullanıcı adı 3-24 karakter; harf, rakam ve _ olmalı";

/** Sistem sayfalarıyla karışabilecek ya da yanıltıcı adlar. */
const RESERVED = new Set([
  "admin",
  "administrator",
  "root",
  "sockettype",
  "socket_type",
  "destek",
  "support",
  "moderator",
  "moderasyon",
  "sistem",
  "system",
  "api",
  "sosyal",
  "ayarlar",
  "settings",
  "null",
  "undefined",
]);

export function isReservedUsername(u: string) {
  return RESERVED.has(u.toLowerCase());
}

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_RE, USERNAME_HINT)
  .refine((u) => !isReservedUsername(u), "Bu kullanıcı adı kullanılamaz");

export const bioSchema = z.string().trim().max(160, "Biyografi en fazla 160 karakter");
