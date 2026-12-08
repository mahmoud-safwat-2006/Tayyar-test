"use client";

import { useContext, useMemo, createContext, type ReactNode } from "react";
import { useQuery } from "@apollo/client";
import type { Libraries } from "@react-google-maps/api";

import { GET_CONFIG } from "@/lib/api/graphql/queries";
import { SINGLE_VENDOR_CONFIGURATION } from "@/lib/api/graphql/single-vendor";
import { APP_MODES, getModeEnvironment, useAppMode } from "@/lib/mode";
import type { IConfigProps } from "@/lib/utils/interfaces";

const ConfigurationContext = createContext({} as IConfigProps);

const GOOGLE_WEB_CLIENT_ID_REGEX =
  /^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/;

const GOOGLE_MAP_LIBRARIES: Libraries = ["places", "drawing", "geometry"];

const DEFAULT_SHARED_CONFIGURATION = {
  currency: "EGP",
  currencySymbol: "ج.م",
  deliveryRate: 0,
  costType: "perKM",
};

export const ConfigurationProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const { mode, isSingleVendor } = useAppMode();
  const modeEnvironment = getModeEnvironment(mode);

  const sharedConfigurationQuery = useQuery(GET_CONFIG, {
    context: isSingleVendor ? { appMode: APP_MODES.MULTI } : undefined,
  });
  const singleVendorConfigurationQuery = useQuery(SINGLE_VENDOR_CONFIGURATION, {
    skip: !isSingleVendor,
  });

  const sharedConfiguration =
    sharedConfigurationQuery.loading ||
    sharedConfigurationQuery.error ||
    !sharedConfigurationQuery.data?.configuration
      ? DEFAULT_SHARED_CONFIGURATION
      : sharedConfigurationQuery.data.configuration;

  const commerceConfiguration = isSingleVendor
    ? singleVendorConfigurationQuery.data?.configuration || sharedConfiguration
    : sharedConfiguration;

  const configuredGoogleClientId = sharedConfiguration.webClientID;
  const GOOGLE_CLIENT_ID = GOOGLE_WEB_CLIENT_ID_REGEX.test(
    configuredGoogleClientId ?? ""
  )
    ? configuredGoogleClientId
    : "not_found";

  const STRIPE_PUBLIC_KEY = commerceConfiguration.publishableKey;
  const PAYPAL_KEY = sharedConfiguration.clientId;
  const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
  const AMPLITUDE_API_KEY = sharedConfiguration.webAmplitudeApiKey;
  const SENTRY_DSN = sharedConfiguration.webSentryUrl;
  const SKIP_EMAIL_VERIFICATION = commerceConfiguration.skipEmailVerification;
  const SKIP_MOBILE_VERIFICATION = commerceConfiguration.skipMobileVerification;
  const CURRENCY = commerceConfiguration.currency || "EGP";
  const CURRENCY_SYMBOL = commerceConfiguration.currencySymbol || "ج.م";
  const DELIVERY_RATE = commerceConfiguration.deliveryRate ?? 0;
  const COST_TYPE = commerceConfiguration.costType || "perKM";
  const TEST_OTP =
    process.env.NODE_ENV === "production"
      ? ""
      : (sharedConfiguration.testOtp ?? "");

  const FIREBASE_KEY = sharedConfiguration?.firebaseKey;
  const FIREBASE_PROJECT_ID = sharedConfiguration?.projectId;
  const FIREBASE_STORAGE_BUCKET = sharedConfiguration?.storageBucket;
  const FIREBASE_MSG_SENDER_ID = sharedConfiguration?.msgSenderId;
  const FIREBASE_APP_ID = sharedConfiguration?.appId;
  const FIREBASE_MEASUREMENT_ID = sharedConfiguration?.measurementId;
  const FIREBASE_VAPID_KEY = sharedConfiguration?.vapidKey;
  const FIREBASE_AUTH_DOMAIN = sharedConfiguration?.authDomain;
  const SERVER_URL = modeEnvironment.restUrl;
  const GOOGLE_COLOR = (sharedConfiguration.googleColor as string) ?? "";

  const contextValue = useMemo<IConfigProps>(
    () => ({
      GOOGLE_CLIENT_ID,
      STRIPE_PUBLIC_KEY,
      PAYPAL_KEY,
      GOOGLE_MAPS_KEY,
      AMPLITUDE_API_KEY,
      LIBRARIES: GOOGLE_MAP_LIBRARIES,
      COLORS: { GOOGLE: GOOGLE_COLOR },
      SENTRY_DSN,
      SKIP_EMAIL_VERIFICATION,
      SKIP_MOBILE_VERIFICATION,
      CURRENCY,
      CURRENCY_SYMBOL,
      DELIVERY_RATE,
      COST_TYPE,
      TEST_OTP,
      SERVER_URL,
      FIREBASE_KEY,
      FIREBASE_APP_ID,
      FIREBASE_VAPID_KEY,
      FIREBASE_MEASUREMENT_ID,
      FIREBASE_MSG_SENDER_ID,
      FIREBASE_PROJECT_ID,
      FIREBASE_STORAGE_BUCKET,
      FIREBASE_AUTH_DOMAIN,
    }),
    [
      GOOGLE_CLIENT_ID,
      STRIPE_PUBLIC_KEY,
      PAYPAL_KEY,
      GOOGLE_MAPS_KEY,
      AMPLITUDE_API_KEY,
      GOOGLE_COLOR,
      SENTRY_DSN,
      SKIP_EMAIL_VERIFICATION,
      SKIP_MOBILE_VERIFICATION,
      CURRENCY,
      CURRENCY_SYMBOL,
      DELIVERY_RATE,
      COST_TYPE,
      TEST_OTP,
      SERVER_URL,
      FIREBASE_KEY,
      FIREBASE_APP_ID,
      FIREBASE_VAPID_KEY,
      FIREBASE_MEASUREMENT_ID,
      FIREBASE_MSG_SENDER_ID,
      FIREBASE_PROJECT_ID,
      FIREBASE_STORAGE_BUCKET,
      FIREBASE_AUTH_DOMAIN,
    ]
  );

  return (
    <ConfigurationContext.Provider value={contextValue}>
      {children}
    </ConfigurationContext.Provider>
  );
};

export const ConfigurationConsumer = ConfigurationContext.Consumer;
export const useConfig = () => useContext(ConfigurationContext);