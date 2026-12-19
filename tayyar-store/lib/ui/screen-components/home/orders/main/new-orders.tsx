import { useCallback, useMemo, useRef, useState } from "react";
import { FlatList, StyleSheet, Text, View } from "react-native";
// UI
import CustomTab from "@/lib/ui/useable-components/custom-tab";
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
import SetTimeScreenAndAcceptOrder from "@/lib/ui/useable-components/set-order-accept-time";
import { WalletIcon } from "@/lib/ui/useable-components/svg";
import { ORDER_TYPE } from "@/lib/utils/types";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheetModal,
  BottomSheetModalProvider,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import { useTranslation } from "react-i18next";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import SpinnerComponent from "@/lib/ui/useable-components/spinner";
import { useKeepAwake } from "expo-keep-awake";
import { useRouter } from "expo-router";
import { ROUTES } from "@/lib/utils/constants/routes";

function HomeNewOrdersMain(props: IOrderTabsComponentProps) {
  // Props
  const { route } = props;

  // Hooks
  const { t } = useTranslation();
  const { appTheme } = useApptheme();
  const router = useRouter();
  const tabBarHeight = useBottomTabBarHeight();
  const { loading, activeOrders, refetch, currentTab, setCurrentTab } =
    useOrders();
  useKeepAwake();

  // Ref
  const bottomSheetModalRef = useRef<BottomSheetModal>(null);

  // States
  const [refreshing, setRefreshing] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<IOrder | null>(null);
  const [showDetails, setShowDetails] = useState<Record<string, boolean>>({});

  const safeActiveOrders = useMemo(() => activeOrders ?? [], [activeOrders]);

  const deliveryCount = useMemo(
    () => safeActiveOrders.filter((order) => !order?.isPickedUp).length,
    [safeActiveOrders],
  );

  const pickupCount = useMemo(
    () => safeActiveOrders.filter((order) => Boolean(order?.isPickedUp)).length,
    [safeActiveOrders],
  );

  const orders = useMemo(
    () =>
      safeActiveOrders.filter((order) =>
        currentTab === ORDER_DISPATCH_TYPE[0]
          ? !order?.isPickedUp
          : Boolean(order?.isPickedUp),
      ),
    [safeActiveOrders, currentTab],
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const handlePresentModalPress = useCallback((order: IOrder) => {
    setSelectedOrder(order);
    bottomSheetModalRef.current?.present();
  }, []);

  const handleDismissModal = useCallback(() => {
    setSelectedOrder(null);
    bottomSheetModalRef.current?.dismiss();
  }, []);

  const handleOrderAccepted = useCallback(() => {
    setSelectedOrder(null);
    bottomSheetModalRef.current?.dismiss();
    router.replace(ROUTES.processingOrders);
  }, [router]);

  const toggleShowDetails = useCallback((itemId: string) => {
    setShowDetails((prev) => ({ ...prev, [itemId]: !prev[itemId] }));
  }, []);

  const renderOrderItem = useCallback(
    ({ item }: { item: IOrder }) => (
      <Order
        tab={route.key as ORDER_TYPE}
        order={item}
        handlePresentModalPress={handlePresentModalPress}
        showDetails={showDetails}
        onToggleDetails={toggleShowDetails}
      />
    ),
    [handlePresentModalPress, route.key, showDetails, toggleShowDetails],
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

  const renderHandleComponent = useCallback(
    () => (
      <View
        style={[
          style.sheetHandle,
          {
            backgroundColor: appTheme.themeBackground,
            borderTopColor: appTheme.borderLineColor,
          },
        ]}
      >
        <Ionicons color={appTheme.fontMainColor} name="remove" size={30} />
      </View>
    ),
    [
      appTheme.borderLineColor,
      appTheme.fontMainColor,
      appTheme.themeBackground,
    ],
  );

  return (
    <GestureHandlerRootView style={style.gestureContainer}>
      <BottomSheetModalProvider>
        <View
          className="pt-14 flex-1 items-center"
          style={[
            style.container,
            { backgroundColor: appTheme.themeBackground },
          ]}
        >
          <CustomTab
            options={ORDER_DISPATCH_TYPE}
            deliveryCount={deliveryCount}
            pickupCount={pickupCount}
            selectedTab={currentTab}
            setSelectedTab={setCurrentTab}
          />

          <View className="flex-1 w-full">
            {loading && orders.length < 1 ? (
              <View className="flex-1">
                <SpinnerComponent />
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
                initialNumToRender={20}
                maxToRenderPerBatch={20}
                windowSize={5}
                renderItem={renderOrderItem}
                ListEmptyComponent={renderEmptyState}
              />
            )}
          </View>
        </View>

        <BottomSheetModal
          ref={bottomSheetModalRef}
          backgroundStyle={{ backgroundColor: appTheme.themeBackground }}
          style={{ backgroundColor: appTheme.themeBackground }}
          onDismiss={() => setSelectedOrder(null)}
          handleComponent={renderHandleComponent}
        >
          <BottomSheetView
            style={[
              style.contentContainer,
              { backgroundColor: appTheme.themeBackground },
            ]}
          >
            {selectedOrder?._id ? (
              <SetTimeScreenAndAcceptOrder
                id={selectedOrder._id}
                orderId={selectedOrder.orderId ?? ""}
                handleDismissModal={handleDismissModal}
                onOrderAccepted={handleOrderAccepted}
              />
            ) : null}
          </BottomSheetView>
        </BottomSheetModal>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

export default HomeNewOrdersMain;

const style = StyleSheet.create({
  container: { flex: 1 },
  gestureContainer: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
    alignItems: "center",
    paddingBottom: 30,
  },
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
  sheetHandle: {
    alignItems: "center",
    justifyContent: "center",
    borderTopWidth: 1,
  },
});
