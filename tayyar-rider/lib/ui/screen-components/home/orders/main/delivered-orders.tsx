import { useApptheme } from "@/lib/context/global/theme.context";
import UserContext from "@/lib/context/global/user.context";
import Order from "@/lib/ui/useable-components/order";
import { WalletIcon } from "@/lib/ui/useable-components/svg";
import { NO_ORDER_PROMPT } from "@/lib/utils/constants";
import { IOrderTabsComponentProps } from "@/lib/utils/interfaces";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { ORDER_TYPE } from "@/lib/utils/types";
import { NetworkStatus } from "@apollo/client";
import { FlashList, ListRenderItem } from "@shopify/flash-list";
import { useCallback, useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

// Approximate rendered height (px) of an Order card, used by FlashList for layout estimation
const ORDER_CARD_ESTIMATED_HEIGHT = 430;

function HomeDeliveredOrdersMain(props: IOrderTabsComponentProps) {
  // Props
  const { route } = props;

  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { height } = useWindowDimensions();
  const {
    dataProfile,
    errorAssigned,
    assignedOrders,
    refetchAssigned,
    loadMoreAssigned,
    hasMoreAssigned,
    networkStatusAssigned,
  } = useContext(UserContext);

  // Derived from assignedOrders — memoized instead of mirrored into state.
  const orders = useMemo<IOrder[]>(() => {
    if (errorAssigned || !assignedOrders || !dataProfile?._id) return [];
    return assignedOrders.filter((o: IOrder) => {
      const status = String(o.orderStatus ?? "").toUpperCase();
      const isDelivered = status === "DELIVERED" || status === "CANCELLED";
      const isCurrentRider = o.rider?._id === dataProfile._id;
      return isDelivered && isCurrentRider;
    });
  }, [assignedOrders, dataProfile?._id, errorAssigned]);

  const keyExtractor = useCallback(
    (item: IOrder, index: number) => String(item?._id ?? index),
    [],
  );

  const renderItem = useCallback<ListRenderItem<IOrder>>(
    ({ item }) => (
      <Order
        tab={route.key as ORDER_TYPE}
        _id={item._id}
        orderId={item.orderId}
        orderStatus={item.orderStatus}
        restaurant={item.restaurant}
        deliveryAddress={item.deliveryAddress}
        paymentMethod={item.paymentMethod}
        orderAmount={item.orderAmount}
        paymentStatus={item.paymentStatus}
        acceptedAt={item.acceptedAt}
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
        onEndReached={hasMoreAssigned ? loadMoreAssigned : undefined}
        onEndReachedThreshold={0.5}
        renderItem={renderItem}
        ListFooterComponent={
          orders.length > 0 ? <View style={{ height: 200 }} /> : null
        }
        ListEmptyComponent={renderListEmptyComponent}
      />
    </View>
  );
}

export default HomeDeliveredOrdersMain;

const style = StyleSheet.create({
  container: {
    paddingBottom: Platform.OS === "android" ? 50 : 80,
  },
});