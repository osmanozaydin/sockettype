import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { applyUserAction } from "@/lib/admin-moderation";

const schema = z.object({
  userId: z.string().min(1),
  action: z.enum(["ban", "unban", "restrict", "unrestrict", "warn", "delete_content", "delete_user"]),
  days: z.number().int().min(1).max(3650).nullable().optional(),
  kind: z.enum(["post", "comment", "follow", "dm"]).optional(),
  reason: z.string().trim().max(500).optional(),
});

/** Admin panelinden doğrudan kullanıcı yaptırımı. */
export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const b = parsed.data;
  const err = await applyUserAction(
    admin.id,
    b.userId,
    b.action === "ban"
      ? { action: "ban", days: b.days ?? null, reason: b.reason }
      : b.action === "restrict"
        ? { action: "restrict", kind: b.kind ?? "post", days: b.days ?? 7, reason: b.reason }
        : b.action === "unrestrict"
          ? { action: "unrestrict", kind: b.kind }
          : b.action === "warn"
            ? { action: "warn", reason: b.reason || "Topluluk kurallarına dikkat et." }
            : { action: b.action },
  );
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  return NextResponse.json({ ok: true });
}
