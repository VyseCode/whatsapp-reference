import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});

type Context = RouteContext<"/api/chats/[id]/leave">;

export async function POST(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();

    const chat = await Chat.findOne({ _id: id, participants: session.userId })
      .select("type admins participants")
      .lean();
    if (!chat) return fail("Chat not found", 404);
    if (chat.type !== "group") return fail("You cannot leave a direct chat", 400);
    if (chat.participants.length <= 2) {
      return fail("A group needs at least two members", 400);
    }

    const remaining = chat.participants.filter(
      (member) => member.toString() !== session.userId,
    );
    const isSoleAdmin =
      chat.admins.length === 1 &&
      chat.admins[0].toString() === session.userId;
    await Chat.updateOne(
      { _id: id },
      {
        $pull: {
          participants: session.userId,
          admins: session.userId,
          archivedBy: session.userId,
        },
      },
    );
    if (isSoleAdmin) {
      await Chat.updateOne({ _id: id }, { $addToSet: { admins: remaining[0] } });
    }
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
