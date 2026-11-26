import { Schema, model, models, type Model, type Types } from "mongoose";

export interface IStoryView {
  _id: Types.ObjectId;
  story: Types.ObjectId;
  viewer: Types.ObjectId;
  createdAt: Date;
}

const storyViewSchema = new Schema<IStoryView>(
  {
    story: { type: Schema.Types.ObjectId, ref: "Story", required: true },
    viewer: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

storyViewSchema.index({ story: 1, viewer: 1 }, { unique: true });
storyViewSchema.index({ viewer: 1, createdAt: -1 });

export const StoryView: Model<IStoryView> =
  (models.StoryView as Model<IStoryView>) ||
  model<IStoryView>("StoryView", storyViewSchema);
