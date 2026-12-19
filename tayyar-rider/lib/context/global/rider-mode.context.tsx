import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  DEFAULT_RIDER_SERVER_MODE,
  getForcedRiderServerMode,
  getRiderIdKey,
  getRiderTokenKey,
  isRiderServerMode,
  migrateLegacyRiderStorage,
  RIDER_SERVER_MODE_STORAGE_KEY,
  RiderServerMode,
} from "@/lib/mode/rider-mode";
import { getSecureItem } from "@/lib/services/secure-storage";
import { hasCompleteRiderSession } from "@/lib/utils/session";

interface RiderModeContextValue {
  mode: RiderServerMode;
  modeReady: boolean;
  riderIdKey: string;
  tokenKey: string;
  isModeToggleEnabled: boolean;
  selectMode: (mode: RiderServerMode) => Promise<boolean>;
}

const RiderModeContext = createContext<RiderModeContextValue | undefined>(
  undefined,
);

export function RiderModeProvider({ children }: { children: ReactNode }) {
  const forcedMode = useMemo(() => getForcedRiderServerMode(), []);
  const [mode, setMode] = useState<RiderServerMode>(
    () => forcedMode ?? DEFAULT_RIDER_SERVER_MODE,
  );
  const [modeReady, setModeReady] = useState(false);
  const isSwitchingRef = useRef(false);

  useEffect(() => {
    let mounted = true;

    const hydrate = async () => {
      try {
        await migrateLegacyRiderStorage();

        if (forcedMode) {
          await AsyncStorage.setItem(RIDER_SERVER_MODE_STORAGE_KEY, forcedMode);
          if (mounted) {
            setMode(forcedMode);
          }
          return;
        }

        const persistedMode = await AsyncStorage.getItem(
          RIDER_SERVER_MODE_STORAGE_KEY,
        );
        if (mounted && isRiderServerMode(persistedMode)) {
          setMode(persistedMode);
        }
      } catch (error) {
        if (__DEV__) {
          console.warn("Failed to hydrate rider server mode:", error);
        }
      } finally {
        if (mounted) {
          setModeReady(true);
        }
      }
    };

    void hydrate();
    return () => {
      mounted = false;
    };
  }, [forcedMode]);

  const selectMode = useCallback(
    async (nextMode: RiderServerMode): Promise<boolean> => {
      if (!isRiderServerMode(nextMode)) return false;
      if (forcedMode && nextMode !== forcedMode) return false;
      if (nextMode === mode) return true;
      if (isSwitchingRef.current) return false;

      isSwitchingRef.current = true;
      try {
        // A rider session is deliberately pinned to one backend. The login screen
        // can switch freely; authenticated riders must log out first.
        const [activeToken, activeRiderId] = await Promise.all([
          getSecureItem(getRiderTokenKey(mode)),
          getSecureItem(getRiderIdKey(mode)),
        ]);
        if (hasCompleteRiderSession(activeToken, activeRiderId)) {
          return false;
        }

        await AsyncStorage.setItem(RIDER_SERVER_MODE_STORAGE_KEY, nextMode);
        setMode(nextMode);
        return true;
      } catch (error) {
        if (__DEV__) {
          console.warn("Failed to switch rider server mode:", error);
        }
        return false;
      } finally {
        isSwitchingRef.current = false;
      }
    },
    [forcedMode, mode],
  );

  const value = useMemo(
    () => ({
      mode,
      modeReady,
      riderIdKey: getRiderIdKey(mode),
      tokenKey: getRiderTokenKey(mode),
      isModeToggleEnabled: forcedMode === null,
      selectMode,
    }),
    [forcedMode, mode, modeReady, selectMode],
  );

  return (
    <RiderModeContext.Provider value={value}>
      {children}
    </RiderModeContext.Provider>
  );
}

export function useRiderMode() {
  const context = useContext(RiderModeContext);
  if (!context) {
    throw new Error("useRiderMode must be used within RiderModeProvider");
  }
  return context;
}