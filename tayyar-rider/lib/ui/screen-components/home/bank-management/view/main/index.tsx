// Components
import { UPDATE_BUSINESS_DETAILS } from "@/lib/apollo/mutations/rider.mutation";
import { RIDER_PROFILE } from "@/lib/apollo/queries";
import { useApptheme } from "@/lib/context/global/theme.context";
import { useUserContext } from "@/lib/context/global/user.context";
import { CustomContinueButton } from "@/lib/ui/useable-components";

// Hooks
import { useMutation } from "@apollo/client";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

// Core
import {
  Alert,
  I18nManager,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { showMessage } from "react-native-flash-message";

export default function BankManagementMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { userId, dataProfile } = useUserContext();

  // States
  const [isError, setIsError] = useState({
    field: "",
    message: "",
  });
  const [formData, setFormData] = useState({
    bankName: "",
    accountName: "",
    accountNumber: "",
    accountCode: "",
  });

  // Mutations
  const [mutateBankDetails, { loading: areBankDetailsLoading }] = useMutation(
    UPDATE_BUSINESS_DETAILS,
    {
      onError: (error) => {
        if (__DEV__) {
          console.warn("Failed to update bank details:", error);
        }
        showMessage({
          message:
            error.graphQLErrors?.[0]?.message ||
            t("Failed to update bank details"),
          type: "danger",
        });
      },
      onCompleted: () => {
        setIsError({
          field: "",
          message: "",
        });
        Alert.alert(
          t("Bank Details Updated"),
          t("Your bank details have been updated successfully"),
        );
      },
      refetchQueries: userId
        ? [{ query: RIDER_PROFILE, variables: { id: userId } }]
        : [],
    },
  );

  // Handlers
  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    const bankName = formData.bankName.trim();
    const accountName = formData.accountName.trim();
    const accountCode = formData.accountCode.trim();
    const accountNumberRaw = formData.accountNumber.replace(/\s+/g, "");

    if (!bankName) {
      const message = t("Bank Name is required");
      setIsError({ field: "bankName", message });
      showMessage({ message, type: "danger" });
      return;
    }

    if (!accountName) {
      const message = t("Account Name is required");
      setIsError({ field: "accountName", message });
      showMessage({ message, type: "danger" });
      return;
    }

    if (!accountCode) {
      const message = t("Account Code is required");
      setIsError({ field: "accountCode", message });
      showMessage({ message, type: "danger" });
      return;
    }

    if (!accountNumberRaw || !/^\d+$/.test(accountNumberRaw)) {
      const message = t("Account Number is required");
      setIsError({ field: "accountNumber", message });
      showMessage({ message, type: "danger" });
      return;
    }

    const parsedAccountNumber = Number(accountNumberRaw);
    if (!Number.isFinite(parsedAccountNumber)) {
      const message = t("Account Number is required");
      setIsError({ field: "accountNumber", message });
      showMessage({ message, type: "danger" });
      return;
    }

    if (!userId) {
      showMessage({
        message: t("Please try again later"),
        type: "danger",
      });
      return;
    }

    try {
      await mutateBankDetails({
        variables: {
          updateRiderBussinessDetailsId: userId,
          bussinessDetails: {
            bankName,
            accountName,
            accountNumber: parsedAccountNumber,
            accountCode,
          },
        },
      });
    } catch (error) {
      if (__DEV__) {
        console.warn("Bank details submit error:", error);
      }
    }
  };

  // Sync existing profile bank details
  useEffect(() => {
    if (
      !areBankDetailsLoading &&
      dataProfile?.bussinessDetails &&
      Object.values(dataProfile.bussinessDetails).length > 0
    ) {
      setFormData({
        bankName: dataProfile.bussinessDetails.bankName ?? "",
        accountName: dataProfile.bussinessDetails.accountName ?? "",
        accountNumber: dataProfile.bussinessDetails.accountNumber
          ? String(dataProfile.bussinessDetails.accountNumber)
          : "",
        accountCode: dataProfile.bussinessDetails.accountCode ?? "",
      });
    }
  }, [dataProfile?.bussinessDetails, areBankDetailsLoading]);

  const inputTextAlign = I18nManager.isRTL ? "right" : "left";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: appTheme.screenBackground }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 16,
            paddingVertical: 24,
            gap: 16,
          }}
        >
          <View className="flex flex-col w-full items-start justify-start gap-2">
            <Text
              className="text-lg font-normal"
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Bank Name")}
            </Text>
            <TextInput
              className="w-full rounded-md border-2 p-3"
              style={{
                color: appTheme.fontMainColor,
                borderColor:
                  isError.field === "bankName"
                    ? "#DC2626"
                    : appTheme.borderLineColor,
                backgroundColor: appTheme.themeBackground,
                textAlign: inputTextAlign,
              }}
              value={formData.bankName}
              placeholder={t("National Bank of Egypt")}
              placeholderTextColor={appTheme.fontSecondColor}
              onChangeText={(val) => {
                setIsError({ field: "", message: "" });
                handleChange("bankName", val);
              }}
            />
            {isError.field === "bankName" && (
              <Text className="text-xs text-red-500">{isError.message}</Text>
            )}
          </View>

          <View className="flex flex-col w-full items-start justify-start gap-2">
            <Text
              className="text-lg font-normal"
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Account holder name")}
            </Text>
            <TextInput
              className="w-full rounded-md border-2 p-3"
              style={{
                color: appTheme.fontMainColor,
                borderColor:
                  isError.field === "accountName"
                    ? "#DC2626"
                    : appTheme.borderLineColor,
                backgroundColor: appTheme.themeBackground,
                textAlign: inputTextAlign,
              }}
              value={formData.accountName}
              placeholder={t("Account holder name")}
              placeholderTextColor={appTheme.fontSecondColor}
              onChangeText={(val) => {
                setIsError({ field: "", message: "" });
                handleChange("accountName", val);
              }}
            />
            {isError.field === "accountName" && (
              <Text className="text-xs text-red-500">{isError.message}</Text>
            )}
          </View>

          <View className="flex flex-col w-full items-start justify-start gap-2">
            <Text
              className="text-lg font-normal"
              style={{ color: appTheme.fontMainColor }}
            >
              {t("IBAN / Swift / BSB")}
            </Text>
            <TextInput
              className="w-full rounded-md border-2 p-3"
              style={{
                color: appTheme.fontMainColor,
                borderColor:
                  isError.field === "accountCode"
                    ? "#DC2626"
                    : appTheme.borderLineColor,
                backgroundColor: appTheme.themeBackground,
                textAlign: inputTextAlign,
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              value={formData.accountCode}
              placeholder="EG380002..."
              placeholderTextColor={appTheme.fontSecondColor}
              onChangeText={(val) => {
                setIsError({ field: "", message: "" });
                handleChange("accountCode", val);
              }}
            />
            {isError.field === "accountCode" && (
              <Text className="text-xs text-red-500">{isError.message}</Text>
            )}
          </View>

          <View className="flex flex-col w-full items-start justify-start gap-2">
            <Text
              className="text-lg font-normal"
              style={{ color: appTheme.fontMainColor }}
            >
              {t("Account Number")}
            </Text>
            <TextInput
              className="w-full rounded-md border-2 p-3"
              style={{
                color: appTheme.fontMainColor,
                borderColor:
                  isError.field === "accountNumber"
                    ? "#DC2626"
                    : appTheme.borderLineColor,
                backgroundColor: appTheme.themeBackground,
                textAlign: inputTextAlign,
              }}
              keyboardType="number-pad"
              value={formData.accountNumber}
              placeholder="10001234567890"
              placeholderTextColor={appTheme.fontSecondColor}
              onChangeText={(val) => {
                setIsError({ field: "", message: "" });
                handleChange("accountNumber", val);
              }}
            />
            {isError.field === "accountNumber" && (
              <Text className="text-xs text-red-500">{isError.message}</Text>
            )}
          </View>

          <View className="items-center mt-2">
            <CustomContinueButton
              title={areBankDetailsLoading ? t("Please wait") : t("Confirm")}
              onPress={() => void handleSubmit()}
              disabled={areBankDetailsLoading}
            />
          </View>
        </ScrollView>
      </TouchableWithoutFeedback>
    </KeyboardAvoidingView>
  );
}