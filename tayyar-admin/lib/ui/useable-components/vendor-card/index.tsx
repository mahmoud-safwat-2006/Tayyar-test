'use client';

// Core
import { useContext, useState } from 'react';
import { ApolloError, useMutation } from '@apollo/client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

// Icons
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faEdit,
  faEllipsisVertical,
  faEye,
  faShop,
  faTrash,
  faUser,
} from '@fortawesome/free-solid-svg-icons';

// Contexts & Hooks
import { VendorContext } from '@/lib/context/super-admin/vendor.context';
import { ToastContext } from '@/lib/context/global/toast.context';
import { useConfiguration } from '@/lib/hooks/useConfiguration';

// Interfaces & Constants
import { IVendorCardProps } from '@/lib/utils/interfaces';
import { SELECTED_VENDOR_EMAIL } from '@/lib/utils/constants';

// Methods
import { onUseLocalStorage } from '@/lib/utils/methods';

// GraphQL
import { DELETE_VENDOR, GET_VENDORS } from '@/lib/api/graphql';

// Components
import Image from '@/lib/ui/useable-components/safe-image';
import CustomDialog from '../delete-dialog';
import CustomPopupMenu from '../popup-menu';
import TextComponent from '../text-field';

export default function VendorCard({
  _id,
  email,
  uniqueId,
  totalRestaurants,
  name,
  image,
  isLast = false,
}: IVendorCardProps) {
  // Hooks
  const t = useTranslations();
  const router = useRouter();

  // Context
  const {
    vendorId,
    onSetVendorId,
    vendorResponse,
    onResetVendor,
    onSetVendorFormVisible,
  } = useContext(VendorContext);
  const { showToast } = useContext(ToastContext);
  const { ISPAID_VERSION } = useConfiguration();

  // States
  const [isPopupOpen, setPopupOpen] = useState<boolean>(false);
  const [isDeletePopupOpen, setDeletePopupOpen] = useState<boolean>(false);

  // API
  const [deleteVendor, { loading }] = useMutation(DELETE_VENDOR, {
    refetchQueries: [{ query: GET_VENDORS }],
    onCompleted: () => {
      showToast({
        type: 'success',
        title: t('Vendor Delete'),
        message: t('Vendor has been deleted successfully'),
      });

      onResetVendor(true);
      vendorResponse.refetch();
    },
    onError: ({ networkError, graphQLErrors }: ApolloError) => {
      showToast({
        type: 'error',
        title: t('Vendor Delete'),
        message:
          graphQLErrors[0]?.message ??
          networkError?.message ??
          t('Vendor Deletion  Failed'),
        duration: 2500,
      });
    },
  });

  // Handlers
  const onVendorCardClicked = (_vendorId: string) => {
    onSetVendorId(_vendorId);
    onUseLocalStorage('save', 'vendorId', _vendorId.toString());
    onUseLocalStorage('save', SELECTED_VENDOR_EMAIL, email);
  };

  const onHandlerEdit = () => {
    onSetVendorFormVisible(true, true);
  };

  const onHandleConfirmDeleteVendor = async () => {
    try {
      if (ISPAID_VERSION) {
        await deleteVendor({ variables: { id: vendorId || _id } });
        setDeletePopupOpen(false);
      } else {
        setDeletePopupOpen(false);
        showToast({
          type: 'error',
          title: t('You are using free version'),
          message: t('This Feature is only Available in Paid Version'),
        });
      }
    } catch {
      showToast({
        type: 'error',
        title: t('Vendor Delete'),
        message: t('Vendor delete failed'),
      });
    }
  };

  const onHandleHideDeleteVendor = () => {
    setDeletePopupOpen(false);
  };

  const onHandlerDelete = () => {
    setDeletePopupOpen(true);
  };

  const onHandlerView = () => {
    const targetId = vendorId || _id;
    if (targetId) onVendorCardClicked(targetId);
    const routeStack = ['Admin'];
    onUseLocalStorage('save', 'routeStack', JSON.stringify(routeStack));
    router.push('/admin/vendor/dashboard');
  };

  const isSelected = vendorId === _id;
  const initial = name?.trim()?.charAt(0).toUpperCase();

  return (
    <div
      onClick={(e: React.MouseEvent<HTMLDivElement>) => {
        if (!(e.target as HTMLElement).closest('.three-dots')) {
          onVendorCardClicked(_id);
        }
        setPopupOpen(false);
      }}
      className="relative"
    >
      <div
        className={`flex items-center ${
          isSelected ? 'bg-black dark:bg-dark-900' : 'bg-white dark:bg-dark-950'
        } cursor-pointer p-2 px-3`}
      >
        {image ? (
          <Image
            width={40}
            height={40}
            src={image}
            alt={name || t('Vendor')}
            className="me-3 h-10 w-10 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            className={`me-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-semibold ${
              isSelected
                ? 'bg-gray-700 text-white'
                : 'bg-gray-200 text-gray-700 dark:bg-dark-600 dark:text-white'
            }`}
            aria-label={name || t('Vendor')}
          >
            {initial || <FontAwesomeIcon icon={faUser} className="h-4 w-4" />}
          </span>
        )}

        <div className="flex flex-1 min-w-0 flex-col gap-y-1">
          <TextComponent
            className={`text-card-h3 flex flex-1 truncate text-xs ${
              isSelected ? 'text-white' : 'text-black dark:text-white'
            }`}
            text={name ?? t('Vendor')}
          />
          <TextComponent
            className={`text-card-h3 flex flex-1 truncate text-xs ${
              isSelected ? 'text-white' : 'text-black dark:text-white'
            }`}
            text={uniqueId ?? ''}
          />
          <TextComponent
            className={`card-h3 truncate ${
              isSelected ? 'text-white' : 'text-black dark:text-white'
            }`}
            text={email}
          />

          <div
            className={`flex w-fit items-center gap-x-2 rounded-md px-1.5 py-0.5 ${
              isSelected ? 'bg-primary-color' : 'bg-gray-100 dark:bg-dark-600'
            }`}
          >
            <FontAwesomeIcon
              icon={faShop}
              color={isSelected ? 'white' : 'black'}
              className={!isSelected ? 'dark:text-white' : ''}
              size="xs"
            />
            <span
              className={`card-h2 ${
                isSelected ? 'text-white' : 'text-black dark:text-white'
              }`}
            >
              {totalRestaurants}
            </span>
          </div>
        </div>

        <div className="three-dots relative">
          {isSelected && (
            <button
              type="button"
              aria-label="Vendor actions"
              className={`p-1 ${
                isPopupOpen ? 'text-gray-400' : 'text-white'
              } cursor-pointer hover:scale-105`}
              onClick={(e) => {
                e.stopPropagation();
                setPopupOpen((prev) => !prev);
              }}
            >
              <FontAwesomeIcon icon={faEllipsisVertical} />
            </button>
          )}
          {isPopupOpen && (
            <div
              className={`absolute end-2 top-6 z-20 ${
                isLast ? '-mt-36' : 'mt-1'
              }`}
            >
              <CustomPopupMenu
                close={() => setPopupOpen(false)}
                items={[
                  {
                    title: t('View'),
                    icon: faEye,
                    fn: onHandlerView,
                    data: vendorId,
                    color: 'text-gray-600 dark:text-white',
                  },
                  {
                    title: t('Edit'),
                    icon: faEdit,
                    fn: onHandlerEdit,
                    data: vendorId,
                    color: 'text-gray-600 dark:text-white',
                  },
                  {
                    title: t('Delete'),
                    icon: faTrash,
                    fn: onHandlerDelete,
                    data: null,
                    color: 'text-red-500',
                  },
                ]}
              />
            </div>
          )}
        </div>
      </div>

      <CustomDialog
        loading={loading}
        visible={isDeletePopupOpen}
        onHide={onHandleHideDeleteVendor}
        onConfirm={onHandleConfirmDeleteVendor}
      />
    </div>
  );
}