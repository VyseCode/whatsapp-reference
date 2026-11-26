import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});

type Context = RouteContext<"/api/chats/[id]/archive">;

export async function POST(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();

    const chat = await Chat.findOne({ _id: id, participants: session.userId })
      .select("archivedBy")
      .lean();
    if (!chat) return fail("Chat not found", 404);
    const archived = chat.archivedBy.some((userId) => userId.toString() === session.userId);
    await Chat.updateOne(
      { _id: id },
      archived
        ? { $pull: { archivedBy: session.userId } }
        : { $addToSet: { archivedBy: session.userId } },
    );
    return ok({ archived: !archived });
  } catch (error) {
    return handleError(error);
  }
}
