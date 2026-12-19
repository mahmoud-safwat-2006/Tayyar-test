import { ImageSourcePropType } from "react-native";

export type SupportedLanguageCode = "en" | "ar";

export interface LanguageOption {
  icon: ImageSourcePropType;
  value: string;
  code: SupportedLanguageCode;
}

export const DEFAULT_LANGUAGE_CODE: SupportedLanguageCode = "en";

export const LANGUAGES: LanguageOption[] = [
  {
    icon: require("@/lib/assets/images/eng-flag.png"),
    value: "English",
    code: "en",
  },
  {
    icon: require("@/lib/assets/images/saudi-flag.png"),
    value: "العربية",
    code: "ar",
  },
];