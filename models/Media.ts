import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IMedia {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  filename: string;
  mime: string;
  size: number;
  path: string;
  idemKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const mediaSchema = new Schema<IMedia>(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    filename: { type: String, required: true, maxlength: 200 },
    mime: { type: String, required: true, maxlength: 100 },
    size: { type: Number, required: true, min: 1 },
    path: { type: String, required: true },
    idemKey: { type: String, default: "" },
  },
  { timestamps: true },
);

mediaSchema.index({ owner: 1, idemKey: 1 }, { unique: true, sparse: true });
mediaSchema.index({ owner: 1, createdAt: -1 });

export const Media: Model<IMedia> =
  (models.Media as Model<IMedia>) || model<IMedia>("Media", mediaSchema);
