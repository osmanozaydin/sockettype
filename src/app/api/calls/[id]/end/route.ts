import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { finishCall } from "@/lib/calls";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  reason: z.enum(["hangup", "decline", "cancel", "busy", "failed"]).default("hangup"),
});

/** Aramayı bitirir: çalarken arayan iptal ederse cevapsız, aranan reddederse reddedildi. */
export async function POST(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  const reason = parsed.success ? parsed.data.reason : "hangup";

  const call = await prisma.call.findUnique({ where: { id } });
  if (!call || (call.callerId !== session.id && call.calleeId !== session.id)) {
    return NextResponse.json({ error: "Arama bulunamadı" }, { status: 404 });
  }
  const iAmCaller = call.callerId === session.id;
  let status: "ended" | "missed" | "declined" | "busy" | "failed" = "ended";
  if (call.status === "ringing") {
    if (iAmCaller) status = reason === "failed" ? "failed" : "missed";
    else status = reason === "busy" ? "busy" : "declined";
  } else if (reason === "failed") {
    status = "failed";
  }
  await finishCall(id, status, reason, session.id);
  return NextResponse.json({ ok: true, status });
}
