import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { AuthUser } from "@/lib/types";

export type AdminUser = AuthUser & { role: string };

function adminEmailsFromEnv() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLocaleLowerCase("tr-TR"))
    .filter(Boolean);
}

export async function requireAdmin(): Promise<AdminUser | null> {
  const session = await getSessionUser();
  if (!session) return null;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.id },
    select: { id: true, email: true, name: true, role: true },
  });
  if (!dbUser) return null;

  const envAdmin = adminEmailsFromEnv().includes(
    dbUser.email.toLocaleLowerCase("tr-TR"),
  );
  if (dbUser.role !== "ADMIN" && !envAdmin) return null;

  if (envAdmin && dbUser.role !== "ADMIN") {
    await prisma.user.update({
      where: { id: dbUser.id },
      data: { role: "ADMIN" },
    });
  }

  return {
    id: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: "ADMIN",
  };
}
