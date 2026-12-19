// Core
import { useMutation } from "@apollo/client";
import { useState } from "react";
import { useTranslation } from "react-i18next";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

// GraphQL, Context & Components
import { UPDATE_BUSINESS_DETAILS } from "@/lib/apollo/mutations/store.mutation";
import { STORE_PROFILE } from "@/lib/apollo/queries/store.query";
import { useUserContext } from "@/lib/context/global/user.context";
import { useApptheme } from "@/lib/context/theme.context";
import { CustomContinueButton } from "@/lib/ui/useable-components";

export default function BankManagementMain() {
  // Hooks
  const { appTheme } = useApptheme();
  const { t } = useTranslation();
  const { bottom } = useSafeAreaInsets();

  // Contexts
  const { userId } = useUserContext();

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
      onError: () => {
        showMessage({
          message: t("Failed to update bank details"),
          type: "danger",
        });
      },
      onCompleted: () => {
        setFormData({
          bankName: "",
          accountName: "",
          accountNumber: "",
          accountCode: "",
        });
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
        ? [{ query: STORE_PROFILE, variables: { restaurantId: userId } }]
        : [],
    },
  );

  // Handlers
  const handleChange = (field: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async () => {
    if (!userId || areBankDetailsLoading) return;

    const bankName = formData.bankName.trim();
    const accountName = formData.accountName.trim();
    const accountCode = formData.accountCode.trim();
    const accountNumberRaw = formData.accountNumber.trim();
    const parsedAccountNumber = Number(accountNumberRaw);

    if (!bankName) {
      const msg = t("Bank Name is required");
      setIsError({ field: "bankName", message: msg });
      showMessage({ message: msg, type: "danger" });
      return;
    }

    if (!accountName) {
      const msg = t("Account Name is required");
      setIsError({ field: "accountName", message: msg });
      showMessage({ message: msg, type: "danger" });
      return;
    }

    if (!accountCode) {
      const msg = t("Account Code is required");
      setIsError({ field: "accountCode", message: msg });
      showMessage({ message: msg, type: "danger" });
      return;
    }

    if (!accountNumberRaw) {
      const msg = t("Account Number is required");
      setIsError({ field: "accountNumber", message: msg });
      showMessage({ message: msg, type: "danger" });
      return;
    }

    if (
      !/^\d+$/.test(accountNumberRaw) ||
      !Number.isSafeInteger(parsedAccountNumber)
    ) {
      const msg = t("Please enter a valid account number");
      setIsError({ field: "accountNumber", message: msg });
      showMessage({ message: msg, type: "danger" });
      return;
    }

    try {
      await mutateBankDetails({
        variables: {
          updateRestaurantBussinessDetailsId: userId,
          bussinessDetails: {
            bankName,
            accountName,
            accountNumber: parsedAccountNumber,
            accountCode,
          },
        },
      });
    } catch {
      // Handled by mutation onError callback
    }
  };

  const inputAlign = I18nManager.isRTL ? "right" : "left";

  return (
    <View
      className="flex-1 w-full"
      style={{ backgroundColor: appTheme.themeBackground }}
    >
      <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
        <KeyboardAvoidingView
          className="flex-1 w-[95%] mx-auto"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingTop: 12,
              paddingBottom: bottom + 24,
              gap: 12,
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
                className="min-w-[100%] rounded-md p-3 my-1"
                value={formData.bankName}
                placeholder={t("National Bank of Egypt")}
                style={{
                  color: appTheme.fontMainColor,
                  borderWidth: 2,
                  borderColor:
                    isError.field === "bankName"
                      ? appTheme.error
                      : appTheme.borderLineColor,
                  textAlign: inputAlign,
                }}
                placeholderTextColor={appTheme.fontSecondColor}
                onChangeText={(val) => {
                  setIsError({ field: "", message: "" });
                  handleChange("bankName", val);
                }}
              />
            </View>

            <View className="flex flex-col w-full items-start justify-start gap-2">
              <Text
                className="text-lg font-normal"
                style={{ color: appTheme.fontMainColor }}
              >
                {t("Account Name")}
              </Text>
              <TextInput
                className="min-w-[100%] rounded-md p-3 my-1"
                value={formData.accountName}
                placeholder={t("Account holder name")}
                style={{
                  color: appTheme.fontMainColor,
                  borderWidth: 2,
                  borderColor:
                    isError.field === "accountName"
                      ? appTheme.error
                      : appTheme.borderLineColor,
                  textAlign: inputAlign,
                }}
                placeholderTextColor={appTheme.fontSecondColor}
                onChangeText={(val) => {
                  setIsError({ field: "", message: "" });
                  handleChange("accountName", val);
                }}
              />
            </View>

            <View className="flex flex-col w-full items-start justify-start gap-2">
              <Text
                className="text-lg font-normal"
                style={{ color: appTheme.fontMainColor }}
              >
                {t("IBAN / Swift / BSB")}
              </Text>
              <TextInput
                className="min-w-[100%] rounded-md p-3 my-1"
                value={formData.accountCode}
                placeholder="EG380002000156789012345180002"
                autoCapitalize="characters"
                style={{
                  color: appTheme.fontMainColor,
                  borderWidth: 2,
                  borderColor:
                    isError.field === "accountCode"
                      ? appTheme.error
                      : appTheme.borderLineColor,
                  textAlign: inputAlign,
                }}
                placeholderTextColor={appTheme.fontSecondColor}
                onChangeText={(val) => {
                  setIsError({ field: "", message: "" });
                  handleChange("accountCode", val);
                }}
              />
            </View>

            <View className="flex flex-col w-full items-start justify-start gap-2">
              <Text
                className="text-lg font-normal"
                style={{ color: appTheme.fontMainColor }}
              >
                {t("Account Number")}
              </Text>
              <TextInput
                className="min-w-[100%] rounded-md p-3 my-1"
                value={formData.accountNumber}
                placeholder="10002345678901"
                keyboardType="number-pad"
                style={{
                  color: appTheme.fontMainColor,
                  borderWidth: 2,
                  borderColor:
                    isError.field === "accountNumber"
                      ? appTheme.error
                      : appTheme.borderLineColor,
                  textAlign: inputAlign,
                }}
                placeholderTextColor={appTheme.fontSecondColor}
                onChangeText={(val) => {
                  setIsError({ field: "", message: "" });
                  handleChange("accountNumber", val);
                }}
              />
            </View>

            <View className="mt-2">
              <CustomContinueButton
                title={areBankDetailsLoading ? t("Please wait") : t("Confirm")}
                disabled={areBankDetailsLoading}
                isLoading={areBankDetailsLoading}
                onPress={() => void handleSubmit()}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
    </View>
  );
}
