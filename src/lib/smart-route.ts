import { getAppSettings } from "@/lib/app-settings";
import { distanceToPolylineMeters } from "@/lib/geo";
import { evrenChat, type EvrenMessage, type EvrenTool } from "@/lib/evren";
import {
  layaConfigured,
  layaScore01,
  layaSystemOne,
  layaYes,
} from "@/lib/laya";
import {
  planChargingRoute,
  type RoutePlanResult,
} from "@/lib/route-planner";
import type { StationSummary } from "@/lib/types";

const CORRIDOR_METERS = 8000;
const MAX_LIST = 80;

export type SmartRouteInput = {
  coords: [number, number][];
  distanceKm: number;
  durationSec: number;
  wltpKm: number;
  startSoc: number;
  endSoc: number;
  chargeTargetSoc: number;
  stations: StationSummary[];
  preferredBrands: string[];
  brandMode: "preferred" | "all";
};

export type SmartRouteOutput = RoutePlanResult & {
  llmNotes?: string;
  llmUsed: boolean;
};

type CorridorStation = {
  id: number;
  title: string;
  brand: string;
  available: boolean;
  alongKm: number;
  offsetM: number;
  lat: number;
  lng: number;
};

function corridorStations(
  stations: StationSummary[],
  coords: [number, number][],
): CorridorStation[] {
  const out: CorridorStation[] = [];
  for (const station of stations) {
    const { distance, alongKmApprox } = distanceToPolylineMeters(
      { lat: station.lat, lng: station.lng },
      coords,
    );
    if (distance > CORRIDOR_METERS) continue;
    out.push({
      id: station.id,
      title: station.title,
      brand: station.brand,
      available: station.available,
      alongKm: Math.round(alongKmApprox * 10) / 10,
      offsetM: Math.round(distance),
      lat: station.lat,
      lng: station.lng,
    });
  }
  out.sort((a, b) => a.alongKm - b.alongKm);
  return out;
}

