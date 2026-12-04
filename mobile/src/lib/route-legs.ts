import type { RoutePlan, RoutePlanStop } from "@/src/api/types";

export type RouteLegPoint =
  | { kind: "origin"; label: string; km: number }
  | { kind: "stop"; label: string; km: number; stop: RoutePlanStop }
  | { kind: "dest"; label: string; km: number };

export type RouteLeg = {
  from: RouteLegPoint;
  to: RouteLegPoint;
  distanceKm: number;
};

export function buildRoutePoints(plan: RoutePlan): RouteLegPoint[] {
  return [
    { kind: "origin", label: plan.origin.label, km: 0 },
    ...plan.stops.map((stop) => ({
      kind: "stop" as const,
      label: stop.title,
      km: stop.alongRouteKm,
      stop,
    })),
    {
      kind: "dest",
      label: plan.destination.label,
      km: plan.totalDistanceKm,
    },
  ];
}

export function buildRouteLegs(plan: RoutePlan): RouteLeg[] {
  const points = buildRoutePoints(plan);
  const legs: RouteLeg[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const from = points[i];
    const to = points[i + 1];
    legs.push({
      from,
      to,
      distanceKm: Math.max(0, Number((to.km - from.km).toFixed(1))),
    });
  }
  return legs;
}

export function formatPriceRange(
  prices: number[],
): string | null {
  const valid = prices.filter((p) => Number.isFinite(p) && p > 0);
  if (!valid.length) return null;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  if (Math.abs(max - min) < 0.01) return `${min.toFixed(2)} ₺`;
  return `${min.toFixed(2)}–${max.toFixed(2)} ₺`;
}
