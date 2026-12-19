import { QueryResult, useQuery } from "@apollo/client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

// Interface
import {
  IRiderProfileResponse,
  IUserContextProps,
  IUserProviderProps,
} from "@/lib/utils/interfaces";
import { IOrder } from "@/lib/utils/interfaces/order.interface";
import {
  IRiderEarnings,
  IRiderEarningsArray,
} from "@/lib/utils/interfaces/rider-earnings.interface";

// API
import {
  RIDER_ORDERS,
  RIDER_PROFILE,
  SINGLE_VENDOR_RIDER_ORDERS,
} from "@/lib/apollo/queries";
import {
  SINGLE_VENDOR_SUBSCRIPTION_ASSIGNED_RIDER,
  SINGLE_VENDOR_SUBSCRIPTION_ZONE_ORDERS,
  SUBSCRIPTION_ASSIGNED_RIDER,
  SUBSCRIPTION_ZONE_ORDERS,
} from "@/lib/apollo/subscriptions";
import { AuthContext } from "@/lib/context/global/auth.context";
import { useRiderMode } from "@/lib/context/global/rider-mode.context";
import { RIDER_SERVER_MODES } from "@/lib/mode/rider-mode";
import { asyncStorageEmitter } from "@/lib/services/async-storage";
import { getSecureItem } from "@/lib/services/secure-storage";
import { isNewOrderForMode } from "@/lib/utils/order-state";

const UserContext = createContext<IUserContextProps>({} as IUserContextProps);

// Stable reference for the "no orders" case so consumers don't see a new []
// (and re-render) on every provider render.
const EMPTY_ORDERS: IOrder[] = [];

