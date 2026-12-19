// Apollo
import { loadDevMessages, loadErrorMessages } from "@apollo/client/dev";

// Core
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useMemo, useState } from "react";

// Constants
import { getStoreId, removeItem } from "@/lib/services";
import { useStoreMode } from "@/lib/context/global/store-mode.context";

// Interfaces
import { IAuthContext, IAuthProviderProps } from "@/lib/utils/interfaces";

// Expo
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";

// I18n
import { setAppLanguage } from "@/i18next";

export const AuthContext = React.createContext<IAuthContext>(
  {} as IAuthContext,
);

export const AuthProvider: React.FC<IAuthProviderProps> = ({
  client,
  children,
}) => {
  // States
  const [isSelected, setIsSelected] = useState("en");
  const [isInitialized, setIsInitialized] = useState(false);
  const [token, setToken] = useState<string>("");
  const { isModeReady, storeIdKey, tokenKey } = useStoreMode();

  const setTokenAsync = useCallback(
    async (nextToken: string) => {
      await SecureStore.setItemAsync(tokenKey, nextToken);
      await client.clearStore().catch(() => {});
      setToken(nextToken);
    },
    [client, tokenKey],
  );

  // Handlers
  const handleSetCurrentLanguage = useCallback(async () => {
    try {
      const storedLanguage = await AsyncStorage.getItem("lang");
      const appliedLanguage = await setAppLanguage(storedLanguage || "en");
      setIsSelected(appliedLanguage);
    } catch {
      try {
        const appliedLanguage = await setAppLanguage("en");
        setIsSelected(appliedLanguage);
      } catch {
        setIsSelected("en");
      }
    }
  }, []);

  const logout = useCallback(async () => {
    await Promise.allSettled([
      client.clearStore(),
      SecureStore.deleteItemAsync(tokenKey),
      removeItem(storeIdKey),
    ]);

    setToken("");
    router.replace("/(un-protected)/login");
  }, [client, storeIdKey, tokenKey]);

  const checkAuth = useCallback(async () => {
    try {
      const storedToken = await SecureStore.getItemAsync(tokenKey);
      const storeId = await getStoreId(storeIdKey);

      if (!storeId || !storedToken) {
        await logout();
        return;
      }
      setToken(storedToken);
    } catch {
      await logout();
    } finally {
      setIsInitialized(true);
    }
  }, [logout, storeIdKey, tokenKey]);

  // UseEffects
  useEffect(() => {
    void handleSetCurrentLanguage();
  }, [handleSetCurrentLanguage]);

  useEffect(() => {
    if (!isModeReady) return;
    void checkAuth();
  }, [checkAuth, isModeReady]);

  useEffect(() => {
    if (__DEV__) {
      loadDevMessages();
      loadErrorMessages();
    }
  }, []);

  const values = useMemo<IAuthContext>(
    () => ({
      isInitialized,
      token: token ?? "",
      logout,
      setTokenAsync,
      isSelected,
      setIsSelected,
    }),
    [isInitialized, isSelected, logout, setTokenAsync, token],
  );

  return <AuthContext.Provider value={values}>{children}</AuthContext.Provider>;
};
