import { Linking, Platform, Share } from "react-native";

export function googleMapsDestinationUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;
}

export function appleMapsDestinationUrl(
  lat: number,
  lng: number,
  label?: string,
) {
  const daddr = label?.trim()
    ? `${label.trim()}@${lat},${lng}`
    : `${lat},${lng}`;
  return `https://maps.apple.com/?daddr=${encodeURIComponent(daddr)}&dirflg=d`;
}

export async function openDirections(
  lat: number,
  lng: number,
  label?: string,
) {
  const url =
    Platform.OS === "ios"
      ? appleMapsDestinationUrl(lat, lng, label)
      : googleMapsDestinationUrl(lat, lng);
  await Linking.openURL(url);
}

export async function shareStationOrRoute(opts: {
  lat: number;
  lng: number;
  label: string;
  originLabel?: string;
}) {
  const mapsUrl = googleMapsDestinationUrl(opts.lat, opts.lng);
  const message = opts.originLabel
    ? `${opts.originLabel} → ${opts.label}\n${mapsUrl}`
    : `${opts.label}\n${mapsUrl}`;

  try {
    await Share.share({
      title: opts.label,
      message,
      url: mapsUrl,
    });
    return true;
  } catch {
    await Linking.openURL(mapsUrl);
    return false;
  }
}
