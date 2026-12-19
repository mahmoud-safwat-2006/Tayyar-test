import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IReview extends Document {
  order: Types.ObjectId;
  restaurant: Types.ObjectId;
  user: Types.ObjectId;
  rating: number;
  description?: string;
  comments?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    restaurant: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    description: { type: String, default: "" },
    comments: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const ReviewModel = mongoose.model<IReview>("Review", reviewSchema);

export interface IChatMessage extends Document {
  order: Types.ObjectId;
  message: string;
  image?: string;
  user: {
    id: string;
    name: string;
  };
  createdAt: Date;
}

const chatMessageSchema = new Schema<IChatMessage>(
  {
    order: { type: Schema.Types.ObjectId, ref: "Order", required: true, index: true },
    message: { type: String, default: "" },
    image: String,
    user: {
      id: { type: String, required: true },
      name: { type: String, required: true },
    },
  },
  { timestamps: true },
);

export const ChatMessageModel = mongoose.model<IChatMessage>("ChatMessage", chatMessageSchema);

export interface ISupportTicket extends Document {
  title: string;
  description: string;
  category: string;
  status: string;
  orderId?: string;
  otherDetails?: unknown;
  user: Types.ObjectId;
  userType: string;
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    category: { type: String, default: "general" },
    status: { type: String, default: "open", index: true },
    orderId: String,
    otherDetails: Schema.Types.Mixed,
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    userType: { type: String, default: "customer" },
  },
  { timestamps: true },
);

export const SupportTicketModel = mongoose.model<ISupportTicket>(
  "SupportTicket",
  supportTicketSchema,
);

export interface ITicketMessage extends Document {
  ticket: Types.ObjectId;
  content: string;
  senderType: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ticketMessageSchema = new Schema<ITicketMessage>(
  {
    ticket: { type: Schema.Types.ObjectId, ref: "SupportTicket", required: true, index: true },
    content: { type: String, required: true },
    senderType: { type: String, default: "USER" },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const TicketMessageModel = mongoose.model<ITicketMessage>(
  "TicketMessage",
  ticketMessageSchema,
);

export interface INotification extends Document {
  title: string;
  body: string;
  recipientType: string;
  creator?: string;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    title: { type: String, default: "Tayyar" },
    body: { type: String, required: true },
    recipientType: { type: String, default: "ALL" },
    creator: { type: String, default: "admin" },
  },
  { timestamps: true },
);

export const NotificationModel = mongoose.model<INotification>("Notification", notificationSchema);

export interface IWebNotification extends Document {
  body: string;
  navigateTo: string;
  read: boolean;
  createdAt: Date;
}

const webNotificationSchema = new Schema<IWebNotification>(
  {
    body: { type: String, required: true },
    navigateTo: { type: String, default: "/orders" },
    read: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const WebNotificationModel = mongoose.model<IWebNotification>(
  "WebNotification",
  webNotificationSchema,
);

export interface IWithdrawRequest extends Document {
  requestId: string;
  requestAmount: number;
  requestTime: string;
  status: string;
  userType: "RIDER" | "STORE";
  rider?: Types.ObjectId;
  store?: Types.ObjectId;
  createdAt: Date;
}

const withdrawRequestSchema = new Schema<IWithdrawRequest>(
  {
    requestId: { type: String, required: true, unique: true },
    requestAmount: { type: Number, required: true, min: 1 },
    requestTime: { type: String, default: () => new Date().toISOString() },
    status: { type: String, default: "REQUESTED", index: true },
    userType: { type: String, enum: ["RIDER", "STORE"], required: true },
    rider: { type: Schema.Types.ObjectId, ref: "Rider", index: true },
    store: { type: Schema.Types.ObjectId, ref: "Restaurant", index: true },
  },
  { timestamps: true },
);

export const WithdrawRequestModel = mongoose.model<IWithdrawRequest>(
  "WithdrawRequest",
  withdrawRequestSchema,
);

export interface ITransactionHistory extends Document {
  transactionId: string;
  userType: "RIDER" | "STORE";
  userId: string;
  rider?: Types.ObjectId;
  store?: Types.ObjectId;
  amountTransferred: number;
  amountCurrency: string;
  status: string;
  toBank?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    accountCode?: string;
  };
  createdAt: Date;
}

const transactionHistorySchema = new Schema<ITransactionHistory>(
  {
    transactionId: { type: String, required: true, unique: true },
    userType: { type: String, enum: ["RIDER", "STORE"], required: true },
    userId: { type: String, required: true, index: true },
    rider: { type: Schema.Types.ObjectId, ref: "Rider" },
    store: { type: Schema.Types.ObjectId, ref: "Restaurant" },
    amountTransferred: { type: Number, required: true },
    amountCurrency: { type: String, default: "EGP" },
    status: { type: String, default: "COMPLETED" },
    toBank: {
      bankName: String,
      accountName: String,
      accountNumber: String,
      accountCode: String,
    },
  },
  { timestamps: true },
);

export const TransactionHistoryModel = mongoose.model<ITransactionHistory>(
  "TransactionHistory",
  transactionHistorySchema,
);

export interface IEarningsRecord extends Document {
  orderId: string;
  orderRef?: Types.ObjectId;
  orderType: "DELIVERY" | "PICKUP";
  paymentMethod: string;
  platformEarnings: {
    marketplaceCommission: number;
    deliveryCommission: number;
    tax: number;
    platformFee: number;
    totalEarnings: number;
  };
  riderEarnings?: {
    riderId?: Types.ObjectId;
    deliveryFee: number;
    tip: number;
    totalEarnings: number;
  };
  storeEarnings?: {
    storeId?: Types.ObjectId;
    orderAmount: number;
    totalEarnings: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const earningsRecordSchema = new Schema<IEarningsRecord>(
  {
    orderId: { type: String, required: true, index: true },
    orderRef: { type: Schema.Types.ObjectId, ref: "Order" },
    orderType: { type: String, enum: ["DELIVERY", "PICKUP"], default: "DELIVERY" },
    paymentMethod: { type: String, default: "COD" },
    platformEarnings: {
      marketplaceCommission: { type: Number, default: 0 },
      deliveryCommission: { type: Number, default: 0 },
      tax: { type: Number, default: 0 },
      platformFee: { type: Number, default: 0 },
      totalEarnings: { type: Number, default: 0 },
    },
    riderEarnings: {
      riderId: { type: Schema.Types.ObjectId, ref: "Rider" },
      deliveryFee: { type: Number, default: 0 },
      tip: { type: Number, default: 0 },
      totalEarnings: { type: Number, default: 0 },
    },
    storeEarnings: {
      storeId: { type: Schema.Types.ObjectId, ref: "Restaurant" },
      orderAmount: { type: Number, default: 0 },
      totalEarnings: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);

export const EarningsRecordModel = mongoose.model<IEarningsRecord>(
  "EarningsRecord",
  earningsRecordSchema,
);

export interface IAuditLog extends Document {
  admin: Types.ObjectId;
  action: string;
  targetType: string;
  targetId: string;
  changes?: unknown;
  timestamp: string;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    admin: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true },
    changes: Schema.Types.Mixed,
    timestamp: { type: String, default: () => new Date().toISOString() },
  },
  { timestamps: true },
);

export const AuditLogModel = mongoose.model<IAuditLog>("AuditLog", auditLogSchema);
