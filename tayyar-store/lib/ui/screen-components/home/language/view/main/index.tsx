// Core
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { I18nManager, ScrollView, Text, View } from "react-native";

// I18n
import { setAppLanguage } from "@/i18next";

// Context & Components
import { AuthContext } from "@/lib/context/global/auth.context";
import { useApptheme } from "@/lib/context/theme.context";
import {
  CustomContinueButton,
  CustomRadioButton,
  FlashMessageComponent,
} from "@/lib/ui/useable-components";

// Constants
import { LANGUAGES } from "@/lib/utils/constants";

export default function LanguageMain() {
  const { appTheme } = useApptheme();
  const { t, i18n } = useTranslation();
  const tabBarHeight = useBottomTabBarHeight();
  const { isSelected, setIsSelected } = useContext(AuthContext);

  const [pendingLang, setPendingLang] = useState<string>(
    isSelected || i18n.language || "en",
  );
  const [isChangingLang, setIsChangingLang] = useState(false);

  useEffect(() => {
    setPendingLang(isSelected || i18n.language || "en");
  }, [i18n.language, isSelected]);

  const handleLanguageSelection = (selectedLanguage: string) => {
    setPendingLang(selectedLanguage);
  };

  const handleSubmission = async () => {
    if (isChangingLang) return;

    try {
      setIsChangingLang(true);
      const appliedLang = await setAppLanguage(pendingLang);
      await AsyncStorage.setItem("lang", appliedLang);
      setIsSelected(appliedLang);

      const shouldBeRTL = appliedLang === "ar";
      if (I18nManager.isRTL !== shouldBeRTL) {
        I18nManager.allowRTL(shouldBeRTL);
        I18nManager.forceRTL(shouldBeRTL);
      }

      FlashMessageComponent({
        message: t("Language updated successfully"),
      });
    } catch {
      FlashMessageComponent({
        message: t("Something went wrong"),
      });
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
        contentContainerStyle={{ paddingBottom: tabBarHeight + 24 }}
      >
        {LANGUAGES.map((lng) => (
          <View
            key={lng.code}
            className="w-full flex flex-row items-center justify-between h-12"
            style={{
              backgroundColor: appTheme.themeBackground,
              borderBottomWidth: 1,
              borderBottomColor: appTheme.borderLineColor,
            }}
          >
            <View className="flex flex-row gap-3 items-center justify-center px-3">
              <View className="overflow-hidden items-center justify-start w-8 h-6">
                <Text className="text-xl leading-6">{lng.flag}</Text>
              </View>
              <Text style={{ color: appTheme.fontMainColor }}>{lng.value}</Text>
            </View>

            <CustomRadioButton
              label={lng.code}
              isSelected={lng.code === pendingLang}
              showLabel={false}
              onPress={() => handleLanguageSelection(lng.code)}
            />
          </View>
        ))}
      </ScrollView>

      {/* ---------- FIXED BUTTON ---------- */}
      <View className="w-[90%]" style={{ marginBottom: tabBarHeight + 16 }}>
        <CustomContinueButton
          title={isChangingLang ? t("Please wait") : t("Update Language")}
          onPress={() => void handleSubmission()}
        />
      </View>
    </View>
  );
}
