import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, {
  Circle,
  Marker,
  Polyline,
  PROVIDER_DEFAULT,
  type Region,
} from "react-native-maps";
import type { RoutePlan, StationSummary } from "@/src/api/types";
import type { NavFrame } from "@/src/lib/navigation";
import { buildRouteMetrics, splitRouteCoords } from "@/src/lib/navigation";
import { colors } from "@/src/theme";

export type StationMapHandle = {
  animateTo: (lat: number, lng: number, delta?: number) => void;
  animateCameraTo: (opts: {
    lat: number;
    lng: number;
    heading?: number;
    zoom?: number;
    pitch?: number;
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

    useImperativeHandle(ref, () => ({
      animateTo(lat, lng, delta = 0.04) {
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
      animateCameraTo({ lat, lng, heading = 0, zoom = 17, pitch = 45 }) {
        mapRef.current?.animateCamera(
          {
            center: { latitude: lat, longitude: lng },
            heading,
            pitch,
            zoom,
          },
          { duration: 350 },
        );
      },
    }));

    const visible = useMemo(() => {
      // Rota varken yalnızca rota durak marker'ları gösterilir (aşağıda).
      if (hideStations || driving || routePlan) return [];
      const filtered = stations.filter((s) => inBounds(s, region));
      if (filtered.length <= 250) return filtered;
      const step = Math.ceil(filtered.length / 250);
      return filtered.filter((_, i) => i % step === 0);
    }, [stations, region, hideStations, driving, routePlan]);

    const routeSplit = useMemo(() => {
      if (!routePlan?.coords?.length) return null;
      const { coords, cumKm } = buildRouteMetrics(routePlan.coords);
      if (driving && navFrame) {
        return splitRouteCoords(coords, cumKm, navFrame.progressKm);
      }
      return { done: [] as [number, number][], remaining: coords };
    }, [routePlan, driving, navFrame]);

    useEffect(() => {
      if (!driving || !navFrame) return;
      mapRef.current?.animateCamera(
        {
          center: {
            latitude: navFrame.position.lat,
            longitude: navFrame.position.lng,
          },
          heading: navFrame.bearing || navFrame.routeBearing || 0,
          pitch: 50,
          zoom: 17,
        },
        { duration: 280 },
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

    return (
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        provider={PROVIDER_DEFAULT}
        initialRegion={region}
        onRegionChangeComplete={onRegionChangeComplete}
        onPress={() => onMapPress?.()}
        showsUserLocation
        showsMyLocationButton={Platform.OS === "android"}
        showsCompass={!driving}
        rotateEnabled
        pitchEnabled={driving}
        scrollEnabled={!driving}
        zoomEnabled={!driving}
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
            strokeColor="#94A3B8"
            strokeWidth={5}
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
          />
        ) : null}

        {routePlan ? (
          <>
            <Marker
              coordinate={{
                latitude: routePlan.origin.lat,
                longitude: routePlan.origin.lng,
              }}
              pinColor="#2563EB"
              title="Başlangıç"
              tracksViewChanges={false}
            />
            <Marker
              coordinate={{
                latitude: routePlan.destination.lat,
                longitude: routePlan.destination.lng,
              }}
              pinColor="#DC2626"
              title="Varış"
              tracksViewChanges={false}
            />
            {routePlan.stops.map((stop) => (
              <Marker
                key={`stop-${stop.stationId}`}
                coordinate={{ latitude: stop.lat, longitude: stop.lng }}
                pinColor={
                  focusedStopId === stop.stationId ? "#EA580C" : "#F97316"
                }
                title={`${stop.order}. ${stop.title}`}
                description={stop.brand}
                onPress={() =>
                  onSelect({
                    id: stop.stationId,
                    lat: stop.lat,
                    lng: stop.lng,
                    brand: stop.brand,
                    title: stop.title,
                    green: "HAYIR",
                    sockets: [],
                    available: stop.available,
                  })
                }
                tracksViewChanges={false}
              />
            ))}
          </>
        ) : null}

        {driving && navFrame ? (
          <>
            <Circle
              center={{
                latitude: navFrame.rawPosition.lat,
                longitude: navFrame.rawPosition.lng,
              }}
              radius={Math.max(8, navFrame.accuracyM ?? 20)}
              strokeColor="rgba(37,99,235,0.45)"
              fillColor="rgba(59,130,246,0.18)"
            />
            <Marker
              coordinate={{
                latitude: navFrame.position.lat,
                longitude: navFrame.position.lng,
              }}
              anchor={{ x: 0.5, y: 0.5 }}
              flat
              rotation={0}
              tracksViewChanges={false}
            >
              <View style={styles.car}>
                <View style={styles.carBody} />
              </View>
            </Marker>
          </>
        ) : null}
      </MapView>
    );
  },
);

const styles = StyleSheet.create({
  car: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  carBody: {
    width: 14,
    height: 22,
    borderRadius: 5,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: "#fff",
  },
});
