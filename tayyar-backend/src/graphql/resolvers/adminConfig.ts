import crypto from "crypto";
import { GraphQLError } from "graphql";
import { GraphQLContext, requireAuth } from "../../auth/context";
import { LiveActivitySessionModel, SubscriptionPlanModel } from "../../models/CatalogMeta";
import { TaxationModel, TippingModel } from "../../models/Configuration";
import { AppVersionModel } from "../../models/CatalogMeta";
import {
  AuditLogModel,
  EarningsRecordModel,
  NotificationModel,
  SupportTicketModel,
  TicketMessageModel,
  TransactionHistoryModel,
  WebNotificationModel,
  WithdrawRequestModel,
} from "../../models/Engagement";
import { OrderModel } from "../../models/Order";
import { RestaurantModel } from "../../models/Restaurant";
import { RiderModel } from "../../models/Rider";
import { UserModel } from "../../models/User";
import { sendPushNotifications } from "../../services/notification.service";
import {
  buildDateRange,
  ensureConfiguration,
  getCachedConfiguration,
  invalidateConfigurationCache,
  escapeRegex,
  isValidObjectId,
  parsePagination,
  serializeConfiguration,
  toIso,
  toObjectId,
} from "./helpers";

function mapTicket(doc: Record<string, unknown> | null) {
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

function mapWithdraw(doc: Record<string, unknown> | null) {
  if (!doc) return null;
  const raw =
    typeof (doc as { toObject?: () => Record<string, unknown> }).toObject === "function"
      ? (doc as { toObject: () => Record<string, unknown> }).toObject()
      : doc;
  return {
    ...raw,
    _id: String(raw._id ?? ""),
    createdAt: toIso(raw.createdAt),
  };
}

function buildPaginationInfo(total: number, page: number, limit: number) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    currentPage: page,
    totalPages,
    totalItems: total,
    hasMore: page < totalPages,
  };
}

async function computeRestaurantSalesByPayment(
  restaurantId: string,
  range: { start?: Date; end?: Date },
) {
  const match: Record<string, unknown> = {
    orderStatus: { $nin: ["CANCELLED"] },
  };
  if (restaurantId && restaurantId !== "all" && isValidObjectId(restaurantId)) {
    match.restaurant = toObjectId(restaurantId);
  }
  if (range.start || range.end) {
    match.createdAt = {
      ...(range.start ? { $gte: range.start } : {}),
      ...(range.end ? { $lte: range.end } : {}),
    };
  }
  const orders = await OrderModel.find(match).lean();
  const summarize = (list: typeof orders) => {
    const total_orders = list.length;
    const total_sales = Number(list.reduce((s, o) => s + Number(o.orderAmount ?? 0), 0).toFixed(2));
    const total_delivery_fee = Number(
      list.reduce((s, o) => s + Number(o.deliveryCharges ?? 0), 0).toFixed(2),
    );
    const total_sales_without_delivery = Number(
      Math.max(0, total_sales - total_delivery_fee).toFixed(2),
    );
    return {
      total_orders,
      total_sales,
      total_sales_without_delivery,
      total_delivery_fee,
    };
  };

  const all = summarize(orders);
  const codOrders = orders.filter((o) => (o.paymentMethod || "COD").toUpperCase() === "COD");
  const cardOrders = orders.filter((o) => (o.paymentMethod || "COD").toUpperCase() !== "COD");
  const deliveryOrders = orders.filter((o) => o.deliveryType !== "PICKUP");
  const pickupOrders = orders.filter((o) => o.deliveryType === "PICKUP");

  return {
    all: { _type: "ALL", data: all },
    card: { _type: "CARD", data: summarize(cardOrders) },
    cod: { _type: "COD", data: summarize(codOrders) },
    delivery: { total_orders: deliveryOrders.length },
    pickup: { total_orders: pickupOrders.length },
    delivery_orders: deliveryOrders.length,
    delivery_total_orders: deliveryOrders.length,
    pickup_orders: pickupOrders.length,
    pickup_total_orders: pickupOrders.length,
    ...all,
  };
}

async function saveConfigSection(
  ctx: GraphQLContext,
  action: string,
  configurationInput: Record<string, unknown>,
) {
  const auth = requireAuth(ctx, ["admin", "staff"]);
  const config = await ensureConfiguration();
  Object.assign(config, configurationInput);
  await config.save();
  invalidateConfigurationCache();
  await AuditLogModel.create({
    admin: toObjectId(auth.sub),
    action,
    targetType: "Configuration",
    targetId: String(config._id),
    changes: Object.keys(configurationInput),
    timestamp: new Date().toISOString(),
  });
  return serializeConfiguration(config, true);
}

