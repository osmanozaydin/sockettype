import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const email = (process.env.ADMIN_BOOTSTRAP_EMAIL ?? "")
  .trim()
  .toLocaleLowerCase("tr-TR");
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD ?? "";
const name = (process.env.ADMIN_BOOTSTRAP_NAME ?? "Admin").trim() || "Admin";

if (!email || !password) {
  console.log("[ensure-admin] ADMIN_BOOTSTRAP_EMAIL/PASSWORD yok, atlandı");
  process.exit(0);
}

if (password.length < 8) {
  console.error("[ensure-admin] Şifre en az 8 karakter olmalı");
  process.exit(1);
}

const prisma = new PrismaClient();

try {
  const passwordHash = await bcrypt.hash(password, 10);
  const usernameBase =
    String(name)
      .toLocaleLowerCase("tr-TR")
      .replace(/[^a-z0-9]+/g, "")
      .slice(0, 16) || "admin";
  const user = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name,
      username: usernameBase,
      passwordHash,
      role: "ADMIN",
    },
    update: {
      name,
      passwordHash,
      role: "ADMIN",
    },
  });
  console.log(`[ensure-admin] Admin hazır: ${user.email} (${user.role})`);
} catch (error) {
  console.error("[ensure-admin] Hata:", error);
  process.exit(1);
} finally {
  await prisma.$disconnect();
}
