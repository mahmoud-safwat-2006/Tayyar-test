import { withFilter } from "graphql-subscriptions";
import { getPubSub, PUBSUB_EVENTS } from "../../pubsub";

function readPath(obj: unknown, ...keys: string[]): string {
  let cur: unknown = obj;
  for (const k of keys) {
    if (!cur || typeof cur !== "object") return "";
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur == null ? "" : String(cur);
}

export const subscriptionResolvers = {
  Subscription: {
    subscribePlaceOrder: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.PLACE_ORDER),
        (payload: unknown, variables: { restaurant?: string } | undefined) => {
          const target = variables?.restaurant ? String(variables.restaurant) : "";
          if (!payload || !target) return false;
          const restId =
            readPath(payload, "restaurantId") ||
            readPath(payload, "subscribePlaceOrder", "order", "restaurant", "_id") ||
            readPath(payload, "subscribePlaceOrder", "order", "restaurant", "id");
          return restId === target;
        },
      ),
    },
    subscriptionOrder: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.ORDER_UPDATED),
        (payload: unknown, variables: { id?: string } | undefined) => {
          const target = variables?.id ? String(variables.id) : "";
          if (!payload || !target) return false;
          return (
            readPath(payload, "orderDocId") === target ||
            readPath(payload, "orderId") === target ||
            readPath(payload, "subscriptionOrder", "_id") === target ||
            readPath(payload, "subscriptionOrder", "orderId") === target
          );
        },
      ),
    },
    orderStatusChanged: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.ORDER_STATUS_CHANGED),
        (payload: unknown, variables: { userId?: string } | undefined) => {
          const target = variables?.userId ? String(variables.userId) : "";
          if (!payload || !target) return false;
          return (
            readPath(payload, "targetUserId") === target ||
            readPath(payload, "orderStatusChanged", "userId") === target
          );
        },
      ),
    },
    subscriptionOrderTracking: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.ORDER_TRACKING),
        (payload: unknown, variables: { id?: string } | undefined) => {
          const target = variables?.id ? String(variables.id) : "";
          if (!payload || !target) return false;
          return (
            readPath(payload, "orderDocId") === target ||
            readPath(payload, "orderId") === target ||
            readPath(payload, "subscriptionOrderTracking", "orderId") === target
          );
        },
      ),
    },
    subscriptionAssignRider: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.ASSIGN_RIDER),
        (payload: unknown, variables: { riderId?: string } | undefined) => {
          const target = variables?.riderId ? String(variables.riderId) : "";
          if (!payload || !target) return false;
          return readPath(payload, "targetRiderId") === target;
        },
      ),
    },
    subscriptionZoneOrders: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.ZONE_ORDERS),
        (payload: unknown, variables: { zoneId?: string } | undefined) => {
          const target = variables?.zoneId ? String(variables.zoneId) : "";
          if (!payload || !target) return false;
          return readPath(payload, "subscriptionZoneOrders", "zoneId") === target;
        },
      ),
    },
    subscriptionDispatcher: {
      subscribe: () => getPubSub().asyncIterator(PUBSUB_EVENTS.DISPATCHER_UPDATE),
    },
    subscriptionRiderLocation: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.RIDER_LOCATION),
        (payload: unknown, variables: { riderId?: string } | undefined) => {
          const target = variables?.riderId ? String(variables.riderId) : "";
          if (!payload || !target) return false;
          return readPath(payload, "subscriptionRiderLocation", "_id") === target;
        },
      ),
    },
    riderUpdated: {
      subscribe: () => getPubSub().asyncIterator(PUBSUB_EVENTS.RIDER_UPDATED),
    },
    subscriptionNewMessage: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.NEW_MESSAGE),
        (payload: unknown, variables: { order?: string } | undefined) => {
          const target = variables?.order ? String(variables.order) : "";
          if (!payload || !target) return false;
          return (
            readPath(payload, "orderDocId") === target || readPath(payload, "orderId") === target
          );
        },
      ),
    },
    subscriptionPaymentSuccess: {
      subscribe: withFilter(
        () => getPubSub().asyncIterator(PUBSUB_EVENTS.PAYMENT_SUCCESS),
        (payload: unknown, variables: { userId?: string } | undefined) => {
          const target = variables?.userId ? String(variables.userId) : "";
          if (!payload || !target) return false;
          return readPath(payload, "subscriptionPaymentSuccess", "userId") === target;
        },
      ),
    },
  },
};
