// Interfaces
import { IWithdrawModalProps } from "@/lib/utils/interfaces/withdraw.interface";

// Core
import { I18nManager, Text, TextInput, View } from "react-native";
import { ReactNativeModal } from "react-native-modal";

// Components
import { CustomContinueButton } from "@/lib/ui/useable-components";

// Contexts & Hooks
import { ConfigurationContext } from "@/lib/context/global/configuration.context";
import { useApptheme } from "@/lib/context/theme.context";
import { useContext, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

export default function WithdrawModal({
  isBottomModalOpen,
  setIsBottomModalOpen,
  currentTotal,
  handleFormSubmission,
  amountErrMsg,
  setAmountErrMsg,
  withdrawRequestLoading,
}: IWithdrawModalProps) {
  // Hooks
  const { appTheme } = useApptheme();
  const { i18n, t } = useTranslation();
  const configuration = useContext(ConfigurationContext);
  const isRTL = i18n.dir() === "rtl" || i18n.language?.startsWith("ar");
  const rowDirection =
    isRTL !== I18nManager.isRTL ? "row-reverse" : ("row" as const);
  const currencySymbol = configuration?.currencySymbol || t("EGP");

  // States
  const [withdrawAmount, setWithdrawAmount] = useState("");

  useEffect(() => {
    if (!isBottomModalOpen) {
      setWithdrawAmount("");
      setAmountErrMsg("");
    }
  }, [isBottomModalOpen, setAmountErrMsg]);

  // Handlers
  function handleTextChange(val: string) {
    setWithdrawAmount(val);
    if (amountErrMsg) {
      setAmountErrMsg("");
    }
  }

  return (
    <ReactNativeModal
      isVisible={isBottomModalOpen}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      avoidKeyboard
      onBackdropPress={() => {
        setIsBottomModalOpen(false);
      }}
      onBackButtonPress={() => {
        setIsBottomModalOpen(false);
      }}
      useNativeDriver={true}
      style={{
        justifyContent: "flex-end",
        margin: 0,
      }}
    >
      <View
        className="w-full px-5 pt-5 pb-8 gap-4"
        style={{
          backgroundColor: appTheme.themeBackground,
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
        }}
      >
        <View
          className="justify-between items-center w-full border-b pb-3"
          style={{
            borderBottomColor: appTheme.borderLineColor,
            flexDirection: rowDirection,
          }}
        >
          <Text
            className="font-bold text-lg"
            style={{ color: appTheme.fontMainColor }}
          >
            {t("Available Amount")}
          </Text>
          <Text
            className="font-bold text-lg"
            style={{
              color: appTheme.fontMainColor,
              fontVariant: ["tabular-nums"],
            }}
          >
            {`${currencySymbol} ${(currentTotal ?? 0).toFixed(2)}`}
          </Text>
        </View>

        <View className="flex flex-col gap-2 w-full">
          <Text
            className="font-bold text-base"
            style={{
              color: appTheme.fontMainColor,
              textAlign: isRTL ? "right" : "left",
            }}
          >
            {t("Enter Amount")}
          </Text>
          <TextInput
            value={withdrawAmount}
            onChangeText={handleTextChange}
            maxLength={12}
            placeholder={`${currencySymbol} 0.00`}
            placeholderTextColor={appTheme.fontSecondColor}
            keyboardType="decimal-pad"
            returnKeyType="done"
            style={{
              color: appTheme.fontMainColor,
              backgroundColor: appTheme.cartContainer,
              borderColor: amountErrMsg
                ? appTheme.error
                : appTheme.borderLineColor,
              borderWidth: 1,
              textAlign: isRTL ? "right" : "left",
            }}
            className="w-full h-12 rounded-lg px-3"
          />
          {Boolean(amountErrMsg) && (
            <Text
              className="text-sm"
              style={{
                color: appTheme.error,
                textAlign: isRTL ? "right" : "left",
              }}
            >
              {amountErrMsg}
            </Text>
          )}
        </View>

        <View className="w-full pt-2">
          <CustomContinueButton
            title={
              !withdrawRequestLoading ? t("Confirm Withdraw") : t("Please wait")
            }
            disabled={withdrawRequestLoading}
            isLoading={withdrawRequestLoading}
            onPress={() => {
              const parsedAmount = withdrawAmount.trim()
                ? Number(withdrawAmount.trim())
                : Number.NaN;
              void handleFormSubmission(parsedAmount);
            }}
          />
        </View>
      </View>
    </ReactNativeModal>
  );
}
