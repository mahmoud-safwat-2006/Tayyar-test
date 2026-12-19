// Hooks
import { useUserContext } from "@/lib/context/global/user.context";
import { useTranslation } from "react-i18next";

// Core
import { I18nManager, Text, TouchableOpacity, View } from "react-native";

// Expo
import { useApptheme } from "@/lib/context/theme.context";
import { app_theme } from "@/lib/utils/types/theme";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Switch } from "react-native-switch";

export default function DocumentsSection() {
  // Hooks
  const { appTheme, currentTheme, toggleTheme } = useApptheme();
  const { i18n, t } = useTranslation();
  const { dataProfile } = useUserContext();
  const hasBusinessDetails = Boolean(dataProfile?.hasBusinessDetails);
  const isDark = currentTheme === "dark";
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");
  const rowDirection =
    isRTL !== I18nManager.isRTL ? "row-reverse" : ("row" as const);
  const accentTextColor = isDark ? appTheme.primary : appTheme.orderComplete;

  return (
    <View className="flex flex-col w-full items-center">
      <View
        className="flex flex-col gap-3 justify-center px-5 w-full border-b-2 py-4"
        style={{
          borderColor: appTheme.borderLineColor,
          alignItems: isRTL ? "flex-end" : "flex-start",
        }}
      >
        <View
          className="w-full justify-between items-center"
          style={{ flexDirection: rowDirection }}
        >
          <Text
            className="font-bold text-base"
            style={{
              color: appTheme.fontMainColor,
            }}
          >
            {t("Bank Details")}
          </Text>
          <TouchableOpacity onPress={() => router.push("/bank-management")}>
            <Text className="font-semibold" style={{ color: accentTextColor }}>
              {hasBusinessDetails ? t("Update") : t("Add")}
            </Text>
          </TouchableOpacity>
        </View>
        <View
          className="px-3 py-2 border rounded-3xl"
          style={{
            backgroundColor: hasBusinessDetails
              ? appTheme.lowOpacityPrimaryColor
              : isDark
                ? "rgba(239, 68, 68, 0.16)"
                : "#FEE2E2",
            borderColor: hasBusinessDetails
              ? accentTextColor
              : isDark
                ? "#EF4444"
                : "#FEE2E2",
          }}
        >
          <Text
            className="font-semibold"
            style={{
              color: hasBusinessDetails
                ? accentTextColor
                : isDark
                  ? "#FCA5A5"
                  : "#991B1B",
            }}
          >
            {hasBusinessDetails ? t("Submitted Data") : t("Missing Data")}
          </Text>
        </View>
      </View>

      <View className="w-full">
        <Text
          className="font-bold m-3 px-2 text-base"
          style={{
            color: appTheme.fontMainColor,
            textAlign: isRTL ? "right" : "left",
          }}
        >
          {t("Other Details")}
        </Text>

        <View
          className="gap-3 items-center justify-between px-5 w-full border-b-2 py-3"
          style={{
            borderColor: appTheme.borderLineColor,
            flexDirection: rowDirection,
          }}
        >
          <Text
            style={{
              color: appTheme.fontMainColor,
            }}
          >
            {t("Address")}
          </Text>
          {dataProfile?.address ? (
            <Text
              className="flex-1"
              style={{
                color: appTheme.fontSecondColor,
                textAlign: isRTL ? "left" : "right",
              }}
            >
              {dataProfile.address}
            </Text>
          ) : (
            <Ionicons name="sad-outline" color={appTheme.iconPink} size={20} />
          )}
        </View>

        <View
          className="gap-3 items-center justify-between px-5 w-full border-b-2 py-3"
          style={{
            borderColor: appTheme.borderLineColor,
            flexDirection: rowDirection,
          }}
        >
          <Text
            style={{
              color: appTheme.fontMainColor,
            }}
          >
            {t("Phone")}
          </Text>
          {dataProfile?.phone ? (
            <Text
              className="flex-1"
              style={{
                color: appTheme.fontSecondColor,
                textAlign: isRTL ? "left" : "right",
              }}
            >
              {dataProfile.phone}
            </Text>
          ) : (
            <Ionicons name="sad-outline" color={appTheme.iconPink} size={20} />
          )}
        </View>

        <View
          className="gap-3 items-center justify-between px-5 w-full border-b-2 py-3"
          style={{
            borderColor: appTheme.borderLineColor,
            flexDirection: rowDirection,
          }}
        >
          <Text
            style={{
              color: appTheme.fontMainColor,
            }}
          >
            {t("Username")}
          </Text>
          {dataProfile?.username ? (
            <Text
              className="flex-1"
              style={{
                color: appTheme.fontSecondColor,
                textAlign: isRTL ? "left" : "right",
              }}
            >
              {dataProfile.username}
            </Text>
          ) : (
            <Ionicons name="sad-outline" color={appTheme.iconPink} size={20} />
          )}
        </View>
      </View>

      <View
        className="items-center justify-between w-full my-5 px-5"
        style={{ flexDirection: rowDirection }}
      >
        <Text
          className="text-xl font-bold"
          style={{
            color: appTheme.fontMainColor,
          }}
        >
          {t("Theme")}
        </Text>
        <View className="flex flex-row items-center justify-center">
          <Switch
            containerStyle={{ width: "20%" }}
            switchWidthMultiplier={3}
            activeText={t("Dark")}
            inActiveText={t("Light")}
            renderInsideCircle={() => (
              <Ionicons
                color={appTheme.black}
                name={
                  currentTheme === "dark"
                    ? "moon"
                    : currentTheme === "light"
                      ? "sunny"
                      : "phone-portrait"
                }
                size={20}
              />
            )}
            circleActiveColor={appTheme.primary}
            backgroundInactive={appTheme.primary}
            backgroundActive={appTheme.primary}
            activeTextStyle={{ color: appTheme.black, fontWeight: "600" }}
            inactiveTextStyle={{ color: appTheme.black, fontWeight: "600" }}
            value={currentTheme === "dark"}
            onValueChange={() => toggleTheme(currentTheme as app_theme)}
          />
        </View>
      </View>
    </View>
  );
}
