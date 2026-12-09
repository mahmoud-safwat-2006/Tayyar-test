'use client';

// Core
import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

// Icons
import {
  faBars,
  faChevronDown,
  faEllipsisV,
  faGlobe,
  faRightFromBracket,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

// UI Components
import { Menu } from 'primereact/menu';
import { MenuItem } from 'primereact/menuitem';
import CustomDialog from '@/lib/ui/useable-components/delete-dialog';
import TextIconClickable from '@/lib/ui/useable-components/text-icon-clickable';
import ThemeToggle from '@/lib/ui/useable-components/theme-button';

// Layout
import { LayoutContext } from '@/lib/context/global/layout.context';

// Hooks
import { useUserContext } from '@/lib/hooks/useUser';

// Interface/Types
import {
  ISingleVendorResponseGraphQL,
  LayoutContextProps,
} from '@/lib/utils/interfaces';
import { TLocale } from '@/lib/utils/types/locale';

// Constants
import { languageTypes } from '@/lib/utils/constants';

// Methods
import { onUseLocalStorage } from '@/lib/utils/methods';
import { setUserLocale } from '@/lib/utils/methods/locale';
import { clearStoredSessionState } from '@/lib/utils/methods/auth';
import { clearMetricsData } from '@/lib/utils/methods/security';

// Styles
import classes from './app-bar.module.css';
import { AppLogo } from '@/lib/utils/assets/svgs/logo';
import { useLocale, useTranslations } from 'next-intl';

// GraphQL
import { useApolloClient, useQuery } from '@apollo/client';
import { GET_VENDOR_BY_ID } from '@/lib/api/graphql';
import { OWNER_LOGOUT } from '@/lib/api/graphql/mutations/authentication';

const VendorAppTopbar = () => {
  // Hooks
  const t = useTranslations();
  const currentLocale = useLocale();
  const apolloClient = useApolloClient();
  const router = useRouter();
  const [, startTransition] = useTransition();

  // Local Storage
  const vendorId = onUseLocalStorage('get', 'vendorId');

  // States
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLogoutModalVisible, setLogoutModalVisible] = useState(false);

  // Refs
  const containerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<Menu>(null);
  const desktopLanguageMenuRef = useRef<Menu>(null);
  const mobileLanguageMenuRef = useRef<Menu>(null);

  // Context
  const { showVendorSidebar } = useContext<LayoutContextProps>(LayoutContext);
  const { user, setUser } = useUserContext();

  // Queries
  const { data: vendorData } = useQuery<
    ISingleVendorResponseGraphQL | undefined,
    { id: string }
  >(GET_VENDOR_BY_ID, {
    variables: {
      id: vendorId ?? '',
    },
    skip: !vendorId,
  });

  const displayName = user?.name || vendorData?.getVendor?.name || '';
  const avatarSrc = user?.image || vendorData?.getVendor?.image || '';
  const logoRedirectRoute =
    user?.userType === 'ADMIN' ? '/home' : '/admin/vendor/dashboard';

  // Handlers
  const onDevicePixelRatioChange = useCallback(() => {
    setIsMenuOpen(false);
    showVendorSidebar(false);
  }, [showVendorSidebar]);

  const handleClickOutside = (event: MouseEvent) => {
    if (
      containerRef.current &&
      !containerRef.current.contains(event.target as Node)
    ) {
      setIsMenuOpen(false);
    }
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

  const onRedirectToPage = (_route: string) => {
    setIsMenuOpen(false);
    router.push(_route);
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

  return (
    <div
      className={`dark:bg-dark-950 dark:text-white dark:border-dark-600 ${classes['layout-topbar']}`}
    >
      <div className="flex items-center gap-2 cursor-pointer">
        <div id="sidebar-opening-icon">
          <button
            type="button"
            aria-label="Toggle sidebar"
            className="p-2 rounded-md hover:bg-[#d8d8d837]"
            onClick={() => showVendorSidebar()}
          >
            <FontAwesomeIcon icon={faBars} />
          </button>
        </div>
        <div onClick={() => onRedirectToPage(logoRedirectRoute)}>
          <AppLogo />
        </div>
      </div>

      <div className="hidden items-center gap-2 md:flex">
        <div className="flex items-center">
          <ThemeToggle />
        </div>
        <div
          className="flex items-center gap-2 rounded-md p-2 hover:bg-[#d8d8d837] cursor-pointer"
          onClick={(event) => desktopLanguageMenuRef.current?.toggle(event)}
          aria-controls="vendor-desktop-language-menu"
          aria-haspopup
          title="Languages"
        >
          <FontAwesomeIcon icon={faGlobe} />

          <Menu
            model={languageMenuModel}
            popup
            ref={desktopLanguageMenuRef}
            id="vendor-desktop-language-menu"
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

        <div
          className="flex items-center gap-2 rounded-md p-2 hover:bg-[#d8d8d837] cursor-pointer"
          onClick={(event) => userMenuRef.current?.toggle(event)}
          aria-controls="vendor-user-profile-menu"
          aria-haspopup
        >
          <span className="max-w-36 truncate">{displayName}</span>

          {avatarSrc ? (
            <Image
              src={avatarSrc}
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
                label: t('Logout'),
                command: () => {
                  setLogoutModalVisible(true);
                },
              },
            ]}
            popup
            ref={userMenuRef}
            id="vendor-user-profile-menu"
            popupAlignment="right"
            className="dark:bg-dark-950 dark:border-dark-600 dark:text-white"
          />
        </div>
      </div>

      <div className="flex items-center gap-2 md:hidden">
        <div
          className="rounded-md p-2 hover:bg-[#d8d8d837] cursor-pointer"
          onClick={(event) => mobileLanguageMenuRef.current?.toggle(event)}
          aria-controls="vendor-mobile-language-menu"
          aria-haspopup
          title="Languages"
        >
          <FontAwesomeIcon icon={faGlobe} />
          <Menu
            model={languageMenuModel}
            popup
            ref={mobileLanguageMenuRef}
            id="vendor-mobile-language-menu"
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
          <div className="flex w-48 flex-col items-stretch gap-3">
            <div className="flex items-center gap-2 px-1">
              {avatarSrc ? (
                <Image
                  src={avatarSrc}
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
              <span className="truncate text-sm font-medium">{displayName}</span>
            </div>
            <div className="flex items-center justify-between px-1">
              <ThemeToggle />
            </div>
            <TextIconClickable
              onClick={() => {
                setIsMenuOpen(false);
                setLogoutModalVisible(true);
              }}
              title={t('Logout')}
              className="cursor-pointer justify-start"
              icon={faRightFromBracket}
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

VendorAppTopbar.displayName = 'VendorAppTopbar';

export default VendorAppTopbar;