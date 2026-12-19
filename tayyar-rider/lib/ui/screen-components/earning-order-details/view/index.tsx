// Contexts
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";

// Interfaces
import { IRiderEarningsArray } from "@/lib/utils/interfaces/rider-earnings.interface";

// Utils
import { parseTimestamp } from "@/lib/utils/methods/date-time";

// Components
import { NoRecordFound } from "@/lib/ui/useable-components";
import { useMemo } from "react";
import { FlatList, View } from "react-native";
import OrderStack from "../order-stack";

export default function EarningsOrderDetailsMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const { riderOrderEarnings } = useUserContext();

  const recentOrderEarnings = useMemo<IRiderEarningsArray[]>(() => {
    if (!riderOrderEarnings?.length) return [];

    return [...riderOrderEarnings].sort((a, b) => {
      const timeB = parseTimestamp(b?.date)?.getTime() ?? 0;
      const timeA = parseTimestamp(a?.date)?.getTime() ?? 0;
      return timeB - timeA;
    });
  }, [riderOrderEarnings]);

  return (
    <View style={{ flex: 1, backgroundColor: appTheme.themeBackground }}>
      <FlatList
        data={recentOrderEarnings}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
        keyExtractor={(item, index) =>
          item?.orderDetails?.orderId
            ? `${item.orderDetails.orderId}-${index}`
            : String(index)
        }
        ListEmptyComponent={<NoRecordFound />}
        renderItem={({ item, index }) => (
          <OrderStack
            isLast={index === recentOrderEarnings.length - 1}
            amount={item?.totalEarnings ?? 0}
            orderId={item?.orderDetails?.orderId ?? ""}
          />
        )}
      />
    </View>
  );
}