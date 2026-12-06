import { NextRequest, NextResponse } from "next/server";
import { getStationDetail } from "@/lib/epdk";
import { withSocketNow } from "@/lib/socket-status";
import { rememberSpecs } from "@/lib/station-specs";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const stationId = Number(id);

  if (!Number.isFinite(stationId)) {
    return NextResponse.json({ error: "Geçersiz istasyon id" }, { status: 400 });
  }

  try {
    const detail = await getStationDetail(stationId);
    void rememberSpecs(stationId, detail);
    return NextResponse.json(withSocketNow(detail), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "İstasyon detayı alınamadı" },
      { status: 502 },
    );
  }
}
