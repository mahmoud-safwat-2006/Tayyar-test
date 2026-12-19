import { useContext, useMemo, useState } from "react";
// Context
import RestaurantProvider from "@/lib/context/global/restaurant";
// Interface
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { ORDER_DISPATCH_TYPE } from "../utils/constants";

export default function useOrders() {
  const [currentTab, setCurrentTab] = useState<string>(ORDER_DISPATCH_TYPE[0]);

  const {
    loading,
    error,
    data,
    refetch,
    networkStatus,
    loadMoreOrders,
    hasMoreOrders,
  } = useContext(RestaurantProvider.Context);

  const restaurantOrders = useMemo(
    () => data?.restaurantOrders ?? [],
    [data?.restaurantOrders],
  );

  const activeOrders = useMemo(
    () =>
      restaurantOrders.filter(
        (order: IOrder) => Boolean(order) && order.orderStatus === "PENDING",
      ),
    [restaurantOrders],
  );

  const processingOrders = useMemo(
    () =>
      restaurantOrders.filter(
        (order: IOrder) =>
          Boolean(order) &&
          ["ACCEPTED", "ASSIGNED", "PICKED"].includes(order.orderStatus ?? ""),
      ),
    [restaurantOrders],
  );

  const deliveredOrders = useMemo(
    () =>
      restaurantOrders.filter(
        (order: IOrder) => Boolean(order) && order.orderStatus === "DELIVERED",
      ),
    [restaurantOrders],
  );

  const hasNewOrders = useMemo(
    () => activeOrders.some((order: IOrder) => Boolean(order?.isRinged)),
    [activeOrders],
  );

  const ringedOrderIds = useMemo(
    () =>
      activeOrders
        .filter((order: IOrder) => Boolean(order?.isRinged))
        .map((order: IOrder) => order?._id)
        .filter((id): id is string => Boolean(id))
        .sort()
        .join(","),
    [activeOrders],
  );

  return {
    loading,
    error,
    data,
    refetch,
    networkStatus,
    loadMoreOrders,
    hasMoreOrders,
    hasNewOrders,
    ringedOrderIds,
    activeOrders,
    processingOrders,
    deliveredOrders,
    currentTab,
    setCurrentTab,
  };
}
