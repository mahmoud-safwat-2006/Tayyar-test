import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IBusinessDetails {
  bankName?: string;
  accountName?: string;
  accountCode?: string;
  accountNumber?: number;
  bussinessRegNo?: number;
  companyRegNo?: number;
  taxRate?: number;
}

export interface ITimeSlot {
  startTime: string;
  endTime: string;
  maxOrder?: number;
}

export interface IOpeningDay {
  day: string;
  isOpen?: boolean;
  times: ITimeSlot[];
}

export interface IOptionDoc {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  price: number;
  isOutOfStock: boolean;
}

export interface IAddonDoc {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  quantityMinimum: number;
  quantityMaximum: number;
  options: string[];
}

export interface IVariationDeal {
  _id?: Types.ObjectId;
  title?: string;
  discountType?: string;
  discountValue?: number;
  startDate?: Date;
  endDate?: Date;
  isActive?: boolean;
}

export interface IVariationDoc {
  _id: Types.ObjectId;
  title: string;
  price: number;
  discounted?: number;
  addons: string[];
  isOutOfStock: boolean;
  deal?: IVariationDeal | null;
}

export interface IFoodDoc {
  _id: Types.ObjectId;
  title: string;
  description?: string;
  image?: string;
  subCategory?: string;
  ingredients?: string;
  usage?: string;
  nutritionDetail?: string;
  nutritions?: Array<{ name: string; quantity: string }>;
  UOM?: string;
  inventory?: number;
  orderQuantity?: { min?: number; max?: number };
  isActive: boolean;
  isOutOfStock: boolean;
  isPopular?: boolean;
  variations: IVariationDoc[];
  createdAt: Date;
  updatedAt: Date;
}

export interface ICategoryDoc {
  _id: Types.ObjectId;
  title: string;
  image?: string;
  icon?: string;
  description?: string;
  viewType?: string;
  foods: IFoodDoc[];
  createdAt: Date;
  updatedAt: Date;
}

export interface IRestaurant extends Document {
  name: string;
  username?: string;
  passwordHash?: string;
  slug: string;
  unique_restaurant_id: string;
  orderPrefix: string;
  orderId: number;
  owner?: Types.ObjectId;
  zone?: Types.ObjectId;
  address: string;
  city?: string;
  postCode?: string;
  phone?: string;
  image?: string;
  logo?: string;
  shopType: string;
  cuisines: string[];
  deliveryTime: number;
  minimumOrder: number;
  tax: number;
  commissionRate: number;
  isActive: boolean;
  isAvailable: boolean;
  isCloned?: boolean;
  isSingleVendorDefault?: boolean;
  enableNotification: boolean;
  notificationToken?: string;
  rating: number;
  reviewAverage: number;
  reviewCount: number;
  location: {
    type: "Point";
    coordinates: [number, number];
  };
  boundType?: string;
  deliveryBounds?: {
    type: "Polygon";
    coordinates: number[][][];
  };
  circleBounds?: {
    radius: number;
  };
  deliveryInfo: {
    minDeliveryFee: number;
    deliveryDistance: number;
    deliveryFee: number;
  };
  deliveryOptions: {
    delivery: boolean;
    pickup: boolean;
  };
  openingTimes: IOpeningDay[];
  scheduleTimings: IOpeningDay[];
  bussinessDetails?: IBusinessDetails;
  hasBusinessDetails: boolean;
  stripeDetailsSubmitted: boolean;
  stripeAccountId?: string;
  currentWalletAmount: number;
  totalWalletAmount: number;
  withdrawnWalletAmount: number;
  categories: ICategoryDoc[];
  addons: IAddonDoc[];
  options: IOptionDoc[];
  createdAt: Date;
  updatedAt: Date;
}

const timeSlotSchema = new Schema<ITimeSlot>(
  {
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    maxOrder: { type: Number, default: 20 },
  },
  { _id: true },
);

const openingDaySchema = new Schema<IOpeningDay>(
  {
    day: { type: String, required: true },
    isOpen: { type: Boolean, default: true },
    times: { type: [timeSlotSchema], default: [] },
  },
  { _id: true },
);

const optionSchema = new Schema<IOptionDoc>(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    price: { type: Number, required: true, default: 0 },
    isOutOfStock: { type: Boolean, default: false },
  },
  { _id: true },
);

const addonSchema = new Schema<IAddonDoc>(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    quantityMinimum: { type: Number, default: 0 },
    quantityMaximum: { type: Number, default: 1 },
    options: { type: [String], default: [] },
  },
  { _id: true },
);

