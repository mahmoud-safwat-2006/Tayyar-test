import AsyncStorage from "@react-native-async-storage/async-storage";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";

import { ar } from "./languages/ar";
import { en } from "./languages/en";

export type SupportedLanguage = "en" | "ar";

const LANGUAGE_KEY = "lang";
const LEGACY_LANGUAGE_KEY = "tayyar-language";
const DEFAULT_LANGUAGE: SupportedLanguage = "en";

export const languageResources: { [key: string]: { translation: object } } = {
  en: { translation: en },
  ar: { translation: ar },
};

const normalizeLanguage = (language?: string | null): SupportedLanguage =>
  language?.trim().toLowerCase().startsWith("ar") ? "ar" : DEFAULT_LANGUAGE;

const getInitialLanguage = async (): Promise<SupportedLanguage> => {
  const storedLang = await AsyncStorage.getItem(LANGUAGE_KEY);
  if (storedLang) return normalizeLanguage(storedLang);

  const legacyLang = await AsyncStorage.getItem(LEGACY_LANGUAGE_KEY);
  if (legacyLang) {
    const normalized = normalizeLanguage(legacyLang);
    await AsyncStorage.setItem(LANGUAGE_KEY, normalized);
    await AsyncStorage.removeItem(LEGACY_LANGUAGE_KEY);
    return normalized;
  }

  return DEFAULT_LANGUAGE;
};

void i18next.use(initReactI18next).init({
  lng: DEFAULT_LANGUAGE,
  fallbackLng: DEFAULT_LANGUAGE,
  supportedLngs: ["en", "ar"],
  resources: languageResources,
  interpolation: {
    escapeValue: false,
  },
});

export const setAppLanguage = async (
  language?: string | null,
): Promise<SupportedLanguage> => {
  const normalizedLanguage = normalizeLanguage(language);
  await i18next.changeLanguage(normalizedLanguage);
  return normalizedLanguage;
};

const initializeLanguage = async (): Promise<void> => {
  try {
    const initialLang = await getInitialLanguage();
    if (i18next.language !== initialLang) {
      await i18next.changeLanguage(initialLang);
    }
  } catch {
    // Keep default English language if storage cannot be read
  }
};

void initializeLanguage();

export default i18next;
