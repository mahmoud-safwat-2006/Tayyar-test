import { Types } from "mongoose";
import { ConfigurationModel, IConfiguration } from "../../models/Configuration";
import { IOrder } from "../../models/Order";
import { IRestaurant } from "../../models/Restaurant";

export interface PaginationInputArgs {
  page?: number | null;
  limit?: number | null;
  pageSize?: number | null;
  pageNo?: number | null;
  offset?: number | null;
  skip?: number | null;
  rows?: number | null;
  rowsPerPage?: number | null;
  pagination?: {
    page?: number | null;
    limit?: number | null;
    pageSize?: number | null;
    pageNo?: number | null;
    offset?: number | null;
    skip?: number | null;
  } | null;
}

export function parsePagination(args: PaginationInputArgs, defaultLimit = 20) {
  const src = args.pagination ?? args;
  const limit = Math.max(
    1,
    Math.min(
      200,
      Number(src.limit ?? src.pageSize ?? args.rows ?? args.rowsPerPage ?? defaultLimit),
    ),
  );
  const page = Math.max(1, Number(src.page ?? src.pageNo ?? 1));
  const rawOffset = src.offset ?? src.skip;
  const skip =
    rawOffset !== undefined && rawOffset !== null
      ? Math.max(0, Number(rawOffset))
      : (page - 1) * limit;
  const currentPage =
    rawOffset !== undefined && rawOffset !== null ? Math.floor(skip / limit) + 1 : page;
  return { page: currentPage, limit, skip };
}

export function isValidObjectId(id: unknown): id is string {
  return typeof id === "string" && Types.ObjectId.isValid(id);
}

export function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, "-")
      .replace(/^-+|-+$/g, "") || `store-${Date.now()}`
  );
}

export function buildDateRange(params: {
  dateKeyword?: string | null;
  starting_date?: string | null;
  ending_date?: string | null;
  startingDate?: string | null;
  endingDate?: string | null;
  dateFilter?: { starting_date?: string | null; ending_date?: string | null } | null;
}): { start?: Date; end?: Date } {
  const rawStart = params.starting_date ?? params.startingDate ?? params.dateFilter?.starting_date;
  const rawEnd = params.ending_date ?? params.endingDate ?? params.dateFilter?.ending_date;
  if (rawStart || rawEnd) {
    const start = rawStart ? new Date(rawStart) : undefined;
    const end = rawEnd ? new Date(rawEnd) : undefined;
    if (end && !Number.isNaN(end.getTime())) {
      end.setHours(23, 59, 59, 999);
    }
    return {
      start: start && !Number.isNaN(start.getTime()) ? start : undefined,
      end: end && !Number.isNaN(end.getTime()) ? end : undefined,
    };
  }

  const now = new Date();
  const kw = (params.dateKeyword ?? "").toLowerCase();
  if (kw === "today") {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return { start, end: now };
  }
  if (kw === "week" || kw === "7days") {
    return { start: new Date(now.getTime() - 7 * 86400_000), end: now };
  }
  if (kw === "month" || kw === "30days") {
    return { start: new Date(now.getTime() - 30 * 86400_000), end: now };
  }
  if (kw === "year") {
    return { start: new Date(now.getFullYear(), 0, 1), end: now };
  }
  return {};
}

export function toIso(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  return String(value);
}

let cachedConfigSnapshot: Record<string, unknown> | null = null;
let cachedConfigExpiresAt = 0;
let inflightConfigPromise: Promise<Record<string, unknown>> | null = null;

export function invalidateConfigurationCache(): void {
  cachedConfigSnapshot = null;
  cachedConfigExpiresAt = 0;
}

export async function getCachedConfiguration(): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (cachedConfigSnapshot && now < cachedConfigExpiresAt) {
    return cachedConfigSnapshot;
  }
  if (!inflightConfigPromise) {
    inflightConfigPromise = ensureConfiguration()
      .then((doc) => {
        const plain = (typeof doc.toObject === "function" ? doc.toObject() : doc) as Record<
          string,
          unknown
        >;
        cachedConfigSnapshot = plain;
        cachedConfigExpiresAt = Date.now() + 15_000;
        return plain;
      })
      .finally(() => {
        inflightConfigPromise = null;
      });
  }
  return inflightConfigPromise;
}

export async function ensureConfiguration(): Promise<IConfiguration> {
  let config = await ConfigurationModel.findOne();
  if (!config) {
    config = await ConfigurationModel.create({
      currency: "EGP",
      currencySymbol: "ج.م",
      deliveryRate: 15,
      costType: "perKM",
      skipEmailVerification: true,
      skipMobileVerification: true,
      skipWhatsAppOTP: true,
      isMultiVendor: true,
      isPaidVersion: true,
      isAppLaunched: true,
      enableCustomerDemoMode: true,
      testOtp: "123456",
    });
  }
  return config;
}

