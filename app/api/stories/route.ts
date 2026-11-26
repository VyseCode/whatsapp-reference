import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, parsePagination, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Media } from "@/models/Media";
import { Story, STORY_TTL_MS } from "@/models/Story";
import { getMyStories, getStoryFeed } from "@/lib/queries";

const schema = z.object({
  kind: z.enum(["text", "image"]).default("text"),
  text: z.string().trim().max(600).default(""),
  mediaId: z.string().default(""),
});

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { limit, cursor } = parsePagination(request.url, 20);
    const mine = new URL(request.url).searchParams.get("mine") === "true";
    await connectDB();
    if (mine) return ok({ items: await getMyStories(session.userId) });
    return ok(await getStoryFeed(session.userId, { limit, cursor }));
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const body = schema.parse(await readJson(request));
    if (body.kind === "text" && !body.text) return fail("Write something for your story", 400);
    if (body.kind === "image" && !body.mediaId) return fail("Choose an image", 400);
    await connectDB();

    if (body.kind === "image") {
      if (
        !Types.ObjectId.isValid(body.mediaId) ||
        !(await Media.exists({ _id: body.mediaId, owner: session.userId }))
      ) {
        return fail("Image not found", 404);
      }
    }

    const now = new Date();
    const story = await Story.create({
      owner: session.userId,
      kind: body.kind,
      text: body.kind === "text" ? body.text : "",
      mediaId: body.kind === "image" ? body.mediaId : "",
      expiresAt: new Date(now.getTime() + STORY_TTL_MS),
      viewCount: 0,
    });
    return ok({ id: story._id.toString(), expiresAt: story.expiresAt.toISOString() }, 201);
  } catch (error) {
    return handleError(error);
  }
}
