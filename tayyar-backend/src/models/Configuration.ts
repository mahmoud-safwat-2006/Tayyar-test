import mongoose, { Schema, type Document, type Types } from "mongoose";
import { env } from "../config/env";

export interface IConfiguration extends Document {
  pushToken?: string;
  webClientID?: string;
  publishableKey?: string;
  secretKey?: string;
  clientId?: string;
  clientSecret?: string;
  sandbox?: boolean;
  googleApiKey?: string;
  googleMapsApiKey?: string;
  webAmplitudeApiKey?: string;
  appAmplitudeApiKey?: string;
  googleColor?: string;
  webSentryUrl?: string;
  apiSentryUrl?: string;
  customerAppSentryUrl?: string;
  restaurantAppSentryUrl?: string;
  riderAppSentryUrl?: string;
  dashboardSentryUrl?: string;
  skipEmailVerification: boolean;
  skipMobileVerification: boolean;
  skipWhatsAppOTP: boolean;
  currency: string;
  currencySymbol: string;
  deliveryRate: number;
  costType: string;
  googleMapLibraries: string;
  twilioEnabled: boolean;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioPhoneNumber?: string;
  twilioWhatsAppNumber?: string;
  firebaseKey?: string;
  appId?: string;
  authDomain?: string;
  storageBucket?: string;
  msgSenderId?: string;
  measurementId?: string;
  projectId?: string;
  vapidKey?: string;
  cloudinaryUploadUrl?: string;
  cloudinaryApiKey?: string;
  isPaidVersion: boolean;
  email?: string;
  emailName?: string;
  password?: string;
  enableEmail: boolean;
  formEmail?: string;
  sendGridApiKey?: string;
  sendGridEnabled: boolean;
  sendGridEmail?: string;
  sendGridEmailName?: string;
  androidClientID?: string;
  iOSClientID?: string;
  expoClientID?: string;
  termsAndConditions?: string;
  privacyPolicy?: string;
  testOtp?: string;
  enableCustomerDemoMode: boolean;
  customerDemoZoneId?: string;
  isMultiVendor: boolean;
  restaurantCount: number;
  isAppLaunched: boolean;
}

const configurationSchema = new Schema<IConfiguration>(
  {
    pushToken: String,
    webClientID: String,
    publishableKey: { type: String, default: env.STRIPE_PUBLISHABLE_KEY },
    secretKey: { type: String, default: env.STRIPE_SECRET_KEY },
    clientId: { type: String, default: env.PAYPAL_CLIENT_ID },
    clientSecret: { type: String, default: env.PAYPAL_CLIENT_SECRET },
    sandbox: { type: Boolean, default: env.PAYPAL_SANDBOX },
    googleApiKey: { type: String, default: "" },
    googleMapsApiKey: { type: String, default: "" },
    webAmplitudeApiKey: { type: String, default: "" },
    appAmplitudeApiKey: { type: String, default: "" },
    googleColor: { type: String, default: "#5AC12F" },
    webSentryUrl: { type: String, default: "" },
    apiSentryUrl: { type: String, default: "" },
    customerAppSentryUrl: { type: String, default: "" },
    restaurantAppSentryUrl: { type: String, default: "" },
    riderAppSentryUrl: { type: String, default: "" },
    dashboardSentryUrl: { type: String, default: "" },
    skipEmailVerification: { type: Boolean, default: true },
    skipMobileVerification: { type: Boolean, default: true },
    skipWhatsAppOTP: { type: Boolean, default: true },
    currency: { type: String, default: env.DEFAULT_CURRENCY },
    currencySymbol: { type: String, default: env.DEFAULT_CURRENCY_SYMBOL },
    deliveryRate: { type: Number, default: env.DEFAULT_DELIVERY_RATE },
    costType: { type: String, default: env.DEFAULT_COST_TYPE },
    googleMapLibraries: { type: String, default: "places,drawing,geometry" },
    twilioEnabled: { type: Boolean, default: false },
    twilioAccountSid: String,
    twilioAuthToken: String,
    twilioPhoneNumber: String,
    twilioWhatsAppNumber: String,
    firebaseKey: String,
    appId: String,
    authDomain: String,
    storageBucket: String,
    msgSenderId: String,
    measurementId: String,
    projectId: { type: String, default: "tayyar-eg-app" },
    vapidKey: String,
    cloudinaryUploadUrl: String,
    cloudinaryApiKey: String,
    isPaidVersion: { type: Boolean, default: true },
    email: String,
    emailName: { type: String, default: "Tayyar" },
    password: String,
    enableEmail: { type: Boolean, default: false },
    formEmail: String,
    sendGridApiKey: String,
    sendGridEnabled: { type: Boolean, default: false },
    sendGridEmail: String,
    sendGridEmailName: String,
    androidClientID: String,
    iOSClientID: String,
    expoClientID: String,
    termsAndConditions: {
      type: String,
      default: "https://tayyar.eg/terms",
    },
    privacyPolicy: {
      type: String,
      default: "https://tayyar.eg/privacy",
    },
    testOtp: { type: String, default: "123456" },
    enableCustomerDemoMode: { type: Boolean, default: false },
    customerDemoZoneId: String,
    isMultiVendor: { type: Boolean, default: true },
    restaurantCount: { type: Number, default: 1 },
    isAppLaunched: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const ConfigurationModel = mongoose.model<IConfiguration>(
  "Configuration",
  configurationSchema,
);

export interface ICoupon extends Document {
  title: string;
  discount: number;
  enabled: boolean;
  lifeTimeActive: boolean;
  startDate?: Date;
  endDate?: Date;
  couponType?: string;
  restaurant?: Types.ObjectId | null;
}

const couponSchema = new Schema<ICoupon>(
  {
    title: { type: String, required: true, trim: true, uppercase: true, index: true },
    discount: { type: Number, required: true, min: 0 },
    enabled: { type: Boolean, default: true },
    lifeTimeActive: { type: Boolean, default: true },
    startDate: Date,
    endDate: Date,
    couponType: { type: String, default: "PERCENTAGE" },
    restaurant: { type: Schema.Types.ObjectId, ref: "Restaurant", default: null, index: true },
  },
  { timestamps: true },
);

export const CouponModel = mongoose.model<ICoupon>("Coupon", couponSchema);

export interface ITipping extends Document {
  tipVariations: number[];
  enabled: boolean;
}

const tippingSchema = new Schema<ITipping>(
  {
    tipVariations: { type: [Number], default: [10, 20, 30, 50] },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const TippingModel = mongoose.model<ITipping>("Tipping", tippingSchema);

export interface ITaxation extends Document {
  taxationCharges: number;
  enabled: boolean;
}

const taxationSchema = new Schema<ITaxation>(
  {
    taxationCharges: { type: Number, default: 14 },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const TaxationModel = mongoose.model<ITaxation>("Taxation", taxationSchema);
