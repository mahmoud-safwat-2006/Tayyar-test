import i18next from "i18next";
import { Alert, Linking } from "react-native";

const formatPhoneNumber = (phone: string): string => {
  const trimmed = phone.trim();
  const hasLeadingPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasLeadingPlus ? `+${digits}` : digits;
};

export const callNumber = async (
  phoneNumber?: string | null,
): Promise<boolean> => {
  if (!phoneNumber || typeof phoneNumber !== "string") {
    Alert.alert(i18next.t("Error"), i18next.t("Phone number is not available"));
    return false;
  }

  const formattedNumber = formatPhoneNumber(phoneNumber);
  if (formattedNumber.replace(/\+/g, "").length < 3) {
    Alert.alert(i18next.t("Error"), i18next.t("Phone number is not available"));
    return false;
  }

  const url = `tel:${formattedNumber}`;

  try {
    await Linking.openURL(url);
    return true;
  } catch (error) {
    if (__DEV__) {
      console.warn("Unable to initiate phone call:", error);
    }
    Alert.alert(
      i18next.t("Error"),
      i18next.t("Calling is not supported on this device"),
    );
    return false;
  }
};