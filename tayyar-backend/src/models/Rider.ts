import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IRider extends Document {
  name: string;
  username: string;
  email?: string;
  passwordHash: string;
  phone: string;
  image?: string;
  available: boolean;
  isActive: boolean;
  vehicleType: string;
  zone?: Types.ObjectId;
  assigned: string[];
  timeZone: string;
  notificationToken?: string;
  accountNumber?: string;
  currentWalletAmount: number;
  totalWalletAmount: number;
  withdrawnWalletAmount: number;
  location: {
    type: "Point";
    coordinates: [number, number];
  };
  lastLocationMeta?: {
    accuracy?: number;
    heading?: number;
    speed?: number;
    recordedAt?: string;
  };
  bussinessDetails?: {
    bankName?: string;
    accountName?: string;
    accountCode?: string;
    accountNumber?: number;
    bussinessRegNo?: number;
    companyRegNo?: number;
    taxRate?: number;
  };
  licenseDetails?: {
    number?: string;
    expiryDate?: string;
    image?: string;
  };
  vehicleDetails?: {
    number?: string;
    image?: string;
  };
  workSchedule: Array<{
    day: string;
    enabled: boolean;
    slots: Array<{ startTime: string; endTime: string }>;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

const riderSchema = new Schema<IRider>(
  {
    name: { type: String, required: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true, index: true },
    email: { type: String, trim: true, lowercase: true, sparse: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, required: true, trim: true },
    image: String,
    available: { type: Boolean, default: true, index: true },
    isActive: { type: Boolean, default: true },
    vehicleType: { type: String, default: "motorbike" },
    zone: { type: Schema.Types.ObjectId, ref: "Zone", index: true },
    assigned: { type: [String], default: [] },
    timeZone: { type: String, default: "Africa/Cairo" },
    notificationToken: String,
    accountNumber: String,
    currentWalletAmount: { type: Number, default: 0 },
    totalWalletAmount: { type: Number, default: 0 },
    withdrawnWalletAmount: { type: Number, default: 0 },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [31.3785, 31.0409] },
    },
    lastLocationMeta: {
      accuracy: Number,
      heading: Number,
      speed: Number,
      recordedAt: String,
    },
    bussinessDetails: {
      bankName: String,
      accountName: String,
      accountCode: String,
      accountNumber: Number,
      bussinessRegNo: Number,
      companyRegNo: Number,
      taxRate: Number,
    },
    licenseDetails: {
      number: String,
      expiryDate: String,
      image: String,
    },
    vehicleDetails: {
      number: String,
      image: String,
    },
    workSchedule: [
      {
        day: String,
        enabled: { type: Boolean, default: true },
        slots: [{ startTime: String, endTime: String }],
      },
    ],
  },
  { timestamps: true },
);

riderSchema.index({ location: "2dsphere" });

export const RiderModel = mongoose.model<IRider>("Rider", riderSchema);
