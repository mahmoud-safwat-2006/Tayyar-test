"use client";
import React, { useEffect, useState } from "react";
import Image, {
  FALLBACK_IMAGE_SRC,
} from "@/lib/ui/useable-components/safe-image";
import { IOrderTrackingDetail } from "@/lib/utils/interfaces/order-tracking-detail.interface";
import CancelOrderModal from "./cancelOrderModal";
import CancelOrderSuccessModal from "./cancel-order-success-modal";
import { onUseLocalStorage } from "@/lib/utils/methods/local-storage";
import { useConfig } from "@/lib/context/configuration/configuration.context";
import { useTranslations } from "next-intl";
import { getOrderVariationPricing } from "../services/tracking-pricing";

type OrderTrackingItem = IOrderTrackingDetail["items"][number];

interface ISummaryAmounts {
  subtotal: number;
  dealDiscount: number;
  deliveryCharge: number;
  tax: number;
  tip: number;
  minimumOrderFee: number;
  priorityDeliveryFee: number;
  discount: number;
  creditsApplied: number;
  total: number;
}

interface ITrackingOrderDetailsProps {
  orderTrackingDetails?: IOrderTrackingDetail | null;
  summaryAmounts?: ISummaryAmounts;
  showCancelAction?: boolean;
}

const toSafeNumber = (value: unknown): number => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? Math.max(numericValue, 0) : 0;
};

