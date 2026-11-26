import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Contact } from "@/models/Contact";
import { Story } from "@/models/Story";
import { StoryView } from "@/models/StoryView";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid story id"),
});

type Context = RouteContext<"/api/stories/[id]">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();

    const story = await Story.findById(id)
      .select("owner kind text mediaId expiresAt viewCount createdAt")
      .lean();
    if (!story) return fail("Story not found", 404);
    if (story.expiresAt.getTime() <= Date.now()) {
      return fail("This story has expired", 410);
    }
    const isOwner = story.owner.toString() === session.userId;
    if (
      !isOwner &&
      !(await Contact.exists({ owner: session.userId, contact: story.owner }))
    ) {
      return fail("This story is not available to you", 403);
    }

    if (!isOwner) {
      try {
        await StoryView.create({ story: id, viewer: session.userId });
        await Story.updateOne({ _id: id }, { $inc: { viewCount: 1 } });
      } catch (error) {
        if (
          !(
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === 11000
          )
        ) {
          throw error;
        }
      }
    }

    return ok({
      story: {
        id,
        ownerId: story.owner.toString(),
        kind: story.kind,
        text: story.text,
        mediaId: story.mediaId,
        createdAt: story.createdAt.toISOString(),
        expiresAt: story.expiresAt.toISOString(),
        viewCount: story.viewCount,
        viewedByMe: true,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();
    const result = await Story.deleteOne({ _id: id, owner: session.userId });
    if (result.deletedCount === 0) return fail("Story not found", 404);
    await StoryView.deleteMany({ story: id });
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
