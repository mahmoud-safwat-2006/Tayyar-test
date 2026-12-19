import AsyncStorage from "@react-native-async-storage/async-storage";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";

import { ar } from "./languages/ar";
import { en } from "./languages/en";

const LANGUAGE_STORAGE_KEY = "tayyar-language";

export const languageResources: { [key: string]: { translation: object } } = {
  en: { translation: en },
  ar: { translation: ar },
};

const normalizeLanguage = (lang: string | null | undefined): "en" | "ar" =>
  lang === "ar" ? "ar" : "en";

void i18next.use(initReactI18next).init({
  lng: "en",
  fallbackLng: "en",
  supportedLngs: ["en", "ar"],
  resources: languageResources,
  interpolation: {
    escapeValue: false,
  },
});

const applyStoredLanguage = async (): Promise<void> => {
  try {
    const storedLang = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
    const initialLang = normalizeLanguage(storedLang);

    if (i18next.language !== initialLang) {
      await i18next.changeLanguage(initialLang);
    }
  } catch {
    // Keep default English language if AsyncStorage cannot be read
  }
};

void applyStoredLanguage();

export default i18next;