function TrackingOrderDetails({
  orderTrackingDetails,
  summaryAmounts,
  showCancelAction = true,
}: ITrackingOrderDetailsProps) {
  const t = useTranslations();
  const [isCancelModalVisible, setIsCancelModalVisible] = useState(false);
  const [showCancelOrderSuccessModal, setShowCancelOrderSuccessModal] =
    useState(orderTrackingDetails?.orderStatus === "CANCELLED");
  const { CURRENCY_SYMBOL } = useConfig();

  const restaurantId = orderTrackingDetails?.restaurant?._id;
  useEffect(() => {
    if (restaurantId) {
      onUseLocalStorage("save", "orderTrackingRestaurantId", restaurantId);
    }
  }, [restaurantId]);

  const safeCurrencySymbol = CURRENCY_SYMBOL || "EGP";

  const formatCurrency = (amount?: number | null) => {
    const numericAmount = Number(amount);
    const safeAmount = Number.isFinite(numericAmount) ? numericAmount : 0;
    return `${safeCurrencySymbol}${safeAmount.toFixed(2)}`;
  };

  const calculateTotalAddonPrice = () => {
    if (!orderTrackingDetails?.items?.length) return 0;

    return orderTrackingDetails.items.reduce((total, item) => {
      if (!item.addons?.length) return total;

      const addonTotal = item.addons.reduce((addonSum, addon) => {
        const optionsTotal = (addon.options ?? []).reduce((optSum, option) => {
          return optSum + toSafeNumber(option?.price);
        }, 0);
        return addonSum + optionsTotal;
      }, 0);

      return total + addonTotal * toSafeNumber(item.quantity);
    }, 0);
  };

  const calculateSubtotal = () => {
    if (summaryAmounts) return toSafeNumber(summaryAmounts.subtotal);
    if (!orderTrackingDetails?.items?.length) return 0;

    return orderTrackingDetails.items.reduce((total, item) => {
      const { finalUnitPrice: unitPrice } = getOrderVariationPricing(
        item?.variation,
      );
      return total + unitPrice * toSafeNumber(item?.quantity);
    }, 0);
  };

  const calculateItemTotal = (item: OrderTrackingItem) => {
    const { finalUnitPrice: variationPrice } = getOrderVariationPricing(
      item.variation,
    );
    const addonsPrice = (item.addons ?? []).reduce((sum, addon) => {
      return (
        sum +
        (addon.options ?? []).reduce(
          (optSum, option) => optSum + toSafeNumber(option?.price),
          0,
        )
      );
    }, 0);
    return (variationPrice + addonsPrice) * toSafeNumber(item.quantity);
  };

  const getItemPricing = (item: OrderTrackingItem) => {
    const { originalUnitPrice, finalUnitPrice, hasDiscount } =
      getOrderVariationPricing(item.variation);
    const addonsUnitPrice = (item.addons ?? []).reduce(
      (sum, addon) =>
        sum +
        (addon.options ?? []).reduce(
          (optionSum, option) => optionSum + toSafeNumber(option?.price),
          0,
        ),
      0,
    );
    const quantity = toSafeNumber(item.quantity);

    return {
      originalUnitPrice,
      discountedUnitPrice: finalUnitPrice,
      addonsUnitPrice,
      hasDiscount,
      originalLineTotal: (originalUnitPrice + addonsUnitPrice) * quantity,
      finalLineTotal: (finalUnitPrice + addonsUnitPrice) * quantity,
    };
  };

  const canCancelOrder = () => {
    const cancellableStatuses = ["PENDING"];
    return Boolean(
      orderTrackingDetails?.orderStatus &&
        cancellableStatuses.includes(orderTrackingDetails.orderStatus),
    );
  };

  if (!orderTrackingDetails) {
    return (
      <div className="mt-8 p-4 text-center">
        {t("loading_order_details_text")}
      </div>
    );
  }

  const orderInstructions =
    orderTrackingDetails.instructions ||
    t("order_details_no_instructions_text");

  const taxAmount = toSafeNumber(
    summaryAmounts?.tax ?? orderTrackingDetails.taxationAmount,
  );
  const tipAmount = toSafeNumber(
    summaryAmounts?.tip ?? orderTrackingDetails.tipping,
  );
  const deliveryChargeAmount = toSafeNumber(
    summaryAmounts?.deliveryCharge ?? orderTrackingDetails.deliveryCharges,
  );
  const discountAmount = toSafeNumber(
    summaryAmounts?.discount ?? orderTrackingDetails.discountAmount,
  );
  const dealDiscountAmount = toSafeNumber(summaryAmounts?.dealDiscount);
  const minimumOrderFeeAmount = toSafeNumber(summaryAmounts?.minimumOrderFee);
  const priorityDeliveryFeeAmount = toSafeNumber(
    summaryAmounts?.priorityDeliveryFee,
  );
  const creditsAppliedAmount = toSafeNumber(summaryAmounts?.creditsApplied);
  const finalTotalAmount = toSafeNumber(
    summaryAmounts?.total ?? orderTrackingDetails.orderAmount,
  );
  const totalAddonPrice = calculateTotalAddonPrice();

  return (
    <div className="mt-8 space-y-6 flex-1 max-w-2xl md:w-auto w-full md:px-0 px-4">
      <div>
        <div className="flex flex-col mb-2 md:mb-4">
          <h1 className="text-lg font-semibold dark:text-gray-100">
            {orderTrackingDetails.restaurant?.name}
          </h1>
          <div className="flex items-center gap-2">
            <span className="text-gray-700 dark:text-gray-300">
              {t("order_details_subheading")} #
            </span>
            <span className="text-secondary-color dark:text-primary-color font-medium">
              {orderTrackingDetails.orderId}
            </span>
          </div>
        </div>

        <h2 className="text-lg font-semibold mb-2 dark:text-gray-100">
          {t("order_details_heading")}
        </h2>

        {/* Display each food item under Order Details */}
        {orderTrackingDetails.items?.map((item, index) => {
          const pricing = getItemPricing(item);
          return (
            <div
              key={`${item._id || "item"}-${index}`}
              className="flex items-center justify-between gap-3 mb-4 pb-4 border-b dark:border-gray-700"
            >
              <div className="flex gap-4 items-center">
                <Image
                  src={item.image || FALLBACK_IMAGE_SRC}
                  alt={
                    item.title ||
                    orderTrackingDetails.restaurant?.name ||
                    t("order_details_items_label")
                  }
                  width={80}
                  height={80}
                  className="rounded-lg object-cover shrink-0"
                />
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">
                    {item.title}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {item.variation?.title && (
                      <span className="block">{item.variation.title}</span>
                    )}
                    {item.description?.substring(0, 50)}
                    {(item.description?.length ?? 0) > 50 ? "..." : ""}
                  </p>

                  {/* Display addons */}
                  {item.addons && item.addons.length > 0 && (
                    <div className="mt-1">
                      {item.addons.map((addon, addonIndex) => (
                        <div key={addon._id || addonIndex}>
                          {(addon.options ?? []).map((option, optIndex) => (
                            <p
                              key={option._id || optIndex}
                              className="text-xs text-gray-500 dark:text-gray-400"
                            >
                              + {option.title}
                              {toSafeNumber(option.price) > 0
                                ? ` (${formatCurrency(option.price)})`
                                : ""}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="text-end shrink-0">
                {pricing.hasDiscount && (
                  <span className="me-2 text-sm text-gray-400 line-through">
                    {formatCurrency(pricing.originalLineTotal)}
                  </span>
                )}
                <span className="text-secondary-color dark:text-primary-color font-semibold">
                  {formatCurrency(pricing.finalLineTotal)}
                </span>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  {toSafeNumber(item.quantity)} ×{" "}
                  {formatCurrency(pricing.discountedUnitPrice)}
                  {pricing.addonsUnitPrice > 0
                    ? ` + ${formatCurrency(pricing.addonsUnitPrice)} ${t("Addons_label")}`
                    : ""}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-gray-200 dark:border-gray-700 border-b">
        <h2 className="mb-4 text-base font-semibold text-gray-900 dark:text-gray-100 sm:text-lg">
          {t("order_details_instruction_label")}
        </h2>
        <p className="text-gray-500 dark:text-gray-300 mb-4 leading-5 sm:leading-5 tracking-normal font-inter text-xs sm:text-sm md:text-sm align-middle">
          {orderInstructions}
        </p>
      </div>

      {/* Items Summary */}
      <div>
        <h3 className="text-lg font-semibold mb-4 dark:text-gray-100">
          {t("order_details_summary_label")} (
          {orderTrackingDetails.items?.length || 0}{" "}
          {t("order_details_items_label")})
        </h3>
        <div className="text-sm text-gray-700 dark:text-gray-300 space-y-3">
          {orderTrackingDetails.items?.map((item, idx) => (
            <div key={`summary-item-${item._id || idx}-${idx}`} className="flex justify-between">
              <span>
                {toSafeNumber(item.quantity)}x {item.title}
              </span>
              <span>{formatCurrency(calculateItemTotal(item))}</span>
            </div>
          ))}

          {/* Subtotal and charges */}
          <div className="flex justify-between pt-2 border-t dark:border-gray-700">
            <span>{t("order_details_subtotal_label")}</span>
            <span>{formatCurrency(calculateSubtotal())}</span>
          </div>

          {dealDiscountAmount > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>{`${t("tab_deals")} (${t("discount_label")})`}</span>
              <span>-{formatCurrency(dealDiscountAmount)}</span>
            </div>
          )}

          {taxAmount > 0 && (
            <div className="flex justify-between">
              <span>{t("order_details_tax_label")}</span>
              <span>{formatCurrency(taxAmount)}</span>
            </div>
          )}

          {tipAmount > 0 && (
            <div className="flex justify-between">
              <span>{t("order_details_tip_label")}</span>
              <span>{formatCurrency(tipAmount)}</span>
            </div>
          )}

          {!summaryAmounts && totalAddonPrice > 0 && (
            <div className="flex justify-between">
              <span>{t("Addons_label")}</span>
              <span>{formatCurrency(totalAddonPrice)}</span>
            </div>
          )}

          <div className="flex justify-between">
            <span>{t("order_details_delivery_charge_label")}</span>
            <span>{formatCurrency(deliveryChargeAmount)}</span>
          </div>

          {minimumOrderFeeAmount > 0 && (
            <div className="flex justify-between">
              <span>{t("order_details_minimum_order_fee_label")}</span>
              <span>{formatCurrency(minimumOrderFeeAmount)}</span>
            </div>
          )}

          {priorityDeliveryFeeAmount > 0 && (
            <div className="flex justify-between">
              <span>{t("order_details_priority_delivery_fee_label")}</span>
              <span>{formatCurrency(priorityDeliveryFeeAmount)}</span>
            </div>
          )}

          {discountAmount > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>{t("discount_label")}</span>
              <span>-{formatCurrency(discountAmount)}</span>
            </div>
          )}

          {creditsAppliedAmount > 0 && (
            <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
              <span>{t("order_details_credits_applied_label")}</span>
              <span>-{formatCurrency(creditsAppliedAmount)}</span>
            </div>
          )}

          <div className="flex justify-between font-semibold pt-2 border-t dark:border-gray-700">
            <span>{t("order_details_total_label")}</span>
            <span>{formatCurrency(finalTotalAmount)}</span>
          </div>
        </div>
      </div>

      {/* Payment Info */}
      <div className="rounded-xl border p-4 dark:border-gray-700">
        <h4 className="font-semibold mb-2 dark:text-gray-100">
          {t("order_details_paid_with_label")}
        </h4>
        <div className="flex items-center gap-2 text-sm">
          <i
            aria-hidden
            className={`pi ${
              orderTrackingDetails.paymentMethod === "COD"
                ? "pi-wallet"
                : "pi-credit-card"
            } text-gray-500 dark:text-gray-400`}
          />
          <span className="text-gray-700 dark:text-gray-300">
            {orderTrackingDetails.paymentMethod === "COD"
              ? t("order_details_cash_on_delivery_label")
              : orderTrackingDetails.paymentMethod}
          </span>
          <span className="ms-auto font-semibold dark:text-gray-100">
            {formatCurrency(finalTotalAmount)}
          </span>
        </div>
      </div>

      {/* Cancel Button - only show for pending orders */}
      {showCancelAction && canCancelOrder() && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => setIsCancelModalVisible(true)}
            className="w-full cursor-pointer border border-red-500 text-red-500 px-6 py-2 rounded-full hover:bg-red-50 dark:hover:bg-red-500 dark:hover:text-red-200 transition"
          >
            {t("order_details_cancel_order_button")}
          </button>
        </div>
      )}

      {showCancelAction && (
        <>
          <CancelOrderModal
            visible={isCancelModalVisible}
            onHide={() => setIsCancelModalVisible(false)}
            onSuccess={() => {
              setIsCancelModalVisible(false);
              setShowCancelOrderSuccessModal(true);
            }}
            orderId={orderTrackingDetails._id}
          />
          <CancelOrderSuccessModal
            visible={showCancelOrderSuccessModal}
            onHide={() => setShowCancelOrderSuccessModal(false)}
          />
        </>
      )}
    </div>
  );
}

export default TrackingOrderDetails;