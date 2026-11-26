import { Schema, model, models, type Model, type Types } from "mongoose";

export type MessageKind = "text" | "image" | "system";
export type DeliveryStatus = "sent" | "delivered" | "read";

export interface IMessage {
  _id: Types.ObjectId;
  chat: Types.ObjectId;
  sender: Types.ObjectId;
  kind: MessageKind;
  text: string;
  mediaId: string;
  replyTo: Types.ObjectId | null;
  forwardFrom: Types.ObjectId | null;
  editedAt: Date | null;
  deletedFor: Types.ObjectId[];
  deletedForEveryone: boolean;
  deletedAt: Date | null;
  status: DeliveryStatus;
  deliveredTo: Types.ObjectId[];
  readBy: Types.ObjectId[];
  readCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    chat: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: {
      type: String,
      enum: ["text", "image", "system"],
      default: "text",
    },
    text: { type: String, default: "", maxlength: 4000 },
    mediaId: { type: String, default: "" },
    replyTo: { type: Schema.Types.ObjectId, ref: "Message", default: null },
    forwardFrom: {
      type: Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
    editedAt: { type: Date, default: null },
    deletedFor: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    deletedForEveryone: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ["sent", "delivered", "read"],
      default: "sent",
    },
    deliveredTo: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    readBy: {
      type: [{ type: Schema.Types.ObjectId, ref: "User" }],
      default: [],
    },
    readCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

messageSchema.index({ chat: 1, _id: -1 });
messageSchema.index({ chat: 1, createdAt: -1, _id: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });
messageSchema.index({ chat: 1, text: "text" });
messageSchema.index({ mediaId: 1 });

export const Message: Model<IMessage> =
  (models.Message as Model<IMessage>) ||
  model<IMessage>("Message", messageSchema);
