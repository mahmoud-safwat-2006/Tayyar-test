// Interfaces
import { ILazyQueryResult } from "@/lib/utils/interfaces";
import {
  IStoreByIdResponse,
  IStoreCurrentWithdrawRequestResponse,
  IStoreEarningsResponse,
  IStoreTransaction,
  IStoreTransactionHistoryResponse,
} from "@/lib/utils/interfaces/rider.interface";

// Components
import {
  CustomContinueButton,
  NoRecordFound,
} from "@/lib/ui/useable-components";
import WithdrawModal from "../form";
import RecentTransaction from "../recent-transactions";

// Contexts & Hooks
import { ConfigurationContext } from "@/lib/context/global/configuration.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { useApptheme } from "@/lib/context/theme.context";
import { useLazyQueryQL } from "@/lib/hooks/useLazyQueryQL";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useMutation } from "@apollo/client";
import { useCallback, useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

// GraphQL
import { CREATE_WITHDRAW_REQUEST } from "@/lib/apollo/mutations/withdraw-request.mutation";
import {
  STORE_BY_ID,
  STORE_CURRENT_WITHDRAW_REQUEST,
  STORE_EARNINGS,
  STORE_PROFILE,
  STORE_TRANSACTIONS_HISTORY,
} from "@/lib/apollo/queries/store.query";

// Expo
import { router } from "expo-router";

// Core
import { Alert, FlatList, Text, View } from "react-native";

// Skeletons
import { WalletScreenMainLoading } from "@/lib/ui/skeletons";
import { showMessage } from "react-native-flash-message";

export default function WalletMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const { i18n, t } = useTranslation();
  const { userId } = useUserContext();
  const configuration = useContext(ConfigurationContext);
  const tabBarHeight = useBottomTabBarHeight();
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");
  const currencySymbol = configuration?.currencySymbol || t("EGP");

  // States
  const [isBottomModalOpen, setIsBottomModalOpen] = useState(false);
  const [amountErrMsg, setAmountErrMsg] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  // Queries
  const { fetch: fetchStoreEarnings, loading: isStoreEarningsLoading } =
    useLazyQueryQL(STORE_EARNINGS) as ILazyQueryResult<
      IStoreEarningsResponse | undefined,
      { userType: "STORE"; userId: string }
    >;

  const {
    data: storeTransactionData,
    fetch: fetchStoreTransactions,
    loading: isStoreTransactionLoading,
  } = useLazyQueryQL(
    STORE_TRANSACTIONS_HISTORY,
    {
      fetchPolicy: "cache-and-network",
    },
    {},
  ) as ILazyQueryResult<
    IStoreTransactionHistoryResponse | undefined,
    Record<string, never>
  >;

  const {
    data: storeProfileData,
    fetch: fetchStoreProfile,
    loading: isStoreProfileLoading,
  } = useLazyQueryQL(
    STORE_BY_ID,
    { fetchPolicy: "cache-and-network" },
    {
      id: userId,
    },
  ) as ILazyQueryResult<IStoreByIdResponse | undefined, { id: string }>;

  const {
    data: storeCurrentWithdrawRequestData,
    fetch: fetchStoreCurrentWithdrawRequest,
    loading: isStoreCurrentWithdrawRequestLoading,
  } = useLazyQueryQL(
    STORE_CURRENT_WITHDRAW_REQUEST,
    { fetchPolicy: "cache-and-network" },
    { storeId: userId },
  ) as ILazyQueryResult<
    IStoreCurrentWithdrawRequestResponse | undefined,
    {
      storeId: string;
    }
  >;

  // Mutations
  const [createWithDrawRequest, { loading: createWithDrawRequestLoading }] =
    useMutation(CREATE_WITHDRAW_REQUEST, {
      onCompleted: () => {
        setIsBottomModalOpen(false);
        showMessage({
          message: t("Successfully created the withdraw request"),
          type: "success",
        });
        router.push({
          pathname: "/(protected)/(tabs)/wallet/(routes)/success",
        });
      },
      onError: (error) => {
        setIsBottomModalOpen(false);
        const errorMessage =
          error.graphQLErrors?.[0]?.message ||
          error.message ||
          t("Something went wrong");

        Alert.alert(t("Warning"), errorMessage, [
          {
            onPress: () => setIsBottomModalOpen(false),
            text: t("Okay"),
          },
        ]);
        showMessage({
          message: errorMessage,
          type: "danger",
        });
      },
      refetchQueries: [
        {
          query: STORE_BY_ID,
          variables: { id: userId },
        },
        {
          query: STORE_CURRENT_WITHDRAW_REQUEST,
          variables: { storeId: userId },
        },
        {
          query: STORE_PROFILE,
          variables: { restaurantId: userId },
        },
        {
          query: STORE_EARNINGS,
          variables: { userType: "STORE", userId },
        },
        {
          query: STORE_TRANSACTIONS_HISTORY,
        },
      ],
    });

  // Handlers
  async function handleFormSubmission(withdrawAmount: number) {
    if (createWithDrawRequestLoading || !userId) return;

    const currentAmount =
      storeProfileData?.restaurant?.currentWalletAmount ?? 0;

    if (
      typeof withdrawAmount !== "number" ||
      !Number.isFinite(withdrawAmount) ||
      withdrawAmount <= 0
    ) {
      setAmountErrMsg(t("Please enter a valid number"));
      return;
    }

    if (withdrawAmount < 10) {
      setAmountErrMsg(t("The withdraw amount must be at least 10 or greater"));
      return;
    }

    if (withdrawAmount > currentAmount) {
      setAmountErrMsg(
        `${t("Please enter a valid amount, You have EGP")} ${currentAmount.toFixed(2)} ${t("available")}`,
      );
      return;
    }

    setAmountErrMsg("");
    try {
      await createWithDrawRequest({
        variables: {
          requestAmount: withdrawAmount,
          userId,
        },
      });
    } catch {
      // Handled via mutation onError callback.
    }
  }

  const loadWalletData = useCallback(() => {
    if (!userId) return;
    fetchStoreProfile({ id: userId });
    fetchStoreEarnings({ userType: "STORE", userId });
    fetchStoreTransactions({});
    fetchStoreCurrentWithdrawRequest({ storeId: userId });
  }, [
    fetchStoreCurrentWithdrawRequest,
    fetchStoreEarnings,
    fetchStoreProfile,
    fetchStoreTransactions,
    userId,
  ]);

  useEffect(() => {
    loadWalletData();
  }, [loadWalletData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadWalletData();
    setTimeout(() => setRefreshing(false), 600);
  }, [loadWalletData]);

  const isLoading =
    !refreshing &&
    (createWithDrawRequestLoading ||
      isStoreEarningsLoading ||
      isStoreProfileLoading ||
      isStoreTransactionLoading ||
      isStoreCurrentWithdrawRequestLoading);

  const transactions = storeTransactionData?.transactionHistory?.data ?? [];
  const pendingRequest =
    storeCurrentWithdrawRequestData?.storeCurrentWithdrawRequest;

  const renderHeader = () => (
    <View style={{ backgroundColor: appTheme.themeBackground }}>
      {storeProfileData?.restaurant ? (
        <View className="w-full items-center pt-6 pb-4 px-4 gap-2">
          <Text
            className="text-[18px] font-[600]"
            style={{ color: appTheme.fontSecondColor }}
          >
            {t("Current Balance")}
          </Text>
          <Text
            className="font-semibold text-[32px]"
            style={{
              color: appTheme.fontMainColor,
              fontVariant: ["tabular-nums"],
            }}
          >
            {`${currencySymbol} ${(storeProfileData.restaurant.currentWalletAmount ?? 0).toFixed(2)}`}
          </Text>

          <CustomContinueButton
            title={t("Withdraw Now")}
            onPress={() => setIsBottomModalOpen((prev) => !prev)}
          />
        </View>
      ) : (
        <NoRecordFound msg={t("Your wallet is currently empty")} />
      )}

      {pendingRequest && (
        <View className="w-full mb-2">
          <Text
            className="font-bold text-lg px-5 py-3"
            style={{
              backgroundColor: appTheme.themeBackground,
              color: appTheme.fontMainColor,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            {t("Pending Request")}
          </Text>
          <RecentTransaction
            transaction={{
              amountTransferred: pendingRequest.requestAmount || 0,
              status: pendingRequest.status,
              createdAt: pendingRequest.createdAt,
            }}
            isLast={false}
          />
        </View>
      )}

      <Text
        className="font-bold text-lg p-5"
        style={{
          color: appTheme.fontMainColor,
          backgroundColor: appTheme.themeBackground,
          textAlign: isRTL ? "right" : "left",
        }}
      >
        {t("Recent Transactions")}
      </Text>
    </View>
  );

  const renderTransactionItem = ({
    item,
    index,
  }: {
    item: IStoreTransaction;
    index: number;
  }) => (
    <RecentTransaction
      transaction={item}
      isLast={transactions.length - 1 === index}
    />
  );

  if (isLoading) return <WalletScreenMainLoading />;

  return (
    <View
      className="flex-1 w-full"
      style={{ backgroundColor: appTheme.themeBackground }}
    >
      <FlatList
        className="w-full flex-1"
        ListHeaderComponent={renderHeader}
        data={transactions}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={{ paddingBottom: tabBarHeight + 24 }}
        ListEmptyComponent={<NoRecordFound />}
        keyExtractor={(item, index) =>
          `${item.createdAt}-${item.status}-${index}`
        }
        renderItem={renderTransactionItem}
        showsVerticalScrollIndicator={false}
      />

      <WithdrawModal
        isBottomModalOpen={isBottomModalOpen}
        setIsBottomModalOpen={setIsBottomModalOpen}
        amountErrMsg={amountErrMsg}
        setAmountErrMsg={setAmountErrMsg}
        currentTotal={storeProfileData?.restaurant?.currentWalletAmount ?? 0}
        handleFormSubmission={handleFormSubmission}
        withdrawRequestLoading={createWithDrawRequestLoading}
      />
    </View>
  );
}
