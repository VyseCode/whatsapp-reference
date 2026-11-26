import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { Message } from "@/models/Message";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid chat id"),
});

type Context = RouteContext<"/api/chats/[id]/read">;

export async function POST(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    await connectDB();

    const chat = await Chat.findOne({ _id: id, participants: session.userId })
      .select("participants")
      .lean();
    if (!chat) return fail("Chat not found", 404);

    const viewer = new Types.ObjectId(session.userId);
    const needed = chat.participants.length - 1;
    const result = await Message.updateMany(
      {
        chat: id,
        sender: { $ne: viewer },
        readBy: { $ne: viewer },
        deletedFor: { $ne: viewer },
        deletedForEveryone: false,
      },
      [
        {
          $set: {
            nextReadBy: { $setUnion: ["$readBy", [viewer]] },
            deliveredTo: { $setUnion: ["$deliveredTo", [viewer]] },
          },
        },
        {
          $set: {
            readBy: "$nextReadBy",
            readCount: { $add: [{ $size: "$readBy" }, 1] },
            status: {
              $cond: [
                { $gte: [{ $size: "$nextReadBy" }, needed] },
                "read",
                "delivered",
              ],
            },
          },
        },
        { $unset: "nextReadBy" },
      ],
      { updatePipeline: true },
    );
    return ok({ marked: result.modifiedCount });
  } catch (error) {
    return handleError(error);
  }
}
