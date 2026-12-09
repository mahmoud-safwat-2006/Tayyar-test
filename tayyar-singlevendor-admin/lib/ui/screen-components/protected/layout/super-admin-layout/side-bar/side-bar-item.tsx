'use client';

// Core
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

// Icons
import { faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

// Interface & Types
import { ISidebarMenuItem, SubMenuItemProps } from '@/lib/utils/interfaces';

// Methods & Constants
import { onUseLocalStorage } from '@/lib/utils/methods';
import { SELECTED_SIDEBAR_MENU } from '@/lib/utils/constants';

// Styles
import classes from './side-bar.module.css';

// This component is used to render the sub-menu items when hovered
function HoveredSubMenuItem({ icon, text, active }: SubMenuItemProps) {
  return (
    <div
      className={`my-3 rounded-md p-2 ${
        active
          ? 'bg-gray-300 dark:bg-dark-600 dark:text-white'
          : 'hover:bg-indigo-50 dark:hover:bg-dark-950 dark:text-white'
      }`}
    >
      <div className="flex items-center justify-center">
        {icon && (
          <span className="text-primary-500 h-6 w-6">
            <FontAwesomeIcon icon={icon} />
          </span>
        )}
        <span className="text-primary-500 ms-3 w-28 text-start">{text}</span>
        <div className="bg-primary-200 h-1" />
      </div>
    </div>
  );
}

function getSafeOpenUrl(route: string): string | null {
  const trimmed = route.trim();
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return null;
}

export default function SidebarItem({
  icon,
  text,
  label,
  expanded = false,
  subMenu = null,
  route,
  isParent,
  isClickable,
  shouldOpenInNewTab,
}: ISidebarMenuItem) {
  // States
  const [expandSubMenu, setExpandSubMenu] = useState(false);

  // Hooks
  const pathname = usePathname();
  const router = useRouter();

  // Effects
  useEffect(() => {
    if (!expanded) {
      setExpandSubMenu(false);
    }
  }, [expanded]);

  // Calculate the height of the sub-menu assuming each item is 40px tall
  const subMenuHeight =
    expandSubMenu && subMenu?.length
      ? `${(subMenu.length * 41.5 + 15).toString()}px`
      : 0;

  const isActive = Boolean(route && pathname.includes(route));
  const activeBgClass = isParent
    ? 'bg-primary-color text-white'
    : 'bg-secondary-color text-primary-color dark:text-white';
  const buttonStateClasses =
    isActive && !subMenu
      ? isClickable
        ? activeBgClass
        : 'text-[#71717A] hover:bg-secondary-color'
      : isActive
        ? activeBgClass
        : 'text-[#71717A] hover:bg-secondary-color';

  const selectedMenu =
    typeof window !== 'undefined'
      ? onUseLocalStorage('get', SELECTED_SIDEBAR_MENU)
      : null;

  return (
    <div className="mt-[0.4rem] flex flex-col">
      <div>
        <button
          type="button"
          className={`group relative flex w-full cursor-pointer items-center rounded-md px-3 py-2 transition-colors ${buttonStateClasses} ${
            !expanded ? 'hidden sm:flex' : ''
          } dark:text-white`}
          onClick={() => {
            if (!isParent || isClickable) {
              if (!route) return;
              if (shouldOpenInNewTab) {
                const safeUrl = getSafeOpenUrl(route);
                if (safeUrl) {
                  window.open(safeUrl, '_blank', 'noopener,noreferrer');
                }
              } else {
                router.push(route);
              }
              return;
            }

            setExpandSubMenu((curr) => expanded && !curr);
            onUseLocalStorage('save', SELECTED_SIDEBAR_MENU, text);
          }}
        >
          {icon && (
            <span className="card-h1 w-6 shrink-0">
              <FontAwesomeIcon icon={icon} />
            </span>
          )}

          <span
            className={`card-h2 ${
              isParent ? 'text-base' : 'text-sm'
            } overflow-hidden text-start transition-all ${
              expanded ? 'ms-3 w-44' : 'w-0'
            }`}
          >
            {label || text}
          </span>

          {subMenu && (
            <div
              className={`absolute end-2 h-4 w-4 ${
                expanded ? '' : 'top-2'
              } transition-all ${
                expandSubMenu ? 'rotate-90' : 'rotate-0 rtl:rotate-180'
              }`}
            >
              <FontAwesomeIcon icon={faChevronRight} />
            </div>
          )}

          {!expanded && (
            <div className="text-primary-500 invisible absolute start-full ms-6 -translate-x-3 rounded-md bg-indigo-100 px-2 py-1 text-sm opacity-20 transition-all group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 rtl:translate-x-3 dark:bg-dark-950 dark:border dark:border-dark-600 dark:text-white">
              {!subMenu
                ? label || text
                : subMenu.map((item, index) => (
                    <HoveredSubMenuItem
                      key={item.key ?? index}
                      text={item.label || item.text}
                      icon={item.icon}
                      active={Boolean(
                        item.route && pathname.includes(item.route)
                      )}
                    />
                  ))}
            </div>
          )}
        </button>
      </div>

      <ul
        className={`${classes['sub-menu']} relative ps-6`}
        style={{ height: subMenuHeight }}
      >
        <div className="absolute bottom-0 start-6 top-0 w-px bg-gray-300 dark:bg-dark-600" />

        {(expanded || selectedMenu === text) &&
          subMenu?.map((item, index) => {
            const isSubItemActive = Boolean(
              item.route && pathname.includes(item.route)
            );
            return (
              <li
                key={item.key ?? item.route ?? item.text ?? index}
                className="relative"
              >
                {isSubItemActive && (
                  <div className="absolute -start-[0.26rem] top-1/2 z-10 h-2 w-2 -translate-y-1/2 transform rounded-full bg-primary-dark" />
                )}
                <SidebarItem {...item} expanded={expanded} />
              </li>
            );
          })}
      </ul>
    </div>
  );
}