import { GraphQLError } from "graphql";
import { Types } from "mongoose";
import { GraphQLContext, requireAuth } from "../../auth/context";
import { hashPassword } from "../../auth/jwt";
import {
  BannerModel,
  BannerRestaurantModel,
  CuisineModel,
  FoodDealModel,
  ShopTypeModel,
  SubCategoryModel,
} from "../../models/CatalogMeta";
import { CouponModel } from "../../models/Configuration";
import { OrderModel } from "../../models/Order";
import { IFoodDoc, IRestaurant, RestaurantModel } from "../../models/Restaurant";
import { UserModel } from "../../models/User";
import { haversineDistanceKm } from "../../services/geo.service";
import { buildUserCartSummary, calculateCheckoutSummary } from "../../services/pricing.service";
import {
  isValidObjectId,
  parsePagination,
  serializeRestaurant,
  slugify,
  toIso,
  toObjectId,
  escapeRegex,
} from "./helpers";

async function getSingleVendorStore(): Promise<IRestaurant | null> {
  let store = await RestaurantModel.findOne({ isSingleVendorDefault: true });
  if (!store) store = await RestaurantModel.findOne({ isActive: true });
  return store;
}

function mapHomeFoodItem(catId: string, food: IFoodDoc, favIds: Set<string>) {
  return {
    id: String(food._id),
    categoryId: catId,
    title: food.title,
    description: food.description ?? "",
    image: food.image ?? "",
    subCategory: food.subCategory ?? "",
    isOutOfStock: food.isOutOfStock,
    isFavourite: favIds.has(String(food._id)),
    variations: food.variations.map((v) => ({
      _id: String(v._id),
      id: String(v._id),
      title: v.title,
      name: v.title,
      price: v.price,
      discounted: v.discounted ?? 0,
      addons: v.addons ?? [],
      isOutOfStock: v.isOutOfStock,
      outofstock: v.isOutOfStock,
      deal: v.deal
        ? {
            id: v.deal._id ? String(v.deal._id) : undefined,
            _id: v.deal._id ? String(v.deal._id) : undefined,
            title: v.deal.title,
            name: v.deal.title,
            discountType: v.deal.discountType,
            type: v.deal.discountType,
            discountValue: v.deal.discountValue,
            value: v.deal.discountValue,
            startDate: toIso(v.deal.startDate),
            endDate: toIso(v.deal.endDate),
            isActive: v.deal.isActive,
          }
        : null,
    })),
  };
}

function formatRestaurantPreview(r: IRestaurant) {
  return {
    _id: String(r._id),
    name: r.name,
    slug: r.slug,
    image: r.image ?? "",
    logo: r.logo ?? "",
    cuisines: r.cuisines ?? [],
    deliveryTime: r.deliveryTime ?? 30,
    minimumOrder: r.minimumOrder ?? 0,
    isActive: r.isActive,
    isAvailable: r.isAvailable,
    location: r.location,
    openingTimes: r.openingTimes ?? [],
    reviewAverage: r.reviewAverage ?? r.rating ?? 4.8,
    shopType: r.shopType ?? "restaurant",
  };
}

