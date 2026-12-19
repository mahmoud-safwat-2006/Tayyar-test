// Core
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTranslation } from "react-i18next";

// Constants & Context
import { useApptheme } from "@/lib/context/global/theme.context";
import {
  CustomContinueButton,
  CustomRadioButton,
} from "@/lib/ui/useable-components";
import {
  DEFAULT_LANGUAGE_CODE,
  LANGUAGES,
  SupportedLanguageCode,
} from "@/lib/utils/constants";

const LANGUAGE_STORAGE_KEY = "tayyar-language";

const normalizeLanguage = (lang?: string | null): SupportedLanguageCode =>
  lang?.toLowerCase().startsWith("ar") ? "ar" : DEFAULT_LANGUAGE_CODE;

export default function LanguageMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const { t, i18n } = useTranslation();

  // States
  const [selectedLanguage, setSelectedLanguage] =
    useState<SupportedLanguageCode>(() => normalizeLanguage(i18n.language));
  const [isChangingLang, setIsChangingLang] = useState(false);

  // Load saved preference once on mount
  useEffect(() => {
    let isMounted = true;

    const loadCurrentLanguage = async () => {
      try {
        const storedLang = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
        if (isMounted && storedLang) {
          setSelectedLanguage(normalizeLanguage(storedLang));
        }
      } catch (error) {
        console.warn("Failed to load saved language:", error);
      }
    };

    loadCurrentLanguage();

    return () => {
      isMounted = false;
    };
  }, []);

  // Handlers
  const handleLanguageSelection = (code: SupportedLanguageCode) => {
    if (isChangingLang) return;
    setSelectedLanguage(code);
  };

  const handleSubmission = async () => {
    if (isChangingLang) return;

    try {
      setIsChangingLang(true);
      await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, selectedLanguage);
      await i18n.changeLanguage(selectedLanguage);
    } catch (error) {
      console.error("Failed to update language:", error);
    } finally {
      setIsChangingLang(false);
    }
  };

  return (
    <View
      className="flex-1 w-full items-center"
      style={{ backgroundColor: appTheme.screenBackground }}
    >
      {/* ---------- SCROLLABLE LIST ---------- */}
      <ScrollView
        className="w-[90%] flex-1 mt-4"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 20 }}
      >
        {LANGUAGES.map((lng) => {
          const isCurrent = lng.code === selectedLanguage;

          return (
            <Pressable
              key={lng.code}
              accessibilityRole="radio"
              accessibilityState={{ selected: isCurrent }}
              onPress={() => handleLanguageSelection(lng.code)}
              className="w-full flex-row items-center justify-between border-b border-gray-300/40 h-14 px-3"
              style={{ backgroundColor: appTheme.themeBackground }}
            >
              <View className="flex-row gap-3 items-center">
                <View className="overflow-hidden items-center justify-center w-8 h-6">
                  <Image
                    source={lng.icon}
                    className="w-8 h-6"
                    resizeMode="contain"
                  />
                </View>
                <Text
                  className="text-base"
                  style={{ color: appTheme.fontMainColor }}
                >
                  {lng.value}
                </Text>
              </View>

              <CustomRadioButton
                label={lng.code}
                isSelected={isCurrent}
                showLabel={false}
                onPress={() => handleLanguageSelection(lng.code)}
              />
            </Pressable>
          );
        })}
      </ScrollView>

      {/* ---------- FIXED BUTTON ---------- */}
      <View className="w-[90%] mb-16">
        <CustomContinueButton
          title={isChangingLang ? t("Please wait") : t("Update Language")}
          onPress={handleSubmission}
        />
      </View>
    </View>
  );
}