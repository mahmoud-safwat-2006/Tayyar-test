import mongoose, { Schema, type Document, type Types } from "mongoose";

export interface IOrderEta {
  phase?: string;
  source?: string;
  readyAt?: string;
  baseArrivalAt?: string;
  estimatedArrivalAt?: string;
  windowStartAt?: string;
  windowEndAt?: string;
  durationSeconds?: number;
  distanceMeters?: number;
  encodedPolyline?: string;
  origin?: { latitude: number; longitude: number };
  destination?: { latitude: number; longitude: number };
  calculatedAt?: string;
  lastLocationAt?: string;
  version?: number;
}

export interface IOrderItem {
  _id: Types.ObjectId;
  food: string;
  title: string;
  description?: string;
  image?: string;
  quantity: number;
  specialInstructions?: string;
  isActive: boolean;
  variation: {
    _id: string;
    title: string;
    price: number;
    discounted?: number;
    image?: string;
  };
  addons: Array<{
    _id: string;
    title: string;
    description?: string;
    quantityMinimum?: number;
    quantityMaximum?: number;
    isActive?: boolean;
    options: Array<{
      _id: string;
      title: string;
      description?: string;
      price: number;
      isActive?: boolean;
    }>;
  }>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IOrder extends Document {
  orderId: string;
  user: Types.ObjectId;
  restaurant: Types.ObjectId;
  rider?: Types.ObjectId;
  zone?: Types.ObjectId;
  review?: Types.ObjectId;
  items: IOrderItem[];
  deliveryAddress: {
    label?: string;
    deliveryAddress: string;
    details?: string;
    location: {
      type: "Point";
      coordinates: [number, number];
    };
  };
  orderStatus: string;
  orderState?: string;
  status: boolean;
  isActive: boolean;
  isPickedUp: boolean;
  isPriority: boolean;
  isRinged: boolean;
  isRiderRinged: boolean;
  deliveryType: string;
  paymentMethod: string;
  paymentStatus: string;
  orderAmount: number;
  paidAmount: number;
  deliveryCharges: number;
  originalDeliveryCharges: number;
  deliveryDiscount: number;
  couponDiscount: number;
  couponCode?: string;
  creditsApplied: number;
  discountAmount: number;
  taxationAmount: number;
  tipping: number;
  priorityDeliveryFees: number;
  minimumOrderFee: number;
  instructions?: string;
  reason?: string;
  preparationTime?: number;
  selectedPrepTime?: number;
  completionTime?: Date;
  expectedTime?: Date;
  orderDate: string;
  scheduledAt?: Date;
  acceptedAt?: Date;
  assignedAt?: Date;
  pickedAt?: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  idempotencyKey?: string;
  eta?: IOrderEta;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    orderId: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    restaurant: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
    rider: { type: Schema.Types.ObjectId, ref: "Rider", index: true },
    zone: { type: Schema.Types.ObjectId, ref: "Zone", index: true },
    review: { type: Schema.Types.ObjectId, ref: "Review" },
    items: [
      {
        food: String,
        title: String,
        description: String,
        image: String,
        quantity: { type: Number, default: 1 },
        specialInstructions: String,
        isActive: { type: Boolean, default: true },
        variation: {
          _id: String,
          title: String,
          price: Number,
          discounted: { type: Number, default: 0 },
          image: String,
        },
        addons: [
          {
            _id: String,
            title: String,
            description: String,
            quantityMinimum: { type: Number, default: 0 },
            quantityMaximum: { type: Number, default: 1 },
            isActive: { type: Boolean, default: true },
            options: [
              {
                _id: String,
                title: String,
                description: String,
                price: { type: Number, default: 0 },
                isActive: { type: Boolean, default: true },
              },
            ],
          },
        ],
      },
    ],
    deliveryAddress: {
      label: { type: String, default: "Home" },
      deliveryAddress: { type: String, required: true },
      details: { type: String, default: "" },
      location: {
        type: { type: String, enum: ["Point"], default: "Point" },
        coordinates: { type: [Number], default: [31.3785, 31.0409] },
      },
    },
    orderStatus: { type: String, default: "PENDING", index: true },
    orderState: { type: String, default: "PENDING" },
    status: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    isPickedUp: { type: Boolean, default: false },
    isPriority: { type: Boolean, default: false },
    isRinged: { type: Boolean, default: false },
    isRiderRinged: { type: Boolean, default: false },
    deliveryType: { type: String, default: "DELIVERY" },
    paymentMethod: { type: String, default: "COD" },
    paymentStatus: { type: String, default: "PENDING" },
    orderAmount: { type: Number, required: true, default: 0 },
    paidAmount: { type: Number, default: 0 },
    deliveryCharges: { type: Number, default: 0 },
    originalDeliveryCharges: { type: Number, default: 0 },
    deliveryDiscount: { type: Number, default: 0 },
    couponDiscount: { type: Number, default: 0 },
    couponCode: String,
    creditsApplied: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    taxationAmount: { type: Number, default: 0 },
    tipping: { type: Number, default: 0 },
    priorityDeliveryFees: { type: Number, default: 0 },
    minimumOrderFee: { type: Number, default: 0 },
    instructions: String,
    reason: String,
    preparationTime: { type: Number, default: 20 },
    selectedPrepTime: { type: Number, default: 20 },
    completionTime: Date,
    expectedTime: Date,
    orderDate: { type: String, required: true },
    scheduledAt: Date,
    acceptedAt: Date,
    assignedAt: Date,
    pickedAt: Date,
    deliveredAt: Date,
    cancelledAt: Date,
    idempotencyKey: { type: String, unique: true, sparse: true },
    eta: {
      phase: String,
      source: String,
      readyAt: String,
      baseArrivalAt: String,
      estimatedArrivalAt: String,
      windowStartAt: String,
      windowEndAt: String,
      durationSeconds: Number,
      distanceMeters: Number,
      encodedPolyline: String,
      origin: { latitude: Number, longitude: Number },
      destination: { latitude: Number, longitude: Number },
      calculatedAt: String,
      lastLocationAt: String,
      version: Number,
    },
  },
  { timestamps: true },
);

export const OrderModel = mongoose.model<IOrder>("Order", orderSchema);