const tools: EvrenTool[] = [
  {
    type: "function",
    function: {
      name: "list_corridor_stations",
      description:
        "Rota koridorundaki şarj istasyonu adaylarını listeler (marka, menzil km, müsaitlik).",
      parameters: {
        type: "object",
        properties: {
          brands: {
            type: "array",
            items: { type: "string" },
            description: "İsteğe bağlı marka filtresi",
          },
          availableOnly: {
            type: "boolean",
            description: "Sadece müsait istasyonlar",
          },
          limit: {
            type: "number",
            description: "Maksimum kayıt (varsayılan 60)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "build_charging_plan",
      description:
        "Verilen istasyon kimlikleriyle (veya tüm adaylarla) şarj durağı planı üretir.",
      parameters: {
        type: "object",
        properties: {
          stationIds: {
            type: "array",
            items: { type: "number" },
            description:
              "Kullanılacak istasyon id listesi. Boş bırakılırsa tüm koridor adayları kullanılır.",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "finish",
      description: "Nihai planı kilitle ve kısa Türkçe gerekçe yaz.",
      parameters: {
        type: "object",
        properties: {
          notes: {
            type: "string",
            description: "Kullanıcıya gösterilecek kısa açıklama",
          },
          useLastPlan: {
            type: "boolean",
            description: "Son başarılı build_charging_plan sonucunu kullan",
          },
        },
        required: ["notes"],
      },
    },
  },
];

function runPlan(
  input: SmartRouteInput,
  pool: StationSummary[],
): RoutePlanResult {
  return planChargingRoute({
    coords: input.coords,
    distanceKm: input.distanceKm,
    durationSec: input.durationSec,
    wltpKm: input.wltpKm,
    startSoc: input.startSoc,
    endSoc: input.endSoc,
    chargeTargetSoc: input.chargeTargetSoc,
    stations: pool,
    corridorMeters: CORRIDOR_METERS,
  });
}

export async function smartPlanChargingRoute(
  input: SmartRouteInput,
): Promise<SmartRouteOutput> {
  const deterministic = runPlan(input, input.stations);
  const settings = await getAppSettings().catch(() => null);
  const useLayaGate = settings?.llm.useLayaGate !== false;
  const useDeepSeek = settings?.llm.useDeepSeekTools !== false;
  const maxToolRounds = settings?.llm.maxToolRounds ?? 6;

  // Laya: hızlı karar — iyi deterministik planı DeepSeek ile gereksiz iyileştirme.
  if (useLayaGate && layaConfigured() && deterministic.ok) {
    try {
      const planConfidenceCriteria = [
        "yetersiz: varış SoC riskli, çok fazla durak veya favori markalara uyumsuz",
        "zayıf: kabul edilebilir ama durak/marka/SoC iyileştirilebilir",
        "yeterli: güvenli varış SoC, makul durak sayısı, marka uyumu iyi",
        "çok iyi: iyileştirmeye gerek yok, plan net ve güvenli",
      ];
      const answers = await layaSystemOne({
        state: [
          `EV şarj rota planı: ${input.distanceKm.toFixed(1)} km,`,
          `WLTP ${input.wltpKm} km, SoC %${input.startSoc}→%${input.endSoc},`,
          `hedef şarj %${input.chargeTargetSoc}, marka modu ${input.brandMode}.`,
          input.preferredBrands.length
            ? `Favori markalar: ${input.preferredBrands.join(", ")}.`
            : "Favori marka yok.",
          `Deterministik plan başarılı, ${deterministic.stops.length} durak,`,
          `tahmini varış SoC %${deterministic.estimatedArrivalSoc}.`,
        ].join(" "),
        questions: {
          plan_confidence: {
            type: "score",
            instructions:
              "Bu deterministik EV şarj planı ne kadar yeterli? Az durak, güvenli varış SoC ve tercih markalarına uyum daha yüksek seviye demektir.",
            criteria: planConfidenceCriteria,
          },
          refine_with_llm: {
            type: "noul",
            instructions:
              "Bu planı ek bir LLM ile yeniden iyileştirmek gerekir mi?",
            criteria: {
              true: "plan zayıf veya riskli; LLM ile durak/marka seçimini iyileştirmek gerekir",
              false: "mevcut plan yeterli; ek LLM iyileştirmesi gereksiz",
            },
          },
        },
        timeoutMs: 6_000,
      });

      const confidence = layaScore01(answers, "plan_confidence") ?? 0;
      const shouldRefine = layaYes(answers, "refine_with_llm", 0.55);
      if (!shouldRefine && confidence >= 0.55) {
        return {
          ...deterministic,
          llmUsed: true,
          llmNotes: `Laya onayladı (güven ${confidence.toFixed(2)}).`,
        };
      }
      if (!useDeepSeek) {
        return {
          ...deterministic,
          llmUsed: true,
          llmNotes: `Laya skoru ${confidence.toFixed(2)}; DeepSeek kapalı.`,
        };
      }
    } catch (error) {
      console.error("laya gate failed, continuing with DeepSeek", error);
    }
  }

  if (!useDeepSeek) {
    return {
      ...deterministic,
      llmUsed: false,
      llmNotes: undefined,
    };
  }

  try {
    const corridor = corridorStations(input.stations, input.coords);
    const byId = new Map(input.stations.map((s) => [s.id, s]));
    let lastPlan: RoutePlanResult = deterministic;
    let finishedNotes: string | undefined;

    const messages: EvrenMessage[] = [
      {
        role: "system",
        content: [
          "Türkiye EV şarj rota asistanısın.",
          "Amacın menzil güvenli, az duraklı ve mümkünse tercih edilen markalara uygun plan üretmek.",
          `Marka modu: ${input.brandMode}.`,
          input.preferredBrands.length
            ? `Tercih edilen markalar: ${input.preferredBrands.join(", ")}.`
            : "Tercih edilen marka yok.",
          "Önce list_corridor_stations ile adayları gör, sonra build_charging_plan ile dene, en sonda finish çağır.",
          "Uydurma istasyon id kullanma. Sadece tool sonuçlarındaki id'leri kullan.",
        ].join(" "),
      },
      {
        role: "user",
        content: JSON.stringify({
          totalDistanceKm: input.distanceKm,
          durationSec: input.durationSec,
          wltpKm: input.wltpKm,
          startSoc: input.startSoc,
          endSoc: input.endSoc,
          chargeTargetSoc: input.chargeTargetSoc,
          corridorStationCount: corridor.length,
          brandMode: input.brandMode,
          preferredBrands: input.preferredBrands,
        }),
      },
    ];

    for (let round = 0; round < maxToolRounds; round++) {
      const assistant = await evrenChat({
        messages,
        tools,
        timeoutMs: 20_000,
        maxTokens: 1500,
      });
      messages.push({
        role: "assistant",
        content: assistant.content ?? null,
        tool_calls: assistant.tool_calls,
      });

      const calls = assistant.tool_calls ?? [];
      if (!calls.length) {
        if (assistant.content?.trim()) finishedNotes = assistant.content.trim();
        break;
      }

      let shouldStop = false;
      for (const call of calls) {
        const name = call.function.name;
        let args: Record<string, unknown> = {};
        try {
          args = JSON.parse(call.function.arguments || "{}") as Record<
            string,
            unknown
          >;
        } catch {
          args = {};
        }

        let toolResult: unknown;
        if (name === "list_corridor_stations") {
          const brands = Array.isArray(args.brands)
            ? (args.brands as unknown[]).map(String)
            : null;
          const availableOnly = Boolean(args.availableOnly);
          const limit = Math.min(
            MAX_LIST,
            Math.max(10, Number(args.limit) || 60),
          );
          let list = corridor;
          if (brands?.length) {
            const wanted = new Set(
              brands.map((b) => b.trim().toLocaleLowerCase("tr-TR")),
            );
            list = list.filter((s) =>
              wanted.has(s.brand.toLocaleLowerCase("tr-TR")),
            );
          }
          if (availableOnly) list = list.filter((s) => s.available);
          toolResult = {
            count: list.length,
            stations: list.slice(0, limit).map((s) => ({
              id: s.id,
              title: s.title,
              brand: s.brand,
              available: s.available,
              alongKm: s.alongKm,
              offsetM: s.offsetM,
            })),
          };
        } else if (name === "build_charging_plan") {
          const ids = Array.isArray(args.stationIds)
            ? (args.stationIds as unknown[])
                .map((v) => Number(v))
                .filter((n) => Number.isFinite(n))
            : [];
          const pool =
            ids.length > 0
              ? ids.map((id) => byId.get(id)).filter(Boolean) as StationSummary[]
              : input.stations;
          lastPlan = runPlan(input, pool.length ? pool : input.stations);
          toolResult = {
            ok: lastPlan.ok,
            error: lastPlan.error,
            stopCount: lastPlan.stops.length,
            estimatedArrivalSoc: lastPlan.estimatedArrivalSoc,
            stops: lastPlan.stops.map((s) => ({
              order: s.order,
              stationId: s.stationId,
              brand: s.brand,
              title: s.title,
              alongRouteKm: s.alongRouteKm,
              arriveSoc: s.arriveSoc,
              departSoc: s.departSoc,
            })),
          };
        } else if (name === "finish") {
          finishedNotes =
            typeof args.notes === "string" ? args.notes.trim() : undefined;
          shouldStop = true;
          toolResult = { ok: true };
        } else {
          toolResult = { error: `Bilinmeyen tool: ${name}` };
        }

        messages.push({
          role: "tool",
          tool_call_id: call.id,
          name,
          content: JSON.stringify(toolResult),
        });
      }

      if (shouldStop) break;
    }

    const best =
      lastPlan.ok || !deterministic.ok ? lastPlan : deterministic;

    return {
      ...best,
      llmUsed: true,
      llmNotes: finishedNotes,
    };
  } catch (error) {
    console.error("smartPlanChargingRoute fallback", error);
    return {
      ...deterministic,
      llmUsed: false,
      llmNotes: undefined,
    };
  }
}
