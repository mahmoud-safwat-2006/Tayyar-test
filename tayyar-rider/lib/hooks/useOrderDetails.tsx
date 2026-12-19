import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useContext, useEffect, useLayoutEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { I18nManager, TouchableOpacity } from "react-native";

import getEnvVars from "@/environment";
import { useLocationContext } from "../context/global/location.context";
import { useApptheme } from "../context/global/theme.context";
import UserContext from "../context/global/user.context";

const toCoord = (value: unknown): number => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
};

const getSingleParam = (value?: string | string[]): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const useOrderDetail = () => {
  const { t } = useTranslation();
  const { appTheme } = useApptheme();
  const navigation = useNavigation();
  const router = useRouter();
  const params = useLocalSearchParams<{
    itemId?: string | string[];
    tab?: string | string[];
  }>();

  const tab = getSingleParam(params?.tab) ?? "";
  const orderID = getSingleParam(params?.itemId);

  const { assignedOrders, loadingAssigned } = useContext(UserContext);
  const [order, setOrder] = useState(() =>
    assignedOrders?.find((o) => o._id === orderID)
  );
  const { GOOGLE_MAPS_KEY } = getEnvVars();
  const { location } = useLocationContext();

  const [distance, setDistance] = useState<number | null>(null);
  const [duration, setDuration] = useState<number | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => null,
      headerTitle: "",
      headerLeft: () => (
        <TouchableOpacity
          onPress={() => router.replace("/(tabs)/home/orders")}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons
            name={I18nManager.isRTL ? "chevron-forward" : "chevron-back"}
            size={24}
            color={appTheme.fontMainColor}
          />
        </TouchableOpacity>
      ),
    });
  }, [navigation, router, appTheme]);

  useEffect(() => {
    if (!loadingAssigned) {
      setOrder(assignedOrders?.find((o) => o._id === orderID));
    }
  }, [loadingAssigned, assignedOrders, orderID]);

  const deliveryAddressPin = {
    label: t("Delivery Address"),
    location: {
      latitude: toCoord(order?.deliveryAddress?.location?.coordinates?.[1]),
      longitude: toCoord(order?.deliveryAddress?.location?.coordinates?.[0]),
    },
  };

  const restaurantAddressPin = {
    label: t("Restaurant Address"),
    location: {
      latitude: toCoord(order?.restaurant?.location?.coordinates?.[1]),
      longitude: toCoord(order?.restaurant?.location?.coordinates?.[0]),
    },
  };

  const locationPin = {
    label: t("Current Location"),
    location: {
      latitude: toCoord(location?.latitude),
      longitude: toCoord(location?.longitude),
    },
  };

  return {
    locationPin,
    restaurantAddressPin,
    deliveryAddressPin,
    GOOGLE_MAPS_KEY,
    distance,
    setDistance,
    duration,
    setDuration,
    loadingAssigned,
    navigation,
    orderID,
    order,
    tab,
  };
};

export default useOrderDetail;