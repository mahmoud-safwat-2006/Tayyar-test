'use client';

// Core
import { useContext } from 'react';
import { useTranslations } from 'next-intl';

// Context
import { LayoutContext } from '@/lib/context/global/layout.context';

// Interface & Types
import {
  IGlobalComponentProps,
  ISidebarMenuItem,
  LayoutContextProps,
} from '@/lib/utils/interfaces';

// Icons
import {
  faCog,
  faHome,
  faSliders,
  faUpRightFromSquare,
  faWallet,
} from '@fortawesome/free-solid-svg-icons';
import { faHeadset } from '@fortawesome/free-solid-svg-icons/faHeadset';

// Hooks
import useCheckAllowedRoutes from '@/lib/hooks/useCheckAllowedRoutes';

// Components
import SidebarItem from './side-bar-item';

function getWebsiteUrl(): string | null {
  const envUrl = process.env.NEXT_PUBLIC_WEB_URL?.trim();
  if (
    envUrl &&
    (envUrl.startsWith('https://') ||
      envUrl.startsWith('http://') ||
      envUrl.startsWith('/'))
  ) {
    return envUrl;
  }
  return process.env.NODE_ENV !== 'production'
    ? 'http://localhost:3000/'
    : null;
}

function SuperAdminSidebar({ children }: IGlobalComponentProps) {
  // Contexts
  const { isSuperAdminSidebarVisible } =
    useContext<LayoutContextProps>(LayoutContext);

  return (
    <div className="relative dark:text-white">
      <aside
        id="app-sidebar"
        className={`box-border transform overflow-hidden transition-all duration-300 ease-in-out ${
          isSuperAdminSidebarVisible
            ? 'w-64 translate-x-0'
            : 'w-0 -translate-x-full rtl:translate-x-full'
        }`}
      >
        <nav
          className={`flex h-full flex-col border-e bg-white dark:bg-dark-950 dark:border-dark-600 dark:text-white shadow-sm transition-opacity duration-300 ${
            isSuperAdminSidebarVisible
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          <ul className="flex-1 ps-2">{children}</ul>
        </nav>
      </aside>
    </div>
  );
}

export default function MakeSidebar() {
  // Hooks
  const t = useTranslations();

  // Contexts
  const { isSuperAdminSidebarVisible } =
    useContext<LayoutContextProps>(LayoutContext);

  const websiteUrl = getWebsiteUrl();

  const generalSubMenu = useCheckAllowedRoutes([
    {
      text: 'Vendors',
      label: t('Vendors'),
      route: '/general/vendors',
      isParent: false,
    },
    {
      text: 'Stores',
      label: t('Stores'),
      route: '/general/stores',
      isParent: false,
    },
    {
      text: 'Riders',
      label: t('Riders'),
      route: '/general/riders',
      isParent: false,
    },
    {
      text: 'Users',
      label: t('Users'),
      route: '/general/users',
      isParent: false,
    },
    {
      text: 'Staff',
      label: t('Staff'),
      route: '/general/staff',
      isParent: false,
    },
  ]);

  const managementSubMenu = useCheckAllowedRoutes([
    {
      text: 'Configuration',
      label: t('Configuration'),
      route: '/management/configurations',
      isParent: false,
    },
    {
      text: 'Orders',
      label: t('Orders'),
      route: '/management/orders',
      isParent: false,
    },
    {
      text: 'Coupons',
      label: t('Coupons'),
      route: '/management/coupons',
      isParent: false,
    },
    {
      text: 'Cuisine',
      label: t('Cuisine'),
      route: '/management/cuisines',
      isParent: false,
    },
    {
      text: 'Shop Type',
      label: t('ShopType'),
      route: '/management/shop-types',
      isParent: false,
    },
    {
      text: 'Banners',
      label: t('Banners'),
      route: '/management/banners',
      isParent: false,
    },
    {
      text: 'Tipping',
      label: t('Tipping'),
      route: '/management/tippings',
      isParent: false,
    },
    {
      text: 'Commission Rate',
      label: t('Commission Rate'),
      route: '/management/commission-rates',
      isParent: false,
    },
    {
      text: 'Notification',
      label: t('Notification'),
      route: '/management/notifications',
      isParent: false,
    },
    {
      text: 'Audit Logs',
      label: t('Audit Logs'),
      route: '/audit-logs',
      isParent: false,
    },
  ]);

  const walletSubMenu = useCheckAllowedRoutes([
    {
      text: t('Transaction History'),
      label: t('Transaction History'),
      route: '/wallet/transaction-history',
      isParent: false,
    },
    {
      text: 'Withdrawal Request',
      label: t('Withdrawal Request'),
      route: '/wallet/withdraw-requests',
      isParent: false,
    },
    {
      text: t('Earnings'),
      label: t('Earnings'),
      route: '/wallet/earnings',
      isParent: false,
    },
  ]);

  const navBarItems: ISidebarMenuItem[] = [
    ...(websiteUrl
      ? [
          {
            text: 'My Website',
            label: t('My Website'),
            route: websiteUrl,
            isParent: true,
            icon: faUpRightFromSquare,
            isClickable: true,
            shouldOpenInNewTab: true,
          },
        ]
      : []),
    {
      text: 'Home',
      label: t('Home'),
      route: '/home',
      isParent: true,
      icon: faHome,
      isClickable: true,
    },
    {
      text: 'General',
      label: t('General'),
      route: '/general',
      isParent: true,
      icon: faCog,
      subMenu: generalSubMenu,
      shouldShow: function () {
        return this.subMenu ? this.subMenu.length > 0 : false;
      },
    },
    {
      text: 'Management',
      label: t('Management'),
      route: '/management',
      isParent: true,
      icon: faSliders,
      subMenu: managementSubMenu,
      shouldShow: function () {
        return this.subMenu ? this.subMenu.length > 0 : false;
      },
    },
    {
      text: 'Wallet',
      label: t('Wallet'),
      route: '/wallet',
      isParent: true,
      icon: faWallet,
      subMenu: walletSubMenu,
      shouldShow: function () {
        return this.subMenu ? this.subMenu.length > 0 : false;
      },
    },
    {
      text: 'CustomerSupport',
      label: t('CustomerSupport'),
      route: '/customerSupport',
      icon: faHeadset,
      isClickable: true,
      isParent: true,
    },
  ];

  return (
    <SuperAdminSidebar>
      <div className="h-[90vh] pb-4 overflow-y-auto overflow-x-hidden pe-2">
        {navBarItems.map((item, index) =>
          item.shouldShow && !item.shouldShow() ? null : (
            <SidebarItem
              key={item.key ?? index}
              expanded={isSuperAdminSidebarVisible}
              {...item}
            />
          )
        )}
      </div>
    </SuperAdminSidebar>
  );
}