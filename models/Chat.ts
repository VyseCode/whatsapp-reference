import { Schema, model, models, type Model, type Types } from "mongoose";

export type ChatType = "direct" | "group";
export const MAX_PARTICIPANTS = 50;

export interface IChat {
  _id: Types.ObjectId;
  type: ChatType;
  participants: Types.ObjectId[];
  admins: Types.ObjectId[];
  name: string;
  description: string;
  iconId: string;
  key: string;
  createdBy: Types.ObjectId;
  lastMessageAt: Date;
  lastMessagePreview: string;
  archivedBy: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const chatSchema = new Schema<IChat>(
  {
    type: {
      type: String,
      enum: ["direct", "group"],
      required: true,
    },
    participants: {
      type: [
        { type: Schema.Types.ObjectId, ref: "User" },
      ],
      required: true,
      validate: {
        validator: (value: Types.ObjectId[]) =>
          value.length >= 2 && value.length <= MAX_PARTICIPANTS,
        message: `A chat needs between 2 and ${MAX_PARTICIPANTS} participants`,
      },
    },
    admins: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    name: { type: String, default: "", trim: true, maxlength: 80 },
    description: { type: String, default: "", trim: true, maxlength: 300 },
    iconId: { type: String, default: "" },
    key: { type: String },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    lastMessageAt: { type: Date, default: () => new Date() },
    lastMessagePreview: { type: String, default: "No messages yet" },
    archivedBy: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
  },
  { timestamps: true },
);

chatSchema.index({ participants: 1, lastMessageAt: -1 });
chatSchema.index({ archivedBy: 1, lastMessageAt: -1 });
chatSchema.index({ type: 1, lastMessageAt: -1 });
chatSchema.index({ key: 1 }, { unique: true, sparse: true });
chatSchema.index({ name: "text", description: "text" });

export const Chat: Model<IChat> =
  (models.Chat as Model<IChat>) || model<IChat>("Chat", chatSchema);
