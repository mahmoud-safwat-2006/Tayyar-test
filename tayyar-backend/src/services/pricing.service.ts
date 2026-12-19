import type { ICartItem, IUser } from "../models/User";
import { ConfigurationModel, CouponModel } from "../models/Configuration";
import { RestaurantModel } from "../models/Restaurant";
import { calculateDeliveryFee, haversineDistanceKm } from "./geo.service";

export interface ComputedCartSummary {
  success: boolean;
  message: string;
  cartId: string;
  cartRevision: number;
  grandTotal: number;
  actualGrandTotal: number;
  discountedGrandTotal: number;
  totalDiscount: number;
  hasDeals: boolean;
  lowOrderFees: number;
  minOrderAmount: number;
  maxOrderAmount: number;
  isBelowMinimumOrder: boolean;
  foods: Array<{
    categoryId: string;
    foodId: string;
    foodTitle: string;
    foodImage: string;
    actualFoodTotal: number;
    discountedFoodTotal: number;
    foodTotal: number;
    variations: Array<{
      _id: string;
      variationId: string;
      variationTitle: string;
      unitPrice: number;
      actualUnitPrice: number;
      discountedUnitPrice: number;
      quantity: number;
      addons: Array<{ addonId: string; optionId: string; title: string; price: number }>;
      addonsTotal: number;
      actualItemTotal: number;
      discountedItemTotal: number;
      itemTotal: number;
      dealId: string | null;
      dealInfo: null;
      specialInstructions: string;
    }>;
  }>;
  deals: unknown[];
}

export function buildUserCartSummary(user: IUser | null): ComputedCartSummary {
  const items: ICartItem[] = user?.cart?.items ?? [];
  const grouped = new Map<string, ICartItem[]>();

  for (const item of items) {
    const key = item.foodId;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(item);
  }

  let grandTotal = 0;
  const foods: ComputedCartSummary["foods"] = [];

  for (const [foodId, groupItems] of grouped.entries()) {
    let foodTotal = 0;
    const variations = groupItems.map((item) => {
      const addonsTotal = (item.addons ?? []).reduce((acc, a) => acc + (a.price || 0), 0);
      const unitPrice = Number(item.unitPrice || 0);
      const itemTotal = Number(((unitPrice + addonsTotal) * item.quantity).toFixed(2));
      foodTotal += itemTotal;
      return {
        _id: String(item._id),
        variationId: item.variationId,
        variationTitle: item.variationTitle,
        unitPrice,
        actualUnitPrice: unitPrice,
        discountedUnitPrice: unitPrice,
        quantity: item.quantity,
        addons: (item.addons ?? []).map((a) => ({
          addonId: a.addonId,
          optionId: a.optionId,
          title: a.title,
          price: a.price,
        })),
        addonsTotal,
        actualItemTotal: itemTotal,
        discountedItemTotal: itemTotal,
        itemTotal,
        dealId: null,
        dealInfo: null,
        specialInstructions: item.specialInstructions ?? "",
      };
    });

    grandTotal += foodTotal;
    const first = groupItems[0];
    foods.push({
      categoryId: first.categoryId || "",
      foodId,
      foodTitle: first.foodTitle || "",
      foodImage: first.foodImage || "",
      actualFoodTotal: Number(foodTotal.toFixed(2)),
      discountedFoodTotal: Number(foodTotal.toFixed(2)),
      foodTotal: Number(foodTotal.toFixed(2)),
      variations,
    });
  }

  const minOrderAmount = 50;
  const maxOrderAmount = 25000;
  const roundedGrand = Number(grandTotal.toFixed(2));
  const isBelowMinimumOrder = roundedGrand > 0 && roundedGrand < minOrderAmount;

  return {
    success: true,
    message: "Cart retrieved",
    cartId: user?.cart?.cartId || "default-cart",
    cartRevision: user?.cart?.cartRevision || 1,
    grandTotal: roundedGrand,
    actualGrandTotal: roundedGrand,
    discountedGrandTotal: roundedGrand,
    totalDiscount: 0,
    hasDeals: false,
    lowOrderFees: isBelowMinimumOrder ? 10 : 0,
    minOrderAmount,
    maxOrderAmount,
    isBelowMinimumOrder,
    foods,
    deals: [],
  };
}

