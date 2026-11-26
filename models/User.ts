import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  phone: string;
  color: string;
  about: string;
  lastSeen: Date;
  typingIn?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 20,
    },
    color: { type: String, default: "#147d63" },
    about: { type: String, default: "", maxlength: 240 },
    lastSeen: { type: Date, default: () => new Date() },
    typingIn: { type: String, default: undefined },
  },
  { timestamps: true },
);

userSchema.index({ name: "text", phone: "text" });
userSchema.index({ lastSeen: -1 });

export const User: Model<IUser> =
  (models.User as Model<IUser>) || model<IUser>("User", userSchema);
