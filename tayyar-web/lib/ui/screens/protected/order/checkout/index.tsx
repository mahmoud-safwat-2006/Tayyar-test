/* eslint-disable max-lines */
"use client";

// Core
import { faBicycle, faStore } from "@fortawesome/free-solid-svg-icons";
import { faSpinner } from "@fortawesome/free-solid-svg-icons/faSpinner";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { motion } from "framer-motion";

import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  ApolloCache,
  ApolloError,
  useMutation,
  useQuery,
} from "@apollo/client";
import { Message } from "primereact/message";
import { useRouter } from "next/navigation";

import {
  GoogleMap,
  DirectionsService,
  DirectionsRenderer,
  Marker,
} from "@react-google-maps/api";

// Components
import { PaddingContainer } from "@/lib/ui/useable-components/containers";
import Divider from "@/lib/ui/useable-components/custom-divider";
import UserAddressComponent from "@/lib/ui/useable-components/address";
import Image, {
  FALLBACK_IMAGE_SRC,
} from "@/lib/ui/useable-components/safe-image";

// Context
import { GoogleMapsContext } from "@/lib/context/global/google-maps.context";
import { CartItem } from "@/lib/context/User/User.context";
import { useConfig } from "@/lib/context/configuration/configuration.context";
import { useUserAddress } from "@/lib/context/address/address.context";
import { useAuth } from "@/lib/context/auth/auth.context";

// Hooks
import useUser from "@/lib/hooks/useUser";
import useToast from "@/lib/hooks/useToast";
import useRestaurant from "@/lib/hooks/useRestaurant";
import { useTranslations } from "next-intl";
import { useTheme } from "@/lib/providers/ThemeProvider";

// Assets
import { InfoSvg } from "@/lib/utils/assets/svg";
import HomeIcon from "../../../../../assets/home_icon.png";
import RestIcon from "../../../../../assets/rest_icon.png";

// Constants
import { PAYMENT_METHOD_LIST } from "@/lib/utils/constants";
import { isRestaurantOpen } from "@/lib/utils/constants/isRestaurantOpen";
import { darkMapStyle } from "@/lib/utils/mapStyles/mapStyle";

// API
import { PLACE_ORDER, VERIFY_COUPON, ORDERS } from "@/lib/api/graphql";
import { GET_TIPS } from "@/lib/api/graphql/queries/tipping";

// Interfaces & Types
import {
  ICoupon,
  ICouponData,
  IOrder,
  IRestaurant,
} from "@/lib/utils/interfaces";
import { OrderTypes } from "@/lib/utils/types/order";

// Methods
import {
  calculateAmount,
  calculateDistance,
  checkPaymentMethod,
} from "@/lib/utils/methods";
import { onUseLocalStorage } from "@/lib/utils/methods/local-storage";

// Coupon & Stripe localStorage Keys
const COUPON_STORAGE_KEY = "applied_coupon";
const COUPON_TEXT_STORAGE_KEY = "coupon_text";
const COUPON_APPLIED_STORAGE_KEY = "is_coupon_applied";
const COUPON_RESTAURANT_KEY = "coupon_restaurant_id";
const PENDING_STRIPE_ORDER_ID_KEY = "pending_stripe_order_id";
const PENDING_STRIPE_STARTED_AT_KEY = "pending_stripe_started_at";

const DEFAULT_EGYPT_CENTER = {
  lat: 31.0409,
  lng: 31.3785,
};

interface IStoredRestaurantData {
  restaurant?: IRestaurant;
}

function isValidCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(lat === 0 && lng === 0) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function clearCouponStorage() {
  onUseLocalStorage("delete", COUPON_STORAGE_KEY);
  onUseLocalStorage("delete", COUPON_TEXT_STORAGE_KEY);
  onUseLocalStorage("delete", COUPON_APPLIED_STORAGE_KEY);
  onUseLocalStorage("delete", COUPON_RESTAURANT_KEY);
}

