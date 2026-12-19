import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import i18next from "i18next";
import { Platform } from "react-native";

import { FlashMessageComponent } from "@/lib/ui/useable-components";

const resolveEasProjectId = (): string | undefined => {
  const fromConfig = Constants.expoConfig?.extra?.eas?.projectId;
  const fromEas = Constants.easConfig?.projectId;
  const fromEnv = process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim();
  const candidate = fromConfig ?? fromEas ?? fromEnv;
  return typeof candidate === "string" && candidate.trim()
    ? candidate.trim()
    : undefined;
};

export const getNotificationPermissions = async () => {
  if (Platform.OS === "web") {
    return null;
  }

  try {
    const settings = await Notifications.getPermissionsAsync();

    if (
      settings?.status === "granted" ||
      settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
    ) {
      return settings;
    }

    return await Notifications.requestPermissionsAsync({
      ios: {
        allowProvisional: true,
        allowAlert: true,
        allowBadge: true,
        allowSound: true,
      },
    });
  } catch (error) {
    FlashMessageComponent({
      message: i18next.t("Failed to get notification permissions."),
    });
    throw error;
  }
};

export const getNotificationToken = async (): Promise<string | null> => {
  if (Platform.OS === "web" || !Device.isDevice) {
    return null;
  }

  try {
    const permissions = await getNotificationPermissions();

    const isGranted =
      permissions?.status === "granted" ||
      permissions?.ios?.status ===
        Notifications.IosAuthorizationStatus.PROVISIONAL;

    if (!isGranted) {
      return null;
    }

    const projectId = resolveEasProjectId();
    if (!projectId) {
      if (__DEV__) {
        console.warn(
          "EAS projectId is not configured; skipping Expo push token registration.",
        );
      }
      return null;
    }

    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch (error) {
    if (__DEV__) {
      console.warn("Failed to get notification token:", error);
    }
    return null;
  }
};