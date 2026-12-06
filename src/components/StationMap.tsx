"use client";

import { useEffect, useMemo, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
  ZoomControl,
} from "react-leaflet";
import L from "@/lib/leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet-rotate";
import { pointAtDistanceKm } from "@/lib/geo";
import {
  buildRouteMetrics,
  frameFromGps,
  lerpBearing,
  shortestBearingDelta,
  splitRouteCoords,
  type NavFrame,
} from "@/lib/navigation";
import type { RoutePlan, StationSummary } from "@/lib/types";

type Props = {
  stations: StationSummary[];
  selectedId: number | null;
  onSelect: (station: StationSummary) => void;
  routePlan?: RoutePlan | null;
  driving?: boolean;
  focusedStopId?: number | null;
  onSelectStop?: (stationId: number) => void;
  onNavFrame?: (frame: NavFrame | null) => void;
  onGpsError?: (message: string | null) => void;
  mapTapEnabled?: boolean;
  onMapClick?: () => void;
  userCoords?: { lat: number; lng: number } | null;
  focusNearby?: boolean;
};

function MapBackgroundClick({
  enabled,
  onClick,
}: {
  enabled: boolean;
  onClick?: () => void;
}) {
  useMapEvents({
    click: () => {
      if (!enabled || !onClick) return;
      onClick();
    },
  });
  return null;
}

function createPinIcon(station: StationSummary, selected: boolean) {
  const classes = [
    "station-marker",
    station.available ? "is-available" : "is-busy",
    station.green === "EVET" ? "is-green" : "",
    selected ? "is-selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return L.divIcon({
    className: "station-marker-icon",
    html: `<div class="${classes}"><div class="station-pin"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12L13 2z"/></svg></div></div>`,
    iconSize: [30, 38],
    iconAnchor: [15, 37],
    popupAnchor: [0, -34],
    tooltipAnchor: [0, -28],
  });
}

