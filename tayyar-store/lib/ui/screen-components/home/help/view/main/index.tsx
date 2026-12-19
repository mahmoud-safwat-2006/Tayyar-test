import { FontAwesome } from "@expo/vector-icons";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import * as Linking from "expo-linking";
import { useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Platform,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { useApptheme } from "@/lib/context/theme.context";
import { FAQs } from "@/lib/utils/constants";
import HelpAccordian from "../../accordian";

const SUPPORT_WHATSAPP_NUMBER = "201067278154";

const ItemSeparator = () => <View className="h-4" />;

export default function HelpMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const tabBarHeight = useBottomTabBarHeight();

  const isLightTheme = /^#(f|e|d)/i.test(appTheme.themeBackground);

  const openWhatsAppStore = async () => {
    const appStoreUrl =
      "https://apps.apple.com/app/whatsapp-messenger/id310633997";
    const playStoreUrl =
      "https://play.google.com/store/apps/details?id=com.whatsapp";
    const storeUrl = Platform.OS === "ios" ? appStoreUrl : playStoreUrl;

    try {
      const supported = await Linking.canOpenURL(storeUrl);
      if (supported) {
        await Linking.openURL(storeUrl);
      }
    } catch {
      // Ignore if store link cannot be opened
    }
  };

  const openWhatsAppChat = async () => {
    try {
      const nativeUrl = `whatsapp://send?phone=${SUPPORT_WHATSAPP_NUMBER}`;
      const webUrl = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}`;

      if (await Linking.canOpenURL(nativeUrl)) {
        await Linking.openURL(nativeUrl);
        return;
      }

      if (await Linking.canOpenURL(webUrl)) {
        await Linking.openURL(webUrl);
        return;
      }

      await openWhatsAppStore();
    } catch {
      await openWhatsAppStore();
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "android") {
        StatusBar.setBackgroundColor(appTheme.themeBackground);
      }
    }, [appTheme.themeBackground]),
  );

  const renderFaqItem = ({
    item,
    index,
  }: {
    item: (typeof FAQs)[number];
    index: number;
  }) => (
    <HelpAccordian heading={t(item.heading)} isLast={index === FAQs.length - 1}>
      <Text style={{ color: appTheme.fontSecondColor }}>
        {t(item.description)}
      </Text>
    </HelpAccordian>
  );

  return (
    <View
      className="flex-1 w-full"
      style={{ backgroundColor: appTheme.screenBackground }}
    >
      <StatusBar barStyle={isLightTheme ? "dark-content" : "light-content"} />

      <View className="flex-1 p-4">
        <FlatList
          className="flex-1 w-full"
          data={FAQs}
          keyExtractor={(item) => "Faq-" + item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          ItemSeparatorComponent={ItemSeparator}
          renderItem={renderFaqItem}
        />
      </View>

      <View
        className="w-full flex items-center mt-4"
        style={{ marginBottom: tabBarHeight + 16 }}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          className="w-[90%] h-12 rounded-full bg-green-500 flex flex-row items-center justify-center gap-2 shadow-lg"
          onPress={() => void openWhatsAppChat()}
        >
          <FontAwesome name="whatsapp" size={24} color="white" />
          <Text className="text-white font-semibold text-lg">
            {t("whatsAppText")}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
