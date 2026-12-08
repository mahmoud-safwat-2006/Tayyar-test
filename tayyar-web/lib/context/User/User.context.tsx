/* eslint-disable max-lines */
"use client";

import { GET_USER_PROFILE, ORDERS } from "@/lib/api/graphql";
import { saveNotificationTokenWeb } from "@/lib/api/graphql/mutations";
import { orderStatusChanged } from "@/lib/api/graphql/subscription";
import {
  ApolloError,
  gql,
  LazyQueryExecFunction,
  OperationVariables,
  useApolloClient,
  useLazyQuery,
  useMutation,
} from "@apollo/client";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { v4 } from "uuid";

import {
  IAddon,
  ICategory,
  IFood,
  IOption,
  IOrder,
  IOrderEta,
  IRestaurant,
  IVariation,
} from "@/lib/utils/interfaces";
import {
  getAccessToken,
  invalidateClientSession,
} from "@/lib/utils/methods/auth";
import { modeStorage, useAppMode } from "@/lib/mode";
import {
  getSingleVendorCartDisplayPricing,
  isSingleVendorCartConfiguration,
  serializeSingleVendorCartAddons,
  type SingleVendorCartAddonSelection,
} from "@/lib/mode/singleVendorCart";
import {
  SINGLE_VENDOR_ACTIVE_ORDERS,
  SINGLE_VENDOR_CART,
  SINGLE_VENDOR_CLEAR_CART,
  SINGLE_VENDOR_ORDER_STATUS,
  SINGLE_VENDOR_PROFILE,
  SINGLE_VENDOR_UPDATE_CART,
  SINGLE_VENDOR_UPDATE_CART_COUNT,
} from "@/lib/api/graphql/single-vendor";

const SUBSCRIPTION_ORDERS = gql`
  ${orderStatusChanged}
`;
const SAVE_NOTIFICATION_TOKEN_WEB = gql`
  ${saveNotificationTokenWeb}
`;

export interface CartItem {
  image: string;
  key: string;
  _id: string;
  quantity: number;
  variation: {
    _id: string;
  };
  addons?: SingleVendorCartAddonSelection[];
  specialInstructions?: string;
  title?: string;
  foodTitle?: string;
  variationTitle?: string;
  optionTitles?: string[];
  price?: string | number;
  actualUnitPrice?: number;
  discountedUnitPrice?: number;
  dealInfo?: {
    dealId?: string;
    dealTitle?: string;
    discountValue?: number;
    discountType?: string;
  } | null;
  categoryId?: string;
}

export interface SingleVendorCartQuantityInput {
  foodId: string;
  categoryId: string;
  variationId: string;
  quantity: number;
  image?: string;
  foodTitle?: string;
  variationTitle?: string;
  unitPrice?: number;
  addons?: SingleVendorCartAddonSelection[];
}

export interface ProfileType {
  _id: string;
  name: string;
  phone: string;
  phoneIsVerified: boolean;
  email: string;
  emailIsVerified: boolean;
  notificationToken: string;
  isOrderNotification: boolean;
  isOfferNotification: boolean;
  addresses: Array<{
    _id: string;
    label: string;
    deliveryAddress: string;
    details: string;
    location: {
      coordinates: [number, number];
    };
    selected: boolean;
  }>;
  favourite: string[];
  stripe_plan_id?: string;
}

export interface OrderType {
  _id: string;
  orderId: string;
  restaurant: {
    _id: string;
    name: string;
    image: string;
    slug: string;
    address: string;
    location: {
      coordinates: [number, number];
    };
  };
  deliveryAddress: {
    location: {
      coordinates: [number, number];
    };
    deliveryAddress: string;
  };
  items: CartItem[];
  user: {
    _id: string;
    name: string;
    phone: string;
  };
  rider?: {
    _id: string;
    name: string;
  };
  review?: {
    _id: string;
  };
  paymentMethod: string;
  paidAmount: number;
  orderAmount: number;
  orderStatus: string;
  deliveryCharges: number;
  tipping: number;
  taxationAmount: number;
  orderDate: string;
  expectedTime: string;
  isPickedUp: boolean;
  createdAt: string;
  completionTime: string;
  cancelledAt?: string;
  assignedAt?: string;
  deliveredAt?: string;
  acceptedAt?: string;
  pickedAt?: string;
  preparationTime: number;
  eta?: IOrderEta | null;
}

