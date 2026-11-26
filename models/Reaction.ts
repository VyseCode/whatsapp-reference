import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IReaction {
  _id: Types.ObjectId;
  message: Types.ObjectId;
  user: Types.ObjectId;
  emoji: string;
  createdAt: Date;
  updatedAt: Date;
}

const reactionSchema = new Schema<IReaction>(
  {
    message: { type: Schema.Types.ObjectId, ref: "Message", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    emoji: { type: String, required: true, trim: true, maxlength: 16 },
  },
  { timestamps: true },
);

reactionSchema.index({ message: 1, user: 1 }, { unique: true });
reactionSchema.index({ message: 1, emoji: 1 });

export const Reaction: Model<IReaction> =
  (models.Reaction as Model<IReaction>) ||
  model<IReaction>("Reaction", reactionSchema);
