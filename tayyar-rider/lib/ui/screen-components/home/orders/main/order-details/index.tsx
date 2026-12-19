import Icons from "@expo/vector-icons/MaterialIcons";
import BottomSheet, { BottomSheetScrollView, BottomSheetView } from "@gorhom/bottom-sheet";
import { useRouter } from "expo-router";
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Animated,
  Image,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import MapView, { LatLng, MapStyleElement, Marker, PROVIDER_DEFAULT } from "react-native-maps";
import MapViewDirections from "react-native-maps-directions";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RIDER_ORDERS, SINGLE_VENDOR_RIDER_ORDERS } from "@/lib/apollo/queries";
import { IMAGES } from "@/lib/assets/images";
import { useChatNotifications, useUnreadChat } from "@/lib/context/global/chat-notification.context";
import { ConfigurationContext } from "@/lib/context/global/configuration.context";
import { useRiderMode } from "@/lib/context/global/rider-mode.context";
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import useDetails from "@/lib/hooks/useDetail";
import useOrderDetail from "@/lib/hooks/useOrderDetails";
import { RIDER_SERVER_MODES } from "@/lib/mode/rider-mode";
import ItemDetails from "@/lib/ui/screen-components/home/orders/main/item-details";
import AccordionItem from "@/lib/ui/useable-components/accordian";
import SpinnerComponent from "@/lib/ui/useable-components/spinner";
import { ChatIcon, HomeIcon } from "@/lib/ui/useable-components/svg";
import WelldoneComponent from "@/lib/ui/useable-components/well-done";
import { CustomMapStyles } from "@/lib/utils/constants/map";
import { map_styles } from "@/lib/utils/constants/order-details";
import { linkToMapsApp } from "@/lib/utils/methods";
import { canDeliverOrderForMode, canPickupOrderForMode, isNewOrderForMode } from "@/lib/utils/order-state";

const MAX_ROUTE_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 500;
const MAP_EDGE_PADDING = { top: 72, right: 48, bottom: 112, left: 48 };
const MANSOURA_COORDINATES: LatLng = { latitude: 31.0409, longitude: 31.3785 };

const isValidCoordinate = (coord?: Partial<LatLng> | null): coord is LatLng =>
  Boolean(
    coord &&
      typeof coord.latitude === "number" &&
      typeof coord.longitude === "number" &&
      Number.isFinite(coord.latitude) &&
      Number.isFinite(coord.longitude) &&
      Math.abs(coord.latitude) <= 90 &&
      Math.abs(coord.longitude) <= 180,
  );

const formatCoord = (coord: LatLng) => `${coord.latitude},${coord.longitude}`;

const buildMapsUrl = (
  rider: string | null,
  store: string | null,
  customer: string | null,
  toCustomer: boolean,
): string | null => {
  const target = toCustomer ? customer : store;
  if (!target) return null;
  if (Platform.OS === "ios") {
    return rider ? `maps://app?saddr=${rider}&daddr=${target}` : `maps://app?daddr=${target}`;
  }
  if (rider && store && customer && !toCustomer) {
    return `https://www.google.com/maps/dir/?api=1&origin=${rider}&destination=${customer}&waypoints=${store}`;
  }
  return rider
    ? `https://www.google.com/maps/dir/?api=1&origin=${rider}&destination=${target}`
    : `https://www.google.com/maps/dir/?api=1&destination=${target}`;
};

