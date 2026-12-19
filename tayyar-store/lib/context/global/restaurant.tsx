import {
  ApolloError,
  ApolloQueryResult,
  NetworkStatus,
  useQuery,
} from "@apollo/client";
import React, {
  Dispatch,
  SetStateAction,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { AppState } from "react-native";

// API
import {
  GET_ORDERS,
  GET_ORDERS_SINGLE_VENDOR,
} from "@/lib/apollo/queries/orders";
import { SUBSCRIBE_PLACE_ORDER } from "@/lib/apollo/subscriptions";
import { getStoreId } from "@/lib/services";
import { IRestaurantProviderProps } from "@/lib/utils/interfaces";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import { useStoreMode } from "@/lib/context/global/store-mode.context";

interface Printer {
  name?: string;
  url?: string;
  deviceName?: string;
  macAddress?: string;
}

interface RestaurantOrdersData {
  restaurantOrders: IOrder[];
}

interface IRestaurantContext {
  loading: boolean;
  error?: ApolloError;
  data?: RestaurantOrdersData;
  subscribeToMoreOrders: (force?: boolean) => Promise<void>;
  refetch: () => Promise<ApolloQueryResult<RestaurantOrdersData>>;
  loadMoreOrders: () => Promise<void>;
  hasMoreOrders: boolean;
  networkStatus: NetworkStatus;
  printer: Printer | null;
  setPrinter: Dispatch<SetStateAction<Printer | null>>;
  notificationToken: string | null;
}

const ORDERS_PAGE_SIZE = 50;

const Context = React.createContext<IRestaurantContext>(
  {} as IRestaurantContext,
);

const Provider = ({ children }: IRestaurantProviderProps) => {
  const [printer, setPrinter] = useState<Printer | null>(null);
  const [notificationToken, setNotificationToken] = useState<string | null>(
    null,
  );
  const unsubscribeRef = useRef<null | (() => void)>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const subscribedRestaurantRef = useRef<string | null>(null);
  const isLoadingMoreRef = useRef(false);
  const isMountedRef = useRef(true);
  const [hasMoreOrders, setHasMoreOrders] = useState(true);
  const { isSingleVendor, storeIdKey } = useStoreMode();

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setHasMoreOrders(true);
  }, [isSingleVendor, storeIdKey]);

  useEffect(() => {
    (async () => {
      try {
        const printerStr = await AsyncStorage.getItem("printer");
        if (printerStr && isMountedRef.current) {
          setPrinter(JSON.parse(printerStr) as Printer);
        }
      } catch {
        // Ignore invalid cached printer data.
      }
    })();
  }, []);

  // No pollInterval: new orders and status changes arrive instantly over the
  // subscription (subscribePlaceOrder + per-order subscriptionOrder). The
  // initial fetch loads the list; realtime keeps it current. Pull-to-refresh
  // still calls refetch() manually.
  const {
    loading,
    error,
    data,
    subscribeToMore,
    refetch,
    fetchMore,
    networkStatus,
  } = useQuery<RestaurantOrdersData>(
    isSingleVendor ? GET_ORDERS_SINGLE_VENDOR : GET_ORDERS,
    {
      fetchPolicy: "cache-and-network",
      variables: isSingleVendor
        ? { offset: 0, limit: ORDERS_PAGE_SIZE }
        : undefined,
    },
  );

  const loadMoreOrders = useCallback(async () => {
    if (
      !isSingleVendor ||
      loading ||
      !hasMoreOrders ||
      isLoadingMoreRef.current
    ) {
      return;
    }

    isLoadingMoreRef.current = true;
    const existing = data?.restaurantOrders ?? [];

    try {
      const { data: nextPage } = await fetchMore({
        variables: { offset: existing.length, limit: ORDERS_PAGE_SIZE },
        updateQuery: (previous, { fetchMoreResult }) => {
          const incoming = fetchMoreResult?.restaurantOrders ?? [];
          const byId = new Map(
            [...(previous.restaurantOrders ?? []), ...incoming]
              .filter((order): order is IOrder => Boolean(order?._id))
              .map((order) => [order._id, order]),
          );
          return { restaurantOrders: [...byId.values()] };
        },
      });
      if (isMountedRef.current) {
        setHasMoreOrders(
          (nextPage?.restaurantOrders?.length ?? 0) === ORDERS_PAGE_SIZE,
        );
      }
    } catch {
      // Errors are surfaced through Apollo query state or next manual refresh.
    } finally {
      isLoadingMoreRef.current = false;
    }
  }, [
    data?.restaurantOrders,
    fetchMore,
    hasMoreOrders,
    isSingleVendor,
    loading,
  ]);

  useEffect(() => {
    async function getToken() {
      try {
        const result = await SecureStore.getItemAsync("notification-token");
        if (!isMountedRef.current) return;
        if (!result) {
          setNotificationToken(null);
          return;
        }
        try {
          const parsed: unknown = JSON.parse(result);
          setNotificationToken(typeof parsed === "string" ? parsed : result);
        } catch {
          setNotificationToken(result);
        }
      } catch {
        if (isMountedRef.current) {
          setNotificationToken(null);
        }
      }
    }
    void getToken();
  }, []);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const cleanupSubscription = useCallback(() => {
    if (unsubscribeRef.current) {
      unsubscribeRef.current();
      unsubscribeRef.current = null;
    }
    subscribedRestaurantRef.current = null;
  }, []);

  const subscribeToMoreOrders = useCallback(
    async (force = false) => {
      try {
        const restaurant = await getStoreId(storeIdKey);
        if (!restaurant || !isMountedRef.current) {
          return;
        }

        if (
          !force &&
          unsubscribeRef.current &&
          subscribedRestaurantRef.current === restaurant
        ) {
          return;
        }

        clearRetryTimer();
        cleanupSubscription();

        unsubscribeRef.current = subscribeToMore<{
          subscribePlaceOrder: { origin: string; order: IOrder };
        }>({
          document: SUBSCRIBE_PLACE_ORDER,
          variables: { restaurant },
          updateQuery: (prev, { subscriptionData }) => {
            if (!subscriptionData.data) return prev;
            const restaurantOrders = prev?.restaurantOrders ?? [];
            const { origin, order } = subscriptionData.data.subscribePlaceOrder;
            if (!order?._id) return prev;

            if (origin === "new") {
              if (
                restaurantOrders.findIndex(
                  (o: IOrder) => o?._id === order._id,
                ) > -1
              ) {
                return prev;
              }
              return {
                restaurantOrders: [order, ...restaurantOrders],
              };
            } else if (origin === "update") {
              const orderIndex = restaurantOrders.findIndex(
                (o: IOrder) => o?._id === order._id,
              );
              // Not in the list yet (e.g. the initial "new" event was missed
              // during a socket reconnect) — add it so the store self-heals.
              if (orderIndex < 0) {
                return {
                  restaurantOrders: [order, ...restaurantOrders],
                };
              }
              const updatedOrders = [...restaurantOrders];
              updatedOrders[orderIndex] = {
                ...restaurantOrders[orderIndex],
                ...order,
              };
              return {
                restaurantOrders: updatedOrders,
              };
            }
            return prev;
          },
          onError: () => {
            cleanupSubscription();
            clearRetryTimer();
            if (!isMountedRef.current) return;
            retryTimerRef.current = setTimeout(() => {
              if (!isMountedRef.current) return;
              refetch().catch(() => {});
              void subscribeToMoreOrders(true);
            }, 1500);
          },
        });
        subscribedRestaurantRef.current = restaurant;
      } catch {
        cleanupSubscription();
      }
    },
    [
      cleanupSubscription,
      clearRetryTimer,
      refetch,
      storeIdKey,
      subscribeToMore,
    ],
  );

  useEffect(() => {
    void subscribeToMoreOrders();
    return () => {
      clearRetryTimer();
      cleanupSubscription();
    };
  }, [cleanupSubscription, clearRetryTimer, subscribeToMoreOrders]);

  useEffect(() => {
    let previousState = AppState.currentState;
    const appStateSubscription = AppState.addEventListener(
      "change",
      (nextState) => {
        const returnedToForeground =
          (previousState === "background" || previousState === "inactive") &&
          nextState === "active";
        previousState = nextState;

        if (!returnedToForeground) return;

        // Native apps can miss subscription events while suspended. Recreate
        // the subscription and reconcile with the server when the app resumes.
        void subscribeToMoreOrders(true);
        void refetch().catch(() => {});
      },
    );

    return () => appStateSubscription.remove();
  }, [refetch, subscribeToMoreOrders]);

  const value = useMemo<IRestaurantContext>(
    () => ({
      loading,
      loadMoreOrders,
      hasMoreOrders: isSingleVendor ? hasMoreOrders : false,
      error,
      data,
      subscribeToMoreOrders,
      refetch,
      networkStatus,
      printer,
      setPrinter,
      notificationToken,
    }),
    [
      data,
      error,
      hasMoreOrders,
      isSingleVendor,
      loading,
      loadMoreOrders,
      networkStatus,
      notificationToken,
      printer,
      refetch,
      subscribeToMoreOrders,
    ],
  );

  return <Context.Provider value={value}>{children}</Context.Provider>;
};

export const useRestaurantContext = () => useContext(Context);
export default { Context, Provider };
