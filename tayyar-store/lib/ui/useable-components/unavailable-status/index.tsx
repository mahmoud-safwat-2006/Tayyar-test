import { useUserContext } from "@/lib/context/global/user.context";
import { usePathname } from "expo-router";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function UnavailableStatus() {
  // Hooks
  const { t } = useTranslation();
  const pathName = usePathname();
  const { dataProfile, userId } = useUserContext();
  const insets = useSafeAreaInsets();

  if (!userId || pathName.includes("login")) return null;
  if (typeof dataProfile?.isAvailable !== "boolean") return null;
  if (dataProfile.isAvailable) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        backgroundColor: "#B91C1C",
        paddingTop: Math.max(insets.top, 8),
        paddingHorizontal: 16,
        paddingBottom: 6,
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
          fontWeight: "700",
          fontSize: 13,
        }}
      >
        {t("You are currently unavailable")}
      </Text>
    </View>
  );
}
