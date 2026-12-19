import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Platform } from "react-native";

import { getSecureItem } from "@/lib/services/secure-storage";

export const RIDER_LOCATION_TASK = "RIDER_LOCATION";
const CONFIG_KEY = "rider.background-location.config.v1";
const LAST_FIX_KEY = "rider.background-location.last-fix.v1";
const LANGUAGE_STORAGE_KEY = "tayyar-language";
const FETCH_TIMEOUT_MS = 15_000;

export type BackgroundConfig = {
  graphqlUrl: string;
  tokenKey: string;
  publicToken?: string | null;
  nonce?: string | null;
  mutationField?: string;
};

type StoredFix = {
  latitude: number;
  longitude: number;
  recordedAt: number;
};

type GraphQLJsonPayload = {
  data?: {
    metricsGeneral?: {
      experience?: string;
      hehe?: string;
    };
  };
  errors?: { message?: string }[];
};

const safeJsonParse = <T>(raw: string | null): T | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
};

const getRequestLocale = async (): Promise<"en" | "ar"> => {
  try {
    const stored =
      (await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY)) ??
      (await AsyncStorage.getItem("lang"));
    return stored?.toLowerCase().startsWith("ar") ? "ar" : "en";
  } catch {
    return "en";
  }
};

const fetchWithTimeout = async (
  url: string,
  options: RequestInit,
  timeoutMs = FETCH_TIMEOUT_MS,
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const parseGraphQLResponse = async (
  response: Response,
): Promise<GraphQLJsonPayload> => {
  const text = await response.text();
  return safeJsonParse<GraphQLJsonPayload>(text) ?? {};
};

const distanceMeters = (from: StoredFix, to: StoredFix): number => {
  const radians = (value: number) => (value * Math.PI) / 180;
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(from.latitude)) *
      Math.cos(radians(to.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const isPublicAuthError = (
  response: Response,
  payload: GraphQLJsonPayload,
): boolean => {
  if (response.status === 401 || response.status === 403) {
    return true;
  }
  return (payload.errors ?? []).some((err) => {
    const msg = err.message?.toLowerCase() ?? "";
    return (
      msg.includes("unauthorized:") ||
      msg.includes("public token") ||
      msg.includes("bop-auth") ||
      msg.includes("nonce") ||
      msg.includes("fingerprint")
    );
  });
};

const transmitLocation = async (
  config: BackgroundConfig,
  location: Location.LocationObject,
) => {
  if ((location.coords.accuracy ?? Infinity) > 50) return;

  const nextFix: StoredFix = {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    recordedAt: location.timestamp,
  };

  const storedFix = await AsyncStorage.getItem(LAST_FIX_KEY);
  const previous = safeJsonParse<StoredFix>(storedFix);
  if (
    previous &&
    (nextFix.recordedAt - previous.recordedAt < 8000 ||
      distanceMeters(previous, nextFix) < 20)
  ) {
    return;
  }

  const token = await getSecureItem(config.tokenKey);
  if (!token) return;

  const locale = await getRequestLocale();
  const buildHeaders = (publicToken = config.publicToken) => ({
    "Content-Type": "application/json",
    authorization: `Bearer ${token}`,
    "x-platform": Platform.OS,
    "accept-language": locale,
    "user-agent": `Tayyar-Rider-App/${Platform.OS}`,
    ...(publicToken ? { "bop-auth": `Bearer ${publicToken}` } : {}),
    ...(config.nonce ? { nonce: config.nonce } : {}),
  });

  const mutationField = config.mutationField || "updateRiderLocation";
  const requestBody = JSON.stringify({
    query: `mutation BackgroundRiderLocation($latitude: String!, $longitude: String!, $accuracy: Float, $heading: Float, $speed: Float, $deviceTimestamp: String) { ${mutationField}(latitude: $latitude, longitude: $longitude, accuracy: $accuracy, heading: $heading, speed: $speed, deviceTimestamp: $deviceTimestamp) { _id } }`,
    variables: {
      latitude: String(location.coords.latitude),
      longitude: String(location.coords.longitude),
      accuracy: location.coords.accuracy,
      heading: location.coords.heading,
      speed: location.coords.speed,
      deviceTimestamp: new Date(location.timestamp).toISOString(),
    },
  });

  const send = async (publicToken = config.publicToken) => {
    const response = await fetchWithTimeout(config.graphqlUrl, {
      method: "POST",
      headers: buildHeaders(publicToken),
      body: requestBody,
    });
    return { response, payload: await parseGraphQLResponse(response) };
  };

  let { response, payload } = await send();

  if (isPublicAuthError(response, payload) && config.nonce) {
    const tokenResponse = await fetchWithTimeout(config.graphqlUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-platform": Platform.OS,
        "accept-language": locale,
        "user-agent": `Tayyar-Rider-App/${Platform.OS}`,
        nonce: config.nonce,
      },
      body: JSON.stringify({
        query:
          "mutation BackgroundPublicToken { metricsGeneral { experience hehe } }",
      }),
    });

    if (tokenResponse.ok) {
      const tokenPayload = await parseGraphQLResponse(tokenResponse);
      const refreshedToken = tokenPayload.data?.metricsGeneral?.experience;
      if (refreshedToken) {
        config.publicToken = refreshedToken;
        await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(config));
        ({ response, payload } = await send(refreshedToken));
      }
    }
  }

  if (!response.ok || payload.errors?.length) {
    throw new Error(
      payload.errors?.[0]?.message || "Background location failed",
    );
  }

  await AsyncStorage.setItem(LAST_FIX_KEY, JSON.stringify(nextFix));
};

