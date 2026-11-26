import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});
const schema = z.object({
  userId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid user id"),
  add: z.boolean(),
});

type Context = RouteContext<"/api/chats/[id]/admins">;

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { userId, add } = schema.parse(await readJson(request));
    await connectDB();

    const chat = await Chat.findOne({ _id: id, participants: session.userId })
      .select("type admins participants")
      .lean();
    if (!chat) return fail("Chat not found", 404);
    if (chat.type !== "group") return fail("Only groups have admins", 400);
    if (!chat.admins.some((admin) => admin.toString() === session.userId)) {
      return fail("Only a group admin can change admin rights", 403);
    }
    if (!chat.participants.some((member) => member.toString() === userId)) {
      return fail("That person is not in this group", 404);
    }
    if (!add && chat.admins.length === 1) {
      return fail("A group needs at least one admin", 400);
    }

    await Chat.updateOne(
      { _id: id },
      add ? { $addToSet: { admins: userId } } : { $pull: { admins: userId } },
    );
    return ok({ ok: true, userId, add });
  } catch (error) {
    return handleError(error);
  }
}