export const adminConfigResolvers = {
  Query: {
    async getSingleSupportTicket(
      _parent: unknown,
      args: { ticketId: string },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx);
      if (!isValidObjectId(args.ticketId)) return null;
      const doc = await SupportTicketModel.findById(args.ticketId).populate("user");
      return mapTicket(doc as unknown as Record<string, unknown>);
    },

    async getSingleUserSupportTickets(
      _parent: unknown,
      args: {
        input?: { page?: number | null; limit?: number | null; status?: string | null } | null;
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const { page, limit, skip } = parsePagination(args.input ?? {}, 20);
      const filter: Record<string, unknown> = { user: toObjectId(auth.sub) };
      if (args.input?.status) filter.status = args.input.status;
      const [docsCount, docs] = await Promise.all([
        SupportTicketModel.countDocuments(filter),
        SupportTicketModel.find(filter)
          .populate("user")
          .sort({ updatedAt: -1 })
          .skip(skip)
          .limit(limit),
      ]);
      return {
        tickets: docs.map((d) => mapTicket(d as unknown as Record<string, unknown>)),
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(docsCount / limit)),
        docsCount,
      };
    },

    async getTicketMessages(
      _parent: unknown,
      args: { input: { ticketId: string; page?: number | null; limit?: number | null } },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx);
      const { page, limit, skip } = parsePagination(args.input, 50);
      const ticket = isValidObjectId(args.input.ticketId)
        ? await SupportTicketModel.findById(args.input.ticketId).populate("user")
        : null;
      if (!ticket) {
        return { messages: [], ticket: null, page, totalPages: 1, docsCount: 0 };
      }
      const [docsCount, msgs] = await Promise.all([
        TicketMessageModel.countDocuments({ ticket: ticket._id }),
        TicketMessageModel.find({ ticket: ticket._id })
          .sort({ createdAt: 1 })
          .skip(skip)
          .limit(limit),
      ]);
      return {
        messages: msgs.map((m) => ({
          ...m.toObject(),
          _id: String(m._id),
          ticket: String(m.ticket),
          createdAt: toIso(m.createdAt),
          updatedAt: toIso(m.updatedAt),
        })),
        ticket: mapTicket(ticket as unknown as Record<string, unknown>),
        page,
        totalPages: Math.max(1, Math.ceil(docsCount / limit)),
        docsCount,
      };
    },

    async getTicketUsers(
      _parent: unknown,
      args: {
        input?: {
          page?: number | null;
          limit?: number | null;
          search?: string | null;
          status?: string | null;
        } | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const { page, limit, skip } = parsePagination(args.input ?? {}, 20);
      const ticketFilter: Record<string, unknown> = {};
      if (args.input?.status) ticketFilter.status = args.input.status;
      const tickets = await SupportTicketModel.find(ticketFilter)
        .populate("user")
        .sort({ updatedAt: -1 });
      const seen = new Set<string>();
      const list: Array<Record<string, unknown>> = [];
      for (const t of tickets) {
        const u = t.user as unknown as {
          _id?: unknown;
          name?: string;
          email?: string;
          phone?: string;
          isActive?: boolean;
          userType?: string;
        } | null;
        if (!u || !u._id) continue;
        const uid = String(u._id);
        if (seen.has(uid)) continue;
        if (args.input?.search?.trim()) {
          const q = args.input.search.trim().toLowerCase();
          const hay = `${u.name ?? ""} ${u.email ?? ""} ${u.phone ?? ""}`.toLowerCase();
          if (!hay.includes(q)) continue;
        }
        seen.add(uid);
        list.push({
          _id: uid,
          name: u.name ?? "",
          email: u.email ?? "",
          phone: u.phone ?? "",
          isActive: u.isActive ?? true,
          userType: t.userType || u.userType || "CUSTOMER",
          latestTicket: mapTicket(t as unknown as Record<string, unknown>),
        });
      }
      const docsCount = list.length;
      return {
        users: list.slice(skip, skip + limit),
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(docsCount / limit)),
        docsCount,
      };
    },

    async getTicketUsersWithLatest(
      parent: unknown,
      args: {
        input?: {
          page?: number | null;
          limit?: number | null;
          search?: string | null;
          status?: string | null;
        } | null;
      },
      ctx: GraphQLContext,
    ) {
      return adminConfigResolvers.Query.getTicketUsers(parent, args, ctx);
    },

    async withdrawRequests(
      _parent: unknown,
      args: {
        userType?: string | null;
        userId?: string | null;
        pagination?: { page?: number | null; limit?: number | null } | null;
        search?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store", "rider"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.userType && args.userType !== "ALL") filter.userType = args.userType;
      if (args.userId && isValidObjectId(args.userId)) {
        const oid = toObjectId(args.userId);
        filter.$or = [{ rider: oid }, { store: oid }];
      }
      if (args.search?.trim()) {
        filter.requestId = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      }
      const [total, docs] = await Promise.all([
        WithdrawRequestModel.countDocuments(filter),
        WithdrawRequestModel.find(filter)
          .populate("rider")
          .populate("store")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
      ]);
      return {
        success: true,
        message: "OK",
        data: docs.map((d) => mapWithdraw(d as unknown as Record<string, unknown>)),
        pagination: buildPaginationInfo(total, page, limit),
      };
    },

    async riderCurrentWithdrawRequest(
      _parent: unknown,
      args: { riderId?: string | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["rider", "admin", "staff"]);
      if (auth.role === "rider" && args.riderId !== auth.sub) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const id = args.riderId && isValidObjectId(args.riderId) ? args.riderId : auth.sub;
      const doc = await WithdrawRequestModel.findOne({ rider: toObjectId(id) })
        .populate("rider")
        .sort({ createdAt: -1 });
      return mapWithdraw(doc as unknown as Record<string, unknown>);
    },

    async storeCurrentWithdrawRequest(
      _parent: unknown,
      args: { storeId?: string | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["store", "vendor", "admin", "staff"]);
      if (auth.role === "store" && args.storeId !== (auth.restaurantId || auth.sub)) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const id =
        args.storeId && isValidObjectId(args.storeId)
          ? args.storeId
          : auth.restaurantId || auth.sub;
      if (!isValidObjectId(id)) return null;
      const doc = await WithdrawRequestModel.findOne({ store: toObjectId(id) })
        .populate("store")
        .sort({ createdAt: -1 });
      return mapWithdraw(doc as unknown as Record<string, unknown>);
    },

    async transactionHistory(
      _parent: unknown,
      args: {
        userType?: string | null;
        userId?: string | null;
        search?: string | null;
        pagination?: { page?: number | null; limit?: number | null } | null;
        dateFilter?: { starting_date?: string | null; ending_date?: string | null } | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store", "rider"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.userType && args.userType !== "ALL") filter.userType = args.userType;
      if (args.userId) filter.userId = args.userId;
      if (args.search?.trim()) {
        filter.transactionId = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      }
      const { start, end } = buildDateRange(args);
      if (start || end) {
        filter.createdAt = {
          ...(start ? { $gte: start } : {}),
          ...(end ? { $lte: end } : {}),
        };
      }
      const [total, docs] = await Promise.all([
        TransactionHistoryModel.countDocuments(filter),
        TransactionHistoryModel.find(filter)
          .populate("rider")
          .populate("store")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
      ]);
      return {
        data: docs.map((d) => ({
          ...d.toObject(),
          _id: String(d._id),
          createdAt: toIso(d.createdAt),
        })),
        pagination: buildPaginationInfo(total, page, limit),
      };
    },

    async earnings(
      _parent: unknown,
      args: {
        userId?: string | null;
        userType?: string | null;
        orderType?: string | null;
        paymentMethod?: string | null;
        pagination?: {
          page?: number | null;
          limit?: number | null;
          pageSize?: number | null;
          pageNo?: number | null;
        } | null;
        dateFilter?: { starting_date?: string | null; ending_date?: string | null } | null;
        search?: string | null;
        pageSize?: number | null;
        pageNo?: number | null;
        startingDate?: string | null;
        endingDate?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store", "rider"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.orderType && args.orderType !== "ALL") filter.orderType = args.orderType;
      if (args.paymentMethod && args.paymentMethod !== "ALL")
        filter.paymentMethod = args.paymentMethod;
      if (args.search?.trim())
        filter.orderId = { $regex: escapeRegex(args.search.trim()), $options: "i" };
      if (args.userId && isValidObjectId(args.userId)) {
        const oid = toObjectId(args.userId);
        if (args.userType === "RIDER") filter["riderEarnings.riderId"] = oid;
        else if (args.userType === "STORE") filter["storeEarnings.storeId"] = oid;
        else filter.$or = [{ "riderEarnings.riderId": oid }, { "storeEarnings.storeId": oid }];
      }
      const { start, end } = buildDateRange(args);
      if (start || end) {
        filter.createdAt = {
          ...(start ? { $gte: start } : {}),
          ...(end ? { $lte: end } : {}),
        };
      }
      const [total, docs, allMatching] = await Promise.all([
        EarningsRecordModel.countDocuments(filter),
        EarningsRecordModel.find(filter)
          .populate("riderEarnings.riderId")
          .populate("storeEarnings.storeId")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        EarningsRecordModel.find(filter).lean(),
      ]);

      const grandTotalEarnings = allMatching.reduce(
        (acc, e) => {
          acc.platformTotal += Number(e.platformEarnings?.totalEarnings ?? 0);
          acc.riderTotal += Number(e.riderEarnings?.totalEarnings ?? 0);
          acc.storeTotal += Number(e.storeEarnings?.totalEarnings ?? 0);
          return acc;
        },
        { platformTotal: 0, riderTotal: 0, storeTotal: 0 },
      );

      return {
        success: true,
        message: "OK",
        data: {
          earnings: docs.map((d) => ({
            ...d.toObject(),
            _id: String(d._id),
            createdAt: toIso(d.createdAt),
            updatedAt: toIso(d.updatedAt),
          })),
          grandTotalEarnings: {
            platformTotal: Number(grandTotalEarnings.platformTotal.toFixed(2)),
            riderTotal: Number(grandTotalEarnings.riderTotal.toFixed(2)),
            storeTotal: Number(grandTotalEarnings.storeTotal.toFixed(2)),
          },
        },
        pagination: buildPaginationInfo(total, page, limit),
      };
    },

    async riderEarningsGraph(
      _parent: unknown,
      args: {
        riderId: string;
        page?: number | null;
        limit?: number | null;
        startDate?: string | null;
        endDate?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["rider", "admin", "staff"]);
      if (auth.role === "rider" && args.riderId !== auth.sub) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const { limit, skip } = parsePagination(args, 30);
      const filter: Record<string, unknown> = {};
      if (isValidObjectId(args.riderId)) filter["riderEarnings.riderId"] = toObjectId(args.riderId);
      const { start, end } = buildDateRange({
        starting_date: args.startDate,
        ending_date: args.endDate,
      });
      if (start || end) {
        filter.createdAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
      }
      const docs = await EarningsRecordModel.find(filter).sort({ createdAt: -1 }).lean();
      const grouped = new Map<string, Array<(typeof docs)[number]>>();
      for (const d of docs) {
        const day = new Date(d.createdAt).toISOString().slice(0, 10);
        const arr = grouped.get(day) ?? [];
        arr.push(d);
        grouped.set(day, arr);
      }
      const entries = Array.from(grouped.entries()).map(([date, list]) => ({
        _id: date,
        date,
        totalDeliveries: list.length,
        totalEarningsSum: Number(
          list.reduce((s, e) => s + Number(e.riderEarnings?.totalEarnings ?? 0), 0).toFixed(2),
        ),
        totalHours: Number((list.length * 0.5).toFixed(1)),
        totalTipsSum: Number(
          list.reduce((s, e) => s + Number(e.riderEarnings?.tip ?? 0), 0).toFixed(2),
        ),
        earningsArray: list.map((e) => ({
          date: toIso(e.createdAt),
          deliveryFee: Number(e.riderEarnings?.deliveryFee ?? 0),
          tip: Number(e.riderEarnings?.tip ?? 0),
          totalEarnings: Number(e.riderEarnings?.totalEarnings ?? 0),
          orderDetails: {
            orderId: e.orderId,
            orderType: e.orderType,
            paymentMethod: e.paymentMethod,
          },
        })),
      }));
      return { earnings: entries.slice(skip, skip + limit), totalCount: entries.length };
    },

    async storeEarningsGraph(
      _parent: unknown,
      args: {
        storeId: string;
        page?: number | null;
        limit?: number | null;
        startDate?: string | null;
        endDate?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["store", "vendor", "admin", "staff"]);
      if (auth.role === "store" && args.storeId !== (auth.restaurantId || auth.sub)) {
        throw new GraphQLError("Forbidden", { extensions: { code: "FORBIDDEN" } });
      }
      const { limit, skip } = parsePagination(args, 30);
      const filter: Record<string, unknown> = {};
      if (isValidObjectId(args.storeId)) filter["storeEarnings.storeId"] = toObjectId(args.storeId);
      const { start, end } = buildDateRange({
        starting_date: args.startDate,
        ending_date: args.endDate,
      });
      if (start || end) {
        filter.createdAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
      }
      const docs = await EarningsRecordModel.find(filter).sort({ createdAt: -1 }).lean();
      const grouped = new Map<string, Array<(typeof docs)[number]>>();
      for (const d of docs) {
        const day = new Date(d.createdAt).toISOString().slice(0, 10);
        const arr = grouped.get(day) ?? [];
        arr.push(d);
        grouped.set(day, arr);
      }
      const entries = Array.from(grouped.entries()).map(([date, list]) => ({
        _id: date,
        totalEarningsSum: Number(
          list.reduce((s, e) => s + Number(e.storeEarnings?.totalEarnings ?? 0), 0).toFixed(2),
        ),
        earningsArray: list.map((e) => ({
          date: toIso(e.createdAt),
          totalEarnings: Number(e.storeEarnings?.totalEarnings ?? 0),
          totalOrderAmount: Number(e.storeEarnings?.orderAmount ?? 0),
          orderDetails: {
            orderId: e.orderId,
            orderType: e.orderType,
            paymentMethod: e.paymentMethod,
          },
        })),
      }));
      return { earnings: entries.slice(skip, skip + limit), totalCount: entries.length };
    },

    async getDashboardOrdersByType(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const [delivery, pickup] = await Promise.all([
        OrderModel.countDocuments({ deliveryType: "DELIVERY" }),
        OrderModel.countDocuments({ deliveryType: "PICKUP" }),
      ]);
      return [
        { label: "DELIVERY", value: delivery },
        { label: "PICKUP", value: pickup },
      ];
    },

    async getDashboardSalesByType(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const orders = await OrderModel.find({ orderStatus: { $nin: ["CANCELLED"] } }).lean();
      const cod = orders
        .filter((o) => o.paymentMethod === "COD")
        .reduce((s, o) => s + Number(o.orderAmount ?? 0), 0);
      const card = orders
        .filter((o) => o.paymentMethod !== "COD")
        .reduce((s, o) => s + Number(o.orderAmount ?? 0), 0);
      return [
        { label: "COD", value: Number(cod.toFixed(2)) },
        { label: "ONLINE", value: Number(card.toFixed(2)) },
      ];
    },

    async getDashboardUsers(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff"]);
      const [usersCount, vendorsCount, restaurantsCount, ridersCount] = await Promise.all([
        UserModel.countDocuments({ userType: "CUSTOMER" }),
        UserModel.countDocuments({ userType: "VENDOR" }),
        RestaurantModel.countDocuments(),
        RiderModel.countDocuments(),
      ]);
      return { usersCount, vendorsCount, restaurantsCount, ridersCount };
    },

    async getDashboardUsersByYear(_parent: unknown, args: { year: number }, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff"]);
      const start = new Date(args.year, 0, 1);
      const end = new Date(args.year, 11, 31, 23, 59, 59, 999);
      const [users, rests, riders] = await Promise.all([
        UserModel.find({ createdAt: { $gte: start, $lte: end } })
          .select("userType createdAt")
          .lean(),
        RestaurantModel.find({ createdAt: { $gte: start, $lte: end } })
          .select("createdAt")
          .lean(),
        RiderModel.find({ createdAt: { $gte: start, $lte: end } })
          .select("createdAt")
          .lean(),
      ]);
      const usersCount = Array(12).fill(0) as number[];
      const vendorsCount = Array(12).fill(0) as number[];
      const restaurantsCount = Array(12).fill(0) as number[];
      const ridersCount = Array(12).fill(0) as number[];
      for (const u of users) {
        const m = new Date(u.createdAt).getMonth();
        if (u.userType === "VENDOR") vendorsCount[m] += 1;
        else usersCount[m] += 1;
      }
      for (const r of rests) restaurantsCount[new Date(r.createdAt).getMonth()] += 1;
      for (const rd of riders) ridersCount[new Date(rd.createdAt).getMonth()] += 1;
      return {
        usersCount,
        vendorsCount,
        restaurantsCount,
        ridersCount,
        percentageChange: {
          usersPercent: 0,
          vendorsPercent: 0,
          restaurantsPercent: 0,
          ridersPercent: 0,
        },
      };
    },

    async getDashboardOrderSalesDetailsByPaymentMethod(
      _parent: unknown,
      args: { restaurant: string; starting_date: string; ending_date: string },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      return computeRestaurantSalesByPayment(args.restaurant, buildDateRange(args));
    },

    async getRestaurantDashboardOrderSalesDetailsByPaymentMethod(
      _parent: unknown,
      args: {
        restaurant: string;
        starting_date: string;
        ending_date: string;
        dateKeyword?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      return computeRestaurantSalesByPayment(args.restaurant, buildDateRange(args));
    },

    async getRestaurantDashboardOrdersSalesStats(
      _parent: unknown,
      args: {
        restaurant: string;
        starting_date: string;
        ending_date: string;
        dateKeyword?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const summary = await computeRestaurantSalesByPayment(args.restaurant, buildDateRange(args));
      return {
        totalOrders: summary.total_orders,
        totalSales: summary.total_sales,
        totalCODOrders: summary.cod.data.total_orders,
        totalCardOrders: summary.card.data.total_orders,
      };
    },

    async getRestaurantDashboardSalesOrderCountDetailsByYear(
      _parent: unknown,
      args: { restaurant: string; year: number },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const start = new Date(args.year, 0, 1);
      const end = new Date(args.year, 11, 31, 23, 59, 59, 999);
      const filter: Record<string, unknown> = {
        createdAt: { $gte: start, $lte: end },
        orderStatus: { $nin: ["CANCELLED"] },
      };
      if (isValidObjectId(args.restaurant)) filter.restaurant = toObjectId(args.restaurant);
      const orders = await OrderModel.find(filter).select("orderAmount createdAt").lean();
      const ordersCount = Array(12).fill(0) as number[];
      const salesAmount = Array(12).fill(0) as number[];
      for (const o of orders) {
        const m = new Date(o.createdAt).getMonth();
        ordersCount[m] += 1;
        salesAmount[m] = Number((salesAmount[m] + Number(o.orderAmount ?? 0)).toFixed(2));
      }
      return { ordersCount, salesAmount };
    },

    async getVendorDashboardStatsCardDetails(
      _parent: unknown,
      args: {
        vendorId: string;
        dateKeyword?: string | null;
        starting_date: string;
        ending_date: string;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["vendor", "admin", "staff"]);
      const restFilter = isValidObjectId(args.vendorId) ? { owner: toObjectId(args.vendorId) } : {};
      const stores = await RestaurantModel.find(restFilter).select("_id").lean();
      const storeIds = stores.map((s) => s._id);
      const { start, end } = buildDateRange(args);
      const ordFilter: Record<string, unknown> = {
        restaurant: { $in: storeIds },
        orderStatus: { $nin: ["CANCELLED"] },
      };
      if (start || end) {
        ordFilter.createdAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
      }
      const orders = await OrderModel.find(ordFilter).select("orderAmount deliveryType").lean();
      return {
        totalRestaurants: storeIds.length,
        totalOrders: orders.length,
        totalSales: Number(orders.reduce((s, o) => s + Number(o.orderAmount ?? 0), 0).toFixed(2)),
        totalDeliveries: orders.filter((o) => o.deliveryType === "DELIVERY").length,
      };
    },

    async getVendorDashboardGrowthDetailsByYear(
      _parent: unknown,
      args: { vendorId: string; year: number },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["vendor", "admin", "staff"]);
      const start = new Date(args.year, 0, 1);
      const end = new Date(args.year, 11, 31, 23, 59, 59, 999);
      const restFilter = isValidObjectId(args.vendorId) ? { owner: toObjectId(args.vendorId) } : {};
      const stores = await RestaurantModel.find(restFilter).select("_id createdAt").lean();
      const orders = await OrderModel.find({
        restaurant: { $in: stores.map((s) => s._id) },
        createdAt: { $gte: start, $lte: end },
        orderStatus: { $nin: ["CANCELLED"] },
      })
        .select("orderAmount createdAt")
        .lean();
      const totalRestaurants = Array(12).fill(0) as number[];
      const totalOrders = Array(12).fill(0) as number[];
      const totalSales = Array(12).fill(0) as number[];
      for (const s of stores) {
        if (s.createdAt >= start && s.createdAt <= end) {
          totalRestaurants[new Date(s.createdAt).getMonth()] += 1;
        }
      }
      for (const o of orders) {
        const m = new Date(o.createdAt).getMonth();
        totalOrders[m] += 1;
        totalSales[m] = Number((totalSales[m] + Number(o.orderAmount ?? 0)).toFixed(2));
      }
      return { totalRestaurants, totalOrders, totalSales };
    },

    async getStoreDetailsByVendorId(
      _parent: unknown,
      args: {
        id: string;
        dateKeyword?: string | null;
        starting_date?: string | null;
        ending_date?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["vendor", "admin", "staff"]);
      const stores = await RestaurantModel.find(
        isValidObjectId(args.id) ? { owner: toObjectId(args.id) } : {},
      ).lean();
      const { start, end } = buildDateRange(args);
      const out = [];
      for (const s of stores) {
        const filter: Record<string, unknown> = { restaurant: s._id };
        if (start || end) {
          filter.createdAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
        }
        const orders = await OrderModel.find(filter)
          .select("orderAmount deliveryType orderStatus")
          .lean();
        const valid = orders.filter((o) => o.orderStatus !== "CANCELLED");
        out.push({
          _id: String(s._id),
          restaurantName: s.name,
          totalOrders: valid.length,
          totalSales: Number(
            valid.reduce((sum, o) => sum + Number(o.orderAmount ?? 0), 0).toFixed(2),
          ),
          pickUpCount: valid.filter((o) => o.deliveryType === "PICKUP").length,
          deliveryCount: valid.filter((o) => o.deliveryType !== "PICKUP").length,
        });
      }
      return out;
    },

    async getStoreDetailsByVendorIdPaginated(
      parent: unknown,
      args: {
        id: string;
        dateKeyword?: string | null;
        starting_date?: string | null;
        ending_date?: string | null;
        page?: number | null;
        limit?: number | null;
        search?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      const all = await adminConfigResolvers.Query.getStoreDetailsByVendorId(parent, args, ctx);
      const filtered = args.search?.trim()
        ? all.filter((x) =>
            x.restaurantName.toLowerCase().includes(args.search!.trim().toLowerCase()),
          )
        : all;
      const { page, limit, skip } = parsePagination(args, 20);
      return {
        data: filtered.slice(skip, skip + limit),
        totalCount: filtered.length,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
      };
    },

    async getLiveMonitorData(
      _parent: unknown,
      args: {
        id: string;
        dateKeyword?: string | null;
        starting_date?: string | null;
        ending_date?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["vendor", "admin", "staff", "store"]);
      const stores = await RestaurantModel.find(
        isValidObjectId(args.id) ? { owner: toObjectId(args.id) } : {},
      ).lean();
      const storeIds = stores.map((s) => s._id);
      const { start, end } = buildDateRange(args);
      const filter: Record<string, unknown> = { restaurant: { $in: storeIds } };
      if (start || end) {
        filter.createdAt = { ...(start ? { $gte: start } : {}), ...(end ? { $lte: end } : {}) };
      }
      const orders = await OrderModel.find(filter).select("orderStatus expectedTime").lean();
      const now = Date.now();
      const delayed = orders.filter(
        (o) =>
          !["DELIVERED", "CANCELLED", "COMPLETED"].includes(o.orderStatus) &&
          o.expectedTime &&
          new Date(o.expectedTime).getTime() < now,
      ).length;
      const avgRating = stores.length
        ? Number(
            (stores.reduce((s, r) => s + Number(r.reviewAverage ?? 0), 0) / stores.length).toFixed(
              2,
            ),
          )
        : 0;
      return {
        online_stores: stores.filter((s) => s.isAvailable && s.isActive).length,
        cancelled_orders: orders.filter((o) => o.orderStatus === "CANCELLED").length,
        delayed_orders: delayed,
        ratings: avgRating,
      };
    },

    async configuration() {
      const cfg = await getCachedConfiguration();
      return serializeConfiguration(cfg, false);
    },

    async adminConfiguration(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff"]);
      const cfg = await getCachedConfiguration();
      return serializeConfiguration(cfg, true);
    },

    async publicConfiguration() {
      const cfg = await getCachedConfiguration();
      return serializeConfiguration(cfg, false);
    },

    async tips() {
      let doc = await TippingModel.findOne();
      if (!doc) doc = await TippingModel.create({ tipVariations: [10, 20, 30], enabled: true });
      return { ...doc.toObject(), _id: String(doc._id) };
    },

    async taxes() {
      let doc = await TaxationModel.findOne();
      if (!doc) doc = await TaxationModel.create({ taxationCharges: 14, enabled: false });
      return { ...doc.toObject(), _id: String(doc._id) };
    },

    async getVersions() {
      let doc = await AppVersionModel.findOne();
      if (!doc) {
        doc = await AppVersionModel.create({
          customerAppVersion: { android: "1.0.0", ios: "1.0.0" },
          riderAppVersion: { android: "1.0.0", ios: "1.0.0" },
          restaurantAppVersion: { android: "1.0.0", ios: "1.0.0" },
        });
      }
      return {
        customerAppVersion: doc.customerAppVersion,
        riderAppVersion: doc.riderAppVersion,
        restaurantAppVersion: doc.restaurantAppVersion,
      };
    },

    async notifications() {
      const docs = await NotificationModel.find().sort({ createdAt: -1 }).limit(100);
      return docs.map((n) => ({
        ...n.toObject(),
        _id: String(n._id),
        createdAt: toIso(n.createdAt),
        updatedAt: toIso(n.updatedAt),
      }));
    },

    async notificationsPaginated(
      _parent: unknown,
      args: { page?: number | null; limit?: number | null; search?: string | null },
    ) {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter = args.search?.trim()
        ? {
            $or: [
              { title: { $regex: escapeRegex(args.search.trim()), $options: "i" } },
              { body: { $regex: escapeRegex(args.search.trim()), $options: "i" } },
            ],
          }
        : {};
      const [totalCount, docs] = await Promise.all([
        NotificationModel.countDocuments(filter),
        NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ]);
      return {
        data: docs.map((n) => ({
          ...n.toObject(),
          _id: String(n._id),
          createdAt: toIso(n.createdAt),
          updatedAt: toIso(n.updatedAt),
        })),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    async todayNotificationsByToken(
      _parent: unknown,
      args: { skip?: number | null; limit?: number | null },
    ) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { limit, skip } = parsePagination(args, 20);
      const filter = { createdAt: { $gte: start } };
      const [total, docs] = await Promise.all([
        NotificationModel.countDocuments(filter),
        NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ]);
      return {
        total,
        skip,
        limit,
        hasMore: skip + docs.length < total,
        notifications: docs.map((n) => ({
          ...n.toObject(),
          _id: String(n._id),
          createdAt: toIso(n.createdAt),
          updatedAt: toIso(n.updatedAt),
        })),
      };
    },

    async pastNotificationsByToken(
      _parent: unknown,
      args: { skip?: number | null; limit?: number | null },
    ) {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { limit, skip } = parsePagination(args, 20);
      const filter = { createdAt: { $lt: start } };
      const [total, docs] = await Promise.all([
        NotificationModel.countDocuments(filter),
        NotificationModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ]);
      return {
        total,
        skip,
        limit,
        hasMore: skip + docs.length < total,
        notifications: docs.map((n) => ({
          ...n.toObject(),
          _id: String(n._id),
          createdAt: toIso(n.createdAt),
          updatedAt: toIso(n.updatedAt),
        })),
      };
    },

    async webNotifications(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const docs = await WebNotificationModel.find().sort({ createdAt: -1 }).limit(50);
      return docs.map((w) => ({
        ...w.toObject(),
        _id: String(w._id),
        createdAt: toIso(w.createdAt),
      }));
    },

    async auditLogs(
      _parent: unknown,
      args: { page?: number | null; limit?: number | null },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const { page, limit, skip } = parsePagination(args, 25);
      const [totalCount, docs] = await Promise.all([
        AuditLogModel.countDocuments(),
        AuditLogModel.find().populate("admin").sort({ _id: -1 }).skip(skip).limit(limit),
      ]);
      return {
        auditLogs: docs.map((d) => ({ ...d.toObject(), _id: String(d._id) })),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    async getAllSubscriptionPlans() {
      const docs = await SubscriptionPlanModel.find({ isActive: true }).sort({ amount: 1 });
      return {
        plans: docs.map((p) => ({
          id: String(p._id),
          productId: p.productId,
          productName: p.productName,
          amount: p.amount,
          interval: p.interval,
          intervalCount: p.intervalCount,
          discountPercent: p.discountPercent,
        })),
      };
    },
  },

  Mutation: {
    async createSupportTicket(
      _parent: unknown,
      args: {
        ticketInput: {
          title: string;
          description: string;
          category?: string | null;
          orderId?: string | null;
          otherDetails?: unknown;
        };
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const created = await SupportTicketModel.create({
        title: args.ticketInput.title,
        description: args.ticketInput.description,
        category: args.ticketInput.category || "GENERAL",
        status: "OPEN",
        orderId: args.ticketInput.orderId ?? undefined,
        otherDetails: args.ticketInput.otherDetails,
        user: toObjectId(auth.sub),
        userType: auth.role.toUpperCase(),
      });
      const populated = await SupportTicketModel.findById(created._id).populate("user");
      return mapTicket(populated as unknown as Record<string, unknown>);
    },

    async createMessage(
      _parent: unknown,
      args: { messageInput: { ticket: string; content: string } },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      const senderType = ["admin", "staff"].includes(auth.role) ? "ADMIN" : "USER";
      const created = await TicketMessageModel.create({
        ticket: toObjectId(args.messageInput.ticket),
        content: args.messageInput.content,
        senderType,
        isRead: false,
      });
      await SupportTicketModel.updateOne(
        { _id: args.messageInput.ticket },
        { updatedAt: new Date() },
      );
      return {
        ...created.toObject(),
        _id: String(created._id),
        ticket: String(created.ticket),
        createdAt: toIso(created.createdAt),
        updatedAt: toIso(created.updatedAt),
      };
    },

    async updateSupportTicketStatus(
      _parent: unknown,
      args: { input: { ticketId: string; status: string } },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const updated = await SupportTicketModel.findByIdAndUpdate(
        args.input.ticketId,
        { status: args.input.status },
        { new: true },
      ).populate("user");
      return mapTicket(updated as unknown as Record<string, unknown>);
    },

    async createWithdrawRequest(
      _parent: unknown,
      args: { requestAmount: number; userId?: string | null },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["rider", "store", "vendor", "admin", "staff"]);
      const isRider = auth.role === "rider";
      const targetId =
        args.userId && isValidObjectId(args.userId) ? args.userId : auth.restaurantId || auth.sub;
      const amount = Math.max(1, Number(args.requestAmount));

      if (isRider) {
        const rider = await RiderModel.findById(targetId);
        if (!rider)
          throw new GraphQLError("Rider not found", { extensions: { code: "NOT_FOUND" } });
        if (rider.currentWalletAmount < amount) {
          throw new GraphQLError("Insufficient wallet balance", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
      } else {
        const store = await RestaurantModel.findById(targetId);
        if (!store)
          throw new GraphQLError("Store not found", { extensions: { code: "NOT_FOUND" } });
        if (store.currentWalletAmount < amount) {
          throw new GraphQLError("Insufficient wallet balance", {
            extensions: { code: "BAD_USER_INPUT" },
          });
        }
      }

      const created = await WithdrawRequestModel.create({
        requestId: `WR-${crypto.randomInt(100000, 999999)}`,
        requestAmount: amount,
        requestTime: new Date().toISOString(),
        status: "REQUESTED",
        userType: isRider ? "RIDER" : "STORE",
        rider: isRider ? toObjectId(targetId) : undefined,
        store: !isRider ? toObjectId(targetId) : undefined,
      });
      const populated = await WithdrawRequestModel.findById(created._id)
        .populate("rider")
        .populate("store");
      return mapWithdraw(populated as unknown as Record<string, unknown>);
    },

    async updateWithdrawReqStatus(
      _parent: unknown,
      args: { id: string; status: string },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const reqDoc = await WithdrawRequestModel.findById(args.id);
      if (!reqDoc) {
        return { success: false, message: "Withdraw request not found", data: null };
      }
      const nextStatus = args.status.toUpperCase();
      const prevStatus = reqDoc.status.toUpperCase();
      reqDoc.status = nextStatus;
      await reqDoc.save();

      if (nextStatus === "TRANSFERRED" && prevStatus !== "TRANSFERRED") {
        const cfg = await ensureConfiguration();
        let toBank: Record<string, unknown> = {};
        if (reqDoc.userType === "RIDER" && reqDoc.rider) {
          const rider = await RiderModel.findByIdAndUpdate(
            reqDoc.rider,
            {
              $inc: {
                currentWalletAmount: -reqDoc.requestAmount,
                withdrawnWalletAmount: reqDoc.requestAmount,
              },
            },
            { new: true },
          );
          if (rider?.bussinessDetails) {
            toBank = {
              bankName: rider.bussinessDetails.bankName,
              accountName: rider.bussinessDetails.accountName,
              accountCode: rider.bussinessDetails.accountCode,
              accountNumber: String(rider.bussinessDetails.accountNumber ?? ""),
            };
          }
        } else if (reqDoc.store) {
          const store = await RestaurantModel.findByIdAndUpdate(
            reqDoc.store,
            {
              $inc: {
                currentWalletAmount: -reqDoc.requestAmount,
                withdrawnWalletAmount: reqDoc.requestAmount,
              },
            },
            { new: true },
          );
          if (store?.bussinessDetails) {
            toBank = {
              bankName: store.bussinessDetails.bankName,
              accountName: store.bussinessDetails.accountName,
              accountCode: store.bussinessDetails.accountCode,
              accountNumber: String(store.bussinessDetails.accountNumber ?? ""),
            };
          }
        }

        await TransactionHistoryModel.create({
          transactionId: `TXN-${Date.now()}`,
          userType: reqDoc.userType,
          userId: String(reqDoc.rider ?? reqDoc.store ?? ""),
          rider: reqDoc.rider,
          store: reqDoc.store,
          amountTransferred: reqDoc.requestAmount,
          amountCurrency: cfg.currency || "EGP",
          status: "COMPLETED",
          toBank,
        });
      }

      const populated = await WithdrawRequestModel.findById(reqDoc._id)
        .populate("rider")
        .populate("store");
      return {
        success: true,
        message: "Withdraw status updated",
        data: mapWithdraw(populated as unknown as Record<string, unknown>),
      };
    },

    async createTipping(
      _parent: unknown,
      args: { tippingInput: { tipVariations: number[]; enabled: boolean } },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const doc = await TippingModel.create(args.tippingInput);
      return { ...doc.toObject(), _id: String(doc._id) };
    },

    async editTipping(
      _parent: unknown,
      args: { tippingInput: { _id?: string | null; tipVariations: number[]; enabled: boolean } },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const doc = args.tippingInput._id
        ? await TippingModel.findByIdAndUpdate(args.tippingInput._id, args.tippingInput, {
            new: true,
          })
        : await TippingModel.findOneAndUpdate({}, args.tippingInput, { new: true, upsert: true });
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    async createTaxation(
      _parent: unknown,
      args: { taxationInput: { taxationCharges: number; enabled: boolean } },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const doc = await TaxationModel.create(args.taxationInput);
      return { ...doc.toObject(), _id: String(doc._id) };
    },

    async editTaxation(
      _parent: unknown,
      args: { taxationInput: { _id?: string | null; taxationCharges: number; enabled: boolean } },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const doc = args.taxationInput._id
        ? await TaxationModel.findByIdAndUpdate(args.taxationInput._id, args.taxationInput, {
            new: true,
          })
        : await TaxationModel.findOneAndUpdate({}, args.taxationInput, { new: true, upsert: true });
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    async setVersions(
      _parent: unknown,
      args: {
        customerAppVersion?: { android?: string | null; ios?: string | null } | null;
        riderAppVersion?: { android?: string | null; ios?: string | null } | null;
        restaurantAppVersion?: { android?: string | null; ios?: string | null } | null;
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      let doc = await AppVersionModel.findOne();
      if (!doc) doc = await AppVersionModel.create({});
      if (args.customerAppVersion) {
        doc.customerAppVersion = {
          android: args.customerAppVersion.android ?? doc.customerAppVersion.android,
          ios: args.customerAppVersion.ios ?? doc.customerAppVersion.ios,
        };
      }
      if (args.riderAppVersion) {
        doc.riderAppVersion = {
          android: args.riderAppVersion.android ?? doc.riderAppVersion.android,
          ios: args.riderAppVersion.ios ?? doc.riderAppVersion.ios,
        };
      }
      if (args.restaurantAppVersion) {
        doc.restaurantAppVersion = {
          android: args.restaurantAppVersion.android ?? doc.restaurantAppVersion.android,
          ios: args.restaurantAppVersion.ios ?? doc.restaurantAppVersion.ios,
        };
      }
      await doc.save();
      invalidateConfigurationCache();
      return true;
    },

    async sendNotificationUser(
      _parent: unknown,
      args: {
        notificationTitle?: string | null;
        notificationBody: string;
        recipientType?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx, ["admin", "staff"]);
      const title = args.notificationTitle || "Tayyar";
      const recipientType = args.recipientType || "ALL";
      await NotificationModel.create({
        title,
        body: args.notificationBody,
        recipientType,
        creator: auth.email || auth.sub,
      });

      const tokens: Array<string | undefined | null> = [];
      if (recipientType === "ALL" || recipientType === "CUSTOMERS") {
        const users = await UserModel.find({ notificationToken: { $ne: null } }).select(
          "notificationToken",
        );
        tokens.push(...users.map((u) => u.notificationToken));
      }
      if (recipientType === "ALL" || recipientType === "RIDERS") {
        const riders = await RiderModel.find({ notificationToken: { $ne: null } }).select(
          "notificationToken",
        );
        tokens.push(...riders.map((r) => r.notificationToken));
      }
      if (recipientType === "ALL" || recipientType === "STORES") {
        const stores = await RestaurantModel.find({ notificationToken: { $ne: null } }).select(
          "notificationToken",
        );
        tokens.push(...stores.map((s) => s.notificationToken));
      }
      await sendPushNotifications(tokens, title, args.notificationBody);
      return "Notification sent";
    },

    async markWebNotificationsAsRead(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      await WebNotificationModel.updateMany({ read: false }, { read: true });
      const docs = await WebNotificationModel.find().sort({ createdAt: -1 }).limit(50);
      return docs.map((w) => ({
        ...w.toObject(),
        _id: String(w._id),
        createdAt: toIso(w.createdAt),
      }));
    },

    async saveAmplitudeApiKeyConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_AMPLITUDE_CONFIG", a.configurationInput);
    },
    async saveAppConfigurations(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_APP_CONFIG", a.configurationInput);
    },
    async saveCloudinaryConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_CLOUDINARY_CONFIG", a.configurationInput);
    },
    async saveCurrencyConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_CURRENCY_CONFIG", a.configurationInput);
    },
    async saveDeliveryRateConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_DELIVERY_RATE_CONFIG", a.configurationInput);
    },
    async saveEmailConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_EMAIL_CONFIG", a.configurationInput);
    },
    async saveFirebaseConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_FIREBASE_CONFIG", a.configurationInput);
    },
    async saveFormEmailConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_FORM_EMAIL_CONFIG", a.configurationInput);
    },
    async saveGeneralConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_GENERAL_CONFIG", a.configurationInput);
    },
    async saveGoogleApiKeyConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_GOOGLE_API_KEY_CONFIG", a.configurationInput);
    },
    async saveGoogleClientIDConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_GOOGLE_CLIENT_ID_CONFIG", a.configurationInput);
    },
    async savePaypalConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_PAYPAL_CONFIG", a.configurationInput);
    },
    async saveSendGridConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_SENDGRID_CONFIG", a.configurationInput);
    },
    async saveSentryConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_SENTRY_CONFIG", a.configurationInput);
    },
    async saveStripeConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_STRIPE_CONFIG", a.configurationInput);
    },
    async saveTwilioConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_TWILIO_CONFIG", a.configurationInput);
    },
    async saveVendorTypeToggle(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_VENDOR_TYPE_CONFIG", a.configurationInput);
    },
    async saveVerificationsToggle(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_VERIFICATION_CONFIG", a.configurationInput);
    },
    async saveWebConfiguration(
      _p: unknown,
      a: { configurationInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) {
      return saveConfigSection(ctx, "SAVE_WEB_CONFIG", a.configurationInput);
    },

    async createPriceForProduct(
      _parent: unknown,
      args: {
        input: {
          productName: string;
          amount: number;
          interval: string;
          intervalCount: number;
          discountPercent?: number | null;
        };
      },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      const created = await SubscriptionPlanModel.create({
        productId: `prod_${Date.now()}`,
        productName: args.input.productName,
        amount: args.input.amount,
        interval: args.input.interval,
        intervalCount: args.input.intervalCount,
        discountPercent: args.input.discountPercent ?? 0,
        isActive: true,
      });
      return {
        success: true,
        message: "Subscription plan created",
        price: {
          id: String(created._id),
          productId: created.productId,
          productName: created.productName,
          amount: created.amount,
          interval: created.interval,
          intervalCount: created.intervalCount,
          discountPercent: created.discountPercent,
        },
      };
    },

    async deactivatePrice(
      _parent: unknown,
      args: { input: { priceId: string } },
      ctx: GraphQLContext,
    ) {
      requireAuth(ctx, ["admin", "staff"]);
      await SubscriptionPlanModel.findByIdAndUpdate(args.input.priceId, { isActive: false });
      return { success: true, message: "Plan deactivated" };
    },

    async createSubscription(
      _parent: unknown,
      args: { input: { planId: string } },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      await UserModel.findByIdAndUpdate(auth.sub, {
        stripe_plan_id: args.input.planId,
        subscriptionStatus: "active",
        freeDeliveries: 5,
      });
      return { message: "Subscription activated" };
    },

    async updateSubscription(
      _parent: unknown,
      args: { input: { planId: string } },
      ctx: GraphQLContext,
    ) {
      const auth = requireAuth(ctx);
      await UserModel.findByIdAndUpdate(auth.sub, {
        stripe_plan_id: args.input.planId,
        subscriptionStatus: "active",
      });
      return { message: "Subscription updated" };
    },

    async cancelSubscription(_parent: unknown, _args: unknown, ctx: GraphQLContext) {
      const auth = requireAuth(ctx);
      await UserModel.findByIdAndUpdate(auth.sub, {
        stripe_plan_id: null,
        subscriptionStatus: "cancelled",
      });
      return { message: "Subscription cancelled" };
    },

    async registerLiveActivitySession(
      _parent: unknown,
      args: {
        orderId: string;
        activityId: string;
        platform: string;
        pushToken: string;
        schemaVersion?: number | null;
        language?: string | null;
      },
      ctx: GraphQLContext,
    ) {
      await LiveActivitySessionModel.findOneAndUpdate(
        { orderId: args.orderId, activityId: args.activityId },
        {
          userId: ctx.user?.sub ? toObjectId(ctx.user.sub) : undefined,
          orderId: args.orderId,
          activityId: args.activityId,
          platform: args.platform,
          pushToken: args.pushToken,
          schemaVersion: args.schemaVersion ?? 1,
          language: args.language ?? "ar",
        },
        { upsert: true, new: true },
      );
      return { success: true, message: "Live activity registered" };
    },

    async removeLiveActivitySession(
      _parent: unknown,
      args: { orderId: string; activityId: string },
    ) {
      await LiveActivitySessionModel.deleteOne({
        orderId: args.orderId,
        activityId: args.activityId,
      });
      return { success: true, message: "Live activity removed" };
    },
  },
};
