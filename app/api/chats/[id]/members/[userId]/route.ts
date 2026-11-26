import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { getChat } from "@/lib/queries";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
  userId: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid user id"),
});

type Context = RouteContext<"/api/chats/[id]/members/[userId]">;

export async function DELETE(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id, userId } = paramsSchema.parse(await context.params);
    await connectDB();

    const chat = await Chat.findOne({ _id: id, participants: session.userId })
      .select("type admins participants createdBy")
      .lean();
    if (!chat) return fail("Chat not found", 404);
    if (chat.type !== "group") return fail("Direct chats cannot remove members", 400);
    if (!chat.admins.some((admin) => admin.toString() === session.userId)) {
      return fail("Only a group admin can remove members", 403);
    }
    if (userId === session.userId) return fail("Use the leave action to exit a group", 400);
    if (!chat.participants.some((member) => member.toString() === userId)) {
      return fail("That person is not in this group", 404);
    }
    if (chat.admins.some((admin) => admin.toString() === userId)) {
      return fail("Remove admin rights before removing a member", 400);
    }
    if (chat.participants.length <= 2) {
      return fail("A group needs at least two members", 400);
    }

    await Chat.updateOne(
      { _id: id },
      { $pull: { participants: userId, archivedBy: userId } },
    );
    return ok({ chat: await getChat(id, session.userId) });
  } catch (error) {
    return handleError(error);
  }
}