export default function OrderCheckoutScreen() {
  const t = useTranslations();
  const [isAddressSelectedOnce, setIsAddressSelectedOnce] = useState(false);
  const [isUserAddressModalOpen, setIsUserAddressModalOpen] = useState(false);
  const [deliveryType, setDeliveryType] = useState<"Delivery" | "Pickup">(
    "Delivery",
  );
  const [deliveryCharges, setDeliveryCharges] = useState(0);
  const [isPickUp, setIsPickUp] = useState(false);
  const [selectedTip, setSelectedTip] = useState("");
  const [distance, setDistance] = useState("0.00");
  const [shouldLeaveAtDoor, setShouldLeaveAtDoor] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState(
    PAYMENT_METHOD_LIST[0].value,
  );
  const [taxValue, setTaxValue] = useState<number>(0);
  const [directions, setDirections] =
    useState<google.maps.DirectionsResult | null>(null);
  const [directionsAttempted, setDirectionsAttempted] = useState(false);
  const [isCheckingCache, setIsCheckingCache] = useState(true);

  // Coupon
  const [isCouponApplied, setIsCouponApplied] = useState(false);
  const [couponText, setCouponText] = useState("");
  const [coupon, setCoupon] = useState<ICouponData | null>(null);

  // Hooks
  const router = useRouter();
  const { CURRENCY_SYMBOL, CURRENCY, DELIVERY_RATE, COST_TYPE, SERVER_URL } =
    useConfig();
  const { authToken, setIsAuthModalVisible } = useAuth();
  const { showToast } = useToast();
  const { theme } = useTheme();

  const {
    cart,
    restaurant: restaurantId,
    clearCart,
    profile,
    fetchProfile,
    loadingProfile,
  } = useUser();

  const { userAddress } = useUserAddress();
  const { data: restaurantData } = useRestaurant(restaurantId || "");
  const [localRestaurantData, setLocalRestaurantData] =
    useState<IStoredRestaurantData | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || restaurantData) return;

    try {
      const hasRestaurant = localStorage.getItem("restaurant");
      if (!hasRestaurant) return;

      const restaurantDataStr = localStorage.getItem("restaurantData");
      if (!restaurantDataStr) return;

      const parsedData = JSON.parse(restaurantDataStr) as IStoredRestaurantData;
      setLocalRestaurantData(parsedData);
    } catch {
      setLocalRestaurantData(null);
    }
  }, [restaurantData]);

  function couponCompleted({ coupon: couponResponse }: { coupon: ICoupon }) {
    if (!couponResponse?.success) {
      showToast({
        type: "info",
        title: t("coupon_not_found_title"),
        message: `${couponText} ${t("coupon_is_not_valid_message_with_title")}`,
      });
      return;
    }

    if (couponResponse.coupon) {
      if (couponResponse.coupon.enabled) {
        showToast({
          type: "info",
          title: t("coupon_applied_title"),
          message: `${couponResponse.coupon.title} ${t("coupon_has_been_applied_message")}`,
        });
        setIsCouponApplied(true);
        setCoupon(couponResponse.coupon);

        onUseLocalStorage(
          "save",
          COUPON_STORAGE_KEY,
          JSON.stringify(couponResponse.coupon),
        );
        onUseLocalStorage("save", COUPON_TEXT_STORAGE_KEY, couponText);
        onUseLocalStorage("save", COUPON_APPLIED_STORAGE_KEY, "true");
        onUseLocalStorage("save", COUPON_RESTAURANT_KEY, restaurantId || "");
      } else {
        showToast({
          type: "info",
          title: t("coupon_not_found_title"),
          message: `${couponResponse.coupon.title} ${t("coupon_is_not_valid_message_with_title")}`,
        });
      }
    }
  }

  // Load saved coupon and validate it belongs to the active restaurant
  useEffect(() => {
    if (typeof window === "undefined" || !restaurantId) return;

    const savedCouponData = onUseLocalStorage("get", COUPON_STORAGE_KEY);
    const savedCouponText = onUseLocalStorage("get", COUPON_TEXT_STORAGE_KEY);
    const savedCouponApplied = onUseLocalStorage(
      "get",
      COUPON_APPLIED_STORAGE_KEY,
    );
    const savedRestaurantId = onUseLocalStorage("get", COUPON_RESTAURANT_KEY);

    if (savedCouponData && savedCouponText && savedCouponApplied === "true") {
      if (savedRestaurantId === restaurantId) {
        try {
          const parsedCoupon = JSON.parse(savedCouponData) as ICouponData;
          setCoupon(parsedCoupon);
          setCouponText(savedCouponText);
          setIsCouponApplied(true);
        } catch {
          clearCouponStorage();
        }
      } else {
        clearCouponStorage();
      }
    }
  }, [restaurantId]);

  // Clear coupon when cart is empty
  useEffect(() => {
    if (isCouponApplied && cart.length === 0) {
      setIsCouponApplied(false);
      setCoupon(null);
      setCouponText("");
      clearCouponStorage();
    }
  }, [cart.length, isCouponApplied]);

  // Clear coupon when restaurant changes
  useEffect(() => {
    if (typeof window === "undefined" || !isCouponApplied || !restaurantId) {
      return;
    }

    const savedRestaurantId = onUseLocalStorage("get", COUPON_RESTAURANT_KEY);
    if (savedRestaurantId && savedRestaurantId !== restaurantId) {
      setIsCouponApplied(false);
      setCoupon(null);
      setCouponText("");
      clearCouponStorage();

      showToast({
        type: "info",
        title: t("coupon_removed_title"),
        message: t("coupon_removed_different_restaurant"),
      });
    }
  }, [restaurantId, isCouponApplied, showToast, t]);

  const finalRestaurantData = restaurantData || localRestaurantData;
  const { isLoaded } = useContext(GoogleMapsContext);

  const origin = useMemo(
    () => ({
      lat:
        Number(finalRestaurantData?.restaurant?.location?.coordinates?.[1]) ||
        0,
      lng:
        Number(finalRestaurantData?.restaurant?.location?.coordinates?.[0]) ||
        0,
    }),
    [finalRestaurantData],
  );

  const destination = useMemo(
    () => ({
      lat: Number(userAddress?.location?.coordinates?.[1]) || 0,
      lng: Number(userAddress?.location?.coordinates?.[0]) || 0,
    }),
    [userAddress],
  );

  const hasValidOrigin = isValidCoordinates(origin.lat, origin.lng);
  const hasValidDestination = isValidCoordinates(
    destination.lat,
    destination.lng,
  );
  const canCalculateDirections = hasValidOrigin && hasValidDestination;

  const mapCenter = useMemo(() => {
    if (hasValidDestination) return destination;
    if (hasValidOrigin) return origin;
    return DEFAULT_EGYPT_CENTER;
  }, [hasValidDestination, hasValidOrigin, destination, origin]);

  const store_user_location_cache_key = `${origin.lat},${origin.lng}_${destination.lat},${destination.lng}`;

  const [orderInstructions, setOrderInstructions] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOrderInstructions(localStorage.getItem("newOrderInstructions"));

    const handleStorage = (event: StorageEvent) => {
      if (event.key === "newOrderInstructions") {
        setOrderInstructions(event.newValue);
      }
    };
    const handleCustomUpdate = () => {
      setOrderInstructions(localStorage.getItem("newOrderInstructions"));
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener("orderInstructionsUpdated", handleCustomUpdate);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("orderInstructionsUpdated", handleCustomUpdate);
    };
  }, []);

  // API
  const { data: tipData } = useQuery(GET_TIPS);
  const [placeOrder, { loading: loadingOrderMutation }] = useMutation(
    PLACE_ORDER,
    {
      onCompleted,
      onError,
      update,
    },
  );
  const [verifyCoupon, { loading: couponLoading }] = useMutation(
    VERIFY_COUPON,
    {
      onCompleted: couponCompleted,
    },
  );

  const onInitDeliveryCharges = useCallback(() => {
    if (!canCalculateDirections) {
      setDistance("0.00");
      setDeliveryCharges(DELIVERY_RATE || 0);
      return;
    }

    const calculatedDistance = calculateDistance(
      origin.lat,
      origin.lng,
      destination.lat,
      destination.lng,
    );
    const amount = calculateAmount(
      COST_TYPE as OrderTypes.TCostType,
      DELIVERY_RATE,
      calculatedDistance,
    );

    setDistance(
      Number.isFinite(calculatedDistance)
        ? calculatedDistance.toFixed(2)
        : "0.00",
    );
    setDeliveryCharges(amount > 0 ? amount : DELIVERY_RATE || 0);
  }, [
    canCalculateDirections,
    origin.lat,
    origin.lng,
    destination.lat,
    destination.lng,
    COST_TYPE,
    DELIVERY_RATE,
  ]);

  useEffect(() => {
    if (!finalRestaurantData?.restaurant) return;

    const restaurantTax = Number(finalRestaurantData.restaurant.tax);
    setTaxValue(Number.isFinite(restaurantTax) ? restaurantTax : 0);
    onInitDeliveryCharges();
  }, [finalRestaurantData, onInitDeliveryCharges]);

  useEffect(() => {
    setDirectionsAttempted(false);
    setIsCheckingCache(true);

    if (!canCalculateDirections) {
      setDirections(null);
      setIsCheckingCache(false);
      return;
    }

    try {
      const storedDirection = onUseLocalStorage(
        "get",
        store_user_location_cache_key,
      );
      if (storedDirection) {
        setDirections(
          JSON.parse(storedDirection) as google.maps.DirectionsResult,
        );
      } else {
        setDirections(null);
      }
    } catch {
      setDirections(null);
    } finally {
      setIsCheckingCache(false);
    }
  }, [store_user_location_cache_key, canCalculateDirections]);

  function transformOrder(cartData: CartItem[]) {
    return cartData.map((food) => ({
      food: food._id,
      quantity: food.quantity,
      variation: food.variation._id,
      addons: food.addons
        ? food.addons.map(({ _id, options }) => ({
            _id,
            options: options.map(({ _id: optionId }) => optionId),
          }))
        : [],
      specialInstructions: food.specialInstructions,
    }));
  }

  const onCheckIsOpen = () => isRestaurantOpen(finalRestaurantData?.restaurant);

  const onApplyCoupon = () => {
    const trimmed = couponText.trim();
    if (!trimmed) return;
    verifyCoupon({
      variables: { coupon: trimmed, restaurantId },
    });
  };

  function validateOrder() {
    if (!finalRestaurantData?.restaurant) {
      showToast({
        title: t("restaurant_label"),
        message: t("restaurant_data_not_loaded"),
        type: "error",
      });
      return false;
    }

    if (!onCheckIsOpen()) {
      showToast({
        title: t("restaurant_label"),
        message: t("restaurant_unavailable"),
        type: "error",
      });
      return false;
    }

    if (!cart.length) {
      showToast({
        title: t("toast_error"),
        message: t("your_cart_is_empty"),
        type: "error",
      });
      return false;
    }

    const delivery = isPickUp ? 0 : deliveryCharges;
    if (
      Number(calculatePrice(delivery, true)) <
      (finalRestaurantData.restaurant.minimumOrder || 0)
    ) {
      showToast({
        title: t("minimum_amount"),
        message: `${t("The_minimum_amount_of_(")} ${CURRENCY_SYMBOL} ${finalRestaurantData.restaurant.minimumOrder || 0} ${t(")_for_your_order_has_not_been_reached")}`,
        type: "warn",
      });
      return false;
    }

    if (!userAddress && deliveryType === "Delivery") {
      showToast({
        title: t("missing_address"),
        message: t("Select_your_address_prompt"),
        type: "warn",
      });
      return false;
    }

    if (!paymentMethod) {
      showToast({
        title: t("payment_details_label"),
        message: "Set payment method before checkout",
        type: "warn",
      });
      return false;
    }

    if (loadingProfile) {
      showToast({
        title: t("toast_info"),
        message: "Please wait while we load your profile information.",
        type: "info",
      });
      return false;
    }

    if (!profile) {
      showToast({
        title: t("toast_error"),
        message:
          "Your profile information couldn't be loaded. Please try again or login again.",
        type: "error",
      });
      fetchProfile();
      setTimeout(() => {
        router.replace("/profile");
      }, 1000);
      return false;
    }

    if (!profile.phone || profile.phone.length < 1) {
      showToast({
        title: t("Missing_Phone_number"),
        message: t("Phone_number_is_missing"),
        type: "warn",
      });
      return false;
    }

    if (!profile.phoneIsVerified) {
      showToast({
        title: t("Unverified_Phone_number"),
        message: t("Phone_Number_is_not_verified"),
        type: "warn",
      });
      return false;
    }

    return true;
  }

  async function onPlaceOrder() {
    if (loadingOrderMutation) {
      return;
    }

    if (!authToken) {
      setIsAuthModalVisible(true);
      return;
    }

    if (!validateOrder()) {
      return;
    }

    if (!isAddressSelectedOnce && deliveryType === "Delivery") {
      setIsUserAddressModalOpen(true);
      return;
    }

    if (checkPaymentMethod(CURRENCY, paymentMethod)) {
      const items = transformOrder(cart);
      const numericTip = Number(selectedTip);
      const safeTip = Number.isFinite(numericTip) && numericTip > 0 ? numericTip : 0;
      const lng = userAddress?.location?.coordinates?.[0] ?? 0;
      const lat = userAddress?.location?.coordinates?.[1] ?? 0;

      placeOrder({
        variables: {
          restaurant: restaurantId,
          orderInput: items,
          instructions:
            (typeof window !== "undefined"
              ? localStorage.getItem("newOrderInstructions")
              : "") || "",
          paymentMethod,
          couponCode: isCouponApplied ? (coupon ? coupon.title : null) : null,
          tipping: safeTip,
          taxationAmount: +taxCalculation(),
          address: {
            label: userAddress?.label || "",
            deliveryAddress: userAddress?.deliveryAddress || "",
            details: userAddress?.details || "",
            longitude: String(lng),
            latitude: String(lat),
          },
          orderDate: new Date(),
          isPickedUp: isPickUp,
          deliveryCharges: isPickUp ? 0 : deliveryCharges,
        },
      });
    } else {
      showToast({
        title: "Unsupported Payment Method",
        message: "Payment method not supported",
        type: "warn",
      });
    }
  }

  async function onCompleted(data: { placeOrder: IOrder }) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("newOrderInstructions");
      localStorage.removeItem("orderInstructions");
      window.dispatchEvent(new Event("orderInstructionsUpdated"));
    }

    if (paymentMethod === "COD") {
      clearCart();
      clearCouponStorage();
      router.replace(`/order/${encodeURIComponent(data.placeOrder._id ?? "")}/tracking`);
    } else if (paymentMethod === "PAYPAL") {
      clearCart();
      clearCouponStorage();
      router.replace(`/paypal?id=${encodeURIComponent(data.placeOrder._id ?? "")}`);
    } else if (paymentMethod === "STRIPE") {
      const orderId = data?.placeOrder?.orderId || "";
      if (!orderId) {
        showToast({
          title: "Checkout Configuration Error",
          message: "Unable to start Stripe checkout. Please contact support.",
          type: "error",
        });
        return;
      }

      let stripeCheckoutUrl = "";
      try {
        const parsedUrl = new URL(
          `stripe/create-checkout-session?id=${encodeURIComponent(orderId)}&platform=web`,
          SERVER_URL,
        );
        if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
          throw new Error("Invalid Stripe checkout protocol");
        }
        stripeCheckoutUrl = parsedUrl.toString();
      } catch {
        showToast({
          title: "Checkout Configuration Error",
          message: "Unable to start Stripe checkout. Please contact support.",
          type: "error",
        });
        return;
      }

      if (typeof window !== "undefined") {
        localStorage.setItem(PENDING_STRIPE_ORDER_ID_KEY, orderId);
        localStorage.setItem(
          PENDING_STRIPE_STARTED_AT_KEY,
          Date.now().toString(),
        );
      }
      router.replace(stripeCheckoutUrl);
    }
  }

  function update(
    cache: ApolloCache<unknown>,
    { data }: { data?: { placeOrder: IOrder } },
  ) {
    const placedOrder = data?.placeOrder;

    if (placedOrder && placedOrder.paymentMethod === "COD") {
      const existingData = cache.readQuery({ query: ORDERS }) as {
        orders: IOrder[];
      } | null;
      if (existingData?.orders) {
        cache.writeQuery({
          query: ORDERS,
          data: { orders: [placedOrder, ...existingData.orders] },
        });
      }
    }
  }

  function onError(error: ApolloError) {
    showToast({
      title: t("toast_error"),
      message:
        error.graphQLErrors[0]?.message ||
        error?.networkError?.message ||
        t("something_went_wrong"),
      type: "error",
    });
  }

  function calculatePrice(delivery = 0, withDiscount: boolean = false) {
    let itemTotal = 0;
    cart.forEach((cartItem) => {
      itemTotal += Number(cartItem?.price || 0) * cartItem.quantity;
    });
    if (withDiscount && coupon && coupon.discount && isCouponApplied) {
      const clampedDiscount = Math.min(Math.max(Number(coupon.discount) || 0, 0), 100);
      itemTotal -= (clampedDiscount / 100) * itemTotal;
    }
    const deliveryAmount = delivery > 0 ? deliveryCharges : 0;
    return (itemTotal + deliveryAmount).toFixed(2);
  }

  function taxCalculation() {
    const tax = Number.isFinite(taxValue) ? taxValue : 0;
    if (tax <= 0) {
      return "0.00";
    }
    const delivery = isPickUp ? 0 : deliveryCharges;
    const amount = +calculatePrice(delivery, true);
    return ((amount / 100) * tax).toFixed(2);
  }

  function calculateTotal() {
    let total = 0;
    const delivery = isPickUp ? 0 : deliveryCharges;
    total += +calculatePrice(delivery, true);
    total += +taxCalculation();
    const numericTip = Number(selectedTip);
    total += Number.isFinite(numericTip) && numericTip > 0 ? numericTip : 0;
    return total.toFixed(2);
  }

  const directionsCallback = useCallback(
    (result: google.maps.DirectionsResult | null, status: string) => {
      setDirectionsAttempted(true);
      if (status === "OK" && result) {
        setDirections(result);
        onUseLocalStorage(
          "save",
          store_user_location_cache_key,
          JSON.stringify(result),
        );
      }
    },
    [store_user_location_cache_key],
  );

  const filteredPaymentMethods = !finalRestaurantData?.restaurant
    ?.stripeDetailsSubmitted
    ? PAYMENT_METHOD_LIST.filter((method) => method.value === "COD")
    : PAYMENT_METHOD_LIST;

  return (
    <>
      {/* Header with map */}
      <div className="relative">
        {isLoaded ? (
          <GoogleMap
            mapContainerStyle={{
              width: "100%",
              height: "35vh",
            }}
            options={{
              styles: theme === "dark" ? darkMapStyle : undefined,
              disableDefaultUI: true,
            }}
            center={mapCenter}
            zoom={13}
          >
            {hasValidOrigin && (
              <Marker
                position={origin}
                icon={{
                  url: RestIcon.src,
                  scaledSize: new window.google.maps.Size(40, 40),
                }}
              />
            )}

            {hasValidDestination && (
              <Marker
                position={destination}
                icon={{
                  url: HomeIcon.src,
                  scaledSize: new window.google.maps.Size(40, 40),
                }}
              />
            )}

            {canCalculateDirections &&
              !directions &&
              !isCheckingCache &&
              !directionsAttempted && (
                <DirectionsService
                  options={{
                    destination,
                    origin,
                    travelMode: google.maps.TravelMode.DRIVING,
                  }}
                  callback={directionsCallback}
                />
              )}
            {directions && (
              <DirectionsRenderer
                directions={directions}
                options={{
                  directions,
                  suppressMarkers: true,
                  polylineOptions: {
                    strokeColor: "#5AC12F",
                    strokeOpacity: 0.8,
                    strokeWeight: 3,
                    zIndex: 10,
                  },
                }}
              />
            )}
          </GoogleMap>
        ) : (
          <div
            aria-label={t("map_showing_delivery_route_alt")}
            className="w-full h-64 bg-gray-100 dark:bg-gray-800 relative flex items-center justify-center"
          >
            <div className="bg-primary-color text-white rounded-full w-12 h-12 flex items-center justify-center text-xl font-bold shadow">
              {t("map_home_marker_label")}
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <PaddingContainer className="pb-10">
        <div className="max-w-6xl md:pt-10 p-4 md:p-0 lg:flex lg:space-x-4">
          <div className="lg:w-3/4 md:mr-40 md:rtl:ml-40">
            {/* Delivery and Pickup Toggle */}
            <div className="flex justify-between bg-gray-100 dark:bg-gray-800 rounded-full p-2 mb-6">
              <button
                type="button"
                className={`w-1/2 ${
                  deliveryType === "Delivery"
                    ? "bg-primary-color"
                    : "bg-gray-100 dark:bg-gray-700"
                } text-white py-2 rounded-full flex items-center justify-center`}
                onClick={() => {
                  setDeliveryType("Delivery");
                  setIsPickUp(false);
                }}
              >
                <FontAwesomeIcon
                  icon={faBicycle}
                  className="mr-2 rtl:ml-2 text-gray-900 dark:text-gray-100"
                />
                <span className="font-medium text-gray-900 dark:text-gray-100 font-inter text-xs md:text-sm xl:[14px]">
                  {t("delivery_label")}
                </span>
              </button>

              <button
                type="button"
                className={`w-1/2 ${
                  deliveryType === "Pickup"
                    ? "bg-primary-color"
                    : "bg-gray-100 dark:bg-gray-700"
                } px-6 py-2 rounded-full mx-2 flex items-center justify-center`}
                onClick={() => {
                  setDeliveryType("Pickup");
                  setIsPickUp(true);
                }}
              >
                <FontAwesomeIcon
                  icon={faStore}
                  className="mr-2 rtl:ml-2 text-gray-900 dark:text-gray-100"
                />
                <span className="font-medium text-gray-900 dark:text-gray-100 font-inter text-xs md:text-sm xl:[14px]">
                  {t("pickup_label")}
                </span>
              </button>
            </div>

            {/* Section Title */}
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 text-base sm:text-lg md:text-[16px] lg:text-[18px]">
              {t("for_greater_hunger_title")}
            </h2>

            {/* Delivery Details */}
            <div className="bg-white dark:bg-gray-800 px-4 pt-4 pb-2 rounded-lg mb-4 border border-gray-300 dark:border-gray-700 w-full">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center">
                  {deliveryType === "Pickup" ? (
                    <FontAwesomeIcon
                      icon={faStore}
                      className="mr-2 rtl:ml-2 text-gray-900 dark:text-gray-100"
                    />
                  ) : (
                    <FontAwesomeIcon
                      icon={faBicycle}
                      className="mr-2 rtl:ml-2 text-gray-900 dark:text-gray-100"
                    />
                  )}

                  <p className="text-gray-900 dark:text-gray-100 leading-4 sm:leading-5 tracking-normal font-inter text-xs sm:text-sm md:text-sm align-middle">
                    <span className="font-semibold">
                      {" "}
                      {deliveryType === "Pickup"
                        ? t("pickup_label")
                        : t("delivery_label")}{" "}
                    </span>
                    <span className="font-normal">
                      {t("in_10_20_min_label")}{" "}
                    </span>
                    <span className="font-semibold">
                      {userAddress?.deliveryAddress}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            {/* Leave at Door */}
            <div
              className={
                deliveryType === "Pickup"
                  ? "hidden"
                  : "bg-white dark:bg-gray-800 px-4 pt-4 pb-2 rounded-lg mb-4 border border-gray-300 dark:border-gray-700 w-full"
              }
            >
              <div className="flex items-center">
                <input
                  className="mr-2 rtl:ml-2"
                  id="leave-at-door"
                  type="checkbox"
                  checked={shouldLeaveAtDoor}
                  onChange={() => setShouldLeaveAtDoor((prev) => !prev)}
                />
                <label
                  className="text-gray-900 dark:text-gray-100 leading-4 sm:leading-5 tracking-normal font-inter text-xs sm:text-sm md:text-sm align-middle"
                  htmlFor="leave-at-door"
                >
                  {t("leave_order_at_my_door_label")}
                </label>
              </div>
              <p className="text-gray-300 dark:text-gray-400 leading-4 sm:leading-5 tracking-normal font-inter text-xs sm:text-sm md:text-sm align-middle mt-2">
                {t("leave_at_door_info")}
              </p>
            </div>

            {/* Selected Items */}
            <div className="bg-white dark:bg-gray-800 pt-4 px-3 pb-2 rounded-lg mb-4 w-full">
              <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 text-base sm:text-lg md:text-[16px] lg:text-[18px]">
                {t("selected_items_label")}
              </h2>
              {cart.map((item) => (
                <div
                  key={`${item._id}-${item.variation?._id || ""}`}
                  className="flex items-center justify-between mb-2"
                >
                  <div className="flex items-start">
                    <Image
                      src={item.image || FALLBACK_IMAGE_SRC}
                      alt={item.foodTitle || t("food_item_label")}
                      width={50}
                      height={50}
                      className="w-12 h-12 rounded-full mr-2 rtl:ml-2 object-cover"
                    />
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-gray-100 text-sm sm:text-base md:text-[12px] lg:text-[14px] xl:text-[16px]">
                        {item.foodTitle}
                      </h3>
                      <div className="flex flex-col items-start">
                        {item?.optionTitles?.map(
                          (optionTitle, optionIndex) => (
                            <p
                              key={`${optionTitle}-${optionIndex}`}
                              className="text-gray-600 dark:text-gray-400 tracking-normal font-inter text-xs sm:text-[12px] md:text-[12px]"
                            >
                              + {optionTitle}
                            </p>
                          ),
                        )}
                      </div>
                      <p className="text-secondary-color font-semibold text-sm sm:text-base md:text-[11px] lg:text-[12px] xl:text-[14px]">
                        {CURRENCY_SYMBOL}
                        {item.price}
                      </p>
                    </div>
                  </div>

                  <div className="border border-secondary-color text-secondary-color py-1 px-3 rounded-lg text-xs sm:text-sm font-medium w-fit">
                    {item.quantity}
                  </div>
                </div>
              ))}
              <button
                type="button"
                className="text-gray-900 dark:text-gray-100 mt-2 font-semibold mb-2 text-sm sm:text-base md:text-[12px] lg:text-[12px] xl:text-[14px]"
                onClick={() => {
                  const currentShopType = onUseLocalStorage(
                    "get",
                    "currentShopType",
                  );
                  const storedRestaurantId = onUseLocalStorage(
                    "get",
                    "restaurant",
                  );
                  const restaurantSlug = onUseLocalStorage(
                    "get",
                    "restaurant-slug",
                  );
                  if (currentShopType && restaurantSlug && storedRestaurantId) {
                    router.replace(
                      `/${currentShopType}/${restaurantSlug}/${storedRestaurantId}`,
                    );
                  } else {
                    router.back();
                  }
                }}
              >
                {t("add_more_items_button")}
              </button>
            </div>

            {orderInstructions && orderInstructions.length > 0 && (
              <>
                <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 text-base sm:text-lg md:text-[16px] lg:text-[18px]">
                  {t("order_instruction_label")}
                </h2>
                <p className="text-gray-500 dark:text-gray-400 mb-4 leading-5 sm:leading-5 tracking-normal font-inter text-xs sm:text-sm md:text-sm align-middle mt-2">
                  {orderInstructions}
                </p>
              </>
            )}

            {/* Payment Details */}
            <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 text-base sm:text-lg md:text-[16px] lg:text-[18px]">
              {t("payment_details_label")}
            </h2>
            {filteredPaymentMethods.map((paymentMethodItem, methodIndex) => {
              const inputId = `payment-method-${paymentMethodItem.value}-${methodIndex}`;
              return (
                <div
                  key={`${paymentMethodItem.value}-${methodIndex}`}
                  className="bg-white dark:bg-gray-800 px-4 pt-4 pb-2 rounded-lg mb-4 border border-gray-300 dark:border-gray-700 w-full"
                >
                  <div className="flex items-center justify-between mb-2">
                    <label
                      className="text-gray-600 dark:text-gray-300 flex items-center text-sm sm:text-base md:text-[12px] lg:text-[12px] xl:text-[14px] cursor-pointer"
                      htmlFor={inputId}
                    >
                      <span className="font-medium pr-1 rtl:pl-1">
                        {CURRENCY_SYMBOL}
                      </span>
                      {t(paymentMethodItem.label)}
                    </label>
                    <input
                      className="mr-2"
                      id={inputId}
                      name="payment"
                      type="radio"
                      checked={paymentMethod === paymentMethodItem.value}
                      value={paymentMethodItem.value}
                      onChange={() => setPaymentMethod(paymentMethodItem.value)}
                    />
                  </div>
                </div>
              );
            })}

            {/* Tip the Courier */}
            {!isPickUp && (
              <div className="bg-white dark:bg-gray-900 mb-6 w-full">
                <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 text-base sm:text-lg md:text-[16px] lg:text-[18px]">
                  {t("tip_the_courier_label")}
                </h2>
                <div className="border border-gray-300 dark:border-gray-700 rounded-lg p-5">
                  <p className="text-gray-500 dark:text-gray-400 mb-4 leading-5 sm:leading-5 tracking-normal font-inter text-xs sm:text-sm md:text-sm align-middle mt-2">
                    {t("tip_courier_info")}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {tipData?.tips?.tipVariations?.map(
                      (tip: string, index: number) => (
                        <button
                          type="button"
                          key={index}
                          className={`text-[12px] ${
                            selectedTip === tip
                              ? "text-white bg-secondary-color"
                              : "text-secondary-color bg-white dark:bg-gray-800 dark:text-secondary-color"
                          } border border-secondary-color px-4 py-2 rounded-full w-full`}
                          onClick={() => {
                            if (selectedTip === tip) {
                              setSelectedTip("");
                            } else {
                              setSelectedTip(tip);
                            }
                          }}
                        >
                          {tip !== "Other" ? CURRENCY_SYMBOL : ""}
                          {tip}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Promo Code */}
            <div className="bg-white dark:bg-gray-900 pb-2 rounded-lg mb-4 w-full">
              <h2 className="font-semibold text-gray-900 dark:text-gray-100 mb-2 text-base sm:text-lg md:text-[16px] lg:text-[18px]">
                {t("promo_code_label")}
              </h2>
              {isCouponApplied ? (
                <div className="flex items-center">
                  <Message
                    className="dark:bg-gray-800"
                    severity="success"
                    text={t("coupon_applied_successfully_message")}
                  />

                  <button
                    type="button"
                    className="border border-red-500 text-red-500 hover:bg-red-50 dark:border-red-500 dark:hover:border-red-700 dark:hover:bg-inherit rtl:mr-3 ml-3 sm:mt-0 mt-2 sm:w-fit w-full h-10 px-8 space-x-2 font-medium tracking-normal font-inter text-sm sm:text-base md:text-[12px] lg:text-[14px] rounded-full"
                    onClick={() => {
                      setIsCouponApplied(false);
                      setCoupon(null);
                      setCouponText("");
                      clearCouponStorage();
                    }}
                  >
                    {couponLoading ? (
                      <FontAwesomeIcon icon={faSpinner} spin />
                    ) : (
                      <span>{t("Remove")}</span>
                    )}
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-gray-500 dark:text-gray-400 mb-4 leading-5 sm:leading-5 tracking-normal font-inter text-xs sm:text-sm md:text-sm align-middle mt-2">
                    {t("promo_code_info")}
                  </p>
                  <div className="flex items-center flex-wrap space-x-2">
                    <input
                      className="flex-grow p-2 border border-gray-300 dark:border-gray-700 dark:text-gray-100 dark:bg-gray-800 rounded text-[12px] md:text-[14px]"
                      placeholder={t("enter_promo_code_placeholder")}
                      type="text"
                      value={couponText}
                      onChange={(e) => setCouponText(e.target.value)}
                      disabled={couponLoading}
                    />
                    <button
                      type="button"
                      className="bg-primary-color rtl:mr-2 sm:mt-0 mt-2 sm:w-fit w-full h-10 px-8 space-x-2 font-medium text-gray-900 dark:text-gray-900 tracking-normal font-inter text-sm sm:text-base md:text-[12px] lg:text-[14px] rounded-full disabled:opacity-60 disabled:cursor-not-allowed"
                      onClick={onApplyCoupon}
                      disabled={cart.length === 0 || !couponText.trim() || couponLoading}
                    >
                      {couponLoading ? (
                        <FontAwesomeIcon icon={faSpinner} spin />
                      ) : (
                        <span>{t("submit_button")}</span>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Order Summary - Large Screen */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3 }}
            className="hidden sticky top-20 h-max lg:block lg:w-1/3 lg:m-0 pb-10"
          >
            <div
              className="bg-white dark:bg-gray-800 p-2 top-4 rounded-lg shadow-md border border-gray-300 dark:border-gray-700 expandable max-h-0 sm:max-h-full lg:block hidden"
              id="price-summary"
            >
              <h2 className="text-sm lg:text-lg font-semibold text-left flex justify-between dark:text-white">
                {t("prices_in_label")} {CURRENCY}
                <InfoSvg />
              </h2>
              <p className="text-gray-400 dark:text-gray-400 mb-3 text-left leading-5 tracking-normal font-inter text-xs lg:text-[16px]">
                {t("inc_taxes_label")}
              </p>

              <div className="flex justify-between mb-1 text-xs lg:text-[14px]">
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {t("item_subtotal_label")}
                </span>
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {CURRENCY_SYMBOL}
                  {calculatePrice(0)}
                </span>
              </div>

              {deliveryType === "Delivery" && (
                <div className="flex justify-between mb-1 text-xs lg:text-[14px]">
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {t("delivery_with_distance_label")} ({distance} {t("km_unit")})
                  </span>
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {CURRENCY_SYMBOL}
                    {deliveryCharges.toFixed(2)}
                  </span>
                </div>
              )}

              {selectedTip && (
                <div className="flex justify-between mb-1 text-xs lg:text-[14px]">
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {t("tip_label")}
                  </span>
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {`${CURRENCY_SYMBOL} ${selectedTip}`}
                  </span>
                </div>
              )}

              <div className="flex justify-between mb-1 text-xs lg:text-[14px]">
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {t("tax_label")}
                </span>
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {CURRENCY_SYMBOL}
                  {taxCalculation()}
                </span>
              </div>

              <Divider />

              {isCouponApplied && (
                <div className="flex justify-between mb-1 text-xs lg:text-[14px]">
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {t("discount_label")}
                  </span>
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {`-${CURRENCY_SYMBOL} ${(
                      Number(calculatePrice(0, false)) -
                      Number(calculatePrice(0, true))
                    ).toFixed(2)}`}
                  </span>
                </div>
              )}

              <div className="flex justify-between font-semibold mb-4 text-xs lg:text-[16px] dark:text-white">
                <span>{t("total_sum_label")}</span>
                <span>{`${CURRENCY_SYMBOL} ${calculateTotal()}`}</span>
              </div>

              <button
                type="button"
                className="bg-primary-color text-gray-900 dark:text-gray-900 w-full py-2 rounded-full font-semibold text-xs lg:text-[16px] disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={onPlaceOrder}
                disabled={cart.length === 0 || loadingOrderMutation}
              >
                {loadingOrderMutation ? (
                  <FontAwesomeIcon icon={faSpinner} spin />
                ) : (
                  <span>{t("click_to_order_button")}</span>
                )}
              </button>
            </div>
          </motion.div>

          {/* Order Summary - Medium & Small Screens */}
          <div className="block lg:hidden md:mr-40">
            <div
              className="bg-white dark:bg-gray-800 dark:text-white p-2 sticky top-4 rounded-lg shadow-md border border-gray-300 expandable h-fit lg:hidden block"
              id="price-summary-mobile"
            >
              <h2 className="text-sm lg:text-base font-semibold text-left flex justify-between dark:text-white">
                {t("prices_in_label")} {CURRENCY}
                <InfoSvg />
              </h2>
              <p className="text-gray-400 dark:text-white mb-3 text-left leading-5 tracking-normal font-inter text-xs lg:text-[10px]">
                {t("inc_taxes_label")}
              </p>

              <div className="flex justify-between mb-1 text-xs lg:text-[12px]">
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {t("item_subtotal_label")}
                </span>
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {CURRENCY_SYMBOL}
                  {calculatePrice(0)}
                </span>
              </div>

              {deliveryType === "Delivery" && (
                <div className="flex justify-between mb-1 text-xs lg:text-[12px]">
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {t("delivery_with_distance_label")} ({distance} {t("km_unit")})
                  </span>
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {CURRENCY_SYMBOL}
                    {deliveryCharges.toFixed(2)}
                  </span>
                </div>
              )}

              {selectedTip && (
                <div className="flex justify-between mb-1 text-xs lg:text-[12px]">
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {t("tip_label")}
                  </span>
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {`${CURRENCY_SYMBOL} ${selectedTip}`}
                  </span>
                </div>
              )}

              <div className="flex justify-between mb-1 text-xs lg:text-[12px]">
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {t("tax_label")}
                </span>
                <span className="font-inter text-gray-900 dark:text-white leading-5">
                  {CURRENCY_SYMBOL}
                  {taxCalculation()}
                </span>
              </div>

              <Divider />

              {isCouponApplied && (
                <div className="flex justify-between mb-1 text-xs lg:text-[12px]">
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {t("discount_label")}
                  </span>
                  <span className="font-inter text-gray-900 dark:text-white leading-5">
                    {`-${CURRENCY_SYMBOL} ${(
                      Number(calculatePrice(0, false)) -
                      Number(calculatePrice(0, true))
                    ).toFixed(2)}`}
                  </span>
                </div>
              )}

              <div className="flex justify-between font-semibold mb-4 text-xs lg:text-[14px] dark:text-white">
                <span>{t("total_sum_label")}</span>
                <span>{`${CURRENCY_SYMBOL} ${calculateTotal()}`}</span>
              </div>

              <button
                type="button"
                className="bg-primary-color text-gray-900 dark:text-white w-full py-2 rounded-full text-xs lg:text-[12px] disabled:opacity-60 disabled:cursor-not-allowed"
                onClick={onPlaceOrder}
                disabled={cart.length === 0 || loadingOrderMutation}
              >
                {loadingOrderMutation ? (
                  <FontAwesomeIcon icon={faSpinner} spin />
                ) : (
                  <span>{t("click_to_order_button")}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      </PaddingContainer>

      <UserAddressComponent
        confirmYourAddress={true}
        visible={isUserAddressModalOpen}
        onHide={() => {
          setIsUserAddressModalOpen(false);
          setIsAddressSelectedOnce(true);
        }}
      />
    </>
  );
}