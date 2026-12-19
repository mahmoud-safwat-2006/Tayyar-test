import { NetworkStatus } from "@apollo/client";
import { FlashList, ListRenderItem } from "@shopify/flash-list";
import { useCallback, useContext, useMemo } from "react";
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

// Context
import { useRiderMode } from "@/lib/context/global/rider-mode.context";
import { useApptheme } from "@/lib/context/global/theme.context";
import UserContext from "@/lib/context/global/user.context";

// UI
import Order from "@/lib/ui/useable-components/order";
import { WalletIcon } from "@/lib/ui/useable-components/svg";

// Constants & Utils
import { NO_ORDER_PROMPT } from "@/lib/utils/constants";
import { IOrderTabsComponentProps } from "@/lib/utils/interfaces";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { isNewOrderForMode } from "@/lib/utils/order-state";
import { ORDER_TYPE } from "@/lib/utils/types";
import { useTranslation } from "react-i18next";

// Approximate rendered height (px) of an Order card (incl. "Assign me" button),
// used by FlashList for layout estimation
const ORDER_CARD_ESTIMATED_HEIGHT = 580;

export default function HomeNewOrdersMain(props: IOrderTabsComponentProps) {
  // Props
  const { route } = props;

  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { mode } = useRiderMode();
  const { height } = useWindowDimensions();
  const {
    errorAssigned,
    assignedOrders,
    dataProfile,
    refetchAssigned,
    networkStatusAssigned,
  } = useContext(UserContext);

  // Orders are purely derived from assignedOrders
  const orders = useMemo<IOrder[]>(() => {
    if (errorAssigned || !assignedOrders) return [];
    if (!dataProfile?.available) return [];
    return assignedOrders.filter((o: IOrder) => isNewOrderForMode(o, mode));
  }, [assignedOrders, dataProfile?.available, errorAssigned, mode]);

  const keyExtractor = useCallback(
    (item: IOrder, index: number) => String(item?._id ?? index),
    [],
  );

  const renderItem = useCallback<ListRenderItem<IOrder>>(
    ({ item }) => (
      <Order
        tab={route.key as ORDER_TYPE}
        _id={item._id}
        orderStatus={item.orderStatus}
        restaurant={item.restaurant}
        deliveryAddress={item.deliveryAddress}
        paymentMethod={item.paymentMethod}
        orderAmount={item.orderAmount}
        paymentStatus={item.paymentStatus}
        acceptedAt={item.acceptedAt}
        orderId={item.orderId}
        user={item.user}
        eta={item.eta}
      />
    ),
    [route.key],
  );

  const renderListEmptyComponent = useCallback(
    () => (
      <View
        style={{
          minHeight:
            height > 670 ? height - height * 0.5 : height - height * 0.6,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <WalletIcon height={100} width={100} color={appTheme.fontMainColor} />
        {errorAssigned ? (
          <Text
            className="font-[Inter] text-[16px] font-medium text-center px-4"
            style={{ color: appTheme.fontSecondColor }}
          >
            {t("Pull down to refresh")}
          </Text>
        ) : (
          <Text
            className="font-[Inter] text-[18px] font-medium text-center px-4"
            style={{ color: appTheme.fontSecondColor }}
          >
            {t(NO_ORDER_PROMPT[route.key])}
          </Text>
        )}
      </View>
    ),
    [
      appTheme.fontMainColor,
      appTheme.fontSecondColor,
      errorAssigned,
      height,
      route.key,
      t,
    ],
  );

  // Render
  return (
    <View
      className="pt-14 flex-1"
      style={[style.container, { backgroundColor: appTheme.screenBackground }]}
    >
      <FlashList
        data={orders}
        estimatedItemSize={ORDER_CARD_ESTIMATED_HEIGHT}
        keyExtractor={keyExtractor}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        refreshing={networkStatusAssigned === NetworkStatus.refetch}
        onRefresh={refetchAssigned}
        renderItem={renderItem}
        ListEmptyComponent={renderListEmptyComponent}
      />
    </View>
  );
}

const style = StyleSheet.create({
  container: {
    paddingBottom: Platform.OS === "android" ? 50 : 80,
  },
});