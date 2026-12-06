import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { iceServers } from "@/lib/calls";

/** WebRTC ICE sunucuları (STUN + kısa ömürlü TURN kimlik bilgileri). */
export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  return NextResponse.json(iceServers(session.id), { headers: { "Cache-Control": "no-store" } });
}
