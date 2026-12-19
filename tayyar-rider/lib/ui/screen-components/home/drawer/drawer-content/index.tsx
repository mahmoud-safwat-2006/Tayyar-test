// Core
import {
  DrawerContentComponentProps,
  DrawerContentScrollView,
} from "@react-navigation/drawer";
import { useContext } from "react";
import {
  Alert,
  I18nManager,
  Linking,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

// Context
import { AuthContext } from "@/lib/context/global/auth.context";

// Drawer
import CustomDrawerHeader from "@/lib/ui/screen-components/home/drawer/drawer-header";

// UI-Components
import { useApptheme } from "@/lib/context/global/theme.context";
import {
  AboutIcon,
  LogoutIcon,
  PageIcon,
  PrivacyIcon,
  RightArrowIcon,
  UserIcon,
} from "@/lib/ui/useable-components/svg";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";

const ABOUT_URL = process.env.EXPO_PUBLIC_ABOUT_URL?.trim() ?? "";
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() ?? "";
const PRODUCT_URL = process.env.EXPO_PUBLIC_WEBSITE_URL?.trim() ?? "";

export default function CustomDrawerContent(
  props: DrawerContentComponentProps,
) {
  // Hooks
  const { appTheme, currentTheme } = useApptheme();
  const { t } = useTranslation();
  const { logout } = useContext(AuthContext);

  const handleOpenExternalUrl = async (url: string) => {
    if (!url) {
      Alert.alert(t("Error"), t("Please try again later"));
      return;
    }

    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(t("Error"), t("Please try again later"));
      }
    } catch {
      Alert.alert(t("Error"), t("Please try again later"));
    }
  };

  const handleLogoutConfirmation = () => {
    Alert.alert(t("Logout"), t("Are you sure you want to logout?"), [
      {
        text: t("Cancel"),
        style: "cancel",
      },
      {
        text: t("Logout"),
        style: "destructive",
        onPress: () => {
          if (logout) logout();
        },
      },
    ]);
  };

  return (
    <DrawerContentScrollView
      key={currentTheme?.concat("Drawer_Content")}
      {...props}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      style={{ backgroundColor: appTheme.themeBackground }}
      contentContainerStyle={{
        backgroundColor: appTheme.themeBackground,
        paddingBottom: 30,
        paddingStart: 0,
        paddingEnd: 0,
        paddingTop: 0,
      }}
    >
      <CustomDrawerHeader />

      {/* Drawer Items */}
      <View
        style={{
          backgroundColor: appTheme.themeBackground,
          paddingBottom: 20,
        }}
      >
        {props.state.routes.map((route, index) => {
          const isFocused = props.state.index === index;
          const { options } = props.descriptors[route.key];

          if (route.name === "profile") {
            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="button"
                onPress={() => {
                  props.navigation.closeDrawer();
                  router.replace("/(tabs)/profile");
                }}
                className="flex-row justify-between items-center px-4 py-4 border-b-[0.5px]"
                style={{ borderColor: appTheme.borderLineColor }}
              >
                <View className="flex-row items-center gap-3">
                  <View
                    className="h-[40px] w-[40px] rounded-full items-center justify-center"
                    style={{
                      backgroundColor: appTheme.sidebarIconBackground,
                    }}
                  >
                    <UserIcon
                      width={16}
                      height={16}
                      color={appTheme.iconColor}
                    />
                  </View>
                  <Text
                    className="text-sm font-semibold"
                    style={{
                      color: appTheme.buttonText,
                    }}
                  >
                    {t("Profile")}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              onPress={() => props.navigation.navigate(route.name)}
              className="flex-row justify-between items-center px-4 py-3 border-b-[0.5px]"
              style={{
                backgroundColor: isFocused
                  ? appTheme.lowOpacityPrimaryColor
                  : appTheme.themeBackground,
                borderColor: appTheme.borderLineColor,
              }}
            >
              {/* Icon and Label */}
              <View className="flex-row items-center gap-3">
                <View
                  className="h-[40px] w-[40px] rounded-full items-center justify-center"
                  style={{
                    backgroundColor: isFocused
                      ? appTheme.primary
                      : appTheme.sidebarIconBackground,
                  }}
                >
                  {options.drawerIcon
                    ? options.drawerIcon({
                        color: isFocused ? "#111827" : appTheme.iconColor,
                        size: 16,
                        focused: isFocused,
                      })
                    : null}
                </View>
                <Text
                  className="text-sm font-semibold"
                  style={{
                    color: isFocused ? appTheme.primary : appTheme.buttonText,
                    fontWeight: isFocused ? "bold" : "normal",
                  }}
                >
                  {(options.drawerLabel as string) ?? route.name}
                </Text>
              </View>

              {/* Arrow Icon */}
              <View
                style={{
                  transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }],
                }}
              >
                <RightArrowIcon
                  color={isFocused ? appTheme.primary : appTheme.fontMainColor}
                  height={20}
                  width={20}
                />
              </View>
            </TouchableOpacity>
          );
        })}

        {/* External Links */}
        <TouchableOpacity
          accessibilityRole="link"
          onPress={() => handleOpenExternalUrl(ABOUT_URL)}
          className="flex-row justify-between items-center px-4 py-4 border-b-[0.5px]"
          style={{ borderColor: appTheme.borderLineColor }}
        >
          <View className="flex-row items-center gap-3">
            <View
              className="h-[40px] w-[40px] rounded-full items-center justify-center"
              style={{ backgroundColor: appTheme.sidebarIconBackground }}
            >
              <AboutIcon width={16} height={16} color={appTheme.iconColor} />
            </View>
            <Text
              className="text-sm font-semibold"
              style={{
                color: appTheme.buttonText,
              }}
            >
              {t("About Us")}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="link"
          onPress={() => handleOpenExternalUrl(PRIVACY_URL)}
          className="flex-row justify-between items-center px-4 py-4 border-b-[0.5px]"
          style={{ borderColor: appTheme.borderLineColor }}
        >
          <View className="flex-row items-center gap-3">
            <View
              className="h-[40px] w-[40px] rounded-full items-center justify-center"
              style={{ backgroundColor: appTheme.sidebarIconBackground }}
            >
              <PrivacyIcon width={16} height={16} color={appTheme.iconColor} />
            </View>
            <Text
              className="text-sm font-semibold"
              style={{
                color: appTheme.buttonText,
              }}
            >
              {t("Privacy Policy")}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="link"
          onPress={() => handleOpenExternalUrl(PRODUCT_URL)}
          className="flex-row justify-between items-center px-4 py-4 border-b-[0.5px]"
          style={{ borderColor: appTheme.borderLineColor }}
        >
          <View className="flex-row items-center gap-3">
            <View
              className="h-[40px] w-[40px] rounded-full items-center justify-center"
              style={{ backgroundColor: appTheme.sidebarIconBackground }}
            >
              <PageIcon width={16} height={16} color={appTheme.iconColor} />
            </View>
            <Text
              className="text-sm font-semibold"
              style={{
                color: appTheme.buttonText,
              }}
            >
              {t("Product Page")}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Logout Button */}
        <TouchableOpacity
          accessibilityRole="button"
          onPress={handleLogoutConfirmation}
          className="flex-row justify-between items-center px-4 py-4 border-b-[0.5px]"
          style={{ borderColor: appTheme.borderLineColor }}
        >
          <View className="flex-row items-center gap-3">
            <View
              className="h-[40px] w-[40px] rounded-full items-center justify-center"
              style={{ backgroundColor: appTheme.sidebarIconBackground }}
            >
              <LogoutIcon width={16} height={16} color={appTheme.iconColor} />
            </View>
            <Text
              className="text-sm font-semibold"
              style={{
                color: appTheme.buttonText,
              }}
            >
              {t("Logout")}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    </DrawerContentScrollView>
  );
}