export async function calculateCheckoutSummary(params: {
  user: IUser | null;
  isPickup?: boolean;
  latDestination?: number;
  longDestination?: number;
  couponCode?: string;
}) {
  const cart = buildUserCartSummary(params.user);
  const config = await ConfigurationModel.findOne().lean();
  const restaurant = params.user?.cart?.restaurantId
    ? await RestaurantModel.findById(params.user.cart.restaurantId).lean()
    : await RestaurantModel.findOne({ isSingleVendorDefault: true }).lean();

  const subtotal = cart.grandTotal;
  const isPickup = Boolean(params.isPickup);

  let deliveryCharges = 0;
  if (!isPickup && subtotal > 0) {
    const restLng = restaurant?.location?.coordinates?.[0] ?? 31.3785;
    const restLat = restaurant?.location?.coordinates?.[1] ?? 31.0409;
    const destLat = params.latDestination ?? restLat;
    const destLng = params.longDestination ?? restLng;
    const distanceKm = haversineDistanceKm(restLat, restLng, destLat, destLng);
    deliveryCharges = calculateDeliveryFee(
      distanceKm,
      restaurant?.deliveryInfo?.deliveryFee ?? config?.deliveryRate ?? 20,
      config?.costType ?? "perKM",
      restaurant?.deliveryInfo?.minDeliveryFee ?? 15,
    );
  }

  let couponDiscountAmount = 0;
  let couponApplied = "";
  if (params.couponCode && subtotal > 0) {
    const coupon = await CouponModel.findOne({
      title: params.couponCode.trim().toUpperCase(),
      enabled: true,
    }).lean();
    if (coupon) {
      couponApplied = coupon.title;
      couponDiscountAmount = Number(((subtotal * coupon.discount) / 100).toFixed(2));
    }
  }

  const freeDeliveriesRemaining = params.user?.freeDeliveries ?? 0;
  const appliedFreeDelivery = !isPickup && freeDeliveriesRemaining > 0 && deliveryCharges > 0;
  const deliveryDiscount = appliedFreeDelivery ? deliveryCharges : 0;
  const finalDelivery = Math.max(0, deliveryCharges - deliveryDiscount);

  const taxPercentage = restaurant?.tax ?? 14;
  const taxableBase = Math.max(0, subtotal - couponDiscountAmount);
  const taxAmount = Number(((taxableBase * taxPercentage) / 100).toFixed(2));
  const minimumOrderAmount = restaurant?.minimumOrder ?? 50;
  const isBelowMinimumOrder = subtotal > 0 && subtotal < minimumOrderAmount;
  const minimumOrderFee = isBelowMinimumOrder ? 10 : 0;
  const serviceFee = 0;
  const creditsUsed = 0;

  const grandTotal = Number(
    (taxableBase + finalDelivery + taxAmount + minimumOrderFee + serviceFee - creditsUsed).toFixed(
      2,
    ),
  );

  const items = cart.foods.flatMap((f) =>
    f.variations.map((v) => ({
      foodId: f.foodId,
      foodTitle: f.foodTitle,
      categoryId: f.categoryId,
      variationId: v.variationId,
      variationTitle: v.variationTitle,
      quantity: v.quantity,
      unitPrice: v.unitPrice,
      addons: v.addons.map((a) => ({
        id: a.optionId,
        addonId: a.addonId,
        title: a.title,
        price: a.price,
      })),
      addonsTotal: v.addonsTotal,
      itemTotal: v.itemTotal,
    })),
  );

  return {
    success: true,
    message: "Checkout calculated",
    cartId: cart.cartId,
    cartRevision: cart.cartRevision,
    items,
    subtotal,
    deliveryCharges: finalDelivery,
    originalDeliveryCharges: deliveryCharges,
    deliveryDiscount,
    serviceFee,
    minimumOrderFee,
    taxAmount,
    taxPercentage,
    grandTotal,
    totalDiscount: Number((couponDiscountAmount + deliveryDiscount).toFixed(2)),
    discountDetails: {
      subscriptionDiscount: 0,
      freeDeliveryApplied: appliedFreeDelivery,
      couponDiscount: couponDiscountAmount,
      dealDiscount: 0,
    },
    hasActiveSubscription: Boolean(params.user?.stripe_plan_id),
    freeDeliveriesRemaining,
    appliedFreeDelivery,
    minimumOrderAmount,
    isBelowMinimumOrder,
    isBelowMaximumOrder: subtotal <= 25000,
    couponDiscountAmount,
    couponApplied,
    priorityDeliveryFees: 0,
    creditsUsed,
    maximumOrderAmount: 25000,
    checkoutQuoteId: `quote_${Date.now()}`,
    checkoutQuoteExpiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  };
}