const variationSchema = new Schema<IVariationDoc>(
  {
    title: { type: String, required: true },
    price: { type: Number, required: true },
    discounted: { type: Number, default: 0 },
    addons: { type: [String], default: [] },
    isOutOfStock: { type: Boolean, default: false },
    deal: {
      type: {
        title: String,
        discountType: String,
        discountValue: Number,
        startDate: Date,
        endDate: Date,
        isActive: Boolean,
      },
      default: null,
    },
  },
  { _id: true },
);

const foodSchema = new Schema<IFoodDoc>(
  {
    title: { type: String, required: true },
    description: { type: String, default: "" },
    image: { type: String, default: "" },
    subCategory: { type: String, default: "" },
    ingredients: String,
    usage: String,
    nutritionDetail: String,
    nutritions: [{ name: String, quantity: String }],
    UOM: String,
    inventory: { type: Number, default: 100 },
    orderQuantity: { min: { type: Number, default: 1 }, max: { type: Number, default: 50 } },
    isActive: { type: Boolean, default: true },
    isOutOfStock: { type: Boolean, default: false },
    isPopular: { type: Boolean, default: false },
    variations: { type: [variationSchema], default: [] },
  },
  { _id: true, timestamps: true },
);

const categorySchema = new Schema<ICategoryDoc>(
  {
    title: { type: String, required: true },
    image: { type: String, default: "" },
    icon: { type: String, default: "" },
    description: { type: String, default: "" },
    viewType: { type: String, default: "grid" },
    foods: { type: [foodSchema], default: [] },
  },
  { _id: true, timestamps: true },
);

const restaurantSchema = new Schema<IRestaurant>(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, trim: true, unique: true, sparse: true },
    passwordHash: String,
    slug: { type: String, required: true, unique: true, index: true },
    unique_restaurant_id: { type: String, unique: true, sparse: true },
    orderPrefix: { type: String, default: "TYR" },
    orderId: { type: Number, default: 1000 },
    owner: { type: Schema.Types.ObjectId, ref: "User", index: true },
    zone: { type: Schema.Types.ObjectId, ref: "Zone", index: true },
    address: { type: String, default: "Mansoura, Dakahlia, Egypt" },
    city: { type: String, default: "Mansoura" },
    postCode: { type: String, default: "35511" },
    phone: String,
    image: { type: String, default: "" },
    logo: { type: String, default: "" },
    shopType: { type: String, default: "restaurant", index: true },
    cuisines: { type: [String], default: [] },
    deliveryTime: { type: Number, default: 30 },
    minimumOrder: { type: Number, default: 50 },
    tax: { type: Number, default: 14 },
    commissionRate: { type: Number, default: 15 },
    isActive: { type: Boolean, default: true, index: true },
    isAvailable: { type: Boolean, default: true },
    isCloned: { type: Boolean, default: false },
    isSingleVendorDefault: { type: Boolean, default: false },
    enableNotification: { type: Boolean, default: true },
    notificationToken: String,
    rating: { type: Number, default: 4.8 },
    reviewAverage: { type: Number, default: 4.8 },
    reviewCount: { type: Number, default: 0 },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [31.3785, 31.0409] },
    },
    boundType: { type: String, default: "radius" },
    deliveryBounds: {
      type: { type: String, enum: ["Polygon"], default: "Polygon" },
      coordinates: { type: [[[Number]]], default: undefined },
    },
    circleBounds: {
      radius: { type: Number, default: 10000 },
    },
    deliveryInfo: {
      minDeliveryFee: { type: Number, default: 15 },
      deliveryDistance: { type: Number, default: 10 },
      deliveryFee: { type: Number, default: 20 },
    },
    deliveryOptions: {
      delivery: { type: Boolean, default: true },
      pickup: { type: Boolean, default: true },
    },
    openingTimes: { type: [openingDaySchema], default: [] },
    scheduleTimings: { type: [openingDaySchema], default: [] },
    bussinessDetails: {
      bankName: String,
      accountName: String,
      accountCode: String,
      accountNumber: Number,
      bussinessRegNo: Number,
      companyRegNo: Number,
      taxRate: Number,
    },
    hasBusinessDetails: { type: Boolean, default: false },
    stripeDetailsSubmitted: { type: Boolean, default: false },
    stripeAccountId: String,
    currentWalletAmount: { type: Number, default: 0 },
    totalWalletAmount: { type: Number, default: 0 },
    withdrawnWalletAmount: { type: Number, default: 0 },
    categories: { type: [categorySchema], default: [] },
    addons: { type: [addonSchema], default: [] },
    options: { type: [optionSchema], default: [] },
  },
  { timestamps: true },
);

restaurantSchema.index({ location: "2dsphere" });

export const RestaurantModel = mongoose.model<IRestaurant>("Restaurant", restaurantSchema);
