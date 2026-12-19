import { RIDER_SERVER_MODES, RiderServerMode } from "@/lib/mode/rider-mode";
import { IOrder } from "@/lib/utils/interfaces/order.interface";

type OrderStateInput = Pick<
  IOrder,
  "orderState" | "orderStatus" | "rider" | "isPickedUp"
>;

type OrderActionInput = Pick<IOrder, "orderState" | "orderStatus" | "rider">;

const normalizeStatus = (value?: string | null): string =>
  typeof value === "string" ? value.trim().toUpperCase() : "";

const hasRider = (rider: IOrder["rider"] | unknown): boolean => {
  if (typeof rider === "string") {
    return rider.trim().length > 0;
  }
  return Boolean(rider);
};

export const isNewOrderForMode = (
  order: OrderStateInput | null | undefined,
  mode: RiderServerMode
): boolean => {
  if (!order) return false;

  const orderState = normalizeStatus(order.orderState);
  const orderStatus = normalizeStatus(order.orderStatus);

  const isReady =
    mode === RIDER_SERVER_MODES.SINGLE
      ? orderState === "ACCEPTED" ||
        orderState === "READY_FOR_PICKUP" ||
        (!orderState && orderStatus === "ACCEPTED")
      : orderStatus === "ACCEPTED";

  return isReady && !hasRider(order.rider) && !order.isPickedUp;
};

export const isProcessingOrderForMode = (
  order: OrderStateInput | null | undefined,
  mode: RiderServerMode
): boolean => {
  if (!order) return false;

  const orderState = normalizeStatus(order.orderState);
  const orderStatus = normalizeStatus(order.orderStatus);

  if (mode === RIDER_SERVER_MODES.MULTI) {
    return ["PICKED", "ASSIGNED"].includes(orderStatus) && !order.isPickedUp;
  }

  if (!hasRider(order.rider)) return false;

  return orderState
    ? ["ACCEPTED", "READY_FOR_PICKUP", "PICKED_UP", "ON_ROUTE"].includes(
        orderState
      )
    : ["ASSIGNED", "PICKED"].includes(orderStatus);
};

export const canPickupOrderForMode = (
  order: OrderActionInput | null | undefined,
  mode: RiderServerMode
): boolean => {
  if (!order) return false;

  const orderState = normalizeStatus(order.orderState);
  const orderStatus = normalizeStatus(order.orderStatus);

  if (mode === RIDER_SERVER_MODES.MULTI) {
    return orderStatus === "ASSIGNED";
  }

  if (!hasRider(order.rider)) return false;

  return orderState
    ? ["ACCEPTED", "READY_FOR_PICKUP"].includes(orderState)
    : orderStatus === "ASSIGNED";
};

export const canDeliverOrderForMode = (
  order: OrderActionInput | null | undefined,
  mode: RiderServerMode
): boolean => {
  if (!order) return false;

  const orderState = normalizeStatus(order.orderState);
  const orderStatus = normalizeStatus(order.orderStatus);

  if (mode === RIDER_SERVER_MODES.MULTI) {
    return orderStatus === "PICKED";
  }

  if (!hasRider(order.rider)) return false;

  return orderState
    ? ["PICKED_UP", "ON_ROUTE"].includes(orderState)
    : orderStatus === "PICKED";
};