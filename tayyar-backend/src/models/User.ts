import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IUserAddress {
  _id: Types.ObjectId;
  label: string;
  deliveryAddress: string;
  details: string;
  location: {
    type: "Point";
    coordinates: [number, number];
  };
  selected: boolean;
}

export interface ICartAddon {
  addonId: string;
  optionId: string;
  title: string;
  price: number;
}

export interface ICartItem {
  _id: Types.ObjectId;
  foodId: string;
  categoryId: string;
  foodTitle: string;
  foodImage: string;
  variationId: string;
  variationTitle: string;
  unitPrice: number;
  quantity: number;
  addons: ICartAddon[];
  specialInstructions?: string;
}

export interface IUser extends Document {
  name: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  phoneNumber?: string;
  passwordHash?: string;
  picture?: string;
  image?: string;
  userType: string;
  userTypeId?: string;
  permissions: string[];
  restaurants: Types.ObjectId[];
  addresses: IUserAddress[];
  favourite: string[];
  favouriteFoods: string[];
  notificationToken?: string;
  webNotificationTokens: string[];
  isOrderNotification: boolean;
  isOfferNotification: boolean;
  emailIsVerified: boolean;
  phoneIsVerified: boolean;
  isActive: boolean;
  status: string;
  notes?: string;
  appleId?: string;
  googleId?: string;
  referralCode: string;
  referredBy?: string;
  credits: number;
  freeDeliveries: number;
  stripe_plan_id?: string;
  subscriptionStatus?: string;
  otpCode?: string;
  otpExpiresAt?: Date;
  resetToken?: string;
  tokenVersion: number;
  unique_id?: string;
  lastLogin?: Date;
  cart: {
    cartId: string;
    cartRevision: number;
    restaurantId?: string;
    items: ICartItem[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const addressSchema = new Schema<IUserAddress>(
  {
    label: { type: String, default: "Home" },
    deliveryAddress: { type: String, required: true },
    details: { type: String, default: "" },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: {
        type: [Number],
        default: [31.3785, 31.0409],
      },
    },
    selected: { type: Boolean, default: false },
  },
  { _id: true },
);

const cartItemSchema = new Schema<ICartItem>(
  {
    foodId: { type: String, required: true },
    categoryId: { type: String, default: "" },
    foodTitle: { type: String, default: "" },
    foodImage: { type: String, default: "" },
    variationId: { type: String, required: true },
    variationTitle: { type: String, default: "" },
    unitPrice: { type: Number, default: 0 },
    quantity: { type: Number, default: 1, min: 1 },
    addons: [
      {
        addonId: String,
        optionId: String,
        title: String,
        price: { type: Number, default: 0 },
      },
    ],
    specialInstructions: { type: String, default: "" },
  },
  { _id: true },
);

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    firstName: String,
    lastName: String,
    email: { type: String, trim: true, lowercase: true, sparse: true, index: true },
    phone: { type: String, trim: true, sparse: true, index: true },
    phoneNumber: String,
    passwordHash: String,
    picture: String,
    image: String,
    userType: {
      type: String,
      enum: ["CUSTOMER", "ADMIN", "SUPER_ADMIN", "VENDOR", "STAFF"],
      default: "CUSTOMER",
      index: true,
    },
    userTypeId: String,
    permissions: { type: [String], default: [] },
    restaurants: [{ type: Schema.Types.ObjectId, ref: "Restaurant" }],
    addresses: { type: [addressSchema], default: [] },
    favourite: { type: [String], default: [] },
    favouriteFoods: { type: [String], default: [] },
    notificationToken: String,
    webNotificationTokens: { type: [String], default: [] },
    isOrderNotification: { type: Boolean, default: true },
    isOfferNotification: { type: Boolean, default: true },
    emailIsVerified: { type: Boolean, default: false },
    phoneIsVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    status: { type: String, default: "active" },
    notes: { type: String, default: "" },
    appleId: { type: String, sparse: true },
    googleId: { type: String, sparse: true },
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: String,
    credits: { type: Number, default: 0 },
    freeDeliveries: { type: Number, default: 0 },
    stripe_plan_id: String,
    subscriptionStatus: String,
    otpCode: String,
    otpExpiresAt: Date,
    resetToken: String,
    tokenVersion: { type: Number, default: 0 },
    unique_id: String,
    lastLogin: Date,
    cart: {
      cartId: { type: String, default: "" },
      cartRevision: { type: Number, default: 1 },
      restaurantId: String,
      items: { type: [cartItemSchema], default: [] },
    },
  },
  { timestamps: true },
);

export const UserModel = mongoose.model<IUser>("User", userSchema);
