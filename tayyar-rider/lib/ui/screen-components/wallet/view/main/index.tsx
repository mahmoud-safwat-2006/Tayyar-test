// Core
import { useMutation } from "@apollo/client";
import { router } from "expo-router";
import { GraphQLError } from "graphql";
import { useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Keyboard, ScrollView, Text, View } from "react-native";
import ReactNativeModal from "react-native-modal";

// GraphQL
import { CREATE_WITHDRAW_REQUEST } from "@/lib/apollo/mutations/withdraw-request.mutation";
import {
  RIDER_BY_ID,
  RIDER_CURRENT_WITHDRAW_REQUEST,
  RIDER_TRANSACTIONS_HISTORY,
} from "@/lib/apollo/queries";

// Context & Hooks
import { ConfigurationContext } from "@/lib/context/global/configuration.context";
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { useLazyQueryQL } from "@/lib/hooks/useLazyQueryQL";

// Constants & Interfaces
import { MIN_WITHDRAW_AMOUNT } from "@/lib/utils/constants";
import { ILazyQueryResult } from "@/lib/utils/interfaces";
import {
  IRiderByIdResponse,
  IRiderCurrentWithdrawRequestResponse,
  IRiderTransactionHistoryResponse,
} from "@/lib/utils/interfaces/rider.interface";

// Components & Skeletons
import { WalletScreenMainLoading } from "@/lib/ui/skeletons";
import {
  CustomContinueButton,
  FlashMessageComponent,
  NoRecordFound,
} from "@/lib/ui/useable-components";
import WithdrawModal from "../form";
import RecentTransaction from "../recent-transactions";

