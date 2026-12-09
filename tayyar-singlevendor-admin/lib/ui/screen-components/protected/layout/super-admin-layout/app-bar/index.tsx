'use client';

// Core
import { usePathname, useRouter } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import Image from 'next/image';
import Link from 'next/link';

// Icons
import {
  faBell,
  faChevronDown,
  faEllipsisV,
  faMap,
  faTruck,
  faRightFromBracket,
  faBars,
  faGlobe,
  faFaceFrown,
  faGear,
  faArrowUpRightFromSquare,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { useTheme } from 'next-themes';

// UI Components
import TextIconClickable from '@/lib/ui/useable-components/text-icon-clickable';
import CustomDialog from '@/lib/ui/useable-components/delete-dialog';

// PrimeReact
import { Menu } from 'primereact/menu';
import { MenuItem } from 'primereact/menuitem';
import { Skeleton } from 'primereact/skeleton';

// Layout
import { LayoutContext } from '@/lib/context/global/layout.context';

// Hooks
import { useUserContext } from '@/lib/hooks/useUser';

// Interface/Types
import { LayoutContextProps } from '@/lib/utils/interfaces';
import { IWebNotification } from '@/lib/utils/interfaces/notification.interface';

// Constants
import { languageTypes } from '@/lib/utils/constants';

// Methods
import { timeAgo } from '@/lib/utils/methods/timeAgo';
import { setUserLocale } from '@/lib/utils/methods/locale';
import { clearStoredSessionState } from '@/lib/utils/methods/auth';
import { clearMetricsData } from '@/lib/utils/methods/security';

// Styles
import classes from './app-bar.module.css';
import { AppLogo } from '@/lib/utils/assets/svgs/logo';
import { useLocale, useTranslations } from 'next-intl';
import { TLocale } from '@/lib/utils/types/locale';

// GraphQL
import {
  useApolloClient,
  useMutation,
  useQuery,
  useSubscription,
} from '@apollo/client';
import { RIDER_UPDATED_SUBSCRIPTION } from '@/lib/api/graphql/subscription/rider-subscription';
import {
  GET_WEB_NOTIFICATIONS,
  MARK_WEB_NOTIFICATIONS_AS_READ,
} from '@/lib/api/graphql';
import { OWNER_LOGOUT } from '@/lib/api/graphql/mutations/authentication';
import ThemeToggle from '@/lib/ui/useable-components/theme-button';

function getSafeExternalUrl(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return null;
}

function getSafeInternalRoute(
  rawRoute: string | null | undefined,
  fallback: string
): string {
  if (typeof rawRoute === 'string' && rawRoute.startsWith('/')) {
    return rawRoute;
  }
  return fallback;
}

const multivendorAdminUrl = getSafeExternalUrl(
  process.env.NEXT_PUBLIC_MULTIVENDOR_ADMIN_URL
);

const AppTopbar = () => {
  // States
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNtfnOpen, setIsNtfnOpen] = useState(false);
  const [isLogoutModalVisible, setLogoutModalVisible] = useState(false);
  const [notifications, setNotifications] = useState<IWebNotification[]>([]);

  // Hooks
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const [, startTransition] = useTransition();
  const currentLocale = useLocale();
  const { resolvedTheme } = useTheme();
  const isDarkMode = resolvedTheme === 'dark';
  const apolloClient = useApolloClient();

  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<Menu>(null);
  const ntfnDropdownRef = useRef<HTMLDivElement>(null);
  const desktopLanguageMenuRef = useRef<Menu>(null);
  const mobileLanguageMenuRef = useRef<Menu>(null);

  // Context
  const { showSuperAdminSidebar } =
    useContext<LayoutContextProps>(LayoutContext);
  const { user, setUser } = useUserContext();

  // Query
  const { loading, refetch } = useQuery(GET_WEB_NOTIFICATIONS, {
    fetchPolicy: 'network-only',
    onCompleted: (data) => {
      setNotifications(data?.webNotifications ?? []);
    },
  });

  // Subscriptions
  useSubscription(RIDER_UPDATED_SUBSCRIPTION, {
    fetchPolicy: 'network-only',
    onData: async () => {
      try {
        const result = await refetch();
        setNotifications(result?.data?.webNotifications ?? []);
      } catch {
        // Ignore transient notification refresh errors
      }
    },
  });

  // Mutation
  const [markAllAsRead] = useMutation(MARK_WEB_NOTIFICATIONS_AS_READ, {
    refetchQueries: [{ query: GET_WEB_NOTIFICATIONS }],
    onCompleted: (data) => {
      setNotifications(data?.markWebNotificationsAsRead ?? []);
    },
  });

  const unreadCount = notifications.filter((ntfn) => !ntfn.read).length;

  // Handlers
  const toggleDropdown = () => {
    setIsNtfnOpen((prevState) => {
      const nextState = !prevState;
      if (nextState && unreadCount > 0) {
        void markAllAsRead();
      }
      return nextState;
    });
  };

  const onDevicePixelRatioChange = useCallback(() => {
    setIsMenuOpen(false);
    showSuperAdminSidebar(false);
  }, [showSuperAdminSidebar]);

  const shouldShow = (permission: string) => {
    if (user && user.userType === 'STAFF') {
      return Boolean(user.permissions?.includes(permission));
    }
    return true;
  };

  const handleClickOutside = (event: MouseEvent) => {
    if (
      containerRef.current &&
      !containerRef.current.contains(event.target as Node)
    ) {
      setIsMenuOpen(false);
    }
  };

  const onRedirectToPage = (_route: string) => {
    setIsMenuOpen(false);
    router.push(_route);
  };

  const onConfirmLogout = async () => {
    try {
      await apolloClient
        .mutate({ mutation: OWNER_LOGOUT })
        .catch(() => undefined);
      setUser(null);
      clearStoredSessionState();
      clearMetricsData();
      await apolloClient.clearStore();
    } catch {
      // Proceed with redirect even if Apollo store clear rejects
    } finally {
      setLogoutModalVisible(false);
      router.replace('/authentication/login');
    }
  };

  const onLocaleChange = (value: string) => {
    const locale: TLocale = value === 'ar' ? 'ar' : 'en';
    startTransition(() => {
      void setUserLocale(locale).then(() => {
        router.refresh();
      });
    });
  };

  // Use Effects
  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', onDevicePixelRatioChange);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', onDevicePixelRatioChange);
    };
  }, [onDevicePixelRatioChange]);

  useEffect(() => {
    const handleNotificationClickOutside = (event: MouseEvent) => {
      if (
        ntfnDropdownRef.current &&
        !ntfnDropdownRef.current.contains(event.target as Node) &&
        !(event.target as HTMLElement).closest('.fa-bell')
      ) {
        setIsNtfnOpen(false);
      }
    };

    document.addEventListener('mousedown', handleNotificationClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleNotificationClickOutside);
    };
  }, []);

  // Language Menu Model
  const languageMenuModel: MenuItem[] = languageTypes.map((lang) => ({
    label: lang.value.toUpperCase(),
    template(item: MenuItem) {
      return (
        <div
          className={`hover:bg-primary-color hover:text-white ${
            currentLocale === lang.code ? 'bg-primary-color text-white' : ''
          } p-2 cursor-pointer`}
          onClick={() => onLocaleChange(lang.code)}
        >
          {item.label}
        </div>
      );
    },
    command: () => {
      onLocaleChange(lang.code);
    },
  }));

  return (
    <div
      className={`dark:bg-dark-950 dark:text-white dark:border-dark-600 ${classes['layout-topbar']}`}
    >
      <div className="flex shrink-0 items-center cursor-pointer gap-2">
        <div id="sidebar-opening-icon">
          <button
            type="button"
            aria-label="Toggle sidebar"
            onClick={() => showSuperAdminSidebar()}
          >
            <FontAwesomeIcon icon={faBars} />
          </button>
        </div>
        <div onClick={() => onRedirectToPage('/home')}>
          <AppLogo />
        </div>
      </div>

      <div className="hidden min-w-0 items-center gap-5 md:flex">
        {shouldShow('Zone') && (
          <TextIconClickable
            icon={faMap}
            title={t('Zone')}
            className={
              pathname === '/zone'
                ? 'rounded bg-primary-color text-white'
                : 'bg-transparent hover:rounded hover:bg-secondary-color dark:hover:text-black'
            }
            iconStyles={{
              color: pathname === '/zone' || isDarkMode ? 'white' : 'gray',
            }}
            onClick={() => onRedirectToPage('/zone')}
          />
        )}
        {shouldShow('Dispatch') && (
          <TextIconClickable
            icon={faTruck}
            title={t('Dispatch')}
            className={
              pathname === '/dispatch'
                ? 'rounded bg-primary-color text-white'
                : 'bg-transparent hover:rounded hover:bg-secondary-color dark:hover:text-black'
            }
            iconStyles={{
              color: pathname === '/dispatch' || isDarkMode ? 'white' : 'gray',
            }}
            onClick={() => onRedirectToPage('/dispatch')}
          />
        )}
        {multivendorAdminUrl && (
          <a
            href={multivendorAdminUrl}
            target={multivendorAdminUrl.startsWith('http') ? '_blank' : undefined}
            rel={
              multivendorAdminUrl.startsWith('http')
                ? 'noopener noreferrer'
                : undefined
            }
            className="inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-md border border-gray-200 px-2.5 text-sm font-medium text-gray-700 transition-colors hover:border-primary-color hover:bg-secondary-color hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-color focus-visible:ring-offset-2 dark:border-dark-600 dark:text-white dark:hover:border-primary-color dark:hover:bg-dark-600"
            aria-label="Multi Vendor Admin"
            title="Multi Vendor Admin"
          >
            <FontAwesomeIcon
              icon={faArrowUpRightFromSquare}
              className="h-3.5 w-3.5"
            />
            <span className="hidden xl:inline">Multi Vendor Admin</span>
          </a>
        )}
        <div className="relative z-50">
          <FontAwesomeIcon
            icon={faBell}
            className="cursor-pointer text-gray-600 dark:text-white hover:text-black"
            onClick={toggleDropdown}
            title={t('Notifications')}
          />
          {!loading && unreadCount > 0 && (
            <span className="absolute text-xs top-[-4px] right-[-8px] w-4 h-4 flex justify-center items-center rounded-full bg-red-500 text-white">
              {unreadCount}
            </span>
          )}

          {isNtfnOpen && (
            <div
              ref={ntfnDropdownRef}
              className="absolute flex select-none flex-col pb-2 top-5 end-0 mt-2 w-72 bg-white dark:bg-dark-950 shadow-xl rounded-md border dark:border-dark-600 dark:text-white"
            >
              <p className="select-none text-center font-medium p-2 shadow-sm">
                {t('Notifications')}
              </p>

              <ul className="flex flex-col gap-1 pt-2 overflow-y-auto max-h-[368px]">
                {loading ? (
                  [1, 2, 3].map((_, index) => (
                    <div className="px-3" key={index}>
                      <Skeleton width="100%" height="52px" className="px-2" />
                    </div>
                  ))
                ) : notifications.length === 0 ? (
                  <div className="flex p-2 gap-2 justify-center items-center">
                    <li className="text-center text-gray-500">
                      No notifications yet
                    </li>
                    <FontAwesomeIcon
                      icon={faFaceFrown}
                      className="cursor-pointer"
                      color="gray"
                      onClick={() => {
                        setIsNtfnOpen(false);
                        onRedirectToPage('/management/notifications');
                      }}
                    />
                  </div>
                ) : (
                  notifications.map((notification, index) => (
                    <Link
                      key={notification._id ?? index}
                      className={`p-2 mx-3 rounded-md text-sm cursor-pointer ${
                        notification.read
                          ? 'text-black dark:text-white'
                          : 'text-[#484848] dark:text-white bg-secondary-color dark:bg-dark-600'
                      } hover:bg-gray-300 dark:hover:bg-dark-500`}
                      href={getSafeInternalRoute(
                        notification.navigateTo,
                        '/management/notifications'
                      )}
                      onClick={() => {
                        if (unreadCount > 0) {
                          void markAllAsRead();
                        }
                        setIsNtfnOpen(false);
                      }}
                    >
                      <p>{notification.body}</p>
                      <p className="text-xs text-gray-400">
                        {timeAgo(+notification.createdAt)}
                      </p>
                    </Link>
                  ))
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <div className="flex items-center">
            <ThemeToggle />
          </div>
          <div
            className="flex items-center gap-2 rounded-md p-2 hover:bg-[#d8d8d837] cursor-pointer"
            onClick={(event) => desktopLanguageMenuRef.current?.toggle(event)}
            aria-controls="desktop-language-menu"
            aria-haspopup
            title="Languages"
          >
            <FontAwesomeIcon icon={faGlobe} />

            <Menu
              model={languageMenuModel}
              popup
              ref={desktopLanguageMenuRef}
              id="desktop-language-menu"
              popupAlignment="right"
              className="dark:bg-dark-950 dark:border-dark-600 dark:text-white"
            />
          </div>

          <div
            className="flex items-center gap-2 rounded-md p-2 hover:bg-[#d8d8d837] cursor-pointer"
            onClick={(event) => userMenuRef.current?.toggle(event)}
            aria-controls="user-profile-menu"
            aria-haspopup
          >
            <span className="hidden max-w-32 truncate xl:inline">
              {user?.name ?? ''}
            </span>

            {user?.image ? (
              <Image
                src={user.image}
                alt={t('profile-img')}
                height={32}
                width={32}
                className="h-8 w-8 select-none rounded-full object-cover"
              />
            ) : (
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-gray-200 text-gray-600 dark:bg-dark-600 dark:text-white"
                aria-label={t('profile-img')}
              >
                <FontAwesomeIcon icon={faUser} className="h-4 w-4" />
              </span>
            )}

            <FontAwesomeIcon icon={faChevronDown} />
            <Menu
              model={[
                {
                  label: 'Settings',
                  command: () => {
                    router.push('/settings');
                  },
                },
                {
                  label: t('Logout'),
                  command: () => {
                    setLogoutModalVisible(true);
                  },
                },
              ]}
              popup
              ref={userMenuRef}
              id="user-profile-menu"
              popupAlignment="right"
              className="dark:bg-dark-950 dark:border-dark-600 dark:text-white"
            />
          </div>
        </div>
      </div>

      <div className="flex md:hidden items-center gap-3">
        <div
          className="rounded-md p-2 hover:bg-[#d8d8d837] cursor-pointer"
          onClick={(event) => mobileLanguageMenuRef.current?.toggle(event)}
          aria-controls="mobile-language-menu"
          aria-haspopup
          title="Languages"
        >
          <FontAwesomeIcon icon={faGlobe} />
          <Menu
            model={languageMenuModel}
            popup
            ref={mobileLanguageMenuRef}
            id="mobile-language-menu"
            popupAlignment="right"
            className="
              [&_.p-menu-list]:max-h-72
              [&_.p-menu-list]:overflow-y-auto
              [&_.p-menu-list]:scrollbar-thin
              shadow-lg
              dark:bg-dark-950 dark:border-dark-600 dark:text-white
            "
          />
        </div>

        <button
          type="button"
          aria-label="Open menu"
          className="p-2 rounded-md hover:bg-[#d8d8d837]"
          onClick={() => setIsMenuOpen((prev) => !prev)}
        >
          <FontAwesomeIcon icon={faEllipsisV} />
        </button>
      </div>

      {isMenuOpen && (
        <div
          className="absolute end-4 top-12 z-50 rounded-lg bg-white dark:bg-dark-950 p-4 shadow-lg dark:border dark:border-dark-600 dark:text-white"
          ref={containerRef}
        >
          <div className="flex w-56 max-w-[calc(100vw-4rem)] flex-col items-stretch gap-3">
            {shouldShow('Notification') && (
              <TextIconClickable
                className="justify-start"
                icon={faBell}
                title={t('Notifications')}
                iconStyles={{
                  color: isDarkMode ? 'white' : 'gray',
                }}
                onClick={() => onRedirectToPage('/management/notifications')}
              />
            )}
            {shouldShow('Zone') && (
              <TextIconClickable
                className="justify-start"
                icon={faMap}
                title={t('Zone')}
                iconStyles={{
                  color: pathname === '/zone' || isDarkMode ? 'white' : 'gray',
                }}
                onClick={() => onRedirectToPage('/zone')}
              />
            )}
            {shouldShow('Dispatch') && (
              <TextIconClickable
                className="justify-start"
                icon={faTruck}
                title={t('Dispatch')}
                iconStyles={{
                  color:
                    pathname === '/dispatch' || isDarkMode ? 'white' : 'gray',
                }}
                onClick={() => onRedirectToPage('/dispatch')}
              />
            )}
            {multivendorAdminUrl && (
              <a
                href={multivendorAdminUrl}
                target={
                  multivendorAdminUrl.startsWith('http') ? '_blank' : undefined
                }
                rel={
                  multivendorAdminUrl.startsWith('http')
                    ? 'noopener noreferrer'
                    : undefined
                }
                className="inline-flex min-h-11 w-full items-center gap-3 rounded-md bg-gray-50 px-3 text-sm font-medium text-gray-800 transition-colors hover:bg-secondary-color focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-color focus-visible:ring-offset-2 dark:bg-dark-600 dark:text-white dark:hover:bg-dark-500"
                onClick={() => setIsMenuOpen(false)}
              >
                <FontAwesomeIcon
                  icon={faArrowUpRightFromSquare}
                  className="h-4 w-4 shrink-0"
                />
                <span>Multi Vendor Admin</span>
              </a>
            )}
            <TextIconClickable
              icon={faGear}
              title="Settings"
              className="justify-start"
              iconStyles={{
                color:
                  pathname === '/settings' || isDarkMode ? 'white' : 'gray',
              }}
              onClick={() => onRedirectToPage('/settings')}
            />
            <div className="flex items-center justify-between px-2">
              <ThemeToggle />
            </div>
            <TextIconClickable
              className="cursor-pointer justify-start"
              icon={faRightFromBracket}
              title={t('Logout')}
              onClick={() => {
                setIsMenuOpen(false);
                setLogoutModalVisible(true);
              }}
            />
          </div>
        </div>
      )}

      <CustomDialog
        title={t('Logout Confirmation')}
        message={t('Are you sure you want to logout?')}
        visible={isLogoutModalVisible}
        onHide={() => setLogoutModalVisible(false)}
        onConfirm={onConfirmLogout}
        loading={false}
        buttonConfig={{
          primaryButtonProp: { label: t('Yes'), icon: 'pi pi-check' },
          secondaryButtonProp: { label: t('Cancel'), icon: 'pi pi-times' },
        }}
      />
    </div>
  );
};

AppTopbar.displayName = 'AppTopbar';

export default AppTopbar;