TaskManager.defineTask(RIDER_LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;

  try {
    const storedConfig = await AsyncStorage.getItem(CONFIG_KEY);
    const config = safeJsonParse<BackgroundConfig>(storedConfig);
    if (!config?.graphqlUrl || !config?.tokenKey) return;

    const locations = (data as { locations?: Location.LocationObject[] })
      .locations;
    const latest = locations?.[locations.length - 1];
    if (!latest) return;

    await transmitLocation(config, latest);
  } catch (taskError) {
    if (__DEV__) {
      console.warn("Background location update failed:", taskError);
    }
  }
});

export const startBackgroundLocation = async (
  config: BackgroundConfig,
): Promise<boolean> => {
  try {
    const foreground = await Location.getForegroundPermissionsAsync();
    if (foreground.status !== "granted") return false;

    const background = await Location.getBackgroundPermissionsAsync();
    if (background.status !== "granted") return false;

    await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify(config));

    if (await Location.hasStartedLocationUpdatesAsync(RIDER_LOCATION_TASK)) {
      return true;
    }

    const locale = await getRequestLocale();
    const isArabic = locale === "ar";

    await Location.startLocationUpdatesAsync(RIDER_LOCATION_TASK, {
      accuracy: Location.Accuracy.High,
      distanceInterval: 25,
      timeInterval: 10000,
      pausesUpdatesAutomatically: false,
      activityType: Location.ActivityType.AutomotiveNavigation,
      deferredUpdatesDistance: 25,
      deferredUpdatesInterval: 10000,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: isArabic
          ? "طيّار - تتبع التوصيل"
          : "Tayyar delivery tracking",
        notificationBody: isArabic
          ? "تتم مشاركة موقعك أثناء تنفيذ الطلبات النشطة"
          : "Sharing your location for active deliveries",
        killServiceOnDestroy: false,
      },
    });
    return true;
  } catch (error) {
    if (__DEV__) {
      console.warn("Failed to start background location:", error);
    }
    return false;
  }
};

export const stopBackgroundLocation = async (): Promise<void> => {
  try {
    const hasStarted =
      await Location.hasStartedLocationUpdatesAsync(RIDER_LOCATION_TASK);
    if (hasStarted) {
      await Location.stopLocationUpdatesAsync(RIDER_LOCATION_TASK);
    }
  } catch (error) {
    if (__DEV__) {
      console.warn("Failed to stop background location:", error);
    }
  } finally {
    await Promise.all([
      AsyncStorage.removeItem(CONFIG_KEY).catch(() => undefined),
      AsyncStorage.removeItem(LAST_FIX_KEY).catch(() => undefined),
    ]);
  }
};