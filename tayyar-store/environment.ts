import { STORE_SERVER_MODES, StoreServerMode } from "@/lib/mode/store-mode";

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

export interface StoreEnvironment {
  GRAPHQL_URL: string;
  WS_GRAPHQL_URL: string;
  PUBLIC_ACCESS_REQUIRED: boolean;
}

const getEnvVars = (
  mode: StoreServerMode = STORE_SERVER_MODES.MULTI,
): StoreEnvironment => {
  const isSingleVendor = mode === STORE_SERVER_MODES.SINGLE;

  return {
    GRAPHQL_URL: isSingleVendor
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
        ),
    WS_GRAPHQL_URL: isSingleVendor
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
        ),
    PUBLIC_ACCESS_REQUIRED: true,
  };
};

export default getEnvVars;
