import { GraphQLError } from "graphql";
import { Types } from "mongoose";
import { GraphQLContext, requireAuth } from "../../auth/context";
import { hashPassword } from "../../auth/jwt";
import { ActivityLogModel } from "../../models/CatalogMeta";
import { CouponModel } from "../../models/Configuration";
import {
  ChatMessageModel,
  EarningsRecordModel,
  ReviewModel,
  WebNotificationModel,
} from "../../models/Engagement";
import { IOrder, IOrderItem, OrderModel } from "../../models/Order";
import { RestaurantModel } from "../../models/Restaurant";
import { IRider, RiderModel } from "../../models/Rider";
import { UserModel } from "../../models/User";
import { IZone, ZoneModel } from "../../models/Zone";
import { getPubSub, PUBSUB_EVENTS } from "../../pubsub";
import {
  buildOrderEta,
  calculateDeliveryFee,
  haversineDistanceKm,
  isPointInPolygon,
} from "../../services/geo.service";
import { sendPushNotifications } from "../../services/notification.service";
import {
  buildDateRange,
  ensureConfiguration,
  escapeRegex,
  isValidObjectId,
  parsePagination,
  serializeOrder,
  serializeRestaurant,
  toIso,
  toObjectId,
} from "./helpers";

function mapRider(doc: IRider | Record<string, unknown> | null) {
  if (!doc) return null;
  const raw =
    typeof (doc as IRider).toObject === "function"
      ? ((doc as IRider).toObject() as unknown as Record<string, unknown>)
      : (doc as Record<string, unknown>);
  return {
    ...raw,
    _id: String(raw._id ?? ""),
    passwordHash: undefined,
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function mapZone(doc: IZone | Record<string, unknown> | null) {
  if (!doc) return null;
  const raw =
    typeof (doc as IZone).toObject === "function"
      ? ((doc as IZone).toObject() as unknown as Record<string, unknown>)
      : (doc as Record<string, unknown>);
  return {
    ...raw,
    _id: String(raw._id ?? ""),
  };
}

function mapReview(doc: Record<string, unknown> | null) {
  if (!doc) return null;
  const raw =
    typeof (doc as { toObject?: () => Record<string, unknown> }).toObject === "function"
      ? (doc as { toObject: () => Record<string, unknown> }).toObject()
      : doc;
  return {
    ...raw,
    _id: String(raw._id ?? ""),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}

function extractCoordinates(
  address: {
    latitude?: string | number | null;
    longitude?: string | number | null;
    location?: {
      latitude?: number | null;
      longitude?: number | null;
      coordinates?: number[] | null;
    } | null;
  } | null,
  fallbackLng = 31.3785,
  fallbackLat = 31.0409,
): [number, number] {
  if (!address) return [fallbackLng, fallbackLat];
  const locCoords = address.location?.coordinates;
  if (Array.isArray(locCoords) && locCoords.length >= 2) {
    const lng = Number(locCoords[0]);
    const lat = Number(locCoords[1]);
    if (Number.isFinite(lng) && Number.isFinite(lat)) return [lng, lat];
  }
  const lat = Number(address.latitude ?? address.location?.latitude ?? fallbackLat);
  const lng = Number(address.longitude ?? address.location?.longitude ?? fallbackLng);
  return [Number.isFinite(lng) ? lng : fallbackLng, Number.isFinite(lat) ? lat : fallbackLat];
}

async function assertOrderAccess(ctx: GraphQLContext, orderDoc: IOrder): Promise<void> {
  const auth = requireAuth(ctx);
  if (auth.role === "admin" || auth.role === "staff") return;
  if (auth.role === "customer" && String(orderDoc.user) === auth.sub) return;
  if (auth.role === "rider" && (!orderDoc.rider || String(orderDoc.rider) === auth.sub)) return;
  if (auth.role === "store" && String(orderDoc.restaurant) === (auth.restaurantId || auth.sub))
    return;
  if (auth.role === "vendor") {
    const owned = await RestaurantModel.exists({
      _id: orderDoc.restaurant,
      owner: toObjectId(auth.sub),
    });
    if (owned) return;
  }
  throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
}

async function findOrderByIdentifier(identifier: string): Promise<IOrder | null> {
  if (isValidObjectId(identifier)) {
    const byId = await OrderModel.findById(identifier);
    if (byId) return byId;
  }
  return OrderModel.findOne({ orderId: identifier });
}

async function loadOrderPopulated(identifier: string) {
  const query = isValidObjectId(identifier)
    ? { $or: [{ _id: toObjectId(identifier) }, { orderId: identifier }] }
    : { orderId: identifier };
  const doc = await OrderModel.findOne(query)
    .populate("user")
    .populate("restaurant")
    .populate("rider")
    .populate("zone")
    .populate("review");
  return doc ? serializeOrder(doc as unknown as Record<string, unknown>) : null;
}

async function publishOrderLifecycle(
  orderDoc: IOrder,
  origin: "new" | "update" | "assign",
): Promise<ReturnType<typeof serializeOrder>> {
  const serialized = await loadOrderPopulated(String(orderDoc._id));
  if (!serialized) return null;

  const pubsub = getPubSub();
  const orderDocId = String(orderDoc._id);
  const userId = String(orderDoc.user);
  const restaurantId = String(orderDoc.restaurant);

  await pubsub.publish(PUBSUB_EVENTS.ORDER_UPDATED, {
    subscriptionOrder: serialized,
    orderDocId,
    orderId: orderDoc.orderId,
  });

  await pubsub.publish(PUBSUB_EVENTS.ORDER_STATUS_CHANGED, {
    targetUserId: userId,
    orderStatusChanged: {
      userId,
      origin,
      order: serialized,
      rawOrder: serialized,
    },
  });

  await pubsub.publish(PUBSUB_EVENTS.DISPATCHER_UPDATE, {
    subscriptionDispatcher: serialized,
  });

  if (orderDoc.zone) {
    await pubsub.publish(PUBSUB_EVENTS.ZONE_ORDERS, {
      subscriptionZoneOrders: {
        zoneId: String(orderDoc.zone),
        origin,
        order: serialized,
      },
    });
  }

  if (origin === "new") {
    await pubsub.publish(PUBSUB_EVENTS.PLACE_ORDER, {
      restaurantId,
      subscribePlaceOrder: {
        userId,
        origin: "new",
        order: serialized,
        rawOrder: serialized,
      },
    });
  }

  if (origin === "assign" && orderDoc.rider) {
    await pubsub.publish(PUBSUB_EVENTS.ASSIGN_RIDER, {
      targetRiderId: String(orderDoc.rider),
      subscriptionAssignRider: {
        userId,
        origin: "assign",
        order: serialized,
        rawOrder: serialized,
      },
    });
  }

  if (orderDoc.eta) {
    const riderDoc = orderDoc.rider ? await RiderModel.findById(orderDoc.rider) : null;
    const riderLocation = riderDoc
      ? {
          latitude: riderDoc.location.coordinates[1],
          longitude: riderDoc.location.coordinates[0],
          accuracy: riderDoc.lastLocationMeta?.accuracy ?? null,
          heading: riderDoc.lastLocationMeta?.heading ?? null,
          speed: riderDoc.lastLocationMeta?.speed ?? null,
          recordedAt: riderDoc.lastLocationMeta?.recordedAt ?? toIso(riderDoc.updatedAt),
        }
      : null;

    await pubsub.publish(PUBSUB_EVENTS.ORDER_TRACKING, {
      orderDocId,
      orderId: orderDoc.orderId,
      subscriptionOrderTracking: {
        orderId: orderDoc.orderId,
        status: orderDoc.orderStatus,
        eta: orderDoc.eta,
        riderLocation,
      },
    });
  }

  return serialized;
}

async function recordDeliveryEarnings(orderDoc: IOrder): Promise<void> {
  const existing = await EarningsRecordModel.findOne({ orderRef: orderDoc._id });
  if (existing) return;

  const rest = await RestaurantModel.findById(orderDoc.restaurant);
  const commRate = Math.max(0, Math.min(100, Number(rest?.commissionRate ?? 15))) / 100;
  const subtotal = Math.max(
    0,
    Number(orderDoc.orderAmount) -
      Number(orderDoc.deliveryCharges ?? 0) -
      Number(orderDoc.taxationAmount ?? 0) -
      Number(orderDoc.tipping ?? 0) -
      Number(orderDoc.priorityDeliveryFees ?? 0),
  );
  const marketplaceCommission = Number((subtotal * commRate).toFixed(2));
  const deliveryFee = Number(orderDoc.deliveryCharges ?? 0);
  const deliveryCommission = Number((deliveryFee * 0.1).toFixed(2));
  const tax = Number(orderDoc.taxationAmount ?? 0);
  const platformFee = Number((orderDoc.priorityDeliveryFees ?? 0).toFixed(2));
  const platformTotal = Number(
    (marketplaceCommission + deliveryCommission + tax + platformFee).toFixed(2),
  );

  const tip = Number(orderDoc.tipping ?? 0);
  const riderTotal = orderDoc.rider
    ? Number((deliveryFee - deliveryCommission + tip).toFixed(2))
    : 0;
  const storeTotal = Number((subtotal - marketplaceCommission).toFixed(2));

  await EarningsRecordModel.create({
    orderId: orderDoc.orderId,
    orderRef: orderDoc._id,
    orderType: orderDoc.deliveryType === "PICKUP" ? "PICKUP" : "DELIVERY",
    paymentMethod: orderDoc.paymentMethod || "COD",
    platformEarnings: {
      marketplaceCommission,
      deliveryCommission,
      tax,
      platformFee,
      totalEarnings: platformTotal,
    },
    riderEarnings: orderDoc.rider
      ? {
          riderId: orderDoc.rider,
          deliveryFee,
          tip,
          totalEarnings: riderTotal,
        }
      : undefined,
    storeEarnings: {
      storeId: orderDoc.restaurant,
      orderAmount: Number(orderDoc.orderAmount),
      totalEarnings: storeTotal,
    },
  });

  if (rest) {
    await RestaurantModel.updateOne(
      { _id: rest._id },
      {
        $inc: {
          currentWalletAmount: storeTotal,
          totalWalletAmount: storeTotal,
        },
      },
    );
  }

  if (orderDoc.rider) {
    await RiderModel.updateOne(
      { _id: orderDoc.rider },
      {
        $inc: {
          currentWalletAmount: riderTotal,
          totalWalletAmount: riderTotal,
        },
        $pull: {
          assigned: { $in: [String(orderDoc._id), orderDoc.orderId] },
        },
      },
    );
  }
}

async function applyOrderStatusTransition(
  orderDoc: IOrder,
  nextStatus: string,
  extra?: { reason?: string },
): Promise<IOrder> {
  const upper = nextStatus.toUpperCase();
  const now = new Date();
  orderDoc.orderStatus = upper;
  orderDoc.orderState = upper;

  if (upper === "ACCEPTED") {
    orderDoc.acceptedAt = orderDoc.acceptedAt ?? now;
  } else if (upper === "ASSIGNED") {
    orderDoc.assignedAt = orderDoc.assignedAt ?? now;
  } else if (upper === "PICKED") {
    orderDoc.isPickedUp = true;
    orderDoc.pickedAt = orderDoc.pickedAt ?? now;
  } else if (upper === "DELIVERED" || upper === "COMPLETED") {
    orderDoc.deliveredAt = orderDoc.deliveredAt ?? now;
    orderDoc.completionTime = orderDoc.completionTime ?? now;
    orderDoc.isActive = false;
    if (orderDoc.paymentMethod === "COD") {
      orderDoc.paymentStatus = "PAID";
      orderDoc.paidAmount = orderDoc.orderAmount;
    }
  } else if (upper === "CANCELLED") {
    orderDoc.cancelledAt = orderDoc.cancelledAt ?? now;
    orderDoc.isActive = false;
    if (extra?.reason) orderDoc.reason = extra.reason;
  }

  const rest = await RestaurantModel.findById(orderDoc.restaurant);
  if (rest) {
    orderDoc.eta = buildOrderEta({
      orderStatus: upper,
      originLat: rest.location.coordinates[1],
      originLng: rest.location.coordinates[0],
      destLat: orderDoc.deliveryAddress.location.coordinates[1],
      destLng: orderDoc.deliveryAddress.location.coordinates[0],
      prepMinutes: orderDoc.selectedPrepTime ?? orderDoc.preparationTime ?? rest.deliveryTime ?? 20,
    });
  }

  await orderDoc.save();

  if (upper === "DELIVERED" || upper === "COMPLETED") {
    await recordDeliveryEarnings(orderDoc);
  } else if (upper === "CANCELLED" && orderDoc.rider) {
    await RiderModel.updateOne(
      { _id: orderDoc.rider },
      { $pull: { assigned: { $in: [String(orderDoc._id), orderDoc.orderId] } } },
    );
  }

  const customer = await UserModel.findById(orderDoc.user);
  if (customer?.notificationToken && customer.isOrderNotification) {
    await sendPushNotifications(
      [customer.notificationToken],
      `تحديث الطلب ${orderDoc.orderId}`,
      `حالة طلبك الآن: ${upper}`,
      { orderId: orderDoc.orderId, orderObjId: String(orderDoc._id), status: upper },
    );
  }

  return orderDoc;
}

export const ordersTrackingResolvers = {
  Query: {
    async order(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      const orderDoc = await findOrderByIdentifier(args.id);
      if (!orderDoc) return null;
      await assertOrderAccess(ctx, orderDoc);
      return loadOrderPopulated(args.id);
    },

    async orders(
      _parent: unknown,
      args: { offset?: number | null; page?: number | null; limit?: number | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const { limit, skip } = parsePagination(args, 25);
      const filter = auth.role === "admin" ? {} : { user: toObjectId(auth.sub) };
      const docs = await OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user")
        .populate("restaurant")
        .populate("rider")
        .populate("zone")
        .populate("review");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async orderDetails(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      const orderDoc = await findOrderByIdentifier(args.id);
      if (!orderDoc) return null;
      await assertOrderAccess(ctx, orderDoc);
      return loadOrderPopulated(args.id);
    },

    async orderDetailsPage(_parent: unknown, args: { orderId: string }, ctx: GraphQLContext) {
      const orderDoc = await findOrderByIdentifier(args.orderId);
      if (orderDoc) await assertOrderAccess(ctx, orderDoc);
      const data = await loadOrderPopulated(args.orderId);
      return {
        success: Boolean(data),
        message: data ? "Order fetched" : "Order not found",
        data,
        rawOrder: data,
      };
    },

    async recentActiveOrder(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      const auth = requireAuth(ctx);
      const doc = await OrderModel.findOne({
        user: toObjectId(auth.sub),
        orderStatus: { $nin: ["DELIVERED", "CANCELLED", "COMPLETED"] },
      })
        .sort({ createdAt: -1 })
        .populate("user")
        .populate("restaurant")
        .populate("rider")
        .populate("zone")
        .populate("review");
      const data = doc ? serializeOrder(doc as unknown as Record<string, unknown>) : null;
      return {
        success: Boolean(data),
        message: data ? "Active order found" : "No active order",
        data,
        rawOrder: data,
      };
    },

    async getUsersActiveOrders(
      _parent: unknown,
      args: { page?: number | null; limit?: number | null; offset?: number | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const { limit, skip } = parsePagination(args, 20);
      const docs = await OrderModel.find({
        user: toObjectId(auth.sub),
        orderStatus: { $nin: ["DELIVERED", "CANCELLED", "COMPLETED"] },
      })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user")
        .populate("restaurant")
        .populate("rider")
        .populate("zone")
        .populate("review");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async getUsersPastOrders(
      _parent: unknown,
      args: { page?: number | null; limit?: number | null; offset?: number | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const { limit, skip } = parsePagination(args, 20);
      const docs = await OrderModel.find({
        user: toObjectId(auth.sub),
        orderStatus: { $in: ["DELIVERED", "CANCELLED", "COMPLETED"] },
      })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user")
        .populate("restaurant")
        .populate("rider")
        .populate("zone")
        .populate("review");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async scheduledOrders(
      _parent: unknown,
      args: { offset?: number | null; limit?: number | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const { limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = { scheduledAt: { $ne: null } };
      if (auth.role === "customer") filter.user = toObjectId(auth.sub);
      else if (auth.role === "store") filter.restaurant = toObjectId(auth.restaurantId || auth.sub);
      const docs = await OrderModel.find(filter)
        .sort({ scheduledAt: 1 })
        .skip(skip)
        .limit(limit)
        .populate("user")
        .populate("restaurant")
        .populate("rider");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async getEstimatedDeliveryTime(
      _parent: unknown,
      args: { addressId: string },
      ctx: GraphQLContext,
    ) {
      const user = ctx.user ? await UserModel.findById(ctx.user.sub) : null;
      const addr = user?.addresses.find((a) => String(a._id) === String(args.addressId));
      const rest =
        (user?.cart?.restaurantId && isValidObjectId(user.cart.restaurantId)
          ? await RestaurantModel.findById(user.cart.restaurantId)
          : null) ?? (await RestaurantModel.findOne({ isActive: true }));
      if (!rest) return "30-45 min";
      const baseMins = Number(rest.deliveryTime || 25);
      if (addr) {
        const km = haversineDistanceKm(
          rest.location.coordinates[1],
          rest.location.coordinates[0],
          addr.location.coordinates[1],
          addr.location.coordinates[0],
        );
        const totalMins = Math.max(15, Math.round(baseMins + km * 3));
        return `${totalMins}-${totalMins + 10} min`;
      }
      return `${baseMins}-${baseMins + 15} min`;
    },

    async orderTracking(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      const orderDoc = await findOrderByIdentifier(args.id);
      if (orderDoc) await assertOrderAccess(ctx, orderDoc);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      const riderDoc = orderDoc.rider ? await RiderModel.findById(orderDoc.rider) : null;
      return {
        orderId: orderDoc.orderId,
        status: orderDoc.orderStatus,
        eta: orderDoc.eta ?? null,
        riderLocation: riderDoc
          ? {
              latitude: riderDoc.location.coordinates[1],
              longitude: riderDoc.location.coordinates[0],
              accuracy: riderDoc.lastLocationMeta?.accuracy ?? null,
              heading: riderDoc.lastLocationMeta?.heading ?? null,
              speed: riderDoc.lastLocationMeta?.speed ?? null,
              recordedAt: riderDoc.lastLocationMeta?.recordedAt ?? toIso(riderDoc.updatedAt),
            }
          : null,
      };
    },

    async allOrders(_parent: unknown, args: { page?: number | null }, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const { limit, skip } = parsePagination({ page: args.page }, 50);
      const docs = await OrderModel.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user")
        .populate("restaurant")
        .populate("rider")
        .populate("zone");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async allOrdersWithoutPagination(
      _parent: unknown,
      args: {
        dateKeyword?: string | null;
        starting_date?: string | null;
        ending_date?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const { start, end } = buildDateRange(args);
      const filter: Record<string, unknown> = {};
      if (start || end) {
        filter.createdAt = {
          ...(start ? { $gte: start } : {}),
          ...(end ? { $lte: end } : {}),
        };
      }
      const docs = await OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(500)
        .populate("user")
        .populate("restaurant")
        .populate("rider");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async allOrdersPaginated(
      _parent: unknown,
      args: {
        page?: number | null;
        rows?: number | null;
        dateKeyword?: string | null;
        starting_date?: string | null;
        ending_date?: string | null;
        orderStatus?: string[] | null;
        search?: string | null;
        restaurantId?: string | null;
        riderId?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      const { start, end } = buildDateRange(args);
      if (start || end) {
        filter.createdAt = {
          ...(start ? { $gte: start } : {}),
          ...(end ? { $lte: end } : {}),
        };
      }
      if (args.orderStatus?.length) filter.orderStatus = { $in: args.orderStatus };
      if (args.restaurantId && isValidObjectId(args.restaurantId)) {
        filter.restaurant = toObjectId(args.restaurantId);
      }
      if (args.riderId && isValidObjectId(args.riderId)) {
        filter.rider = toObjectId(args.riderId);
      }
      if (args.search?.trim()) {
        filter.orderId = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      }
      const [totalCount, docs] = await Promise.all([
        OrderModel.countDocuments(filter),
        OrderModel.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate("user")
          .populate("restaurant")
          .populate("rider")
          .populate("zone"),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      return {
        orders: docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>)),
        totalCount,
        currentPage: page,
        totalPages,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
      };
    },

    async getActiveOrders(
      _parent: unknown,
      args: {
        restaurantId?: string | null;
        page?: number | null;
        rowsPerPage?: number | null;
        actions?: string[] | null;
        search?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {
        orderStatus: args.actions?.length
          ? { $in: args.actions }
          : { $nin: ["DELIVERED", "CANCELLED", "COMPLETED"] },
      };
      if (args.restaurantId && isValidObjectId(args.restaurantId)) {
        filter.restaurant = toObjectId(args.restaurantId);
      }
      if (args.search?.trim()) {
        filter.orderId = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      }
      const [totalCount, docs] = await Promise.all([
        OrderModel.countDocuments(filter),
        OrderModel.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate("user")
          .populate("restaurant")
          .populate("rider")
          .populate("zone"),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      return {
        orders: docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>)),
        totalCount,
        currentPage: page,
        totalPages,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
      };
    },

    async ordersByRestId(
      _parent: unknown,
      args: {
        restaurant: string;
        page?: number | null;
        rows?: number | null;
        search?: string | null;
        orderStatus?: string[] | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (isValidObjectId(args.restaurant)) {
        filter.restaurant = toObjectId(args.restaurant);
      }
      if (args.orderStatus?.length) filter.orderStatus = { $in: args.orderStatus };
      if (args.search?.trim()) {
        filter.orderId = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      }
      const [totalCount, docs] = await Promise.all([
        OrderModel.countDocuments(filter),
        OrderModel.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate("user")
          .populate("restaurant")
          .populate("rider"),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      return {
        orders: docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>)),
        totalCount,
        currentPage: page,
        totalPages,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
      };
    },

    async ordersByRestIdWithoutPagination(
      _parent: unknown,
      args: { restaurant: string; search?: string | null },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const filter: Record<string, unknown> = {};
      if (isValidObjectId(args.restaurant)) {
        filter.restaurant = toObjectId(args.restaurant);
      }
      if (args.search?.trim()) {
        filter.orderId = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      }
      const docs = await OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(200)
        .populate("user")
        .populate("restaurant")
        .populate("rider");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async ordersByUser(
      _parent: unknown,
      args: { userId: string; page?: number | null; limit?: number | null },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "customer"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter = isValidObjectId(args.userId) ? { user: toObjectId(args.userId) } : {};
      const [totalCount, docs] = await Promise.all([
        OrderModel.countDocuments(filter),
        OrderModel.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .populate("user")
          .populate("restaurant")
          .populate("rider"),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      return {
        orders: docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>)),
        totalCount,
        currentPage: page,
        totalPages,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
      };
    },

    async orderFilterOptions(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const [restaurants, riders] = await Promise.all([
        RestaurantModel.find({ isActive: true }).select("_id name slug").sort({ name: 1 }),
        RiderModel.find({ isActive: true })
          .select("_id name username phone available")
          .sort({ name: 1 }),
      ]);
      return {
        restaurants: restaurants.map((r) => serializeRestaurant(r)),
        riders: riders.map((r) => mapRider(r)),
      };
    },

    async restaurantOrders(
      _parent: unknown,
      args: { offset?: number | null; limit?: number | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["store", "vendor", "admin", "staff"]);
      const { limit, skip } = parsePagination(args, 30);
      const filter: Record<string, unknown> = {};
      if (auth.role === "store") {
        filter.restaurant = toObjectId(auth.restaurantId || auth.sub);
      } else if (auth.role === "vendor") {
        const owned = await RestaurantModel.find({ owner: toObjectId(auth.sub) }).select("_id");
        filter.restaurant = { $in: owned.map((r) => r._id) };
      }
      const docs = await OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user")
        .populate("restaurant")
        .populate("rider")
        .populate("zone");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async riderOrders(
      _parent: unknown,
      args: { limit?: number | null; offset?: number | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["rider", "admin"]);
      const { limit, skip } = parsePagination(args, 30);
      const rider = auth.role === "rider" ? await RiderModel.findById(auth.sub) : null;
      const filter: Record<string, unknown> =
        auth.role === "rider"
          ? {
              $or: [
                { rider: toObjectId(auth.sub) },
                ...(rider?.zone
                  ? [
                      {
                        zone: rider.zone,
                        rider: null,
                        orderStatus: { $in: ["PENDING", "ACCEPTED"] },
                      },
                    ]
                  : [{ rider: null, orderStatus: { $in: ["PENDING", "ACCEPTED"] } }]),
              ],
            }
          : {};
      const docs = await OrderModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user")
        .populate("restaurant")
        .populate("rider")
        .populate("zone");
      return docs.map((d) => serializeOrder(d as unknown as Record<string, unknown>));
    },

    async rider(_parent: unknown, args: { id: string }) {
      if (!isValidObjectId(args.id)) return null;
      const doc = await RiderModel.findById(args.id).populate("zone");
      return mapRider(doc);
    },

    async riders() {
      const docs = await RiderModel.find().populate("zone").sort({ createdAt: -1 });
      return docs.map((r) => mapRider(r));
    },

    async availableRiders() {
      const docs = await RiderModel.find({ isActive: true, available: true })
        .populate("zone")
        .sort({ name: 1 });
      return docs.map((r) => mapRider(r));
    },

    async ridersByZone(_parent: unknown, args: { id: string }) {
      const filter = isValidObjectId(args.id) ? { zone: toObjectId(args.id) } : {};
      const docs = await RiderModel.find(filter).populate("zone").sort({ name: 1 });
      return docs.map((r) => mapRider(r));
    },

    async ridersPaginated(
      _parent: unknown,
      args: {
        page?: number | null;
        limit?: number | null;
        search?: string | null;
        zone?: string | null;
        available?: boolean | null;
        isActive?: boolean | null;
      },
    ) {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.search?.trim()) {
        const re = { $regex: escapeRegex(args.search.trim()), $options: "i" };
        filter.$or = [{ name: re }, { username: re }, { phone: re }, { email: re }];
      }
      if (args.zone && isValidObjectId(args.zone)) filter.zone = toObjectId(args.zone);
      if (typeof args.available === "boolean") filter.available = args.available;
      if (typeof args.isActive === "boolean") filter.isActive = args.isActive;
      const [totalCount, docs] = await Promise.all([
        RiderModel.countDocuments(filter),
        RiderModel.find(filter).populate("zone").sort({ createdAt: -1 }).skip(skip).limit(limit),
      ]);
      return {
        data: docs.map((r) => mapRider(r)),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    async zones() {
      const docs = await ZoneModel.find().sort({ createdAt: -1 });
      return docs.map((z) => mapZone(z));
    },

    async zonesPaginated(
      _parent: unknown,
      args: {
        page?: number | null;
        limit?: number | null;
        search?: string | null;
        isActive?: boolean | null;
      },
    ) {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.search?.trim()) {
        filter.title = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      }
      if (typeof args.isActive === "boolean") filter.isActive = args.isActive;
      const [totalCount, docs] = await Promise.all([
        ZoneModel.countDocuments(filter),
        ZoneModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ]);
      return {
        data: docs.map((z) => mapZone(z)),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    async reviews(_parent: unknown, args: { restaurant: string }) {
      const filter = isValidObjectId(args.restaurant)
        ? { restaurant: toObjectId(args.restaurant), isActive: true }
        : { isActive: true };
      const docs = await ReviewModel.find(filter)
        .populate("order")
        .populate("restaurant")
        .sort({ createdAt: -1 });
      return docs.map((r) => mapReview(r as unknown as Record<string, unknown>));
    },

    async reviewsByRestaurant(_parent: unknown, args: { restaurant: string }) {
      const filter = isValidObjectId(args.restaurant)
        ? { restaurant: toObjectId(args.restaurant), isActive: true }
        : { isActive: true };
      const docs = await ReviewModel.find(filter)
        .populate("order")
        .populate("restaurant")
        .sort({ createdAt: -1 });
      const total = docs.length;
      const avg = total
        ? Number((docs.reduce((s, r) => s + Number(r.rating), 0) / total).toFixed(2))
        : 0;
      return {
        ratings: avg,
        total,
        reviews: docs.map((r) => mapReview(r as unknown as Record<string, unknown>)),
      };
    },

    async restaurantReviewsPaginated(
      _parent: unknown,
      args: {
        restaurantId: string;
        page?: number | null;
        limit?: number | null;
        search?: string | null;
        minRating?: number | null;
        maxRating?: number | null;
      },
    ) {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = { isActive: true };
      if (isValidObjectId(args.restaurantId)) {
        filter.restaurant = toObjectId(args.restaurantId);
      }
      if (args.minRating != null || args.maxRating != null) {
        filter.rating = {
          ...(args.minRating != null ? { $gte: args.minRating } : {}),
          ...(args.maxRating != null ? { $lte: args.maxRating } : {}),
        };
      }
      if (args.search?.trim()) {
        const re = { $regex: escapeRegex(args.search.trim()), $options: "i" };
        filter.$or = [{ description: re }, { comments: re }];
      }
      const [totalCount, docs] = await Promise.all([
        ReviewModel.countDocuments(filter),
        ReviewModel.find(filter)
          .populate("order")
          .populate("restaurant")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
      ]);
      return {
        data: docs.map((r) => mapReview(r as unknown as Record<string, unknown>)),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    async chat(_parent: unknown, args: { order: string }, ctx: GraphQLContext) {
      const orderDoc = await findOrderByIdentifier(args.order);
      if (orderDoc) await assertOrderAccess(ctx, orderDoc);
      if (!orderDoc) return [];
      const msgs = await ChatMessageModel.find({ order: orderDoc._id }).sort({ createdAt: -1 });
      return msgs.map((m) => ({
        id: String(m._id),
        message: m.message,
        image: m.image ?? "",
        user: m.user,
        createdAt: toIso(m.createdAt),
      }));
    },
  },

  Mutation: {
    async placeOrder(
      _parent: unknown,
      args: {
        restaurant?: string | null;
        orderInput?: Array<{
          food: string;
          title?: string | null;
          quantity: number;
          variation: string;
          addons?: Array<{
            _id?: string | null;
            title?: string | null;
            options?: Array<{
              _id?: string | null;
              title?: string | null;
              price?: number | null;
            }> | null;
          }> | null;
          specialInstructions?: string | null;
        }> | null;
        paymentMethod: string;
        couponCode?: string | null;
        tipping: number;
        taxationAmount?: number | null;
        address: {
          label?: string | null;
          deliveryAddress: string;
          details?: string | null;
          latitude?: string | null;
          longitude?: string | null;
          location?: {
            coordinates?: number[] | null;
            latitude?: number | null;
            longitude?: number | null;
          } | null;
        };
        orderDate: string;
        isPickedUp: boolean;
        deliveryCharges?: number | null;
        instructions?: string | null;
        specialInstructions?: string | null;
        scheduleData?: {
          date?: string | null;
          day?: string | null;
          startTime?: string | null;
          endTime?: string | null;
        } | null;
        isPriority?: boolean | null;
        idempotencyKey?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      if (args.idempotencyKey) {
        const dup = await OrderModel.findOne({ idempotencyKey: args.idempotencyKey });
        if (dup) {
          return loadOrderPopulated(String(dup._id));
        }
      }

      const user = await UserModel.findById(auth.sub);
      if (!user) {
        throw new GraphQLError("User not found", { extensions: { code: "NOT_FOUND" } });
      }

      const restIdCandidate = args.restaurant || user.cart?.restaurantId;
      const rest =
        (restIdCandidate && isValidObjectId(restIdCandidate)
          ? await RestaurantModel.findById(restIdCandidate)
          : null) ??
        (await RestaurantModel.findOne({ isSingleVendorDefault: true, isActive: true })) ??
        (await RestaurantModel.findOne({ isActive: true }));

      if (!rest) {
        throw new GraphQLError("Store not found", { extensions: { code: "NOT_FOUND" } });
      }

      const config = await ensureConfiguration();
      const orderItems: IOrderItem[] = [];
      let itemsSubTotal = 0;

      if (args.orderInput && args.orderInput.length > 0) {
        for (const itemIn of args.orderInput) {
          let matchedFood: {
            _id: Types.ObjectId;
            title: string;
            description?: string;
            image?: string;
            variations: Array<{
              _id: Types.ObjectId;
              title: string;
              price: number;
              discounted?: number;
            }>;
          } | null = null;
          for (const cat of rest.categories) {
            const f = cat.foods.find((fd) => String(fd._id) === String(itemIn.food));
            if (f) {
              matchedFood = f;
              break;
            }
          }
          const matchedVar =
            matchedFood?.variations.find((v) => String(v._id) === String(itemIn.variation)) ??
            matchedFood?.variations[0];

          const qty = Math.max(1, Number(itemIn.quantity || 1));
          const varPrice = Number(matchedVar?.price ?? 0);
          const varDiscounted = Number(matchedVar?.discounted ?? 0);
          const effectiveVarPrice =
            varDiscounted > 0 && varDiscounted < varPrice ? varDiscounted : varPrice;

          let addonsSum = 0;
          const mappedAddons = (itemIn.addons ?? []).map((a) => {
            const opts = (a.options ?? []).map((o) => {
              const optDoc = rest.options.find((ro) => String(ro._id) === String(o._id));
              const price = Number(optDoc?.price ?? o.price ?? 0);
              addonsSum += price;
              return {
                _id: String(o._id || new Types.ObjectId()),
                title: optDoc?.title ?? o.title ?? "",
                description: optDoc?.description ?? "",
                price,
                isActive: true,
              };
            });
            return {
              _id: String(a._id || new Types.ObjectId()),
              title: a.title ?? "Addons",
              isActive: true,
              options: opts,
            };
          });

          itemsSubTotal += (effectiveVarPrice + addonsSum) * qty;
          orderItems.push({
            _id: new Types.ObjectId(),
            food: String(itemIn.food),
            title: matchedFood?.title ?? itemIn.title ?? "Item",
            description: matchedFood?.description ?? "",
            image: matchedFood?.image ?? "",
            quantity: qty,
            specialInstructions: itemIn.specialInstructions ?? undefined,
            isActive: true,
            variation: {
              _id: String(matchedVar?._id ?? itemIn.variation),
              title: matchedVar?.title ?? "Standard",
              price: varPrice,
              discounted: varDiscounted,
              image: matchedFood?.image ?? "",
            },
            addons: mappedAddons,
          });
        }
      } else if (user.cart?.items?.length) {
        for (const ci of user.cart.items) {
          const addonsSum = (ci.addons ?? []).reduce((s, a) => s + Number(a.price ?? 0), 0);
          itemsSubTotal += (Number(ci.unitPrice) + addonsSum) * Number(ci.quantity);
          orderItems.push({
            _id: new Types.ObjectId(),
            food: ci.foodId,
            title: ci.foodTitle,
            image: ci.foodImage,
            quantity: ci.quantity,
            specialInstructions: ci.specialInstructions,
            isActive: true,
            variation: {
              _id: ci.variationId,
              title: ci.variationTitle,
              price: ci.unitPrice,
              discounted: 0,
              image: ci.foodImage,
            },
            addons: ci.addons.length
              ? [
                  {
                    _id: "addons",
                    title: "Addons",
                    isActive: true,
                    options: ci.addons.map((a) => ({
                      _id: a.optionId || a.addonId,
                      title: a.title,
                      price: a.price,
                      isActive: true,
                    })),
                  },
                ]
              : [],
          });
        }
      } else {
        throw new GraphQLError("Order items cannot be empty", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }

      const [destLng, destLat] = extractCoordinates(
        args.address,
        rest.location.coordinates[0],
        rest.location.coordinates[1],
      );
      const distanceKm = haversineDistanceKm(
        rest.location.coordinates[1],
        rest.location.coordinates[0],
        destLat,
        destLng,
      );

      let deliveryCharges = args.isPickedUp
        ? 0
        : args.deliveryCharges != null
          ? Number(args.deliveryCharges)
          : calculateDeliveryFee(
              distanceKm,
              Number(rest.deliveryInfo?.deliveryFee ?? config.deliveryRate ?? 15),
              config.costType || "perKM",
              Number(rest.deliveryInfo?.minDeliveryFee ?? 15),
            );

      const originalDeliveryCharges = deliveryCharges;
      let deliveryDiscount = 0;
      if (!args.isPickedUp && user.freeDeliveries > 0) {
        deliveryDiscount = deliveryCharges;
        deliveryCharges = 0;
        user.freeDeliveries -= 1;
      }

      let couponDiscount = 0;
      let couponCode: string | undefined;
      if (args.couponCode?.trim()) {
        const coupon = await CouponModel.findOne({
          title: { $regex: `^${escapeRegex(args.couponCode.trim())}$`, $options: "i" },
          enabled: true,
        });
        if (coupon) {
          couponCode = coupon.title;
          couponDiscount = Number(((itemsSubTotal * Number(coupon.discount)) / 100).toFixed(2));
        }
      }

      const taxRate = Number(rest.tax ?? 0);
      const taxationAmount =
        args.taxationAmount != null
          ? Number(args.taxationAmount)
          : Number((((itemsSubTotal - couponDiscount) * taxRate) / 100).toFixed(2));
      const tipping = Math.max(0, Number(args.tipping ?? 0));
      const priorityDeliveryFees = args.isPriority ? 15 : 0;

      const orderAmount = Number(
        Math.max(
          0,
          itemsSubTotal -
            couponDiscount +
            deliveryCharges +
            taxationAmount +
            tipping +
            priorityDeliveryFees,
        ).toFixed(2),
      );

      const updatedRest = await RestaurantModel.findByIdAndUpdate(
        rest._id,
        { $inc: { orderId: 1 } },
        { new: true },
      );
      const seqNum = Number(updatedRest?.orderId ?? Math.floor(1000 + Math.random() * 9000));
      const generatedOrderId = `${rest.orderPrefix || "TYR"}-${1000 + seqNum}`;

      let zoneId = rest.zone;
      if (!zoneId) {
        const zones = await ZoneModel.find({ isActive: true });
        const matchedZone = zones.find((z) =>
          isPointInPolygon(destLng, destLat, z.location?.coordinates),
        );
        if (matchedZone) zoneId = matchedZone._id;
      }

      let scheduledAt: Date | undefined;
      if (args.scheduleData?.date) {
        const dt = new Date(
          `${args.scheduleData.date}T${args.scheduleData.startTime || "12:00"}:00`,
        );
        if (!Number.isNaN(dt.getTime())) scheduledAt = dt;
      }

      const eta = buildOrderEta({
        orderStatus: "PENDING",
        originLat: rest.location.coordinates[1],
        originLng: rest.location.coordinates[0],
        destLat,
        destLng,
        prepMinutes: rest.deliveryTime || 25,
      });

      const created = await OrderModel.create({
        orderId: generatedOrderId,
        user: user._id,
        restaurant: rest._id,
        zone: zoneId,
        items: orderItems,
        deliveryAddress: {
          label: args.address.label ?? "Home",
          deliveryAddress: args.address.deliveryAddress,
          details: args.address.details ?? "",
          location: { type: "Point", coordinates: [destLng, destLat] },
        },
        orderStatus: "PENDING",
        orderState: "PENDING",
        status: true,
        isActive: true,
        isPickedUp: false,
        isPriority: Boolean(args.isPriority),
        isRinged: true,
        isRiderRinged: true,
        deliveryType: args.isPickedUp ? "PICKUP" : "DELIVERY",
        paymentMethod: args.paymentMethod || "COD",
        paymentStatus: "PENDING",
        orderAmount,
        paidAmount: 0,
        deliveryCharges,
        originalDeliveryCharges,
        deliveryDiscount,
        couponDiscount,
        couponCode,
        creditsApplied: 0,
        discountAmount: couponDiscount + deliveryDiscount,
        taxationAmount,
        tipping,
        priorityDeliveryFees,
        minimumOrderFee: 0,
        instructions: args.instructions ?? args.specialInstructions ?? undefined,
        preparationTime: rest.deliveryTime || 25,
        orderDate: args.orderDate || new Date().toISOString(),
        scheduledAt,
        idempotencyKey: args.idempotencyKey ?? undefined,
        eta,
      });

      if (!args.orderInput?.length && user.cart?.items?.length) {
        user.cart.items = [];
        user.cart.cartRevision += 1;
      }
      await user.save();

      await WebNotificationModel.create({
        body: `طلب جديد #${created.orderId} من ${rest.name} بقيمة ${orderAmount} ${config.currencySymbol}`,
        navigateTo: "/orders",
        read: false,
      });

      if (rest.enableNotification && rest.notificationToken) {
        await sendPushNotifications(
          [rest.notificationToken],
          `طلب جديد #${created.orderId}`,
          `طلب بقيمة ${orderAmount} ${config.currencySymbol}`,
          { orderId: created.orderId, orderObjId: String(created._id) },
        );
      }

      return publishOrderLifecycle(created, "new");
    },

    async acceptOrder(
      _parent: unknown,
      args: { _id: string; time?: string | null },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["store", "vendor", "admin", "staff"]);
      const orderDoc = await findOrderByIdentifier(args._id);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      const prep = args.time ? Number(args.time) : (orderDoc.preparationTime ?? 20);
      if (Number.isFinite(prep) && prep > 0) {
        orderDoc.preparationTime = prep;
        orderDoc.selectedPrepTime = prep;
        orderDoc.expectedTime = new Date(Date.now() + prep * 60_000);
      }
      await applyOrderStatusTransition(orderDoc, "ACCEPTED");
      return publishOrderLifecycle(orderDoc, "update");
    },

    async cancelOrder(
      _parent: unknown,
      args: { _id: string; reason: string },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx);
      const orderDoc = await findOrderByIdentifier(args._id);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      await assertOrderAccess(ctx, orderDoc);
      await applyOrderStatusTransition(orderDoc, "CANCELLED", { reason: args.reason });
      return publishOrderLifecycle(orderDoc, "update");
    },

    async abortOrder(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      requireAuth(ctx);
      const orderDoc = await findOrderByIdentifier(args.id);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      await assertOrderAccess(ctx, orderDoc);
      await applyOrderStatusTransition(orderDoc, "CANCELLED", { reason: "Aborted by user" });
      return publishOrderLifecycle(orderDoc, "update");
    },

    async orderPickedUp(_parent: unknown, args: { _id: string }, ctx: GraphQLContext) {
      requireAuth(ctx, ["store", "vendor", "rider", "admin", "staff"]);
      const orderDoc = await findOrderByIdentifier(args._id);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      const nextStatus = orderDoc.deliveryType === "PICKUP" ? "DELIVERED" : "PICKED";
      await applyOrderStatusTransition(orderDoc, nextStatus);
      return publishOrderLifecycle(orderDoc, "update");
    },

    async muteRing(_parent: unknown, args: { orderId?: string | null }) {
      if (!args.orderId) return true;
      const orderDoc = await findOrderByIdentifier(args.orderId);
      if (orderDoc) {
        orderDoc.isRinged = false;
        orderDoc.isRiderRinged = false;
        await orderDoc.save();
      }
      return true;
    },

    async updateStatus(
      _parent: unknown,
      args: { id: string; orderStatus: string },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["store", "vendor", "rider", "admin", "staff"]);
      const orderDoc = await findOrderByIdentifier(args.id);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      await applyOrderStatusTransition(orderDoc, args.orderStatus);
      return publishOrderLifecycle(orderDoc, "update");
    },

    async assignRider(
      _parent: unknown,
      args: { id: string; riderId: string },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const orderDoc = await findOrderByIdentifier(args.id);
      const rider = await RiderModel.findById(args.riderId);
      if (!orderDoc || !rider) {
        throw new GraphQLError("Order or Rider not found", { extensions: { code: "NOT_FOUND" } });
      }
      orderDoc.rider = rider._id;
      orderDoc.assignedAt = new Date();
      if (orderDoc.orderStatus === "PENDING") {
        orderDoc.orderStatus = "ASSIGNED";
        orderDoc.orderState = "ASSIGNED";
      }
      await orderDoc.save();
      await RiderModel.updateOne(
        { _id: rider._id },
        { $addToSet: { assigned: String(orderDoc._id) } },
      );

      if (rider.notificationToken) {
        await sendPushNotifications(
          [rider.notificationToken],
          `طلب جديد #${orderDoc.orderId}`,
          "تم تعيين طلب توصيل جديد لك",
          { orderId: orderDoc.orderId, orderObjId: String(orderDoc._id) },
        );
      }

      return publishOrderLifecycle(orderDoc, "assign");
    },

    async assignOrder(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      const auth = requireAuth(ctx, ["rider", "admin"]);
      const orderDoc = await findOrderByIdentifier(args.id);
      const rider = await RiderModel.findById(auth.sub);
      if (!orderDoc || !rider) {
        throw new GraphQLError("Order or Rider not found", { extensions: { code: "NOT_FOUND" } });
      }
      orderDoc.rider = rider._id;
      orderDoc.assignedAt = new Date();
      orderDoc.orderStatus = "ASSIGNED";
      orderDoc.orderState = "ASSIGNED";
      await orderDoc.save();
      await RiderModel.updateOne(
        { _id: rider._id },
        { $addToSet: { assigned: String(orderDoc._id) } },
      );
      return publishOrderLifecycle(orderDoc, "assign");
    },

    async updateOrderStatusRider(
      _parent: unknown,
      args: { id: string; status: string },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["rider", "admin", "staff"]);
      const orderDoc = await findOrderByIdentifier(args.id);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      await applyOrderStatusTransition(orderDoc, args.status);
      return publishOrderLifecycle(orderDoc, "update");
    },

    async reviewOrder(
      _parent: unknown,
      args: {
        reviewInput?: {
          order: string;
          rating: number;
          description?: string | null;
          comments?: string | null;
        } | null;
        order?: string | null;
        rating?: number | null;
        description?: string | null;
        comments?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const orderIdentifier = args.reviewInput?.order ?? args.order;
      const rating = Number(args.reviewInput?.rating ?? args.rating ?? 5);
      if (!orderIdentifier) {
        throw new GraphQLError("Order ID is required", { extensions: { code: "BAD_USER_INPUT" } });
      }
      const orderDoc = await findOrderByIdentifier(orderIdentifier);
      if (!orderDoc) {
        throw new GraphQLError("Order not found", { extensions: { code: "NOT_FOUND" } });
      }
      if (String(orderDoc.user) !== auth.sub && auth.role !== "admin") {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }

      const review = await ReviewModel.create({
        order: orderDoc._id,
        restaurant: orderDoc.restaurant,
        user: toObjectId(auth.sub),
        rating: Math.max(1, Math.min(5, rating)),
        description: args.reviewInput?.description ?? args.description ?? "",
        comments: args.reviewInput?.comments ?? args.comments ?? "",
        isActive: true,
      });

      orderDoc.review = review._id;
      await orderDoc.save();

      const allReviews = await ReviewModel.find({
        restaurant: orderDoc.restaurant,
        isActive: true,
      });
      const count = allReviews.length;
      const avg = count
        ? Number((allReviews.reduce((s, r) => s + Number(r.rating), 0) / count).toFixed(2))
        : 0;
      await RestaurantModel.updateOne(
        { _id: orderDoc.restaurant },
        { reviewCount: count, reviewAverage: avg, rating: avg },
      );

      return loadOrderPopulated(String(orderDoc._id));
    },

    async giveFeedback(
      _parent: unknown,
      args: { feedbackInput: { rating: number; comments: string } },
      ctx: GraphQLContext,
    ) {
      await ActivityLogModel.create({
        userId: ctx.user && isValidObjectId(ctx.user.sub) ? toObjectId(ctx.user.sub) : undefined,
        groupId: "feedback",
        module: "customer-feedback",
        screenPath: "feedback",
        type: String(args.feedbackInput.rating),
        details: args.feedbackInput.comments,
      });
      return { success: true, message: "Feedback received" };
    },

    async createRider(
      _parent: unknown,
      args: {
        riderInput: {
          name: string;
          username: string;
          email?: string | null;
          password?: string | null;
          phone: string;
          available?: boolean | null;
          vehicleType?: string | null;
          zone?: string | null;
          image?: string | null;
        };
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const input = args.riderInput;
      const existing = await RiderModel.findOne({ username: input.username.trim().toLowerCase() });
      if (existing) {
        throw new GraphQLError("Rider username already exists", {
          extensions: { code: "BAD_USER_INPUT" },
        });
      }
      const passwordHash = await hashPassword(input.password || "123456");
      const rider = await RiderModel.create({
        name: input.name,
        username: input.username.trim().toLowerCase(),
        email: input.email ?? undefined,
        passwordHash,
        phone: input.phone,
        image: input.image ?? undefined,
        available: input.available ?? true,
        isActive: true,
        vehicleType: input.vehicleType || "motorcycle",
        zone: input.zone && isValidObjectId(input.zone) ? toObjectId(input.zone) : undefined,
        location: { type: "Point", coordinates: [31.3785, 31.0409] },
      });
      const populated = await RiderModel.findById(rider._id).populate("zone");
      return mapRider(populated);
    },

    async editRider(
      _parent: unknown,
      args: {
        riderInput: {
          _id?: string | null;
          name: string;
          username: string;
          email?: string | null;
          password?: string | null;
          phone: string;
          available?: boolean | null;
          vehicleType?: string | null;
          zone?: string | null;
          image?: string | null;
        };
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "rider"]);
      const input = args.riderInput;
      if (!input._id || !isValidObjectId(input._id)) {
        throw new GraphQLError("Rider ID is required", { extensions: { code: "BAD_USER_INPUT" } });
      }
      const update: Record<string, unknown> = {
        name: input.name,
        username: input.username.trim().toLowerCase(),
        phone: input.phone,
      };
      if (input.email !== undefined) update.email = input.email;
      if (input.image !== undefined) update.image = input.image;
      if (typeof input.available === "boolean") update.available = input.available;
      if (input.vehicleType) update.vehicleType = input.vehicleType;
      if (input.zone && isValidObjectId(input.zone)) update.zone = toObjectId(input.zone);
      if (input.password) update.passwordHash = await hashPassword(input.password);

      const rider = await RiderModel.findByIdAndUpdate(input._id, update, { new: true }).populate(
        "zone",
      );
      if (!rider) {
        throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      }
      const mapped = mapRider(rider);
      await getPubSub().publish(PUBSUB_EVENTS.RIDER_UPDATED, { riderUpdated: mapped });
      return mapped;
    },

    async deleteRider(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff"]);
      const rider = await RiderModel.findByIdAndDelete(args.id);
      if (!rider) {
        throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      }
      return mapRider(rider);
    },

    async toggleAvailablity(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff", "rider"]);
      const rider = await RiderModel.findById(args.id).populate("zone");
      if (!rider) {
        throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      }
      rider.available = !rider.available;
      await rider.save();
      const mapped = mapRider(rider);
      await getPubSub().publish(PUBSUB_EVENTS.RIDER_UPDATED, { riderUpdated: mapped });
      return mapped;
    },

    async updateRiderLocation(
      _parent: unknown,
      args: {
        latitude: string;
        longitude: string;
        accuracy?: number | null;
        heading?: number | null;
        speed?: number | null;
        deviceTimestamp?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["rider", "admin"]);
      const lat = Number(args.latitude);
      const lng = Number(args.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new GraphQLError("Invalid coordinates", { extensions: { code: "BAD_USER_INPUT" } });
      }

      const recordedAt = args.deviceTimestamp || new Date().toISOString();
      const rider = await RiderModel.findByIdAndUpdate(
        auth.sub,
        {
          location: { type: "Point", coordinates: [lng, lat] },
          lastLocationMeta: {
            accuracy: args.accuracy ?? undefined,
            heading: args.heading ?? undefined,
            speed: args.speed ?? undefined,
            recordedAt,
          },
        },
        { new: true },
      ).populate("zone");

      if (!rider) {
        throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      }

      const mapped = mapRider(rider);
      const pubsub = getPubSub();
      await pubsub.publish(PUBSUB_EVENTS.RIDER_LOCATION, { subscriptionRiderLocation: mapped });
      await pubsub.publish(PUBSUB_EVENTS.RIDER_UPDATED, { riderUpdated: mapped });

      const activeOrders = await OrderModel.find({
        rider: rider._id,
        orderStatus: { $in: ["ASSIGNED", "ACCEPTED", "PICKED"] },
      });

      for (const ord of activeOrders) {
        const destLat = ord.deliveryAddress.location.coordinates[1];
        const destLng = ord.deliveryAddress.location.coordinates[0];
        const updatedEta = buildOrderEta({
          orderStatus: ord.orderStatus,
          originLat: lat,
          originLng: lng,
          destLat,
          destLng,
          prepMinutes: 5,
        });
        ord.eta = updatedEta;
        await ord.save();

        await pubsub.publish(PUBSUB_EVENTS.ORDER_TRACKING, {
          orderDocId: String(ord._id),
          orderId: ord.orderId,
          subscriptionOrderTracking: {
            orderId: ord.orderId,
            status: ord.orderStatus,
            eta: updatedEta,
            riderLocation: {
              latitude: lat,
              longitude: lng,
              accuracy: args.accuracy ?? null,
              heading: args.heading ?? null,
              speed: args.speed ?? null,
              recordedAt,
            },
          },
        });
      }

      return mapped;
    },

    async updateRiderBussinessDetails(
      _parent: unknown,
      args: { id: string; bussinessDetails?: Record<string, unknown> | null },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["rider", "admin", "staff"]);
      const rider = await RiderModel.findByIdAndUpdate(
        args.id,
        { bussinessDetails: args.bussinessDetails ?? {} },
        { new: true },
      ).populate("zone");
      if (!rider) throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      return mapRider(rider);
    },

    async updateRiderLicenseDetails(
      _parent: unknown,
      args: { id: string; licenseDetails?: Record<string, unknown> | null },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["rider", "admin", "staff"]);
      const rider = await RiderModel.findByIdAndUpdate(
        args.id,
        { licenseDetails: args.licenseDetails ?? {} },
        { new: true },
      ).populate("zone");
      if (!rider) throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      return mapRider(rider);
    },

    async updateRiderVehicleDetails(
      _parent: unknown,
      args: { id: string; vehicleDetails?: Record<string, unknown> | null },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["rider", "admin", "staff"]);
      const rider = await RiderModel.findByIdAndUpdate(
        args.id,
        { vehicleDetails: args.vehicleDetails ?? {} },
        { new: true },
      ).populate("zone");
      if (!rider) throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      return mapRider(rider);
    },

    async updateWorkSchedule(
      _parent: unknown,
      args: {
        riderId: string;
        workSchedule: Array<{
          day: string;
          enabled: boolean;
          slots?: Array<{ startTime: string; endTime: string }> | null;
        }>;
        timeZone: string;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["rider", "admin", "staff"]);
      const rider = await RiderModel.findByIdAndUpdate(
        args.riderId,
        {
          workSchedule: args.workSchedule.map((d) => ({
            day: d.day,
            enabled: d.enabled,
            slots: d.slots ?? [],
          })),
          timeZone: args.timeZone || "Africa/Cairo",
        },
        { new: true },
      ).populate("zone");
      if (!rider) throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
      return mapRider(rider);
    },

    async createZone(
      _parent: unknown,
      args: {
        zone: {
          title: string;
          description?: string | null;
          coordinates?: number[][][] | null;
          isActive?: boolean | null;
          tax?: number | null;
        };
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const zone = await ZoneModel.create({
        title: args.zone.title,
        description: args.zone.description ?? "",
        isActive: args.zone.isActive ?? true,
        tax: Number(args.zone.tax ?? 0),
        location: {
          type: "Polygon",
          coordinates: args.zone.coordinates?.length
            ? args.zone.coordinates
            : [
                [
                  [31.34, 31.01],
                  [31.42, 31.01],
                  [31.42, 31.08],
                  [31.34, 31.08],
                  [31.34, 31.01],
                ],
              ],
        },
      });
      return mapZone(zone);
    },

    async editZone(
      _parent: unknown,
      args: {
        zone: {
          _id?: string | null;
          title: string;
          description?: string | null;
          coordinates?: number[][][] | null;
          isActive?: boolean | null;
          tax?: number | null;
        };
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      if (!args.zone._id || !isValidObjectId(args.zone._id)) {
        throw new GraphQLError("Zone ID is required", { extensions: { code: "BAD_USER_INPUT" } });
      }
      const update: Record<string, unknown> = {
        title: args.zone.title,
        description: args.zone.description ?? "",
      };
      if (typeof args.zone.isActive === "boolean") update.isActive = args.zone.isActive;
      if (args.zone.tax !== undefined && args.zone.tax !== null) update.tax = Number(args.zone.tax);
      if (args.zone.coordinates?.length) {
        update.location = { type: "Polygon", coordinates: args.zone.coordinates };
      }
      const zone = await ZoneModel.findByIdAndUpdate(args.zone._id, update, { new: true });
      if (!zone) throw new GraphQLError("Zone not found", { extensions: { code: "NOT_FOUND" } });
      return mapZone(zone);
    },

    async deleteZone(_parent: unknown, args: { id: string }, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff"]);
      const zone = await ZoneModel.findByIdAndDelete(args.id);
      if (!zone) throw new GraphQLError("Zone not found", { extensions: { code: "NOT_FOUND" } });
      return mapZone(zone);
    },

    async sendChatMessage(
      _parent: unknown,
      args: { orderId: string; message: { message?: string | null; image?: string | null } },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const orderDoc = await findOrderByIdentifier(args.orderId);
      if (!orderDoc) {
        return { success: false, message: "Order not found", data: null };
      }
      await assertOrderAccess(ctx, orderDoc);
      const created = await ChatMessageModel.create({
        order: orderDoc._id,
        message: args.message.message ?? "",
        image: args.message.image ?? "",
        user: {
          id: auth.sub,
          name: auth.email || auth.role,
        },
      });
      const payload = {
        id: String(created._id),
        message: created.message,
        image: created.image ?? "",
        user: created.user,
        createdAt: toIso(created.createdAt),
      };

      await getPubSub().publish(PUBSUB_EVENTS.NEW_MESSAGE, {
        orderDocId: String(orderDoc._id),
        orderId: orderDoc.orderId,
        subscriptionNewMessage: payload,
      });

      return { success: true, message: "Message sent", data: payload };
    },
  },
};
