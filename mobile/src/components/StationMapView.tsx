import { useMemo } from "react";
import { Platform, StyleSheet } from "react-native";
import MapView, {
  Marker,
  PROVIDER_DEFAULT,
  type Region,
} from "react-native-maps";
import type { StationSummary } from "@/src/api/types";
import { colors } from "@/src/theme";

type Props = {
  stations: StationSummary[];
  region: Region;
  onRegionChangeComplete: (region: Region) => void;
  selectedId: number | null;
  onSelect: (station: StationSummary) => void;
  userCoords?: { lat: number; lng: number } | null;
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

export function StationMapView({
  stations,
  region,
  onRegionChangeComplete,
  selectedId,
  onSelect,
  userCoords,
}: Props) {
  const visible = useMemo(() => {
    const filtered = stations.filter((s) => inBounds(s, region));
    if (filtered.length <= 250) return filtered;
    // Zoom düşükken yoğunluğu azalt
    const step = Math.ceil(filtered.length / 250);
    return filtered.filter((_, i) => i % step === 0);
  }, [stations, region]);

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      provider={PROVIDER_DEFAULT}
      initialRegion={region}
      onRegionChangeComplete={onRegionChangeComplete}
      showsUserLocation
      showsMyLocationButton={Platform.OS === "android"}
      rotateEnabled
      pitchEnabled={false}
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
      {userCoords ? (
        <Marker
          coordinate={{
            latitude: userCoords.lat,
            longitude: userCoords.lng,
          }}
          pinColor="#1D4ED8"
          title="Konumum"
        />
      ) : null}
    </MapView>
  );
}