interface SingleVendorCartAddonResponse {
  addonId: string;
  optionId: string;
  title?: string;
}

interface SingleVendorCartVariationResponse {
  _id?: string;
  variationId: string;
  variationTitle?: string;
  quantity?: number | string | null;
  unitPrice?: number | string | null;
  actualUnitPrice?: number | string | null;
  discountedUnitPrice?: number | string | null;
  actualItemTotal?: number | string | null;
  discountedItemTotal?: number | string | null;
  itemTotal?: number | string | null;
  dealInfo?: CartItem["dealInfo"];
  addons?: SingleVendorCartAddonResponse[];
}

interface SingleVendorCartFoodResponse {
  foodId: string;
  foodTitle?: string;
  foodImage?: string;
  categoryId?: string;
  variations?: SingleVendorCartVariationResponse[];
}

interface SingleVendorCartResponse {
  foods?: SingleVendorCartFoodResponse[];
}

export interface UserContextType {
  isLoggedIn: boolean;
  loadingProfile: boolean;
  errorProfile: ApolloError | undefined;
  profile: ProfileType | null;
  setTokenAsync: (token: string, cb?: () => void) => Promise<void>;
  logout: () => Promise<void>;
  loadingOrders: boolean;
  errorOrders: ApolloError | undefined;
  orders: OrderType[];
  fetchOrders: () => void;
  fetchMoreOrdersFunc: () => void;
  networkStatusOrders: number;
  cart: CartItem[];
  cartCount: number;
  clearCart: () => void;
  updateCart: (cart: CartItem[]) => Promise<void>;
  addQuantity: (key: string, quantity?: number) => Promise<void>;
  removeQuantity: (key: string) => Promise<void>;
  addItem: (
    image: string,
    foodId: string,
    variationId: string,
    restaurantId: string,
    quantity?: number,
    addons?: Array<{
      _id: string;
      options: Array<{
        _id: string;
      }>;
    }>,
    specialInstructions?: string,
  ) => Promise<void>;
  checkItemCart: (itemId: string) => {
    exist: boolean;
    quantity: number;
    key?: string;
  };
  deleteItem: (key: string) => Promise<void>;
  restaurant: string | null;
  setCartRestaurant: (id: string) => Promise<void>;
  isLoading: boolean;
  updateItemQuantity: (key: string, changeAmount: number) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
  calculateSubtotal: () => string;
  transformCartWithFoodInfo: (
    cartItems: CartItem[],
    foodsData: IRestaurant,
  ) => CartItem[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  fetchProfile: LazyQueryExecFunction<any, OperationVariables>;
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  setSingleVendorItemQuantity: (
    input: SingleVendorCartQuantityInput,
  ) => Promise<void>;
}

const UserContext = createContext<UserContextType>({} as UserContextType);

export const UserProvider: React.FC<{ children: ReactNode }> = (props) => {
  const { mode, isSingleVendor } = useAppMode();
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const client = useApolloClient();
  const [token, setToken] = useState<string | null>(
    typeof window !== "undefined" ? getAccessToken(mode) : null,
  );
  const [cart, setCart] = useState<CartItem[]>([]);
  const [restaurant, setRestaurant] = useState<string | null>(null);
  const lastNotifiedProfileIdRef = useRef<string | null>(null);

  const [saveNotificationToken] = useMutation(SAVE_NOTIFICATION_TOKEN_WEB, {
    onError: () => {
      // Notification token sync failure should not block storefront usage
    },
  });

  const normalizeSingleCart = useCallback(
    (response?: SingleVendorCartResponse | null): CartItem[] =>
      (response?.foods ?? []).flatMap((food) =>
        (food.variations ?? []).map((variation) => {
          const pricing = getSingleVendorCartDisplayPricing(variation);

          return {
            key: variation._id || `${food.foodId}-${variation.variationId}`,
            _id: food.foodId,
            image: food.foodImage || "",
            quantity: Number(variation.quantity) || 0,
            variation: { _id: variation.variationId },
            title: food.foodTitle,
            foodTitle: food.foodTitle,
            variationTitle: variation.variationTitle,
            price: pricing.discountedUnitPrice,
            actualUnitPrice: pricing.actualUnitPrice,
            discountedUnitPrice: pricing.discountedUnitPrice,
            dealInfo: variation.dealInfo,
            categoryId: food.categoryId,
            optionTitles: (variation.addons ?? [])
              .map((addon) => addon.title)
              .filter((title): title is string => Boolean(title)),
            addons: (variation.addons ?? []).map((addon) => ({
              _id: addon.addonId,
              options: [{ _id: addon.optionId, title: addon.title }],
            })),
          };
        }),
      ),
    [],
  );

  const [fetchSingleCart, { data: singleCartData }] = useLazyQuery(
    SINGLE_VENDOR_CART,
    {
      fetchPolicy: "network-only",
    },
  );

  const [updateSingleCart] = useMutation(SINGLE_VENDOR_UPDATE_CART, {
    onCompleted: (data) => setCart(normalizeSingleCart(data?.userCartData)),
  });
  const [updateSingleCartCount] = useMutation(SINGLE_VENDOR_UPDATE_CART_COUNT);
  const [clearSingleCart] = useMutation(SINGLE_VENDOR_CLEAR_CART);

  const [
    fetchProfile,
    {
      called: calledProfile,
      loading: loadingProfile,
      error: errorProfile,
      data: dataProfile,
    },
  ] = useLazyQuery(isSingleVendor ? SINGLE_VENDOR_PROFILE : GET_USER_PROFILE, {
    fetchPolicy: "cache-and-network",
  });

  const [
    executeFetchOrders,
    {
      called: calledOrders,
      loading: loadingOrders,
      error: errorOrders,
      data: dataOrders,
      networkStatus: networkStatusOrders,
      fetchMore: fetchMoreOrders,
      subscribeToMore: subscribeToMoreOrders,
    },
  ] = useLazyQuery(isSingleVendor ? SINGLE_VENDOR_ACTIVE_ORDERS : ORDERS, {
    fetchPolicy: "cache-and-network",
  });

  const fetchOrders = useCallback(() => {
    return executeFetchOrders({
      variables: {
        page: 1,
        limit: 300,
      },
    });
  }, [executeFetchOrders]);

  useEffect(() => {
    if (singleCartData?.getUserCart) {
      setCart(normalizeSingleCart(singleCartData.getUserCart));
    }
  }, [singleCartData, normalizeSingleCart]);

  const updateNotificationToken = useCallback(() => {
    if (typeof window === "undefined") return;
    const messagingToken = modeStorage.get("messaging-token", mode);
    if (messagingToken) {
      void saveNotificationToken({ variables: { token: messagingToken } });
    }
  }, [mode, saveNotificationToken]);

  useEffect(() => {
    const profileId = dataProfile?.profile?._id;
    if (!profileId || lastNotifiedProfileIdRef.current === profileId) return;
    lastNotifiedProfileIdRef.current = profileId;
    updateNotificationToken();
  }, [dataProfile, updateNotificationToken]);

  const transformCartWithFoodInfo = useCallback(
    (cartItems: CartItem[], foodsData: IRestaurant): CartItem[] => {
      if (!foodsData || !cartItems.length) return cartItems;

      const foods = foodsData.categories
        ? foodsData.categories.flatMap((c: ICategory) => c.foods)
        : [];

      const { addons, options } = foodsData;
      if (!foods.length || !addons || !options) return cartItems;

      return cartItems.map((cartItem) => {
        const foodItem = foods.find((food: IFood) => food._id === cartItem._id);
        if (!foodItem) return cartItem;

        const variationItem = foodItem.variations.find(
          (v: IVariation) => v._id === cartItem.variation._id,
        );
        if (!variationItem) return cartItem;

        const foodTitle = foodItem.title;
        const variationTitle = variationItem.title;
        const title = `${foodTitle}(${variationTitle})`;

        let totalPrice = Number(variationItem.price) || 0;
        const optionTitles: string[] = [];

        if (cartItem.addons && cartItem.addons.length > 0) {
          cartItem.addons.forEach((addon) => {
            const addonItem = addons.find((a: IAddon) => a._id === addon._id);
            if (!addonItem) return;

            addon.options.forEach((opt) => {
              const optionItem = options.find(
                (o: IOption) => o._id === opt._id,
              );
              if (!optionItem) return;

              totalPrice += Number(optionItem.price) || 0;
              if (optionItem.title) {
                optionTitles.push(optionItem.title);
              }
            });
          });
        }

        return {
          ...cartItem,
          foodTitle,
          variationTitle,
          title,
          optionTitles,
          price: totalPrice.toFixed(2),
        };
      });
    },
    [],
  );

  const onInit = useCallback(
    async (isSubscribed: boolean) => {
      if (!isSubscribed) return;

      setIsLoading(true);

      const currentToken = getAccessToken(mode) || null;
      setToken(currentToken);

      try {
        if (currentToken) {
          await fetchProfile();
          await fetchOrders();
          if (isSingleVendor) {
            await fetchSingleCart();
          }
        }
      } catch {
        // Ignore transient network failures during initial bootstrap
      } finally {
        if (isSubscribed) {
          setIsLoading(false);
        }
      }
    },
    [fetchProfile, fetchOrders, fetchSingleCart, isSingleVendor, mode],
  );

  const setCartRestaurant = useCallback(
    async (id: string) => {
      setRestaurant(id);
      if (typeof window !== "undefined") {
        modeStorage.set("restaurant", id, mode);
      }
    },
    [mode],
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRestaurant = modeStorage.get("restaurant", mode);
      const storedCart = modeStorage.get("cartItems", mode);

      if (storedRestaurant) {
        setRestaurant(storedRestaurant);
      }

      if (storedCart) {
        try {
          const parsed: unknown = JSON.parse(storedCart);
          setCart(Array.isArray(parsed) ? (parsed as CartItem[]) : []);
        } catch {
          modeStorage.remove("cartItems", mode);
          setCart([]);
        }
      }
    }

    setIsLoading(false);
  }, [mode]);

  useEffect(() => {
    let isSubscribed = true;
    void onInit(isSubscribed);

    return () => {
      isSubscribed = false;
    };
  }, [token, onInit]);

  const setTokenAsync = useCallback(
    async (tokenReq: string, cb: () => void = () => {}) => {
      setToken(tokenReq);
      if (typeof window !== "undefined") {
        modeStorage.set("token", tokenReq, mode);
      }
      cb();
    },
    [mode],
  );

  const logout = useCallback(async () => {
    try {
      invalidateClientSession(mode);
      lastNotifiedProfileIdRef.current = null;
      setCart([]);
      setRestaurant(null);
      setToken(null);
      await client.resetStore();
    } catch {
      // Ensure client session remains cleared even if Apollo store reset rejects
    }
  }, [client, mode]);

  useEffect(() => {
    const profileId = dataProfile?.profile?._id;
    if (!subscribeToMoreOrders || !profileId) return;

    let unsubscribeOrders: (() => void) | undefined;
    try {
      unsubscribeOrders = subscribeToMoreOrders({
        document: isSingleVendor
          ? SINGLE_VENDOR_ORDER_STATUS
          : SUBSCRIPTION_ORDERS,
        variables: { userId: profileId },
        updateQuery: (prev, { subscriptionData }) => {
          const statusChange = subscriptionData.data?.orderStatusChanged;
          if (!statusChange) return prev;

          const order = (
            isSingleVendor ? statusChange.rawOrder : statusChange.order
          ) as IOrder | undefined;
          if (!order?._id) return prev;

          if (isSingleVendor) {
            const previous: IOrder[] = prev?.getUsersActiveOrders ?? [];
            const existing = previous.findIndex(
              (item) => item._id === order._id,
            );
            const next =
              existing < 0
                ? [order, ...previous]
                : previous.map((item) =>
                    item._id === order._id ? { ...item, ...order } : item,
                  );
            return { ...prev, getUsersActiveOrders: next };
          }

          const prevOrders = Array.isArray(prev?.orders)
            ? (prev.orders as IOrder[])
            : [];

          if (statusChange.origin === "new") {
            if (prevOrders.some((o) => o._id === order._id)) {
              return prev;
            }
            return {
              orders: [order, ...prevOrders],
            };
          }

          const newList = [...prevOrders];
          const orderIndex = newList.findIndex((o) => o._id === order._id);
          if (orderIndex > -1) {
            newList[orderIndex] = {
              ...newList[orderIndex],
              ...order,
              restaurant: {
                ...newList[orderIndex].restaurant,
                ...order.restaurant,
              },
            };
          }
          return {
            orders: newList,
          };
        },
      });
    } catch {
      return;
    }

    const unsubscribeAsPromise = () => {
      unsubscribeOrders?.();
      return Promise.resolve();
    };
    client.onResetStore(unsubscribeAsPromise);

    return () => {
      unsubscribeOrders?.();
    };
  }, [client, dataProfile?.profile?._id, isSingleVendor, subscribeToMoreOrders]);

  const fetchMoreOrdersFunc = useCallback(() => {
    if (networkStatusOrders === 7 && fetchMoreOrders) {
      if (isSingleVendor) {
        void fetchMoreOrders({
          variables: {
            page:
              Math.floor((dataOrders?.getUsersActiveOrders?.length ?? 0) / 20) +
              1,
            limit: 20,
          },
          updateQuery: (previousResult, { fetchMoreResult }) => ({
            ...previousResult,
            getUsersActiveOrders: [
              ...(previousResult.getUsersActiveOrders ?? []),
              ...(fetchMoreResult?.getUsersActiveOrders ?? []),
            ],
          }),
        });
        return;
      }

      void fetchMoreOrders({
        variables: { offset: (dataOrders?.orders?.length ?? 0) + 1 },
        updateQuery: (previousResult, { fetchMoreResult }) => {
          if (!fetchMoreResult?.orders?.length) {
            return previousResult;
          }
          return {
            orders: (previousResult.orders ?? []).concat(
              fetchMoreResult.orders,
            ),
          };
        },
      });
    }
  }, [dataOrders, fetchMoreOrders, isSingleVendor, networkStatusOrders]);

  const clearCart = useCallback(() => {
    setCart([]);
    setRestaurant(null);
    if (typeof window !== "undefined") {
      modeStorage.remove("cartItems", mode);
      modeStorage.remove("restaurant", mode);
    }
    if (isSingleVendor) void clearSingleCart();
  }, [clearSingleCart, isSingleVendor, mode]);

  const addQuantity = useCallback(
    async (key: string, quantity: number = 1) => {
      setCart((prevCart) => {
        const cartIndex = prevCart.findIndex((c) => c.key === key);
        if (cartIndex === -1) return prevCart;

        const updatedCart = prevCart.map((item, idx) =>
          idx === cartIndex
            ? { ...item, quantity: item.quantity + quantity }
            : item,
        );

        if (typeof window !== "undefined") {
          modeStorage.set("cartItems", JSON.stringify(updatedCart), mode);
        }
        return updatedCart;
      });
    },
    [mode],
  );

  const deleteItem = useCallback(
    async (key: string) => {
      setCart((prevCart) => {
        const items = prevCart.filter((c) => c.key !== key && c.quantity > 0);
        if (typeof window !== "undefined") {
          if (items.length === 0) {
            modeStorage.remove("cartItems", mode);
            modeStorage.remove("restaurant", mode);
            queueMicrotask(() => setRestaurant(null));
          } else {
            modeStorage.set("cartItems", JSON.stringify(items), mode);
          }
        }
        return items;
      });
    },
    [mode],
  );

  const removeQuantity = useCallback(
    async (key: string) => {
      setCart((prevCart) => {
        const cartIndex = prevCart.findIndex((c) => c.key === key);
        if (cartIndex === -1) return prevCart;

        const items = prevCart
          .map((item, idx) =>
            idx === cartIndex
              ? { ...item, quantity: item.quantity - 1 }
              : item,
          )
          .filter((c) => c.quantity > 0);

        if (typeof window !== "undefined") {
          if (items.length === 0) {
            modeStorage.remove("cartItems", mode);
            modeStorage.remove("restaurant", mode);
            queueMicrotask(() => setRestaurant(null));
          } else {
            modeStorage.set("cartItems", JSON.stringify(items), mode);
          }
        }
        return items;
      });
    },
    [mode],
  );

  const checkItemCart = useCallback(
    (itemId: string) => {
      const cartIndex = cart.findIndex((c) => c._id === itemId);
      if (cartIndex < 0) {
        return {
          exist: false,
          quantity: 0,
        };
      }
      return {
        exist: true,
        quantity: cart[cartIndex].quantity,
        key: cart[cartIndex].key,
      };
    },
    [cart],
  );

  const numberOfCartItems = useCallback(() => {
    return cart.map((c) => c.quantity).reduce((a, b) => a + b, 0);
  }, [cart]);

  const addItem = useCallback(
    async (
      image: string,
      foodId: string,
      variationId: string,
      restaurantId: string,
      quantity: number = 1,
      addons: SingleVendorCartAddonSelection[] = [],
      specialInstructions: string = "",
    ) => {
      if (isSingleVendor) {
        void updateSingleCart({
          variables: {
            input: {
              food: [
                {
                  _id: foodId,
                  categoryId: restaurantId || "",
                  variation: {
                    _id: variationId,
                    addons: serializeSingleVendorCartAddons(addons),
                    count: quantity,
                  },
                },
              ],
            },
          },
        });
        return;
      }

      const needsClear = Boolean(restaurantId && restaurant !== restaurantId);

      const newItem: CartItem = {
        image,
        key: v4(),
        _id: foodId,
        quantity,
        variation: {
          _id: variationId,
        },
        addons,
        specialInstructions,
      };

      await setCartRestaurant(restaurantId);

      setCart((prevCart) => {
        const cartItems = needsClear ? [] : [...prevCart];
        const updatedCart = [...cartItems, newItem];

        if (typeof window !== "undefined") {
          modeStorage.set("cartItems", JSON.stringify(updatedCart), mode);
        }

        return updatedCart;
      });
    },
    [isSingleVendor, mode, restaurant, setCartRestaurant, updateSingleCart],
  );

  const setSingleVendorItemQuantity = useCallback(
    async (input: SingleVendorCartQuantityInput) => {
      if (!isSingleVendor) return;

      const quantity = Math.max(0, Math.floor(input.quantity));
      const existing = cart.find((item) =>
        isSingleVendorCartConfiguration(
          item,
          input.foodId,
          input.variationId,
          input.addons,
        ),
      );

      setCart((currentCart) => {
        const currentIndex = currentCart.findIndex((item) =>
          isSingleVendorCartConfiguration(
            item,
            input.foodId,
            input.variationId,
            input.addons,
          ),
        );

        if (quantity === 0) {
          return currentCart.filter((_, index) => index !== currentIndex);
        }

        if (currentIndex >= 0) {
          return currentCart.map((item, index) =>
            index === currentIndex ? { ...item, quantity } : item,
          );
        }

        return [
          ...currentCart,
          {
            key: `optimistic:${input.foodId}:${input.variationId}`,
            _id: input.foodId,
            variation: { _id: input.variationId },
            quantity,
            categoryId: input.categoryId,
            image: input.image ?? "",
            title: input.foodTitle,
            foodTitle: input.foodTitle,
            variationTitle: input.variationTitle,
            price: input.unitPrice,
            addons: input.addons ?? [],
          },
        ];
      });

      try {
        if (existing && !existing.key.startsWith("optimistic:")) {
          const response = await updateSingleCartCount({
            variables: {
              input: {
                variation_id: existing.key,
                foodId: input.foodId,
                categoryId: input.categoryId || existing.categoryId,
                variationId: input.variationId,
                action:
                  quantity === 0
                    ? "delete"
                    : quantity > existing.quantity
                      ? "increase"
                      : "decrease",
                count: quantity,
              },
            },
          });

          if (!response.data?.updateUserCartCount?.success) {
            throw new Error(
              response.data?.updateUserCartCount?.message ||
                "Unable to update cart",
            );
          }
        } else if (quantity > 0) {
          const response = await updateSingleCart({
            variables: {
              input: {
                food: [
                  {
                    _id: input.foodId,
                    categoryId: input.categoryId,
                    variation: {
                      _id: input.variationId,
                      addons: serializeSingleVendorCartAddons(input.addons),
                      count: quantity,
                    },
                  },
                ],
              },
            },
          });

          if (!response.data?.userCartData?.success) {
            throw new Error(
              response.data?.userCartData?.message || "Unable to update cart",
            );
          }
        }
      } catch (error) {
        await fetchSingleCart();
        throw error;
      }
    },
    [
      cart,
      fetchSingleCart,
      isSingleVendor,
      updateSingleCart,
      updateSingleCartCount,
    ],
  );

  const updateCart = useCallback(
    async (updatedCart: CartItem[]) => {
      if (JSON.stringify(cart) === JSON.stringify(updatedCart)) {
        return;
      }

      setCart(updatedCart);
      if (typeof window !== "undefined") {
        modeStorage.set("cartItems", JSON.stringify(updatedCart), mode);
      }
    },
    [cart, mode],
  );

  const updateItemQuantity = useCallback(
    async (key: string, changeAmount: number) => {
      const safeChange = changeAmount > 0 ? 1 : -1;

      if (isSingleVendor) {
        const item = cart.find((cartItem) => cartItem.key === key);
        if (!item?.categoryId) return;

        await setSingleVendorItemQuantity({
          foodId: item._id,
          categoryId: item.categoryId,
          variationId: item.variation._id,
          quantity: Math.max(0, item.quantity + safeChange),
          image: item.image,
          foodTitle: item.foodTitle || item.title,
          variationTitle: item.variationTitle,
          unitPrice: Number(item.price) || 0,
          addons: item.addons,
        });
        return;
      }

      setCart((prevCart) => {
        const cartIndex = prevCart.findIndex((c) => c.key === key);
        if (cartIndex === -1) return prevCart;

        const currentItem = prevCart[cartIndex];
        const nextQty = currentItem.quantity + safeChange;
        const updatedCart =
          nextQty <= 0
            ? prevCart.filter((_, idx) => idx !== cartIndex)
            : prevCart.map((item, idx) =>
                idx === cartIndex ? { ...item, quantity: nextQty } : item,
              );

        if (typeof window !== "undefined") {
          if (updatedCart.length === 0) {
            modeStorage.remove("cartItems", mode);
            modeStorage.remove("restaurant", mode);
            queueMicrotask(() => setRestaurant(null));
          } else {
            modeStorage.set("cartItems", JSON.stringify(updatedCart), mode);
          }
        }

        return updatedCart;
      });
    },
    [cart, isSingleVendor, mode, setSingleVendorItemQuantity],
  );

  const removeItem = useCallback(
    async (key: string) => {
      await deleteItem(key);
    },
    [deleteItem],
  );

  const calculateSubtotal = useCallback(() => {
    return cart
      .reduce((total, item) => {
        const priceRaw =
          (item.variation as { price?: number | string })?.price ??
          item.price ??
          0;
        const parsed =
          typeof priceRaw === "string"
            ? parseFloat(priceRaw)
            : Number(priceRaw);
        const price = Number.isFinite(parsed) ? parsed : 0;
        const quantity = Number.isFinite(item.quantity) ? item.quantity : 0;
        return total + price * quantity;
      }, 0)
      .toFixed(2);
  }, [cart]);

  const contextValue = useMemo(
    () => ({
      isLoggedIn: !!token,
      loadingProfile: loadingProfile && calledProfile,
      errorProfile,
      profile: dataProfile && dataProfile.profile ? dataProfile.profile : null,
      fetchProfile,
      setTokenAsync,
      logout,
      loadingOrders: loadingOrders && calledOrders,
      errorOrders,
      orders: isSingleVendor
        ? (dataOrders?.getUsersActiveOrders ?? [])
        : (dataOrders?.orders ?? []),
      fetchOrders,
      fetchMoreOrdersFunc,
      networkStatusOrders,
      cart,
      cartCount: numberOfCartItems(),
      clearCart,
      updateCart,
      addQuantity,
      removeQuantity,
      addItem,
      checkItemCart,
      deleteItem,
      restaurant,
      setCartRestaurant,
      isLoading,
      updateItemQuantity,
      removeItem,
      calculateSubtotal,
      transformCartWithFoodInfo,
      setCart,
      setSingleVendorItemQuantity,
    }),
    [
      token,
      loadingProfile,
      calledProfile,
      errorProfile,
      dataProfile,
      fetchProfile,
      setTokenAsync,
      logout,
      loadingOrders,
      calledOrders,
      errorOrders,
      dataOrders,
      fetchOrders,
      fetchMoreOrdersFunc,
      networkStatusOrders,
      cart,
      numberOfCartItems,
      clearCart,
      updateCart,
      addQuantity,
      removeQuantity,
      addItem,
      checkItemCart,
      deleteItem,
      restaurant,
      setCartRestaurant,
      isLoading,
      updateItemQuantity,
      removeItem,
      calculateSubtotal,
      transformCartWithFoodInfo,
      setCart,
      setSingleVendorItemQuantity,
    ],
  );

  return (
    <UserContext.Provider value={contextValue}>
      {props.children}
    </UserContext.Provider>
  );
};

export const UserConsumer = UserContext.Consumer;
export default UserContext;