export const UserProvider = ({ children }: IUserProviderProps) => {
  const { mode, riderIdKey } = useRiderMode();
  const { isAuthReady, logout, token } = useContext(AuthContext);
  const isSingleVendor = mode === RIDER_SERVER_MODES.SINGLE;
  const riderOrdersQuery = isSingleVendor
    ? SINGLE_VENDOR_RIDER_ORDERS
    : RIDER_ORDERS;
  const assignedRiderSubscription = isSingleVendor
    ? SINGLE_VENDOR_SUBSCRIPTION_ASSIGNED_RIDER
    : SUBSCRIPTION_ASSIGNED_RIDER;
  const zoneOrdersSubscription = isSingleVendor
    ? SINGLE_VENDOR_SUBSCRIPTION_ZONE_ORDERS
    : SUBSCRIPTION_ZONE_ORDERS;

  // States
  const [modalVisible, setModalVisible] = useState<
    IRiderEarnings & { bool: boolean }
  >({
    bool: false,
    _id: "",
    date: "",
    earningsArray: [] as IRiderEarningsArray[],
    totalEarningsSum: 0,
    totalTipsSum: 0,
    totalDeliveries: 0,
  });
  const [riderOrderEarnings, setRiderOrderEarnings] = useState<
    IRiderEarningsArray[]
  >([] as IRiderEarningsArray[]);
  const [userId, setUserId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [hasMoreAssigned, setHasMoreAssigned] = useState(true);

  const shouldSkipUserQueries = !isAuthReady || !token || !userId;

  const {
    loading: loadingProfile,
    error: errorProfile,
    data: dataProfile,
    refetch: refetchProfile,
  } = useQuery(RIDER_PROFILE, {
    fetchPolicy: "cache-and-network",
    nextFetchPolicy: "cache-first",
    skip: shouldSkipUserQueries,
    variables: {
      id: userId,
    },
  }) as QueryResult<IRiderProfileResponse | undefined, { id: string }>;

  const {
    loading: loadingAssigned,
    error: errorAssigned,
    data: dataAssigned,
    networkStatus: networkStatusAssigned,
    subscribeToMore,
    refetch: refetchAssigned,
    fetchMore: fetchMoreAssigned,
  } = useQuery(riderOrdersQuery, {
    // Orders change constantly (status updates, new assignments), so every
    // fetch/refetch/poll must hit the network rather than falling back to
    // cache-first, which could serve stale order lists.
    fetchPolicy: "cache-and-network",
    notifyOnNetworkStatusChange: true,
    pollInterval: isSingleVendor ? 0 : 30000,
    skip: shouldSkipUserQueries,
    variables: isSingleVendor ? { limit: 50, offset: 0 } : { userId },
  });

  const loadMoreAssigned = useCallback(async () => {
    if (
      !isSingleVendor ||
      loadingAssigned ||
      !hasMoreAssigned ||
      shouldSkipUserQueries
    ) {
      return;
    }

    try {
      const existing = dataAssigned?.riderOrders ?? [];
      const { data: nextPage } = await fetchMoreAssigned({
        variables: { limit: 50, offset: existing.length },
        updateQuery: (previous, { fetchMoreResult }) => {
          const prevOrders = previous?.riderOrders ?? [];
          const incoming = fetchMoreResult?.riderOrders ?? [];
          const byId = new Map(
            [...prevOrders, ...incoming]
              .filter((order: IOrder) => Boolean(order?._id))
              .map((order: IOrder) => [order._id, order]),
          );
          return { riderOrders: [...byId.values()] };
        },
      });
      setHasMoreAssigned((nextPage?.riderOrders?.length ?? 0) === 50);
    } catch (error) {
      if (__DEV__) {
        console.warn("Failed to load more assigned orders:", error);
      }
    }
  }, [
    dataAssigned?.riderOrders,
    fetchMoreAssigned,
    hasMoreAssigned,
    isSingleVendor,
    loadingAssigned,
    shouldSkipUserQueries,
  ]);

  const isRiderAvailable = Boolean(dataProfile?.rider?.available);

  useEffect(() => {
    setZoneId("");
    setHasMoreAssigned(true);
  }, [mode, riderIdKey, token]);

  useEffect(() => {
    if (!isAuthReady || !token || !userId || loadingProfile) return;

    const profileError = errorProfile?.message?.toLowerCase() ?? "";
    const riderNoLongerExists =
      profileError.includes("rider does not exist") ||
      profileError.includes("rider not found");
    const completedWithoutProfile = Boolean(dataProfile) && !dataProfile?.rider;

    if (riderNoLongerExists || completedWithoutProfile) {
      void logout();
    }
  }, [
    dataProfile,
    errorProfile,
    isAuthReady,
    loadingProfile,
    logout,
    token,
    userId,
  ]);

  // Persist the zone id once the profile loads so the subscription can still
  // resubscribe if dataProfile is momentarily undefined.
  useEffect(() => {
    const z = dataProfile?.rider?.zone?._id;
    if (z && z !== zoneId) setZoneId(z);
  }, [dataProfile, zoneId]);

  useEffect(() => {
    const riderId = dataProfile?.rider?._id ?? userId;
    const zoneIdValue = dataProfile?.rider?.zone?._id ?? zoneId;

    if (!isAuthReady || !token || !riderId || !zoneIdValue) return;

    const upsertOrder = (orders: IOrder[] = [], order?: IOrder): IOrder[] => {
      if (!order?._id) return orders;
      const index = orders.findIndex((o: IOrder) => o?._id === order._id);
      if (index < 0) return [order, ...orders];
      const next = [...orders];
      next[index] = order;
      return next;
    };

    const unsubAssignOrder = subscribeToMore({
      document: assignedRiderSubscription,
      variables: { riderId },
      onError: () => {
        void refetchAssigned();
      },
      updateQuery: (prev, { subscriptionData }) => {
        const payload = subscriptionData.data?.subscriptionAssignRider;
        if (!payload) return prev;
        const { origin, order } = payload;
        const prevOrders = prev?.riderOrders ?? [];

        if (origin === "new" || origin === "update") {
          return { riderOrders: upsertOrder(prevOrders, order) };
        }
        if (origin === "remove" && order?._id) {
          return {
            riderOrders: prevOrders.filter(
              (o: IOrder) => o?._id !== order._id,
            ),
          };
        }
        return prev;
      },
    });

    const unsubZoneOrder = isRiderAvailable
      ? subscribeToMore({
          document: zoneOrdersSubscription,
          variables: { zoneId: zoneIdValue },
          onError: () => {
            void refetchAssigned();
          },
          updateQuery: (prev, { subscriptionData }) => {
            const payload = subscriptionData.data?.subscriptionZoneOrders;
            if (!payload) return prev;
            const { origin, order } = payload;
            const prevOrders = prev?.riderOrders ?? [];

            if (origin === "new" || origin === "update") {
              return { riderOrders: upsertOrder(prevOrders, order) };
            }
            return prev;
          },
        })
      : null;

    return () => {
      try {
        unsubZoneOrder?.();
      } catch (err) {
        if (__DEV__) {
          console.warn("err in unsubZoneOrder", err);
        }
      }
      try {
        unsubAssignOrder();
      } catch (err) {
        if (__DEV__) {
          console.warn("err in unsubAssignOrder", err);
        }
      }
    };
  }, [
    assignedRiderSubscription,
    dataProfile,
    isAuthReady,
    isRiderAvailable,
    refetchAssigned,
    subscribeToMore,
    token,
    userId,
    zoneId,
    zoneOrdersSubscription,
  ]);

  const assignedOrders = useMemo<IOrder[]>(() => {
    if (errorAssigned) return EMPTY_ORDERS;
    const filtered = (dataAssigned?.riderOrders ?? EMPTY_ORDERS).filter(
      (order: IOrder) =>
        isRiderAvailable ||
        !isNewOrderForMode(order, mode) ||
        Boolean(order?.rider) ||
        Boolean(order?.isPickedUp),
    );
    return filtered.length ? filtered : EMPTY_ORDERS;
  }, [dataAssigned?.riderOrders, errorAssigned, isRiderAvailable, mode]);

  useEffect(() => {
    let isMounted = true;

    const handleRiderId = (data?: { value?: string }) => {
      if (isMounted) {
        setUserId(data?.value ?? "");
      }
    };

    asyncStorageEmitter.addListener(riderIdKey, handleRiderId);

    const hydrateUserId = async () => {
      try {
        const id = await getSecureItem(riderIdKey);
        if (isMounted) {
          setUserId(id ?? "");
        }
      } catch (error) {
        if (__DEV__) {
          console.warn("Failed to load rider id:", error);
        }
        if (isMounted) {
          setUserId("");
        }
      }
    };

    void hydrateUserId();

    return () => {
      isMounted = false;
      asyncStorageEmitter.removeListener(riderIdKey, handleRiderId);
    };
  }, [riderIdKey]);

  const contextValue = useMemo<IUserContextProps>(
    () => ({
      modalVisible,
      riderOrderEarnings,
      setModalVisible,
      setRiderOrderEarnings,
      userId,
      setUserId,
      loadingProfile,
      errorProfile,
      dataProfile: dataProfile?.rider ?? null,
      loadingAssigned,
      errorAssigned,
      assignedOrders,
      refetchAssigned,
      loadMoreAssigned,
      hasMoreAssigned,
      refetchProfile,
      networkStatusAssigned,
    }),
    [
      modalVisible,
      riderOrderEarnings,
      setModalVisible,
      setRiderOrderEarnings,
      userId,
      setUserId,
      loadingProfile,
      errorProfile,
      dataProfile,
      loadingAssigned,
      errorAssigned,
      assignedOrders,
      refetchAssigned,
      loadMoreAssigned,
      hasMoreAssigned,
      refetchProfile,
      networkStatusAssigned,
    ],
  );

  return (
    <UserContext.Provider value={contextValue}>{children}</UserContext.Provider>
  );
};

export const UserConsumer = UserContext.Consumer;
export const useUserContext = () => useContext(UserContext);
export default UserContext;