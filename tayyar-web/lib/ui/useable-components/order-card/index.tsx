"use client";

import { useCallback, useState, type FC } from "react";
import { Rating } from "primereact/rating";
import Image, {
  FALLBACK_IMAGE_SRC,
} from "@/lib/ui/useable-components/safe-image";
import { twMerge } from "tailwind-merge";
import {
  IAddon,
  IAddonOption,
  IItem,
  IOrder,
  IOrderCardProps,
} from "@/lib/utils/interfaces/orders.interface";
import { formatDate, formatDateAndTime } from "@/lib/utils/methods/helpers";
import CustomIconButton from "../custom-icon-button";
import OrderItems from "../order-items";
import { useLocale, useTranslations } from "next-intl";
import CustomDialog from "../custom-dialog";
import useUser from "@/lib/hooks/useUser";
import { CartItem } from "@/lib/context/User/User.context";
import { useConfig } from "@/lib/context/configuration/configuration.context";
import { formatEtaWindow } from "@/lib/utils/methods/order-eta";
import { modeStorage, useAppMode } from "@/lib/mode";

type ReorderItem = IItem & {
  specialInstructions?: string;
};

const generateCartKey = (): string => {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

const getItemKey = (item: IItem, index: number): string =>
  item._id || item.id || `order-item-${index}`;

const toSafeNumber = (value: unknown): number => {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(num, 0) : 0;
};

const OrderCard: FC<IOrderCardProps> = ({
  order,
  type,
  className,
  handleTrackOrderClicked,
  handleReOrderClicked,
  handleRateOrderClicked,
}) => {
  const t = useTranslations();
  const locale = useLocale();
  const isArabic = locale === "ar";
  const { CURRENCY_SYMBOL } = useConfig();
  const { mode, isSingleVendor } = useAppMode();
  const currencySymbol = CURRENCY_SYMBOL || "EGP";

  const etaWindow = formatEtaWindow(order.eta);
  const activeStatusText = (() => {
    if (order.isPickedUp) {
      return isArabic ? "طلب استلام من الفرع" : "Collection order";
    }
    switch (order.orderStatus) {
      case "PENDING":
        return isArabic
          ? "في انتظار تأكيد المتجر"
          : "Waiting for store confirmation";
      case "ACCEPTED":
        if (etaWindow) {
          return isArabic
            ? `جارٍ التحضير · ${etaWindow}`
            : `Preparing · ${etaWindow}`;
        }
        return isArabic ? "جارٍ تحضير طلبك" : "Preparing your order";
      case "ASSIGNED":
        if (etaWindow) {
          return isArabic
            ? `تم تعيين المندوب · ${etaWindow}`
            : `Rider assigned · ${etaWindow}`;
        }
        return isArabic ? "تم تعيين المندوب" : "Rider assigned";
      case "PICKED":
        if (etaWindow) {
          return isArabic
            ? `في الطريق إليك · ${etaWindow}`
            : `On the way · ${etaWindow}`;
        }
        return isArabic ? "طلبك في الطريق" : "Your order is on the way";
      default:
        return null;
    }
  })();

  const [isDialogVisible, setIsDialogVisible] = useState(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<IOrder | null>(null);
  const [showClearCartDialog, setShowClearCartDialog] = useState(false);
  const [pendingReorderItems, setPendingReorderItems] = useState<ReorderItem[]>(
    [],
  );

  const handleTrackOrder = (targetOrder: IOrder) => {
    handleTrackOrderClicked?.(
      isSingleVendor ? targetOrder?.orderId : targetOrder?._id,
    );
  };

  const { cart, setCart, setCartRestaurant } = useUser();

  const handleReorder = useCallback((targetOrder: IOrder) => {
    setSelectedOrder(targetOrder);
    setSelectedItems(
      targetOrder.items?.map((item, idx) => getItemKey(item, idx)) || [],
    );
    setIsDialogVisible(true);
  }, []);

  function cleanReorderItems(items: ReorderItem[]): CartItem[] {
    return items.map((item) => {
      const optionTitles: string[] = [];
      let totalPrice = toSafeNumber(item.variation?.price);

      (item.addons ?? []).forEach((addon: IAddon) => {
        (addon.options ?? []).forEach((option: IAddonOption) => {
          if (option.title) {
            optionTitles.push(option.title);
          }
          totalPrice += toSafeNumber(option.price);
        });
      });

      const variationTitle = item.variation?.title ?? "";

      return {
        _id: item.food ?? item._id ?? "",
        key: generateCartKey(),
        quantity: Math.max(toSafeNumber(item.quantity), 1),
        variation: {
          _id:
            item.variation?._id ?? item.variation?.id ?? "defaultVariationId",
        },
        addons: (item.addons ?? []).map((addon: IAddon) => ({
          _id: addon._id ?? addon.id ?? "",
          options: (addon.options ?? []).map((opt: IAddonOption) => ({
            _id: opt._id ?? opt.id ?? "",
            title: opt.title,
          })),
        })),
        image: item.image || FALLBACK_IMAGE_SRC,
        foodTitle: item.title ?? "",
        variationTitle,
        optionTitles,
        price: totalPrice.toFixed(2),
        specialInstructions: item.specialInstructions ?? "",
        title: variationTitle
          ? `${item.title ?? ""} (${variationTitle})`
          : (item.title ?? ""),
      };
    });
  }

  const handleCloseDialog = () => {
    setIsDialogVisible(false);
    setSelectedOrder(null);
    setSelectedItems([]);
  };

  const processReorder = (itemsToReorder: ReorderItem[]) => {
    if (!selectedOrder || itemsToReorder.length === 0) return;

    const cleanedItems = cleanReorderItems(itemsToReorder);

    setCart((prevCart) => {
      const updatedCart = [...(prevCart || []), ...cleanedItems];
      if (typeof window !== "undefined") {
        if (updatedCart.length === 0) {
          modeStorage.remove("cartItems", mode);
          modeStorage.remove("restaurant", mode);
        } else {
          modeStorage.set("cartItems", JSON.stringify(updatedCart), mode);
          setCartRestaurant(selectedOrder.restaurant?._id ?? "");
          modeStorage.set(
            "restaurant-slug",
            selectedOrder.restaurant?.slug || "",
            mode,
          );
          modeStorage.set(
            "currentShopType",
            selectedOrder.restaurant?.shopType === "grocery"
              ? "store"
              : "restaurant",
            mode,
          );
          try {
            modeStorage.set(
              "restaurantData",
              JSON.stringify(selectedOrder.restaurant || {}),
              mode,
            );
          } catch (error) {
            console.error("Error saving restaurant data to storage:", error);
          }
        }
      }
      return updatedCart;
    });

    handleReOrderClicked?.(
      selectedOrder.restaurant?._id ?? "",
      selectedOrder.restaurant?.slug ?? "",
      selectedOrder.restaurant?.shopType ?? "",
    );

    handleCloseDialog();
  };

  const handleConfirmReorder = () => {
    if (!selectedOrder) return;

    const itemsToReorder = (selectedOrder.items ?? []).filter((item, idx) =>
      selectedItems.includes(getItemKey(item, idx)),
    );

    if (itemsToReorder.length === 0) return;

    const currentCartRestaurant = modeStorage.get("restaurant", mode);
    if (
      cart.length > 0 &&
      currentCartRestaurant &&
      selectedOrder.restaurant?._id !== currentCartRestaurant
    ) {
      setPendingReorderItems(itemsToReorder);
      setShowClearCartDialog(true);
      return;
    }

    processReorder(itemsToReorder);
  };

  const handleClearCartAndReorder = () => {
    setCart([]);
    if (typeof window !== "undefined") {
      modeStorage.remove("cartItems", mode);
      if (selectedOrder) {
        try {
          modeStorage.set(
            "restaurantData",
            JSON.stringify(selectedOrder.restaurant || {}),
            mode,
          );
        } catch (error) {
          console.error("Error saving restaurant data to storage:", error);
        }
      }
    }

    processReorder(pendingReorderItems);
    setShowClearCartDialog(false);
    setPendingReorderItems([]);
  };

  const handleCloseClearCartDialog = () => {
    setShowClearCartDialog(false);
    setPendingReorderItems([]);
  };

  const handleRateOrder = () => {
    handleRateOrderClicked?.(order?._id);
  };

  const calculateSelectedTotal = (
    targetOrder: IOrder,
    selected: string[],
  ): string => {
    return (
      targetOrder.items
        ?.filter((item, idx) => selected.includes(getItemKey(item, idx)))
        .reduce((sum, item) => {
          const addonTotal = (item.addons ?? []).reduce((addonSum, addon) => {
            return (
              addonSum +
              (addon.options ?? []).reduce((optionSum, option) => {
                return optionSum + toSafeNumber(option.price);
              }, 0)
            );
          }, 0);
          return (
            sum +
            (toSafeNumber(item.variation?.price) + addonTotal) *
              toSafeNumber(item.quantity)
          );
        }, 0)
        .toFixed(2) ?? "0.00"
    );
  };

  return (
    <div
      className={twMerge(
        "p-6 dark:bg-gray-900 dark:border-gray-700",
        className,
      )}
    >
      <div className="flex flex-col md:flex-row gap-4">
        {/* Restaurant Info */}
        <div className="flex items-start gap-4 flex-1">
          <div className="w-16 h-16 relative flex-shrink-0">
            <Image
              src={order?.restaurant?.image || FALLBACK_IMAGE_SRC}
              alt={order?.restaurant?.name || t("restaurant_label")}
              width={64}
              height={64}
              className="rounded-md object-cover w-full h-full"
            />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-lg dark:text-gray-100">
              {order?.restaurant?.name}
            </h3>
            {type === "active" && (
              <p className="text-gray-600 dark:text-gray-300 text-sm">
                {(order?.items && order.items[0]?.title) || ""}
              </p>
            )}
            {type === "active" ? (
              <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 mt-1">
                <i
                  aria-hidden
                  className="fa-solid fa-clock text-gray-400 dark:text-gray-500"
                />
                {activeStatusText && <span>{activeStatusText}</span>}
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-white mt-1">
                  <i aria-hidden className="fa-solid fa-calendar-alt text-gray-400" />
                  <span>
                    {order?.deliveredAt
                      ? `${t("delivered_on")} ${formatDateAndTime(order.deliveredAt)}`
                      : order?.cancelledAt
                        ? `${t("cancelled_on")} ${formatDate(order.cancelledAt)}`
                        : t("cancelled")}
                  </span>
                </div>
                <div className="text-sm text-gray-600 mt-1 dark:text-white">
                  {t("order_number")} #{order.orderId?.substring(0, 8)}
                </div>
                <OrderItems order={order} />
              </>
            )}
          </div>
        </div>

        {/* Price and Action */}
        <div className="flex md:flex-col md:items-end justify-between gap-2">
          <div className="font-semibold text-lg dark:text-gray-100">
            {currencySymbol}
            {toSafeNumber(order.orderAmount).toFixed(2)}
          </div>

          {(type === "active" || type === "past") && (
            <CustomIconButton
              title={
                type === "active"
                  ? t("track_order_button_label")
                  : t("select_item_to_reorder")
              }
              iconColor="black"
              classNames="bg-primary-color w-[content] px-4 gap-x-0 text-[12px] font-medium m-0"
              handleClick={
                type === "active"
                  ? () => handleTrackOrder(order)
                  : () => handleReorder(order)
              }
              loading={false}
            />
          )}
        </div>
      </div>

      {/* Rating for past orders */}
      {type === "past" && order.orderStatus === "DELIVERED" && (
        <div className="mt-4 pt-4 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium dark:text-gray-100">
              {t("rate_the_order")}
            </span>
            <Rating
              value={order.review?.rating || 0}
              cancel={false}
              onChange={handleRateOrder}
              pt={{
                onIcon: { className: "text-yellow-400" },
              }}
            />
          </div>
        </div>
      )}

      {/* Reorder Dialog */}
      <CustomDialog
        visible={isDialogVisible}
        onHide={handleCloseDialog}
        className="p-4 sm:p-6 max-w-sm sm:max-w-md w-full rounded-xl dark:bg-gray-900"
      >
        {selectedOrder && (
          <div className="space-y-5">
            {/* Restaurant Info */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <Image
                src={selectedOrder.restaurant?.image || FALLBACK_IMAGE_SRC}
                alt={selectedOrder.restaurant?.name || t("restaurant_label")}
                width={70}
                height={70}
                className="rounded-lg object-cover flex-shrink-0 border border-gray-200 dark:border-gray-700"
              />
              <div className="flex flex-col">
                <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white">
                  {selectedOrder.restaurant?.name}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-300">
                  {selectedOrder.restaurant?.address}
                </p>
              </div>
            </div>

            {/* Order Info with Checkboxes */}
            <div className="border-t dark:border-gray-700 pt-4">
              <h3 className="font-semibold text-gray-800 dark:text-white mb-2">
                {t("order_details_subheading")} #{selectedOrder.orderId}
              </h3>
              <ul className="space-y-2 max-h-48 overflow-y-auto pe-1">
                {selectedOrder.items?.map((item, idx) => {
                  const id = getItemKey(item, idx);
                  const addonTotal = (item.addons ?? []).reduce(
                    (sum, addon) => {
                      return (
                        sum +
                        (addon.options ?? []).reduce((addonSum, option) => {
                          return addonSum + toSafeNumber(option.price);
                        }, 0)
                      );
                    },
                    0,
                  );
                  const itemTotal =
                    toSafeNumber(item.variation?.price) + addonTotal;

                  return (
                    <li
                      key={id}
                      className="flex flex-col p-2 rounded-lg dark:text-white hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-700 transition"
                    >
                      <div className="flex items-center gap-3 w-full">
                        <input
                          type="checkbox"
                          className="w-5 h-5 rounded border-gray-300 text-primary-color focus:ring-primary-color bg-white cursor-pointer"
                          checked={selectedItems.includes(id)}
                          onChange={() => {
                            if (selectedItems.includes(id)) {
                              setSelectedItems(
                                selectedItems.filter(
                                  (existingId) => existingId !== id,
                                ),
                              );
                            } else {
                              setSelectedItems([...selectedItems, id]);
                            }
                          }}
                        />
                        <div className="flex flex-col flex-1">
                          <span className="text-gray-800 font-medium text-sm dark:text-white">
                            {item.title}
                          </span>
                          <span className="text-gray-500 text-xs dark:text-gray-300">
                            {t("Qty:")} {toSafeNumber(item.quantity)}
                          </span>
                        </div>
                        <span className="text-gray-700 font-medium text-sm dark:text-white">
                          {currencySymbol}
                          {itemTotal.toFixed(2)}
                        </span>
                      </div>

                      {/* Display addons for this item */}
                      {(item.addons ?? []).length > 0 && (
                        <div className="ms-8 mt-1 space-y-1">
                          {item.addons?.map((addon, addonIndex) => (
                            <div
                              key={addon._id || addonIndex}
                              className="text-xs text-gray-600 dark:text-gray-300"
                            >
                              <span className="font-medium">
                                {addon.title}:
                              </span>
                              <ul className="ms-2 list-disc list-inside">
                                {addon.options?.map((option, optionIndex) => (
                                  <li
                                    key={option._id || optionIndex}
                                    className="flex justify-between"
                                  >
                                    <span className="dark:text-white">
                                      {option.title}
                                    </span>
                                    <span className="dark:text-white">
                                      {currencySymbol}
                                      {toSafeNumber(option.price).toFixed(2)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 font-semibold text-gray-900 dark:text-white">
                {t("order_details_total_label")}: {currencySymbol}
                {calculateSelectedTotal(selectedOrder, selectedItems)}
              </p>
            </div>

            {/* Confirmation */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t dark:border-gray-700">
              <button
                type="button"
                className="px-5 py-2 text-sm rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 w-full sm:w-auto transition cursor-pointer"
                onClick={handleCloseDialog}
              >
                {t("cancel_label")}
              </button>
              <button
                type="button"
                className="px-5 py-2 text-sm rounded-lg bg-primary-color hover:bg-[#4bb126] text-white w-full sm:w-auto disabled:opacity-50 transition cursor-pointer"
                disabled={selectedItems.length === 0}
                onClick={handleConfirmReorder}
              >
                {t("confirm_reorder_button")}
              </button>
            </div>
          </div>
        )}
      </CustomDialog>

      {/* Clear Cart Confirmation Dialog */}
      <CustomDialog
        visible={showClearCartDialog}
        onHide={handleCloseClearCartDialog}
        className="p-4 sm:p-6 max-w-sm sm:max-w-md w-full rounded-xl dark:bg-gray-900"
      >
        <div className="space-y-5">
          <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-white">
            {t("clear_cart_button")}
          </h2>
          <p className="text-gray-600 dark:text-gray-300">
            {t("clear_cart_warning_message")}
          </p>
          <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t dark:border-gray-700">
            <button
              type="button"
              className="px-5 py-2 text-sm rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-200 w-full sm:w-auto transition cursor-pointer"
              onClick={handleCloseClearCartDialog}
            >
              {t("cancel_label")}
            </button>
            <button
              type="button"
              className="px-5 py-2 text-sm rounded-lg bg-primary-color hover:bg-[#4bb126] text-white w-full sm:w-auto transition cursor-pointer"
              onClick={handleClearCartAndReorder}
            >
              {t("clear_cart_button")}
            </button>
          </div>
        </div>
      </CustomDialog>
    </div>
  );
};

export default OrderCard;