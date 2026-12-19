// Hooks
import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

// Constants
import { Colors } from "@/lib/utils/constants";

// Interfaces & Types
import { AppThemeContext } from "@/lib/utils/interfaces/app-theme";
import { app_theme } from "@/lib/utils/types/theme";

// React Native AsyncStorage
import AsyncStorage from "@react-native-async-storage/async-storage";

// Core
import { Appearance } from "react-native";

const APP_THEME_STORAGE_KEY = "app_theme";

const isValidTheme = (value: unknown): value is app_theme =>
  value === "light" || value === "dark";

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
  const initialSystemTheme: app_theme =
    Appearance.getColorScheme() === "dark" ? "dark" : "light";

  // States
  const [currentTheme, setCurrentTheme] =
    useState<app_theme>(initialSystemTheme);
  const [appTheme, setAppTheme] = useState(Colors[initialSystemTheme]);

  const applyTheme = useCallback((theme: app_theme) => {
    Appearance.setColorScheme?.(theme);
    setCurrentTheme(theme);
    setAppTheme(Colors[theme] ?? Colors.light);
  }, []);

  // Methods
  const getCurrentAppTheme = useCallback(async () => {
    try {
      const systemTheme: app_theme =
        Appearance.getColorScheme() === "dark" ? "dark" : "light";
      const localTheme = await AsyncStorage.getItem(APP_THEME_STORAGE_KEY);
      const nextTheme: app_theme = isValidTheme(localTheme)
        ? localTheme
        : systemTheme;
      applyTheme(nextTheme);
    } catch {
      const fallbackTheme: app_theme =
        Appearance.getColorScheme() === "dark" ? "dark" : "light";
      applyTheme(fallbackTheme);
    }
  }, [applyTheme]);

  // Handlers
  const toggleTheme = useCallback(
    (val: app_theme) => {
      const updatedVal: app_theme = val === "light" ? "dark" : "light";
      applyTheme(updatedVal);
      void AsyncStorage.setItem(APP_THEME_STORAGE_KEY, updatedVal).catch(
        () => {},
      );
    },
    [applyTheme],
  );

  useEffect(() => {
    void getCurrentAppTheme();
  }, [getCurrentAppTheme]);

  useEffect(() => {
    const subscription = Appearance.addChangeListener(
      ({ colorScheme: nextScheme }) => {
        void (async () => {
          try {
            const savedTheme = await AsyncStorage.getItem(
              APP_THEME_STORAGE_KEY,
            );
            if (isValidTheme(savedTheme)) return;
          } catch {
            // Fall through to system theme update.
          }
          const resolvedTheme: app_theme =
            nextScheme === "dark" ? "dark" : "light";
          setCurrentTheme(resolvedTheme);
          setAppTheme(Colors[resolvedTheme] ?? Colors.light);
        })();
      },
    );

    return () => {
      subscription.remove();
    };
  }, []);

  const value = useMemo(
    () => ({ toggleTheme, currentTheme, appTheme }),
    [appTheme, currentTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export const useApptheme = () => useContext(ThemeContext);
