// Core
import {
  DrawerContentComponentProps,
  DrawerContentScrollView,
} from "@react-navigation/drawer";
import { router } from "expo-router";
import { useContext } from "react";
import { useTranslation } from "react-i18next";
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
import { useApptheme } from "@/lib/context/theme.context";

// Drawer & UI Components
import CustomDrawerHeader from "@/lib/ui/screen-components/home/drawer/drawer-header";
import { FlashMessageComponent } from "@/lib/ui/useable-components";
import {
  AboutIcon,
  LogoutIcon,
  PageIcon,
  PrivacyIcon,
  RightArrowIcon,
  UserIcon,
} from "@/lib/ui/useable-components/svg";

const ABOUT_URL = process.env.EXPO_PUBLIC_ABOUT_URL?.trim();
const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL?.trim();
const WEBSITE_URL = process.env.EXPO_PUBLIC_WEBSITE_URL?.trim();

export default function CustomDrawerContent(
  props: DrawerContentComponentProps,
) {
  // Hooks
  const { appTheme, currentTheme } = useApptheme();
  const { t } = useTranslation();
  const { logout } = useContext(AuthContext);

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

  const openExternalLink = async (url?: string) => {
    if (!url) return;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        FlashMessageComponent({ message: t("Unable to open link") });
      }
    } catch {
      FlashMessageComponent({ message: t("Unable to open link") });
    }
  };

  return (
    <DrawerContentScrollView
      key={currentTheme?.concat("Drawer_Content")}
      {...props}
      style={{ backgroundColor: appTheme.themeBackground }}
      contentContainerStyle={{
        backgroundColor: appTheme.themeBackground,
        paddingBottom: 24,
        paddingStart: 0,
        paddingEnd: 0,
        paddingTop: 0,
      }}
    >
      <CustomDrawerHeader />

      {props.state.routes.map((route, index) => {
        const isFocused = props.state.index === index;
        const { options } = props.descriptors[route.key];

        if (route.name === "profile") {
          return (
            <TouchableOpacity
              key={route.key}
              onPress={() => {
                router.replace("/(protected)/(tabs)/profile");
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
                  <UserIcon width={16} height={16} color={appTheme.iconColor} />
                </View>
                <Text
                  className="text-sm font-semibold"
                  style={{
                    color: appTheme.fontMainColor,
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
            onPress={() => props.navigation.navigate(route.name)}
            className="flex-row justify-between items-center px-4 py-3 border-b-[0.5px]"
            style={{
              backgroundColor: isFocused
                ? appTheme.lowOpacityPrimaryColor
                : appTheme.themeBackground,
              borderColor: appTheme.borderLineColor,
            }}
          >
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
                  color: isFocused ? appTheme.primary : appTheme.fontMainColor,
                  fontWeight: isFocused ? "bold" : "normal",
                }}
              >
                {(options.drawerLabel as string) ?? route.name}
              </Text>
            </View>

            <View
              style={
                I18nManager.isRTL ? { transform: [{ scaleX: -1 }] } : undefined
              }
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

      {Boolean(ABOUT_URL) && (
        <TouchableOpacity
          onPress={() => void openExternalLink(ABOUT_URL)}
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
              style={{ color: appTheme.fontMainColor }}
            >
              {t("About Us")}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {Boolean(PRIVACY_URL) && (
        <TouchableOpacity
          onPress={() => void openExternalLink(PRIVACY_URL)}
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
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Privacy Policy")}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      {Boolean(WEBSITE_URL) && (
        <TouchableOpacity
          onPress={() => void openExternalLink(WEBSITE_URL)}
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
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Product Page")}
            </Text>
          </View>
        </TouchableOpacity>
      )}

      <TouchableOpacity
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
            style={{ color: appTheme.fontMainColor }}
          >
            {t("Logout")}
          </Text>
        </View>
      </TouchableOpacity>
    </DrawerContentScrollView>
  );
}
