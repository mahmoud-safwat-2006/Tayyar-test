import { Tabs } from "expo-router";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, Text, View } from "react-native";

import { useApptheme } from "@/lib/context/global/theme.context";

export default function OrdersTabsLayout() {
  const { t } = useTranslation();
  const { appTheme } = useApptheme();

  return (
    <Tabs
      screenOptions={{
        tabBarIcon: () => null,
        tabBarActiveTintColor: appTheme.primary,
        headerShown: false,
        tabBarIconStyle: {
          display: "none",
        },
        tabBarLabel: ({ children, focused }) => (
          <View
            className="w-full"
            style={{
              alignItems: "center",
              borderBottomWidth: focused ? 2 : 0,
              borderBottomColor: focused ? appTheme.primary : "transparent",
              paddingBottom: 8,
              backgroundColor: appTheme.themeBackground,
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                color: focused
                  ? appTheme.fontMainColor
                  : appTheme.secondaryTextColor,
                fontWeight: "500",
                fontSize: 14,
                fontFamily: "Inter",
              }}
            >
              {children}
            </Text>
          </View>
        ),
        tabBarButton: ({ ref: _ref, style, ...restProps }) => (
          <Pressable
            {...restProps}
            android_ripple={{ color: "transparent" }}
            style={style}
          />
        ),
        tabBarPosition: "bottom",
        tabBarItemStyle: {
          height: 40,
          backgroundColor: appTheme.themeBackground,
        },
        tabBarStyle: Platform.select({
          ios: {
            position: "absolute",
            top: 0,
            height: 30,
            shadowOpacity: 0,
            backgroundColor: appTheme.themeBackground,
            paddingTop: 20,
          },
          android: {
            position: "absolute",
            top: 0,
            height: 50,
            shadowOpacity: 0,
            paddingTop: 20,
            backgroundColor: appTheme.themeBackground,
            elevation: 0,
          },
        }),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("New Orders"),
        }}
      />
      <Tabs.Screen
        name="processing"
        options={{
          title: t("Processing"),
        }}
      />
      <Tabs.Screen
        name="delivered"
        options={{
          title: t("Delivered"),
        }}
      />
    </Tabs>
  );
}