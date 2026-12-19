import { loadDevMessages, loadErrorMessages } from "@apollo/client/dev";
import { Platform } from "react-native";

import {
  DEFAULT_RIDER_SERVER_MODE,
  RIDER_SERVER_MODES,
  RiderServerMode,
} from "@/lib/mode/rider-mode";

const DEV_DEFAULT_GRAPHQL_URL = "http://localhost:8001/graphql";
const DEV_DEFAULT_WS_GRAPHQL_URL = "ws://localhost:8001/graphql";

const readEnv = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const isValidEndpoint = (
  value: string,
  allowedProtocols: readonly string[],
): boolean => {
  if (/\s/.test(value)) return false;
  const lower = value.toLowerCase();
  return allowedProtocols.some(
    (proto) => lower.startsWith(proto) && value.length > proto.length,
  );
};

const resolveEndpoint = (
  rawValue: string | undefined,
  envName: string,
  requiredProtocol: "https://" | "wss://",
  devFallback: string,
): string => {
  const value = readEnv(rawValue);

  if (!__DEV__) {
    if (!value || !isValidEndpoint(value, [requiredProtocol])) {
      throw new Error(
        `${envName} must be set and use ${requiredProtocol.replace("://", "").toUpperCase()} in release builds.`,
      );
    }
    return value;
  }

  const allowedInDev =
    requiredProtocol === "https://"
      ? ["http://", "https://"]
      : ["ws://", "wss://"];

  if (value && !isValidEndpoint(value, allowedInDev)) {
    throw new Error(
      `${envName} must use ${requiredProtocol === "https://" ? "HTTP/HTTPS" : "WS/WSS"}.`,
    );
  }

  return value ?? devFallback;
};

let devMessagesLoaded = false;

export interface RiderEnvironment {
  GRAPHQL_URL: string;
  WS_GRAPHQL_URL: string;
  GOOGLE_MAPS_KEY: string | undefined;
  SENTRY_DSN: string | undefined;
  ENVIRONMENT: "development" | "production";
  PUBLIC_ACCESS_REQUIRED: boolean;
}

const getEnvVars = (
  mode: RiderServerMode = DEFAULT_RIDER_SERVER_MODE,
): RiderEnvironment => {
  if (__DEV__ && !devMessagesLoaded) {
    loadDevMessages();
    loadErrorMessages();
    devMessagesLoaded = true;
  }

  const isSingleVendor = mode === RIDER_SERVER_MODES.SINGLE;

  const GRAPHQL_URL = isSingleVendor
    ? resolveEndpoint(
        process.env.EXPO_PUBLIC_SINGLE_VENDOR_GRAPHQL_URL,
        "EXPO_PUBLIC_SINGLE_VENDOR_GRAPHQL_URL",
        "https://",
        DEV_DEFAULT_GRAPHQL_URL,
      )
    : resolveEndpoint(
        process.env.EXPO_PUBLIC_GRAPHQL_URL,
        "EXPO_PUBLIC_GRAPHQL_URL",
        "https://",
        DEV_DEFAULT_GRAPHQL_URL,
      );

  const WS_GRAPHQL_URL = isSingleVendor
    ? resolveEndpoint(
        process.env.EXPO_PUBLIC_SINGLE_VENDOR_WS_GRAPHQL_URL,
        "EXPO_PUBLIC_SINGLE_VENDOR_WS_GRAPHQL_URL",
        "wss://",
        DEV_DEFAULT_WS_GRAPHQL_URL,
      )
    : resolveEndpoint(
        process.env.EXPO_PUBLIC_WS_GRAPHQL_URL,
        "EXPO_PUBLIC_WS_GRAPHQL_URL",
        "wss://",
        DEV_DEFAULT_WS_GRAPHQL_URL,
      );

  const GOOGLE_MAPS_KEY =
    Platform.select({
      ios: readEnv(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY_IOS),
      android: readEnv(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY_ANDROID),
    }) ?? readEnv(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY);

  return {
    GRAPHQL_URL,
    WS_GRAPHQL_URL,
    GOOGLE_MAPS_KEY,
    SENTRY_DSN: readEnv(process.env.EXPO_PUBLIC_SENTRY_DSN),
    ENVIRONMENT: __DEV__ ? "development" : "production",
    PUBLIC_ACCESS_REQUIRED: true,
  };
};

export default getEnvVars;