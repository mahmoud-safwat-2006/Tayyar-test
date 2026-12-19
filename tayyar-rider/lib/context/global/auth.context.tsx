import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

// Context & Services
import { useRiderMode } from "@/lib/context/global/rider-mode.context";
import {
  getSecureItem,
  removeSecureItem,
  setSecureItem,
} from "@/lib/services/secure-storage";
import { IAuthContext, IAuthProviderProps } from "@/lib/utils/interfaces";
import {
  hasCompleteRiderSession,
  subscribeToSessionInvalidation,
} from "@/lib/utils/session";

export const AuthContext = React.createContext<IAuthContext>(
  {} as IAuthContext,
);

export const AuthProvider: React.FC<IAuthProviderProps> = ({
  client,
  children,
}) => {
  // Hooks
  const router = useRouter();
  const { riderIdKey, tokenKey } = useRiderMode();

  // State & Refs
  const [token, setToken] = useState<string>("");
  const [isAuthReady, setIsAuthReady] = useState(false);
  const logoutInFlightRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    let isMounted = true;

    const hydrateAuth = async () => {
      try {
        setIsAuthReady(false);
        setToken("");

        const [storedToken, storedRiderId] = await Promise.all([
          getSecureItem(tokenKey),
          getSecureItem(riderIdKey),
        ]);

        if (!isMounted) return;

        if (
          storedToken &&
          storedRiderId &&
          hasCompleteRiderSession(storedToken, storedRiderId)
        ) {
          setToken(storedToken);
        } else if (storedToken || storedRiderId) {
          // The token and rider id form one session. A partial pair can happen
          // if the app is terminated during login or legacy migration, and it
          // must never unlock a profile-less authenticated UI.
          await Promise.all([
            removeSecureItem(tokenKey),
            removeSecureItem(riderIdKey),
          ]);
          if (isMounted) {
            try {
              router.replace("/login");
            } catch {
              // Ignore navigation errors during unmount/boot
            }
          }
        }
      } catch (error) {
        if (__DEV__) {
          console.warn("Failed to hydrate rider authentication state:", error);
        }
      } finally {
        if (isMounted) {
          setIsAuthReady(true);
        }
      }
    };

    void hydrateAuth();

    return () => {
      isMounted = false;
    };
  }, [riderIdKey, router, tokenKey]);

  const setTokenAsync = useCallback(
    async (nextToken: string) => {
      const trimmedToken = nextToken?.trim();
      if (!trimmedToken) {
        throw new Error("Cannot persist an empty authentication token.");
      }

      await setSecureItem(tokenKey, trimmedToken);
      try {
        await client.clearStore();
      } catch (cacheError) {
        if (__DEV__) {
          console.warn("Error clearing Apollo cache during login:", cacheError);
        }
      }
      setToken(trimmedToken);
    },
    [client, tokenKey],
  );

  const logout = useCallback(async () => {
    if (logoutInFlightRef.current) {
      return logoutInFlightRef.current;
    }

    const runLogout = async () => {
      setToken("");

      try {
        await Promise.all([
          removeSecureItem(tokenKey),
          removeSecureItem(riderIdKey),
        ]);

        try {
          await client.clearStore();
        } catch (cacheError) {
          if (__DEV__) {
            console.warn(
              "Error clearing Apollo cache during logout:",
              cacheError,
            );
          }
        }

        try {
          const hasLocationUpdates =
            await Location.hasStartedLocationUpdatesAsync("RIDER_LOCATION");
          if (hasLocationUpdates) {
            await Location.stopLocationUpdatesAsync("RIDER_LOCATION");
          }
        } catch (locationError) {
          if (__DEV__) {
            console.warn("Error stopping location updates:", locationError);
          }
        }
      } catch (error) {
        if (__DEV__) {
          console.warn("Logout error:", error);
        }
      } finally {
        logoutInFlightRef.current = null;
        try {
          router.replace("/login");
        } catch {
          // Ignore navigation errors if router is unmounted
        }
      }
    };

    const promise = runLogout();
    logoutInFlightRef.current = promise;
    return promise;
  }, [client, riderIdKey, router, tokenKey]);

  useEffect(
    () =>
      subscribeToSessionInvalidation((event) => {
        if (event.tokenKey === tokenKey && event.riderIdKey === riderIdKey) {
          void logout();
          return true;
        }
        return false;
      }),
    [logout, riderIdKey, tokenKey],
  );

  const values: IAuthContext = useMemo(
    () => ({
      token: token ?? "",
      isAuthReady,
      logout,
      setTokenAsync,
    }),
    [token, isAuthReady, logout, setTokenAsync],
  );

  return <AuthContext.Provider value={values}>{children}</AuthContext.Provider>;
};