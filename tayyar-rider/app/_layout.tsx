// Polyfill global.crypto.getRandomValues early so secure random is available
// app-wide (e.g. device nonce generation). Must be imported before first use.
import "react-native-get-random-values";
import { ApolloProvider } from "@apollo/client";
import * as Sentry from "@sentry/react-native";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import FlashMessage from "react-native-flash-message";
import "react-native-reanimated";

// Locale & Global Styles
import "@/i18next";
import "../global.css";

// Config & Service
import getEnvVars from "@/environment";
import setupApollo from "@/lib/apollo";
import PublicAccessTokenService from "@/lib/services/public-access-token.service";
import { initSentry } from "@/lib/utils/service";

// Providers
import { AuthProvider } from "@/lib/context/global/auth.context";
import { ChatNotificationProvider } from "@/lib/context/global/chat-notification.context";
import { ConfigurationProvider } from "@/lib/context/global/configuration.context";
import InternetProvider from "@/lib/context/global/internet-provider";
import { LocationProvider } from "@/lib/context/global/location.context";
import {
  RiderModeProvider,
  useRiderMode,
} from "@/lib/context/global/rider-mode.context";
import { SoundProvider } from "@/lib/context/global/sound.context";
import AppThemeProvidor, {
  useApptheme,
} from "@/lib/context/global/theme.context";
import { UserProvider } from "@/lib/context/global/user.context";

// Layouts & Components
import RootStackLayout from "@/lib/ui/layouts/root-layout";
import { LocationPermissionComp } from "@/lib/ui/useable-components";
import AnimatedSplashScreen from "@/lib/ui/useable-components/splash/AnimatedSplashScreen";
import UnavailableStatus from "@/lib/ui/useable-components/unavailable-status";

initSentry();

// Prevent the splash screen from auto-hiding before asset loading is complete.
void SplashScreen?.preventAutoHideAsync?.().catch(() => undefined);

function ModeAwareApp({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { mode, modeReady, riderIdKey, tokenKey } = useRiderMode();
  const { currentTheme } = useApptheme();
  const [isPublicTokenReady, setIsPublicTokenReady] = useState(false);

  const environment = useMemo(() => getEnvVars(mode), [mode]);
  const runtime = useMemo(
    () => setupApollo({ environment, riderIdKey, tokenKey }),
    [environment, riderIdKey, tokenKey],
  );
  const { client } = runtime;

  useEffect(() => {
    let cancelled = false;
    setIsPublicTokenReady(false);

    if (!modeReady) return;

    if (!environment.PUBLIC_ACCESS_REQUIRED) {
      PublicAccessTokenService.pause();
      setIsPublicTokenReady(true);
      return;
    }

    PublicAccessTokenService.initialize(
      client,
      `${mode}:${environment.GRAPHQL_URL}`,
    )
      .then(() => {
        if (!cancelled) {
          setIsPublicTokenReady(true);
        }
      })
      .catch((error) => {
        if (__DEV__) {
          console.warn("Public auth initialization failed:", error);
        }
        if (!cancelled) {
          setIsPublicTokenReady(true);
        }
      });

    return () => {
      cancelled = true;
      PublicAccessTokenService.pause();
    };
  }, [
    client,
    environment.GRAPHQL_URL,
    environment.PUBLIC_ACCESS_REQUIRED,
    mode,
    modeReady,
  ]);

  useEffect(() => {
    return () => runtime.dispose();
  }, [runtime]);

  const appReady = fontsLoaded && modeReady && isPublicTokenReady;

  return (
    <AnimatedSplashScreen ready={appReady}>
      {appReady ? (
        <ApolloProvider client={client} key={mode}>
          <AuthProvider client={client}>
            <UserProvider>
              <ChatNotificationProvider>
                <InternetProvider>
                  <ConfigurationProvider>
                    <LocationProvider>
                      <SoundProvider>
                        <LocationPermissionComp>
                          <RootStackLayout />
                          <UnavailableStatus />
                        </LocationPermissionComp>
                        <StatusBar
                          style={currentTheme === "dark" ? "light" : "dark"}
                        />
                        <FlashMessage position="bottom" />
                      </SoundProvider>
                    </LocationProvider>
                  </ConfigurationProvider>
                </InternetProvider>
              </ChatNotificationProvider>
            </UserProvider>
          </AuthProvider>
        </ApolloProvider>
      ) : null}
    </AnimatedSplashScreen>
  );
}

function RootLayout() {
  const [loaded, fontError] = useFonts({
    Inter: require("../lib/assets/fonts/Inter.ttf"),
  });

  useEffect(() => {
    if (typeof ErrorUtils === "undefined") return;

    const previousHandler = ErrorUtils.getGlobalHandler?.();
    ErrorUtils.setGlobalHandler((error, isFatal) => {
      if (__DEV__) {
        console.warn("Global Error Caught:", { error, isFatal });
      }
      Sentry.captureException(error);
      previousHandler?.(error, isFatal);
    });

    return () => {
      if (previousHandler) {
        ErrorUtils.setGlobalHandler(previousHandler);
      }
    };
  }, []);

  return (
    <RiderModeProvider>
      <AppThemeProvidor>
        <ModeAwareApp fontsLoaded={loaded || Boolean(fontError)} />
      </AppThemeProvidor>
    </RiderModeProvider>
  );
}

export default Sentry.wrap(RootLayout);