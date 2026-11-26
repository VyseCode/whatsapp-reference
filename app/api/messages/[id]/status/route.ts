import { Types } from "mongoose";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Chat } from "@/models/Chat";
import { Message } from "@/models/Message";

const paramsSchema = z.object({
  id: z.string().refine((value) => Types.ObjectId.isValid(value), "Invalid message id"),
});
const schema = z.object({
  status: z.enum(["delivered", "read"]),
});

type Context = RouteContext<"/api/messages/[id]/status">;

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = paramsSchema.parse(await context.params);
    const { status } = schema.parse(await readJson(request));
    await connectDB();

    const message = await Message.findOne({
      _id: id,
      deletedFor: { $ne: session.userId },
    })
      .select("chat sender deliveredTo readBy readCount status")
      .lean();
    if (!message) return fail("Message not found", 404);
    if (message.sender.toString() === session.userId) {
      return fail("You cannot acknowledge your own message", 400);
    }
    const chat = await Chat.findOne({ _id: message.chat, participants: session.userId })
      .select("participants")
      .lean();
    if (!chat) return fail("Chat not found", 404);

    const viewer = new Types.ObjectId(session.userId);
    const needed = chat.participants.length - 1;

    if (status === "delivered") {
      await Message.updateOne({ _id: id }, [
        {
          $set: {
            deliveredTo: { $setUnion: ["$deliveredTo", [viewer]] },
            status: {
              $cond: [
                { $eq: ["$status", "sent"] },
                {
                  $cond: [
                    { $gte: [{ $add: [{ $size: "$deliveredTo" }, 1] }, needed] },
                    "read",
                    "delivered",
                  ],
                },
                "$status",
              ],
            },
          },
        },
      ], { updatePipeline: true });
    } else {
      await Message.updateOne({ _id: id }, [
        {
          $set: {
            alreadyRead: { $in: [viewer, "$readBy"] },
            nextReadBy: { $setUnion: ["$readBy", [viewer]] },
            deliveredTo: { $setUnion: ["$deliveredTo", [viewer]] },
          },
        },
        {
          $set: {
            readBy: "$nextReadBy",
            readCount: {
              $cond: [
                "$alreadyRead",
                "$readCount",
                { $add: [{ $size: "$readBy" }, 1] },
              ],
            },
            status: {
              $cond: [
                { $gte: [{ $size: "$nextReadBy" }, needed] },
                "read",
                "delivered",
              ],
            },
          },
        },
        { $unset: ["alreadyRead", "nextReadBy"] },
      ], { updatePipeline: true });
    }

    const updated = await Message.findById(id).select("status readCount").lean();
    return ok({ status: updated?.status ?? "sent", readCount: updated?.readCount ?? 0 });
  } catch (error) {
    return handleError(error);
  }
}
