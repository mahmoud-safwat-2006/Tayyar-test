'use client';

// Core
import React, { useCallback, useEffect, useMemo, useState } from 'react';

// Interfaces
import {
  IConfiguration,
  IConfigurationContext,
  IConfigurationProviderProps,
  ILazyQueryResult,
} from '@/lib/utils/interfaces';

// API
import { GET_CONFIGURATION } from '@/lib/api/graphql';

// Hooks
import { useLazyQueryQL } from '@/lib/hooks/useLazyQueryQL';

const DEFAULT_CONFIGURATION: IConfiguration = {
  _id: '',
  pushToken: '',
  webClientID: '',
  publishableKey: '',
  clientId: '',
  googleApiKey: '',
  webAmplitudeApiKey: '',
  appAmplitudeApiKey: '',
  googleColor: '',
  webSentryUrl: '',
  apiSentryUrl: '',
  customerAppSentryUrl: '',
  restaurantAppSentryUrl: '',
  riderAppSentryUrl: '',
  skipEmailVerification: false,
  skipMobileVerification: false,
  currency: 'EGP',
  currencySymbol: 'EGP',
  deliveryRate: 0,
  googleMapLibraries: '',
  twilioEnabled: false,
  twilioAccountSid: '',
  twilioAuthToken: '',
  twilioPhoneNumber: '',
  firebaseKey: '',
  appId: '',
  authDomain: '',
  storageBucket: '',
  msgSenderId: '',
  measurementId: '',
  projectId: '',
  dashboardSentryUrl: '',
  cloudinaryUploadUrl: '',
  cloudinaryApiKey: '',
  vapidKey: '',
  isPaidVersion: false,
  email: '',
  emailName: '',
  password: '',
  enableEmail: false,
  clientSecret: '',
  sandbox: false,
  secretKey: '',
  formEmail: '',
  sendGridApiKey: '',
  sendGridEnabled: false,
  sendGridEmail: '',
  sendGridEmailName: '',
  sendGridPassword: '',
  androidClientID: '',
  iOSClientID: '',
  expoClientID: '',
  termsAndConditions: '',
  privacyPolicy: '',
  testOtp: '',
  costType: '',
  enableRiderDemo: false,
  enableRestaurantDemo: false,
  enableAdminDemo: false,
  isMultiVendor: null,
  restaurantCount: null,
  isAppLaunched: false,
};

export const ConfigurationContext = React.createContext<
  IConfigurationContext | undefined
>({
  configuration: DEFAULT_CONFIGURATION,
  loading: false,
});

export const ConfigurationProvider: React.FC<IConfigurationProviderProps> = ({
  children,
}) => {
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  // API
  const { fetch, loading, error, data } = useLazyQueryQL(GET_CONFIGURATION, {
    debounceMs: 300,
  }) as ILazyQueryResult<
    { configuration: IConfiguration } | undefined,
    undefined
  >;

  const fetchConfiguration = useCallback(() => {
    fetch();
  }, [fetch]);

  useEffect(() => {
    fetchConfiguration();
  }, [fetchConfiguration]);

  useEffect(() => {
    if (!loading && (data !== undefined || error !== undefined)) {
      setHasLoadedOnce(true);
    }
  }, [loading, data, error]);

  const configuration = useMemo<IConfiguration>(() => {
    if (loading || error || !data?.configuration) {
      return DEFAULT_CONFIGURATION;
    }

    return {
      ...DEFAULT_CONFIGURATION,
      ...data.configuration,
    };
  }, [loading, error, data]);

  const value = useMemo<IConfigurationContext>(
    () => ({
      configuration,
      loading: !hasLoadedOnce || loading,
    }),
    [configuration, hasLoadedOnce, loading]
  );

  return (
    <ConfigurationContext.Provider value={value}>
      {children}
    </ConfigurationContext.Provider>
  );
};