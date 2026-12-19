import { usePathname } from "expo-router";
import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AuthContext } from "@/lib/context/global/auth.context";
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";

export default function UnavailableStatus() {
  // Hooks
  const pathName = usePathname();
  const { token } = useContext(AuthContext);
  const { dataProfile } = useUserContext();
  const { currentTheme } = useApptheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  if (!token || pathName === "/login") return null;
  if (typeof dataProfile?.available !== "boolean" || dataProfile.available) {
    return null;
  }

  return (
    <View
      // Informational banner only — let touches pass through to the header
      // beneath it (otherwise it covers the availability toggle and the rider
      // can't tap it to go back online).
      pointerEvents="none"
      style={{
        backgroundColor:
          currentTheme === "dark"
            ? "rgba(185, 28, 28, 0.9)"
            : "rgba(0, 0, 0, 0.78)",
        paddingTop: Math.max(insets.top - 4, 4),
        paddingHorizontal: 16,
        paddingBottom: 4,
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 50,
      }}
    >
      <Text
        style={{
          color: "#FFFFFF",
          textAlign: "center",
          fontWeight: "bold",
          fontSize: 13,
        }}
      >
        {t("You are currently unavailable.")}
      </Text>
    </View>
  );
}