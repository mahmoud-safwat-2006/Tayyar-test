'use client';

// Core
import { useContext, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { initialize, isFirebaseSupported } from '@/firebase';
import { getToken, onMessage, Unsubscribe } from 'firebase/messaging';

// Context
import { LayoutContext } from '@/lib/context/global/layout.context';

// Components
import AppTopbar from '@/lib/ui/screen-components/protected/layout/super-admin-layout/app-bar';
import SuperAdminSidebar from '@/lib/ui/screen-components/protected/layout/super-admin-layout/side-bar';

// Interface
import { IProvider, LayoutContextProps } from '@/lib/utils/interfaces';

// Hooks
import { useUserContext } from '@/lib/hooks/useUser';
import { useConfiguration } from '@/lib/hooks/useConfiguration';

// GraphQL
import { UPLOAD_TOKEN } from '@/lib/api/graphql/queries/token';
import { useApolloClient } from '@apollo/client';

const Layout = ({ children }: IProvider) => {
  // Context
  const { isSuperAdminSidebarVisible } =
    useContext<LayoutContextProps>(LayoutContext);

  // Hooks
  const router = useRouter();
  const client = useApolloClient();
  const { user } = useUserContext();
  const {
    FIREBASE_AUTH_DOMAIN,
    FIREBASE_KEY,
    FIREBASE_PROJECT_ID,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_MSG_SENDER_ID,
    FIREBASE_APP_ID,
    FIREBASE_MEASUREMENT_ID,
    FIREBASE_VAPID_KEY,
  } = useConfiguration();

  // Side Effects
  useEffect(() => {
    if (
      !user?.userId ||
      !FIREBASE_KEY ||
      !FIREBASE_AUTH_DOMAIN ||
      !FIREBASE_PROJECT_ID ||
      !FIREBASE_STORAGE_BUCKET ||
      !FIREBASE_MSG_SENDER_ID ||
      !FIREBASE_APP_ID ||
      !FIREBASE_MEASUREMENT_ID
    ) {
      return;
    }

    let isCancelled = false;
    let unsubscribeOnMessage: Unsubscribe | undefined;

    const initializeFirebase = async () => {
      try {
        if (
          typeof window === 'undefined' ||
          typeof Notification === 'undefined' ||
          !(await isFirebaseSupported())
        ) {
          return;
        }

        let serviceWorkerRegistration: ServiceWorkerRegistration | undefined;
        if ('serviceWorker' in navigator) {
          const swParams = new URLSearchParams({
            apiKey: FIREBASE_KEY,
            authDomain: FIREBASE_AUTH_DOMAIN,
            projectId: FIREBASE_PROJECT_ID,
            storageBucket: FIREBASE_STORAGE_BUCKET,
            messagingSenderId: FIREBASE_MSG_SENDER_ID,
            appId: FIREBASE_APP_ID,
            measurementId: FIREBASE_MEASUREMENT_ID,
          });

          serviceWorkerRegistration = await navigator.serviceWorker.register(
            `/firebase-messaging-sw.js?${swParams.toString()}`
          );

          const activeWorker =
            serviceWorkerRegistration.active ||
            serviceWorkerRegistration.waiting ||
            serviceWorkerRegistration.installing;

          if (activeWorker) {
            activeWorker.postMessage({
              type: 'INIT_FIREBASE',
              config: {
                apiKey: FIREBASE_KEY,
                authDomain: FIREBASE_AUTH_DOMAIN,
                projectId: FIREBASE_PROJECT_ID,
                storageBucket: FIREBASE_STORAGE_BUCKET,
                messagingSenderId: FIREBASE_MSG_SENDER_ID,
                appId: FIREBASE_APP_ID,
                measurementId: FIREBASE_MEASUREMENT_ID,
              },
            });
          }
        }

        if (isCancelled) return;

        const messaging = initialize({
          FIREBASE_AUTH_DOMAIN,
          FIREBASE_KEY,
          FIREBASE_PROJECT_ID,
          FIREBASE_STORAGE_BUCKET,
          FIREBASE_MSG_SENDER_ID,
          FIREBASE_APP_ID,
          FIREBASE_MEASUREMENT_ID,
        });

        if (!messaging || isCancelled) return;

        const permission =
          Notification.permission === 'granted'
            ? 'granted'
            : await Notification.requestPermission();

        if (permission !== 'granted' || isCancelled) return;

        if (FIREBASE_VAPID_KEY) {
          const token = await getToken(messaging, {
            vapidKey: FIREBASE_VAPID_KEY,
            ...(serviceWorkerRegistration ? { serviceWorkerRegistration } : {}),
          });

          if (token && !isCancelled) {
            localStorage.setItem('messaging-token', token);

            await client.mutate({
              mutation: UPLOAD_TOKEN,
              variables: { id: user.userId, pushToken: token },
            });
          }
        }

        if (isCancelled) return;

        unsubscribeOnMessage = onMessage(messaging, (payload) => {
          const title = payload.notification?.title || payload.data?.title;
          const body = payload.notification?.body || payload.data?.body;
          if (!title && !body) return;

          const notification = new Notification(title ?? '', {
            body,
            icon: '/favicon.png',
          });

          const rawRedirect = payload.data?.redirectUrl || '/home';
          const safeRedirect =
            typeof rawRedirect === 'string' && rawRedirect.startsWith('/')
              ? rawRedirect
              : '/home';

          notification.onclick = () => {
            notification.close();
            window.focus();
            router.push(safeRedirect);
          };
        });
      } catch {
        // Ignore initialization or push registration errors when backend/config is unavailable
      }
    };

    initializeFirebase();

    return () => {
      isCancelled = true;
      unsubscribeOnMessage?.();
    };
  }, [
    user?.userId,
    FIREBASE_AUTH_DOMAIN,
    FIREBASE_KEY,
    FIREBASE_PROJECT_ID,
    FIREBASE_STORAGE_BUCKET,
    FIREBASE_MSG_SENDER_ID,
    FIREBASE_APP_ID,
    FIREBASE_MEASUREMENT_ID,
    FIREBASE_VAPID_KEY,
    client,
    router,
  ]);

  return (
    <div className="layout-main bg-white dark:bg-dark-950 dark:text-white">
      <div className="layout-top-container">
        <AppTopbar />
      </div>
      <div className="layout-main-container">
        <div className="relative start-0 z-50">
          <SuperAdminSidebar />
        </div>
        <div
          className={`h-auto max-w-[100vw] dark:bg-dark-950 ${isSuperAdminSidebarVisible ? 'w-[calc(100vw-260px)]' : 'w-full'}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
};

export default Layout;