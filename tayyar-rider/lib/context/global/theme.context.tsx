// Core
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Appearance } from "react-native";

// Constants
import { Colors } from "@/lib/utils/constants";

// Interfaces & Types
import { AppThemeContext } from "@/lib/utils/interfaces/app-theme";
import { app_theme } from "@/lib/utils/types/theme";

const THEME_STORAGE_KEY = "app_theme";

const normalizeTheme = (value: unknown): app_theme =>
  value === "dark" ? "dark" : "light";

const applyNativeColorScheme = (theme: app_theme) => {
  try {
    Appearance.setColorScheme?.(theme);
  } catch {
    // Appearance.setColorScheme is unsupported on some platforms (e.g. web)
  }
};

// Context
const ThemeContext = createContext<AppThemeContext>({
  currentTheme: "light",
  toggleTheme: () => {},
  appTheme: Colors.light,
});

export default function AppThemeProvidor({
  children,
}: {
  children: ReactNode;
}) {
  const [currentTheme, setCurrentTheme] = useState<app_theme>(() =>
    normalizeTheme(Appearance.getColorScheme()),
  );

  // Hydrate persisted or system theme once on mount
  useEffect(() => {
    let isMounted = true;

    const hydrateTheme = async () => {
      try {
        const localTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        const resolvedTheme = localTheme
          ? normalizeTheme(localTheme)
          : normalizeTheme(Appearance.getColorScheme());

        if (!isMounted) return;
        setCurrentTheme(resolvedTheme);
        applyNativeColorScheme(resolvedTheme);
      } catch (error) {
        if (__DEV__) {
          console.warn("Failed to hydrate app theme:", error);
        }
      }
    };

    void hydrateTheme();

    return () => {
      isMounted = false;
    };
  }, []);

  // Follow OS theme changes only when user has not explicitly overridden theme
  useEffect(() => {
    let isMounted = true;

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      void AsyncStorage.getItem(THEME_STORAGE_KEY)
        .then((localTheme) => {
          if (isMounted && !localTheme) {
            setCurrentTheme(normalizeTheme(colorScheme));
          }
        })
        .catch(() => undefined);
    });

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  // Handlers
  const toggleTheme = useCallback((val: app_theme) => {
    const updatedVal: app_theme = val === "light" ? "dark" : "light";
    setCurrentTheme(updatedVal);
    applyNativeColorScheme(updatedVal);
    void AsyncStorage.setItem(THEME_STORAGE_KEY, updatedVal).catch((error) => {
      if (__DEV__) {
        console.warn("Failed to persist app theme:", error);
      }
    });
  }, []);

  const appTheme = useMemo(() => Colors[currentTheme], [currentTheme]);

  const contextValue = useMemo(
    () => ({ toggleTheme, currentTheme, appTheme }),
    [toggleTheme, currentTheme, appTheme],
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useApptheme = () => useContext(ThemeContext);