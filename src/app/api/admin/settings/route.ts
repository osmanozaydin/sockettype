import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { getAppSettings, saveAppSettings } from "@/lib/app-settings";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }
  const settings = await getAppSettings();
  return NextResponse.json({ settings });
}

const patchSchema = z.object({
  site: z
    .object({
      title: z.string().optional(),
      supportEmail: z.string().optional(),
      maintenanceMode: z.boolean().optional(),
    })
    .optional(),
  mobile: z
    .object({
      minAppVersion: z.string().optional(),
      forceUpdate: z.boolean().optional(),
      routeUsesFavoriteBrands: z.boolean().optional(),
      showBrandFallbackPrompt: z.boolean().optional(),
    })
    .optional(),
  llm: z
    .object({
      enabled: z.boolean().optional(),
      chatModel: z.string().optional(),
      layaModel: z.string().optional(),
      useLayaGate: z.boolean().optional(),
      useDeepSeekTools: z.boolean().optional(),
      maxToolRounds: z.number().int().min(1).max(12).optional(),
    })
    .optional(),
});

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  try {
    const body = patchSchema.parse(await request.json());
    const settings = await saveAppSettings(body);
    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: "Kaydedilemedi" }, { status: 500 });
  }
}
