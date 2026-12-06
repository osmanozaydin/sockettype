import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, {
  Marker,
  Polyline,
  PROVIDER_DEFAULT,
  type Region,
} from "react-native-maps";
import type { RoutePlan, StationSummary } from "@/src/api/types";
import type { NavFrame } from "@/src/lib/navigation";
import { buildRouteMetrics, splitRouteCoords } from "@/src/lib/navigation";
import { colors } from "@/src/theme";

/** Apple Maps zoom yerine altitude kullanır; Google Maps zoom kullanır. */
const DRIVE_ALTITUDE = 520;
const DRIVE_ZOOM = 17.2;
const DRIVE_PITCH = 48;
/** Google Maps (Android) sıcak kâğıt stili — iOS'ta Apple Maps açık modu kullanılır. */
const PAPER_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#efeeeb" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#80868f" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#f5f4f1" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#d3d4d6" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#e1e0dc" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#e6e8ec" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#d9dce2" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#cfd9e4" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#7b8794" }] },
  { featureType: "landscape.natural", elementType: "geometry", stylers: [{ color: "#e8e7e3" }] },
];
const CAM_MIN_INTERVAL_MS = 900;
const POLY_MIN_INTERVAL_MS = 2000;

export type StationMapHandle = {
  animateTo: (lat: number, lng: number, delta?: number) => void;
  animateCameraTo: (opts: {
    lat: number;
    lng: number;
    heading?: number;
    zoom?: number;
    pitch?: number;
    altitude?: number;
  }) => void;
};

type Props = {
  stations: StationSummary[];
  region: Region;
  onRegionChangeComplete: (region: Region) => void;
  selectedId: number | null;
  onSelect: (station: StationSummary) => void;
  routePlan?: RoutePlan | null;
  driving?: boolean;
  navFrame?: NavFrame | null;
  focusedStopId?: number | null;
  onMapPress?: () => void;
  hideStations?: boolean;
};

function inBounds(station: StationSummary, region: Region) {
  const latMin = region.latitude - region.latitudeDelta / 2;
  const latMax = region.latitude + region.latitudeDelta / 2;
  const lngMin = region.longitude - region.longitudeDelta / 2;
  const lngMax = region.longitude + region.longitudeDelta / 2;
  return (
    station.lat >= latMin &&
    station.lat <= latMax &&
    station.lng >= lngMin &&
    station.lng <= lngMax
  );
}

function driveCameraPayload(
  lat: number,
  lng: number,
  heading: number,
  pitch = DRIVE_PITCH,
) {
  return {
    center: { latitude: lat, longitude: lng },
    heading,
    pitch,
    ...(Platform.OS === "ios"
      ? { altitude: DRIVE_ALTITUDE }
      : { zoom: DRIVE_ZOOM }),
  };
}

