import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { requestForegroundPermissionsAsync } from "expo-location";
import { useQuery } from "@apollo/client";
// Interface
import {
  IStoreProfileResponse,
  IUserContextProps,
  IUserProviderProps,
} from "@/lib/utils/interfaces";

// API
import {
  STORE_PROFILE,
  STORE_PROFILE_SINGLE_VENDOR,
} from "@/lib/apollo/queries";
import {
  IStoreEarnings,
  IStoreEarningsArray,
} from "@/lib/utils/interfaces/rider-earnings.interface";

// Services
import { getStoreId, storageEmitter } from "@/lib/services";
import { useStoreMode } from "@/lib/context/global/store-mode.context";

const UserContext = createContext<IUserContextProps>({} as IUserContextProps);

export const UserProvider = ({ children }: IUserProviderProps) => {
  // States
  const [modalVisible, setModalVisible] = useState<
    IStoreEarnings & { bool: boolean }
  >({
    bool: false,
    _id: "",
    date: "",
    earningsArray: [] as IStoreEarningsArray[],
    totalEarningsSum: 0,
    totalDeliveries: 0,
    totalOrderAmount: 0,
  });
  const [userId, setUserId] = useState("");
  const [storeOrdersEarnings, setStoreOrderEarnings] = useState<
    IStoreEarningsArray[] | null
  >(null);
  const { isSingleVendor, storeIdKey } = useStoreMode();

  const {
    loading: loadingProfile,
    error: errorProfile,
    data: dataProfile,
    refetch: refetchProfile,
  } = useQuery<IStoreProfileResponse | undefined, { restaurantId: string }>(
    isSingleVendor ? STORE_PROFILE_SINGLE_VENDOR : STORE_PROFILE,
    {
      fetchPolicy: "cache-and-network",
      skip: !userId,
      variables: {
        restaurantId: userId,
      },
    },
  );

  useEffect(() => {
    let mounted = true;

    const listener = storageEmitter.addListener(
      storeIdKey,
      (data: { value: string | null }) => {
        if (mounted) {
          setUserId(data?.value ?? "");
        }
      },
    );

    const loadUserId = async () => {
      try {
        const id = await getStoreId(storeIdKey);
        if (mounted) {
          setUserId(id ?? "");
        }
      } catch {
        if (mounted) {
          setUserId("");
        }
      }
    };

    void loadUserId();

    return () => {
      mounted = false;
      if (listener) {
        listener.removeListener();
      }
    };
  }, [storeIdKey]);

  const normalizedProfile = useMemo(() => {
    const profile = dataProfile?.restaurant;
    if (!profile) return null;
    if (!isSingleVendor) return profile;

    const details = profile.bussinessDetails;
    return {
      ...profile,
      hasBusinessDetails: Boolean(
        details?.bankName ||
          details?.accountNumber ||
          details?.accountName ||
          details?.accountCode,
      ),
    };
  }, [dataProfile?.restaurant, isSingleVendor]);

  const value = useMemo<IUserContextProps>(
    () => ({
      modalVisible,
      setModalVisible,
      userId,
      loadingProfile,
      errorProfile,
      dataProfile: normalizedProfile,
      requestForegroundPermissionsAsync,
      setStoreOrderEarnings,
      storeOrdersEarnings,
      refetchProfile,
    }),
    [
      errorProfile,
      normalizedProfile,
      loadingProfile,
      modalVisible,
      refetchProfile,
      storeOrdersEarnings,
      userId,
    ],
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};
export const UserConsumer = UserContext.Consumer;
export const useUserContext = () => useContext(UserContext);
export default UserContext;
