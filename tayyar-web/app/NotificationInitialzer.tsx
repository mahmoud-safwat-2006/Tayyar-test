"use client";

import { useEffect } from "react";
import { useMutation } from "@apollo/client";
import { getToken, setupFirebase } from "@/lib/config/firebase";
import {
  updateNotificationStatus,
  saveNotificationTokenWeb,
} from "@/lib/api/graphql";
import { useConfig } from "@/lib/context/configuration/configuration.context";
import { getAccessToken } from "@/lib/utils/methods/auth";
import { modeStorage, useAppMode } from "@/lib/mode";

export default function NotificationInitializer() {
  const { mode } = useAppMode();
  const [saveNotify] = useMutation(saveNotificationTokenWeb);
  const [mutatePrefs] = useMutation(updateNotificationStatus);

  const {
    FIREBASE_KEY,
    FIREBASE_AUTH_DOMAIN,
    FIREBASE_PROJECT_ID,
    FIREBASE_MSG_SENDER_ID,
    FIREBASE_APP_ID,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_VAPID_KEY,
  } = useConfig();

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !window.isSecureContext
    ) {
      return;
    }

    const isFirebaseConfigReady = Boolean(
      FIREBASE_KEY &&
        FIREBASE_AUTH_DOMAIN &&
        FIREBASE_PROJECT_ID &&
        FIREBASE_STORAGE_BUCKET &&
        FIREBASE_MSG_SENDER_ID &&
        FIREBASE_APP_ID &&
        FIREBASE_VAPID_KEY,
    );

    if (!isFirebaseConfigReady) {
      return;
    }

    const firebaseConfig = {
      apiKey: FIREBASE_KEY,
      authDomain: FIREBASE_AUTH_DOMAIN,
      projectId: FIREBASE_PROJECT_ID,
      storageBucket: FIREBASE_STORAGE_BUCKET,
      messagingSenderId: FIREBASE_MSG_SENDER_ID,
      appId: FIREBASE_APP_ID,
    };

    let isCancelled = false;

    const sendConfigToServiceWorker = (
      registration: ServiceWorkerRegistration,
    ) => {
      const targetWorker =
        registration.active ||
        registration.waiting ||
        registration.installing ||
        navigator.serviceWorker.controller;

      targetWorker?.postMessage({
        type: "INIT_FIREBASE",
        config: firebaseConfig,
      });
    };

    const initNotifications = async () => {
      try {
        const localToken = getAccessToken(mode);
        const userId = modeStorage.get("userId", mode);

        if (!localToken || !userId) {
          return;
        }

        let permission: NotificationPermission = Notification.permission;

        if (permission === "default") {
          permission = await Notification.requestPermission();
          if (isCancelled) return;

          if (permission === "granted") {
            await mutatePrefs({
              variables: {
                orderNotification: true,
                offerNotification: true,
              },
            });
          }
        }

        if (permission !== "granted" || isCancelled) {
          return;
        }

        const registration = await navigator.serviceWorker.ready;
        if (isCancelled) return;

        sendConfigToServiceWorker(registration);

        const existingToken = modeStorage.get("messaging-token", mode);
        if (existingToken) {
          return;
        }

        const { messaging } = setupFirebase(firebaseConfig);
        const fcmToken = await getToken(messaging, {
          vapidKey: FIREBASE_VAPID_KEY,
          serviceWorkerRegistration: registration,
        });

        if (isCancelled) return;

        if (fcmToken) {
          modeStorage.set("messaging-token", fcmToken, mode);
          await saveNotify({ variables: { token: fcmToken } });
        } else {
          console.warn("Failed to obtain FCM registration token.");
        }
      } catch (error) {
        console.warn("Notification initialization failed:", error);
      }
    };

    void initNotifications();

    return () => {
      isCancelled = true;
    };
  }, [
    FIREBASE_KEY,
    FIREBASE_AUTH_DOMAIN,
    FIREBASE_PROJECT_ID,
    FIREBASE_MSG_SENDER_ID,
    FIREBASE_APP_ID,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_VAPID_KEY,
    mutatePrefs,
    saveNotify,
    mode,
  ]);

  return null;
}