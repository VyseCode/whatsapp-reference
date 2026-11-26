import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IContact {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  contact: Types.ObjectId;
  label: string;
  createdAt: Date;
  updatedAt: Date;
}

const contactSchema = new Schema<IContact>(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    contact: { type: Schema.Types.ObjectId, ref: "User", required: true },
    label: { type: String, default: "", trim: true, maxlength: 60 },
  },
  { timestamps: true },
);

contactSchema.index({ owner: 1, contact: 1 }, { unique: true });
contactSchema.index({ owner: 1, label: 1 });
contactSchema.index({ contact: 1 });

export const Contact: Model<IContact> =
  (models.Contact as Model<IContact>) ||
  model<IContact>("Contact", contactSchema);
