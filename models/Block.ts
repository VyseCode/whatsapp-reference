import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IBlock {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  blocked: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const blockSchema = new Schema<IBlock>(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    blocked: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

blockSchema.index({ owner: 1, blocked: 1 }, { unique: true });
blockSchema.index({ blocked: 1 });

export const Block: Model<IBlock> =
  (models.Block as Model<IBlock>) || model<IBlock>("Block", blockSchema);
