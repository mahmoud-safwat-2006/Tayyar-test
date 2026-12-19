import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
// UI
import CustomTab from "@/lib/ui/useable-components/custom-tab";
import Spinner from "@/lib/ui/useable-components/spinner";
// Constants
import { NO_ORDER_PROMPT, ORDER_DISPATCH_TYPE } from "@/lib/utils/constants";

// Interface
import { IOrderTabsComponentProps } from "@/lib/utils/interfaces";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";

// Hook
import { useApptheme } from "@/lib/context/theme.context";
import useOrders from "@/lib/hooks/useOrders";
import Order from "@/lib/ui/useable-components/order";
import { WalletIcon } from "@/lib/ui/useable-components/svg";
import { ORDER_TYPE } from "@/lib/utils/types";
import { useKeepAwake } from "expo-keep-awake";
import { useTranslation } from "react-i18next";

function HomeDeliveredOrdersMain(props: IOrderTabsComponentProps) {
  // Props
  const { route } = props;

  // Hooks
  const { t } = useTranslation();
  const { appTheme } = useApptheme();
  const tabBarHeight = useBottomTabBarHeight();
  const {
    loading,
    deliveredOrders,
    refetch,
    currentTab,
    setCurrentTab,
    loadMoreOrders,
    hasMoreOrders,
  } = useOrders();
  useKeepAwake();

  // States
  const [refreshing, setRefreshing] = useState(false);
  const [showDetails, setShowDetails] = useState<Record<string, boolean>>({});

  const safeDeliveredOrders = useMemo(
    () => deliveredOrders ?? [],
    [deliveredOrders],
  );

  const deliveryCount = useMemo(
    () => safeDeliveredOrders.filter((order) => !order?.isPickedUp).length,
    [safeDeliveredOrders],
  );

  const pickupCount = useMemo(
    () =>
      safeDeliveredOrders.filter((order) => Boolean(order?.isPickedUp)).length,
    [safeDeliveredOrders],
  );

  const orders = useMemo(
    () =>
      safeDeliveredOrders.filter((order) =>
        currentTab === ORDER_DISPATCH_TYPE[0]
          ? !order?.isPickedUp
          : Boolean(order?.isPickedUp),
      ),
    [currentTab, safeDeliveredOrders],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const toggleShowDetails = useCallback((itemId: string) => {
    setShowDetails((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }, []);

  const renderOrderItem = useCallback(
    ({ item }: { item: IOrder }) => (
      <Order
        tab={route.key as ORDER_TYPE}
        order={item}
        showDetails={showDetails}
        onToggleDetails={toggleShowDetails}
      />
    ),
    [route.key, showDetails, toggleShowDetails],
  );

  const renderEmptyState = useCallback(
    () => (
      <View style={style.emptyContainer}>
        <WalletIcon height={100} width={100} color={appTheme.fontMainColor} />
        <Text
          className="font-[Inter] text-[18px] font-[500] text-center px-6 mt-3"
          style={{ color: appTheme.secondaryTextColor }}
        >
          {t(NO_ORDER_PROMPT[route.key])}
        </Text>
      </View>
    ),
    [appTheme.fontMainColor, appTheme.secondaryTextColor, route.key, t],
  );

  return (
    <View
      className="pt-14 flex-1 items-center"
      style={[style.container, { backgroundColor: appTheme.themeBackground }]}
    >
      <CustomTab
        options={ORDER_DISPATCH_TYPE}
        selectedTab={currentTab}
        setSelectedTab={setCurrentTab}
        deliveryCount={deliveryCount}
        pickupCount={pickupCount}
      />

      <View className="flex-1 w-full">
        {loading && orders.length < 1 ? (
          <View className="flex-1">
            <Spinner />
          </View>
        ) : (
          <FlatList
            className="w-full"
            contentContainerStyle={[
              style.listContent,
              orders.length === 0 && style.emptyListContent,
              { paddingBottom: tabBarHeight + 24 },
            ]}
            keyExtractor={(item, index) =>
              item?._id ?? item?.orderId ?? String(index)
            }
            data={orders}
            showsVerticalScrollIndicator={false}
            refreshing={refreshing}
            onRefresh={onRefresh}
            onEndReached={
              hasMoreOrders && orders.length > 0 ? loadMoreOrders : undefined
            }
            onEndReachedThreshold={0.5}
            initialNumToRender={20}
            maxToRenderPerBatch={20}
            windowSize={5}
            renderItem={renderOrderItem}
            ListEmptyComponent={renderEmptyState}
          />
        )}
      </View>
    </View>
  );
}

export default HomeDeliveredOrdersMain;

const style = StyleSheet.create({
  container: { flex: 1 },
  listContent: {
    paddingBottom: 16,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  emptyContainer: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
});