export default function OrderDetailScreen() {
  const { height } = useWindowDimensions();
  const bottomSheetRef = useRef<BottomSheet>(null);
  const mapRef = useRef<MapView>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);
  const lastMarkerLocation = useRef<LatLng | null>(null);

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const configuration = useContext(ConfigurationContext);
  const currencySymbol = configuration?.currencySymbol?.trim() || "EGP";

  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { mode } = useRiderMode();
  const riderOrdersQuery =
    mode === RIDER_SERVER_MODES.SINGLE ? SINGLE_VENDOR_RIDER_ORDERS : RIDER_ORDERS;

  const {
    restaurantAddressPin,
    deliveryAddressPin,
    GOOGLE_MAPS_KEY,
    setDistance,
    setDuration,
    order,
    tab,
    locationPin,
  } = useOrderDetail();

  const { userId } = useUserContext();
  const { markChatRead } = useChatNotifications();
  const unreadChat = useUnreadChat(order?._id ?? "");
  const { mutateAssignOrder, mutateOrderStatus, loadingAssignOrder, loadingOrderStatus } =
    useDetails(order);

  const customMapStyles = useMemo<MapStyleElement[]>(() => CustomMapStyles(appTheme), [appTheme]);
  const [orderId, setOrderId] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  const isEnRouteToCustomer = Boolean(
    order &&
      (canDeliverOrderForMode(order, mode) || ["PICKED", "DELIVERED"].includes(order.orderStatus ?? "")),
  );
  const isEnRouteToStore = Boolean(
    order &&
      !isEnRouteToCustomer &&
      (canPickupOrderForMode(order, mode) || ["ACCEPTED", "ASSIGNED"].includes(order.orderStatus ?? "")),
  );

  const activeRouteCoordinates = useMemo<LatLng[]>(() => {
    const dest = isEnRouteToCustomer ? deliveryAddressPin?.location : restaurantAddressPin?.location;
    return [locationPin?.location, dest].filter(isValidCoordinate);
  }, [deliveryAddressPin?.location, isEnRouteToCustomer, locationPin?.location, restaurantAddressPin?.location]);

  const fitMapToCoordinates = useCallback((coords: LatLng[], animated = true) => {
    const valid = coords.filter(isValidCoordinate);
    if (valid.length >= 2) {
      mapRef.current?.fitToCoordinates(valid, { edgePadding: MAP_EDGE_PADDING, animated });
    }
  }, []);

  const initialCoords = isValidCoordinate(locationPin?.location)
    ? locationPin.location
    : MANSOURA_COORDINATES;
  const latitude = useRef(new Animated.Value(initialCoords.latitude)).current;
  const longitude = useRef(new Animated.Value(initialCoords.longitude)).current;

  const moveMarker = useCallback(
    (next: LatLng) => {
      if (!isValidCoordinate(next)) return;
      Animated.parallel([
        Animated.timing(latitude, { toValue: next.latitude, duration: 2000, useNativeDriver: false }),
        Animated.timing(longitude, { toValue: next.longitude, duration: 2000, useNativeDriver: false }),
      ]).start();
    },
    [latitude, longitude],
  );

  const clearRouteRetry = useCallback(() => {
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  const resetRouteRetry = useCallback(() => {
    clearRouteRetry();
    retryCountRef.current = 0;
    setRetryCount(0);
  }, [clearRouteRetry]);

  const scheduleRouteRetry = useCallback(() => {
    if (retryCountRef.current >= MAX_ROUTE_RETRIES || retryTimeoutRef.current) return;
    const nextAttempt = retryCountRef.current + 1;
    retryTimeoutRef.current = setTimeout(() => {
      retryTimeoutRef.current = null;
      retryCountRef.current = nextAttempt;
      setRetryCount(nextAttempt);
    }, RETRY_BASE_DELAY_MS * nextAttempt);
  }, []);

  const handleRouteReady = useCallback(
    (result: { distance?: number; duration?: number; coordinates?: LatLng[] }) => {
      if (result?.distance) {
        setDistance(result.distance);
        setDuration(result.duration ?? null);
      }
      if (result.coordinates?.length) fitMapToCoordinates(result.coordinates);
      resetRouteRetry();
    },
    [fitMapToCoordinates, resetRouteRetry, setDistance, setDuration],
  );

  const handleRouteError = useCallback(
    (label: string, routeError: unknown) => {
      if (__DEV__) console.warn(`${label} route error:`, routeError);
      if (String(routeError).includes("NOT_FOUND")) {
        scheduleRouteRetry();
      } else {
        clearRouteRetry();
      }
    },
    [scheduleRouteRetry, clearRouteRetry],
  );

  const openMaps = useCallback(() => {
    try {
      const hasRider = isValidCoordinate(locationPin?.location);
      const hasStore = isValidCoordinate(restaurantAddressPin?.location);
      const hasCustomer = isValidCoordinate(deliveryAddressPin?.location);

      if (!isEnRouteToCustomer && !hasStore) {
        Alert.alert(t("Navigation Error"), t("Restaurant location is unavailable."));
        return;
      }
      if (isEnRouteToCustomer && !hasCustomer) {
        Alert.alert(t("Navigation Error"), t("Delivery location is unavailable."));
        return;
      }

      const mapsUrl = buildMapsUrl(
        hasRider ? formatCoord(locationPin.location) : null,
        hasStore ? formatCoord(restaurantAddressPin.location) : null,
        hasCustomer ? formatCoord(deliveryAddressPin.location) : null,
        isEnRouteToCustomer,
      );
      if (!mapsUrl) return;

      void Linking.openURL(mapsUrl).catch(() => {
        Alert.alert(t("Navigation Error"), t("Could not open maps application"));
      });
    } catch (error) {
      if (__DEV__) console.warn("Error opening maps:", error);
      Alert.alert(t("Navigation Error"), t("An error occurred when trying to open maps"));
    }
  }, [deliveryAddressPin?.location, isEnRouteToCustomer, locationPin?.location, restaurantAddressPin?.location, t]);

  useEffect(() => {
    return () => {
      clearRouteRetry();
      latitude.stopAnimation();
      longitude.stopAnimation();
    };
  }, [clearRouteRetry, latitude, longitude]);

  useEffect(() => {
    if (!isValidCoordinate(locationPin?.location)) return;
    const next = { latitude: locationPin.location.latitude, longitude: locationPin.location.longitude };
    const prev = lastMarkerLocation.current;
    if (!prev) {
      latitude.setValue(next.latitude);
      longitude.setValue(next.longitude);
    } else if (prev.latitude !== next.latitude || prev.longitude !== next.longitude) {
      moveMarker(next);
    }
    lastMarkerLocation.current = next;
  }, [latitude, locationPin?.location, longitude, moveMarker]);

  useEffect(() => {
    fitMapToCoordinates(activeRouteCoordinates);
  }, [activeRouteCoordinates, fitMapToCoordinates]);

  if (!order) return null;

  const hasValidRiderLocation = isValidCoordinate(locationPin?.location);
  const hasValidRestaurantLocation = isValidCoordinate(restaurantAddressPin?.location);
  const hasValidDeliveryLocation = isValidCoordinate(deliveryAddressPin?.location);
  const canRenderMap = hasValidRiderLocation || hasValidRestaurantLocation || hasValidDeliveryLocation;

  const fallbackRegion: LatLng =
    (hasValidRiderLocation && locationPin.location) ||
    (hasValidRestaurantLocation && restaurantAddressPin.location) ||
    (hasValidDeliveryLocation && deliveryAddressPin.location) ||
    MANSOURA_COORDINATES;

  const activeRoute =
    Boolean(GOOGLE_MAPS_KEY) &&
    (isEnRouteToStore && hasValidRiderLocation && hasValidRestaurantLocation
      ? { key: `store-route-${retryCount}`, origin: locationPin.location, destination: restaurantAddressPin.location, label: "Detailed" }
      : isEnRouteToCustomer && hasValidRiderLocation && hasValidDeliveryLocation
        ? { key: `delivery-route-${retryCount}`, origin: locationPin.location, destination: deliveryAddressPin.location, label: "Delivery" }
        : !isEnRouteToStore && !isEnRouteToCustomer && hasValidRestaurantLocation && hasValidDeliveryLocation
          ? { key: `default-route-${retryCount}`, origin: restaurantAddressPin.location, destination: deliveryAddressPin.location, label: "Default" }
          : null);

  const handleMarkDelivered = () => {
    const isUnpaid = order?.paymentStatus !== "PAID";
    const amountNote = isUnpaid
      ? `\n\n${t("Confirm you have collected")} ${currencySymbol} ${order?.orderAmount ?? 0}.`
      : "";
    Alert.alert(t("Mark as Delivered?"), `${t("This completes the order and cannot be undone.")}${amountNote}`, [
      { text: t("Cancel"), style: "cancel" },
      {
        text: t("Mark as Delivered"),
        onPress: () => {
          void mutateOrderStatus({
            variables: { id: order?._id, status: "DELIVERED" },
            onCompleted: () => setOrderId(order?.orderId ?? ""),
          });
        },
      },
    ]);
  };

  const handleAssignOrder = () => {
    const refetchQueries =
      mode === RIDER_SERVER_MODES.SINGLE
        ? [{ query: riderOrdersQuery, variables: { limit: 50, offset: 0 } }]
        : userId
          ? [{ query: riderOrdersQuery, variables: { userId } }]
          : [];
    void mutateAssignOrder({ variables: { id: order?._id }, refetchQueries });
  };

  return (
    <>
      <GestureHandlerRootView className="flex-1" style={{ backgroundColor: appTheme.themeBackground, height: "100%" }}>
        <View style={{ height: height * 0.5, backgroundColor: "transparent" }}>
          <View
            style={[
              styles.mapsFloatingBtn,
              { backgroundColor: appTheme.mapControlBackground, borderColor: appTheme.borderLineColor, shadowColor: appTheme.black },
            ]}
          >
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("Open in Maps")} className="h-12 w-12 items-center justify-center" onPress={openMaps}>
              <Icons name="navigation" size={26} color={appTheme.fontMainColor} />
            </TouchableOpacity>
          </View>

          {canRenderMap ? (
            <MapView
              ref={mapRef}
              style={{ width: "100%", height: "100%", backgroundColor: appTheme.themeBackground }}
              customMapStyle={customMapStyles}
              showsUserLocation
              showsCompass
              showsMyLocationButton
              zoomEnabled
              zoomControlEnabled
              rotateEnabled={false}
              mapPadding={{ top: 64, right: 16, bottom: 96, left: 16 }}
              onMapReady={() => fitMapToCoordinates(activeRouteCoordinates, false)}
              initialRegion={{ latitude: fallbackRegion.latitude, longitude: fallbackRegion.longitude, latitudeDelta: 0.0922, longitudeDelta: 0.0421 }}
              provider={PROVIDER_DEFAULT}
            >
              {hasValidDeliveryLocation && (
                <Marker coordinate={deliveryAddressPin.location} title={t("Delivery Address")} onPress={() => void linkToMapsApp(deliveryAddressPin.location, deliveryAddressPin.label)}>
                  <Image source={require("@/lib/assets/home_icon.png")} style={styles.markerIcon} />
                </Marker>
              )}
              {hasValidRestaurantLocation && (
                <Marker coordinate={restaurantAddressPin.location} title={t("Restaurant")} onPress={() => void linkToMapsApp(restaurantAddressPin.location, restaurantAddressPin.label)}>
                  <Image source={require("@/lib/assets/rest_icon.png")} style={styles.markerIcon} />
                </Marker>
              )}
              {hasValidRiderLocation && (
                <Marker.Animated coordinate={{ latitude, longitude }} title={t("This is rider's location")} onPress={() => void linkToMapsApp(locationPin.location, locationPin.label)}>
                  <Image source={require("@/lib/assets/rider_icon.png")} style={styles.markerIcon} />
                </Marker.Animated>
              )}
              {activeRoute && (
                <MapViewDirections
                  key={activeRoute.key}
                  origin={activeRoute.origin}
                  destination={activeRoute.destination}
                  apikey={GOOGLE_MAPS_KEY ?? ""}
                  strokeWidth={5}
                  strokeColor={appTheme.mapRoute}
                  precision="low"
                  resetOnChange={false}
                  optimizeWaypoints
                  onReady={handleRouteReady}
                  onError={(err) => handleRouteError(activeRoute.label, err)}
                />
              )}
            </MapView>
          ) : (
            <View className="flex-1 justify-center items-center gap-y-3 px-6">
              <Text className="text-2xl font-semibold text-center" style={{ color: appTheme.fontMainColor }}>{t("Map not loaded.")}</Text>
              <Text className="text-base text-center" style={{ color: appTheme.fontSecondColor }}>{t("Location data is unavailable.")}</Text>
            </View>
          )}
        </View>

        <BottomSheet
          ref={bottomSheetRef}
          index={0}
          snapPoints={["50%"]}
          backgroundStyle={[map_styles.backgroundStyle, { backgroundColor: appTheme.themeBackground }]}
          animateOnMount
          handleIndicatorStyle={{ backgroundColor: "transparent" }}
          enableDynamicSizing
          enableOverDrag={false}
          maxDynamicContentSize={height * 0.8}
        >
          <BottomSheetView className="flex-1 border p-1.5 rounded-lg" style={{ backgroundColor: appTheme.themeBackground, borderColor: appTheme.borderLineColor }}>
            <BottomSheetScrollView className="p-2" showsVerticalScrollIndicator={false} style={{ backgroundColor: appTheme.themeBackground }}>
              <View className="flex-row justify-between mb-4">
                <Text className="font-bold" style={{ color: appTheme.fontSecondColor }}>{t("Order ID")}</Text>
                <Text style={{ color: appTheme.fontMainColor }}>#{order?.orderId ?? "-"}</Text>
              </View>

              <View className="flex-1 flex-row justify-start items-center gap-x-4 mb-4">
                <Image source={order?.restaurant?.image ? { uri: order.restaurant.image } : IMAGES.icon} style={{ width: 32, height: 30, borderRadius: 8 }} />
                {Boolean(order?.restaurant?.name) && (
                  <Text className="font-[Inter] text-lg font-bold leading-7" style={{ color: appTheme.fontMainColor }}>{order.restaurant?.name}</Text>
                )}
              </View>

              <View className="w-[90%] flex-row items-center gap-x-2 mb-4">
                <HomeIcon width={30} height={30} color={appTheme.fontMainColor} />
                <View className="flex-1">
                  <Text className="font-[Inter] text-base font-semibold leading-6" style={{ color: appTheme.fontSecondColor }}>{t("Pickup Address")}</Text>
                  <Text className="font-[Inter] text-base font-bold leading-6" style={{ color: appTheme.fontMainColor }}>{order?.restaurant?.address ?? "-"}</Text>
                </View>
              </View>

              <View className="flex-1 flex-row justify-between items-center mb-4">
                <Text className="font-[Inter] text-[16px] font-[500]" style={{ color: appTheme.fontSecondColor }}>{t("Payment Method")}</Text>
                <Text className="font-[Inter] text-base font-semibold" style={{ color: appTheme.fontMainColor }}>{order?.paymentMethod ?? "-"}</Text>
              </View>

              <View className="w-full flex-row justify-between items-center">
                <Text className="font-[Inter] text-[16px] font-[500]" style={{ color: appTheme.fontSecondColor }}>{t("Order Amount")}</Text>
                <Text className="font-[Inter] font-semibold" style={{ color: appTheme.fontMainColor }}>
                  {currencySymbol} {order?.orderAmount ?? 0} {order?.paymentStatus === "PAID" ? t("Paid") : t("(Not paid yet)")}
                </Text>
              </View>

              <View className="w-full h-[1px] my-4" style={{ backgroundColor: appTheme.horizontalLine }} />

              <AccordionItem title={t("Order Details")}>
                <ItemDetails orderData={order} tab={tab} />
              </AccordionItem>

              {tab === "processing" && (
                <TouchableOpacity
                  className="h-14 rounded-3xl py-3 w-full mt-4"
                  style={{ backgroundColor: appTheme.themeBackground, borderWidth: 1, borderColor: appTheme.borderLineColor }}
                  onPress={() => {
                    if (order?._id) markChatRead(order._id);
                    router.push({ pathname: "/chat", params: { phoneNumber: order?.user?.phone ?? "", orderId: order?.orderId ?? "", id: order?._id ?? "" } });
                  }}
                >
                  <View className="flex-row items-center justify-center gap-x-3">
                    <View>
                      <ChatIcon width={24} height={24} color={appTheme.fontMainColor} />
                      {Boolean(unreadChat?.count) && (
                        <View style={[styles.unreadBadge, { backgroundColor: appTheme.orderUncomplete }]}>
                          <Text style={styles.unreadBadgeText}>{(unreadChat?.count ?? 0) > 99 ? "99+" : unreadChat?.count}</Text>
                        </View>
                      )}
                    </View>
                    <Text className="text-center text-lg font-medium" style={{ color: appTheme.fontMainColor }}>{t("Chat")}</Text>
                  </View>
                </TouchableOpacity>
              )}

              {tab === "processing" && canPickupOrderForMode(order, mode) && (
                <TouchableOpacity
                  className="h-14 rounded-3xl py-3 w-full mt-4 mb-10 items-center justify-center"
                  style={{ backgroundColor: appTheme.primary }}
                  disabled={loadingOrderStatus}
                  onPress={() => void mutateOrderStatus({ variables: { id: order?._id, status: "PICKED" } })}
                >
                  {loadingOrderStatus ? <SpinnerComponent color={appTheme.black} /> : <Text className="text-center text-lg font-medium" style={{ color: appTheme.black }}>{t("Pick up")}</Text>}
                </TouchableOpacity>
              )}

              {tab === "processing" && canDeliverOrderForMode(order, mode) && (
                <TouchableOpacity
                  className="h-14 rounded-3xl py-3 w-full mt-4 mb-10 items-center justify-center"
                  style={{ backgroundColor: appTheme.primary }}
                  disabled={loadingOrderStatus}
                  onPress={handleMarkDelivered}
                >
                  {loadingOrderStatus ? <SpinnerComponent color={appTheme.black} /> : <Text className="text-center text-lg font-medium" style={{ color: appTheme.black }}>{t("Mark as Delivered")}</Text>}
                </TouchableOpacity>
              )}

              {tab === "new_orders" && isNewOrderForMode(order, mode) && (
                <View style={{ paddingBottom: Platform.OS === "ios" ? insets.bottom : insets.bottom + 10 }}>
                  <TouchableOpacity
                    className="w-[55%] mx-auto h-14 rounded-3xl py-3 items-center justify-center"
                    style={{ backgroundColor: appTheme.primary }}
                    disabled={loadingAssignOrder}
                    onPress={handleAssignOrder}
                  >
                    {loadingAssignOrder ? <SpinnerComponent color={appTheme.black} /> : <Text className="text-center text-lg font-medium" style={{ color: appTheme.black }}>{t("Assign me")}</Text>}
                  </TouchableOpacity>
                </View>
              )}
            </BottomSheetScrollView>
          </BottomSheetView>
        </BottomSheet>
      </GestureHandlerRootView>

      <WelldoneComponent orderId={orderId} setOrderId={setOrderId} status="Delivered" />
    </>
  );
}

const styles = StyleSheet.create({
  mapsFloatingBtn: {
    alignItems: "center",
    justifyContent: "center",
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    position: "absolute",
    top: 16,
    end: 12,
    zIndex: 1,
    elevation: 3,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  markerIcon: { height: 35, width: 32 },
  unreadBadge: {
    position: "absolute",
    top: -8,
    end: -12,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadBadgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
});