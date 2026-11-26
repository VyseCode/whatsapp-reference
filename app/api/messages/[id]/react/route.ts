import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { Message } from "@/models/Message";
import { Reaction } from "@/models/Reaction";

const ALLOWED = ["👍", "❤️", "😂", "🙏", "🔥", "👏", "😮"];
const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid message id"),
});
const schema = z.object({
  emoji: z.string().refine((value) => ALLOWED.includes(value), "Choose a supported reaction"),
});

type Context = RouteContext<"/api/messages/[id]/react">;

async function visible(id: string, viewerId: string) {
  const message = await Message.findOne({ _id: id, deletedFor: { $ne: viewerId } })
    .select("chat deletedForEveryone")
    .lean();
  if (!message) return null;
  if (!(await Chat.exists({ _id: message.chat, participants: viewerId }))) return null;
  return message;
}

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { emoji } = schema.parse(await readJson(request));
    await connectDB();

    const message = await visible(id, session.userId);
    if (!message) return fail("Message not found", 404);
    if (message.deletedForEveryone) return fail("Cannot react to a deleted message", 410);

    const existing = await Reaction.findOne({ message: id, user: session.userId })
      .select("emoji")
      .lean();
    if (existing?.emoji === emoji) {
      return ok({ emoji, unchanged: true });
    }

    let unchanged = false;
    try {
      await Reaction.updateOne(
        { message: id, user: session.userId },
        { $set: { emoji } },
        { upsert: true },
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === 11000
      ) {
        unchanged = true;
      } else {
        throw error;
      }
    }
    return ok({ emoji, unchanged }, unchanged ? 200 : existing ? 200 : 201);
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
    const message = await visible(id, session.userId);
    if (!message) return fail("Message not found", 404);
    await Reaction.deleteOne({ message: id, user: session.userId });
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
