import { Linking, Platform } from "react-native";

interface MapCoordinates {
  latitude: number | string;
  longitude: number | string;
}

export async function linkToMapsApp(
  { latitude, longitude }: MapCoordinates,
  label = "",
): Promise<boolean> {
  const lat = Number(latitude);
  const lng = Number(longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  ) {
    return false;
  }

  const latLng = `${lat},${lng}`;
  const encodedLabel = encodeURIComponent((label || "Location").trim());
  const webFallbackUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(latLng)}`;

  const nativeUrl = Platform.select({
    ios: `maps:0,0?q=${encodedLabel}@${latLng}`,
    android: `geo:0,0?q=${latLng}(${encodedLabel})`,
    default: webFallbackUrl,
  });

  try {
    if (nativeUrl && nativeUrl !== webFallbackUrl) {
      try {
        await Linking.openURL(nativeUrl);
        return true;
      } catch {
        // Native maps app unavailable; fall back to Google Maps web URL
      }
    }

    await Linking.openURL(webFallbackUrl);
    return true;
  } catch (error) {
    if (__DEV__) {
      console.warn("Unable to open maps application:", error);
    }
    return false;
  }
}