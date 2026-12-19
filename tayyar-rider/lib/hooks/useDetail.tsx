import {
  ApolloCache,
  FetchResult,
  ServerError,
  ServerParseError,
  useMutation,
  useQuery,
} from "@apollo/client";
import { useRouter } from "expo-router";
import { GraphQLFormattedError } from "graphql";
import { useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert } from "react-native";

import { parseTimestamp } from "@/lib/utils/methods/date-time";
import { GET_CONFIGURATION } from "../api/graphql/query/configuration";
import {
  ASSIGN_ORDER,
  UPDATE_ORDER_STATUS_RIDER,
} from "../apollo/mutations/order.mutation";
import { RIDER_EARNINGS_GRAPH } from "../apollo/queries/earnings.query";
import {
  RIDER_ORDERS,
  RIDER_PROFILE,
  SINGLE_VENDOR_RIDER_ORDERS,
} from "../apollo/queries/rider.query";
import { useRiderMode } from "../context/global/rider-mode.context";
import UserContext from "../context/global/user.context";
import { RIDER_SERVER_MODES } from "../mode/rider-mode";
import { FlashMessageComponent } from "../ui/useable-components";
import { IOrder } from "../utils/interfaces/order.interface";

interface RiderOrdersCacheData {
  riderOrders: IOrder[];
}

interface OrderMutationPayload {
  _id: string;
  orderStatus?: string;
  orderState?: string;
  isPickedUp?: boolean;
  rider?: IOrder["rider"];
}

interface DetailMutationResult {
  assignOrder?: OrderMutationPayload | null;
  updateOrderStatusRider?: OrderMutationPayload | null;
}

const useDetails = (orderData?: IOrder) => {
  const { t } = useTranslation();
  const router = useRouter();
  const { mode } = useRiderMode();
  const isSingleVendor = mode === RIDER_SERVER_MODES.SINGLE;
  const riderOrdersQuery = isSingleVendor
    ? SINGLE_VENDOR_RIDER_ORDERS
    : RIDER_ORDERS;
  const riderOrdersVariables = isSingleVendor
    ? { limit: 50, offset: 0 }
    : undefined;

  const { assignedOrders, loadingAssigned, userId } = useContext(UserContext);
  const [order, setOrder] = useState<IOrder | undefined>(orderData);

  useEffect(() => {
    if (!orderData) {
      setOrder(undefined);
      return;
    }

    if (!loadingAssigned && orderData._id) {
      setOrder(
        assignedOrders?.find((o) => o._id === orderData._id) ?? orderData,
      );
    } else {
      setOrder(orderData);
    }
  }, [assignedOrders, loadingAssigned, orderData]);

  const prepTimeValue = order?.preparationTime;

  const { preparationSeconds, currentSeconds } = useMemo(() => {
    const preparationDate = parseTimestamp(prepTimeValue);
    const now = new Date();
    const prepHours = preparationDate?.getHours() ?? 0;
    const prepMinutes = preparationDate?.getMinutes() ?? 0;
    const prepSecs = preparationDate?.getSeconds() ?? 0;

    return {
      preparationSeconds: prepHours * 3600 + prepMinutes * 60 + prepSecs,
      currentSeconds:
        now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds(),
    };
  }, [prepTimeValue]);

  const {
    data: dataConfig,
    loading: loadingConfig,
    error: errorConfig,
  } = useQuery(GET_CONFIGURATION);

  function onCompleted(result: DetailMutationResult) {
    if (result?.updateOrderStatusRider) {
      const nextStatus = result.updateOrderStatusRider.orderStatus ?? "";
      FlashMessageComponent({
        message: `${t("Order marked as")} ${nextStatus ? t(nextStatus) : ""}`.trim(),
      });
    }
    if (result?.assignOrder) {
      FlashMessageComponent({
        message: t("Order assigned"),
      });
      router.replace("/(tabs)/home/orders/processing");
    }
  }

  function onError({
    graphQLErrors,
    networkError,
  }: {
    graphQLErrors: ReadonlyArray<GraphQLFormattedError>;
    networkError: Error | ServerParseError | ServerError | null;
  }) {
    let message = t("Something went wrong");
    if (graphQLErrors?.length) {
      message = graphQLErrors.map((err) => err.message).join(", ");
    }
    if (networkError) {
      message = t(
        "Unable to connect. Please check your internet and try again.",
      );
      Alert.alert(t("Something went wrong"), message);
    } else {
      FlashMessageComponent({ message });
    }

    if (__DEV__) {
      console.warn("Order detail mutation error:", message);
    }
  }

  function update(
    cache: ApolloCache<unknown>,
    { data }: FetchResult<DetailMutationResult>,
  ) {
    const updatedOrder = data?.assignOrder ?? data?.updateOrderStatusRider;
    if (!updatedOrder?._id) return;

    try {
      const existingData = cache.readQuery<RiderOrdersCacheData>({
        query: riderOrdersQuery,
        ...(riderOrdersVariables ? { variables: riderOrdersVariables } : {}),
      });

      if (!existingData?.riderOrders) return;

      const nextOrders = existingData.riderOrders.map((cachedOrder) => {
        if (cachedOrder._id !== updatedOrder._id) {
          return cachedOrder;
        }
        return {
          ...cachedOrder,
          ...(updatedOrder.rider !== undefined
            ? { rider: updatedOrder.rider }
            : {}),
          ...(updatedOrder.orderStatus
            ? { orderStatus: updatedOrder.orderStatus }
            : {}),
          ...(updatedOrder.orderState
            ? { orderState: updatedOrder.orderState }
            : {}),
          ...(typeof updatedOrder.isPickedUp === "boolean"
            ? { isPickedUp: updatedOrder.isPickedUp }
            : {}),
        };
      });

      cache.writeQuery({
        query: riderOrdersQuery,
        ...(riderOrdersVariables ? { variables: riderOrdersVariables } : {}),
        data: { riderOrders: nextOrders },
      });
    } catch {
      // Cache entry may not exist yet for the active variables; ignore safely.
    }
  }

  const [mutateAssignOrder, { loading: loadingAssignOrder }] = useMutation<
    DetailMutationResult,
    { id: string }
  >(ASSIGN_ORDER, {
    refetchQueries: [
      {
        query: riderOrdersQuery,
        ...(riderOrdersVariables ? { variables: riderOrdersVariables } : {}),
      },
    ],
    onCompleted,
    onError,
    update,
  });

  const [mutateOrderStatus, { loading: loadingOrderStatus }] = useMutation<
    DetailMutationResult,
    { id: string; status: string }
  >(UPDATE_ORDER_STATUS_RIDER, {
    onCompleted,
    onError,
    update,
    refetchQueries: (mutationResult) =>
      mutationResult.data?.updateOrderStatusRider?.orderStatus ===
        "DELIVERED" && userId
        ? [
            { query: RIDER_PROFILE, variables: { id: userId } },
            { query: RIDER_EARNINGS_GRAPH, variables: { rideId: userId } },
          ]
        : [],
  });

  return {
    order,
    dataConfig,
    currentSeconds,
    preparationSeconds,
    loadingConfig,
    errorConfig,
    mutateAssignOrder,
    mutateOrderStatus,
    loadingAssignOrder,
    loadingOrderStatus,
  };
};

export default useDetails;