export default function WalletMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const configuration = useContext(ConfigurationContext);
  const { t } = useTranslation();

  const currencySymbol = configuration?.currencySymbol?.trim() || "EGP";

  // States
  const [isBottomModalOpen, setIsBottomModalOpen] = useState(false);
  const [amountErrMsg, setAmountErrMsg] = useState("");
  const [warningMessage, setWarningMessage] = useState("");
  const { userId } = useUserContext();

  // Queries
  const {
    data: riderTransactionData,
    fetch: fetchRiderTransactions,
    loading: isRiderTransactionLoading,
  } = useLazyQueryQL(
    RIDER_TRANSACTIONS_HISTORY,
    {},
    {},
  ) as ILazyQueryResult<
    IRiderTransactionHistoryResponse | undefined,
    Record<string, never>
  >;

  const {
    data: riderProfileData,
    fetch: fetchRiderProfile,
    loading: isRiderProfileLoading,
  } = useLazyQueryQL(
    RIDER_BY_ID,
    { enabled: !!userId },
    {
      id: userId,
    },
  ) as ILazyQueryResult<IRiderByIdResponse | undefined, { id: string }>;

  const {
    data: riderCurrentWithdrawRequestData,
    fetch: fetchRiderCurrentWithdrawRequest,
    loading: isRiderCurrentWithdrawRequestLoading,
  } = useLazyQueryQL(
    RIDER_CURRENT_WITHDRAW_REQUEST,
    {},
    { riderId: userId },
  ) as ILazyQueryResult<
    IRiderCurrentWithdrawRequestResponse | undefined,
    {
      riderId: string;
    }
  >;

  // Mutations
  const [createWithDrawRequest, { loading: createWithDrawRequestLoading }] =
    useMutation(CREATE_WITHDRAW_REQUEST, {
      onCompleted: () => {
        FlashMessageComponent({
          message: t("Successfully created the withdraw request"),
        });
        setIsBottomModalOpen(false);
        router.push({
          pathname: "/(tabs)/wallet/(routes)/success",
        });
      },
      onError: (error) => {
        Keyboard.dismiss();
        setIsBottomModalOpen(false);
        const errorText =
          error.message ||
          error.graphQLErrors?.[0]?.message ||
          t("Something went wrong");
        setWarningMessage(errorText);
        FlashMessageComponent({
          message: errorText,
        });
      },
      refetchQueries: userId
        ? [
            {
              query: RIDER_BY_ID,
              variables: { id: userId },
            },
            {
              query: RIDER_TRANSACTIONS_HISTORY,
              variables: {},
            },
            {
              query: RIDER_CURRENT_WITHDRAW_REQUEST,
              variables: { riderId: userId },
            },
          ]
        : [
            {
              query: RIDER_TRANSACTIONS_HISTORY,
              variables: {},
            },
          ],
    });

  // Handlers
  async function handleFormSubmission(withdrawAmount: number) {
    const currentAmount =
      Number(riderProfileData?.rider?.currentWalletAmount) || 0;

    if (
      typeof withdrawAmount !== "number" ||
      !Number.isFinite(withdrawAmount) ||
      withdrawAmount <= 0
    ) {
      return setAmountErrMsg(t("Please enter a valid number"));
    }

    if (withdrawAmount > currentAmount) {
      return setAmountErrMsg(
        `${t("Please enter a valid amount, You have EGP")}${currentAmount} ${t("available")}.`,
      );
    }

    if (withdrawAmount < MIN_WITHDRAW_AMOUNT) {
      return setAmountErrMsg(
        t("The withdraw amount must be atleast 10 or greater"),
      );
    }

    setAmountErrMsg("");

    try {
      await createWithDrawRequest({
        variables: {
          requestAmount: withdrawAmount,
        },
      });
    } catch (error) {
      if (__DEV__) {
        const err = error as GraphQLError;
        console.warn("Wallet withdraw error:", err.message || err);
      }
    }
  }

  // Loading state
  const isLoading =
    isRiderProfileLoading ||
    isRiderTransactionLoading ||
    isRiderCurrentWithdrawRequestLoading;
  const transactions = riderTransactionData?.transactionHistory?.data ?? [];
  const currentWalletAmount =
    riderProfileData?.rider?.currentWalletAmount ?? 0;
  const pendingWithdrawRequest =
    riderCurrentWithdrawRequestData?.riderCurrentWithdrawRequest;

  const fetchersRef = useRef({
    fetchRiderProfile,
    fetchRiderTransactions,
    fetchRiderCurrentWithdrawRequest,
  });
  fetchersRef.current = {
    fetchRiderProfile,
    fetchRiderTransactions,
    fetchRiderCurrentWithdrawRequest,
  };

  useEffect(() => {
    if (!userId) return;
    fetchersRef.current.fetchRiderProfile();
    fetchersRef.current.fetchRiderTransactions();
    fetchersRef.current.fetchRiderCurrentWithdrawRequest({
      riderId: userId,
    });
  }, [userId]);

  if (isLoading) return <WalletScreenMainLoading />;

  return (
    <View
      className="flex flex-col justify-between w-full h-full"
      style={{ backgroundColor: appTheme.screenBackground }}
    >
      <View
        className="flex flex-col gap-4 items-center m-4 p-4 rounded-lg"
        style={{ backgroundColor: appTheme.themeBackground }}
      >
        <Text
          className="text-[18px] font-[600]"
          style={{ color: appTheme.secondaryTextColor }}
        >
          {t("Current Balance")}
        </Text>
        <Text
          className="font-semibold text-[32px]"
          style={{ color: appTheme.fontMainColor }}
        >
          {currencySymbol} {currentWalletAmount}
        </Text>
        <CustomContinueButton
          title={t("Withdraw Now")}
          onPress={() => setIsBottomModalOpen((prev) => !prev)}
        />
      </View>

      {pendingWithdrawRequest &&
        pendingWithdrawRequest.requestAmount !== 0 && (
          <View
            style={{
              backgroundColor: appTheme.themeBackground,
              borderBottomColor: appTheme.borderLineColor,
              borderTopColor: "transparent",
              borderBottomWidth: 1,
            }}
          >
            <Text
              className="font-bold text-lg p-5 mt-4"
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Pending Request")}
            </Text>
            <RecentTransaction
              transaction={{
                amountTransferred: pendingWithdrawRequest.requestAmount || 0,
                status: pendingWithdrawRequest.status,
                createdAt: pendingWithdrawRequest.createdAt,
              }}
              key={pendingWithdrawRequest.createdAt}
              isLast={false}
            />
          </View>
        )}

      <Text
        className="font-bold text-lg p-5 mt-4"
        style={{
          backgroundColor: appTheme.themeBackground,
          borderBottomColor: appTheme.borderLineColor,
          borderTopColor: "transparent",
          borderBottomWidth: 1,
          color: appTheme.fontMainColor,
        }}
      >
        {t("Recent Transactions")}
      </Text>

      <ScrollView style={{ backgroundColor: appTheme.themeBackground }}>
        {transactions.map((transaction, index) => (
          <RecentTransaction
            transaction={transaction}
            key={`${transaction.createdAt}-${transaction.status}-${index}`}
            isLast={transactions.length - 1 === index}
          />
        ))}
        {!transactions.length && <NoRecordFound />}
      </ScrollView>

      <WithdrawModal
        isBottomModalOpen={isBottomModalOpen}
        setIsBottomModalOpen={setIsBottomModalOpen}
        amountErrMsg={amountErrMsg}
        setAmountErrMsg={setAmountErrMsg}
        currentTotal={currentWalletAmount}
        handleFormSubmission={handleFormSubmission}
        withdrawRequestLoading={createWithDrawRequestLoading}
      />

      <ReactNativeModal
        isVisible={!!warningMessage}
        animationIn="fadeIn"
        animationOut="fadeOut"
        onBackdropPress={() => setWarningMessage("")}
        style={{ alignItems: "center", justifyContent: "center" }}
      >
        <View
          style={{
            backgroundColor: appTheme.themeBackground,
            borderWidth: 1,
            borderColor: appTheme.borderLineColor,
            borderRadius: 10,
            padding: 16,
            width: "90%",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Text
            className="font-bold text-lg"
            style={{ color: appTheme.fontMainColor }}
          >
            {t("Warning")}
          </Text>
          <Text
            className="text-center"
            style={{ color: appTheme.secondaryTextColor }}
          >
            {warningMessage}
          </Text>
          <CustomContinueButton
            title={t("Okay")}
            onPress={() => setWarningMessage("")}
          />
        </View>
      </ReactNativeModal>
    </View>
  );
}