import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IRateLimit {
  _id: Types.ObjectId;
  key: string;
  windowStart: Date;
  count: number;
  createdAt: Date;
}

const rateLimitSchema = new Schema<IRateLimit>(
  {
    key: { type: String, required: true },
    windowStart: { type: Date, required: true },
    count: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

rateLimitSchema.index({ key: 1, windowStart: 1 }, { unique: true });
rateLimitSchema.index({ createdAt: 1 }, { expireAfterSeconds: 3600 });

export const RateLimit: Model<IRateLimit> =
  (models.RateLimit as Model<IRateLimit>) ||
  model<IRateLimit>("RateLimit", rateLimitSchema);
