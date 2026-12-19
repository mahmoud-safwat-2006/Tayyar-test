import { FontAwesome } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { StatusBar } from "expo-status-bar";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Platform,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useApptheme } from "@/lib/context/global/theme.context";
import { FAQs } from "@/lib/utils/constants";
import HelpAccordian from "../../accordian";

const DEFAULT_SUPPORT_WHATSAPP = "+201067278154";

const ItemSeparator = () => <View className="h-4" />;

export default function HelpMain() {
  // Hooks
  const { appTheme, currentTheme } = useApptheme();
  const { t } = useTranslation();

  const openWhatsAppStore = useCallback(async () => {
    const appStoreUrl =
      "https://apps.apple.com/app/whatsapp-messenger/id310633997";
    const playStoreUrl =
      "https://play.google.com/store/apps/details?id=com.whatsapp";

    const storeUrl = Platform.OS === "ios" ? appStoreUrl : playStoreUrl;

    try {
      await Linking.openURL(storeUrl);
    } catch (err) {
      if (__DEV__) {
        console.warn("Error opening WhatsApp store URL:", err);
      }
    }
  }, []);

  const openWhatsAppChat = useCallback(async () => {
    const rawPhone =
      process.env.EXPO_PUBLIC_SUPPORT_WHATSAPP?.trim() ||
      DEFAULT_SUPPORT_WHATSAPP;
    const digits = rawPhone.replace(/\D/g, "");
    if (!digits) return;

    const webUrl = `https://wa.me/${digits}`;

    try {
      if (Platform.OS === "web") {
        await Linking.openURL(webUrl);
        return;
      }

      const appUrl =
        Platform.OS === "android"
          ? `whatsapp://send?phone=${digits}`
          : webUrl;

      try {
        await Linking.openURL(appUrl);
      } catch {
        if (appUrl !== webUrl) {
          try {
            await Linking.openURL(webUrl);
            return;
          } catch {
            // Fall through to store fallback
          }
        }
        await openWhatsAppStore();
      }
    } catch (error) {
      if (__DEV__) {
        console.warn("Error opening WhatsApp chat:", error);
      }
      await openWhatsAppStore();
    }
  }, [openWhatsAppStore]);

  return (
    <View
      className="flex-1 w-full pb-8"
      style={{ backgroundColor: appTheme.screenBackground }}
    >
      <StatusBar style={currentTheme === "dark" ? "light" : "dark"} />

      <View className="flex-1 p-4">
        <FlatList
          className="flex-1 w-full"
          data={FAQs}
          keyExtractor={(item) => `Faq-${item.id}`}
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={ItemSeparator}
          renderItem={({ item }) => (
            <HelpAccordian heading={t(item.heading)}>
              <Text style={{ color: appTheme.fontSecondColor }}>
                {t(item.description)}
              </Text>
            </HelpAccordian>
          )}
        />
      </View>

      <View className="w-full items-center pt-2 pb-4">
        <TouchableOpacity
          activeOpacity={0.7}
          className="w-[90%] h-12 rounded-full bg-green-500 flex-row items-center justify-center gap-2 shadow-lg"
          onPress={openWhatsAppChat}
        >
          <FontAwesome name="whatsapp" size={24} color="#FFFFFF" />
          <Text className="text-white font-semibold text-lg">
            {t("whatsAppText")}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}