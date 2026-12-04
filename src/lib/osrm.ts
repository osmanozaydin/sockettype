export async function fetchOsrmRoute(
  points: Array<{ lat: number; lng: number }>,
) {
  const path = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson&steps=false`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const data = await res.json();
  if (data.code !== "Ok" || !data.routes?.[0]) {
    throw new Error("Rota bulunamadı");
  }
  const route = data.routes[0];
  return {
    distanceKm: route.distance / 1000,
    durationSec: route.duration as number,
    coords: route.geometry.coordinates as [number, number][],
  };
}