export const catalogStoreResolvers = {
  Query: {
    restaurant: async (_: unknown, args: { id?: string; slug?: string }) => {
      const filter: Record<string, unknown> = {};
      if (args.id && isValidObjectId(args.id)) filter._id = args.id;
      else if (args.slug) filter.slug = args.slug;
      else return serializeRestaurant(await getSingleVendorStore());
      const doc = await RestaurantModel.findOne(filter).populate("owner").populate("zone");
      return serializeRestaurant(doc);
    },

    restaurants: async () => {
      const docs = await RestaurantModel.find({ isActive: true })
        .populate("owner")
        .populate("zone")
        .sort({ createdAt: -1 });
      return docs.map((d) => serializeRestaurant(d));
    },

    restaurantsPaginated: async (
      _: unknown,
      args: { page?: number; limit?: number; search?: string },
    ) => {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.search) filter.name = new RegExp(escapeRegex(args.search), "i");
      const [docs, totalCount] = await Promise.all([
        RestaurantModel.find(filter)
          .populate("owner")
          .populate("zone")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        RestaurantModel.countDocuments(filter),
      ]);
      return {
        data: docs.map((d) => serializeRestaurant(d)),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    getClonedRestaurants: async () => {
      const docs = await RestaurantModel.find({ isCloned: true }).sort({ createdAt: -1 });
      return docs.map((d) => serializeRestaurant(d));
    },

    getClonedRestaurantsPaginated: async (
      _: unknown,
      args: { page?: number; limit?: number; search?: string },
    ) => {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = { isCloned: true };
      if (args.search) filter.name = new RegExp(args.search, "i");
      const [docs, totalCount] = await Promise.all([
        RestaurantModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        RestaurantModel.countDocuments(filter),
      ]);
      return {
        data: docs.map((d) => serializeRestaurant(d)),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    restaurantByOwner: async (_: unknown, args: { id?: string }, ctx: GraphQLContext) => {
      const ownerId = args.id ?? ctx.user?.sub;
      if (!ownerId || !isValidObjectId(ownerId)) return null;
      const user = await UserModel.findById(ownerId).populate("restaurants");
      if (!user) return null;
      return {
        ...user.toObject(),
        _id: String(user._id),
        id: String(user._id),
        restaurants: (user.restaurants ?? []).map((r) =>
          serializeRestaurant(r as unknown as Record<string, unknown>),
        ),
      };
    },

    getRestaurantDeliveryZoneInfo: async (_: unknown, args: { id: string }) => {
      const r = await RestaurantModel.findById(args.id);
      if (!r) return null;
      return {
        address: r.address,
        boundType: r.boundType ?? "radius",
        circleBounds: r.circleBounds ?? { radius: 10 },
        deliveryBounds: r.deliveryBounds,
        location: r.location,
        postCode: r.postCode ?? "",
        city: r.city ?? "Mansoura",
      };
    },

    nearByRestaurants: async (
      _: unknown,
      args: { latitude?: number; longitude?: number; shopType?: string },
    ) => {
      const filter: Record<string, unknown> = { isActive: true };
      if (args.shopType && args.shopType !== "all") filter.shopType = args.shopType;
      const stores = await RestaurantModel.find(filter).populate("zone");
      const lat = args.latitude ?? 31.0409;
      const lng = args.longitude ?? 31.3785;
      const sorted = [...stores].sort((a, b) => {
        const da = haversineDistanceKm(
          lat,
          lng,
          a.location.coordinates[1],
          a.location.coordinates[0],
        );
        const db = haversineDistanceKm(
          lat,
          lng,
          b.location.coordinates[1],
          b.location.coordinates[0],
        );
        return da - db;
      });
      return sorted.map((d) => serializeRestaurant(d));
    },

    nearByRestaurantsPreview: async (
      _: unknown,
      args: {
        latitude?: number;
        longitude?: number;
        shopType?: string;
        page?: number;
        limit?: number;
      },
    ) => {
      const { limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = { isActive: true };
      if (args.shopType && args.shopType !== "all") filter.shopType = args.shopType;
      const stores = await RestaurantModel.find(filter).skip(skip).limit(limit);
      return { restaurants: stores.map(formatRestaurantPreview) };
    },

    mostOrderedRestaurants: async () => {
      const stores = await RestaurantModel.find({ isActive: true }).sort({ orderId: -1 }).limit(15);
      return stores.map((d) => serializeRestaurant(d));
    },

    mostOrderedRestaurantsPreview: async (
      _: unknown,
      args: { shopType?: string; page?: number; limit?: number },
    ) => {
      const { limit, skip } = parsePagination(args, 15);
      const filter: Record<string, unknown> = { isActive: true };
      if (args.shopType && args.shopType !== "all") filter.shopType = args.shopType;
      const stores = await RestaurantModel.find(filter)
        .sort({ orderId: -1 })
        .skip(skip)
        .limit(limit);
      return stores.map(formatRestaurantPreview);
    },

    recentOrderRestaurants: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (!ctx.user?.sub) return [];
      const orders = await OrderModel.find({ user: ctx.user.sub })
        .sort({ createdAt: -1 })
        .limit(10);
      const restIds = [...new Set(orders.map((o) => String(o.restaurant)))];
      const stores = await RestaurantModel.find({ _id: { $in: restIds }, isActive: true });
      return stores.map((d) => serializeRestaurant(d));
    },

    recentOrderRestaurantsPreview: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (!ctx.user?.sub) return [];
      const orders = await OrderModel.find({ user: ctx.user.sub })
        .sort({ createdAt: -1 })
        .limit(10);
      const restIds = [...new Set(orders.map((o) => String(o.restaurant)))];
      const stores = await RestaurantModel.find({ _id: { $in: restIds }, isActive: true });
      return stores.map(formatRestaurantPreview);
    },

    topRatedVendors: async () => {
      const stores = await RestaurantModel.find({ isActive: true })
        .sort({ reviewAverage: -1, rating: -1 })
        .limit(15);
      return stores.map((d) => serializeRestaurant(d));
    },

    topRatedVendorsPreview: async () => {
      const stores = await RestaurantModel.find({ isActive: true })
        .sort({ reviewAverage: -1, rating: -1 })
        .limit(15);
      return stores.map(formatRestaurantPreview);
    },

    userFavourite: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      if (!ctx.user?.sub) return [];
      const user = await UserModel.findById(ctx.user.sub);
      if (!user || !user.favourite.length) return [];
      const validIds = user.favourite.filter(isValidObjectId);
      const stores = await RestaurantModel.find({ _id: { $in: validIds } });
      return stores.map((d) => serializeRestaurant(d));
    },

    commissionRate: async (
      _: unknown,
      args: { page?: number; limit?: number; search?: string; sortBy?: string; sortOrder?: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.search) filter.name = new RegExp(args.search, "i");
      const sortMap: Record<string, string> = {
        NAME: "name",
        COMMISSION_RATE: "commissionRate",
        name: "name",
        commissionRate: "commissionRate",
        createdAt: "createdAt",
      };
      const sortField = (args.sortBy && sortMap[args.sortBy]) || "createdAt";
      const sortDir = args.sortOrder?.toUpperCase() === "ASC" ? 1 : -1;
      const [rows, totalCount] = await Promise.all([
        RestaurantModel.find(filter)
          .sort({ [sortField]: sortDir })
          .skip(skip)
          .limit(limit),
        RestaurantModel.countDocuments(filter),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      return {
        restaurant: rows.map((d) => serializeRestaurant(d)),
        totalCount,
        currentPage: page,
        totalPages,
        nextPage: page < totalPages ? page + 1 : null,
        prevPage: page > 1 ? page - 1 : null,
      };
    },

    restaurantAddonsPaginated: async (
      _: unknown,
      args: { restaurantId: string; page?: number; limit?: number; search?: string },
    ) => {
      const r = await RestaurantModel.findById(args.restaurantId);
      const { page, limit, skip } = parsePagination(args, 20);
      const list = (r?.addons ?? []).filter((a) =>
        args.search ? a.title.toLowerCase().includes(args.search.toLowerCase()) : true,
      );
      return {
        data: list.slice(skip, skip + limit).map((a) => ({
          _id: String(a._id),
          id: String(a._id),
          title: a.title,
          description: a.description,
          quantityMinimum: a.quantityMinimum,
          quantityMaximum: a.quantityMaximum,
          options: a.options ?? [],
        })),
        totalCount: list.length,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(list.length / limit)),
      };
    },

    restaurantCategoriesPaginated: async (
      _: unknown,
      args: { restaurantId: string; page?: number; limit?: number; search?: string },
    ) => {
      const r = await RestaurantModel.findById(args.restaurantId);
      const { page, limit, skip } = parsePagination(args, 20);
      const list = (r?.categories ?? []).filter((c) =>
        args.search ? c.title.toLowerCase().includes(args.search.toLowerCase()) : true,
      );
      const serialized = serializeRestaurant(r);
      const cats = (serialized?.categories ?? []) as Array<Record<string, unknown>>;
      const filtered = args.search
        ? cats.filter((c) => String(c.title).toLowerCase().includes(args.search!.toLowerCase()))
        : cats;
      return {
        data: filtered.slice(skip, skip + limit),
        totalCount: list.length,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(list.length / limit)),
      };
    },

    restaurantOptionsPaginated: async (
      _: unknown,
      args: { restaurantId: string; page?: number; limit?: number; search?: string },
    ) => {
      const r = await RestaurantModel.findById(args.restaurantId);
      const { page, limit, skip } = parsePagination(args, 20);
      const list = (r?.options ?? []).filter((o) =>
        args.search ? o.title.toLowerCase().includes(args.search.toLowerCase()) : true,
      );
      return {
        data: list.slice(skip, skip + limit).map((o) => ({
          _id: String(o._id),
          id: String(o._id),
          title: o.title,
          description: o.description,
          price: o.price,
          isOutOfStock: o.isOutOfStock,
        })),
        totalCount: list.length,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(list.length / limit)),
      };
    },

    restaurantCoupons: async (_: unknown, args: { restaurantId: string }) => {
      const rows = await CouponModel.find({ restaurant: args.restaurantId }).sort({
        createdAt: -1,
      });
      return rows.map((c) => ({
        ...c.toObject(),
        _id: String(c._id),
        startDate: toIso(c.startDate),
        endDate: toIso(c.endDate),
      }));
    },

    restaurantCouponsPaginated: async (
      _: unknown,
      args: {
        restaurantId: string;
        page?: number;
        limit?: number;
        search?: string;
        enabled?: boolean;
      },
    ) => {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = { restaurant: args.restaurantId };
      if (typeof args.enabled === "boolean") filter.enabled = args.enabled;
      if (args.search) filter.title = new RegExp(args.search, "i");
      const [rows, totalCount] = await Promise.all([
        CouponModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        CouponModel.countDocuments(filter),
      ]);
      return {
        data: rows.map((c) => ({
          ...c.toObject(),
          _id: String(c._id),
          startDate: toIso(c.startDate),
          endDate: toIso(c.endDate),
        })),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    coupons: async () => {
      const rows = await CouponModel.find({ restaurant: null }).sort({ createdAt: -1 });
      return rows.map((c) => ({
        ...c.toObject(),
        _id: String(c._id),
        startDate: toIso(c.startDate),
        endDate: toIso(c.endDate),
      }));
    },

    couponsPaginated: async (
      _: unknown,
      args: { page?: number; limit?: number; search?: string; enabled?: boolean },
    ) => {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = { restaurant: null };
      if (typeof args.enabled === "boolean") filter.enabled = args.enabled;
      if (args.search) filter.title = new RegExp(args.search, "i");
      const [rows, totalCount] = await Promise.all([
        CouponModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        CouponModel.countDocuments(filter),
      ]);
      return {
        data: rows.map((c) => ({
          ...c.toObject(),
          _id: String(c._id),
          startDate: toIso(c.startDate),
          endDate: toIso(c.endDate),
        })),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    couponsbyRestaurant: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      const rows = await CouponModel.find({ restaurant: auth.restaurantId ?? auth.sub });
      return rows.map((c) => ({
        ...c.toObject(),
        _id: String(c._id),
        startDate: toIso(c.startDate),
        endDate: toIso(c.endDate),
      }));
    },

    cuisines: async () => {
      const rows = await CuisineModel.find().sort({ name: 1 });
      return rows.map((c) => ({ ...c.toObject(), _id: String(c._id) }));
    },

    attachedCuisines: async () => {
      const rows = await CuisineModel.find().sort({ name: 1 });
      return rows.map((c) => ({ ...c.toObject(), _id: String(c._id) }));
    },

    nearByRestaurantsCuisines: async (_: unknown, args: { shopType?: string }) => {
      const filter: Record<string, unknown> = {};
      if (args.shopType && args.shopType !== "all") filter.shopType = args.shopType;
      const rows = await CuisineModel.find(filter).sort({ name: 1 });
      return rows.map((c) => ({ ...c.toObject(), _id: String(c._id) }));
    },

    cuisinesPaginated: async (
      _: unknown,
      args: { page?: number; limit?: number; search?: string; shopType?: string },
    ) => {
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (args.shopType) filter.shopType = args.shopType;
      if (args.search) filter.name = new RegExp(args.search, "i");
      const [rows, totalCount] = await Promise.all([
        CuisineModel.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
        CuisineModel.countDocuments(filter),
      ]);
      return {
        data: rows.map((c) => ({ ...c.toObject(), _id: String(c._id) })),
        totalCount,
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      };
    },

    fetchAllShopTypes: async () => {
      const rows = await ShopTypeModel.find({ isActive: true }).sort({ name: 1 });
      return { data: rows.map((s) => ({ ...s.toObject(), _id: String(s._id) })) };
    },

    fetchShopTypes: async (
      _: unknown,
      args: {
        filter?: { isActive?: boolean; search?: string };
        pagination?: Record<string, unknown>;
      },
    ) => {
      const { page, limit, skip } = parsePagination({ pagination: args.pagination as never }, 20);
      const filter: Record<string, unknown> = {};
      if (typeof args.filter?.isActive === "boolean") filter.isActive = args.filter.isActive;
      if (args.filter?.search) filter.name = new RegExp(args.filter.search, "i");
      const [rows, total] = await Promise.all([
        ShopTypeModel.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
        ShopTypeModel.countDocuments(filter),
      ]);
      const totalPages = Math.max(1, Math.ceil(total / limit));
      return {
        data: rows.map((s) => ({ ...s.toObject(), _id: String(s._id) })),
        total,
        page,
        pageSize: limit,
        totalPages,
        hasNextPage: page < totalPages ? page + 1 : 0,
        hasPrevPage: page > 1 ? page - 1 : 0,
      };
    },

    fetchShopTypeByUnique: async (
      _: unknown,
      args: { dto?: { _id?: string; name?: string; slug?: string } },
    ) => {
      const dto = args.dto ?? {};
      const filter: Record<string, unknown> = {};
      if (dto._id) filter._id = dto._id;
      else if (dto.slug) filter.slug = dto.slug;
      else if (dto.name) filter.name = dto.name;
      const doc = await ShopTypeModel.findOne(filter);
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    banners: async () => {
      const rows = await BannerModel.find().sort({ createdAt: -1 });
      return rows.map((b) => ({ ...b.toObject(), _id: String(b._id) }));
    },

    singleVendorBanners: async (_: unknown, args: { page?: number; limit?: number }) => {
      const { limit, skip } = parsePagination(args, 10);
      const rows = await BannerModel.find().skip(skip).limit(limit);
      return rows.map((b) => ({ ...b.toObject(), _id: String(b._id) }));
    },

    bannerRestaurant: async (_: unknown, args: { banner: string; restaurantId: string }) => {
      const doc = await BannerRestaurantModel.findOne({
        _id: args.banner,
        restaurant: args.restaurantId,
      });
      return doc
        ? { ...doc.toObject(), _id: String(doc._id), restaurant: String(doc.restaurant) }
        : null;
    },

    bannerRestaurants: async (_: unknown, args: { restaurantId?: string }) => {
      const filter = args.restaurantId ? { restaurant: args.restaurantId } : {};
      const rows = await BannerRestaurantModel.find(filter);
      return rows.map((b) => ({
        ...b.toObject(),
        _id: String(b._id),
        restaurant: String(b.restaurant),
      }));
    },

    subCategories: async () => {
      const rows = await SubCategoryModel.find();
      return rows.map((s) => ({ ...s.toObject(), _id: String(s._id) }));
    },

    subCategoriesByParentId: async (_: unknown, args: { parentCategoryId: string }) => {
      const rows = await SubCategoryModel.find({ parentCategoryId: args.parentCategoryId });
      return rows.map((s) => ({ ...s.toObject(), _id: String(s._id) }));
    },

    subCategory: async (_: unknown, args: { _id?: string }) => {
      if (!args._id || !isValidObjectId(args._id)) return null;
      const doc = await SubCategoryModel.findById(args._id);
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    fetchCategoryDetailsByStoreId: async (_: unknown, args: { storeId: string }) => {
      const store = await RestaurantModel.findById(args.storeId);
      if (!store) return [];
      const subCats = await SubCategoryModel.find();
      return store.categories.map((cat) => ({
        id: String(cat._id),
        label: cat.title,
        url: `#cat-${String(cat._id)}`,
        items: subCats
          .filter((sc) => sc.parentCategoryId === String(cat._id))
          .map((sc) => ({ id: String(sc._id), label: sc.title, url: `#sub-${String(sc._id)}` })),
      }));
    },

    fetchCategoryDetailsByStoreIdForMobile: async (_: unknown, args: { storeId: string }) => {
      const store = await RestaurantModel.findById(args.storeId);
      if (!store) return [];
      return store.categories.map((cat) => ({
        id: String(cat._id),
        label: cat.title,
        url: `#cat-${String(cat._id)}`,
        items: cat.foods.map((f) => ({
          id: String(f._id),
          label: f.title,
          url: `#food-${String(f._id)}`,
        })),
      }));
    },

    popularFoodItems: async (_: unknown, args: { restaurantId: string }) => {
      const store = await RestaurantModel.findById(args.restaurantId);
      if (!store) return [];
      const serialized = serializeRestaurant(store);
      const cats = (serialized?.categories ?? []) as Array<{ foods: unknown[] }>;
      return cats.flatMap((c) => c.foods).slice(0, 12);
    },

    popularItems: async (_: unknown, args: { restaurantId: string }) => {
      const store = await RestaurantModel.findById(args.restaurantId);
      if (!store) return [];
      return store.categories
        .flatMap((c) => c.foods)
        .slice(0, 10)
        .map((f, i) => ({ id: String(f._id), count: 20 - i }));
    },

    relatedItems: async (_: unknown, args: { itemId: string; restaurantId: string }) => {
      const store = await RestaurantModel.findById(args.restaurantId);
      if (!store) return [];
      return store.categories
        .flatMap((c) => c.foods)
        .filter((f) => String(f._id) !== args.itemId)
        .slice(0, 6)
        .map((f) => String(f._id));
    },

    getAllfoods: async (_: unknown, args: { restaurantId: string }) => {
      const store = await RestaurantModel.findById(args.restaurantId);
      if (!store) return [];
      const serialized = serializeRestaurant(store);
      const cats = (serialized?.categories ?? []) as Array<{ foods: unknown[] }>;
      return cats.flatMap((c) => c.foods);
    },

    getAllfoodsPaginated: async (
      _: unknown,
      args: { restaurantId: string; page?: number; limit?: number; search?: string },
    ) => {
      const store = await RestaurantModel.findById(args.restaurantId);
      const { page, limit, skip } = parsePagination(args, 20);
      if (!store) return { foods: [], page, limit, totalFoods: 0, hasnext: false, hasprev: false };
      const rows = store.categories.flatMap((cat) =>
        cat.foods
          .filter((f) =>
            args.search ? f.title.toLowerCase().includes(args.search.toLowerCase()) : true,
          )
          .map((f) => ({
            category: { id: String(cat._id), title: cat.title },
            food: {
              id: String(f._id),
              title: f.title,
              description: f.description,
              image: f.image,
              ingredients: f.ingredients,
              usage: f.usage,
              nutritionDetail: f.nutritionDetail,
              nutritions: f.nutritions ?? [],
              UOM: f.UOM,
              inventory: f.inventory,
              orderQuantity: f.orderQuantity,
              subCategory: f.subCategory,
              isActive: f.isActive,
              isOutOfStock: f.isOutOfStock,
              variations: f.variations.map((v) => ({
                id: String(v._id),
                title: v.title,
                price: v.price,
                outofstock: v.isOutOfStock,
                addons: [],
                deal: v.deal ?? null,
              })),
            },
          })),
      );
      const paged = rows.slice(skip, skip + limit);
      return {
        foods: paged,
        page,
        limit,
        totalFoods: rows.length,
        hasnext: skip + limit < rows.length,
        hasprev: page > 1,
      };
    },

    singleVendorDiscovery: async (
      _: unknown,
      args: { previewLimit?: number; dealLimit?: number },
      ctx: GraphQLContext,
    ) => {
      const [store, banners, user] = await Promise.all([
        getSingleVendorStore(),
        BannerModel.find().limit(10),
        ctx.user?.sub ? UserModel.findById(ctx.user.sub) : Promise.resolve(null),
      ]);
      const favIds = new Set(user?.favouriteFoods ?? []);
      const previewLimit = args.previewLimit ?? 8;
      const dealLimit = args.dealLimit ?? 8;

      const categories = (store?.categories ?? []).map((cat) => ({
        id: String(cat._id),
        name: cat.title,
        icon: cat.icon ?? "",
        image: cat.image ?? "",
        description: cat.description ?? "",
        itemCount: cat.foods.length,
        viewType: cat.viewType ?? "grid",
        items: cat.foods
          .slice(0, previewLimit)
          .map((f) => mapHomeFoodItem(String(cat._id), f, favIds)),
        pagination: {
          totalCount: cat.foods.length,
          hasMore: cat.foods.length > previewLimit,
        },
      }));

      const allItems = (store?.categories ?? []).flatMap((cat) =>
        cat.foods
          .filter((f) =>
            f.variations.some((v) => (v.discounted && v.discounted > 0) || v.deal?.isActive),
          )
          .map((f) => mapHomeFoodItem(String(cat._id), f, favIds)),
      );
      const fallbackItems = (store?.categories ?? [])
        .flatMap((cat) => cat.foods.map((f) => mapHomeFoodItem(String(cat._id), f, favIds)))
        .slice(0, dealLimit);
      const dealItems = allItems.length ? allItems.slice(0, dealLimit) : fallbackItems;

      const makeBundle = () => ({
        items: dealItems,
        totalCount: dealItems.length,
        hasMore: false,
      });

      return {
        banners: banners.map((b) => ({ ...b.toObject(), _id: String(b._id) })),
        catalogVersion: store?.updatedAt?.toISOString() ?? new Date().toISOString(),
        categories,
        deals: {
          limitedTime: makeBundle(),
          weekly: makeBundle(),
          newOffers: makeBundle(),
        },
      };
    },

    singleVendorDeals: async (_: unknown, args: { skip?: number; limit?: number }) => {
      const store = await getSingleVendorStore();
      const skip = args.skip ?? 0;
      const limit = args.limit ?? 20;
      const items = (store?.categories ?? []).flatMap((cat) =>
        cat.foods
          .filter((f) =>
            f.variations.some((v) => (v.discounted && v.discounted > 0) || v.deal?.isActive),
          )
          .map((f) => mapHomeFoodItem(String(cat._id), f, new Set())),
      );
      return {
        items: items.slice(skip, skip + limit),
        totalCount: items.length,
        hasMore: skip + limit < items.length,
      };
    },

    getAllCategoriesWithSubCategoriesDataSeeAllSingleVendor: async (
      _: unknown,
      __: unknown,
      ctx: GraphQLContext,
    ) => {
      const [store, subCats, user] = await Promise.all([
        getSingleVendorStore(),
        SubCategoryModel.find(),
        ctx.user?.sub ? UserModel.findById(ctx.user.sub) : Promise.resolve(null),
      ]);
      const favIds = new Set(user?.favouriteFoods ?? []);
      return (store?.categories ?? []).map((cat) => {
        const catId = String(cat._id);
        const matchingSubs = subCats.filter((sc) => sc.parentCategoryId === catId);
        return {
          categoryId: catId,
          categoryName: cat.title,
          items: cat.foods.map((f) => mapHomeFoodItem(catId, f, favIds)),
          subCategories: matchingSubs.map((sc) => ({
            subCategoryId: String(sc._id),
            subCategoryName: sc.title,
            items: cat.foods
              .filter((f) => f.subCategory === String(sc._id))
              .map((f) => mapHomeFoodItem(catId, f, favIds)),
          })),
        };
      });
    },

    getAllCategoriesWithSubCategoriesOnlySeeAllSingleVendor: async () => {
      const [store, subCats] = await Promise.all([getSingleVendorStore(), SubCategoryModel.find()]);
      return (store?.categories ?? []).map((cat) => {
        const catId = String(cat._id);
        return {
          categoryId: catId,
          categoryName: cat.title,
          items: [],
          subCategories: subCats
            .filter((sc) => sc.parentCategoryId === catId)
            .map((sc) => ({ subCategoryId: String(sc._id), subCategoryName: sc.title, items: [] })),
        };
      });
    },

    getRestaurantCategoriesSingleVendor: async () => {
      const store = await getSingleVendorStore();
      return (store?.categories ?? []).map((cat) => ({
        id: String(cat._id),
        name: cat.title,
        icon: cat.icon ?? "",
        image: cat.image ?? "",
        description: cat.description ?? "",
        itemCount: cat.foods.length,
        viewType: cat.viewType ?? "grid",
        items: cat.foods.slice(0, 6).map((f) => mapHomeFoodItem(String(cat._id), f, new Set())),
        pagination: { totalCount: cat.foods.length, hasMore: cat.foods.length > 6 },
      }));
    },

    getCategoryItemsSingleVendor: async (
      _: unknown,
      args: { categoryId: string; skip?: number; limit?: number; search?: string },
      ctx: GraphQLContext,
    ) => {
      const [store, user] = await Promise.all([
        getSingleVendorStore(),
        ctx.user?.sub ? UserModel.findById(ctx.user.sub) : Promise.resolve(null),
      ]);
      const favIds = new Set(user?.favouriteFoods ?? []);
      const cat = store?.categories.find((c) => String(c._id) === args.categoryId);
      if (!cat) {
        return {
          categoryId: args.categoryId,
          categoryName: "",
          items: [],
          pagination: { totalCount: 0, hasMore: false },
        };
      }
      const skip = args.skip ?? 0;
      const limit = args.limit ?? 20;
      const filtered = args.search
        ? cat.foods.filter((f) => f.title.toLowerCase().includes(args.search!.toLowerCase()))
        : cat.foods;
      return {
        categoryId: String(cat._id),
        categoryName: cat.title,
        items: filtered
          .slice(skip, skip + limit)
          .map((f) => mapHomeFoodItem(String(cat._id), f, favIds)),
        pagination: { totalCount: filtered.length, hasMore: skip + limit < filtered.length },
      };
    },

    getCategoryProducts: async (
      _: unknown,
      args: {
        categoryId: string;
        pagination?: Record<string, unknown>;
        offset?: number;
        limit?: number;
      },
    ) => {
      const store = await getSingleVendorStore();
      const { limit, skip } = parsePagination(
        { pagination: args.pagination as never, offset: args.offset, limit: args.limit },
        20,
      );
      const cat = store?.categories.find((c) => String(c._id) === args.categoryId);
      const list = cat ? cat.foods.map((f) => mapHomeFoodItem(String(cat._id), f, new Set())) : [];
      return {
        items: list.slice(skip, skip + limit),
        totalCount: list.length,
        hasMore: skip + limit < list.length,
      };
    },

    getFoodDetails: async (
      _: unknown,
      args: { foodId: string; categoryId?: string },
      ctx: GraphQLContext,
    ) => {
      const stores = await RestaurantModel.find();
      let foundStore: IRestaurant | null = null;
      let foundCatId = args.categoryId ?? "";
      let foundFood: IFoodDoc | null = null;

      for (const s of stores) {
        for (const cat of s.categories) {
          const f = cat.foods.find((x) => String(x._id) === args.foodId);
          if (f) {
            foundStore = s;
            foundCatId = String(cat._id);
            foundFood = f;
            break;
          }
        }
        if (foundFood) break;
      }
      if (!foundFood || !foundStore) return null;

      const user = ctx.user?.sub ? await UserModel.findById(ctx.user.sub) : null;
      const cartItems = (user?.cart?.items ?? []).filter(
        (i) => i.foodId === String(foundFood!._id),
      );
      const cartQuantity = cartItems.reduce((acc, i) => acc + i.quantity, 0);

      const addonMap = new Map(foundStore.addons.map((a) => [String(a._id), a]));
      const optionMap = new Map(foundStore.options.map((o) => [String(o._id), o]));

      return {
        id: String(foundFood._id),
        title: foundFood.title,
        description: foundFood.description ?? "",
        image: foundFood.image ?? "",
        isPopular: Boolean(foundFood.isPopular),
        isOutOfStock: foundFood.isOutOfStock,
        cartQuantity,
        usage: foundFood.usage ?? "",
        ingredients: foundFood.ingredients ?? "",
        nutritionDetail: foundFood.nutritionDetail ?? "",
        categoryId: foundCatId,
        selectedAddonsId: [],
        selectedVariationsIds: cartItems.map((i) => i.variationId),
        nutritions: foundFood.nutritions ?? [],
        variations: foundFood.variations.map((v) => {
          const vCartQty = cartItems
            .filter((i) => i.variationId === String(v._id))
            .reduce((s, i) => s + i.quantity, 0);
          return {
            id: String(v._id),
            title: v.title,
            price: v.price,
            isOutOfStock: v.isOutOfStock,
            cartQuantity: vCartQty,
            isSelected: vCartQty > 0,
            actualUnitPrice: v.price,
            discountedUnitPrice: v.discounted && v.discounted > 0 ? v.discounted : v.price,
            deal: v.deal ?? null,
            addons: (v.addons ?? [])
              .map((aid) => addonMap.get(String(aid)))
              .filter(Boolean)
              .map((addon) => ({
                id: String(addon!._id),
                title: addon!.title,
                description: addon!.description ?? "",
                quantityMinimum: addon!.quantityMinimum ?? 0,
                quantityMaximum: addon!.quantityMaximum ?? 1,
                isSelected: false,
                options: (addon!.options ?? [])
                  .map((oid) => optionMap.get(String(oid)))
                  .filter(Boolean)
                  .map((opt) => ({
                    id: String(opt!._id),
                    title: opt!.title,
                    description: opt!.description ?? "",
                    price: opt!.price,
                    isSelected: false,
                  })),
              })),
          };
        }),
      };
    },

    getSimilarFoods: async (
      _: unknown,
      args: { foodId: string; skip?: number; limit?: number },
    ) => {
      const store = await getSingleVendorStore();
      const all = (store?.categories ?? []).flatMap((c) =>
        c.foods
          .filter((f) => String(f._id) !== args.foodId)
          .map((f) => mapHomeFoodItem(String(c._id), f, new Set())),
      );
      const skip = args.skip ?? 0;
      const limit = args.limit ?? 8;
      return {
        items: all.slice(skip, skip + limit),
        pagination: { totalCount: all.length, hasMore: skip + limit < all.length },
      };
    },

    getRecommendedFoods: async (
      _: unknown,
      args: { foodId: string; skip?: number; limit?: number },
    ) => {
      const store = await getSingleVendorStore();
      const all = (store?.categories ?? []).flatMap((c) =>
        c.foods
          .filter((f) => String(f._id) !== args.foodId)
          .map((f) => mapHomeFoodItem(String(c._id), f, new Set())),
      );
      const skip = args.skip ?? 0;
      const limit = args.limit ?? 8;
      return {
        items: all.slice(skip, skip + limit),
        pagination: { totalCount: all.length, hasMore: skip + limit < all.length },
      };
    },

    getLimitedTimeFoodsDeals: async () => {
      const store = await getSingleVendorStore();
      const items = (store?.categories ?? [])
        .flatMap((c) => c.foods.map((f) => mapHomeFoodItem(String(c._id), f, new Set())))
        .slice(0, 8);
      return { items, totalCount: items.length, hasMore: false };
    },

    getWeeklyFoodsDeals: async () => {
      const store = await getSingleVendorStore();
      const items = (store?.categories ?? [])
        .flatMap((c) => c.foods.map((f) => mapHomeFoodItem(String(c._id), f, new Set())))
        .slice(0, 8);
      return { items, totalCount: items.length, hasMore: false };
    },

    getNewOffersFoodsDeals: async () => {
      const store = await getSingleVendorStore();
      const items = (store?.categories ?? [])
        .flatMap((c) => c.foods.map((f) => mapHomeFoodItem(String(c._id), f, new Set())))
        .slice(0, 8);
      return { items, totalCount: items.length, hasMore: false };
    },

    getFavoriteFoodsStatus: async (_: unknown, args: { foodId?: string }, ctx: GraphQLContext) => {
      if (!ctx.user?.sub || !args.foodId)
        return { success: true, message: "OK", isFavorite: false };
      const user = await UserModel.findById(ctx.user.sub);
      return {
        success: true,
        message: "OK",
        isFavorite: Boolean(user?.favouriteFoods.includes(args.foodId)),
      };
    },

    getFavoriteFoodsSingleVendor: async (
      _: unknown,
      args: { limit?: number; skip?: number },
      ctx: GraphQLContext,
    ) => {
      if (!ctx.user?.sub) return { success: true, message: "OK", data: [] };
      const [user, store] = await Promise.all([
        UserModel.findById(ctx.user.sub),
        getSingleVendorStore(),
      ]);
      const favSet = new Set(user?.favouriteFoods ?? []);
      const foods = (store?.categories ?? [])
        .flatMap((c) =>
          c.foods
            .filter((f) => favSet.has(String(f._id)))
            .map((f) => mapHomeFoodItem(String(c._id), f, favSet)),
        )
        .map((f) => ({ ...f, _id: f.id, isActive: true, createdAt: null, updatedAt: null }));
      const skip = args.skip ?? 0;
      const limit = args.limit ?? 20;
      return { success: true, message: "OK", data: foods.slice(skip, skip + limit) };
    },

    searchFood: async (_: unknown, args: { search?: string }) => {
      const stores = await RestaurantModel.find({ isActive: true });
      const q = (args.search ?? "").toLowerCase();
      const results: unknown[] = [];
      for (const s of stores) {
        const ser = serializeRestaurant(s);
        const cats = (ser?.categories ?? []) as Array<{ foods: Array<{ title: string }> }>;
        for (const cat of cats) {
          for (const f of cat.foods) {
            if (!q || f.title.toLowerCase().includes(q)) results.push(f);
          }
        }
      }
      return results.slice(0, 40);
    },

    searchSingleVendorFoods: async (
      _: unknown,
      args: { search: string; skip?: number; limit?: number },
    ) => {
      const store = await getSingleVendorStore();
      const q = args.search.toLowerCase();
      const matched = (store?.categories ?? []).flatMap((c) =>
        c.foods
          .filter(
            (f) =>
              f.title.toLowerCase().includes(q) || (f.description ?? "").toLowerCase().includes(q),
          )
          .map((f) => mapHomeFoodItem(String(c._id), f, new Set())),
      );
      const skip = args.skip ?? 0;
      const limit = args.limit ?? 20;
      return {
        items: matched.slice(skip, skip + limit),
        totalCount: matched.length,
        hasMore: skip + limit < matched.length,
      };
    },

    getAllFoodDealsAdmin: async (
      _: unknown,
      args: {
        page: number;
        limit: number;
        isActive?: boolean;
        search?: string;
        restaurantId: string;
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const { page, limit, skip } = parsePagination(args, 20);
      const filter: Record<string, unknown> = {};
      if (isValidObjectId(args.restaurantId)) filter.restaurant = args.restaurantId;
      if (typeof args.isActive === "boolean") filter.isActive = args.isActive;
      if (args.search) filter.title = new RegExp(args.search, "i");
      const [deals, total] = await Promise.all([
        FoodDealModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        FoodDealModel.countDocuments(filter),
      ]);
      return {
        deals: deals.map((d) => ({
          ...d.toObject(),
          id: String(d._id),
          restaurant: String(d.restaurant),
          startDate: toIso(d.startDate),
          endDate: toIso(d.endDate),
          createdAt: toIso(d.createdAt),
          updatedAt: toIso(d.updatedAt),
        })),
        page,
        limit,
        total,
      };
    },

    getRestaurantSchedule: async (_: unknown, args: { restaurantId: string }) => {
      const store = await RestaurantModel.findById(args.restaurantId);
      return store?.openingTimes ?? [];
    },

    getScheduleByDay: async () => {
      const store = await getSingleVendorStore();
      const days = ["SAT", "SUN", "MON", "TUE", "WED", "THU", "FRI"];
      return days.map((d, i) => ({
        date: new Date(Date.now() + i * 86400_000).toISOString().slice(0, 10),
        day: d,
        dayId: d,
        timings: [
          {
            id: `${d}-1`,
            times: store?.openingTimes?.find((o) => o.day.toUpperCase() === d)?.times ?? [
              { startTime: "09:00", endTime: "23:59", maxOrder: 50 },
            ],
          },
        ],
      }));
    },

    getScheduleUntilNextDayOff: async () => ({
      openDaysString: "Saturday - Friday",
      openDaysTimes: { startTime: "09:00", endTime: "23:59" },
      saturdaySlotString: "09:00 - 23:59",
    }),

    getUserCart: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const user = ctx.user?.sub ? await UserModel.findById(ctx.user.sub) : null;
      return buildUserCartSummary(user);
    },

    calculateCheckout: async (
      _: unknown,
      args: {
        isPickup?: boolean;
        latDestination?: number;
        longDestination?: number;
        coupon?: string;
      },
      ctx: GraphQLContext,
    ) => {
      const user = ctx.user?.sub ? await UserModel.findById(ctx.user.sub) : null;
      return calculateCheckoutSummary({
        user,
        isPickup: args.isPickup,
        latDestination: args.latDestination,
        longDestination: args.longDestination,
        couponCode: args.coupon,
      });
    },
  },

  Mutation: {
    createRestaurant: async (
      _: unknown,
      args: {
        restaurant: {
          name: string;
          username?: string;
          password?: string;
          address?: string;
          phone?: string;
          image?: string;
          logo?: string;
          shopType?: string;
          cuisines?: string[];
          deliveryTime?: number;
          minimumOrder?: number;
          salesTax?: number;
          tax?: number;
          commissionRate?: number;
          location?: { latitude?: number; longitude?: number; coordinates?: number[] };
          isActive?: boolean;
        };
        owner?: string;
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor"]);
      const r = args.restaurant;
      const coords: [number, number] =
        r.location?.coordinates?.length === 2
          ? [Number(r.location.coordinates[0]), Number(r.location.coordinates[1])]
          : [Number(r.location?.longitude ?? 31.3785), Number(r.location?.latitude ?? 31.0409)];
      const passwordHash = r.password
        ? await hashPassword(r.password)
        : await hashPassword("123456");
      const store = await RestaurantModel.create({
        name: r.name,
        username: r.username || slugify(r.name),
        passwordHash,
        slug: `${slugify(r.name)}-${Date.now().toString().slice(-4)}`,
        unique_restaurant_id: `TYR-${Date.now().toString().slice(-6)}`,
        owner: args.owner && isValidObjectId(args.owner) ? toObjectId(args.owner) : undefined,
        address: r.address ?? "Mansoura, Dakahlia, Egypt",
        phone: r.phone ?? "+201067278154",
        image: r.image ?? "",
        logo: r.logo ?? "",
        shopType: r.shopType ?? "restaurant",
        cuisines: r.cuisines ?? [],
        deliveryTime: r.deliveryTime ?? 30,
        minimumOrder: r.minimumOrder ?? 50,
        tax: r.salesTax ?? r.tax ?? 14,
        commissionRate: r.commissionRate ?? 15,
        location: { type: "Point", coordinates: coords },
        isActive: r.isActive ?? true,
        isAvailable: true,
      });
      if (args.owner && isValidObjectId(args.owner)) {
        await UserModel.findByIdAndUpdate(args.owner, { $addToSet: { restaurants: store._id } });
      }
      return serializeRestaurant(store);
    },

    editRestaurant: async (
      _: unknown,
      args: {
        restaurant: {
          _id: string;
          name?: string;
          username?: string;
          address?: string;
          phone?: string;
          image?: string;
          logo?: string;
          shopType?: string;
          cuisines?: string[];
          deliveryTime?: number;
          minimumOrder?: number;
          salesTax?: number;
          tax?: number;
          orderPrefix?: string;
          isAvailable?: boolean;
          location?: { latitude?: number; longitude?: number; coordinates?: number[] };
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const { _id, salesTax, location, ...rest } = args.restaurant;
      const update: Record<string, unknown> = { ...rest };
      if (salesTax !== undefined && rest.tax === undefined) update.tax = salesTax;
      if (location) {
        const coords: [number, number] =
          location.coordinates?.length === 2
            ? [Number(location.coordinates[0]), Number(location.coordinates[1])]
            : [Number(location.longitude ?? 31.3785), Number(location.latitude ?? 31.0409)];
        update.location = { type: "Point", coordinates: coords };
      }
      const updated = await RestaurantModel.findByIdAndUpdate(_id, update, { new: true })
        .populate("owner")
        .populate("zone");
      return serializeRestaurant(updated);
    },

    deleteRestaurant: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      const updated = await RestaurantModel.findByIdAndUpdate(
        args.id,
        { isActive: false },
        { new: true },
      );
      return serializeRestaurant(updated);
    },

    hardDeleteRestaurant: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin"]);
      await RestaurantModel.findByIdAndDelete(args.id);
      return true;
    },

    duplicateRestaurant: async (
      _: unknown,
      args: { id: string; owner: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const src = await RestaurantModel.findById(args.id);
      if (!src) throw new GraphQLError("Restaurant not found");
      const raw = src.toObject() as unknown as Record<string, unknown>;
      delete raw._id;
      const cloned = await RestaurantModel.create({
        ...raw,
        name: `${src.name} (Copy)`,
        slug: `${src.slug}-copy-${Date.now().toString().slice(-4)}`,
        username: `${src.username ?? src.slug}-copy-${Date.now().toString().slice(-4)}`,
        unique_restaurant_id: `TYR-${Date.now().toString().slice(-6)}`,
        owner: isValidObjectId(args.owner) ? toObjectId(args.owner) : src.owner,
        isCloned: true,
      });
      return serializeRestaurant(cloned);
    },

    toggleStoreAvailability: async (
      _: unknown,
      args: { restaurantId: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findById(args.restaurantId);
      if (!store) throw new GraphQLError("Restaurant not found");
      store.isAvailable = !store.isAvailable;
      await store.save();
      return serializeRestaurant(store);
    },

    saveRestaurantToken: async (
      _: unknown,
      args: { token?: string; isEnabled?: boolean },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx, ["store", "vendor", "admin"]);
      const targetId = auth.restaurantId ?? auth.sub;
      const store = await RestaurantModel.findByIdAndUpdate(
        targetId,
        {
          ...(args.token !== undefined ? { notificationToken: args.token } : {}),
          ...(args.isEnabled !== undefined ? { enableNotification: args.isEnabled } : {}),
        },
        { new: true },
      );
      return serializeRestaurant(store);
    },

    updateCommission: async (
      _: unknown,
      args: { id: string; commissionRate: number },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const store = await RestaurantModel.findByIdAndUpdate(
        args.id,
        { commissionRate: args.commissionRate },
        { new: true },
      );
      return serializeRestaurant(store);
    },

    updateTimings: async (
      _: unknown,
      args: { id: string; openingTimes?: unknown[] },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findByIdAndUpdate(
        args.id,
        { openingTimes: args.openingTimes ?? [] },
        { new: true },
      );
      return serializeRestaurant(store);
    },

    updateScheduleTimings: async (
      _: unknown,
      args: { id: string; scheduleTimings?: unknown[] },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findByIdAndUpdate(
        args.id,
        { scheduleTimings: args.scheduleTimings ?? [] },
        { new: true },
      );
      return { name: store?.name ?? "", scheduleTimings: store?.scheduleTimings ?? [] };
    },

    updateDeliveryOptions: async (
      _: unknown,
      args: { restId: string; pickup: boolean; delivery: boolean },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findByIdAndUpdate(
        args.restId,
        { deliveryOptions: { pickup: args.pickup, delivery: args.delivery } },
        { new: true },
      );
      return {
        deliveryOptions: store?.deliveryOptions ?? { pickup: args.pickup, delivery: args.delivery },
      };
    },

    updateRestaurantBussinessDetails: async (
      _: unknown,
      args: { id: string; bussinessDetails?: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findByIdAndUpdate(
        args.id,
        { bussinessDetails: args.bussinessDetails, hasBusinessDetails: true },
        { new: true },
      );
      return {
        success: true,
        message: "Business details updated",
        data: serializeRestaurant(store),
      };
    },

    updateRestaurantDelivery: async (
      _: unknown,
      args: {
        id: string;
        minDeliveryFee?: number;
        deliveryDistance?: number;
        deliveryFee?: number;
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findById(args.id);
      if (!store) throw new GraphQLError("Restaurant not found");
      store.deliveryInfo = {
        minDeliveryFee: args.minDeliveryFee ?? store.deliveryInfo.minDeliveryFee,
        deliveryDistance: args.deliveryDistance ?? store.deliveryInfo.deliveryDistance,
        deliveryFee: args.deliveryFee ?? store.deliveryInfo.deliveryFee,
      };
      await store.save();
      return {
        success: true,
        message: "Delivery settings updated",
        data: serializeRestaurant(store),
      };
    },

    updateDeliveryBoundsAndLocation: async (
      _: unknown,
      args: {
        id: string;
        boundType: string;
        bounds?: number[][][];
        circleBounds?: { radius?: number };
        location: { latitude?: number; longitude?: number; coordinates?: number[] };
        address?: string;
        postCode?: string;
        city?: string;
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const coords: [number, number] =
        args.location.coordinates?.length === 2
          ? [Number(args.location.coordinates[0]), Number(args.location.coordinates[1])]
          : [Number(args.location.longitude ?? 31.3785), Number(args.location.latitude ?? 31.0409)];
      const update: Record<string, unknown> = {
        boundType: args.boundType,
        location: { type: "Point", coordinates: coords },
      };
      if (args.bounds) update.deliveryBounds = { type: "Polygon", coordinates: args.bounds };
      if (args.circleBounds) update.circleBounds = args.circleBounds;
      if (args.address !== undefined) update.address = args.address;
      if (args.postCode !== undefined) update.postCode = args.postCode;
      if (args.city !== undefined) update.city = args.city;
      const store = await RestaurantModel.findByIdAndUpdate(args.id, update, { new: true });
      return {
        success: true,
        message: "Location & delivery bounds updated",
        data: serializeRestaurant(store),
      };
    },

    createCategory: async (
      _: unknown,
      args: {
        category: {
          restaurant: string;
          title: string;
          image?: string;
          icon?: string;
          description?: string;
          viewType?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const c = args.category;
      const store = await RestaurantModel.findById(c.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      store.categories.push({
        _id: new Types.ObjectId(),
        title: c.title,
        image: c.image,
        icon: c.icon,
        description: c.description,
        viewType: c.viewType ?? "grid",
        foods: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await store.save();
      return serializeRestaurant(store);
    },

    editCategory: async (
      _: unknown,
      args: {
        category: {
          _id?: string;
          restaurant: string;
          title: string;
          image?: string;
          icon?: string;
          description?: string;
          viewType?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const c = args.category;
      const store = await RestaurantModel.findById(c.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      const cat = store.categories.find((x) => String(x._id) === String(c._id));
      if (cat) {
        cat.title = c.title;
        if (c.image !== undefined) cat.image = c.image;
        if (c.icon !== undefined) cat.icon = c.icon;
        if (c.description !== undefined) cat.description = c.description;
        if (c.viewType !== undefined) cat.viewType = c.viewType;
        cat.updatedAt = new Date();
        await store.save();
      }
      return serializeRestaurant(store);
    },

    deleteCategory: async (
      _: unknown,
      args: { id: string; restaurant: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findById(args.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      store.categories = store.categories.filter((c) => String(c._id) !== args.id);
      await store.save();
      return serializeRestaurant(store);
    },

    createSubCategories: async (
      _: unknown,
      args: { subCategories: Array<{ title: string; parentCategoryId: string }> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      await SubCategoryModel.insertMany(args.subCategories);
      return true;
    },

    deleteSubCategory: async (_: unknown, args: { _id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      await SubCategoryModel.findByIdAndDelete(args._id);
      return true;
    },

    createFood: async (
      _: unknown,
      args: {
        foodInput: {
          restaurant?: string;
          category: string;
          subCategory?: string;
          title: string;
          description?: string;
          image?: string;
          variations?: Array<{
            title: string;
            price: number;
            discounted?: number;
            addons?: string[];
            isOutOfStock?: boolean;
          }>;
          isActive?: boolean;
          isOutOfStock?: boolean;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const f = args.foodInput;
      const store = f.restaurant
        ? await RestaurantModel.findById(f.restaurant)
        : await getSingleVendorStore();
      if (!store) throw new GraphQLError("Restaurant not found");
      const cat = store.categories.find((c) => String(c._id) === f.category);
      if (!cat) throw new GraphQLError("Category not found");
      cat.foods.push({
        _id: new Types.ObjectId(),
        title: f.title,
        description: f.description,
        image: f.image,
        subCategory: f.subCategory,
        isActive: f.isActive ?? true,
        isOutOfStock: f.isOutOfStock ?? false,
        variations: (f.variations ?? []).map((v) => ({
          _id: new Types.ObjectId(),
          title: v.title,
          price: v.price,
          discounted: v.discounted ?? 0,
          addons: v.addons ?? [],
          isOutOfStock: v.isOutOfStock ?? false,
        })),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await store.save();
      return serializeRestaurant(store);
    },

    editFood: async (
      _: unknown,
      args: {
        foodInput: {
          _id?: string;
          restaurant?: string;
          category: string;
          subCategory?: string;
          title: string;
          description?: string;
          image?: string;
          variations?: Array<{
            _id?: string;
            id?: string;
            title: string;
            price: number;
            discounted?: number;
            addons?: string[];
            isOutOfStock?: boolean;
          }>;
          isActive?: boolean;
          isOutOfStock?: boolean;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const f = args.foodInput;
      const store = f.restaurant
        ? await RestaurantModel.findById(f.restaurant)
        : await getSingleVendorStore();
      if (!store) throw new GraphQLError("Restaurant not found");
      for (const cat of store.categories) {
        const idx = cat.foods.findIndex((x) => String(x._id) === String(f._id));
        if (idx !== -1) {
          const existing = cat.foods[idx];
          existing.title = f.title;
          if (f.description !== undefined) existing.description = f.description;
          if (f.image !== undefined) existing.image = f.image;
          if (f.subCategory !== undefined) existing.subCategory = f.subCategory;
          if (f.isActive !== undefined) existing.isActive = f.isActive;
          if (f.isOutOfStock !== undefined) existing.isOutOfStock = f.isOutOfStock;
          if (f.variations) {
            existing.variations = f.variations.map((v) => ({
              _id: isValidObjectId(v._id ?? v.id)
                ? toObjectId(String(v._id ?? v.id))
                : new Types.ObjectId(),
              title: v.title,
              price: v.price,
              discounted: v.discounted ?? 0,
              addons: v.addons ?? [],
              isOutOfStock: v.isOutOfStock ?? false,
            }));
          }
          existing.updatedAt = new Date();
          if (String(cat._id) !== f.category) {
            const moved = cat.foods.splice(idx, 1)[0];
            const targetCat = store.categories.find((c) => String(c._id) === f.category);
            if (targetCat && moved) targetCat.foods.push(moved);
          }
          break;
        }
      }
      await store.save();
      return serializeRestaurant(store);
    },

    deleteFood: async (
      _: unknown,
      args: { id: string; restaurant: string; categoryId: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findById(args.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      const cat = store.categories.find((c) => String(c._id) === args.categoryId);
      if (cat) {
        cat.foods = cat.foods.filter((f) => String(f._id) !== args.id);
        await store.save();
      }
      return serializeRestaurant(store);
    },

    updateFoodOutOfStock: async (
      _: unknown,
      args: { id: string; restaurant: string; categoryId: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findById(args.restaurant);
      if (!store) return false;
      const cat = store.categories.find((c) => String(c._id) === args.categoryId);
      const food = cat?.foods.find((f) => String(f._id) === args.id);
      if (!food) return false;
      food.isOutOfStock = !food.isOutOfStock;
      await store.save();
      return true;
    },

    createFoodSingleVendor: async (
      _: unknown,
      args: { foodInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const f = args.foodInput;
      const store = f.restaurant
        ? await RestaurantModel.findById(f.restaurant)
        : await getSingleVendorStore();
      if (!store) throw new GraphQLError("Store not found");
      const cat = store.categories.find((c) => String(c._id) === String(f.category));
      if (!cat) throw new GraphQLError("Category not found");
      const vars = Array.isArray(f.variations)
        ? (f.variations as Array<Record<string, unknown>>)
        : [];
      cat.foods.push({
        _id: new Types.ObjectId(),
        title: String(f.title ?? "Item"),
        description: f.description as string | undefined,
        image: f.image as string | undefined,
        subCategory: f.subCategory as string | undefined,
        ingredients: f.ingredients as string | undefined,
        usage: f.usage as string | undefined,
        nutritionDetail: f.nutritionDetail as string | undefined,
        nutritions: f.nutritions as Array<{ name: string; quantity: string }> | undefined,
        UOM: f.UOM as string | undefined,
        inventory: f.inventory as number | undefined,
        orderQuantity: f.orderQuantity as { min?: number; max?: number } | undefined,
        isActive: (f.isActive as boolean | undefined) ?? true,
        isOutOfStock: (f.isOutOfStock as boolean | undefined) ?? false,
        variations: vars.map((v: Record<string, unknown>) => ({
          _id: new Types.ObjectId(),
          title: String(v.title ?? "Regular"),
          price: Number(v.price ?? 0),
          discounted: Number(v.discounted ?? 0),
          addons: Array.isArray(v.addons) ? v.addons.map(String) : [],
          isOutOfStock: Boolean(v.isOutOfStock),
          deal: (v.deal as never) ?? null,
        })),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await store.save();
      return serializeRestaurant(store);
    },

    updateFoodSingleVendor: async (
      _: unknown,
      args: { foodId: string; foodInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await getSingleVendorStore();
      if (!store) throw new GraphQLError("Store not found");
      const f = args.foodInput;
      for (const cat of store.categories) {
        const food = cat.foods.find((x) => String(x._id) === args.foodId);
        if (food) {
          if (f.title !== undefined) food.title = String(f.title);
          if (f.description !== undefined) food.description = String(f.description);
          if (f.image !== undefined) food.image = String(f.image);
          if (f.ingredients !== undefined) food.ingredients = String(f.ingredients);
          if (f.usage !== undefined) food.usage = String(f.usage);
          if (f.nutritionDetail !== undefined) food.nutritionDetail = String(f.nutritionDetail);
          if (f.nutritions !== undefined) food.nutritions = f.nutritions as never;
          if (f.UOM !== undefined) food.UOM = String(f.UOM);
          if (f.inventory !== undefined) food.inventory = Number(f.inventory);
          if (f.isActive !== undefined) food.isActive = Boolean(f.isActive);
          if (f.isOutOfStock !== undefined) food.isOutOfStock = Boolean(f.isOutOfStock);
          if (Array.isArray(f.variations)) {
            food.variations = (f.variations as Array<Record<string, unknown>>).map((v) => ({
              _id: isValidObjectId(v._id ?? v.id)
                ? toObjectId(String(v._id ?? v.id))
                : new Types.ObjectId(),
              title: String(v.title ?? "Regular"),
              price: Number(v.price ?? 0),
              discounted: Number(v.discounted ?? 0),
              addons: Array.isArray(v.addons) ? v.addons.map(String) : [],
              isOutOfStock: Boolean(v.isOutOfStock),
              deal: (v.deal as never) ?? null,
            }));
          }
          food.updatedAt = new Date();
          break;
        }
      }
      await store.save();
      return serializeRestaurant(store);
    },

    createAddons: async (
      _: unknown,
      args: {
        addonInput?: {
          restaurant: string;
          title: string;
          description?: string;
          quantityMinimum?: number;
          quantityMaximum?: number;
          options?: string[];
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      if (!args.addonInput) return null;
      const a = args.addonInput;
      const store = await RestaurantModel.findById(a.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      store.addons.push({
        _id: new Types.ObjectId(),
        title: a.title,
        description: a.description,
        quantityMinimum: a.quantityMinimum ?? 0,
        quantityMaximum: a.quantityMaximum ?? 1,
        options: a.options ?? [],
      });
      await store.save();
      return serializeRestaurant(store);
    },

    editAddon: async (
      _: unknown,
      args: {
        addonInput?: {
          _id: string;
          restaurant: string;
          title: string;
          description?: string;
          quantityMinimum?: number;
          quantityMaximum?: number;
          options?: string[];
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      if (!args.addonInput) return null;
      const a = args.addonInput;
      const store = await RestaurantModel.findById(a.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      const addon = store.addons.find((x) => String(x._id) === a._id);
      if (addon) {
        addon.title = a.title;
        if (a.description !== undefined) addon.description = a.description;
        if (a.quantityMinimum !== undefined) addon.quantityMinimum = a.quantityMinimum;
        if (a.quantityMaximum !== undefined) addon.quantityMaximum = a.quantityMaximum;
        if (a.options !== undefined) addon.options = a.options;
        await store.save();
      }
      return serializeRestaurant(store);
    },

    deleteAddon: async (
      _: unknown,
      args: { id: string; restaurant: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findById(args.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      store.addons = store.addons.filter((x) => String(x._id) !== args.id);
      await store.save();
      return serializeRestaurant(store);
    },

    createOptions: async (
      _: unknown,
      args: {
        optionInput?: {
          restaurant: string;
          options: Array<{ title: string; description?: string; price: number }>;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      if (!args.optionInput) return null;
      const store = await RestaurantModel.findById(args.optionInput.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      for (const opt of args.optionInput.options) {
        store.options.push({
          _id: new Types.ObjectId(),
          title: opt.title,
          description: opt.description,
          price: opt.price,
          isOutOfStock: false,
        });
      }
      await store.save();
      return serializeRestaurant(store);
    },

    editOption: async (
      _: unknown,
      args: {
        optionInput?: {
          restaurant: string;
          options: { _id?: string; title: string; description?: string; price: number };
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      if (!args.optionInput) return null;
      const store = await RestaurantModel.findById(args.optionInput.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      const item = args.optionInput.options;
      const existing = store.options.find((o) => String(o._id) === String(item._id));
      if (existing) {
        existing.title = item.title;
        if (item.description !== undefined) existing.description = item.description;
        existing.price = item.price;
        await store.save();
      }
      return serializeRestaurant(store);
    },

    deleteOption: async (
      _: unknown,
      args: { id: string; restaurant: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const store = await RestaurantModel.findById(args.restaurant);
      if (!store) throw new GraphQLError("Restaurant not found");
      store.options = store.options.filter((o) => String(o._id) !== args.id);
      await store.save();
      return serializeRestaurant(store);
    },

    createShopType: async (
      _: unknown,
      args: { dto?: { name: string; image?: string; isActive?: boolean } },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const dto = args.dto!;
      const doc = await ShopTypeModel.create({
        name: dto.name,
        slug: slugify(dto.name),
        image: dto.image ?? "",
        isActive: dto.isActive ?? true,
      });
      return { ...doc.toObject(), _id: String(doc._id) };
    },

    updateShopType: async (
      _: unknown,
      args: { dto?: { _id: string; name?: string; image?: string; isActive?: boolean } },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const dto = args.dto!;
      const update: Record<string, unknown> = {};
      if (dto.name !== undefined) {
        update.name = dto.name;
        update.slug = slugify(dto.name);
      }
      if (dto.image !== undefined) update.image = dto.image;
      if (dto.isActive !== undefined) update.isActive = dto.isActive;
      const doc = await ShopTypeModel.findByIdAndUpdate(dto._id, update, { new: true });
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    deleteShopType: async (
      _: unknown,
      args: { id: string; type?: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      if (args.type === "HARD") {
        const doc = await ShopTypeModel.findByIdAndDelete(args.id);
        return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
      }
      const doc = await ShopTypeModel.findByIdAndUpdate(
        args.id,
        { isActive: false },
        { new: true },
      );
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    createCuisine: async (
      _: unknown,
      args: {
        cuisineInput: { name: string; description?: string; image?: string; shopType?: string };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const doc = await CuisineModel.create(args.cuisineInput);
      return { ...doc.toObject(), _id: String(doc._id) };
    },

    editCuisine: async (
      _: unknown,
      args: {
        cuisineInput: {
          _id?: string;
          name: string;
          description?: string;
          image?: string;
          shopType?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const { _id, ...rest } = args.cuisineInput;
      const doc = await CuisineModel.findByIdAndUpdate(_id, rest, { new: true });
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    deleteCuisine: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      await CuisineModel.findByIdAndDelete(args.id);
      return true;
    },

    createBanner: async (
      _: unknown,
      args: { bannerInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const doc = await BannerModel.create(args.bannerInput);
      return { ...doc.toObject(), _id: String(doc._id) };
    },

    editBanner: async (
      _: unknown,
      args: { bannerInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const { _id, ...rest } = args.bannerInput;
      const doc = await BannerModel.findByIdAndUpdate(_id, rest, { new: true });
      return doc ? { ...doc.toObject(), _id: String(doc._id) } : null;
    },

    deleteBanner: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      await BannerModel.findByIdAndDelete(args.id);
      return true;
    },

    createBannerRestaurant: async (
      _: unknown,
      args: { bannerInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const doc = await BannerRestaurantModel.create(args.bannerInput);
      return { ...doc.toObject(), _id: String(doc._id), restaurant: String(doc.restaurant) };
    },

    editBannerRestaurant: async (
      _: unknown,
      args: { bannerInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const { _id, ...rest } = args.bannerInput;
      const doc = await BannerRestaurantModel.findByIdAndUpdate(_id, rest, { new: true });
      return doc
        ? { ...doc.toObject(), _id: String(doc._id), restaurant: String(doc.restaurant) }
        : null;
    },

    deleteBannerRestaurant: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      await BannerRestaurantModel.findByIdAndDelete(args.id);
      return true;
    },

    createCoupon: async (
      _: unknown,
      args: { couponInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const doc = await CouponModel.create(args.couponInput);
      return {
        ...doc.toObject(),
        _id: String(doc._id),
        startDate: toIso(doc.startDate),
        endDate: toIso(doc.endDate),
      };
    },

    editCoupon: async (
      _: unknown,
      args: { couponInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff"]);
      const { _id, ...rest } = args.couponInput;
      const doc = await CouponModel.findByIdAndUpdate(_id, rest, { new: true });
      return doc
        ? {
            ...doc.toObject(),
            _id: String(doc._id),
            startDate: toIso(doc.startDate),
            endDate: toIso(doc.endDate),
          }
        : null;
    },

    deleteCoupon: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff"]);
      await CouponModel.findByIdAndDelete(args.id);
      return true;
    },

    createRestaurantCoupon: async (
      _: unknown,
      args: { restaurantId: string; couponInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const doc = await CouponModel.create({
        ...args.couponInput,
        restaurant: toObjectId(args.restaurantId),
      });
      return {
        ...doc.toObject(),
        _id: String(doc._id),
        startDate: toIso(doc.startDate),
        endDate: toIso(doc.endDate),
      };
    },

    editRestaurantCoupon: async (
      _: unknown,
      args: { restaurantId: string; couponInput: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const { _id, ...rest } = args.couponInput;
      const doc = await CouponModel.findOneAndUpdate({ _id, restaurant: args.restaurantId }, rest, {
        new: true,
      });
      return doc
        ? {
            ...doc.toObject(),
            _id: String(doc._id),
            startDate: toIso(doc.startDate),
            endDate: toIso(doc.endDate),
          }
        : null;
    },

    deleteRestaurantCoupon: async (
      _: unknown,
      args: { restaurantId: string; couponId: string },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      await CouponModel.findOneAndDelete({ _id: args.couponId, restaurant: args.restaurantId });
      return true;
    },

    coupon: async (_: unknown, args: { coupon: string; restaurantId?: string }) => {
      const code = args.coupon.trim();
      const doc = await CouponModel.findOne({
        title: { $regex: `^${escapeRegex(code)}$`, $options: "i" },
        enabled: true,
        ...(args.restaurantId
          ? { $or: [{ restaurant: args.restaurantId }, { restaurant: null }] }
          : {}),
      });
      if (!doc) return { success: false, message: "Invalid or expired coupon", coupon: null };
      return {
        success: true,
        message: "Coupon applied",
        coupon: {
          ...doc.toObject(),
          _id: String(doc._id),
          startDate: toIso(doc.startDate),
          endDate: toIso(doc.endDate),
        },
      };
    },

    createFoodDeal: async (
      _: unknown,
      args: { input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const doc = await FoodDealModel.create(args.input);
      return {
        ...doc.toObject(),
        id: String(doc._id),
        restaurant: String(doc.restaurant),
        startDate: toIso(doc.startDate),
        endDate: toIso(doc.endDate),
        createdAt: toIso(doc.createdAt),
        updatedAt: toIso(doc.updatedAt),
      };
    },

    updateFoodDeal: async (
      _: unknown,
      args: { id: string; input: Record<string, unknown> },
      ctx: GraphQLContext,
    ) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      const doc = await FoodDealModel.findByIdAndUpdate(args.id, args.input, { new: true });
      if (!doc) return null;
      return {
        ...doc.toObject(),
        id: String(doc._id),
        restaurant: String(doc.restaurant),
        startDate: toIso(doc.startDate),
        endDate: toIso(doc.endDate),
        createdAt: toIso(doc.createdAt),
        updatedAt: toIso(doc.updatedAt),
      };
    },

    deleteFoodDeal: async (_: unknown, args: { id: string }, ctx: GraphQLContext) => {
      requireAuth(ctx, ["admin", "staff", "vendor", "store"]);
      await FoodDealModel.findByIdAndDelete(args.id);
      return { message: "Deal deleted" };
    },

    toggleFavoriteFoodSingleVendor: async (
      _: unknown,
      args: { id: string },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      const exists = user.favouriteFoods.includes(args.id);
      user.favouriteFoods = exists
        ? user.favouriteFoods.filter((x) => x !== args.id)
        : [...user.favouriteFoods, args.id];
      await user.save();
      return {
        success: true,
        message: exists ? "Removed from favorites" : "Added to favorites",
        isFavorite: !exists,
      };
    },

    userCartData: async (
      _: unknown,
      args: {
        input: {
          restaurantId?: string;
          foodId: string;
          categoryId?: string;
          foodTitle?: string;
          foodImage?: string;
          variationId: string;
          variationTitle?: string;
          unitPrice?: number;
          quantity: number;
          addons?: Array<{ addonId?: string; optionId?: string; title?: string; price?: number }>;
          specialInstructions?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");

      const inp = args.input;
      let resolvedFoodTitle = inp.foodTitle ?? "Item";
      let resolvedFoodImage = inp.foodImage ?? "";
      let resolvedCatId = inp.categoryId ?? "";
      let resolvedVarTitle = inp.variationTitle ?? "Regular";
      let resolvedUnitPrice = inp.unitPrice ?? 0;
      let resolvedRestId = inp.restaurantId ?? user.cart.restaurantId;

      const store = resolvedRestId
        ? await RestaurantModel.findById(resolvedRestId)
        : await getSingleVendorStore();
      if (store) {
        resolvedRestId = String(store._id);
        for (const cat of store.categories) {
          const f = cat.foods.find((x) => String(x._id) === inp.foodId);
          if (f) {
            resolvedCatId = String(cat._id);
            resolvedFoodTitle = f.title;
            resolvedFoodImage = f.image ?? "";
            const v =
              f.variations.find((vx) => String(vx._id) === inp.variationId) ?? f.variations[0];
            if (v) {
              resolvedVarTitle = v.title;
              resolvedUnitPrice = v.discounted && v.discounted > 0 ? v.discounted : v.price;
            }
            break;
          }
        }
      }

      if (!user.cart.cartId) user.cart.cartId = `cart_${user._id}`;
      user.cart.restaurantId = resolvedRestId;
      user.cart.cartRevision += 1;

      const existing = user.cart.items.find(
        (i) => i.foodId === inp.foodId && i.variationId === inp.variationId,
      );
      if (existing) {
        existing.quantity += inp.quantity;
        if (inp.specialInstructions !== undefined)
          existing.specialInstructions = inp.specialInstructions;
      } else {
        user.cart.items.push({
          _id: new Types.ObjectId(),
          foodId: inp.foodId,
          categoryId: resolvedCatId,
          foodTitle: resolvedFoodTitle,
          foodImage: resolvedFoodImage,
          variationId: inp.variationId,
          variationTitle: resolvedVarTitle,
          unitPrice: resolvedUnitPrice,
          quantity: inp.quantity,
          addons: (inp.addons ?? []).map((a) => ({
            addonId: a.addonId ?? "",
            optionId: a.optionId ?? "",
            title: a.title ?? "",
            price: Number(a.price ?? 0),
          })),
          specialInstructions: inp.specialInstructions,
        });
      }
      await user.save();
      return buildUserCartSummary(user);
    },

    editSingleVendorCartItem: async (
      _: unknown,
      args: {
        input: {
          cartItemId?: string;
          itemId?: string;
          foodId?: string;
          variationId?: string;
          quantity?: number;
          addons?: Array<{ addonId?: string; optionId?: string; title?: string; price?: number }>;
          specialInstructions?: string;
        };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      const inp = args.input;
      const targetId = inp.cartItemId ?? inp.itemId;
      const item = user.cart.items.find(
        (i) =>
          (targetId && String(i._id) === String(targetId)) ||
          (i.foodId === inp.foodId && i.variationId === inp.variationId),
      );
      if (item) {
        if (inp.quantity !== undefined) {
          if (inp.quantity <= 0) {
            user.cart.items = user.cart.items.filter((i) => String(i._id) !== String(item._id));
          } else {
            item.quantity = inp.quantity;
          }
        }
        if (inp.addons) {
          item.addons = inp.addons.map((a) => ({
            addonId: a.addonId ?? "",
            optionId: a.optionId ?? "",
            title: a.title ?? "",
            price: Number(a.price ?? 0),
          }));
        }
        if (inp.specialInstructions !== undefined)
          item.specialInstructions = inp.specialInstructions;
        user.cart.cartRevision += 1;
        await user.save();
      }
      return buildUserCartSummary(user);
    },

    updateUserCartCount: async (
      _: unknown,
      args: {
        input: {
          cartItemId?: string;
          itemId?: string;
          foodId?: string;
          variationId?: string;
          quantity: number;
        };
      },
      ctx: GraphQLContext,
    ) => {
      const auth = requireAuth(ctx);
      const user = await UserModel.findById(auth.sub);
      if (!user) throw new GraphQLError("User not found");
      const inp = args.input;
      const targetId = inp.cartItemId ?? inp.itemId;
      const item = user.cart.items.find(
        (i) =>
          (targetId && String(i._id) === String(targetId)) ||
          (i.foodId === inp.foodId && i.variationId === inp.variationId),
      );
      if (item) {
        if (inp.quantity <= 0) {
          user.cart.items = user.cart.items.filter((i) => String(i._id) !== String(item._id));
        } else {
          item.quantity = inp.quantity;
        }
        user.cart.cartRevision += 1;
        await user.save();
      }
      const summary = buildUserCartSummary(user);
      const foodEntry = summary.foods.find((f) => f.foodId === (item?.foodId ?? inp.foodId));
      const varEntry = foodEntry?.variations.find(
        (v) => v.variationId === (item?.variationId ?? inp.variationId),
      );
      return {
        success: true,
        message: "Cart updated",
        quantity: varEntry?.quantity ?? 0,
        itemTotal: varEntry?.itemTotal ?? 0,
        foodTotal: foodEntry?.foodTotal ?? 0,
        grandTotal: summary.grandTotal,
        isBelowMinimumOrder: summary.isBelowMinimumOrder,
      };
    },

    clearCart: async (_: unknown, __: unknown, ctx: GraphQLContext) => {
      const auth = requireAuth(ctx);
      await UserModel.findByIdAndUpdate(auth.sub, {
        $set: { "cart.items": [] },
        $inc: { "cart.cartRevision": 1 },
      });
      return { success: true, message: "Cart cleared" };
    },
  },
};
