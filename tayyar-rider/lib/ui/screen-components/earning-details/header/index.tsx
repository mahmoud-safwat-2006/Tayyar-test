// GraphQL
import { RIDER_EARNINGS_GRAPH } from "@/lib/apollo/queries/earnings.query";

// Context & Hooks
import { ConfigurationContext } from "@/lib/context/global/configuration.context";
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { QueryResult, useQuery } from "@apollo/client";

// Components
import SpinnerComponent from "@/lib/ui/useable-components/spinner";

// Interfaces
import { IRiderEarningsResponse } from "@/lib/utils/interfaces/rider-earnings.interface";

// Core
import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Text, View } from "react-native";

export default function EarningDetailsHeader() {
  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const configuration = useContext(ConfigurationContext);
  const { userId } = useUserContext();

  const currencySymbol = configuration?.currencySymbol ?? "EGP";

  // Queries
  const { loading: isRiderEarningsLoading, data: riderEarningsData } = useQuery(
    RIDER_EARNINGS_GRAPH,
    {
      variables: {
        riderId: userId ?? "",
      },
      skip: !userId,
    },
  ) as QueryResult<IRiderEarningsResponse | undefined, { riderId: string }>;

  const riderEarningsGrandTotal = useMemo(() => {
    const earningsList = riderEarningsData?.riderEarningsGraph?.earnings ?? [];
    return earningsList.reduce(
      (acc, curr) => ({
        earnings:
          acc.earnings +
          (Number.isFinite(Number(curr?.totalEarningsSum))
            ? Number(curr.totalEarningsSum)
            : 0),
        tips:
          acc.tips +
          (Number.isFinite(Number(curr?.totalTipsSum))
            ? Number(curr.totalTipsSum)
            : 0),
        totalDeliveries:
          acc.totalDeliveries +
          (Number.isFinite(Number(curr?.totalDeliveries))
            ? Number(curr.totalDeliveries)
            : 0),
      }),
      { earnings: 0, tips: 0, totalDeliveries: 0 },
    );
  }, [riderEarningsData]);

  if (isRiderEarningsLoading) {
    return (
      <View
        className="py-6 items-center justify-center"
        style={{ backgroundColor: appTheme.themeBackground }}
      >
        <SpinnerComponent />
      </View>
    );
  }

  return (
    <View
      className="py-3 border"
      style={{
        borderColor: appTheme.borderLineColor,
        backgroundColor: appTheme.themeBackground,
      }}
    >
      <Text
        className="px-5 text-xl font-semibold"
        style={{ color: appTheme.fontMainColor }}
      >
        {t("Summary")}
      </Text>
      <View className="flex-row justify-between items-stretch p-5">
        <View className="flex-1 gap-2 pe-2">
          <Text
            className="text-base"
            style={{ color: appTheme.fontMainColor }}
          >
            {t("Total Earnings")}
          </Text>
          <Text
            className="font-semibold text-base"
            style={{ color: appTheme.mainTextColor }}
          >
            {currencySymbol}
            {Number(riderEarningsGrandTotal.earnings).toFixed(2)}
          </Text>
        </View>

        <View
          className="flex-1 gap-2 px-3"
          style={{
            borderStartWidth: 2,
            borderStartColor: appTheme.borderLineColor,
          }}
        >
          <Text
            className="text-base"
            style={{ color: appTheme.fontMainColor }}
          >
            {t("Total Tips")}
          </Text>
          <Text
            className="font-semibold text-base"
            style={{ color: appTheme.mainTextColor }}
          >
            {currencySymbol}
            {Number(riderEarningsGrandTotal.tips).toFixed(2)}
          </Text>
        </View>

        <View
          className="flex-1 gap-2 ps-3"
          style={{
            borderStartWidth: 2,
            borderStartColor: appTheme.borderLineColor,
          }}
        >
          <Text
            className="text-base"
            style={{ color: appTheme.fontMainColor }}
          >
            {t("Total Deliveries")}
          </Text>
          <Text
            className="font-semibold text-base"
            style={{ color: appTheme.mainTextColor }}
          >
            {riderEarningsGrandTotal.totalDeliveries}
          </Text>
        </View>
      </View>
    </View>
  );
}