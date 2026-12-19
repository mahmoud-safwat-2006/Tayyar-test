import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IShopType extends Document {
  name: string;
  slug: string;
  image: string;
  isActive: boolean;
}

const shopTypeSchema = new Schema<IShopType>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true },
    image: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const ShopTypeModel = mongoose.model<IShopType>("ShopType", shopTypeSchema);

export interface ICuisine extends Document {
  name: string;
  description: string;
  image: string;
  shopType: string;
}

const cuisineSchema = new Schema<ICuisine>(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    shopType: { type: String, default: "restaurant" },
  },
  { timestamps: true },
);

export const CuisineModel = mongoose.model<ICuisine>("Cuisine", cuisineSchema);

export interface ISubCategory extends Document {
  title: string;
  parentCategoryId: string;
}

const subCategorySchema = new Schema<ISubCategory>(
  {
    title: { type: String, required: true, trim: true },
    parentCategoryId: { type: String, required: true, index: true },
  },
  { timestamps: true },
);

export const SubCategoryModel = mongoose.model<ISubCategory>("SubCategory", subCategorySchema);

export interface IBanner extends Document {
  title: string;
  description: string;
  action: string;
  screen: string;
  file: string;
  parameters: unknown;
  slug: string;
  shopType: string;
  buttonText: string;
}

const bannerSchema = new Schema<IBanner>(
  {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    action: { type: String, default: "" },
    screen: { type: String, default: "" },
    file: { type: String, default: "" },
    parameters: { type: Schema.Types.Mixed, default: {} },
    slug: { type: String, default: "" },
    shopType: { type: String, default: "restaurant" },
    buttonText: { type: String, default: "" },
  },
  { timestamps: true },
);

export const BannerModel = mongoose.model<IBanner>("Banner", bannerSchema);

export interface IBannerRestaurant extends Document {
  title: string;
  description: string;
  file: string;
  displayImage: string;
  foodId: string;
  foodTitle: string;
  foodImage: string;
  restaurant: Types.ObjectId;
  isActive: boolean;
}

const bannerRestaurantSchema = new Schema<IBannerRestaurant>(
  {
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    file: { type: String, default: "" },
    displayImage: { type: String, default: "" },
    foodId: { type: String, default: "" },
    foodTitle: { type: String, default: "" },
    foodImage: { type: String, default: "" },
    restaurant: { type: Schema.Types.ObjectId, ref: "Restaurant", index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const BannerRestaurantModel = mongoose.model<IBannerRestaurant>(
  "BannerRestaurant",
  bannerRestaurantSchema,
);

export interface IFoodDeal extends Document {
  title: string;
  restaurant: Types.ObjectId;
  food: string;
  foodTitle: string;
  variation: string;
  variationTitle: string;
  discountType: string;
  discountValue: number;
  startDate: Date;
  endDate: Date;
  isActive: boolean;
  section: string;
  createdAt: Date;
  updatedAt: Date;
}

const foodDealSchema = new Schema<IFoodDeal>(
  {
    title: { type: String, required: true },
    restaurant: { type: Schema.Types.ObjectId, ref: "Restaurant", index: true },
    food: { type: String, required: true },
    foodTitle: { type: String, default: "" },
    variation: { type: String, default: "" },
    variationTitle: { type: String, default: "" },
    discountType: { type: String, enum: ["PERCENTAGE", "FLAT"], default: "PERCENTAGE" },
    discountValue: { type: Number, default: 10 },
    startDate: { type: Date, default: () => new Date() },
    endDate: { type: Date, default: () => new Date(Date.now() + 7 * 86400_000) },
    isActive: { type: Boolean, default: true },
    section: { type: String, default: "limitedTime" },
  },
  { timestamps: true },
);

export const FoodDealModel = mongoose.model<IFoodDeal>("FoodDeal", foodDealSchema);

export interface ISubscriptionPlan extends Document {
  productId: string;
  productName: string;
  amount: number;
  interval: string;
  intervalCount: number;
  discountPercent: number;
  isActive: boolean;
}

const subscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    amount: { type: Number, required: true },
    interval: { type: String, default: "month" },
    intervalCount: { type: Number, default: 1 },
    discountPercent: { type: Number, default: 10 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const SubscriptionPlanModel = mongoose.model<ISubscriptionPlan>(
  "SubscriptionPlan",
  subscriptionPlanSchema,
);

export interface ICreditHistory extends Document {
  userId: Types.ObjectId;
  amount: number;
  orderId: string;
  recordType: string;
  createdAt: Date;
  updatedAt: Date;
}

const creditHistorySchema = new Schema<ICreditHistory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true },
    orderId: { type: String, default: "" },
    recordType: { type: String, default: "CREDIT" },
  },
  { timestamps: true },
);

export const CreditHistoryModel = mongoose.model<ICreditHistory>(
  "CreditHistory",
  creditHistorySchema,
);

export interface IActivityLog extends Document {
  userId?: Types.ObjectId;
  groupId: string;
  module: string;
  screenPath: string;
  type: string;
  details: string;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    groupId: String,
    module: String,
    screenPath: String,
    type: String,
    details: String,
  },
  { timestamps: true },
);

export const ActivityLogModel = mongoose.model<IActivityLog>("ActivityLog", activityLogSchema);

export interface IAppVersion extends Document {
  customerAppVersion: { android?: string; ios?: string };
  riderAppVersion: { android?: string; ios?: string };
  restaurantAppVersion: { android?: string; ios?: string };
}

const appVersionSchema = new Schema<IAppVersion>(
  {
    customerAppVersion: {
      android: { type: String, default: "1.0.0" },
      ios: { type: String, default: "1.0.0" },
    },
    riderAppVersion: {
      android: { type: String, default: "1.0.0" },
      ios: { type: String, default: "1.0.0" },
    },
    restaurantAppVersion: {
      android: { type: String, default: "1.0.0" },
      ios: { type: String, default: "1.0.0" },
    },
  },
  { timestamps: true },
);

export const AppVersionModel = mongoose.model<IAppVersion>("AppVersion", appVersionSchema);

export interface ILiveActivitySession extends Document {
  userId?: Types.ObjectId;
  orderId: string;
  activityId: string;
  platform: string;
  pushToken: string;
  schemaVersion?: number;
  language?: string;
}

const liveActivitySessionSchema = new Schema<ILiveActivitySession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    orderId: { type: String, required: true, index: true },
    activityId: { type: String, required: true },
    platform: String,
    pushToken: String,
    schemaVersion: Number,
    language: String,
  },
  { timestamps: true },
);

export const LiveActivitySessionModel = mongoose.model<ILiveActivitySession>(
  "LiveActivitySession",
  liveActivitySessionSchema,
);
