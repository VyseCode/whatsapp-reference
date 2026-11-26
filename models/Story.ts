import { Schema, model, models, type Model, type Types } from "mongoose";

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

export interface IStory {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  kind: "text" | "image";
  text: string;
  mediaId: string;
  expiresAt: Date;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const storySchema = new Schema<IStory>(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: ["text", "image"], default: "text" },
    text: { type: String, default: "", maxlength: 600 },
    mediaId: { type: String, default: "" },
    expiresAt: { type: Date, required: true },
    viewCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

storySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
storySchema.index({ owner: 1, createdAt: -1 });
storySchema.index({ expiresAt: -1 });

export const Story: Model<IStory> =
  (models.Story as Model<IStory>) || model<IStory>("Story", storySchema);
