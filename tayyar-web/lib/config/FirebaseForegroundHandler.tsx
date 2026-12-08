"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useConfig } from "@/lib/context/configuration/configuration.context";
import { setupFirebase, onMessage } from "./firebase";
import { isAppMode, modeStorage, useAppMode } from "@/lib/mode";
import useToast from "@/lib/hooks/useToast";

const sanitizeNotificationTarget = (
  redirectUrl?: unknown,
  orderId?: unknown,
): string => {
  if (typeof redirectUrl === "string" && redirectUrl.trim()) {
    try {
      const parsed = new URL(redirectUrl.trim(), window.location.origin);
      if (parsed.origin === window.location.origin) {
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
      }
    } catch {
      // Ignore malformed redirect URLs and fall back below
    }
  }

  if (
    (typeof orderId === "string" || typeof orderId === "number") &&
    String(orderId).trim()
  ) {
    return `/order/${encodeURIComponent(String(orderId).trim())}/tracking`;
  }

  return "/profile/order-history";
};

export default function FirebaseForegroundHandler() {
  const router = useRouter();
  const locale = useLocale();
  const { showToast } = useToast();
  const { mode, switchMode } = useAppMode();
  const {
    FIREBASE_KEY,
    FIREBASE_AUTH_DOMAIN,
    FIREBASE_PROJECT_ID,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_MSG_SENDER_ID,
    FIREBASE_APP_ID,
  } = useConfig();

  useEffect(() => {
    if (typeof window === "undefined" || !window.isSecureContext) {
      return;
    }

    const isReady = Boolean(
      FIREBASE_KEY &&
        FIREBASE_AUTH_DOMAIN &&
        FIREBASE_PROJECT_ID &&
        FIREBASE_STORAGE_BUCKET &&
        FIREBASE_MSG_SENDER_ID &&
        FIREBASE_APP_ID,
    );

    if (!isReady) {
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

    let unsubscribe: (() => void) | undefined;

    try {
      const { messaging } = setupFirebase(firebaseConfig);

      unsubscribe = onMessage(messaging, (payload) => {
        const defaultTitle = locale === "ar" ? "إشعار جديد" : "Notification";
        const defaultBody =
          locale === "ar"
            ? "لديك تحديث جديد بخصوص طلبك."
            : "You have a new message!";

        const notificationTitle = payload.notification?.title || defaultTitle;
        const notificationBody = payload.notification?.body || defaultBody;
        const { redirectUrl, vendorMode, orderId } = payload.data || {};
        const target = sanitizeNotificationTarget(redirectUrl, orderId);
        const targetMode = isAppMode(vendorMode) ? vendorMode : mode;

        const navigateToTarget = async () => {
          if (targetMode !== mode) {
            modeStorage.set("pendingOrderNavigation", target);
            const switched = await switchMode(targetMode);
            if (!switched) return;
          }
          router.push(target);
        };

        showToast({
          type: "info",
          title: notificationTitle,
          message: notificationBody,
        });

        if ("Notification" in window && Notification.permission === "granted") {
          try {
            const notification = new Notification(notificationTitle, {
              body: notificationBody,
              icon: "/192.png",
            });

            notification.onclick = () => {
              window.focus();
              notification.close();
              void navigateToTarget();
            };
          } catch {
            // Mobile browsers (e.g. Android Chrome) restrict `new Notification()`
            // in favor of ServiceWorkerRegistration.showNotification; toast above still displays.
          }
        }
      });
    } catch (error) {
      console.warn("Foreground messaging unavailable:", error);
    }

    return () => {
      unsubscribe?.();
    };
  }, [
    FIREBASE_KEY,
    FIREBASE_AUTH_DOMAIN,
    FIREBASE_PROJECT_ID,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_MSG_SENDER_ID,
    FIREBASE_APP_ID,
    locale,
    mode,
    router,
    showToast,
    switchMode,
  ]);

  return null;
}