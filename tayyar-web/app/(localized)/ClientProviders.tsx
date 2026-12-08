"use client";

import { ApolloProvider } from "@apollo/client";
import { PrimeReactProvider } from "primereact/api";
import { useEffect, useMemo, useRef } from "react";

import { ToastProvider } from "@/lib/context/global/toast.context";
import AuthProvider from "@/lib/context/auth/auth.context";
import { ConfigurationProvider } from "@/lib/context/configuration/configuration.context";
import { useSetupApollo } from "@/lib/hooks/useSetApollo";
import { UserProvider } from "@/lib/context/User/User.context";
import AppLayout from "@/lib/ui/layouts/global";
import { LocationProvider } from "@/lib/context/Location/Location.context";
import { UserAddressProvider } from "@/lib/context/address/address.context";
import { SearchUIProvider } from "@/lib/context/search/search.context";
import NotificationInitializer from "../NotificationInitialzer";
import FirebaseForegroundHandler from "@/lib/config/FirebaseForegroundHandler";
import { AppModeProvider, useAppMode } from "@/lib/mode";
import ModeRouteGuard from "@/lib/mode/ModeRouteGuard";

function ModeProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const { mode } = useAppMode();
  const client = useSetupApollo();
  const primeReactConfig = useMemo(() => ({ ripple: true }), []);

  return (
    <PrimeReactProvider value={primeReactConfig}>
      <ApolloProvider client={client} key={mode}>
        <ConfigurationProvider>
          <ToastProvider>
            <AuthProvider>
              <UserProvider>
                <LocationProvider>
                  <UserAddressProvider>
                    <SearchUIProvider>
                      <AppLayout>
                        <NotificationInitializer />
                        <FirebaseForegroundHandler />
                        <ModeRouteGuard>{children}</ModeRouteGuard>
                      </AppLayout>
                    </SearchUIProvider>
                  </UserAddressProvider>
                </LocationProvider>
              </UserProvider>
            </AuthProvider>
          </ToastProvider>
        </ConfigurationProvider>
      </ApolloProvider>
    </PrimeReactProvider>
  );
}

function ReadyModeProviders({ children }: { children: React.ReactNode }) {
  const { mode, isModeReady } = useAppMode();
  if (!isModeReady) {
    return (
      <div
        className="min-h-screen bg-white dark:bg-gray-900"
        aria-busy="true"
      />
    );
  }
  return <ModeProviders key={mode}>{children}</ModeProviders>;
}

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  const hasRegisteredRef = useRef(false);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      !window.isSecureContext
    ) {
      return;
    }

    const registerServiceWorker = async () => {
      if (hasRegisteredRef.current) return;
      hasRegisteredRef.current = true;

      try {
        // Remove legacy pre-built /sw.js registrations if present
        const registrations = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          registrations
            .filter((reg) => reg.active?.scriptURL?.endsWith("/sw.js"))
            .map((reg) => reg.unregister()),
        );

        const registration = await navigator.serviceWorker.register(
          "/serviceWorker.js",
          { scope: "/" },
        );
        await registration.update();
      } catch (error) {
        console.error("Service worker registration failed:", error);
      }
    };

    if (document.readyState === "complete") {
      void registerServiceWorker();
      return;
    }

    const onLoad = () => {
      void registerServiceWorker();
    };
    window.addEventListener("load", onLoad, { once: true });

    return () => {
      window.removeEventListener("load", onLoad);
    };
  }, []);

  return (
    <AppModeProvider>
      <ReadyModeProviders>{children}</ReadyModeProviders>
    </AppModeProvider>
  );
}