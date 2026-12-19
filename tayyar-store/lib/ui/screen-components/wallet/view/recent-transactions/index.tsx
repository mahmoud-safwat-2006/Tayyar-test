// Context & Interfaces
import { ConfigurationContext } from "@/lib/context/global/configuration.context";
import { useApptheme } from "@/lib/context/theme.context";
import { IStoreTransaction } from "@/lib/utils/interfaces/rider.interface";

// Icons & i18n
import { Ionicons } from "@expo/vector-icons";
import { useContext } from "react";
import { useTranslation } from "react-i18next";

// Core
import { I18nManager, StyleSheet, Text, View } from "react-native";

export default function RecentTransaction({
  transaction,
  isLast,
}: {
  transaction: IStoreTransaction;
  isLast: boolean;
}) {
  // Hooks
  const { appTheme, currentTheme } = useApptheme();
  const { i18n, t } = useTranslation();
  const configuration = useContext(ConfigurationContext);
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");
  const rowDirection =
    isRTL !== I18nManager.isRTL ? "row-reverse" : ("row" as const);
  const currencySymbol = configuration?.currencySymbol || t("EGP");

  const rawDate = transaction.createdAt;
  const parsedDate = rawDate ? new Date(Number(rawDate) || rawDate) : null;
  const formattedDate =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString(isRTL ? "ar-EG" : "en-US", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "—";

  const iconName =
    transaction.status === "TRANSFERRED"
      ? "cash-outline"
      : transaction.status === "PAID"
        ? "cash-sharp"
        : transaction.status === "CANCELLED"
          ? "remove-circle-outline"
          : "arrow-down-circle";

  const iconColor =
    transaction.status === "TRANSFERRED"
      ? currentTheme === "dark"
        ? "#90E36D"
        : appTheme.orderComplete
      : transaction.status === "PAID"
        ? "#F59E0B"
        : transaction.status === "CANCELLED"
          ? appTheme.error
          : transaction.status === "REQUESTED"
            ? "#0EA5E9"
            : appTheme.fontSecondColor;

  return (
    <View
      className="justify-between items-center p-4 w-full"
      style={{
        backgroundColor: appTheme.themeBackground,
        flexDirection: rowDirection,
        borderBottomColor: appTheme.borderLineColor,
        borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
      }}
    >
      <View
        className="gap-3 items-center flex-1"
        style={{ flexDirection: rowDirection }}
      >
        <Ionicons size={22} name={iconName} color={iconColor} />
        <View className="flex-col justify-between gap-1 flex-1">
          <Text
            className="font-semibold"
            style={{
              color: appTheme.fontMainColor,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            {t(transaction.status)}
          </Text>
          <Text
            style={{
              color: appTheme.fontSecondColor,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            {formattedDate}
          </Text>
        </View>
      </View>
      <Text
        className="font-bold text-base"
        style={{
          color:
            transaction.status === "REQUESTED"
              ? "#0EA5E9"
              : appTheme.fontMainColor,
          fontVariant: ["tabular-nums"],
        }}
      >
        {`${currencySymbol} ${(transaction?.amountTransferred ?? 0).toFixed(2)}`}
      </Text>
    </View>
  );
}