function createRouteStopIcon(order: number, focused = false) {
  return L.divIcon({
    className: "station-marker-icon",
    html: `<div class="route-stop-marker${focused ? " is-focused" : ""}">${order}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function createEndpointIcon(kind: "start" | "end" | "via") {
  return L.divIcon({
    className: "station-marker-icon",
    html: `<div class="route-endpoint ${kind}">${kind === "start" ? "A" : kind === "end" ? "B" : "●"}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function createCarIcon(bearing: number) {
  return L.divIcon({
    className: "station-marker-icon",
    html: `<div class="nav-car" style="transform: rotate(${bearing}deg)"><div class="nav-car-body"></div></div>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function ClusterLayer({
  stations,
  onSelect,
  selectedId,
  highlightIds,
  hidden,
}: Props & { highlightIds: Set<number>; hidden?: boolean }) {
  const map = useMap();

  const stationsKey = useMemo(
    () =>
      stations
        .map((s) => `${s.id}:${s.lat.toFixed(6)}:${s.lng.toFixed(6)}:${s.available ? 1 : 0}`)
        .join(","),
    [stations],
  );

  useEffect(() => {
    if (hidden) return;

    const group = L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: (zoom) => (zoom < 10 ? 70 : zoom < 13 ? 50 : 36),
      spiderfyOnMaxZoom: true,
      disableClusteringAtZoom: 13,
      zoomToBoundsOnClick: true,
      animate: true,
    });

    for (const station of stations) {
      if (!Number.isFinite(station.lat) || !Number.isFinite(station.lng)) continue;
      if (highlightIds.has(station.id)) continue;

      const marker = L.marker([station.lat, station.lng], {
        icon: createPinIcon(station, selectedId === station.id),
        title: station.title,
        riseOnHover: true,
        keyboard: false,
      });

      marker.bindTooltip(
        `<strong>${station.title}</strong><br/>${station.brand}`,
        { direction: "top", offset: [0, -28] },
      );

      marker.on("click", () => onSelect(station));
      group.addLayer(marker);
    }

    map.addLayer(group);

    return () => {
      map.removeLayer(group);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, onSelect, selectedId, stationsKey, highlightIds, hidden]);

  return null;
}

function FlyToSelected({
  station,
  disabled,
}: {
  station: StationSummary | null;
  disabled?: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    if (disabled || !station) return;
    if (!Number.isFinite(station.lat) || !Number.isFinite(station.lng)) return;
    map.flyTo([station.lat, station.lng], Math.max(map.getZoom(), 16), {
      duration: 0.65,
    });
  }, [map, station, disabled]);

  return null;
}

function RouteLayer({
  routePlan,
  driving,
  focusedStopId,
  onSelectStop,
}: {
  routePlan: RoutePlan | null;
  driving: boolean;
  focusedStopId?: number | null;
  onSelectStop?: (stationId: number) => void;
}) {
  const map = useMap();
  const fittedForPlanRef = useRef<string | null>(null);
  const onSelectStopRef = useRef(onSelectStop);
  onSelectStopRef.current = onSelectStop;

  useEffect(() => {
    if (!routePlan?.coords?.length || driving) return;

    const layer = L.layerGroup();
    const latLngs = routePlan.coords.map(([lng, lat]) => L.latLng(lat, lng));

    layer.addLayer(
      L.polyline(latLngs, {
        color: "#2f6fe0",
        weight: 16,
        opacity: 0.16,
        lineJoin: "round",
        interactive: false,
      }),
    );

    const line = L.polyline(latLngs, {
      color: "#2f6fe0",
      weight: 6,
      opacity: 0.9,
      lineJoin: "round",
    });
    layer.addLayer(line);

    layer.addLayer(
      L.marker([routePlan.origin.lat, routePlan.origin.lng], {
        icon: createEndpointIcon("start"),
        zIndexOffset: 500,
      }).bindTooltip(routePlan.origin.label, { direction: "top" }),
    );

    layer.addLayer(
      L.marker([routePlan.destination.lat, routePlan.destination.lng], {
        icon: createEndpointIcon("end"),
        zIndexOffset: 500,
      }).bindTooltip(routePlan.destination.label, { direction: "top" }),
    );

    for (const stop of routePlan.stops) {
      const focused = focusedStopId === stop.stationId;
      const marker = L.marker([stop.lat, stop.lng], {
        icon: createRouteStopIcon(stop.order, focused),
        zIndexOffset: focused ? 900 : 700,
        riseOnHover: true,
      }).bindTooltip(
        `<strong>${stop.order}. ${stop.title}</strong><br/>Varış %${stop.arriveSoc} → %${stop.departSoc}`,
        { direction: "top" },
      );
      marker.on("click", () => onSelectStopRef.current?.(stop.stationId));
      layer.addLayer(marker);
    }

    for (const wp of routePlan.waypoints ?? []) {
      layer.addLayer(
        L.marker([wp.lat, wp.lng], { icon: createEndpointIcon("via"), zIndexOffset: 600 }).bindTooltip(
          `<strong>Ara durak</strong><br/>${wp.label.replace(/[<>&]/g, "")}`,
          { direction: "top" },
        ),
      );
    }

    map.addLayer(layer);

    const planKey = `${routePlan.origin.lat},${routePlan.origin.lng}->${routePlan.destination.lat},${routePlan.destination.lng}:${routePlan.stops.map((s) => s.stationId).join("-")}`;
    if (fittedForPlanRef.current !== planKey && !focusedStopId) {
      fittedForPlanRef.current = planKey;
      map.fitBounds(line.getBounds(), {
        padding: [60, 60],
        maxZoom: 12,
        animate: true,
      });
    }

    return () => {
      map.removeLayer(layer);
    };
  }, [map, routePlan, driving, focusedStopId]);

  useEffect(() => {
    if (driving || !routePlan || !focusedStopId) return;
    const stop = routePlan.stops.find((s) => s.stationId === focusedStopId);
    if (!stop) return;
    map.flyTo([stop.lat, stop.lng], 15, { duration: 0.7 });
  }, [map, routePlan, focusedStopId, driving]);

  return null;
}

function DriveNavLayer({
  routePlan,
  driving,
  onNavFrame,
  onGpsError,
}: {
  routePlan: RoutePlan | null;
  driving: boolean;
  onNavFrame?: (frame: NavFrame | null) => void;
  onGpsError?: (message: string | null) => void;
}) {
  const map = useMap();
  const progressRef = useRef(0);
  const mapBearingRef = useRef(0);
  const onNavFrameRef = useRef(onNavFrame);
  const onGpsErrorRef = useRef(onGpsError);
  onNavFrameRef.current = onNavFrame;
  onGpsErrorRef.current = onGpsError;

  useEffect(() => {
    if (!driving || !routePlan?.coords?.length) {
      progressRef.current = 0;
      mapBearingRef.current = 0;
      if (map.getBearing?.() !== 0) {
        map.setBearing?.(0);
      }
      onNavFrameRef.current?.(null);
      onGpsErrorRef.current?.(null);
      return;
    }

    if (!navigator.geolocation) {
      onGpsErrorRef.current?.("Bu tarayıcı GPS konumunu desteklemiyor.");
      return;
    }

    const { coords, cumKm } = buildRouteMetrics(routePlan.coords);
    mapBearingRef.current = map.getBearing?.() ?? 0;

    const layer = L.layerGroup();
    const doneLine = L.polyline([], {
      color: "#80868f",
      weight: 6,
      opacity: 0.75,
      lineJoin: "round",
    });
    const remainLine = L.polyline(
      coords.map(([lng, lat]) => L.latLng(lat, lng)),
      {
        color: "#2f6fe0",
        weight: 7,
        opacity: 0.95,
        lineJoin: "round",
      },
    );
    layer.addLayer(doneLine);
    layer.addLayer(remainLine);

    layer.addLayer(
      L.marker([routePlan.destination.lat, routePlan.destination.lng], {
        icon: createEndpointIcon("end"),
        zIndexOffset: 500,
      }),
    );

    for (const stop of routePlan.stops) {
      layer.addLayer(
        L.marker([stop.lat, stop.lng], {
          icon: createRouteStopIcon(stop.order),
          zIndexOffset: 600,
        }).bindTooltip(`${stop.order}. ${stop.title}`, { direction: "top" }),
      );
    }

    const accuracyCircle = L.circle([coords[0][1], coords[0][0]], {
      radius: 20,
      color: "#2f6fe0",
      weight: 1,
      fillColor: "#2f6fe0",
      fillOpacity: 0.15,
    });
    // Heading-up modda harita döner; araç ikonu ekranda hep ileri bakar.
    const car = L.marker([coords[0][1], coords[0][0]], {
      icon: createCarIcon(0),
      zIndexOffset: 1000,
      rotateWithView: false,
    });
    layer.addLayer(accuracyCircle);
    layer.addLayer(car);
    map.addLayer(layer);

    onGpsErrorRef.current?.(null);

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const gps = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };

        const frame = frameFromGps({
          coords,
          cumKm,
          stops: routePlan.stops,
          gps,
          headingDeg: pos.coords.heading,
          speedMps: pos.coords.speed,
          accuracyM: pos.coords.accuracy,
          previousProgressKm: progressRef.current,
        });
        progressRef.current = frame.progressKm;
        onNavFrameRef.current?.(frame);
        onGpsErrorRef.current?.(null);

        const split = splitRouteCoords(coords, cumKm, frame.progressKm);
        doneLine.setLatLngs(split.done.map(([lng, lat]) => L.latLng(lat, lng)));
        remainLine.setLatLngs(
          split.remaining.map(([lng, lat]) => L.latLng(lat, lng)),
        );

        car.setLatLng([frame.position.lat, frame.position.lng]);
        car.setIcon(createCarIcon(0));
        accuracyCircle.setLatLng([frame.rawPosition.lat, frame.rawPosition.lng]);
        if (frame.accuracyM != null) {
          accuracyCircle.setRadius(Math.max(8, frame.accuracyM));
        }

        // Rota yönü daha stabil; GPS heading varsa frame.bearing onu kullanır.
        const targetBearing =
          frame.bearing || frame.routeBearing || mapBearingRef.current;
        const smoothed =
          shortestBearingDelta(mapBearingRef.current, targetBearing) < 1.5
            ? targetBearing
            : lerpBearing(mapBearingRef.current, targetBearing, 0.4);
        mapBearingRef.current = smoothed;
        map.setBearing?.(smoothed);

        // Biraz ileriyi merkeze al → araç ekranın altında, yol önde görünür.
        const lookAhead = pointAtDistanceKm(
          coords,
          cumKm,
          Math.min(frame.totalKm, frame.progressKm + 0.14),
        );
        map.setView([lookAhead.lat, lookAhead.lng], 17, {
          animate: true,
          duration: 0.35,
        });
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? "Konum izni reddedildi. Sürüş için GPS izni gerekli."
            : err.code === err.POSITION_UNAVAILABLE
              ? "GPS konumu alınamıyor."
              : "GPS zaman aşımına uğradı. Tekrar deneyin.";
        onGpsErrorRef.current?.(message);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 15000,
      },
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      map.removeLayer(layer);
      map.setBearing?.(0);
      mapBearingRef.current = 0;
      onNavFrameRef.current?.(null);
      onGpsErrorRef.current?.(null);
    };
  }, [map, routePlan, driving]);

  return null;
}

function FlyToUser({
  coords,
  enabled,
}: {
  coords?: { lat: number; lng: number } | null;
  enabled: boolean;
}) {
  const map = useMap();
  const done = useRef(false);
  useEffect(() => {
    if (!enabled || !coords || done.current) return;
    if (!Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return;
    done.current = true;
    map.flyTo([coords.lat, coords.lng], 12, { duration: 0.9 });
  }, [map, coords, enabled]);
  return null;
}

export default function StationMap({
  stations,
  selectedId,
  onSelect,
  routePlan = null,
  driving = false,
  focusedStopId = null,
  onSelectStop,
  onNavFrame,
  onGpsError,
  mapTapEnabled = false,
  onMapClick,
  userCoords = null,
  focusNearby = false,
}: Props) {
  const selected = stations.find((s) => s.id === selectedId) ?? null;
  const highlightIds = useMemo(
    () => new Set(routePlan?.stops.map((s) => s.stationId) ?? []),
    [routePlan],
  );

  return (
    <MapContainer
      center={[39.0, 35.2]}
      zoom={6}
      minZoom={5}
      maxZoom={18}
      zoomControl={false}
      rotate
      bearing={0}
      rotateControl={{ position: "bottomleft" }}
      shiftKeyRotate={false}
      touchRotate={false}
      className={`h-full w-full ${driving ? "is-driving" : ""}`}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {!driving && <ZoomControl position="bottomright" />}
      <MapBackgroundClick enabled={mapTapEnabled} onClick={onMapClick} />
      <ClusterLayer
        stations={stations}
        selectedId={selectedId}
        onSelect={onSelect}
        highlightIds={highlightIds}
        hidden={driving}
      />
      <RouteLayer
        routePlan={routePlan}
        driving={driving}
        focusedStopId={focusedStopId}
        onSelectStop={onSelectStop}
      />
      <DriveNavLayer
        routePlan={routePlan}
        driving={driving}
        onNavFrame={onNavFrame}
        onGpsError={onGpsError}
      />
      <FlyToSelected station={selected} disabled={Boolean(routePlan) || driving} />
      <FlyToUser
        coords={userCoords}
        enabled={focusNearby && !routePlan && !driving}
      />
    </MapContainer>
  );
}