export function serializeConfiguration(
  doc: IConfiguration | Record<string, unknown>,
  includeSecretsMeta = false,
) {
  const maybeDoc = doc as IConfiguration & { toObject?: () => Record<string, unknown> };
  const obj = (typeof maybeDoc.toObject === "function" ? maybeDoc.toObject() : doc) as Record<
    string,
    unknown
  >;
  const base = {
    ...obj,
    _id: String(obj._id),
    secretKey: undefined,
    clientSecret: undefined,
    password: undefined,
    sendGridApiKey: undefined,
    twilioAuthToken: undefined,
  };
  if (!includeSecretsMeta) return base;
  return {
    ...base,
    hasEmailPasswordConfigured: Boolean(obj.password),
    hasPaypalSecretConfigured: Boolean(obj.clientSecret),
    hasSendGridSecretConfigured: Boolean(obj.sendGridApiKey),
    hasStripeSecretConfigured: Boolean(obj.secretKey),
    hasTwilioSecretConfigured: Boolean(obj.twilioAuthToken),
  };
}

export function serializeRestaurant(doc: IRestaurant | Record<string, unknown> | null) {
  if (!doc) return null;
  const raw =
    typeof (doc as IRestaurant).toObject === "function"
      ? (doc as IRestaurant).toObject()
      : (doc as Record<string, unknown>);
  const id = String(raw._id ?? "");
  const categories = Array.isArray(raw.categories)
    ? raw.categories.map((cat: Record<string, unknown>) => ({
        ...cat,
        _id: String(cat._id ?? ""),
        id: String(cat._id ?? ""),
        createdAt: toIso(cat.createdAt),
        updatedAt: toIso(cat.updatedAt),
        foods: Array.isArray(cat.foods)
          ? cat.foods.map((food: Record<string, unknown>) => ({
              ...food,
              _id: String(food._id ?? ""),
              id: String(food._id ?? ""),
              categoryId: String(cat._id ?? ""),
              createdAt: toIso(food.createdAt),
              updatedAt: toIso(food.updatedAt),
              variations: Array.isArray(food.variations)
                ? food.variations.map((v: Record<string, unknown>) => ({
                    ...v,
                    _id: String(v._id ?? ""),
                    id: String(v._id ?? ""),
                    name: v.title,
                    outofstock: Boolean(v.isOutOfStock),
                    addons: Array.isArray(v.addons) ? v.addons.map(String) : [],
                  }))
                : [],
            }))
          : [],
      }))
    : [];

  const addons = Array.isArray(raw.addons)
    ? raw.addons.map((a: Record<string, unknown>) => ({
        ...a,
        _id: String(a._id ?? ""),
        id: String(a._id ?? ""),
        options: Array.isArray(a.options) ? a.options.map(String) : [],
      }))
    : [];

  const options = Array.isArray(raw.options)
    ? raw.options.map((o: Record<string, unknown>) => ({
        ...o,
        _id: String(o._id ?? ""),
        id: String(o._id ?? ""),
      }))
    : [];

  return {
    ...raw,
    _id: id,
    id,
    passwordHash: undefined,
    categories,
    addons,
    options,
  };
}

export function serializeOrder(doc: IOrder | Record<string, unknown> | null) {
  if (!doc) return null;
  const raw =
    typeof (doc as IOrder).toObject === "function"
      ? (doc as IOrder).toObject()
      : (doc as Record<string, unknown>);
  const id = String(raw._id ?? "");
  const items = Array.isArray(raw.items)
    ? raw.items.map((item: Record<string, unknown>) => {
        const v = (item.variation ?? {}) as Record<string, unknown>;
        const qty = Number(item.quantity ?? 1);
        const unit = Number(
          v.discounted && Number(v.discounted) > 0 ? v.discounted : (v.price ?? 0),
        );
        return {
          ...item,
          _id: String(item._id ?? ""),
          id: String(item._id ?? ""),
          foodTitle: item.title,
          foodImage: item.image ?? v.image ?? "",
          foodQuantity: qty,
          variation: {
            ...v,
            _id: String(v._id ?? ""),
            id: String(v._id ?? ""),
          },
          variationTitle: String(v.title ?? ""),
          variationImage: String(v.image ?? item.image ?? ""),
          variationTotal: Number((unit * qty).toFixed(2)),
          createdAt: toIso(item.createdAt),
          updatedAt: toIso(item.updatedAt),
        };
      })
    : [];

  const itemsSubTotal = items.reduce(
    (acc: number, it: Record<string, unknown>) => acc + Number(it.variationTotal ?? 0),
    0,
  );

  return {
    ...raw,
    _id: id,
    id,
    items,
    itemsSubTotal: Number(itemsSubTotal.toFixed(2)),
    deliverChargesAmount: Number(raw.deliveryCharges ?? 0),
    couponDiscountApplied: Number(raw.couponDiscount ?? 0),
    minimumOrderAmount: 0,
    isBelowMinimumOrder: false,
    isBelowMaximumOrder: true,
    freeDeliveriesRemaining: 0,
    restaurant:
      raw.restaurant && typeof raw.restaurant === "object" && "categories" in raw.restaurant
        ? serializeRestaurant(raw.restaurant as Record<string, unknown>)
        : raw.restaurant,
    completionTime: toIso(raw.completionTime),
    expectedTime: toIso(raw.expectedTime),
    scheduledAt: toIso(raw.scheduledAt),
    acceptedAt: toIso(raw.acceptedAt),
    assignedAt: toIso(raw.assignedAt),
    pickedAt: toIso(raw.pickedAt),
    deliveredAt: toIso(raw.deliveredAt),
    cancelledAt: toIso(raw.cancelledAt),
    createdAt: toIso(raw.createdAt),
    updatedAt: toIso(raw.updatedAt),
  };
}
