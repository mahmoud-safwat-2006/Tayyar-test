import * as Sentry from "@sentry/react-native";

let isSentryInitialized = false;

// Sentry Handler
// Reads EXPO_PUBLIC_SENTRY_DSN from env at module load so crashes never go to
// a third-party hardcoded DSN. If no DSN is configured, Sentry stays disabled.
export const initSentry = () => {
  if (isSentryInitialized) return;

  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
  if (!dsn) return;

  try {
    Sentry.init({
      dsn,
      environment: __DEV__ ? "development" : "production",
      enabled: !__DEV__ || process.env.EXPO_PUBLIC_SENTRY_DEBUG === "true",
      debug: false,
      sendDefaultPii: false,
      tracesSampleRate: __DEV__ ? 0.3 : 0.1,
    });
    isSentryInitialized = true;
  } catch (error) {
    if (__DEV__) {
      console.warn("Sentry initialization skipped:", error);
    }
  }
};