export const StationMapView = forwardRef<StationMapHandle, Props>(
  function StationMapView(
    {
      stations,
      region,
      onRegionChangeComplete,
      selectedId,
      onSelect,
      routePlan = null,
      driving = false,
      navFrame = null,
      focusedStopId = null,
      onMapPress,
      hideStations = false,
    },
    ref,
  ) {
    const mapRef = useRef<MapView>(null);
    const lastCamAt = useRef(0);
    const lastHeading = useRef(0);
    const drivingRef = useRef(driving);
    const hasRouteRef = useRef(Boolean(routePlan));
    const camBusyUntil = useRef(0);
    drivingRef.current = driving;
    hasRouteRef.current = Boolean(routePlan);

    const applyDriveCamera = (
      lat: number,
      lng: number,
      heading: number,
      mode: "animate" | "set",
      duration = 450,
    ) => {
      const map = mapRef.current;
      if (!map) return;
      const payload = driveCameraPayload(lat, lng, heading);
      if (mode === "set") {
        map.setCamera(payload);
        return;
      }
      // Üst üste animateCamera Apple Maps'i kilitler
      const now = Date.now();
      if (now < camBusyUntil.current) {
        map.setCamera(payload);
        return;
      }
      camBusyUntil.current = now + duration + 80;
      map.animateCamera(payload, { duration });
    };

    useImperativeHandle(ref, () => ({
      animateTo(lat, lng, delta = 0.04) {
        // Sürüşte veya rota çiziliyken genel yakınlaştırma rotayı bozmasın
        if (drivingRef.current || hasRouteRef.current) return;
        mapRef.current?.animateToRegion(
          {
            latitude: lat,
            longitude: lng,
            latitudeDelta: delta,
            longitudeDelta: delta,
          },
          450,
        );
      },
      animateCameraTo({
        lat,
        lng,
        heading = 0,
        pitch = DRIVE_PITCH,
      }) {
        lastHeading.current = heading;
        applyDriveCamera(lat, lng, heading, "animate", 550);
      },
    }));

    const visible = useMemo(() => {
      if (hideStations || driving || routePlan) return [];
      const filtered = stations.filter((s) => inBounds(s, region));
      if (filtered.length <= 250) return filtered;
      const step = Math.ceil(filtered.length / 250);
      return filtered.filter((_, i) => i % step === 0);
    }, [stations, region, hideStations, driving, routePlan]);

    // Polyline progress: her GPS tick'te yeniden çizme (donma nedeni)
    const [polyProgressKm, setPolyProgressKm] = useState(0);
    const lastPolyAt = useRef(0);
    const lastPolyKm = useRef(0);
    useEffect(() => {
      if (!driving) {
        setPolyProgressKm(0);
        lastPolyAt.current = 0;
        lastPolyKm.current = 0;
        return;
      }
      if (!navFrame) return;
      const now = Date.now();
      if (
        now - lastPolyAt.current < POLY_MIN_INTERVAL_MS &&
        Math.abs(navFrame.progressKm - lastPolyKm.current) < 0.12
      ) {
        return;
      }
      lastPolyAt.current = now;
      lastPolyKm.current = navFrame.progressKm;
      setPolyProgressKm(navFrame.progressKm);
    }, [driving, navFrame]);

    const routeSplit = useMemo(() => {
      if (!routePlan?.coords?.length) return null;
      const { coords, cumKm } = buildRouteMetrics(routePlan.coords);
      if (driving) {
        return splitRouteCoords(coords, cumKm, polyProgressKm);
      }
      return { done: [] as [number, number][], remaining: coords };
    }, [routePlan, driving, polyProgressKm]);

    // Sürüşe girince navigasyon kamerasına geç (altitude ile)
    useEffect(() => {
      if (!driving) {
        lastCamAt.current = 0;
        camBusyUntil.current = 0;
        return;
      }
      const lat = navFrame?.position.lat ?? routePlan?.origin.lat;
      const lng = navFrame?.position.lng ?? routePlan?.origin.lng;
      if (lat == null || lng == null) return;
      const heading =
        navFrame?.bearing ||
        navFrame?.routeBearing ||
        lastHeading.current ||
        0;
      lastHeading.current = heading;
      // Kısa gecikme: fitToCoordinates animasyonu bitsin
      const t = setTimeout(() => {
        applyDriveCamera(lat, lng, heading, "animate", 600);
        lastCamAt.current = Date.now();
      }, 120);
      return () => clearTimeout(t);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [driving]);

    // GPS takip: setCamera (animate yok) — kuyruk kilidi olmasın
    useEffect(() => {
      if (!driving || !navFrame) return;
      const now = Date.now();
      if (now - lastCamAt.current < CAM_MIN_INTERVAL_MS) return;
      lastCamAt.current = now;

      const heading =
        navFrame.bearing || navFrame.routeBearing || lastHeading.current || 0;
      lastHeading.current = heading;
      applyDriveCamera(
        navFrame.position.lat,
        navFrame.position.lng,
        heading,
        "set",
      );
    }, [driving, navFrame]);

    useEffect(() => {
      if (driving || !routePlan?.coords?.length) return;
      const coords = routePlan.coords.map(([lng, lat]) => ({
        latitude: lat,
        longitude: lng,
      }));
      mapRef.current?.fitToCoordinates(coords, {
        edgePadding: { top: 120, right: 40, bottom: 280, left: 40 },
        animated: true,
      });
    }, [routePlan, driving]);

    const carCoord = navFrame
      ? {
          latitude: navFrame.position.lat,
          longitude: navFrame.position.lng,
        }
      : null;
    const carHeading = navFrame
      ? navFrame.bearing || navFrame.routeBearing || 0
      : 0;

    return (
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        userInterfaceStyle="light"
        customMapStyle={PAPER_MAP_STYLE}
        initialRegion={region}
        onRegionChangeComplete={(next) => {
          if (drivingRef.current) return;
          onRegionChangeComplete(next);
        }}
        onPress={() => {
          if (drivingRef.current) return;
          onMapPress?.();
        }}
        showsUserLocation={!driving}
        showsMyLocationButton={false}
        showsCompass={!driving}
        rotateEnabled
        pitchEnabled
        // Sürüşte kilitleme Apple Maps'i donduruyor; kullanıcı da yakınlaştırabilsin
        scrollEnabled
        zoomEnabled
        toolbarEnabled={false}
        moveOnMarkerPress={false}
      >
        {visible.map((station) => {
          const selected = station.id === selectedId;
          return (
            <Marker
              key={station.id}
              coordinate={{ latitude: station.lat, longitude: station.lng }}
              pinColor={
                selected
                  ? colors.accentStrong
                  : station.available
                    ? colors.available
                    : colors.busy
              }
              title={station.title}
              description={station.brand}
              onPress={() => onSelect(station)}
              tracksViewChanges={false}
            />
          );
        })}

        {routeSplit?.done.length ? (
          <Polyline
            coordinates={routeSplit.done.map(([lng, lat]) => ({
              latitude: lat,
              longitude: lng,
            }))}
            strokeColor={colors.faint}
            strokeWidth={5}
            lineCap="round"
            lineJoin="round"
          />
        ) : null}

        {routeSplit?.remaining.length ? (
          <Polyline
            coordinates={routeSplit.remaining.map(([lng, lat]) => ({
              latitude: lat,
              longitude: lng,
            }))}
            strokeColor={colors.accent}
            strokeWidth={6}
            lineCap="round"
            lineJoin="round"
          />
        ) : null}

        {routePlan ? (
          <>
            {!driving ? (
              <Marker
                coordinate={{
                  latitude: routePlan.origin.lat,
                  longitude: routePlan.origin.lng,
                }}
                pinColor={colors.ink}
                title="Başlangıç"
                tracksViewChanges={false}
              />
            ) : null}
            <Marker
              coordinate={{
                latitude: routePlan.destination.lat,
                longitude: routePlan.destination.lng,
              }}
              pinColor={colors.accent}
              title="Varış"
              tracksViewChanges={false}
            />
            {routePlan.stops.map((stop) => (
              <Marker
                key={`stop-${stop.stationId}`}
                coordinate={{ latitude: stop.lat, longitude: stop.lng }}
                pinColor={
                  focusedStopId === stop.stationId ? colors.ink : colors.accent
                }
                title={`${stop.order}. ${stop.title}`}
                description={stop.brand}
                onPress={() => {
                  if (drivingRef.current) return;
                  onSelect({
                    id: stop.stationId,
                    lat: stop.lat,
                    lng: stop.lng,
                    brand: stop.brand,
                    title: stop.title,
                    green: "HAYIR",
                    sockets: [],
                    available: stop.available,
                  });
                }}
                tracksViewChanges={false}
              />
            ))}
            {(routePlan.waypoints ?? []).map((wp, i) => (
              <Marker
                key={`wp-${i}-${wp.lat}-${wp.lng}`}
                coordinate={{ latitude: wp.lat, longitude: wp.lng }}
                pinColor={colors.amber}
                title={wp.label}
                description="Ara durak"
                tracksViewChanges={false}
              />
            ))}
          </>
        ) : null}

        {driving && carCoord ? (
          <Marker
            coordinate={carCoord}
            anchor={{ x: 0.5, y: 0.5 }}
            flat
            rotation={carHeading}
            tracksViewChanges={false}
            zIndex={999}
          >
            <View style={styles.car}>
              <View style={styles.carNose} />
              <View style={styles.carBody} />
            </View>
          </Marker>
        ) : null}
      </MapView>
    );
  },
);

const styles = StyleSheet.create({
  car: {
    width: 28,
    height: 36,
    alignItems: "center",
    justifyContent: "flex-start",
  },
  carNose: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 10,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: colors.accent,
    marginBottom: -2,
  },
  carBody: {
    width: 14,
    height: 22,
    borderRadius: 5,
    backgroundColor: colors.ink,
    borderWidth: 3,
    borderColor: colors.white,
  },
});
