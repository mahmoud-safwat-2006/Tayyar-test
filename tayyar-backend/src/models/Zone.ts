import mongoose, { Schema, type Document } from "mongoose";

export interface IZone extends Document {
  title: string;
  description: string;
  tax: number;
  isActive: boolean;
  location: {
    type: "Polygon";
    coordinates: number[][][];
  };
  createdAt: Date;
  updatedAt: Date;
}

const zoneSchema = new Schema<IZone>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    tax: { type: Number, default: 14 },
    isActive: { type: Boolean, default: true, index: true },
    location: {
      type: { type: String, enum: ["Polygon"], default: "Polygon" },
      coordinates: {
        type: [[[Number]]],
        default: [
          [
            [31.32, 31.01],
            [31.44, 31.01],
            [31.44, 31.08],
            [31.32, 31.08],
            [31.32, 31.01],
          ],
        ],
      },
    },
  },
  { timestamps: true },
);

zoneSchema.index({ location: "2dsphere" });

export const ZoneModel = mongoose.model<IZone>("Zone", zoneSchema);
